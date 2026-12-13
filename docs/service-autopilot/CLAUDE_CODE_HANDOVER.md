# Service Autopilot — Claude Code handover

Prepared: **12 December 2026 (Asia/Calcutta)**. Repository: `D:\iDMS-UI\IDMS-UI`.
Inspected branch: `IDMS-ANKIT`; HEAD: `5d3ba7a` (`ui changes`).

This document consolidates repository inspection and existing phase reports so Claude Code can resume from the current working tree. It does not authorize additional development or certify that the current application, providers or tests work. No application, test suite, build, provider call or database operation was run to prepare it.

## 1. Start here and preserve the workspace

1. Read the root [AGENTS.md](../../AGENTS.md), then this document and the latest entries at the top of [STATUS.md](STATUS.md).
2. Inspect `git status --short` before editing. Continue only the next task requested by the user; handing over the project does not authorize completing the entire backlog.
3. Preserve all existing modifications and untracked files. Do not reset, discard, clean, checkout over or broadly rewrite the working tree. Do not stage or commit without a request.
4. Use targeted source reads and static checks first. Do not start/restart applications, run builds/full suites, install dependencies, automate browsers, take screenshots or run Storybook without explicit authorization under AGENTS.md. Do not interpret historical approvals in phase reports as renewed permission.
5. Do not seed, regenerate, migrate or reset the existing database just to resume work. Protect runtime data and backups; use consistent isolated copies for authorized destructive or transactional experiments.
6. Keep credentials server-side. Never include ignored `.env` contents, API keys or realtime tokens in reports, logs, commits or frontend configuration.

### Working-tree warning

Most Service Autopilot implementation is currently **untracked**, including its frontend, backend, contracts, docs, standalone entry and isolated configuration files. The root manifest, Vite configuration and shared shell/navigation files also have tracked modifications. A checkout of HEAD alone will not reproduce this state.

There is other existing work in notification, booking, localization, navigation, shared dialogs/drawers and brand styles. Preserve it. Do not attribute every dirty file to Service Autopilot or this handover. Moving to another machine requires preserving the working files and separately handling ignored runtime/configuration data; a commit hash alone is insufficient.

## 2. Architecture and source map

```text
Integrated index.html hash route     Independent service-autopilot.html
                    \                /
                     ServiceAutopilotPage
              Existing shell, theme and localization
                               |
                 /api/service-autopilot/v1
                               |
                  Express backend, loopback:4317
                               |
                Node node:sqlite -> persistent SQLite
```

| Area | Primary source / responsibility |
| --- | --- |
| Feature frontend | `src/features/service-autopilot/`; route composition in `ServiceAutopilotPage.tsx`, standalone mount in `standalone.tsx` |
| Operations and identity | `OperationsContext.tsx`, `crePresentation.ts`; synthetic CRE selection and business context |
| Today / worklists | `TodayWorkspace.tsx`, `todayWork.ts`, `OpportunityWorkspace.tsx`, `CrmWorkspace.tsx` |
| Customer engagement | `Customer360Page.tsx`, `EngagementPanel.tsx`, `OperationalActivity.tsx`, `queueNavigation.ts` |
| Calendar | `CreCalendar.tsx`; existing reviewed operational workflows |
| Growth | `GrowthDashboard.tsx`, `GrowthVisualizations.tsx`, `GrowthBusinessFindings.tsx`, `GrowthRecords.tsx` |
| Assistant | `BusinessAssistant.tsx`, `AiCopilot.tsx`, `AiAssistantDrawer.tsx`, `AssistantSessions.tsx`, `assistantResults.ts` |
| Voice and follow-ups | `VoiceInput.tsx`, `VoicePopup.tsx`, `realtimeVoice.ts`, `voiceAudio.ts`, `voicePlayback.ts`, `conversationBehavior.ts`, `conversationExport.ts` |
| Browser API adapters | Feature `api/` directory; shared transport, query clients and reviewed commands |
| Backend | `backend/service-autopilot/src/`; `app.ts`, `server.ts`, `config.ts`, `database.ts` |
| Domain and persistence | Backend `domain/`, `services/`, `repositories/`, `db/migrations/`, `seeds/` and CLI entry points |
| AI runtime | Backend `src/ai/`; provider, runtime, instructions, tools, schemas, evidence/output validation and proposal validity |
| Voice HTTP boundary | Backend `src/routes/voiceRoutes.ts` |
| Contracts | `packages/service-autopilot-contracts/src/`; CRM, commercial, engagement, business query, AI and Growth DTOs/guards |
| Isolated frontend tooling | `vite.service-autopilot.config.ts` and the three `tsconfig.service-autopilot*.json` files |

Frontend filenames above are relative to `src/features/service-autopilot/` unless qualified.

### Runtime and entry points

- Frontend: React 19, TypeScript, Vite, MUI and existing project components/design tokens.
- Backend: Express 5, Zod, official Anthropic SDK and built-in Node SQLite. Manifest-supported Node range: **>=22.23.2 <23**. Historical inspected runtime: Node22.23.2 / npm10.9.8; not rechecked during handover preparation.
- Backend owns its manifest, lockfile, builds, migrations and tests. The contracts package is a local file dependency and is compiled by backend build scripts. Frontend imports contract source.
- API prefix: `/api/service-autopilot/v1`. Backend defaults to `127.0.0.1:4317`. Frontend Vite proxy targets that port.
- Database default: `backend/service-autopilot/var/service-autopilot.sqlite`, using WAL and foreign keys. There are nine migration files; schema009 was last reported applied. No live database inspection was performed for this handover.
- Six sidebar destinations: Today, Opportunities, Customers, Calendar, Growth Intelligence, Settings & Integration. Preserve existing saved-menu customization and per-route highlighting.
- Last reported frontend port: **5198**. Both entries were historically HTTP200. These are inspection URLs if that server is still available, not a current liveness claim:
  - `http://127.0.0.1:5198/service-autopilot.html#/service-autopilot/today`
  - `http://127.0.0.1:5198/index.html#/service-autopilot/today`
- Check source/build/runtime alignment when resuming. An existing process can serve old compiled code. Do not restart unrelated or unidentified processes.

### Configuration names only

Safe defaults are documented in `backend/service-autopilot/.env.example`. Relevant fields include `HOST`, `PORT`, `DATABASE_PATH`, `AI_PROVIDER`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `AI_TIMEOUT_MS`, `AI_MAX_TOOL_CALLS`, `SYNTHETIC_DEALER_ID`, `SYNTHETIC_OUTLET_ID`, `DEMO_BUSINESS_DATE`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_TTS_MODEL` and `DEMO_REVENUE_ESTIMATES`.

AI defaults to unavailable unless configured. Credentials/provider access have not been verified in this handover. Do not replace the ignored environment file or infer its contents from the example. Voice model defaults in the example and route fallback differ; inspect the actual configuration safely if relevant to an authorized task.

## 3. Current implementation and acceptance checkpoint

### Established behavior to retain

- Service Autopilot is an isolated CRM module within the existing iDMS repository, with its own durable backend. Reuse shared presentation through feature adapters instead of copying or redesigning the application shell.
- CRM/service/commercial evaluation, evidence, reviewed interactions, independent dispositions, callback tasks, appointment lifecycles, idempotency and audit are implemented and documented through P01–P04.
- P06 adds source-verified commercial outcomes, a synthetic DMS event boundary, Today, Growth, paginated evidence and explicit AI growth investigation. This is not a verified external DMS integration.
- Today correction: Alia default, compact priority grid, complaint-specific vehicle binding, curated actual counts/potential, canonical drill-downs, compact/fullscreen conversation and selected-CRE scope enforcement are documented as implemented.
- Growth correction: standard catalogue header, six financial populations with matching drill-downs, business findings, exact-fingerprint saved investigations and contextual floating assistant are documented as implemented.
- Growth sample work added 36 dedicated synthetic customers/vehicles and 18 source-verified outcomes. STATUS records preservation of 1,431 original rows across 53 tables and a pre-write backup at `backend/service-autopilot/var/service-autopilot.sqlite.before-growth-samples-1797074247120.sqlite`. These are historical observations, not a fresh integrity check or permission to rerun the seed.

### Newer source is ahead of the reports

The current source contains capabilities beyond the older Today/P06.2 notes:

- Backend ElevenLabs endpoints for realtime single-use tokens, bounded recorded-audio transcription and MP3 spoken replies. Long-lived provider credentials stay on the server; realtime tokens support the browser websocket session.
- Popup realtime microphone capture, live transcript display, shared microphone ownership, cancellation and cleanup; inline recorded input also exists.
- Embedded assistant voice mode automatically submits completed transcripts, plays spoken replies and can resume listening. Inline voice input appends editable text. **Do not describe all microphone use as edit-before-send.**
- English/Hindi/Marathi request choices and additional model response-language handling, including Hinglish and Marathi-English.
- The business assistant sends up to two recent completed exchanges containing abbreviated questions, answers and query summaries as bounded, untrusted context. Instructions require fresh tool validation. This is not proof of durable canonical multi-turn population identity.
- Optional structured `conversationalAction` supports follow-up navigation and CSV export after an earlier completed answer. CSV export reads all matching pages up to 10,000 rows, retains query scope, performs total/duplicate checks, quotes cells and neutralizes formula prefixes. These checks should not be presented as a transactional snapshot guarantee.
- Assistant sessions preserve drafts/exchanges in component memory, bounded to six exchanges/eight contexts, with actor/context isolation; this is not durable conversation storage.
- Test files exist for realtime voice, playback, voice input, conversation behavior and export. A live voice verification script also exists and makes external ElevenLabs/Anthropic calls. **Do not run that script as a local smoke check.**

These are source-inspected capabilities. Their current test results, runtime loading, real microphone behavior and provider acceptance were not established here. Older reports saying ElevenLabs or all conversational work has not started must be read as historical. Do not overwrite this newer work to reproduce an older plan.

### Open gates and next-task candidates

| Gate | Last supported state | Continuation boundary |
| --- | --- | --- |
| P06.2 live interpretation | Latest documented pass accepted 2/3 scenarios: planning and restricted handling passed; clear temporary RSA refusal was left unchanged | Generic prompt clarification is present but live-unverified. A new external evaluation needs explicit authorization; keep semantic acceptance strict. |
| Canonical multi-turn / reviewed conversational preparation | Reports mark Gate2 pending; current source adds recent-query context and follow-up actions | Reconcile source with requirements before deciding what remains. Recent text/context is not a retained authoritative population or permission to execute transactions. |
| Voice experience | Realtime, playback and continuous interaction exist in source | Establish focused local evidence, authorized provider evidence and manual microphone acceptance separately. |
| Today/Growth presentation | Latest corrections implemented and historically checked | Rendered layout, interaction, both-entry and Product Owner acceptance remain pending. |
| Scale / production readiness | No current acceptance established | Do not claim lakh-scale performance, causal uplift, real authentication or complete legacy history coverage. |

The user must select the next development task. Existing reports' historical “stop here” checkpoints explain sequence; they do not erase later work or authorize further phases.

## 4. Business invariants and regression anchors

Use [SERVICE_RULES.md](SERVICE_RULES.md), [BUSINESS_RULES_REGISTER.md](BUSINESS_RULES_REGISTER.md), [FUTURE_ADVICE_RULES.md](FUTURE_ADVICE_RULES.md), [CONTRACT_RULES.md](CONTRACT_RULES.md) and [BUSINESS_QUERY_CONTRACT.md](BUSINESS_QUERY_CONTRACT.md) for exact rules.

- Synthetic scope defaults to `demo-dealer` / `demo-outlet`. CRE selection is a **simulation, not authentication**. `demo-cre-2` displays as Alia; retain a valid saved selection instead of always forcing the default.
- Default synthetic business date is **2026-12-10**, operational timezone Asia/Kolkata. Do not substitute the actual date. Civil-date query ranges are generally half-open; distinguish period reporting from current snapshots.
- Eligibility and urgency come from deterministic verified source rules. AI must not invent eligibility, mileage, free entitlement, prices, contact permission or slot availability. Unknown information stays unknown; a valid free-service potential can be ₹0.
- Keep source ownership, vehicle, opportunity, policy/version and assignment references exact. A customer with multiple vehicles is not interchangeable vehicle context. Complaint recovery binds the complaint's actual vehicle.
- Each opportunity has its own disposition. Temporary refusal is an opportunity-only decline for the current occasion; it does not imply permanent refusal. Unmentioned needs stay unchanged. Do not invent callbacks or agreed times.
- Contact restrictions are separate from service need and urgency. Internal review is not permission for outbound contact. Do not send calls/messages or format synthetic contact tokens as real callable numbers.
- Reviewed operations retain fresh evidence/version checks, explicit human confirmation, atomic writes, idempotency receipts and actual capacity validation. Do not let AI set review/approval credentials or silently save a partial transaction.
- **Booking is not conversion or realized revenue.** Verified source fulfilment and invoice evidence drive outcomes; replay must not duplicate commercial attribution. Preserve independent RSA/advice state and recurrence anchors.
- Monetary contracts use paise; UI renders INR rupees. Do not divide twice or append “paise” to already formatted currency facts. Keep potential, fictional demo estimates, verified revenue and contribution distinct.
- `DEMO_REVENUE_ESTIMATES` is opt-in fictional pricing for the synthetic scope. Unknown values outside that mechanism must not become fabricated revenue.
- Growth aggregates and drill-downs must represent the same financial population, CRE, category and reporting range. Retain exact scope when navigating back or investigating.
- Preserve provider budgets, deadlines, evidence/intent checks and explicit fallback labels. A completed schema-valid AI proposal can still fail semantic acceptance.

### Flagship scenario

See [DEMO_SCENARIOS.md](DEMO_SCENARIOS.md) and [P06.2_REPORT.md](P06.2_REPORT.md).

- Customer: `demo-customer-000007`; vehicle: `demo-vehicle-000007`; CRE: `demo-cre-2`.
- Paid service: `opp_c4f924a269d9c784cbff6930`; RSA: `opp_29d6c803c26b653a2c27f490`; brake: `opp_408da7588d9a08fd0e43bfa7`.
- Expected interpretation: accept paid service; decline RSA for today only; leave brake unchanged; no invented callback. Appointment proposal requires explicit intent and an actual available slot read.
- Historical fixture: Saturday12December2026 at14:00 Asia/Kolkata had two places. Revalidate; do not hardcode or promise that availability.
- Copied-database P06 workflow verified zero conversions from booking, then one source-backed outcome of 120000paise revenue / 45000paise contribution, idempotent replay and next maintenance2027-03-12 /15200km. These are scenario evidence, not permission to replay against the live database.

## 5. Verification evidence, commands and resume procedure

### Historical results — not rerun for this handover

| Checkpoint | Reported evidence | Limitation |
| --- | --- | --- |
| Latest Growth correction | 60 targeted frontend tests; 44 Growth backend tests plus a separate financial-assistant scope case; backend compilation and strict independent frontend build | Does not cover every newer voice/conversational change or rendered acceptance |
| Today correction | 93 frontend tests/seven files; 41 focused backend AI tests; backend compilation and strict independent frontend build | Provider doubles; no new live interpretation acceptance |
| P06.2 bounded evaluator step | Eight evaluator tests; 40 AI regressions; compilation; no-external-call preflight | Actual live evaluation passed2/3 and correctly failed overall; final refusal clarification live-unverified |
| Earlier complete isolated gate | 275 backend /85 frontend reported in P06.2 | Earlier source state; not a current complete-suite result |
| P00 repository baseline | 113 TypeScript diagnostics/45 files; 14 failed and711 passed existing tests | Historical pre-module working-tree baseline, not a current root result |

Do not sum these overlapping runs into a new pass count. The inherited independent-build large-chunk warning remains documented. No screenshot, viewport/computed-style, hardware-microphone or Product Owner sign-off is established by these results.

Historical browser work was limited by an unavailable browser host; a full Chrome screenshot was also rejected by automatic review because unrelated private session content could be exposed. No screenshot acceptance should be claimed or that boundary bypassed. The present handover task did not attempt browser access or encounter a new approval rejection.

### Available commands — reference only

The following scripts exist. **Their presence is not permission to run them.** Use AGENTS.md and current user authorization. All commands below are from repository root:

| Purpose | Command | Important behavior |
| --- | --- | --- |
| Isolated frontend typecheck | `npm run service-autopilot:typecheck` | Checks application import graph, Vite configuration and frontend tests |
| Focused frontend regression | `npm run service-autopilot:test -- src/features/service-autopilot/conversationBehavior.test.ts` | Example single-file selection; choose files relevant to the authorized change |
| Independent frontend build | `npm run service-autopilot:build` | Includes strict typechecking and production output |
| Backend build | `npm run build --prefix backend/service-autopilot` | Compiles contracts and backend; writes generated output |
| Backend test compilation | `node backend/service-autopilot/node_modules/typescript/bin/tsc -p backend/service-autopilot/tsconfig.test.json` | Compiles backend tests; confirm local compiler exists |
| Focused compiled AI tests | `node --test backend/service-autopilot/test-dist/ai.test.js` | Requires current backend/contracts/test compilation; stale compiled output is not evidence for current source |
| Local evaluator checks | `node backend/service-autopilot/scripts/evaluate-p05-live.test.mjs` | Local evaluator regressions; distinct from live evaluation |
| Backend start | `npm start --prefix backend/service-autopilot` | Requires built output and explicit startup authorization |
| Standalone frontend start | `npm run service-autopilot:dev -- --host 127.0.0.1 --port 5198 --strictPort` | Requires explicit startup authorization and checking existing listeners first |

Backend `npm test` builds and runs its complete configured suite. Backend `typecheck` also compiles contracts. Do not treat either as a purely read-only, tiny check. Installation/setup instructions in [FOUNDATION.md](FOUNDATION.md) describe historical foundation setup, not a requirement to reinstall or migrate an existing workspace.

`evaluate-p05-live.mjs`, `ai-smoke.mjs` and `verify-voice-realtime.mjs` may make billable external calls and/or persist AI runs/proposals. Read the selected script and obtain appropriate authorization before use. Seed, generation, migration, pricing and integration scripts can mutate data and must not be casually used for verification.

### Resume checklist for Claude Code

1. Read instructions, inspect Git status and identify the user-authorized next task. Do not begin a general redesign or backlog sweep.
2. Read only relevant source and reports. For assistant/voice tasks, reconcile newer implementation with stale “not started” claims before proposing changes.
3. Establish current source/build/runtime state without changing it. Treat historical localhost processes, schema, counts, balances and provider/model availability as unverified until appropriately checked.
4. Make the smallest safe change, preserving business rules, existing uncommitted work and shared module behavior.
5. Use static inspection first; select meaningful focused regressions. Obtain authorization required for expensive commands, application lifecycle changes, external evaluations and browser acceptance.
6. For multi-turn work, validate scope/refinement ambiguity and actual canonical populations. For voice, inspect microphone ownership, transcript bounds, repeated submissions, cancellation, hidden/unmounted cleanup, provider errors, spoken-reply interruption and continuous-listening termination.
7. For authorized manual acceptance, check Today, Growth, opportunities, customer/vehicle context, both entry points, responsive layout and navigation scope. Voice checks require explicit user/provider interaction; opening a microphone or asking AI is not a passive visual check.
8. Update the relevant status/report with exact changed files, commands/results and unresolved limits. Keep automated, live-provider, rendered and Product Owner acceptance separate.

### Reading order and reference documents

- [STATUS.md](STATUS.md): latest correction entries first; later sections retain historical checkpoints.
- [TODAY_UX_CORRECTION.md](TODAY_UX_CORRECTION.md) and [P06.2_REPORT.md](P06.2_REPORT.md): recent UX scope, live interpretation failure and remaining gates.
- [P06_REPORT.md](P06_REPORT.md), [P06.1_REPORT.md](P06.1_REPORT.md), [P06.1B_REPORT.md](P06.1B_REPORT.md), [P06.1C_REPORT.md](P06.1C_REPORT.md): outcomes, navigation/presentation changes and acceptance limits.
- [REQUIREMENTS_TRACEABILITY.md](REQUIREMENTS_TRACEABILITY.md), [DECISIONS.md](DECISIONS.md), [UI_SPEC.md](UI_SPEC.md), [FIELD_SPECIFICATION.md](FIELD_SPECIFICATION.md), [DATA_DICTIONARY.md](DATA_DICTIONARY.md): requirements, interfaces and decisions; reconcile checkpoint dates against current code.
- [P01_REPORT.md](P01_REPORT.md), [P02_REPORT.md](P02_REPORT.md), [P03_REPORT.md](P03_REPORT.md), [P04_REPORT.md](P04_REPORT.md): earlier business/transaction phases.
- [SERVICE_AUTOPILOT_BASELINE.md](../../SERVICE_AUTOPILOT_BASELINE.md) and [EXISTING_PROJECT_ASSESSMENT.md](../../EXISTING_PROJECT_ASSESSMENT.md): historical repository assessment. The earlier separate-application recommendation was superseded by the isolated-module direction. Early statements that no backend/AI exists do not describe current source.

### Handover preparation record

- File added: `docs/service-autopilot/CLAUDE_CODE_HANDOVER.md` only, to consolidate resumable project context and evidence boundaries. No application/configuration/data changes.
- Commands used: read-only `git status --short`, `git branch --show-current`, `git log -1`, targeted `rg`/`rg --files`, `Get-Content`/`Select-Object`, and a local Markdown link-existence check. File creation used `apply_patch`.
- Intentionally not run: applications/servers, builds, typechecks, tests, dependency installation, migrations, seeds/generation, benchmarks, formatting, browser automation, screenshots and live-provider requests.
- VS Code review: open this file in Markdown Preview; follow the local reference links; compare the newer voice/conversation section with current source; confirm Source Control contains only this task's added document alongside the pre-existing working-tree changes.

### Suggested opening instruction to Claude Code

> Read AGENTS.md and docs/service-autopilot/CLAUDE_CODE_HANDOVER.md, then inspect the current Git status and relevant latest status entries. Preserve all existing work. Current voice and conversational source is newer than some phase reports; reconcile that before editing. Do not run applications, builds/full suites, browser tools, installations or live-provider evaluations without explicit authorization. Briefly identify the current checkpoint and continue only my next specified task. Do not infer authorization to complete the entire backlog from this handover.
