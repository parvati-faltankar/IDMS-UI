# P01 data dictionary

SQLite runtime: `backend/service-autopilot/var/service-autopilot.sqlite`. Schema versions 001–004 are additive and checksum-verified. Version 001 remains unchanged. Foreign keys, WAL and the existing busy timeout remain enabled. `PRAGMA foreign_key_check` returned no issues after the explicit functional seed and generation.

## Storage and types

Canonical records are validated typed JSON documents in each domain table's `data TEXT NOT NULL CHECK(json_valid(data))`. Relational projection columns hold IDs, scope, normalized search keys, dates/statuses needed for indexes and constraints. Repository writes update a record and its projection together. JSON payloads retain all fields in the shared DTOs; fields described below are not silently dropped because they lack separate SQL columns.

SQL identity/reference/interval/current-row constraints complement Zod validation. Most payload enums, timestamp formats, money/odometer bounds and policy interval rules are checked by Zod, not by every possible direct SQLite write. Direct arbitrary SQL is not a supported ingestion API. Reading malformed canonical data fails validation.

- IDs and telephone numbers: strings; no numeric phone coercion or universal chassis length.
- Dates: validated `YYYY-MM-DD` civil dates. Interval ends are exclusive.
- Timestamps: ISO instants normalized to UTC; business comparison uses Asia/Kolkata.
- Money: safe integer paise in INR; unknown values are null. No decimal floating-point money.
- Mileage: nonnegative integer km; unknown anchor/readings are null, not zero.
- Booleans: JSON booleans, with selected SQL projections as checked 0/1 integers.
- Verification: `verified`, `unverified`, `review`.
- Scope: server-configured dealer and outlet. Composite foreign keys enforce dealer associations; repository checks enforce outlet access. This synthetic scope is not production authentication.

## Canonical fields

| Entity / table | Stored fields and semantics |
|---|---|
| Dealer / `dealers` | `id`, `code`, `name`, `timezone`, active/inactive `status`, nullable `phone`, `email` |
| Outlet / `outlets` | Organization fields plus `dealerId`; scoped code and ID uniqueness |
| CRE / `employees` | `id`, dealer/outlet, `code`, `name`, `role`, `active`. Responsibility is the customer's `assignedCreId` |
| Customer / `customers` | Stable `id`, dealer/outlet, nullable `externalReference`; individual/business `type`; `firstName`, nullable middle/last/organization name, `displayName`, preferred language/channel/contact time/service period, nullable assigned CRE, active/inactive/review status, source system/version and created/updated timestamps |
| Contact / `customer_contacts` | `id`, customer, type, nullable primary/alternate mobile, email and telephone; primary designation, verification and active status. Display strings preserved; normalized mobile/alternate/telephone/email projections indexed. Shared numbers do not merge customers |
| Address / `customer_addresses` | `id`, customer, address type, line1/line2, landmark/locality, city/district/state/PIN/country, preferred pickup flag and verification |
| Permission / `contact_permissions` | `id`, customer, nullable contact, channel (`call/sms/whatsapp/email/ivr/in_person`), purpose (`service/promotion/recovery/callback`), permission (`allowed/denied/unknown`), source and recorded timestamp. Contact references must belong to the same customer |
| OEM / `oems` | Stable ID, code/name, category, powertrain, active status and effective dates |
| Model / `models` | Catalog fields plus OEM reference |
| Variant / `variants` | Catalog fields plus OEM/model references; composite reference validates the model's OEM |
| Vehicle / `vehicles` | Stable ID, dealer/outlet, nullable external reference and registration; chassis and nullable engine number, OEM/model/variant, color, powertrain, model year, separate purchase/delivery/invoice dates, sales invoice, selling dealer/outlet, status and source verification/system/version/timestamps. Registration/chassis display values are preserved; separate normalized projections are indexed |
| Ownership / `ownerships` | ID, dealer/outlet, customer/vehicle, start/exclusive end, verification, relationship and source/transfer evidence. Triggers reject overlapping verified intervals on insert and update |
| Odometer / `odometer_observations` | ID, vehicle, integer km, recorded timestamp, source/verification, nullable correction/reset reference, kind and reason. Reference must remain on the same vehicle |
| Policy / `service_policies` | Stable ID, version, name, OEM/model/variant applicability, effective interval, applicability anchor, source and draft/active/retired status; canonical payload also includes its milestones |
| Milestone / `service_milestones` | Stable ID, sequence, label, FREE/PAID type, date/mileage anchors, nullable earliest/target/maximum day/km values, trigger/entitlement operators, reminder day/km, odometer freshness, qualifying maintenance types, prior milestone and missed handling. Composite key is policy/version/milestone; sequence is unique within a version |
| Assignment / `policy_assignments` | ID, vehicle, policy ID/version, start/exclusive end and explicit source evidence. Intervals cannot overlap; publishing a policy never changes an assignment |
| History / `service_history` | ID, external job-card ID, job-card number, invoice reference, vehicle and actual historical customer, dealer/outlet, opening/completion timestamps, category and maintenance classification, milestone/cycle and policy references, nullable service km, job status, qualifying flag, LOCAL/EXTERNAL, concerns/work, nullable labor/parts/discount/tax/invoice/contribution paise, INR, source and verification |
| Transition / `milestone_transitions` | ID, vehicle, policy/version, source and destination milestone, ADVANCE/TERMINATE, effective date, verification, authorized flag/evidence and nullable maintenance anchor ID. Paid advancement validates that anchor |
| Opportunity / `opportunities` | Stable ID and scope/customer/vehicle/ownership references; SERVICE type, FREE/PAID subtype, source type/ID, cycle key, policy/version, milestone ID/label, due date/km, timing, entitlement, commercial and communication states, allowed channels, lifecycle/action class/priority, evidence/missing/suppression arrays, nullable estimated paise/value basis, assigned CRE, current flag, created/evaluated/updated instants, business date and record version |
| Evaluation / `opportunity_evaluations` | Opportunity ID, business date, policy version and the full evaluated opportunity snapshot. Unique per opportunity/date/version |
| Human disposition / `opportunity_dispositions` | ID, opportunity, immutable customer/ownership context, lifecycle, permanent scope (`none/customer_vehicle/vehicle`), verification, evidence and recorded timestamp. No interaction editing UI is included |
| Seed ledger / `synthetic_seed_runs` | Seed key, original business date and created timestamp; prevents destructive reseeding |
| Foundation tables | `application_metadata` and checksum-based `schema_migrations` retain their P00.1 responsibilities |

## Constraints and query indexes

Verified chassis and non-null external vehicle references are dealer-scoped unique. Registration alone is not a uniqueness key. Conflicting verified chassis/external identities return `IDENTITY_REVIEW_REQUIRED`; an established verified chassis cannot silently change. Chassis strings must contain meaningful letters/digits but no unverified 17-character rule is imposed.

Opportunity uniqueness is dealer + vehicle + opportunity type + cycle key. A partial unique index allows one current service opportunity per vehicle/type. Policy version is deliberately excluded from cycle identity. SQL enforces scoped foreign keys, immutable record context is checked by the repository, and policy versions are immutable after insertion. Ownership and assignment triggers enforce half-open non-overlap.

Indexes cover customer scope/name; mobile/alternate/telephone/email; registration/chassis and external vehicle references; active ownership and customer ownership; latest odometer; vehicle assignment; vehicle/completion service history and outlet verification; transitions; opportunity scope/category/timing/lifecycle/due date/customer/current identity; dispositions and evaluation keys. Query results use deterministic tie-break IDs.

The physical SQL declarations and named indexes/triggers are appended from the migrated synthetic database below. Shared DTO definitions are in `packages/service-autopilot-contracts/src/crm.ts`; complete request validation is in `backend/service-autopilot/src/domain/validation.ts`.


## Verified physical schema, indexes and triggers

Captured from the migrated synthetic database after schema version 004. Autoindexes for primary/unique constraints are represented by their table constraints.

```sql
CREATE TABLE application_metadata (
  app_id TEXT PRIMARY KEY CHECK (app_id = 'service-autopilot'),
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 100),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE contact_permissions (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, customer_id TEXT NOT NULL, contact_id TEXT,
 channel TEXT NOT NULL, purpose TEXT NOT NULL, permission TEXT NOT NULL CHECK(permission IN ('allowed','denied','unknown')),
 recorded_at TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id),
 FOREIGN KEY(dealer_id,customer_id,contact_id) REFERENCES customer_contacts(dealer_id,customer_id,id)) STRICT;

CREATE TABLE customer_addresses (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, customer_id TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id)) STRICT;

CREATE TABLE customer_contacts (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, customer_id TEXT NOT NULL,
 normalized_mobile TEXT NOT NULL, normalized_alternate TEXT NOT NULL, normalized_email TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), normalized_telephone TEXT NOT NULL DEFAULT '', UNIQUE(dealer_id,customer_id,id),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id)) STRICT;

CREATE TABLE customers (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, display_name TEXT NOT NULL,
 normalized_name TEXT NOT NULL, assigned_cre_id TEXT, status TEXT NOT NULL CHECK(status IN ('active','inactive','review')),
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id),
 FOREIGN KEY(dealer_id,assigned_cre_id) REFERENCES employees(dealer_id,id)) STRICT;

CREATE TABLE dealers (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, data TEXT NOT NULL CHECK(json_valid(data))) STRICT;

CREATE TABLE employees (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, code TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), UNIQUE(dealer_id,code),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)) STRICT;

CREATE TABLE milestone_transitions (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 policy_id TEXT NOT NULL, policy_version INTEGER NOT NULL, from_milestone_id TEXT NOT NULL, anchor_history_id TEXT,
 data TEXT NOT NULL CHECK(json_valid(data)), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,policy_id,policy_version,from_milestone_id) REFERENCES service_milestones(dealer_id,policy_id,policy_version,id),
 FOREIGN KEY(dealer_id,vehicle_id,anchor_history_id) REFERENCES service_history(dealer_id,vehicle_id,id)) STRICT;

CREATE TABLE models (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, oem_id TEXT NOT NULL, code TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), UNIQUE(dealer_id,oem_id,id), UNIQUE(dealer_id,code),
 FOREIGN KEY(dealer_id,oem_id) REFERENCES oems(dealer_id,id)) STRICT;

CREATE TABLE odometer_observations (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 km INTEGER NOT NULL CHECK(km>=0), recorded_at TEXT NOT NULL, verification TEXT NOT NULL,
 correction_reference TEXT, data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,vehicle_id,id),
 FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,vehicle_id,correction_reference) REFERENCES odometer_observations(dealer_id,vehicle_id,id)) STRICT;

CREATE TABLE oems (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL REFERENCES dealers(id), code TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), UNIQUE(dealer_id,code)) STRICT;

CREATE TABLE opportunities (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL, ownership_id TEXT NOT NULL,
 opportunity_type TEXT NOT NULL CHECK(opportunity_type='SERVICE'), subtype TEXT NOT NULL CHECK(subtype IN ('FREE','PAID')), cycle_key TEXT NOT NULL,
 policy_id TEXT NOT NULL, policy_version INTEGER NOT NULL, due_date TEXT, timing TEXT NOT NULL, entitlement TEXT NOT NULL, lifecycle TEXT NOT NULL,
 is_current INTEGER NOT NULL CHECK(is_current IN (0,1)), record_version INTEGER NOT NULL CHECK(record_version>0),
 created_at TEXT NOT NULL, evaluated_at TEXT NOT NULL, updated_at TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 UNIQUE(dealer_id,id), UNIQUE(dealer_id,vehicle_id,opportunity_type,cycle_key),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id),
 FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id), FOREIGN KEY(dealer_id,ownership_id) REFERENCES ownerships(dealer_id,id),
 FOREIGN KEY(dealer_id,policy_id,policy_version) REFERENCES service_policies(dealer_id,id,version)) STRICT;

CREATE TABLE opportunity_dispositions (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, opportunity_id TEXT NOT NULL,
 customer_id TEXT NOT NULL, ownership_id TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 FOREIGN KEY(dealer_id,opportunity_id) REFERENCES opportunities(dealer_id,id), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id),
 FOREIGN KEY(dealer_id,ownership_id) REFERENCES ownerships(dealer_id,id)) STRICT;

CREATE TABLE opportunity_evaluations (opportunity_id TEXT NOT NULL, business_date TEXT NOT NULL, policy_version INTEGER NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(opportunity_id,business_date,policy_version), FOREIGN KEY(opportunity_id) REFERENCES opportunities(id)) STRICT;

CREATE TABLE outlets (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL REFERENCES dealers(id), code TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), UNIQUE(dealer_id,code)) STRICT;

CREATE TABLE ownerships (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 starts_on TEXT NOT NULL, ends_on TEXT, verification TEXT NOT NULL CHECK(verification IN ('verified','unverified','review')),
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), CHECK(ends_on IS NULL OR starts_on<ends_on),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id)) STRICT;

CREATE TABLE policy_assignments (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 policy_id TEXT NOT NULL, policy_version INTEGER NOT NULL, starts_on TEXT NOT NULL, ends_on TEXT,
 data TEXT NOT NULL CHECK(json_valid(data)), CHECK(ends_on IS NULL OR starts_on<ends_on),
 FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,policy_id,policy_version) REFERENCES service_policies(dealer_id,id,version)) STRICT;

CREATE TABLE schema_migrations (version TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL) STRICT;

CREATE TABLE service_history (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, vehicle_id TEXT NOT NULL, customer_id TEXT NOT NULL,
 external_job_card_id TEXT, completed_at TEXT, status TEXT NOT NULL, verification TEXT NOT NULL, qualifying INTEGER NOT NULL CHECK(qualifying IN (0,1)),
 policy_id TEXT, policy_version INTEGER, milestone_id TEXT, location TEXT NOT NULL CHECK(location IN ('LOCAL','EXTERNAL')),
 invoice_paise INTEGER CHECK(invoice_paise IS NULL OR invoice_paise>=0), data TEXT NOT NULL CHECK(json_valid(data)),
 UNIQUE(dealer_id,id), UNIQUE(dealer_id,vehicle_id,id),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id),
 FOREIGN KEY(dealer_id,policy_id,policy_version) REFERENCES service_policies(dealer_id,id,version),
 FOREIGN KEY(dealer_id,policy_id,policy_version,milestone_id) REFERENCES service_milestones(dealer_id,policy_id,policy_version,id)) STRICT;

CREATE TABLE service_milestones (dealer_id TEXT NOT NULL, policy_id TEXT NOT NULL, policy_version INTEGER NOT NULL,
 id TEXT NOT NULL, sequence INTEGER NOT NULL CHECK(sequence>0), data TEXT NOT NULL CHECK(json_valid(data)),
 PRIMARY KEY(dealer_id,policy_id,policy_version,id), UNIQUE(dealer_id,policy_id,policy_version,sequence),
 FOREIGN KEY(dealer_id,policy_id,policy_version) REFERENCES service_policies(dealer_id,id,version)) STRICT;

CREATE TABLE service_policies (id TEXT NOT NULL, dealer_id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0),
 oem_id TEXT NOT NULL, model_id TEXT, variant_id TEXT, effective_from TEXT NOT NULL, effective_to TEXT,
 data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(dealer_id,id,version), CHECK(effective_to IS NULL OR effective_from<effective_to),
 FOREIGN KEY(dealer_id,oem_id) REFERENCES oems(dealer_id,id), FOREIGN KEY(dealer_id,model_id) REFERENCES models(dealer_id,id),
 FOREIGN KEY(dealer_id,variant_id) REFERENCES variants(dealer_id,id)) STRICT;

CREATE TABLE synthetic_seed_runs (seed_key TEXT PRIMARY KEY, business_date TEXT NOT NULL, created_at TEXT NOT NULL) STRICT;

CREATE TABLE variants (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, oem_id TEXT NOT NULL, model_id TEXT NOT NULL, code TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), UNIQUE(dealer_id,oem_id,model_id,id), UNIQUE(dealer_id,code),
 FOREIGN KEY(dealer_id,oem_id,model_id) REFERENCES models(dealer_id,oem_id,id)) STRICT;

CREATE TABLE vehicles (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL,
 registration_normalized TEXT NOT NULL, chassis_normalized TEXT NOT NULL, external_reference TEXT,
 oem_id TEXT NOT NULL, model_id TEXT NOT NULL, variant_id TEXT NOT NULL,
 verification TEXT NOT NULL CHECK(verification IN ('verified','unverified','review')), data TEXT NOT NULL CHECK(json_valid(data)),
 UNIQUE(dealer_id,id), FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id),
 FOREIGN KEY(dealer_id,oem_id,model_id,variant_id) REFERENCES variants(dealer_id,oem_id,model_id,id)) STRICT;

CREATE INDEX permissions_customer ON contact_permissions(dealer_id,customer_id,channel,purpose,recorded_at DESC);

CREATE INDEX contacts_alternate ON customer_contacts(dealer_id,normalized_alternate,customer_id);

CREATE INDEX contacts_email ON customer_contacts(dealer_id,normalized_email,customer_id);

CREATE INDEX contacts_mobile ON customer_contacts(dealer_id,normalized_mobile,customer_id);

CREATE INDEX contacts_telephone ON customer_contacts(dealer_id,normalized_telephone,customer_id);

CREATE INDEX customers_scope_name ON customers(dealer_id,outlet_id,normalized_name,id);

CREATE INDEX transitions_vehicle ON milestone_transitions(dealer_id,vehicle_id);

CREATE INDEX odometer_current ON odometer_observations(dealer_id,vehicle_id,verification,recorded_at DESC,id);

CREATE UNIQUE INDEX one_current_service_opportunity ON opportunities(dealer_id,vehicle_id,opportunity_type) WHERE is_current=1;

CREATE INDEX opportunities_customer ON opportunities(dealer_id,customer_id,is_current,due_date,id);

CREATE INDEX opportunities_query ON opportunities(dealer_id,outlet_id,is_current,subtype,timing,lifecycle,due_date,id);

CREATE INDEX dispositions_opportunity ON opportunity_dispositions(dealer_id,opportunity_id);

CREATE INDEX ownerships_current ON ownerships(dealer_id,vehicle_id,verification,starts_on,ends_on);

CREATE INDEX ownerships_customer ON ownerships(dealer_id,customer_id,starts_on,ends_on);

CREATE INDEX assignments_vehicle ON policy_assignments(dealer_id,vehicle_id,starts_on,ends_on);

CREATE UNIQUE INDEX history_external ON service_history(dealer_id,external_job_card_id) WHERE external_job_card_id IS NOT NULL;

CREATE INDEX history_outlet_verification ON service_history(dealer_id,outlet_id,status,verification,location);

CREATE INDEX history_vehicle_completion ON service_history(dealer_id,vehicle_id,completed_at DESC,id);

CREATE INDEX vehicles_chassis ON vehicles(dealer_id,chassis_normalized,id);

CREATE UNIQUE INDEX vehicles_external ON vehicles(dealer_id,external_reference) WHERE external_reference IS NOT NULL;

CREATE INDEX vehicles_registration ON vehicles(dealer_id,registration_normalized,id);

CREATE INDEX vehicles_scope ON vehicles(dealer_id,outlet_id,id);

CREATE UNIQUE INDEX vehicles_verified_chassis ON vehicles(dealer_id,chassis_normalized) WHERE verification='verified' AND chassis_normalized<>'';

CREATE TRIGGER assignment_no_overlap BEFORE INSERT ON policy_assignments
BEGIN SELECT RAISE(ABORT,'POLICY_ASSIGNMENT_OVERLAP') WHERE EXISTS (SELECT 1 FROM policy_assignments x WHERE x.dealer_id=NEW.dealer_id AND x.vehicle_id=NEW.vehicle_id AND x.id<>NEW.id AND x.starts_on<COALESCE(NEW.ends_on,'9999-12-31') AND NEW.starts_on<COALESCE(x.ends_on,'9999-12-31')); END;

CREATE TRIGGER assignment_no_overlap_update BEFORE UPDATE ON policy_assignments
BEGIN SELECT RAISE(ABORT,'POLICY_ASSIGNMENT_OVERLAP') WHERE EXISTS (SELECT 1 FROM policy_assignments x WHERE x.dealer_id=NEW.dealer_id AND x.vehicle_id=NEW.vehicle_id AND x.id<>NEW.id AND x.starts_on<COALESCE(NEW.ends_on,'9999-12-31') AND NEW.starts_on<COALESCE(x.ends_on,'9999-12-31')); END;

CREATE TRIGGER ownership_no_overlap_insert BEFORE INSERT ON ownerships WHEN NEW.verification='verified'
BEGIN SELECT RAISE(ABORT,'VERIFIED_OWNERSHIP_OVERLAP') WHERE EXISTS (SELECT 1 FROM ownerships x WHERE x.dealer_id=NEW.dealer_id AND x.vehicle_id=NEW.vehicle_id AND x.id<>NEW.id AND x.verification='verified' AND x.starts_on<COALESCE(NEW.ends_on,'9999-12-31') AND NEW.starts_on<COALESCE(x.ends_on,'9999-12-31')); END;

CREATE TRIGGER ownership_no_overlap_update BEFORE UPDATE ON ownerships WHEN NEW.verification='verified'
BEGIN SELECT RAISE(ABORT,'VERIFIED_OWNERSHIP_OVERLAP') WHERE EXISTS (SELECT 1 FROM ownerships x WHERE x.dealer_id=NEW.dealer_id AND x.vehicle_id=NEW.vehicle_id AND x.id<>NEW.id AND x.verification='verified' AND x.starts_on<COALESCE(NEW.ends_on,'9999-12-31') AND NEW.starts_on<COALESCE(x.ends_on,'9999-12-31')); END;
```


## P02 additions - schema 005

Definitions and complete field types: `packages/service-autopilot-contracts/src/commercial.ts`. Strict source validation: `backend/service-autopilot/src/domain/commercialValidation.ts`. Money is nullable integer paise, INR only; quantities are nonnegative integers. Unknown is not zero. Date-only fields use the configured business clock; timestamps retain actual recording/evaluation instants.

| Table | Persistent content / identity |
|---|---|
| `contract_products` | Dealer + ID + immutable product version; OEM/models/variants; inclusive age/km limits; purchase window; tenure; coverage/discount components and benefit limits; renewal/recovery windows; transferability; compliance and unsupported rules; verified price/basis, nullable contribution; effective interval/status/source |
| `customer_contracts` | Stable scoped contract ID, external/contract number; original customer/vehicle and product/version; activation evidence/date; inclusive validity interval; actual components/remaining benefits; cancellation/transfer evidence; transaction, actual amounts and replacement reference; verification/source/record versions |
| `coverage_checks` | Scoped vehicle/family/date evidence: `none`, `known`, `unknown`, `conflict`. Absence must be explicitly verified for new sale |
| `parts_master` | Dealer part ID/code/number/name; verified model/variant compatibility, current nullable price and verification, source/record version and updated timestamp |
| `parts_stock` | Dealer/outlet/part identity; physical, reserved, unusable, authoritative net availability or computed availability; evidence/version/date. The authoritative quantity is never reduced twice |
| `future_advice` | Stable original advice ID; customer at recording, vehicle/history/advisor; original recommendation/component/action/severity; part/quantity; deferral/decision/comments; review date/km/operator; historical estimate/date; technical reassessment/current quote; matching fulfilment history/component/evidence; source/record versions |
| `complaints` | Scoped original customer/optional vehicle; category/description/severity; raised/target dates; responsible employee; status and actual resolution evidence/date; source/verification/record versions |
| `commercial_rules` | Immutable versioned advice or relationship configuration |
| `relationship_signals` | Stable derived customer/source/code identity; evidence/reason/vehicle, business date, current flag; not opportunities |
| `customer_opportunity_summaries` | One row per scoped customer; verified vehicles, independent current opportunity IDs; eligible category counts; suppressed/review/monitoring counts; supported known/unknown amounts; signals, priority evidence, restrictions and outreach gate |
| `reevaluation_queue` | One pending row per dealer/outlet/vehicle; reason and creation instant; explicit bounded drain, no scheduler |

`opportunities` now accepts SERVICE / CONTRACT / FUTURE_ADVICE with category-specific CHECKs. SERVICE retains its original JSON and policy foreign keys. CONTRACT requires a real product/version and null service-policy references. ADVICE has null service/product policy references and a real source/rule in its JSON. SQL projections add eligibility, communication and CRE. Query indexes cover category/timing/customer/eligibility; the current-service unique index applies only to SERVICE.

Evaluation snapshots retain original opportunity/date/policy/data fields; nullable `policy_version` and `rule_key` distinguish service policy and commercial product/rule versions. Service keys are `SERVICE:<version>`; commercial keys include category/rule/version. The existing same-day, same-rule upsert behavior remains; this is not an immutable event audit log. Dispositions retain their original IDs, evidence, scope and foreign keys.

Contract cycle: `CONTRACT:<vehicle>:<family>:TERM:<contract-id>` across renewal and recovery; enrolment uses `ENROLL:<ownership-id>`. Advice cycle: `ADVICE:<vehicle>:<original-advice-id>`. Dealer-scoped hashes produce persisted opportunity IDs. Original service identity calculation is unchanged.

Source writes use `recordVersion=1` for creation and the last returned version for updates; storage increments it. Numeric source versions cannot regress; opaque source versions remain labels. Products/rules require new immutable versions for changed content. Historical customer/vehicle context cannot be reassigned.


## P03 read models and indexes

Migration 006 changes no domain rows or columns. Indexes: opportunities_business_customer (scope/customer/current/eligibility/lifecycle/category/due/id); opportunities_business_vehicle (scope/vehicle/current/category/id); opportunities_business_milestone (scope/JSON milestone/current/due/id); service_history_chronological (dealer/vehicle/completed date descending/ID descending); contracts_expiry_query (scope/expiry/vehicle/id); signals_business_customer (scope/customer/current/code). Prior indexes and migrations remain unchanged.

BusinessQuery / BusinessFilters / BusinessResult / BusinessRow and Customer360 are exported by the shared contracts package. Strict runtime query schemas live alongside BusinessQueryService. Results distinguish matched customer/vehicle/opportunity totals and category/amount summaries, bounded rows, all-current versus matching opportunities, evidence/freshness/limitations and resolved intervals. Latest purpose permissions are a scoped window-query CTE, not a new stored permission source. Query results are ephemeral; no results, contacts or AI state are persisted in browser storage.

Customer360 contains actual profile and bounded portfolio, selected-vehicle context/readings/history page/opportunities/coverage states and relevant commercial records. Effective coverage is derived with the existing P02 coverageState function. Customer-wide complaint and recommendation context remain separate from selected-vehicle business actions. No new write model, source table or scheduler was introduced. See BUSINESS_QUERY_CONTRACT for exact supported fields and insufficient-history behavior.

## P04 operational entities — migration 007

The preceding statement about no write model describes P03. P04 adds the following persistent operational model without altering original migrations or source rows. Canonical JSON + relational projections follow the existing architecture. Detailed per-field controls/defaults/bounds/validation/errors are in FIELD_SPECIFICATION.md; shared DTOs are in `packages/service-autopilot-contracts/src/engagement.ts`; strict request schemas are `backend/service-autopilot/src/domain/engagementValidation.ts`.

| Table / canonical type | Persistent facts and invariants |
|---|---|
| operational_calendar_config / CalendarPolicy | Dealer/outlet PK, record_version, validated days/hours/break/duration/capacity/closures/timezone/operational time/contact-fatigue configuration; transportSupported=false; horizon14 |
| appointment_slots / AppointmentSlot | Stable scoped start-instant ID, civil business_date, UTC starts_at/ends_at, capacity, occupied, active, closure_reason, record_version; unique scoped start;0≤occupied≤capacity; closed remaining0 |
| customer_interactions / Interaction | Stable ID, configured scope, actual customer/vehicle/ownership/CRE references, occurred_at, classification, version1, actual created/updated; immutable original reviewed response, channel/purpose/status/notes/outcomes/commitments/booking proposal snapshot; no source permission mutation |
| interaction_opportunities | Interaction/opportunity PK, reviewed outcome; optional FK to existing P02 opportunity_dispositions; discussed/unchanged/no-callback deferral have no lifecycle disposition |
| opportunity_dispositions (existing) | Sole human commercial disposition store; lifecycle IN_PROGRESS/DEFERRED/DECLINED via reviewed conversation; verified source COMPLETED remains engine/source responsibility; immutable original customer/ownership/evidence/scope |
| follow_up_tasks / FollowUpTask | Customer, optional vehicle/ownership, source interaction, creator actor, assigned CRE, due_at instant, CALLBACK/INTERNAL_REVIEW and purpose/evidence/notes/references in JSON; OPEN/COMPLETED/CANCELLED; version/timestamps/resolutionEvidence |
| task_opportunities | Unique task/opportunity FK pair; service enforces same original context |
| appointments / Appointment | Customer/vehicle/current owner, creator CRE, source interaction, slot, status, version/timestamps, accepted service/concerns/self-drop/evidence/links; replaces_appointment_id references original rescheduled record |
| appointment_opportunities | Unique appointment/opportunity FK pair; only currently eligible same-vehicle SERVICE/FUTURE_ADVICE links; no CONTRACT purchase treated as a service |
| appointment_history / AppointmentEvent | Stable append event ID, appointment, changing actor, actual event instant, prior/new status, evidence and related replacement ID; explicit initial CONFIRMED event |
| operational_audit_events | Stable append event ID, scope, selected actor, command key, entity, action, actual timestamp, before/after/evidence JSON; written in command transaction; append through API, not cryptographically tamperproof against arbitrary SQL |
| command_receipts | Scoped idempotency_key PK, canonical request fingerprint, actual creation timestamp, committed result JSON; same key/different payload409; identical retry returns original IDs |

`appointment_active_vehicle` is a partial unique index over dealer/vehicle for CONFIRMED/ARRIVED. Reservation/release triggers maintain slot occupied/version atomically with appointments. Slots cannot be reassigned by updating slot_id; reschedule uses original + linked replacement. Strict checked statuses/version/capacity, source FK references and service-level outlet/current ownership checks complement each other; direct SQL is not a supported write interface.

Temporal conventions: appointment dates/calendar query intervals are civil Asia/Kolkata; slot/task/interaction/audit instants normalize to UTC. Synthetic operationalNow = configured businessDate +09:00 by default; actual created/updated/audit timestamps use server clock and are not backdated to the synthetic day. Current eligibility is independently reevaluated; opaque source fingerprints include source content and scoped opportunity versions. A stored response/booking is not verified service fulfilment or revenue.

P04 relationship signals extend existing `relationship_signals` with NO_SHOW, CONTACT_FATIGUE and CALLBACK_HOLD. Actual OPEN callback due instants supply the existing due-commitment extension. Signals are not commercial opportunities. Summaries regenerate transactionally for affected customers and during existing explicit maintenance, with no periodic worker.

Operational views are bounded: contextual activity100 interactions/tasks/appointments and200 history events; calendar max7days/500records per record class with explicit requires-pagination errors rather than silent truncation. No browser business-record persistence is introduced.
