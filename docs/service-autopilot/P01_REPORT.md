# P01 — core service data and opportunity engine

Date: 11 December 2026 (Asia/Calcutta). Repository branch remains `IDMS-ANKIT`; no commit, reset, stash or discard was performed.

## Result

Persistent master data, versioned service policies, service history, deterministic free/paid evaluation, transactional generation, scoped APIs and a database-backed verification workspace are implemented. The existing independent build and application route remain in use. AI remains unavailable.

Core engine/API/persistence and isolated frontend build gates passed. Actual browser rendering could not be verified in this phase: the browser access host was unavailable, and both returned native Chrome windows remained minimized after the documented recovery attempt. No screenshot, alternate automation framework or protection bypass was used. Manual verification steps below are outstanding visual acceptance, not claimed browser results.

## Actual synthetic population

Clock: **2026-12-10, Asia/Kolkata**, a synthetic business date rather than the real system date.

| Record/result | Observed count |
|---|---:|
| Dealers / outlets / CREs | 1 / 1 / 3 |
| Customers / contacts / addresses | 40 / 40 / 40 |
| Contact permission records | 35 |
| Vehicles / ownership intervals | 55 / 56 |
| OEMs / models / variants | 1 / 2 / 2 |
| Assigned vehicles / policy versions / milestones | 55 / 2 / 10 |
| Odometer observations / service history | 50 / 42 |
| Current opportunity rows / evaluation snapshots | 54 / 54 |
| Free / paid current rows | 49 / 5 |
| OVERDUE / DUE / UPCOMING / NOT_DUE / UNKNOWN | 14 / 10 / 24 / 4 / 2 |

The 54 rows include monitoring, review and suppressed states; they are not 54 confirmed actionable or contactable leads. The vehicle with no current verified ownership does not get an opportunity. Transfer, inactive vehicle, review customer, missing/stale odometer and restricted/unknown contact permission scenarios are present. `PRAGMA foreign_key_check` returned no issues. All counts came from the evaluator/database; the UI has no fixed result counts.

Known verified local completed invoice amounts total **2,714,000 paise** (INR 27,140.00) in synthetic history. External and unknown invoice amounts do not create local revenue. This is a record aggregate, not opportunity attribution, forecast revenue or a claim about real business.

## Implementation boundaries

- Contracts: `packages/service-autopilot-contracts/src/crm.ts` and response guards.
- Validation: `backend/service-autopilot/src/domain/validation.ts` provides strict Zod request/data schemas and structured domain errors.
- Rules: `domain/serviceEngine.ts` contains pure, clock-injected evaluation; it imports neither Express nor SQLite.
- Persistence: `repositories/crmRepository.ts` owns parameterized SQL, query projections, scoped identity, transactions, versioned assignments and human disposition preservation.
- Services: `services/crmService.ts` coordinates targeted reevaluation and bounded generation through a repository interface.
- Transport: `routes/crmRoutes.ts` validates and delegates; it does not implement the rule engine or authoritative in-memory queries.
- Data creation: `src/seeds/functionalSeed.ts` is an explicit deterministic generator; SQL seed documentation is under `db/seeds/`. No compatible earlier Service Autopilot domain fixture kit was discovered; IDs are stable `demo-customer-000001` / `demo-vehicle-000001` style identifiers.
- Frontend: `CrmWorkspace.tsx` and `api/crmClient.ts` use existing MUI table, page header, shell and drawers. Results and aggregate counts come from APIs, with 25-row server pages, loading/error/empty states and an explicit max-100 batch action.

Migration 001 was not edited. Migration 002 adds canonical domain documents and relational projections; 003 adds current-opportunity uniqueness and assignment-update overlap enforcement; 004 adds normalized telephone search and an outlet-history index. Newly applied files were not edited after application. No dependency, driver, root routing, shell or lockfile changes were needed in P01.

## API contracts

All paths below follow `/api/service-autopilot/v1`. Scope is configured on the server (`SYNTHETIC_DEALER_ID`, `SYNTHETIC_OUTLET_ID`); mismatched payload scope is rejected and arbitrary query dealer/outlet IDs are rejected. This is a synthetic single-outlet access boundary, not production authentication.

| Method / path | Purpose |
|---|---|
| GET `/health`, `/metadata` | Existing actual backend/database health and application identity |
| GET `/context` | Configured synthetic scope, timezone and business date |
| GET `/reference-data` | Actual employees, OEM/model/variant and versioned policy definitions |
| GET `/customers` | Customer-level prefix search and bounded listing |
| GET `/customers/:id` | Profile, contacts/addresses/permissions, ownerships, vehicles and service/evaluation context |
| PUT `/customers/:id` | Validated profile upsert; child IDs retain their customer context |
| GET `/vehicles` | Registration/chassis prefix search and paginated vehicle listing |
| GET / PUT `/vehicles/:id` | Actual context / validated scoped vehicle update |
| POST `/ownerships` | Explicit ownership interval insert/update with verified overlap prevention |
| POST `/odometer-observations` | Validated reading with regression/correction checks |
| POST `/service-history` | Verified/source service history; customer remains the customer at opening |
| POST `/service-policies` | Insert a validated immutable policy version |
| POST `/policy-assignments` | Explicit compatible dated assignment; closes the preceding current assignment transactionally |
| POST `/milestone-transitions` | Explicit verified progression/termination and anchor evidence |
| GET `/opportunities` | Paginated current or retained historical service opportunities |
| GET `/aggregates` | Complete filtered opportunity counts, scope master counts and known local invoice totals |
| POST `/vehicles/:id/evaluate` | Targeted reevaluation; empty JSON body |
| POST `/opportunities/evaluate-batch` | Explicit bounded `{ "after": "", "limit": 100 }` generation, returns next cursor |

Listing contract: `page` starts at 1, default `pageSize=25`, maximum 100. Unknown query keys and invalid enum/date/range values return structured errors. Search is case-normalized **prefix** search with literal wildcard characters escaped; customer search also searches normalized contact identifiers and the current verified owners' vehicle registration/chassis. Vehicle search covers registration/chassis. Opportunity search covers customer display name and vehicle registration/chassis.

Customer sort is `name` / `name_desc`, with stable ID ties. Vehicle sort is `registration_asc` / `registration_desc`. Opportunity sort is `due_asc` / `due_desc`, null dates last and stable ID ties. Opportunity filters are `q`, `serviceType`, `timing`, `lifecycle`, `customerId`, `dueFrom`, `dueTo`, `currentOnly`; current-only defaults true. `dueFrom` is inclusive and `dueTo` exclusive. Null due dates do not match a dated interval.

Aggregate opportunity counts use the complete same filter predicate as the list, independent of page/pageSize. Customer/vehicle aggregate fields are explicitly labeled total configured scope population; local invoice aggregate is also scope-wide, not filtered opportunity attribution. Customer list `total` reflects its customer search. Customer detail is bounded to 100 ownership records and 100 service-context records per vehicle (the last 100 by stable record ID, not a claim of chronological recency); larger ownership collections require a future paginated detail API. Current opportunity history can be included with `currentOnly=false`; this reports retained cycles rather than inventing missing intervals.

## Commands and observed verification

No packages were installed or upgraded. Existing Node 22.23.2, Express, Zod, TypeScript and node:sqlite were reused. Compiled artifacts and the SQLite file remain ignored.

| Executed command/check | Observed result |
|---|---|
| `npm run build --prefix backend/service-autopilot` | Passed after correcting initial strict null/index typing errors; final backend tests also compile source and tests |
| `npm test --prefix backend/service-autopilot` | PASS: **44 tests**, 0 failed/skipped, 17.80 seconds in the final run; includes 4 original foundation tests and 40 P01/edge tests using temporary databases |
| `npm run typecheck --prefix backend/service-autopilot` | PASS separately on final source; shared contracts and strict backend checks |
| `npm run migrate --prefix backend/service-autopilot` | Passed through version 004; connection, foreign keys and WAL verified |
| `npm run seed --prefix backend/service-autopilot` | First successful run created 40 customers / 55 vehicles; later runs returned `seeded:false` without overwriting edits |
| `npm run generate --prefix backend/service-autopilot` | Processed 55, generated 54; repeated runs retained 54 unique current rows |
| `npm run verify:persistence --prefix backend/service-autopilot` | PASS across two owned Express processes: metadata and full domain aggregate counts survived restart; original display name restored |
| `npm run service-autopilot:build` | PASS: strict source/config/test/library checking and actual Vite production bundle; 2,311 modules, 3.46-second bundle stage |
| `npm run service-autopilot:test` | PASS: 8 tests in 2 files, 0 skipped, 2.79 seconds |
| Actual backend / isolated Vite startup | Passed on loopback 4317 / 5198; health, context, lists, aggregates and customer detail returned HTTP 200 through the frontend proxy |
| Actual frontend contract guards against live responses | PASS for customers, opportunities, customer detail and aggregate responses; no mock/fallback rows used |
| Existing root build, temporary outDir/cache preservation | Exit 2, same 112 diagnostic locations/codes; no new locations. Two messages reordered the same literal union members |
| Existing source-suite comparison | Initial 718 pass / 15 fail; extra receipt import timed out at 5 seconds. Isolated receipt rerun also timed out (46 pass / 1 fail). Confirmation full run: 719 pass / original 14 fail, 733 tests in 51 files |
| Browser attempt | Browser access host unavailable; minimized native Chrome windows could not be controlled after recovery. Actual rendering not claimed |
| Git/static preservation checks | Recorded initial status/hashes; preserved unrelated files, lockfiles, migration 001 and existing user work. Final exact inventory/check appended below |

Initial implementation failures were not hidden: strict TypeScript caught possibly undefined indexed values; an early seed/generate call before a successful build had no compiled domain CLI; the first executable seed rejected a transfer-before-purchase fixture and rolled back its entire transaction. Those issues were corrected without relaxing checking or editing applied migrations. The additional legacy receipt timeout was not repaired or given a larger timeout.

Small-dataset observations only: generation of 55 vehicles took 290, 262 and 287 ms in observed runs. Local proxy requests observed context 363 ms, aggregates 41 ms, two-customer page 258 ms, two-opportunity page 211 ms and customer detail 72 ms. These include local client/runtime overhead and are individual observations, not latency guarantees or statistically useful benchmarks. No 10,000/100,000 dataset benchmark was executed.

## Run and manually verify

From the project root:

```powershell
npm run build --prefix backend/service-autopilot
npm run migrate --prefix backend/service-autopilot
npm run seed --prefix backend/service-autopilot
npm run generate --prefix backend/service-autopilot
npm start --prefix backend/service-autopilot
```

In a second terminal:

```powershell
npm run service-autopilot:dev -- --host 127.0.0.1 --port 5198 --strictPort
```

Open `http://127.0.0.1:5198/service-autopilot.html#/service-autopilot` or the retained integrated route `http://127.0.0.1:5198/index.html#/service-autopilot`.

In VS Code, review the new files, run the build/tests above and compare Source Control with the preserved initial inventory. In the browser:

1. Confirm connected health, synthetic date, 40 customers and 55 vehicles. Confirm AI is not configured.
2. Inspect the customer table and Next/Previous pages. Search `Synthetic`, `DEMO R000001` and a demo contact prefix; inspect matching server totals and empty/error states.
3. Open a customer drawer and confirm registration, actual model name, purchase versus delivery dates, current ownership, milestone, due date/km, entitlement, communication and evidence. Customer 000001 has two vehicles.
4. Select Service opportunities. Confirm the database counts, then filter FREE/PAID and timing; totals must match the full result population, not just the page.
5. Use the explicit max-100 batch button twice. IDs/counts must not duplicate. No contract/advice/relationship opportunities should appear.
6. Inspect transfer vehicle `demo-vehicle-000054`, unverified-ownership vehicle 000053 and inactive vehicle 000055. Previous owners must not have new current opportunities after transfer.
7. Stop the ordinary backend and run `npm run verify:persistence --prefix backend/service-autopilot`; it refuses an occupied port and stops its own processes. Restart normally afterward.
8. Verify the existing application route/menu still opens. Existing legacy errors remain; no claim of whole-application production health is made.

For a separate benchmark dataset only (not executed here):

```powershell
npm run benchmark:generate --prefix backend/service-autopilot -- 10000
# or 100000
```

This creates `var/benchmark-10000.sqlite` or `var/benchmark-100000.sqlite`, refuses an existing file, uses deterministic generators and invokes opportunity batches of at most 100. It never uses the ordinary runtime database. Measure it before making any scale claim.

## Product-owner code walkthrough

Start with `syntheticPolicies()` to show that three versus five free services and different paid intervals are configuration. Follow `evaluateVehicle()` to explain why timing, benefit eligibility, communication and lifecycle are separate. Show the SQL uniqueness indexes and `saveEvaluation()` to explain idempotence, versioning and ownership-sensitive human history. Then show `CrmService.generateBatch()` and the paginated repository queries: the browser receives one bounded page and database-wide filtered counts. Finally, show the restart and boundary tests. No LLM, actual OEM policy or real customer data is needed to explain this implementation.

## Remaining limits

There is no production authentication, customer connector, master-editing UI, final Customer 360, polished operational worklist, appointment functionality, contracts/advice engines, live Agentic AI or ElevenLabs. Human disposition preservation is an internal repository boundary, not a new interaction-management UI/API. The benchmark generators exist but have not been run at scale. SQLite remains synchronous/experimental on the selected Node line. The inherited large CSS/header graph still yields a >500 KB bundle warning. Root production build and the original 14 test failures remain unresolved; the extra observed receipt timeout is documented as intermittent, with unknown exact cause.

No package installation, driver change, full formatting, lint sweep, Storybook, Playwright/screenshot suite, real data/secret access, external AI/voice calls, deployment or unrelated legacy repair was performed. Task-owned verification servers were stopped; existing user services were not stopped. Stop after P01.


## Exact phase file inventory and preservation

| Existing file changed | Reason |
|---|---|
| `backend/service-autopilot/.env.example` | Document synthetic scope and business clock defaults; no credentials added |
| `backend/service-autopilot/package.json` | Add explicit seed/generate/benchmark commands and include P01 tests; no dependency changes |
| `backend/service-autopilot/scripts/verify-persistence.mjs` | Verify actual domain counts as well as metadata across process restart |
| `backend/service-autopilot/src/app.ts` | Register domain API routes and structured domain/conflict errors |
| `backend/service-autopilot/src/config.ts` | Validate server-owned scope and injectable demo business date |
| `backend/service-autopilot/src/database.ts` | Expose the owned SQLite connection to the domain repository; preserve migration runner |
| `backend/service-autopilot/src/server.ts` | Pass validated scope/clock into API construction |
| `backend/service-autopilot/tests/foundation.test.ts` | Expect the latest additive migration version while preserving all four test cases |
| `docs/service-autopilot/DECISIONS.md` | Document P01 architecture choices without removing foundation decisions |
| `docs/service-autopilot/STATUS.md` | Record current P01 results while retaining P00.1 history |
| `packages/service-autopilot-contracts/src/index.ts` | Export new browser-safe domain DTOs and guards |
| `src/features/service-autopilot/ServiceAutopilotPage.tsx` | Mount the API-backed verification workspace alongside retained readiness |
| `src/features/service-autopilot/serviceAutopilot.css` | Scope workspace table, pagination and drawer styles |
| `tsconfig.service-autopilot.tests.json` | Strictly type-check the added frontend test file |

Created files:

```text
backend/service-autopilot/db/migrations/002_service_crm.sql
backend/service-autopilot/db/migrations/003_generation_constraints.sql
backend/service-autopilot/db/migrations/004_contact_search.sql
backend/service-autopilot/db/seeds/README.md
backend/service-autopilot/src/domain/serviceEngine.ts
backend/service-autopilot/src/domain/validation.ts
backend/service-autopilot/src/domainCli.ts
backend/service-autopilot/src/repositories/crmRepository.ts
backend/service-autopilot/src/routes/crmRoutes.ts
backend/service-autopilot/src/seeds/functionalSeed.ts
backend/service-autopilot/src/services/crmService.ts
backend/service-autopilot/tests/serviceEngine.test.ts
docs/service-autopilot/DATA_DICTIONARY.md
docs/service-autopilot/P01_REPORT.md
docs/service-autopilot/SERVICE_RULES.md
packages/service-autopilot-contracts/src/crm.ts
packages/service-autopilot-contracts/src/crmGuards.ts
src/features/service-autopilot/CrmWorkspace.tsx
src/features/service-autopilot/api/crmClient.ts
src/features/service-autopilot/crmWorkspace.test.tsx
```

Initial Git status, before P01 changes:

```text
M .gitignore
 M docs/component-contracts.md
 M docs/main-header-frd.md
 M package.json
 M src/components/app/AppDialog.tsx
 M src/components/app/AppDrawer.tsx
 M src/components/common/AppSidebar.tsx
 M src/components/common/AppTopHeader.tsx
 M src/components/common/appShellShared.ts
 M src/localization/i18nConfig.ts
 M src/main.tsx
 M src/routes/listRoutes.tsx
 M src/routes/routeConfig.ts
 M src/routes/routeScreens.ts
 M src/utils/catalogueViewModes.ts
 M src/utils/menuBuilderNavigation.ts
 M vite.config.ts
?? EXISTING_PROJECT_ASSESSMENT.md
?? SERVICE_AUTOPILOT_BASELINE.md
?? backend/service-autopilot/.env.example
?? backend/service-autopilot/.gitignore
?? backend/service-autopilot/db/migrations/001_application_metadata.sql
?? backend/service-autopilot/db/seeds/001_application_metadata.sql
?? backend/service-autopilot/package-lock.json
?? backend/service-autopilot/package.json
?? backend/service-autopilot/scripts/verify-persistence.mjs
?? backend/service-autopilot/src/ai/provider.ts
?? backend/service-autopilot/src/app.ts
?? backend/service-autopilot/src/cli.ts
?? backend/service-autopilot/src/config.ts
?? backend/service-autopilot/src/database.ts
?? backend/service-autopilot/src/server.ts
?? backend/service-autopilot/tests/foundation.test.ts
?? backend/service-autopilot/tsconfig.json
?? backend/service-autopilot/tsconfig.test.json
?? backend/service-autopilot/var/.gitkeep
?? docs/notification-drawer.md
?? docs/service-autopilot/DECISIONS.md
?? docs/service-autopilot/FOUNDATION.md
?? docs/service-autopilot/STATUS.md
?? packages/service-autopilot-contracts/package.json
?? packages/service-autopilot-contracts/src/index.ts
?? packages/service-autopilot-contracts/tsconfig.json
?? service-autopilot.html
?? src/features/notifications/NotificationDrawer.stories.tsx
?? src/features/notifications/NotificationDrawer.tsx
?? src/features/notifications/NotificationProvider.tsx
?? src/features/notifications/context.ts
?? src/features/notifications/demoAdapter.test.ts
?? src/features/notifications/demoAdapter.ts
?? src/features/notifications/domain.test.ts
?? src/features/notifications/domain.ts
?? src/features/notifications/fixtures.ts
?? src/features/notifications/index.ts
?? src/features/notifications/navigation.test.ts
?? src/features/notifications/navigation.ts
?? src/features/notifications/notifications.css
?? src/features/notifications/presentation.test.ts
?? src/features/notifications/presentation.ts
?? src/features/notifications/translations.ts
?? src/features/notifications/types.ts
?? src/features/service-autopilot/ReadinessContent.tsx
?? src/features/service-autopilot/ServiceAutopilotPage.tsx
?? src/features/service-autopilot/api/client.ts
?? src/features/service-autopilot/foundation.test.tsx
?? src/features/service-autopilot/serviceAutopilot.css
?? src/features/service-autopilot/standalone.tsx
?? src/pages/booking/BookingCatalogueView.tsx
?? src/pages/booking/BookingNewIntakeDialog.tsx
?? src/pages/booking/BookingPage.tsx
?? src/pages/booking/BookingPreviewDrawer.tsx
?? src/pages/booking/booking.css
?? src/pages/booking/bookingCatalogueData.ts
?? src/pages/booking/bookingLogic.test.ts
?? src/pages/booking/bookingLogic.ts
?? src/pages/booking/bookingQueue.ts
?? src/pages/booking/bookingStore.ts
?? tsconfig.service-autopilot.config.json
?? tsconfig.service-autopilot.json
?? tsconfig.service-autopilot.tests.json
?? vite.service-autopilot.config.ts
```

Preservation check: **1493 pre-existing tracked/non-ignored untracked files** recorded; **14 intended existing files changed**, **20 new files**, **zero unexpected changes or missing files**. Root and backend lockfiles, migration 001, prior reports, existing routes/shell, and all pre-existing booking/notification work remain unchanged. Generated outputs and the synthetic runtime database are ignored. Initial hashes/status and command logs are under `%TEMP%\service-autopilot-p01`. Temporary test databases were cleaned up only within explicitly verified temporary directories.
