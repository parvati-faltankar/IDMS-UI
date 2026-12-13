# P06.1C presentation delta

Today embeds the existing assistant with a rounded composer and contextual suggestions, followed by four operational metrics, source-backed business recommendations, a compact customer/vehicle worklist and complementary schedule/chart rail. AI investigations require explicit user action. Counts use full server aggregates; workshop capacity includes only future active operating slots. Empty, unavailable and zero states remain distinct.

Recommendations resolve current opportunity evidence and carry explicit vehicleId/opportunityId; Customer360 validates these before selection. Technical work defaults to internal review. Smart Queue remains grouped; categories retain independent opportunity rows and canonical server filters/sort/pagination. Advice/complaint explanations use source records; recovery windows use matching product versions. Missing evidence is unavailable rather than inferred. Technical details are disclosed; Demo remains globally visible and environment limits are in Settings.

Visual target:1366x768 with composer, meaningful recommendations and operational rows visible. Responsive CSS is implemented, but the approved browser inspection was blocked by an unavailable host. No viewport or PO visual acceptance is claimed. Previous presentation notes below are historical where superseded.

---

# P06.1B CRE journey delta

Today -> Start my work -> Customer engagement -> Prepare engagement -> Record actual response -> Review intended changes -> Confirm -> Next customer. Today uses the authoritative priority summaries, four primary metrics and actual calendar commitments; vehicle context is a bounded read of current server records. Additional metrics and technical source fields are disclosed on demand.

Customer engagement: compact identity/contact/language/vehicle header; left context, center relevant needs plus the existing reviewed form, right contextual planning copilot. Existing fields, independent dispositions, explicit acceptance, capacity checks and409 recovery remain. Inline forms retain their original logic. Open drafts block next-customer navigation/vehicle switching; saved changes expose a direct next action. Queue URLs retain the originating filters/AND requirements/sort/page. Continuations use fresh server results, skip the current customer and scan at most three pages; a missing continuation offers return to the worklist. Today continuation retains its existing top50 boundary.

Global assistant: non-modal side panel, no backdrop or shared-drawer changes, expanded workspace, full-width mobile layout, actual provider indicator, scrollable user/assistant exchanges and persistent composer. Enter sends, Shift+Enter creates a newline, IME composition is retained. Six recent exchanges remain in component memory on temporary close; switching CRE/customer/vehicle or choosing New conversation clears scope. Supported language defaults from application locale; Customer Copilot defaults from customer preference. No persistent chat storage is introduced. The runtime receives only its existing bounded recent-question context; full multi-turn grounding is a P06.2 gap. Query-result contracts provide totals and validated links, not customer row DTOs; the UI does not fabricate cards/rows.

Calendar retains actual persisted capacity and reviewed actions; default labels are business-facing, technical IDs/versions remain under evidence. Growth uses existing Recharts for distinct service and contract requirements, avoiding a sum of overlapping advice classifications. Current snapshots, verified period outcomes and overlapping identification cohorts are explicitly separated. Unknown money stays Unknown and zero remains zero.

All responsive layouts are implemented but await actual manual390/768/1366x768/1440 review in both entries. Prior presentation notes below are historical and superseded by this delta where they differ.

---

# P06.1 presentation delta

The existing AppShell owns navigation. Service Autopilot has Today, Opportunities, Customers, Calendar / My Tasks, Growth Intelligence and Settings & Integration children. Root, diagnostics and every existing deep link remain valid; diagnostics belongs to Settings. The sidebar adapts legacy Services shortcuts in memory without writing saved preferences.

The synthetic CRE selector, explicit no-authentication disclosure, readable demo clock and contextual AI action share one wrapping toolbar. AI uses the existing runtime inside a 520px responsive AppDrawer with example questions, bounded conversation messages, provider/loading/error states, structured results and expandable trace/evidence. Customer/vehicle context is retained; the default Customer 360 vehicle is made explicit in the URL.

Opportunity and directory screens use TransactionCatalogueHeader and database-labelled CatalogueInsightCards, selected view buttons, quick filters, individually removable named filters, clear-all, controlled CommonDataGrid sorting and server pagination. Freshness is readable and expandable. AI query editing retains AND requirements and resets pagination. Customer 360 moves vehicle switching beside identity, exposes restrictions and reviewed engagement actions, and folds source-heavy evidence/history. Growth supporting records use a recursive readable-field adapter rather than raw JSON. Explicit technical JSON review/import remains in Settings.

CSS inspection confirmed both entries load index.css, brand styles and ThemeProvider. The basic appearance came from native controls without project classes, broad feature selectors overriding component spacing, default heading presentation and stacked content-navigation/context rows. Shared component styling is unchanged; feature adapters use existing buttons/tokens, with MUI controls excluded from native-field rules.

Desktop KPI columns and scoped spacing target 1366/1440 widths; tablet/mobile wrap context and controls, use existing mobile catalogue search/navigation, responsive drawer paper and mobile record cards. These are implemented constraints, **not measured viewport acceptance**. See P06.1_REPORT.md for pending 390/768/1366x768/1440 manual review.

---

# P04 engagement and calendar UI

This section supersedes the P03 unavailable/write-action statements below; the historical P03 specification is retained.

- Existing shell/header/providers/router/theme and intentional React independent entry remain. Navigation adds `/service-autopilot/calendar` (**Calendar / My Tasks**). Today and Growth remain unavailable. No static HTML replacement/framework was introduced.
- A shared MUI demo employee Select reads actual employees. Default is unselected, labelled **Demo CRE simulation · no authentication**, with configured synthetic clock/timezone visible. Commands require an active scoped CRE; My Customers uses that selected CRE filter, not inferred authentication.
- Customer360 retains its portfolio, evidence and independent opportunities. **Record Interaction** and **Quick Book Appointment** open an existing AppDrawer with customer/selected vehicle/ownership/CRE prefilled. The same view shows persisted current bookings, next commitment, interaction timeline, follow-up history and appointment status history.
- Interaction controls: actual channel/purpose/status/time/response/notes; explicit incoming/internal classification evidence; independent opportunity checkboxes/outcomes/evidence/scope; optional agreed callback; optional confirmed service booking. Text and conditional validations are described in FIELD_SPECIFICATION.md. No AI interpretation, message or call is sent.
- Reviewed outcomes are independent. Defaults are unchanged and nonpermanent scope; no outcome is inferred from response text. Deferred with no agreed callback preserves commercial lifecycle. Appointment acceptance is an unchecked explicit checkbox plus human evidence, separate from response text.
- Booking uses actual server calendar slots with remaining places/version and persisted closures. Default self-drop; disabled pickup/drop include the unsupported reason. FREE is revalidated server-side; no silent paid substitution. Changing service/date/slot requires renewed acceptance.
- **Review intended changes** displays a readable customer/vehicle/CRE/interaction summary, independent decisions/evidence/scope, accepted slot/self-drop and callback commitment (or explicitly none). The final button saves the entire reviewed command. It is disabled while pending, with an independent submission lock and stable retry key. Technical source hashes remain hidden.
- Structured conflicts retain draft fields, return to edit/review, refresh actual source context/opportunity versions/availability and clear customer slot acceptance. Explicitly review and confirm again. **Prepare interaction without booking** removes booking and returns to review; it never silently commits a partial transaction.
- Changing customer/vehicle/CRE remounts an unsent draft. Abort/key guards protect reads. A command already explicitly submitted remains bound to its original customer/vehicle/actor; navigating away does not rewrite the committed context.
- Calendar has day/week civil-date controls, refresh/loading/empty/error messages, actual shared outlet capacity, selected-CRE appointments/My Tasks/overdue commitments and statuses. Each available slot offers actual customer lookup then Customer360 booking context; vehicle selection remains explicit. Existing appointment/task cards offer reviewed status actions, reschedule or cancellation with reason/evidence.
- Status-action drawers use expected record versions. Reschedule loads real target slots/source fingerprint and requires renewed customer acceptance. Read/open actions never resolve a task. Operational completion is labelled without claiming commercial conversion.
- Scoped CSS preserves the existing three/two/one-column Customer360 layout. Context/primary controls wrap; MUI drawer fits its existing responsive presentation; mobile buttons have44px minimum targets. All fields have labels; unsupported controls are explained; errors use alerts/status messages. Actual keyboard/focus/viewport acceptance is unverified.

Browser tools were attempted after the authorized backend startup. Browser helper startup failed with **“The system cannot find the path specified. (os error 3)”**. Native window discovery succeeded, but state capture timed out and recovery also reported helper startup failure. No screenshots or successful clicks are claimed, and no input protection was bypassed. Isolated SSR/client tests and actual proxy HTTP checks are evidence for their respective boundaries only.

Manual acceptance in VS Code browser/Chrome:

1. Open the independent and integrated entries on5198. Select actual demo-cre-2; confirm no-authentication label and synthetic10December09:00 clock. Toggle My Customers and change CRE.
2. Open flagship Customer360, vehicle000007. Capture the exact response from DEMO_SCENARIOS; explicitly select customer-initiated classification if roleplaying an incoming request, with evidence. Select paid accepted and RSA opportunity-only declined; leave brake unselected, no callback. Inspect second vehicle separately.
3. Book12December:11AM must be closed;2PM must show2/2 before any manual booking. Select PAID/self-drop, explicit customer acceptance/evidence, review and confirm. Inspect persisted timeline/booking and unchanged brake/second vehicle. A manual live booking intentionally consumes one place; automated checks did not.
4. Calendar: select CRE/date/week; inspect actual shared capacity, appointment, My Tasks and statuses. Create an explicitly agreed callback in Customer360 and inspect commitment/history. Opening it must not resolve it; explicit complete/cancel requires evidence.
5. Use two sessions on a disposable database to exercise last-place conflict: retained response/notes/outcomes, refreshed availability, unchecked acceptance, fresh review; test explicit no-booking alternative. Stop backend temporarily to check loading/error/retry without a success message.
6. Reschedule an actual appointment with renewed accepted target/evidence, then cancel with reason. Verify source/target capacity and history. Arrival/no-show/completion require an appropriately advanced synthetic clock; no-show before end fails. No commercial opportunity becomes COMPLETED from these actions.
7. At360,390,768,1024,1280,1440px verify labels/wrapping/page overflow, drawer focus/keyboard close/restoration,44px actions, readable final review, and draft reset on customer/vehicle/CRE switch. These are pending manual checks, not automated passes.

---

# P03 operational UI

Module-local routes are rendered within the existing AppShell, localization/theme providers and HashRouter. Both independent and integrated parent routes use `/service-autopilot/*`. No duplicate router or app shell was introduced; customized menus remain untouched.

| Route | Actual screen |
|---|---|
| /service-autopilot | Redirects to Opportunities |
| /service-autopilot/opportunities | Smart Queue, Service, Contracts, Future Advice, Relationship Review |
| /service-autopilot/customers | Customer/vehicle directory, same shared server query engine |
| /service-autopilot/customers/:customerId?vehicleId=... | Customer 360, selected vehicle and historyPage in URL |
| /service-autopilot/diagnostics | Existing technical readiness / metadata drawer |
| Today / Calendar / Growth | Explicitly unavailable; no fictional KPIs, links or write buttons |

## Workspace and data handling

Smart Queue groups full matching SQL results before page slicing. The default worklist shows eligible active business requirements; include-other switch and Needs review filters expose review/suppressed/monitoring with explicit labels. Relationship Review includes all persisted signal categories, not only complaints. Quick filters support due today, overdue, upcoming, multiple opportunities, complaint recovery, review and denied communication. Advanced drawer supports applicable typed query fields. Reset/Refresh and active filter JSON are visible. Queries and pages live in URL search parameters for Back/Forward restoration. No browser-stored business records are used.

My assigned customers cannot be inferred: this demo has no authenticated current-employee identity. Advanced Assigned CRE accepts an actual employee ID. Restricted outreach quick filter selects DENIED; advanced Communication also supports UNKNOWN, and Restricted purpose includes unknown/absent permission under the actual P02 rules.

Insight cards display actual matching customer, service, contract, advice and supported-value totals. Selection applies corresponding canonical server filters/views. The evaluation timestamp range and synthetic business date are explicit. Matching counts and customer-wide current counts are separate.

Default desktop columns: priority/objective, customer, contact/CRE, matching needs or category details, due/timing, known/unknown value, restrictions/evidence. Individual details include registration/model/variant IDs, milestone/title, eligibility/lifecycle, due km and entitlement. Customer links open selected-vehicle Customer 360. Column preferences are isolated by P03 view grid IDs. Sorting uses controlled server state; column filtering/grouping and charting are disabled to avoid current-page computations masquerading as full-population results. No bulk outreach or disposition is provided.

## Reused components and deliberate exclusions

- AppShell, providers, HashRouter: unchanged shell/theme/localization.
- CatalogueInsightCards: real server totals and drill-down actions.
- CommonDataGrid: controlled server sort; width/order/hide/pin preferences, unique IDs; bounded page input.
- AppDrawer: advanced business filters and existing diagnostics, responsive paper sizing/focus restoration.
- Existing shared typography/buttons and theme tokens; feature-scoped CSS only.
- CatalogueFilterDrawer was inspected: fixed supplier/branch/priority catalogue schema does not represent the business DSL, so AppDrawer hosts typed fields instead.
- CatalogueViewSelector was inspected: pin/configurator actions require saved-view management not present in P03; accessible module view buttons are used instead of inert controls.
- GlobalSearchPanel was inspected: its document/module/assistant command contract is not a CRM query DTO; local search uses its familiar labelled search presentation without importing unsupported command behavior.
- StatusBadge was inspected: its procurement/appointment enums cannot truthfully represent CRM eligibility/timing; actual state text is displayed.
- AppDialog was inspected in previous phases; no confirmation/write action exists here that needs another dialog.

## Customer 360

Persistent customer header, contacts/addresses and channel/purpose permissions; historical/review ownership labelled in portfolio. Selected vehicle shows recorded master fields, policy/version and most recent observed odometer evidence. Center holds independent opportunities, explicit unknowns, evidence/suppression, temporary engagement selection, chronological paged history, actual contracts/effective state, original advice and selected relevant parts/stock. Right panel shows rules-based P02 recommendation, evidence/restrictions, selected IDs and customer-wide complaint context. These are not AI-generated diagnoses or messages. Source-heavy contract/advice fields remain expandable; missing source job-card/amount fields remain Unknown.

Requests use AbortController and an instance generation gate. Starting another search/customer/vehicle invalidates earlier responses. Customer detail also requires a matching customer/vehicle/page key before rendering; selection is cleared on vehicle change. Errors show Retry, empty results show reset guidance, refresh clears stale rows while loading. No booking/save/interaction controls exist.

## Responsive behavior and manual verification

Feature CSS: three columns above 1100px; two columns with intelligence below at 651-1100px; one-column Customer 360 and opportunity/customer cards at 650px or below. Wide desktop grids use bounded internal horizontal scrolling. Inputs cap at container width, details wrap long IDs, primary controls wrap and remain keyboard-accessible.

Native Chrome accessibility inspection observed the integrated Smart Queue with mobile cards (39 customer rows, real 34/96/3 category totals), then a desktop contract grid state. The browser host was unavailable; automated clicks failed with cached-element/coordinate-geometry errors. No restriction was bypassed. No exact viewport-size or successful click-through claim is made.

Manual checks in VS Code browser / Chrome:

1. Open `http://127.0.0.1:5198/service-autopilot.html#/service-autopilot/opportunities`; also open `http://127.0.0.1:5198/index.html#/service-autopilot/opportunities`. Both should show the same module inside the existing shell.
2. Test widths **360, 390, 768, 1024, 1280, 1440**. Check no page-level overflow, wrapped cards/controls, drawer fit, readable text and visible navigation. Verify keyboard focus restores after closing filters.
3. Default queue: 39 customers, 52 matching vehicles, 133 eligible active requirements (34 service / 96 contract / 3 advice). Use Next/Back; counts remain full-population values. Include other evaluations for all 40 customer groups / 229 current evaluations.
4. Change Service/Contracts/Advice and timing/eligibility/CRE filters. Use invalid category/subtype combinations to confirm structured errors and Reset recovery. Test backend-off, empty search and Retry. Type quickly to confirm older results do not replace newer ones.
5. Directory: search `Synthetic Isha 000007`, registration `DEMO R000007`, chassis, synthetic mobile/email and stable IDs. A shared mobile can return separate customers. Search transfer vehicle 000054 and verify the current owner is selected.
6. Open customer `demo-customer-000007`, switch between `demo-vehicle-000007` and `demo-vehicle-000047`. Confirm independent opportunities, selected-vehicle advice/stock/history, selection cleared and no old detail flash. Use history pages on a populated test database; incomplete records should sort last.
7. Inspect RSA recovery, EVENT_READY reassessment, stale/suppressed evidence, customer 000006 safety priority and 000010 complaint recovery. Confirm unknown amounts stay unknown and no fake AI/save/book action appears.
8. Use browser Back/Forward to restore worklist filters/pages. Open Diagnostics separately. Today/Calendar/Growth must remain explicitly unavailable.

Exact-width screenshots/interactions and production visual sign-off remain manual. No benchmark/production-scale responsiveness claim is made.


## P06 functional delta; UI/UX acceptance deferred to mandatory P06.1

Today is the default Service Autopilot landing destination and requires the actual selected demo CRE. It shows full-population scoped counts, the first fifty prioritized customer summaries, restrictions, business time/freshness, Customer360/opportunity links and Calendar handoff. It does not regenerate customers.

Growth uses MUI cards/controls and the existing theme entry. Current snapshots, period events and the identification-cohort funnel are explicitly labelled. Dates/CRE/category filters are validated server-side. Definitions, unknown values and incomplete coverage are progressively disclosed. Funnel and realized outcome links open paginated linked records with reconciled aggregate counts. Category-independent operational/capacity measures explain their scope.

Generate/Refresh AI Insights is an explicit action, never a render effect. Results show the actual model, generated time, tool trace, source evidence and validated links; provider failures retain the deterministic report. Changing filter/actor aborts and invalidates prior insight state. Test doubles are not labelled live.

Settings / Integration exposes actual status, synthetic clock/calendar/policies, supported event types, one prepared flagship scenario, explicit event review/import, recent processed receipts, conversion evidence and bounded JSON exports. No restoration/reset is implemented. Current technical evidence views are developer-oriented and are **not** accepted business UX.

The Product Owner's thirteen mandatory P06.1 requirements in STATUS.md and REQUIREMENTS_TRACEABILITY.md supersede any implication that navigation, component consistency, theme/style loading, raw JSON or technical error presentation has passed acceptance. Do not start a broad frontend redesign during P06. Existing module navigation strips and the inherited Services grouping remain pending dedicated P06.1 correction. Both-entry interactive/visual acceptance remains pending; no screenshots were taken.
