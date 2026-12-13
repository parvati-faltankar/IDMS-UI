# P04 — engagement, dispositions, appointments, follow-ups and Calendar

Date:12 December2026, Asia/Calcutta. Existing branch/work preserved; no commit/reset/stash/discard. Synthetic business clock: **10 December2026,09:00 Asia/Kolkata**. This is a local synthetic role simulation with **no production authentication**.

## Outcome and completion boundary

Implemented the existing React Customer360 workflow for recording actual responses, independently dispositioning opportunities, explicitly accepting a persistent available service slot, atomically committing intended changes and reading resulting booking/task/activity/calendar records. Calendar is enabled in the existing shell; no separate framework or static HTML replacement was introduced. AI/voice/outreach/final Growth Dashboard remain unavailable.

The executable completion gate passes: actual HTTP flagship transaction on a consistent temporary database, independent SQLite final-place concurrency test, restart persistence, all192 backend tests (118 previous +74 P04), all36 frontend tests (23 previous +13 P04), backend strict compilation/typecheck and independent frontend strict production build. **Browser click/focus/viewport acceptance remains unverified** because both browser and native automation helpers failed. API/SSR tests are not claimed as interactive browser evidence.

No interaction or appointment creates verified commercial conversion, service history, contract issuance or realized revenue. The live flagship slot remains unused with2/2 places; the live database has0 appointments/0 interactions from automated verification.

## Preservation and migrations

Before schema edits, recorded Git status and SHA256 for **1,543 existing nonignored source files**; created a consistent `node:sqlite.backup` of the actual populated006 database. No raw live SQLite/WAL file copy was used as the original backup.

Migration `007_engagement.sql` is additive. `scripts/verify-p04-migration.mjs` applies it on a consistent populated copy, snapshots every original domain table row, checks original migration ledger rows, initializes persisted calendar inventory and checks equality/FKs. The same check with `--apply` migrated the actual local database. Both preserved **all1,250 rows across34 P03 domain tables exactly**, including230 stored opportunities/evaluations, original human/source records,40customers,56vehicles and all prior signals. Foreign keys are clean;001–006 checksums and both lockfiles remain unchanged.

Final source-hash comparison: all1,543 original files still exist, no missing files;21 existing files changed, all within the P04 ownership list below. Original unrelated shell/header/routes/localization/booking/notification changes and root package/config work are byte-identical to the starting snapshot. No dependency installation/upgrade or unrelated source repair occurred. Final live comparison again found **zero P03 table-row differences**.

Retained local evidence (ignored runtime/temp artifacts):

- Initial source hashes/status/backup/row snapshot/final comparison: `%TEMP%\service-autopilot-p04-5274d3c6b5ad4b9db768506c1bbba563`.
- Populated-copy migration: `%TEMP%\service-autopilot-p04-migration-O7ODaX\before.sqlite`, `populated-copy.sqlite`, `preservation-evidence.json`.
- Live migration backup/evidence: `%TEMP%\service-autopilot-p04-migration-C69z1f\before.sqlite`, `preservation-evidence.json`.
- Actual temporary flagship HTTP evidence/database: `%TEMP%\service-autopilot-p04-api-yXWodi\actual-api-evidence.json`, `flagship.sqlite`.
- Final backend suite output: `%TEMP%\service-autopilot-p04-backend-final.log`.

Test-created databases under the specifically named P04 test temp root are removed after their tests; retained migration/API evidence is not a project input. `backend/service-autopilot/var/p04-evidence-path.txt` points to the initial evidence and is ignored under the existing backend ignore rule.

## Persistent model and synthetic operating policy

Migration007 adds calendar configuration, actual slots/capacity, interactions, interaction/opportunity links, follow-up tasks/task links, appointments/appointment links/history, audit events and idempotent receipts. Existing `opportunity_dispositions` remains the sole commercial human-disposition store. Stable IDs, configured scope, original customer/vehicle/ownership/source references, record versions, actual timestamps, relational FKs/status/capacity checks and unique links are retained.

Default persisted calendar: Monday–Saturday09:00–17:00;13:00–14:00break;60minute slots;2vehicles per slot;Asia/Kolkata;14civil days including today (last bookable day+13).12December2026 11AM is explicitly closed with a stored reason.2PM is an operating slot, initially2places. No decorative/hash availability or browser appointment persistence is reused. Active CONFIRMED/ARRIVED reservations consume one vehicle count; terminal/rescheduled records release it through triggers in the same transaction. There is one active appointment per dealer/vehicle across CREs.

The validated expected-version/idempotent calendar configuration API supports operating days/hours/breaks/closures/duration/capacity, operational time and fatigue parameters. Future appointment records block reconfiguration for explicit review; no accepted booking is silently rewritten. Horizon remains fixed14 in this initial phase. No admin editor or authenticated admin role exists.

Synthetic operationalNow is businessDate + configured09:00; actual created/updated/audit timestamps use server time. This intentionally resolves the inherited P01/P02 split where businessDate is synthetic but clock.now is real. Dates/slot comparisons do not accidentally use the machine’s12December date. Policy and source fingerprints use the configured civil business date. Advance synthetic time deliberately for arrival/no-show/due-task testing; no automatic scheduler is supplied.

Transport is unsupported. Pickup/drop are disabled in the UI with an explicit reason; API proposals validate conditional instructions then reject the unsupported capability. Self-drop is explicitly accepted. FREE requires independent current verified entitlement; unknown/expired evidence is not silently interpreted as free or substituted with a paid booking.

## Exact fields and lifecycle mapping

FIELD_SPECIFICATION.md specifies each new input/context/output field and retained UI filter, including type/control/editability/requiredness/default/source/limits/allowed values/dependencies/client/server/DB validation/error/boundary evidence. The shared request/response/proposal types are `packages/service-autopilot-contracts/src/engagement.ts`; strict schemas are `domain/engagementValidation.ts`.

Interaction records include server ID, customer/selected vehicle/current ownership/selected CRE, channel, purpose, status, actual occurredAt, actual connected response≤2000, notes≤2000, classification/evidence, independent reviewed opportunity rows, conditional callback/booking, source fingerprint, approval and stable idempotency key. Channel, eligibility, consent and actual outcome stay separate. Classified incoming/internal captures do not change permissions or authorize future promotion. Internal review cannot assert customer acceptance/refusal/booking/commitment.

| Reviewed outcome | Actual stored commercial effect |
|---|---|
| Accepted | IN_PROGRESS, current source eligibility/cycle/version/ownership required |
| Declined, scope none | DECLINED for that opportunity only |
| Explicit permanent decline | Existing supported P02 customer_vehicle/vehicle scope with human evidence; not inferred from “not today” |
| Deferred with agreed linked future callback | DEFERRED + OPEN task |
| Deferred without agreed callback | Interaction outcome only, no lifecycle/date invention |
| Discussed / unchanged | Interaction link only; commercial document/version unchanged |
| Unmentioned | Entire commercial document/version unchanged |

Terminal/historical outcomes cannot be overwritten through conversation. The old `/opportunities/:id/dispositions` HTTP URL now requires the same reviewed command and delegates the same transaction service; bare P02-like lifecycle payloads and COMPLETED conversational outcomes fail. This is an intentional compatibility tightening documented in DECISIONS.md. Original internal verified source fixture methods/engine regressions remain intact.

Ordinary opportunity-only decline may later be explicitly accepted with current eligibility/version/evidence; permanent decline remains blocked across its actual supported scope. Actual disposition recording timestamps plus sequence-bearing IDs make equal-timestamp ordering deterministic in the existing P02 evaluator. Tests exercise decline→acceptance→regeneration for SERVICE and CONTRACT; actual customer interaction time remains separately persisted.

Appointments store accepted service type, optional concerns≤1000, civil date/slot/version, pickup/dropfalse, conditional instructions≤500, eligible same-vehicle SERVICE/FUTURE_ADVICE links, explicit customer acceptance/evidence, status/history, versions and real timestamps. CONTRACT purchases cannot be linked as completed service appointments.

Appointment matrix: CONFIRMED→ARRIVED/NO_SHOW/CANCELLED/RESCHEDULED; ARRIVED→COMPLETED/CANCELLED; terminal statuses have no outgoing transitions. Arrival/completion cannot occur before slot start; no-show cannot occur before slot end. Cancellation/action evidence is required≤500. Reschedule requires a different available target, current source/record/slot versions and renewed explicit acceptance; original becomes RESCHEDULED and linked replacement CONFIRMED. Capacity/history/audit are atomic. Operational completion never marks a commercial opportunity COMPLETED.

Tasks store ID/customer/optional vehicle/ownership/source interaction/opportunity references/type/purpose/assigned CRE/agreed future instant/evidence/status/notes/timestamps/resolution evidence. UI supports agreed CALLBACK; INTERNAL_REVIEW is API-only. Opening a task/customer does not complete it. Only explicit OPEN→COMPLETED/CANCELLED with evidence/reason is allowed. Future callbacks hold optional unsolicited service/promotion until due or explicitly resolved. Due callbacks use band2 after safety and remain subject to current owner/active customer/callback permission/fatigue. Summaries update on affected commands/existing maintenance, without background scheduling.

Recorded NO_SHOW, CALLBACK_HOLD and CONTACT_FATIGUE feed separate actual relationship signals; they are not extra leads. Synthetic conservative fatigue defaults to3recorded non-cancelled outbound attempts in24hours, holding the next outbound attempt. It is a configurable policy, not a predictive model or inferred explanation of customer behavior.

## Transaction, conflict and concurrency evidence

`EngagementService.receipt/save` uses existing repository BEGIN IMMEDIATE/nested savepoints. It validates shape then scope, obtains the transaction, checks existing receipt, active actor, authoritative owner/source fingerprint, contact gates, row versions/current eligibility, callback and booking state. Interaction, independent disposition rows/projections, tasks/links, confirmed appointment/links/history, audit, customer summary and receipt all commit or roll back together. Every invalid booking case compares full before/after snapshots including summaries, slots, dispositions and audit; no partial save is accepted.

Receipts store a canonical SHA256 of command kind/entity/payload under a dealer/outlet/key PK. Identical retry returns original IDs; same key/changed payload returns409. Source fingerprints cover source content, opportunity versions, policy and business date. Client stable keys survive uncertain transport errors; an independent lock and pending-disabled controls prevent duplicate submits.

The actual capacity race uses **two Node worker threads with independent SQLite connections** against the same temporary file and expected final-place version. One of the two valid requests succeeds, the other returns409; occupied equals2, exactly2appointments/2interactions total including the initial booking, FK check clean. It is not merely two sequential in-memory calls. High-load/stress benchmarking remains deferred.

Structured409 responses contain `error.code`, message, requestId and `error.conflict` resource/id/reason plus available version/capacity details. UI retains response/evidence/outcomes, refreshes real context/availability/opportunity versions, clears slot acceptance/review and requires fresh human confirmation. An explicit prepare-without-booking action returns to review of the changed command; it never silently saves a partial transaction. Interactive browser recovery remains a manual acceptance item.

## Actual API examples and observed results

Endpoints below are under `/api/service-autopilot/v1`:

| Endpoint | Observed behavior |
|---|---|
| GET `/operations/context` | Actual3employees, no-authentication label, calendarVersion1,2026-12-10T03:30:00.000Z operationalNow |
| GET `/operations/draft-context?customerId=...&vehicleId=...` | Current verified ownership ID + authoritative source fingerprint |
| GET `/operations/calendar?from=2026-12-12&to=2026-12-13&actorId=demo-cre-1` | Actual persisted slots,11AMclosed,2PMcapacity2/occupied0/live remaining2 |
| POST `/operations/engagements` | Actual temporary flagship HTTP201 and persisted response below |
| POST `/operations/appointments/:id/actions` | Expected-version reviewed lifecycle/reschedule/cancel |
| POST `/operations/tasks/:id/actions` | Explicit expected-version completion/cancellation |
| GET `/operations/activity?customerId=...&vehicleId=...` | Persisted interaction/booking/task/status history, next commitment |
| POST `/operations/calendar-configuration` | Active-actor/scoped/versioned/idempotent policy update; blocked by future appointment records |

The actual flagship script obtains real ownership/fingerprint/opportunity versions/slot ID first. Its reviewed command uses customer `demo-customer-000007`, vehicle `demo-vehicle-000007`, active CRE, explicit incoming classification/evidence, the exact user roleplayed response, paid accepted/RSA opportunity-only declined, no callback, PAID12December2PMself-drop with explicit acceptance/evidence, paid opportunity link and a stable key. Full actual command/result/activity are retained in the JSON evidence file above.

Observed response projection (real generated IDs from the temporary API check):

```json
{
  "httpStatus": 201,
  "interactionId": "interaction_85cf3b47-9a35-4754-8c78-51d37c2d017c",
  "appointmentId": "appointment_74082712-6f54-451c-901e-5f154d181298",
  "startsAt": "2026-12-12T08:30:00.000Z",
  "status": "CONFIRMED",
  "paidLifecycle": "IN_PROGRESS",
  "rsaLifecycle": "DECLINED",
  "brakeLifecycle": "OPEN",
  "unmentionedRecordsPreserved": 7,
  "idempotentRetry": true,
  "taskCount": 0
}
```

The real live proxy on5198 passed health/schema007/operational-context/calendar/Customer360 shared guards, and both independent/integrated HTML entries returned200. Its flagship vehicle has5evaluations; customer has9across2vehicles. Live2PMremains2/2 and0appointments. No fictional success state or live booking was introduced by verification.

## Executed checks and results

| Actual command/check | Result |
|---|---|
| Scoped Get-Content/rg/git status/hash reads | Read relevant source/contracts/migrations/docs/tests; preserved unrelated work |
| Initial Node child-process preservation attempt | `spawnSync git EPERM`; corrected by direct shell Git capture + Node hashing/SQLite backup; no source mutation |
| `npm run build --prefix backend/service-autopilot` | Backend/shared strict compilation passes; initial unused imports corrected |
| `npm test --prefix backend/service-autopilot` | Final192pass,0fail,0skipped; includes original118,74P04; actual backend compilation + test compilation |
| Targeted `node --test .../engagement.test.js` | First68P04cases passed; final suite includes expanded74cases |
| `npm run typecheck --prefix backend/service-autopilot` | Shared/backend strict noEmit passes |
| `npm run service-autopilot:test` | Final5files,36pass,0fail,0skipped; original23retained |
| `npm run service-autopilot:build` | Strict app/config/test typechecks and real independent production bundling pass |
| `node .../scripts/verify-p04-migration.mjs` then `--apply` | Consistent backup,34tables/1,250rows exactly preserved,007applied, FKclean |
| `node .../scripts/verify-p04-engagement.mjs` | Actual temporary HTTP201flagship, identical retry, activity read,7unchanged records, FKclean |
| Inline actual fetch through existing5198proxy | Schema007, actual shared response guards,11AMclosure,2PM2/2, both HTML200 |
| Verified task-owned4317PID, stopped it and repeated approved `npm start --prefix backend/service-autopilot` | Reloaded only the task-owned backend to serve final lifecycle-ordering fixes;5198frontend preserved; final proxy health007 |
| Independent SQLite worker race | Exactly1last-place winner /1conflict; capacity and row counts exact |
| Source and live-row final comparison |1,543original files present,21scoped existing-file changes,0P03rowchanges,0liveappointments |
| `git diff --check` | Pass; inherited line-ending warnings only |

Initial Node test-runner sandbox execution failed `spawn EPERM`; rerun of explicitly requested isolated tests/builds with subprocess access passed. No error was counted as a passing test. Existing Node22.23.2 SQLite experimental warning is retained. Frontend bundle remains large (about1.41MBJS/414KB gzip and951KBCSS/115KB gzip); Vite chunk/plugin timing warnings are recorded, thresholds unchanged.

Automatic approval review initially rejected backend startup under AGENTS.md’s application-running restriction. Work continued on unaffected checks/documents. The user then explicitly approved local4317startup; the backend was started successfully and remains running. The existing5198frontend process was not restarted or stopped.

Browser verification: read the computer-use skill, discovered the actual Chrome Service Autopilot window, then native state capture timed out; recovery reported missing helper. Browser-use inventory also failed helper startup with OS error3. No screenshots, forced input, Playwright/Cypress/Selenium or security/input-protection bypass. No successful rendered interaction/viewport result is claimed.

Intentionally not run: root full-repository build/test/lint/format, dependency/package installation, Storybook, screenshot tools, Playwright/Cypress/Selenium, production server/deployment, large benchmark, live AI/voice/calls/messages or real-data ingestion. The P03 historical report’s unrelated root112diagnostics/14failingtests were not rerun, repaired or represented as passing.

## Technical ownership / files changed and exact reason

| Actual source paths/functions | Reason |
|---|---|
| New `backend/service-autopilot/db/migrations/007_engagement.sql` | Add operational entities/FKs/indexes/capacity triggers/receipts without changing prior rows/checksums |
| New backend `src/domain/engagementValidation.ts` | Strict field/cross-field reviewed command, booking/task/status/configuration validation |
| New `src/services/engagementService.ts:EngagementService` | Authoritative context/clock/calendar, reviewed atomic save, permission/ownership/eligibility/version checks, lifecycles, history/audit/idempotency |
| New `src/services/operationalRelationship.ts:operationalRelationship` | Actual due/future callbacks, recorded attempts and no-show evidence into existing engine extension |
| New `src/routes/engagementRoutes.ts`; existing `routes/crmRoutes.ts`, `routes/commercialRoutes.ts` | Register real operational APIs and close bare disposition HTTP bypass through same service |
| Existing backend `src/app.ts` | Preserve structured409conflict details in existing error envelope |
| Existing `domain/relationshipEngine.ts`, `domain/commercialValidation.ts`, `services/commercialCoordinator.ts`, `services/businessQuery.ts` | Consume operational evidence, maintain safety/permission priority and expose new signal enum without a competing lead store |
| New shared `src/engagement.ts`; existing `src/index.ts`, `src/commercial.ts` | Typed proposal/reviewed/operational contracts and guards, conflict envelope, signal/extension types |
| New frontend `OperationsContext.tsx`, `EngagementPanel.tsx` | Actual demo employee/clock context and contextual prefilled manual review/capture/booking drawer |
| New frontend `OperationalActivity.tsx`, `CreCalendar.tsx` | Persistent history/commitment/booking/task cards and real Calendar/status actions/customer-slot handoff |
| New `api/engagementClient.ts`, `api/reviewedCommand.ts` | Validated operational reads/writes, actionable errors/abort behavior, stable retry keys/submission lock |
| Existing `Customer360Page.tsx`, `OpportunityWorkspace.tsx`, `ServiceAutopilotPage.tsx`, `serviceAutopilot.css` | Extend same screen/router/theme, contextual keyed drafts, My Customers, Calendar route and scoped responsive controls |
| New backend `tests/engagement.test.ts`, `tests/engagementRaceWorker.ts`; existing `tests/foundation.test.ts`, backend `package.json` | Retain prior tests; update latest schema expectation; include74P04checks/real SQLite workers in isolated test command only; no dependency declarations changed |
| New frontend `EngagementWorkspace.test.tsx`; existing `tsconfig.service-autopilot.tests.json` |13P04field/client/review/scope/retry/render tests with strict test compilation |
| New `scripts/verify-p04-migration.mjs`, `scripts/verify-p04-engagement.mjs` | Reproducible consistent-copy preservation and real temporary flagship HTTP evidence |
| New REQUIREMENTS_TRACEABILITY/FIELD_SPECIFICATION/BUSINESS_RULES_REGISTER/P04_REPORT; updated STATUS/DECISIONS/DATA_DICTIONARY/UI_SPEC/DEMO_SCENARIOS | Actual implementation/test/field/rule ownership, explicit gaps and manual handoff, historical sections retained |

No original migrations, lockfiles, dependency declarations, environment/CI/global configs, root package/route/shell changes, unrelated booking/notification work, previous reports or original source records were edited.

## Coverage gaps and manual handoff

- Exact browser/keyboard/focus/viewport acceptance at360/390/768/1024/1280/1440px remains pending. DOM conflict recovery, Calendar→Customer360 handoff, My Customers employee switching and no-booking alternative are implemented with API/client/SSR evidence, but not claimed interactively verified. UI_SPEC and DEMO_SCENARIOS provide concrete steps for VS Code/browser review.
- No production authentication/authorization; this is explicit scoped synthetic role simulation. No real call/message sender, transport capacity, background scheduler, AI proposal producer, live Anthropic/ElevenLabs or final Growth Dashboard.
- Calendar configuration and INTERNAL_REVIEW task creation are API maintenance capabilities, not additional UI editors. Existing future appointment records deliberately block operating-policy changes; complex reconciliation is deferred.
- Contextual history/calendar are bounded and return explicit requires-pagination errors when exceeded; a full unbounded operational history export is not implemented. Sustained high-concurrency/large-population benchmarks are not claimed.
- Future callback summaries refresh with affected commands or existing explicit maintenance; advancing the business clock requires explicit reevaluation for persisted queue priorities. Current contact/booking validation always rechecks authority in the transaction.
- Historical independently paid-completion queries remain **UNSUPPORTED and unresolved**: incomplete source classification cannot be turned into fictional missed paid visits. Existing422behavior/tests remain.

Manual starting point in VS Code: inspect REQUIREMENTS_TRACEABILITY and FIELD_SPECIFICATION beside `EngagementPanel.tsx`, `engagementValidation.ts`, `engagementService.ts` and migration007; open the flagship URL, select demo CRE, follow the exact roleplay/review steps, then inspect Calendar/activity. Manual live booking intentionally consumes a place; automated verification left the slot intact. Stop after P04.
