# P06 report - verified outcomes and growth

## Outcome

P06 implements persistent verified commercial outcomes, a synthetic event integration boundary, Today, Growth, linked evidence views and explicit aggregate AI investigation. Actual copied-database source fulfilment produces one verified conversion and reconciled realized metrics. Existing deterministic workflows pass. **UI/UX is not accepted**: the Product Owner's thirteen mandatory requirements are recorded for dedicated P06.1 in STATUS and REQUIREMENTS_TRACEABILITY; no broad navigation/frontend redesign was started.

P05_REPORT.md did not exist at task start; STATUS still described P04. Actual P05 provider, agent, tools, migrations, UI and 38 backend/9 frontend tests were inspected rather than inferred from documentation.

## Persistence and integration

Migration009 adds `integration_events`, `opportunity_conversions`, `conversion_adjustments`, `verified_paid_completions` and `growth_ai_runs`. Existing migrations are unchanged. A consistent SQLite backup preceded changes; copy and live migration preserved all **1,335 rows in 45 existing tables**, all previously applied001-007 ledger records and clean foreign keys. Live had not applied008; unchanged008 and new009 were applied. No seed, reset, deletion, lockfile/dependency or unrelated shared-component changes were made.

`integrationEventSchema` accepts only schemaVersion1, sourceSystem synthetic-dms, validated scope/identity, a positive increasing source version, valid nonfuture synthetic event time and a typed approved payload. Supported kinds: customer.updated, vehicle.updated, service.completed, contract.activated, advice.fulfilled, parts.updated, complaint.resolved, conversion.corrected, conversion.reversed. Existing source mutation/reevaluation services run atomically with the event and conversion under BEGIN IMMEDIATE. Canonical SHA-256 receipts make identical retries no-ops; changed IDs/payloads, stale versions, context mismatches, nonqualifying evidence and reused invoices fail. Rejected imports return structured errors with no partial domain or event-ledger commit. No arbitrary SQL/source write boundary is exposed. Conversion imports require LOCAL service; external verified maintenance remains context through the existing history service and cannot produce local realized revenue.

Conversion fields persist exact opportunity/customer/vehicle/original ownership, dealer/outlet, category/subtype, source event/system/entity/version, transaction reference, fulfilledAt, verification status, integer/null actual revenue and contribution, INR, evidence, record version, timestamps and attributed CRE. Database uniqueness enforces one active verified outcome per opportunity and one source transaction attribution. The event ledger is immutable; explicit verified corrections/reversals append before/after adjustments and retain the original conversion/history. Later qualifying service prevents unsafe earlier-anchor reversal pending source reconciliation.

## Metrics and UI behavior

Today requires the selected real demo CRE; full scoped counts accompany at most50 prioritized stored summaries. Requirements and permitted outreach remain separate. Callback/task/appointment/capacity counts read actual records. Every view shows synthetic business date and freshness; no population regeneration occurs on load.

Growth filters are half-open Asia/Kolkata civil intervals, <=366 days, with optional CRE/category. Executive/service/contract/advice/relationship/coverage snapshots remain separate from fulfilment, interaction, schedule/task and identification-cohort measures. Potential amounts are estimates; unknown actual money remains null. Empty unknown-record counts are0. Distinct server counts precede pagination.

Funnel cohort = opportunities created in the selected interval; connected, accepted, booked and verified evidence must also occur in that interval. Stages overlap and are not additive. Identified is the common denominator; booking uses the service/advice appointmentApplicable subset, excluding contracts. Schedule/task cards document due/scheduled cohorts and current status. Capacity is current persisted reservation occupancy, not reconstructed historical throughput; CRE/category do not subdivide shared capacity. CRE definitions distinguish current customer assignment, recording actor, task assignee and frozen fulfilment attribution.

Funnel/realized links open bounded paginated evidence using the identical filters and full aggregate totals. Other requirement links use existing canonical business queries. `/integration/export` allowlists CRM appointments/interactions/tasks/conversions with pageSize<=100.

Only newly imported explicitly PAID qualifying completions enter the paid-history index. `no_recorded_verified_paid_completion` describes absence of such recorded evidence within an interval. Broader `no_paid_completion` remains unsupported; legacy records are not relabelled and no complete history coverage is claimed. No causal revenue/retention/productivity uplift is claimed.

Settings shows actual status/clock/calendar/policies, supported events, a prepared flagship event, explicit review/confirm import, processed results and exports. No external DMS connection, reset/restore endpoint or calendar editor is claimed. Changing the synthetic date still uses existing server configuration/restart and explicit maintenance reevaluation APIs.

## Actual flagship verification

`verify-p06-flagship.mjs` uses a consistent copy of the existing database and a real ephemeral Express API. Customer000007 / vehicle000007 / exact paid,RSA,brake IDs from the request were used. Reviewed customer response independently accepts paid service, declines RSA today and leaves brake unchanged; Saturday12December14:00 is confirmed with explicit acceptance. **Booking creates0 conversions.**

After advancing the copied synthetic operational date to13December09:00, a verified qualifying source opened12December14:00 and completed16:00 with coherent source/policy/cycle/odometer produces exactly1 conversion: **120000 paise revenue /45000 contribution**. Original paid identity is COMPLETED; RSA stays DECLINED; brake stays OPEN. Next paid maintenance is **2027-03-12 /15200km**, anchored to that source. Identical reimport adds no conversion/revenue. Growth [2026-12-01,2026-12-14) reports exactly1 verified fulfilment and120000/45000 amounts. Automated stage-level pagination and filtered conversion tests reconcile.

Latest successful live-growth flagship artifacts: `%TEMP%/service-autopilot-p06-flagship-tTTEAA/summary.json` and `growth-investigation.json`. Live preservation evidence: `backend/service-autopilot/var/backups/p06-live-preservation.json`. Live opportunities all remain OPEN; conversions0/events0; Saturday14:00 remains2/2.

## Genuine AI results and limits

The harmless live native-tool smoke passed with **claude-sonnet-5-5**. Business-level evaluation initially uncovered real Anthropic strict-schema errors: unsupported numeric/array constraints, excessive optional query fields and oversized final-output grammar. Provider-facing schemas now adapt unsupported bounds, reuse definitions and use bounded JSON text for the native canonical-query argument. The full unchanged strict query schema still validates decoded data and rejects SQL/extra keys/oversized samples. Final recommendation/insight native tools avoid provider grammar compilation; **strict server Zod, evidence, text and source-version validation remains authoritative**. No validation was removed to force successful results.

Latest actual growth investigation **completed** with model-selected getVerifiedGrowth, getRelationshipHealth, getAvailableCapacity and getCreWorkload; native tool continuation verified; three validated insights after one rejected output and one bounded repair. Usage: **17124 input /3386 output tokens**. Insight topics: technical/complaint recovery before promotion; current requirement pool versus remaining capacity within the selected interval; recorded activity and due follow-ups. Every insight includes returned metric references, range, limitations, priority, action and server-owned drill-down. Full output/trace persists in the copied database.

Latest actual P05 engagement planning hit the cumulative token guard (39483 reported provider input tokens; no proposal committed). Interpretation used genuine tools but failed conservative ambiguity validation after one repair (27984 input/4182 output). **These remain fallbacks and are not represented as successful live engagement proposals.** Deterministic P05 tests all pass. Repeated source-bounded investigation, not per-customer/per-card calls, was used; limits remain6 rounds/8 reads/30k cumulative input/8k output/60s. Provider unavailability leaves deterministic dashboards functional.

## Final verification and commands

| Command/check | Actual result |
|---|---|
| git status, targeted rg/Get-Content, scoped patches and syntax review | Existing user work preserved; no broad repeated repository assessment |
| Consistent pre-P06 backup + verify-p06-migration (copy and --apply) | PASS; previous007 ->009;1,335 rows / 45 tables unchanged, foreign keys clean |
| npm test --prefix backend/service-autopilot | **273/273 passed**, includes backend compilation and all P01-P05 regressions |
| npm run service-autopilot:test | **52/52 passed**,7 files; all45 previous tests retained |
| npm run service-autopilot:build | PASS; strict app/config/test checks plus independent production bundle; >500kB chunk warning retained |
| Targeted backend/frontend runs during implementation | Found/fixed reversal current-cycle collision, stale expected migration and schema compatibility/empty-count boundaries |
| verify-p06-flagship (deterministic and authorized --live-ai runs) | Real copied-database HTTP commercial workflow PASS; live growth PASS; plan/interpretation fallbacks recorded separately |
| diagnose-p06-ai-schema + ai-smoke | Actual provider compatibility probe and native protocol smoke; no credentials printed |
| Health/Today/Growth through frontend5198 proxy | PASS; valid JSON and schema009 |
| Independent service-autopilot.html and integrated index.html HTTP | Both200; does not establish both-entry interactive acceptance |
| Native Chrome accessibility | Observed live CRM shell/navigation and502/empty-body errors from absent backend; bounded retry did not establish successful full click-through |
| Scoped git diff --check and live readonly preservation check | PASS; live flagship unconsumed |

Automatic approval review initially blocked frontend final checks and external business evidence transfer. The user then explicitly approved isolated tests/build and three live evaluation stages to api.anthropic.com; affected actions subsequently ran. No approval block remains for the completed work. One process-identity probe was denied by the sandbox; the owned backend was then verified/restarted through approved escalation. Only task-owned backend processes were stopped.

No unrelated root build/test/lint, Storybook, package installation, screenshot, deployment, ElevenLabs, outreach, live booking/conversion or database reset was run. Existing frontend5198 was retained; current scoped backend4317 uses the migrated database.

## Changed files and exact reasons

| File (relative to repository) | Reason |
|---|---|
| backend/service-autopilot/db/migrations/009_growth_outcomes.sql | Add verified conversion/event/adjustment/paid-evidence/AI-run persistence and constraints |
| backend/service-autopilot/src/services/integrationService.ts | Validate/import synthetic sources and atomically verify, correct or reverse exact outcomes |
| backend/service-autopilot/src/services/growthService.ts | Scoped distinct SQL aggregates, Today and reconciled paginated funnel/conversion records |
| backend/service-autopilot/src/routes/growthRoutes.ts | Versioned Today/Growth/investigation/settings/events/scenario/export API |
| backend/service-autopilot/src/app.ts | Register the additive growth/integration boundary |
| backend/service-autopilot/src/services/businessQuery.ts | Add explicitly recorded paid-completion absence query while retaining unsupported legacy query |
| backend/service-autopilot/src/ai/growthInvestigation.ts | Bounded read-only model-selected aggregate investigation, evidence validation, repair and persistence |
| backend/service-autopilot/src/ai/provider.ts | Share existing AI limits/deadline helper and classify provider request rejection safely |
| backend/service-autopilot/src/ai/runtime.ts | Expose growth mode, reuse shared limits, document native query/response and budget guidance |
| backend/service-autopilot/src/ai/toolSchema.ts | Adapt actual Anthropic schema constraints without weakening server validation |
| backend/service-autopilot/src/ai/tools.ts | Use compatible provider schemas and validate native canonical query JSON with existing contract |
| backend/service-autopilot/tests/growth.test.ts |43 P06 cases for persistence, source verification, independence, money, dates, idempotency, rollback, queries, AI and aggregate reconciliation |
| backend/service-autopilot/tests/foundation.test.ts | Expect additive migration009 in existing persistence test |
| backend/service-autopilot/tests/ai.test.ts | Distinguish native strict read tools from server-validated final output; retain all safety tests |
| backend/service-autopilot/package.json | Include the new isolated backend regression file |
| backend/service-autopilot/scripts/verify-p06-migration.mjs | Consistent-copy/live migration preservation verification and backup |
| backend/service-autopilot/scripts/verify-p06-flagship.mjs | Safe copied-database HTTP flagship and explicitly authorized live-stage evaluation |
| backend/service-autopilot/scripts/diagnose-p06-ai-schema.mjs | Harmless schema-only provider diagnostic; no CRM payload/credential output |
| packages/service-autopilot-contracts/src/growth.ts | Shared dashboard/Today/conversion/insight contracts |
| packages/service-autopilot-contracts/src/growthGuards.ts | Browser response/value/link validation |
| packages/service-autopilot-contracts/src/index.ts | Export additive growth contracts and guards |
| packages/service-autopilot-contracts/src/businessQuery.ts | Type the recorded-paid-evidence query kind |
| src/features/service-autopilot/api/growthClient.ts | Bounded abortable growth/import transport and response/error guards |
| src/features/service-autopilot/TodayWorkspace.tsx | Selected-CRE operational landing workspace |
| src/features/service-autopilot/GrowthDashboard.tsx | Filtered metric definitions/evidence and explicit AI action/results |
| src/features/service-autopilot/GrowthRecords.tsx | Bounded filtered source/funnel drill-down with reconciled totals |
| src/features/service-autopilot/IntegrationSettings.tsx | Status/scenario review/import/results and versioned exports |
| src/features/service-autopilot/ServiceAutopilotPage.tsx | Route Today/Growth/records/integration and default landing |
| src/features/service-autopilot/GrowthWorkspace.test.tsx |7 focused rendering, transport, value/link and no-automatic-AI tests |
| tsconfig.service-autopilot.tests.json | Include the new frontend test in strict checks |
| docs/service-autopilot/STATUS.md | Current P06 facts/limitations plus all13 mandatory P06.1 acceptance requirements |
| docs/service-autopilot/REQUIREMENTS_TRACEABILITY.md | Executed P06 evidence and all13 mandatory pending P06.1 criteria |
| docs/service-autopilot/FIELD_SPECIFICATION.md | Outcome/event/filter/AI/export fields and validation delta |
| docs/service-autopilot/BUSINESS_RULES_REGISTER.md | Verified fulfilment, source safety, attribution, metrics and AI rules delta |
| docs/service-autopilot/UI_SPEC.md | Functional views and explicit pending P06.1 UX acceptance |
| docs/service-autopilot/DEMO_SCENARIOS.md | Safe flagship/source-clock/retry/drill-down/manual demonstration delta |
| docs/service-autopilot/P06_REPORT.md | This factual handoff |

## Remaining gaps and manual VS Code acceptance

- Mandatory P06.1: all13 Product Owner requirements remain pending, including top-level module navigation, child destinations, removal of redundant strips, contextual global AI, shared component/theme/style investigation, feature-local adapters, preservation of customized menus/localization/user work, compact progressive-disclosure UX, removing business-facing raw technical data, recoverable502/empty/non-JSON errors, both React entries and preservation of connectivity/rules/transactions/AI. No UI quality sign-off is claimed.
- Successful live growth does not resolve P05 plan/interpretation conservative fallbacks. No live extraction/engagement success claim is made.
- Legacy history lacks authoritative complete paid classification/coverage. Recorded-absence queries are limited accordingly.
- Evaluations are persisted snapshots; changing the synthetic clock requires existing explicit maintenance reevaluation. No scheduler, capacity forecasting, historical utilization reconstruction or causal method is added.
- No external DMS connection, authenticated admin, calendar editor or demo restoration/reset is implemented.

In VS Code review Source Control against prior user modifications. Open `http://127.0.0.1:5198/service-autopilot.html#/service-autopilot/today`, refresh/retry after backend recovery and select demo-cre-2. Inspect Today, Growth [2026-12-01,2026-12-11), definitions/unknowns, filters and linked records; generate AI only explicitly. Inspect Settings/status and prepare an event without confirming a live import. Run the copied-database flagship command for conversion verification. Compare independent entry with `index.html#/service-autopilot/today` during dedicated P06.1 browser acceptance; HTTP200 alone is not enough. Keep the live flagship unconverted until an explicitly chosen manual demonstration.
