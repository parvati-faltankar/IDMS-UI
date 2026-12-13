# P02 implementation and verification report

Date: 11 December 2026, Asia/Calcutta. Branch `IDMS-ANKIT`, HEAD `5d3ba7a`. Node **22.23.2**, npm **10.9.8**, Git **2.55.0.windows.4**. Synthetic business date: **2026-12-10, Asia/Kolkata**. No commit was made.

## Outcome

**P02's persistent three-category engine, relationship consolidation and API-connected verification workspace are implemented and tested.** Browser click-through remains a manual verification limitation. Continue isolated hackathon development with a **CONDITIONAL GO**: the isolated checks pass; existing whole-repository defects and browser availability remain outside this phase's completion claims. No live Anthropic, voice, actual messaging, appointment booking, final Customer 360 or final dashboard was implemented.

The live local database contains 40 customers, 56 vehicles and 229 current evaluations: 55 SERVICE (49 FREE / 6 PAID), 165 CONTRACT and 9 FUTURE_ADVICE. A further advice evaluation is completed/historical (230 stored opportunities and 230 current-date/rule snapshots in total). Evaluation counts include monitoring/review/suppression; they are not all sales or permitted contacts. There are 133 eligible active business requirements, 69 review, 20 suppressed and 7 monitoring rows. Aggregate `actionable` is a business requirement classification; communication state remains an independent gate.

The additional vehicle is `p02-vehicle-lapsed`, an additive valid paid-lifecycle scenario. The original 55 vehicles, 40 customers, source history and permission rows are unchanged. All 54 original service IDs remain. The original local verified invoice sum remains **2,714,000 paise**. Known supported active estimates are **44,920,400 paise**, with **36 unknown-valued active requirements**; these are estimates, not conversions or realized revenue. No arbitrary opportunity count was forced.

## Baseline and migration evidence

Before changes, the original **44 backend tests / 8 frontend tests passed** and the live P01 database had 40 customers, 55 vehicles, 54 current SERVICE opportunities and 54 snapshots, with no dispositions. Its physical table CHECKs allowed SERVICE only, required policy references and applied a general current-opportunity uniqueness index. Those constraints were inspected before reconstruction.

Migration **005_commercial_opportunities.sql** adds the commercial/relationship tables and transactionally reconstructs opportunities, evaluation snapshots and dispositions. Foreign keys remain enabled. Old children are copied/dropped before the old parent, then the replacements are renamed; all original columns and values are copied. SERVICE retains real policy references; CONTRACT uses real product/version references; ADVICE uses source/rule references without a fabricated service policy. Current-service uniqueness is SERVICE-only; dealer/vehicle/category/cycle uniqueness permits independent legitimate needs.

Preservation checks:

- Actual populated P01 backup copied to a temporary database and migrated: **54 opportunities / 54 snapshots / 0 dispositions**, every original column equal, foreign-key check clean, schema 005.
- Automated populated 004 fixture includes an actual human disposition, migrates to 005 and checks all original opportunity/snapshot/disposition columns and foreign keys. A fresh temporary database also migrates through all versions in every normal test fixture.
- Immediately before live migration, a second SQLite backup was taken. Live migration equality assertions passed for **54 / 54 / 0** before generation.
- After additive seed/generation, all **54 original service IDs** still exist. An exact comparison against the P01 backup confirmed **437 original rows across 20 other domain tables unchanged**. New rows are additive.
- Foreign-key check after live generation/restart is empty. Same-day evaluations retain the inherited upsert behavior; source/product/rule versions and prior business-date snapshots remain separate. The populated backups preserve the original P01 state. This is not an immutable event audit log.

Original migrations 001-004 were not edited. All migration files remain checksum-verified by MetadataStore. Live P02 seed was explicit and idempotent; no destructive reseed or dependency installation occurred.

## Actual persistent population

| Source | Rows |
|---|---:|
| Versioned synthetic products | 3 |
| Customer contracts | 6 |
| Explicit coverage checks | 168 |
| Original future advice | 10 |
| Parts / outlet stock records | 3 / 3 |
| Complaints | 2 |
| Consolidated customer summaries | 40 |
| Current relationship signals | 95 |

| Category | Open | Review | Suppressed | Monitoring | Current total |
|---|---:|---:|---:|---:|---:|
| SERVICE | 34 | 15 | 2 | 4 | 55 |
| CONTRACT | 96 | 49 | 18 | 2 | 165 |
| FUTURE_ADVICE | 3 | 5 | 0 | 1 | 9 |

Relationship counts: FIRST_FREE_STAGE 38; FREE_TO_PAID 6; LAPSED_SERVICE 1; CONTACT_RESTRICTION 11; MULTIPLE_OPPORTUNITIES 36; REPEATED_COMPLAINTS 1; UNRESOLVED_COMPLAINT 1; TECHNICAL_ESCALATION 1. Signals do not inflate opportunity totals. No fabricated operational commitments exist.

## Implemented policy and ownership

[CONTRACT_RULES.md](CONTRACT_RULES.md) specifies all synthetic RSA/EW/AMC terms, boundaries and limitations. RSA age 1095 inclusive; renewal 0-30 days before inclusive; recovery 1-30 days after inclusive; verified price 49,900 paise; contribution null. Renewal/recovery share one TERM cycle, independent of product version. Expiry is inclusive; unknown activation/coverage requires review. Bundled equivalent RSA suppresses duplicate sale; discount-only RSA does not. EW has age/purchase/mileage constraints and no renewal; AMC has separate mileage/compliance/benefit configuration. Unsupported complex terms return review.

[FUTURE_ADVICE_RULES.md](FUTURE_ADVICE_RULES.md) specifies 7-day/200-km reminders, strict >180-day staleness, date OR mileage, fresh verified technical/ownership evidence, explicit stock deferral with matching sufficient net stock, reassessment-only action, safety escalation despite decline, and verified matching completion. Historical estimates never become new quotations.

Customer consolidation persists each customer once and queries/counts in SQLite. Summary fields include verified vehicles, independent opportunity IDs, category counts, unknown values, signals, CRE, evidence, priority and restrictions. Priority 1 is internal safety; 2 is an empty P04 commitment extension; 3 complaint recovery; 4 time-sensitive requirements; 5 consolidation; 6 advance reminders. Mandatory ownership and purpose-specific contact gates precede outreach. Inactivity is strictly >180 days in the paid lifecycle and includes verified qualifying external service, without claiming churn.

Human declines are scoped to the service category, contract coverage family or original advice record as appropriate. A verified commercial completion changes only that opportunity. Source writes enforce record versions and non-regressing numeric source versions. Historical customer/vehicle context remains immutable. Product/rule versions are immutable.

## API contracts

Base: `/api/service-autopilot/v1`. Scope comes from configured dealer/outlet, not a user-supplied scope override. Error payloads use the existing structured DomainError handler. Bodies are strict validated JSON, limited to 16 KB. Pages default to 25 and cap at 100; SQL uses deterministic ordering and bound parameters.

Existing P01 routes/response envelopes remain. `serviceType` still restricts SERVICE. Opportunity row responses are a category-discriminated union; the frontend uses the unified guard while retaining the old service guard. Extended aggregate fields are additive.

Examples (GET):

```text
/opportunities?opportunityType=CONTRACT&subtype=RECOVERY&eligibility=ELIGIBLE&page=1&pageSize=25
/opportunities?opportunityType=FUTURE_ADVICE&timing=EVENT_READY&pageSize=25
/opportunities?serviceType=PAID&timing=OVERDUE&pageSize=25
/opportunities?customerId=demo-customer-000007&currentOnly=false&pageSize=25
/aggregates?opportunityType=CONTRACT&communication=ALLOWED
/customer-contracts?vehicleId=demo-vehicle-000007&pageSize=25
/future-advice?customerId=demo-customer-000007&pageSize=25
/parts-availability?partId=p02-part-brake-model1&pageSize=25
/customer-summaries?priorityBand=3&pageSize=25
/customers/demo-customer-000007/commercial-context
```

Opportunity filters: category/subtype, customer/vehicle, `creId`, timing, lifecycle, eligibility, communication, serviceType, due interval `[dueFrom,dueTo)`, prefix search, current-only or current+historical (`currentOnly=false`), deterministic due ordering and pagination. Aggregate/list totals use identical predicates. Invalid category/subtype combinations and inconsistent date intervals are rejected.

Additional GET resources: `/contract-products`, `/parts`, `/complaints`, `/relationship-signals`. Commercial source listings support relevant customer/vehicle/part reference filters; unsupported free-text search is rejected. Customer summary search is a normalized customer-name prefix. Product listing includes all persisted versions.

Writes:

- POST `/contract-products`: full immutable versioned product payload; queues matching OEM vehicles.
- PUT `/customer-contracts/:id`, `/coverage-checks/:id`, `/future-advice/:id`, `/parts/:id`, `/parts-availability/:id`, `/complaints/:id`: full validated source record with matching path ID and current recordVersion. Responses return `{record, reevaluation}`; stale writes return 409. Read source records from the GET APIs before updating; never fabricate evidence.
- POST `/opportunities/:id/dispositions`: existing Disposition shape, matching opportunity ID, retained ownership/customer and verified evidence for COMPLETED; response `{record, reevaluation}`.
- POST `/vehicles/:id/commercial/evaluate` with `{}`: targeted evaluation through the existing service infrastructure, returning the vehicle's bounded opportunity page.
- Existing POST `/opportunities/evaluate-batch` with `{"after":"","limit":100}`: shared service/commercial generation. `generated` retains its P01 meaning (service evaluations); category totals come from aggregate APIs.
- POST `/maintenance/enqueue-business-date` with `{}`: explicit SQL queue population after configured clock changes; POST `/maintenance/reevaluate` with `{"limit":100}`: bounded drain, reports remaining count. No timer/scheduler exists.

Source changes save and regenerate affected records transactionally. Contract/advice/complaint/compatible-stock/ownership/customer-permission changes are connected. Existing vehicle, odometer and history mutations also reevaluate when P02 rules are configured. Large product/customer/date changes leave excess work in the persistent queue for explicit bounded maintenance.

## Frontend

`CrmWorkspace` adds All opportunities, Service, Contracts, Future advice and Relationship review. Lists/counts come from scoped APIs, paginate on the server and show category/subtype, eligibility/timing, lifecycle, communication, evidence, amount and basis. Relationship rows show priority, objective, restrictions and independent counts. Existing customer drawer additionally reads actual contracts/advice/relevant parts stock/complaints. Existing header, Material table, AppDrawer and theme are reused; no root route or shared shell modification was required.

Actual live category/summary/detail responses passed frontend guards. Backend HTTP health, Vite frontend entry and proxy aggregate responses returned 200, with proxy totals identical to backend totals. Browser inventory returned `The browser access host is unavailable`; native Chrome inspection returned `window is minimized`. No protected input or geometry restriction was bypassed, and interactive rendering/click behavior is not claimed verified. Manual steps are in [DEMO_SCENARIOS.md](DEMO_SCENARIOS.md).

Flagship: `demo-customer-000007` / Synthetic Isha 000007; vehicles `demo-vehicle-000007` and `demo-vehicle-000047`. Actual paid ID `opp_c4f924a269d9c784cbff6930`; RSA recovery ID `opp_29d6c803c26b653a2c27f490`; advice reassessment ID `opp_408da7588d9a08fd0e43bfa7`. Contract `p02-rsa-recovery`; advice `p02-fa-stock-flagship`. The actual expanded source/opportunity index is in the demo document.

## Commands executed and actual results

Executed from the repository root unless a package prefix is shown. Inspection commands were scoped reads (`Get-Content`, `rg`, `Select-String`), Git status/hash checks and read-only synthetic SQLite queries. No secret or real customer data was read.

| Command/check | Actual result |
|---|---|
| `git status --short`, branch/HEAD, initial SHA-256 inventory | Existing work recorded; 1513 original nonignored files preserved |
| `node --version`, `npm --version`, `git --version` | v22.23.2 / 10.9.8 / 2.55.0.windows.4 |
| Baseline `npm test --prefix backend/service-autopilot` and `npm run service-autopilot:test` | Original 44 / 8 pass before P02 changes |
| `npm run build --prefix backend/service-autopilot` | Contracts and backend compilation pass |
| `npm run verify:p02-migration --prefix backend/service-autopilot -- <P01-backup.sqlite>` | Actual populated copy migration PASS, 54/54/0 preserved, foreign keys clean |
| Inline Node DatabaseSync/backup + equality checks | Two preserved P01 backups; copy/live migration preservation PASS; 437 original domain rows and 54 service IDs unchanged after seed |
| `npm test --prefix backend/service-autopilot` (final) | **85 tests pass, 0 fail, 0 skipped**; original 44 retained, 41 P02 tests added |
| `npm run typecheck --prefix backend/service-autopilot` | Strict contracts/backend noEmit checks pass |
| `npm run service-autopilot:build` (final) | Strict app/config/test/shared-library checks and independent production bundle pass; >500 KB bundle warning remains |
| `npm run service-autopilot:test` (final) | **13 tests pass, 0 skipped**; original 8 retained, 5 P02 tests added |
| `npm run seed:commercial --prefix backend/service-autopilot` | Explicit additive seed, `seeded:true`; 40 customers/56 vehicles |
| `npm run generate --prefix backend/service-autopilot` | 56 vehicles processed, 55 service evaluations; all commercial categories persisted |
| Backend `npm start --prefix backend/service-autopilot` | User-started server identified by listener/PID/command, stopped and restored with P02; final server on 4317 |
| Existing `npm run service-autopilot:dev -- --host 127.0.0.1 --port 5198 --strictPort` | User-started frontend left running; HTML/proxy actual HTTP 200 |
| Live Node fetch assertions and compiled frontend guards | Category totals reconcile, 40 unique summaries, flagship source context, proxy equality, foreign keys clean |
| `npm run build -- --outDir <temporary-root-dist>` | Existing root failure: exit 2, **112 identical diagnostic locations/codes**, 0 new/removed; TS caches restored |
| `npm test -- src --maxWorkers=2` | Existing root failure: **14 fail / 724 pass / 738 total**, 8 failed/44 passed files; same existing failure headers as P01 |
| `git diff --check` | Pass; inherited CRLF warnings only |
| Final original-file SHA-256 check | 17 intended existing files changed, 18 new P02 files, 0 missing or unexpected changes; lockfiles and migrations 001-004 unchanged |

Tests cover populated migration with references/disposition; service identity; all P01 boundaries; RSA inclusive maximum, renewal/recovery endpoints, stable persisted identity across product versions, no expired-to-new relabeling, equivalent/discount/unknown cover; EW/AMC mileage/compliance and unsupported rules; advice date/mileage/stock/compatibility/quantity/staleness/safety/fulfilment; decline/completion isolation; complaint recovery/resolution; contact/ownership; inactivity/external service; seed/generation idempotence; unique summaries; filter reconciliation; API validation, optimistic versions, actual affected stock arrival and database reopen persistence. No skipped/planned test is counted as passing.

During implementation, the first sandbox test attempt could not spawn Node workers (EPERM); it was rerun with approved subprocess execution. Initial P02 tests caught a fixture selection/permission-field/base-URL mistake, and the new activation case initially selected the other vehicle on a two-vehicle customer. Those fixtures were corrected; the final suite above is fully passing. Cross-category disposition scoping was fixed and tested. A shell encoding substitution in new display text was corrected; a subsequent bundle check identified a non-UTF-8 separator. That file was restored to valid UTF-8 and the final production build passed with exit 0 (3.35 seconds bundling). No unrelated failures were repaired.

Full repository lint/formatting, Storybook, browser screenshot/Playwright/Cypress/Selenium suites, package installation/upgrade, live AI/voice/network customer integrations and performance benchmarks were intentionally not run. Root comparison was run once; isolated suites were rerun only after relevant changes/failures. No production readiness claim or scale benchmark is made.

## Code ownership and changed files

| Location / functions | Purpose |
|---|---|
| `db/migrations/005_commercial_opportunities.sql`; `MetadataStore.migrate(throughVersion?)`; migration verifier | Safe generalized schema and populated/fresh upgrade evidence |
| `domain/commercialValidation.ts`; shared `commercial.ts` / `commercialGuards.ts` | Strict source contracts, uncertainty/value rules and frontend union decoding |
| `domain/commercialEngine.ts`: `evaluateContracts`, `coverageState`, `evaluateAdvice`, `latestMaintenance` | Pure deterministic commercial evaluation, evidence/date/stock rules |
| `domain/relationshipEngine.ts`: `customerSummary` | Signals, consolidation, priority and mandatory outreach gates |
| `repositories/commercialRepository.ts` | Scoped optimistic source persistence, stable commercial IDs/snapshots, independent human outcomes, queue and paginated SQL summaries |
| `services/commercialCoordinator.ts`; existing CrmService callback | Shared transaction/generation integration and affected-customer refresh |
| `routes/commercialRoutes.ts`; additive existing `crmRoutes.ts` hooks | Validated source/query APIs and bounded transactional reevaluation |
| `seeds/commercialSeed.ts`, `commercialSeedCli.ts`, package scripts | Explicit additive idempotent scenarios, without original source edits |
| Existing `crmRepository.ts`, `validation.ts`, `serviceEngine.ts`, `domainCli.ts` | Unified queries/aggregates, category-filtered dispositions, purpose-specific communication, shared generation |
| Shared `crm.ts` / `index.ts` | Backward-compatible aggregate additions and new exports |
| `CrmWorkspace.tsx`, `api/crmClient.ts` | Real category/relationship views and extended drawer |
| `tests/commercial.test.ts`, existing foundation latest-version expectation, `CommercialWorkspace.test.tsx`, scoped test tsconfig | Required P02 tests; original cases retained |
| STATUS, DECISIONS, DATA_DICTIONARY, CONTRACT_RULES, FUTURE_ADVICE_RULES, DEMO_SCENARIOS, this report | Current contracts, policies, evidence and manual verification |

No root package/dependency/lock, root route, shared shell, original booking/notification work, prior reports or old migration changes were made during P02. Existing user modifications remain uncommitted. P02 changes are reviewable alongside the original work; no reset, stash, discard or commit occurred.

## Limits and handoff

This remains local synthetic development with no production authentication/authorization, real customer connector, commercial issuance/claim/benefit redemption engine, inventory reservation, source-master editing UI, immutable event audit log, scheduler, LLM or actual outreach. node:sqlite remains synchronous/experimental on the retained runtime. Opaque source-version labels cannot be ordered, so only numeric regressions are rejected in addition to recordVersion checks. Product families assume one configured current product per family; complex product competition/adjudication is unsupported. Summary generation bounds a customer's active verified fleet at 100; details cap category records at 100 and return explicit pagination-required errors rather than silently truncate. Summary listings are persisted and refresh after explicit affected generation; changing a business date requires restart/config change and the maintenance queue.

The root still has the same 112 diagnostics and 14 unrelated failing tests, so repository-wide release remains blocked. Browser interactive checks remain manual, with steps in DEMO_SCENARIOS. Both requested localhost services are running; only the identified Service Autopilot backend was restarted. No other service was stopped.

Local verification logs, hashes, comparison JSON, scenario data and backups are under `%TEMP%\service-autopilot-p02`; `p01-populated.sqlite` and `p01-before-live-migration.sqlite` were retained. Temporary test databases were removed only inside their specifically created temporary directories. Runtime database/build artifacts remain ignored as before.
