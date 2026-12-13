# P03 implementation and verification report

Date: 12 December 2026, Asia/Calcutta. Branch `IDMS-ANKIT`, HEAD `5d3ba7a`. Synthetic business date remains **2026-12-10, Asia/Kolkata**. No commit was made.

## Outcome

Implemented the operational Opportunity Workspace, searchable customer/vehicle directory, route-driven Customer 360 and reusable structured business-query service. These read persistent records and existing P02 recommendations; no mock business records or generated AI responses were added. The automated completion gates pass. Browser accessibility inspection confirmed integrated rendering; automated click-through and exact-width visual checks remain manual because native input geometry was unavailable.

See [BUSINESS_QUERY_CONTRACT.md](BUSINESS_QUERY_CONTRACT.md) for exact query semantics, examples and unsupported historical questions, and [UI_SPEC.md](UI_SPEC.md) for screens, component choices and precise manual verification steps.

No live Anthropic, ElevenLabs, appointment booking, interaction/disposition writes, final dashboard, package installation, dependency upgrade or unrelated repairs were implemented. Existing P02 write APIs remain compatible but are not exposed as P03 actions.

## Previous-phase verification and preservation

Before changes, all **85 P02 backend tests and 13 frontend tests passed**. The actual P02 architecture contains persistent SERVICE, CONTRACT and FUTURE_ADVICE opportunities, complaints, relationship signals and consolidated customer summaries. There was no substantial prerequisite blocker.

Initial Git status and SHA-256 hashes recorded **1,531 original nonignored files**. Existing uncommitted work was preserved. No reset, stash, discard or commit occurred. Original migrations 001-005 and both lockfiles remain unchanged.

Migration **006_business_queries.sql** adds six indexes only. A populated SQLite copy and the live database were checked before/after migration: every row across **34 domain tables** remained exactly equal; foreign-key checks were clean. The migration ledger advances to 006, with WAL and foreign keys enabled. Backups were retained under `%TEMP%\service-autopilot-p03` as `p02-before-p03.sqlite` and `p02-before-live-p03.sqlite`.

No live seed or full-population regeneration was performed. The existing **40 customers, 56 vehicles and 229 current evaluations** remain: 55 service, 165 contract and 9 advice. One completed advice record remains historical. Current verified ownership joins cover 55 vehicles; the directory separately distinguishes active verified vehicle counts from matching ownership totals.

## Routes and implemented screens

Both independent and integrated parents use `/service-autopilot/*` inside the existing HashRouter and AppShell. Customized navigation menus and providers remain intact.

| Route | Behavior |
|---|---|
| `/service-autopilot` | Redirect to Opportunities |
| `/service-autopilot/opportunities` | Smart Queue, Service, Contracts, Future Advice, Relationship Review |
| `/service-autopilot/customers` | Paginated customer/vehicle directory |
| `/service-autopilot/customers/:customerId` | Customer 360, selected vehicle and history page in URL |
| `/service-autopilot/diagnostics` | Existing readiness and metadata details |
| Today / Calendar / Growth | Explicitly unavailable, without fictional data or write controls |

The worklist has actual population/category/value counts, canonical drill-down filters, quick filters, an advanced filter drawer, server pagination/sorting, active filter indicators, independent evidence and restrictions. Smart Queue groups customers before pagination; category views return individual evaluations. Relationship Review includes all real relationship-signal categories.

The directory supports normalized prefix lookup of name, IDs, contacts, email, registration, chassis and implemented external references. Shared contact values do not merge identities. Vehicle lookup uses current verified ownership rather than proposing outreach to a former owner.

Customer 360 returns actual contact/address/permission records, ownership portfolio, selected vehicle/master/policy/odometer context, independent opportunities, chronological paged service history, actual contracts and effective coverage state, original advice and relevant parts/stock, customer complaints and existing rules-based intelligence. Selecting opportunities only maintains temporary context. Vehicle switching invalidates previous selection and response data.

Reused: **AppShell**, existing providers/HashRouter/theme, **CatalogueInsightCards**, **CommonDataGrid** and **AppDrawer**. Grid IDs isolate preferences per P03 view. Sorting is controlled by server requests; client column filtering/grouping/charting is disabled to prevent current-page calculations contradicting full-population results. Mobile uses cards. Existing CatalogueFilterDrawer, CatalogueViewSelector, GlobalSearchPanel and StatusBadge contracts were inspected; their incompatible fixed schemas/actions/enums were not forced onto CRM semantics. The rationale is in UI_SPEC.

## Query API and boundaries

`POST /api/service-autopilot/v1/business-query` is read-only. Its strict runtime schema rejects arbitrary SQL/keys/sorts, incompatible category filters, invalid ranges and page sizes over 100. Defaults are page 1 / 25 rows. Results include the canonical validated query, scope/business date, granularity, resolved ranges, distinct customer/vehicle/opportunity totals, category and known/unknown amount totals, bounded rows, evidence, freshness and interpretation limits.

Filters cover applicable customer/vehicle/CRE/master IDs; category/subtype/milestone; timing/entitlement/eligibility/communication/channel/purpose/lifecycle; priority/signals; contract product/category/expiry; advice component/deferral/persisted parts classification; due range/date-supported overdue duration; multiple vehicles/needs; selected-purpose restrictions; and retained cycles. `filters` uses AND; `any` uses explicit OR alternatives; `requires` expresses independent eligible-current requirements on the same customer. Requirements may match different vehicles.

Grouping and aggregate calculations use the complete matching population before LIMIT/OFFSET. Customer-wide current opportunity counts are separate from the matching subset. The browser receives one page, never the whole population. A fixed number of SQL statements prepares grouped pages; correlated SQL subqueries still perform indexed per-row work, so this is not a claim of zero per-row cost.

Purpose restrictions mirror the P02 communication rules: latest valid customer/contact permissions, preferred channel, explicit denial/unknown, customer status, usable verified contacts and global in-person permission. Eligibility remains a business requirement, not permission to contact. Tests compare all four purposes across all 40 customers and cover global permission changes.

`GET /customer360/:id?vehicleId=...&historyPage=1` is read-only. It rejects a nonportfolio vehicle, returns history in completed-date descending / ID descending order with incomplete records last, and limits history to 25 per page. Existing explicit portfolio/detail bounds are retained.

Historical semantics are deliberately limited: retained stored PAID due cycles without a matching verified qualifying cycle-reference completion are returned with an incomplete-coverage warning. Missing records are not fictional missed visits. `no_paid_completion` returns **422 UNSUPPORTED_HISTORICAL_QUERY**, because source history does not consistently identify independent paid completions. Former-owner historical cycles require existing P02 historical APIs; the new operational query uses current ownership. Rolling versus previous completed calendar-month ranges return explicit absolute intervals. Details and examples are in BUSINESS_QUERY_CONTRACT.

## Actual results and query plans

These results were executed on the migrated populated copy and verified against actual live proxy API responses:

| Query | Customers | Vehicles | Opportunities | Result rows |
|---|---:|---:|---:|---:|
| Default eligible active Smart Queue | 39 | 52 | 133 | 39 |
| Full directory population | 40 | 55 | 229 | 40 |
| Overdue paid service | 6 | 6 | 6 | 6 |
| Eligible service AND RSA requirements | 29 | 42 | 177 matching evaluations | 29 |
| Unresolved complaint context | 1 | 2 | 9 | 1 |
| Stock-ready reassessment | 1 | 1 | 1 | 1 |
| Cost-deferred advice | 1 | 1 | 1 | 1 |
| Registration `DEMO R000007` directory lookup | 1 | 1 | 5 | 1 |
| Restricted recovery purpose | 36 | 48 | 198 | 36 |
| All relationship review | 40 | 55 | 229 | 40 |
| Stored historical due interval in example | 0 | 0 | 0 | 0, with coverage limitation |

Default queue category totals: **34 service / 96 contract / 3 advice**; known supported value **44,920,400 paise**, **36 unknown values**. Including non-actionable evaluations changes the selected population and amount totals; none are presented as realized revenue. Full category queries reconcile to 55 service / 165 contract / 9 advice. Customer `demo-customer-000007` has 9 current evaluations across two vehicles; both selected-vehicle responses passed the frontend guards and isolation assertions.

Representative `EXPLAIN QUERY PLAN` checks were executed for grouped queue, paid overdue, combined requirements, registration and permission queries. Observed findings:

- Queue uses the existing `opportunities_eligibility`, `ownerships_customer`, `vehicles_scope` and scoped summary/product indexes.
- Paid overdue uses new `opportunities_business_customer`; combined requirements use it and `opportunities_business_vehicle`, plus existing SERVICE-only uniqueness where appropriate.
- Registration search uses indexed dealer/customer/vehicle joins and a correlated contact lookup through its scoped unique index. The broad OR search does not prove a direct prefix-range seek on every branch.
- Scoped primary/unique indexes resolve contracts, advice and product versions. The permission filter uses a scoped window CTE to select latest applicable permission records.
- Full matching grouping/distinct/sorting still has work proportional to the selected population. No lakh-scale performance claim is made. Large separate benchmark work is deferred to P07; the ordinary demo database was not enlarged.

Full actual plans and query/result JSON are retained locally in `%TEMP%\service-autopilot-p03\query-evidence-final.json` and `live-final.json`.

## Verification commands and results

| Actual command/check | Result |
|---|---|
| Scoped Git/status/hash/source/document reads | Original work recorded and preserved |
| Baseline `npm test --prefix backend/service-autopilot` | 85 pass, no skipped tests |
| Baseline `npm run service-autopilot:test` | 13 pass, no skipped tests |
| `npm run build --prefix backend/service-autopilot` | Strict shared/backend compilation passes |
| Final `npm test --prefix backend/service-autopilot` | **118 pass, 0 fail, 0 skipped**: original 85 + 33 P03 cases |
| `npm run typecheck --prefix backend/service-autopilot` | Strict contracts/backend noEmit checks pass |
| `npm run service-autopilot:typecheck` | Included in the passing independent production build |
| Final `npm run service-autopilot:build` | Exit 0; actual independent bundling 3.23 seconds; inherited large-chunk/plugin timing warnings remain |
| Final `npm run service-autopilot:test` | **23 pass, 0 fail, 0 skipped**: original 13 + 10 P03 cases |
| Inline SQLite backup, populated-copy migration and equality checks | PASS: all rows across 34 tables preserved, FK clean |
| Live migration equality check | PASS: 006 indexes only, no domain row changes |
| Representative `EXPLAIN QUERY PLAN` via prepared statements | Executed; actual findings above |
| Identified backend listener/PID/command, then `npm start --prefix backend/service-autopilot` | Reloaded only the user-started backend on 4317 |
| Live Node fetch assertions through frontend proxy | PASS: canonical query results/totals/guards and both flagship vehicle contexts |
| Existing frontend on 5198; GET independent/integrated HTML entries | HTTP 200; frontend service was preserved |
| Native browser accessibility inspection | Integrated Smart Queue/mobile cards and desktop contract state rendered with actual records |
| Native click attempts | Blocked by cached-element/input-geometry errors; no bypass; click/width checks remain manual |
| `git diff --check` | Pass; inherited line-ending warnings only |

Tests cover prefix/contact/registration/chassis/shared-number search, grouped multi-page totals, AND/OR requirements, distinct granularity, matching versus customer-wide counts, restrictions/priority, monitoring separation, date/relative/historical semantics, unsupported input, deterministic ordering, empty/API error states, portfolio isolation, history pagination beyond 25 records, route patterns, request cancellation/generation protection and vehicle selection isolation.

Initial new-code issues were resolved without relaxing validation: private vehicle access was replaced with a scoped query; explicit row typing fixed frontend callbacks; qualified SQL aliases fixed aggregate ambiguity; email normalization was aligned with the stored email format. Selected-purpose SQL was then aligned with P02 latest/global permission semantics and tested. Final passing results above supersede intermediate failures.

Intentionally not run: package installs/upgrades, root full build/test/lint/formatting, Storybook, screenshot/Playwright/Cypress/Selenium suites, large benchmark, live model/voice calls, real-data connectors or unrelated repairs. P02's known root baseline was 112 build diagnostics and 14 unrelated failing tests; those whole-project commands were not rerun or repaired in P03. Scoped builds/tests remain separate from whole-repository release readiness.

## File ownership and changes

| Files / functions | Reason |
|---|---|
| New `db/migrations/006_business_queries.sql` | Six additive query/history indexes; no data reconstruction |
| New backend `services/businessQuery.ts`: `compile`, `execute`, `customer360` | Strict query schemas, controlled SQL, full-population aggregation/grouping and read-only detail |
| Existing `routes/crmRoutes.ts` | Register two read-only P03 endpoints |
| New shared `businessQuery.ts`; existing contracts `index.ts` | Typed reusable DTOs and runtime response guards |
| New `OpportunityWorkspace.tsx` | Server-backed operational views, directory, metrics, filter drawer and controlled grid |
| New `Customer360Page.tsx` | Actual source context, selected-vehicle isolation and temporary selection |
| New `api/businessClient.ts`, `api/requestGate.ts` | Validated reads and stale-response generation protection |
| Existing `ServiceAutopilotPage.tsx`, `standalone.tsx`, `src/routes/listRoutes.tsx` | Module navigation/nested routes in both entry points; diagnostics secondary |
| Existing feature CSS | Responsive panels/cards/controls without global style changes |
| New backend/frontend P03 test files; existing backend package script, foundation latest-version expectation and scoped test tsconfig | Retain all tests and include new verification with strict checking |
| STATUS, DECISIONS, DATA_DICTIONARY and three P03 documents | Current contracts, evidence, ownership and manual verification |

Old CrmWorkspace and P02 tests remain available for compatibility but the operational layout mounts the new screens. No original migrations, lockfiles, dependency declarations, source engines, customized menus, booking/notification work or P02 scenario records were changed.

## Remaining limits and handoff

Manual visual/interaction checks at **360, 390, 768, 1024, 1280 and 1440 pixels** are specified in [UI_SPEC.md](UI_SPEC.md). Automated browser clicks, exact-width overflow inspection and focus-restoration behavior are not claimed verified. Actual integrated rendering and real HTTP data were observed separately.

There is no authenticated current employee, so My assigned customers cannot be inferred; use the real CRE-ID filter. Historical coverage and independently paid-completion classification are incomplete as described above. Detail/portfolio bounds remain explicit; this is not an unbounded fleet export. The existing synchronous/experimental SQLite runtime and production authentication limitations remain. Future AI adapters must minimize contact/detail fields and consume bounded canonical results rather than whole Customer 360 payloads.

No appointment, interaction, lifecycle or outreach action is committed by P03. Stop after P03.
