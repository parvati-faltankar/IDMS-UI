# Business rules register — P04

All rules are deterministic local synthetic policies. This register complements, rather than replaces, SERVICE_RULES.md, CONTRACT_RULES.md, FUTURE_ADVICE_RULES.md and BUSINESS_QUERY_CONTRACT.md. Implementation locations below are relative to `backend/service-autopilot/src/` unless explicitly stated. Test B is `tests/engagement.test.ts`. Human/browser acceptance remains tracked separately in REQUIREMENTS_TRACEABILITY.md.

| Stable rule ID | Rule and applicability | Actual enforcement / API / DB | Executed test reference | Status / limitation |
|---|---|---|---|---|
| BR-001 | Business eligibility, contact permission and commercial lifecycle are independent | `domain/serviceEngine.ts:communication/evaluateVehicle`; `commercialEngine.ts:evaluateContracts/evaluateAdvice`; E.contactGate | Original service/commercial/purpose regressions; B denied/unknown/channel cases | VERIFIED; no contact is actually sent |
| BR-002 | Scoped synthetic role selection requires active actual CRE at configured outlet | `services/engagementService.ts:actor`; each command transaction; employee FKs | B inactive CRE/non-CRE, incorrect dealer/outlet, required fields | VERIFIED; explicitly no authenticated authorization |
| BR-003 | Current verified customer/vehicle ownership and active verified vehicle required for vehicle actions | E.owner/opportunity; scoped source SQL + owner/vehicle FKs | B ownership mismatch/unverified/transfer/cross-vehicle/customer | VERIFIED; old history stays attached to original owner |
| BR-004 | Interaction channel/purpose/status are separate enums; connected response required, trimmed≤2000 | `domain/engagementValidation.ts:engagementSchema`; `/operations/engagements`; persisted immutable interaction | B field cases + required-field/boundary matrices; frontend response test | VERIFIED |
| BR-005 | Outbound contact requires permitted purpose/channel and verified usable contact; unknown/denied never authorizes | E.contactGate uses existing communication function, inside transaction | B denied/unknown/no-permission/wrong-channel; P03 all-purpose equivalence | VERIFIED; permissions unchanged by interactions |
| BR-006 | Customer-initiated/internal classification needs explicit evidence; internal cannot fabricate customer intent/booking/callback | engagementSchema cross-fields + E.contactGate | B inbound/internal/non-connected cases | VERIFIED; human classification only |
| BR-007 | Recorded safety escalation prevents optional outbound contact; complaint recovery precedes optional promotion | E.contactGate authoritative advice/complaint state; relationshipEngine priority | B outbound purpose/channel test explicitly permits contact then checks safety/complaint rejection; P02 regressions | VERIFIED |
| BR-008 | Accepted = IN_PROGRESS only; no conversation/appointment creates conversion, invoice or revenue | E.save disposition mapping; E.transitionAppointment updates only operational record/history/signals | B flagship + operational completion + terminal source tests | VERIFIED |
| BR-009 | Decline defaults to this opportunity only; permanent customer_vehicle/vehicle must be explicit with evidence | engagementSchema + P02 opportunity_dispositions; E.save; original repository family/service scope semantics | B permanent scope/ordinary decline→acceptance/regeneration/flagship; original permanent-scope regressions | VERIFIED; ordinary decline is revisitable with explicit acceptance; permanent decline requires source review |
| BR-010 | Deferred with agreed callback = DEFERRED plus linked future task; no agreed callback = unresolved lifecycle unchanged | engagementSchema callback cross-field; E.save | B missing agreed callback + discussion/unchanged/no-callback | VERIFIED; no invented date |
| BR-011 | Discussed and unchanged record discussion only; unmentioned opportunities/second vehicle are untouched | E.save only mutates rows with mapped lifecycle; interaction_opportunities for independent outcomes | B flagship seven-record deep equality; discussion test | VERIFIED |
| BR-012 | Reject historical/terminal lifecycle changes, duplicate rows, stale expected versions, current ineligibility or changed source cycle | E.expected/eligible/currentCandidate/checkSource; source hash includes record versions | B stale/cross-context/terminal/source tests, original engine regressions | VERIFIED; allowed human outcomes intentionally exclude COMPLETED |
| BR-013 | Legacy disposition HTTP endpoint must use the reviewed command and same validation/service | `routes/commercialRoutes.ts:registerCommercialRoutes`; rejects bare payload | B actual API legacy bypass test | VERIFIED; incompatible bare HTTP writes intentionally removed, internal source fixtures retained |
| BR-014 | Operational schedule uses Asia/Kolkata civil dates plus UTC instants; synthetic now is businessDate + policy operationalTime | E.operationalNow/initialize; calendar config; Instant normalization | B past/equal/future/horizon; frontend timezone test | VERIFIED; business clock is frozen, not wall time |
| BR-015 | Initial inventory: Mon–Sat09:00–17:00, break13:00–14:00,60min,2vehicles;14civil days including today;12Dec11:00 closed | E.syntheticCalendarPolicy/initialize; persistent config/slot rows | B closure/Sunday/break/horizon + actual populated/live migration and proxy checks | VERIFIED; closure is a real stored slot flag/reason, not a fake booking |
| BR-016 | Reconfiguration requires active scoped CRE, exact config version, strict policy and idempotency; existing future appointment records require review | E.configureCalendar; `/operations/calendar-configuration`; config record_version | B configuration hours/capacity/version/closure/booked-inventory test | VERIFIED; API maintenance only; no authenticated admin role |
| BR-017 | Booking requires future slot start, matching civil date, horizon, active persisted slot, current slot version, remaining capacity | E.book; SQLite reservation trigger + occupied≤capacity CHECK | B bad-booking matrix/full/stale/horizon and independent-worker race | VERIFIED |
| BR-018 | One active CONFIRMED/ARRIVED appointment per dealer/vehicle across CREs | E.book; unique partial index appointment_active_vehicle | B duplicate active vehicle and cancellation/reschedule tests | VERIFIED; deliberately more conservative than time-overlap-only |
| BR-019 | FREE requires current verified free entitlement; unknown/expired requires review or explicitly accepted alternative | E.book pure reevaluation; explicit service/acceptance fields | B paid-to-FREE rejection and missing-odometer unknown entitlement; original entitlement expiry tests | VERIFIED; no automatic paid substitution |
| BR-020 | Appointment links are eligible same-owner/vehicle SERVICE or FUTURE_ADVICE, never contract purchase | E.book/opportunity/eligible; appointment_opportunities FKs | B contract/cross-vehicle/field matrix | VERIFIED; same-command declined/deferred link rejected by schema |
| BR-021 | Customer must explicitly accept date/slot/service/self-drop with evidence; reschedule renews acceptance | bookingSchema literaltrue + required evidence; F/A review confirmation | B acceptance/500/501/reschedule; frontend inferred-acceptance test | VERIFIED API / PARTIAL browser |
| BR-022 | Transport is unsupported: false defaults; requested transport requires instructions then fails capability check | bookingSchema conditional; E.book TRANSPORT_UNSUPPORTED; disabled MUI controls | B transport missing/length/capability; frontend form labels | VERIFIED; no pickup/drop capacity claim |
| BR-023 | Interaction/dispositions/tasks/booking/audit/summary/receipt save in one SQLite write transaction | E.receipt/save; SqliteCrmRepository.transaction BEGIN IMMEDIATE/savepoints | B exact rollback snapshots, full-slot/failed-reschedule tests | VERIFIED; no silent partial success |
| BR-024 | Final-place race: authoritative checks happen after acquiring write transaction; exactly one final reservation | E.receipt/book; SQL trigger;5sec busy timeout retained | B independent SQLite Worker race, one success/one409/occupied2 | VERIFIED; sustained high contention/load benchmarks deferred |
| BR-025 | Scoped idempotency key + canonical payload hash includes command type/ID; identical retry returns original IDs; changed payload fails | E.receipt; command_receipts PK; client ReviewedCommandSession | B idempotent retry/changed payload/restart; frontend duplicate-lock tests | VERIFIED; uncertain client network result retains same key |
| BR-026 | Structured conflict retains draft, refreshes actual context/availability and clears acceptance/review | OperationalConflict + app error envelope; frontend EngagementForm/RecordActions | B actual HTTP409; frontend conflict transport/draft immutability tests | PARTIAL; actual interactive DOM recovery pending |
| BR-027 | Explicit remove-booking action returns to review of changed command; never saves interaction silently after booking conflict | frontend F review action + E atomicity | Frontend readable-review/key-change tests; backend rollback | PARTIAL browser flow |
| BR-028 | Appointment transition matrix below; expected versions + evidence required; operational completion is not commercial fulfilment | E.transitionAppointment/history/audit; checked status; same transaction for capacity | B completion/no-show/reschedule/cancel/early action/stale duplicate tests | VERIFIED API |
| BR-029 | Reschedule marks original RESCHEDULED and inserts related CONFIRMED replacement; target different; release/reserve/history/audit all atomic | E.transitionAppointment/book; appointment_history/replaces_appointment_id; reserve/release triggers | B successful/failed reschedule + cancellation capacity | VERIFIED |
| BR-030 | Cancellation reason required≤500; terminal/duplicate cancellation rejected, receipt replay is harmless | appointmentCommandSchema; transition matrix/version; E.receipt | B cancellation empty/500/501/stale/duplicate | VERIFIED |
| BR-031 | Tasks require future agreed instant, active scoped assigned CRE, valid same-context opportunity links and commitment evidence | followUpSchema; E.save; follow_up_tasks/task_opportunities | B agreed deferral/callback invalid time/field matrix | VERIFIED; UI CALLBACK, INTERNAL_REVIEW API only |
| BR-032 | Reading/opening task/customer never resolves it; OPEN→COMPLETED/CANCELLED requires explicit action and evidence | E.activity vs E.transitionTask; task command/version/status checks | B task lifecycle/open/complete/cancel/stale and restart | VERIFIED API / PARTIAL UI acceptance |
| BR-033 | Future promised callback holds optional outbound service/promotion until due or explicitly resolved | E.contactGate; `services/operationalRelationship.ts:operationalRelationship`; relationship summary hold signal | B task hold/cancellation resolution | VERIFIED; no permission inferred for eventual callback |
| BR-034 | Due commitment priority2 after safety1, before complaint3; current owner/active customer/callback permission/fatigue still gate outreach | operationalRelationship actual dueAt/current owner; relationshipEngine.customerSummary | B due-priority test; original safety/permission regressions | VERIFIED engine; summary regeneration explicit, no background scheduler |
| BR-035 | NO_SHOW generates relationship recovery evidence only, not another lead | E.transitionAppointment; operationalRelationship NO_SHOW; relationshipEngine add signal | B completion/no-show compares opportunity count unchanged | VERIFIED; no churn/cause prediction |
| BR-036 | Synthetic fatigue:≥3 non-cancelled outbound attempts in preceding24h holds next outbound; policy configurable | E.contactGate SQL; operationalRelationship CONTACT_FATIGUE | B three attempts/fourth rejected, opportunity count unchanged | VERIFIED; conservative synthetic policy, not trained model |
| BR-037 | Calendar reads actual outlet shared capacity plus selected CRE bookings/assigned tasks, overdue tasks and statuses | E.calendar + frontend K | B persistence/config/calendar; frontend guards/render | PARTIAL browser; range max7days,500records explicit bound |
| BR-038 | Customer/vehicle/CRE changes invalidate unsent draft; key/abort guards prevent stale context display | Customer360Page keyed EngagementPanel; draftIdentity; client abort effects | Frontend identity test + existing RequestGate/vehicle selection tests | PARTIAL; browser interaction pending; already submitted reviewed commands retain original context |
| BR-039 | Proposed actions and approved commands are distinct; future AI must provide exact evidence, scope, versions and uncertainty, then human review | Shared engagement.ts:EngagementProposal vs ReviewedEngagement; strict endpoint shape | Backend missing-approval/extra-key rejection; shared strict compile | VERIFIED type/HTTP boundary; AI producer deferred |
| BR-040 | Historical independently paid completion cannot be fabricated | `services/businessQuery.ts:compile`; original history contract | Original historical unsupported test remains passing | UNSUPPORTED; unresolved source classification requirement |

E denotes `services/engagementService.ts:EngagementService`; F/A/K refer to paths in REQUIREMENTS_TRACEABILITY.md.

## Lifecycle mappings and invariants

| Human-reviewed interaction outcome | Commercial lifecycle effect | Additional conditions |
|---|---|---|
| accepted | IN_PROGRESS | Current eligibility/cycle/version/ownership; suitable purpose permission for outbound |
| declined, scope none | DECLINED for selected opportunity | Explicit evidence, no effect on unmentioned needs |
| declined, permanent scope | DECLINED plus retained P02 supported scope | Explicit customer_vehicle or vehicle selection and evidence; no inference from “not today” |
| deferred, callbackAgreed true | DEFERRED | Agreed future CALLBACK task must reference opportunity |
| deferred, no agreed callback | No commercial change | Record unresolved discussion without invented date |
| discussed / unchanged | No commercial change | Independent interaction link only |
| conversation / appointment complete | Never COMPLETED conversion | Verified source fulfilment remains the P01/P02 engine responsibility |

| Appointment from | Allowed target | Time/evidence/capacity behavior |
|---|---|---|
| CONFIRMED | ARRIVED | Not before slot start; explicit evidence; capacity remains occupied |
| CONFIRMED | NO_SHOW | Not before slot end; explicit evidence; release1; supporting signal only |
| CONFIRMED | CANCELLED | Required reason≤500; release1 |
| CONFIRMED | RESCHEDULED | Renewed accepted different target, versions/source checked; release1/reserve1 atomically |
| ARRIVED | COMPLETED | Not before slot start; explicit operational evidence; release1, no commercial conversion |
| ARRIVED | CANCELLED | Explicit reason; release1 |
| COMPLETED / NO_SHOW / CANCELLED / RESCHEDULED | none | Invalid/stale new command rejected; identical receipt replay returns prior result |

Tasks: OPEN→COMPLETED/CANCELLED, mandatory action evidence; terminal task has no outgoing transition. Merely opening a task/customer/appointment never changes status.

No production authentication, live Anthropic/ElevenLabs, real messaging, transport capacity, final Growth Dashboard or independently paid historical classifications are introduced in P04. Browser verification failure is recorded as a limitation, not waived or counted as passing.


## P06 rules delta

| Stable ID | Rule | Enforcement / evidence |
|---|---|---|
| BR-P06-01 | Booking, acceptance, contact and operational completion never create commercial conversion | Only `IntegrationService.import` verifies and inserts a conversion; P04/P06 regressions |
| BR-P06-02 | Exact opportunity/source cycle, customer, vehicle and original ownership must reconcile | Strict envelope, current nonterminal lifecycle, historical verified owner interval; service policy/contract eligibility/original advice rules |
| BR-P06-03 | Unknown actual amounts remain null; estimates never become actuals | Integer paise/source reconciliation; separate snapshot estimates and realized measures |
| BR-P06-04 | One transaction cannot be attributed twice across categories | Database uniqueness plus explicit TRANSACTION_ALREADY_ATTRIBUTED_REVIEW_REQUIRED; overlap test service/advice |
| BR-P06-05 | Identical normalized event retry is a no-op; same event ID changed payload is a conflict | Canonical payload fingerprint and persistent ledger; source version/time monotonicity; BEGIN IMMEDIATE |
| BR-P06-06 | Source import, conversion, policy reevaluation, queue drain and audit evidence commit atomically | Repository transaction and deferred event FKs; invalid odometer/linkage rollback tests |
| BR-P06-07 | Verified service fulfilment evaluates the next maintenance cycle without converting unrelated categories | Existing CrmService/service engine; original conversion owner retained; flagship RSA/advice remain independent |
| BR-P06-08 | Explicit verified correction/reversal retains history; source invoice corrected or source cancelled/reopened | Conversion versions and append-only adjustments; no deletion; later qualifying maintenance requires reconciliation before reversing earlier anchor |
| BR-P06-09 | Only newly explicitly classified qualifying paid evidence enters paid-history index | `verified_paid_completions`; legacy ambiguity retained; no_paid_completion still unsupported; no_recorded_verified_paid_completion is a recorded-evidence query only |
| BR-P06-10 | Snapshot, historical period and identification cohort have separate denominators | GrowthService SQL, civil half-open boundaries, distinct IDs; bounded stage flags and conversion evidence reconcile with report |
| BR-P06-11 | Requirements never authorize outreach; complaint recovery and technical escalation remain authoritative | Existing deterministic summary/rules; Today shows restrictions; AI growth is read-only with no drafts or transactions |
| BR-P06-12 | AI facts must come from investigated aggregate evidence and remain current | Strict output validation, exact metric references, guarded prose, server drill-down allowlist, source fingerprint; shared six-round/eight-read/30k-input/8k-output/60s limits; one bounded repair |
| BR-P06-13 | Synthetic integration is not an external DMS connection | Explicit sourceSystem allowlist; no arbitrary SQL; no remote DMS integration claim; scoped validated JSON exports |
| BR-P06-14 | No live demonstration reset or slot consumption during automated verification | Consistent copied DB flagship script; live database migration preserves all previous rows; no restoration endpoint |

Capacity is current active reservation occupancy within selected slot inventory, not reconstructed historical throughput. There is no authoritative complete historical coverage declaration and no causal uplift/retention/productivity claim. P06.1 must preserve all these rules.
