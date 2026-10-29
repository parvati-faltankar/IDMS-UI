# Parts Purchase Order implementation and verification

Date: 28 October 2026. Delivery: frontend/local demonstration. Runtime visual acceptance remains outstanding.

## Controlled source

The [approved FPD](AiDMS_Parts_Purchase_Order_FPD_v1.0_APPROVED_FINAL.md) is copied without modification. SHA-256: `966be7160e722f889dffe3834ccb2792f58d73d88dd0e818bdb48d033033560c`. Its approval expressly retains implementation holds. The independently approved Parts PR remains unchanged.

## Delivered UI and local behavior

- The PO catalogue uses the PR shared header/view selector/configurator, compact enterprise insights, standard cards, split preview, filter dialog, empty/error/loading states and mobile create action. No shared component or global style was changed.
- PO-specific saved views use `part-purchase-order`; the existing `parts-po:catalogue-view` display preference is retained. Filters/search, insights and numeric sorting use one pure query; The full matching projection set is passed to the shared table with initialBatchSize=20, batchSize=20 and incrementalRenderingThreshold=20, matching Parts PR. Cards and Split View also receive all matches. There is no separate page-size/Previous/Next control. The development adapter scans local IndexedDB into authorized header/active-line projections; this is not server-side pagination.
- The document has protected identity/source context and Supplier snapshots within the regular Purchase Order presentation: inline PR picker and chips, General/Product/Delivery tabs, section cards, grouped Parts table, sticky amount drawer trigger, compact Save and Discard, read-only source preview and authorized History drawer. The generic grid/preset toolbar and checkbox-source dialog are replaced on this screen only. Drafts carry PO/source revision context and do not commit anything.
- Explicit local policy models Required/Optional/Not Allowed, independent multi-PR/manual switches, Supplier mapping, strict references, duplicate control and line Ship-to overrides. Absent/unpublished policy denies Create/Save. The named development fixture is Optional, multi-PR enabled and mixed manual lines enabled. No global Business Settings are interpreted as published Parts PO authority.
- The local Manager fixture has independently listed create/edit/source/Supplier/commercial/history capabilities. No attachment or output grants are assigned. Manager role alone does not grant Cancel/Close. These browser checks are not production authorization.
- Commands whitelist inputs, reject stale PO/edited-line/source revisions, protect original provenance and processed lines, preserve historical Supplier snapshots and independent progress, hold unsafe source release and use stable payload-bound request IDs. First-save numbering skips existing seed/user numbers. PO/source/audit/receipt writes remain in the existing atomic development transaction.
- Source snapshots are validated before any source writes, including multiple lines of one PR. Existing own claims are subtracted before checking incremental consumption. Manual lines never enter source-impact processing. The PR module, PR stores/schema and approved domain functions are unchanged.

## Explicit holds and deliberate behavior changes

Previously default-enabled attachments and output are now denied. Previously locally enabled Cancel/Manual Close and saved PR claim reduction/removal are held at both UI and command boundaries. Entitled actors see disabled actions with reasons; unentitled actors receive no access.

Production RBAC/field masking, publication, numbering, durable audit/denied-attempt audit, supplier advances/reorder and default-template services, tax/currency/charge configuration, downstream Receipt/Invoice/Inspection/Return interfaces, cancellation/PR release, auto-close and reopen require their governing contracts. None are represented as delivered production functionality. Missing charge/foreign-currency/rounding providers do not become zero-value production calculations. Existing local INR/two-decimal sample math is explicitly labelled a fixture. No stock, payable, payment, ledger, serial reservation or outbound notification implementation was added.

## Compatibility

No data reset, schema version change, historical renumbering or PR lifecycle change is performed. Existing saved PO fields and IDs remain readable. Historical inactive selections display their saved value but cannot be newly selected. Existing audit events and soft-deleted line snapshots remain available to authorized history readers. No migration is claimed necessary or executed.

## Verification boundaries

Local record IDs also support LAN HTTP development through random bytes when the secure-context randomUUID API is absent; no weak random fallback is used.

Targeted tests are in `src/pages/part-purchase-order/partsPurchaseOrder.test.ts` and `partsPurchaseOrderEntry.test.ts`; the existing PR domain tests are also run. They cover pure local policy, calculations, source snapshots, protected values, query behavior, command denials and request identity. They do not prove actual IndexedDB rollback, multi-tab scheduling, runtime focus, viewport layout or production integration.

Use `node node_modules/vitest/vitest.mjs run src/pages/part-purchase-order/partsPurchaseOrderEntry.test.ts src/pages/part-purchase-order/partsPurchaseOrder.test.ts src/pages/parts-purchase-requisition-1/partsDomain.test.ts --configLoader native --pool threads --maxWorkers 1` for the focused suites. Native config loading avoids the default bundler's restricted Windows subprocess path. The standard config-loader attempt failed with `spawn EPERM`; no package or config was changed to work around it.

Targeted no-emit TypeScript inspection is restricted to PO entrypoints and their imports. Existing shared-component diagnostics are reported separately; this is not a clean full-project build assertion.

## Files changed and purpose

| File | Reason |
| --- | --- |
| PartsPurchaseOrderCataloguePage.tsx | PR-style catalogue header/views, cards/split preview, filters, scoped insights and PR-style incremental table loading. |
| PartsPurchaseOrderDocumentPage.tsx | Document page with reference-style header, three tabs, grouped Parts table, responsive actions, source selection, validation, drawers and held controls. |
| partsPurchaseOrderCatalogue.ts | Pure authorized-row projections, saved-view/filter matching, numeric ordering, scoped counts and complete matching projections. |
| partsPurchaseOrder.css | PO-scoped pagination, snapshot and context styling using existing tokens. |
| partsPurchaseOrderPolicy.ts | Explicit development policy validation and fixed explanations for FPD implementation holds. |
| partsPurchaseOrderDomain.ts | Policy/persona/input validation, exact fixture arithmetic, protected fields, immutable source input and historical Supplier snapshots. |
| partsPurchaseOrderRepository.ts | Scoped local reads, source preflight, transaction guards, payload-bound retry receipts, collision-safe numbering and held-command denial. |
| partsPurchaseOrderSources.ts | Attach the explicit named development policy to the existing sample lookup provider. |
| partsPurchaseOrderId.ts | Secure UUID generation usable on LAN HTTP without requiring randomUUID. |
| partsPurchaseOrder.test.ts | Focused behavior/invariant coverage without application/browser execution. |
| Approved FPD copy in this folder | Preserve the exact supplied requirements as a durable controlled source. |
| traceability.md | Index every supplied field and requirement with implementation/hold/acceptance boundaries. |
| implementation.md | Record scope, deliberate changes, commands/results and manual verification. |

Source files are all within src/pages/part-purchase-order. Documentation is within docs/parts-purchase-order. No unrelated source, shared style/component, dependency, environment or PR-domain file changed.

## Executed targeted verification

- Three focused suites passed: **96 tests total**, including unchanged Parts PR domain tests.
- PO source/test entrypoints have **zero TypeScript diagnostics**. Six existing diagnostics remain in untouched shared components: AppDialog, EditableTransactionGrid, EnterpriseFilterDialog, AdminPageShell and MasterFormStepper. No full-project success is claimed.
- All 39 lazy route imports resolve. The controlled FPD copy matches the original SHA-256. Requirement coverage inventories and scoped whitespace/encoding checks pass.
- The standard Vitest config-loader attempt failed with spawn EPERM; the same focused suites passed using native config loading, without dependency or configuration changes.

## Manual acceptance in VS Code / already running project

1. Compare PO and Parts PR catalogue/document sources side by side. Inspect the PO scoped stylesheet and confirm shared components/global styles were not modified.
2. Check Table/Cards/Split, saved/pinned views, combined filters/search, four insight counts, numeric sorting, incremental table loading and empty results and selected-record fallback.
3. Check desktop, tablet portrait and phone header/Save placement, section-card spacing, grouped table and amount drawer. Verify keyboard tabs, invalid-field focus and loading/retry/empty states.
4. Create direct/sourced/mixed local orders under each explicit fixture policy. Confirm no source change before Save or after rejected Save; refresh saved records and compare PR balances.
5. Verify Supplier snapshot preservation, stale PO/PR/line conflicts, duplicate submits, permitted manual soft deletion and source-release holds. Exercise actual IndexedDB failure/rollback and competing browser tabs before claiming persistence acceptance.
6. Check navigation/discard/draft recovery, success-to-View navigation, historical inactive values and read-only reference/history access. Confirm held operations cannot execute through repository calls.

No application/server, browser automation, screenshots, full build, full suite, dependency installation or global formatting is run by this delivery. Runtime verification requires the repository's separate authorization or manual user execution.

## User-directed catalogue correction — 28 October 2026

The user explicitly requested Purchase Requisition catalogue behavior in place of the FPD pagination presentation. Separate pagination state, result slicing and pagination CSS were removed. A 145-record regression verifies no hidden page truncation. This records the implementation override; the approved FPD copy remains unchanged.

The exact New-route module URL in the supplied error screenshot and its 27 direct imports returned HTTP 200 from the already running server. A regression test imports the real document module without mounting the application. The earlier failed browser load could not be reproduced by these checks; an already-open error boundary may require a full refresh. No cache-busting route, automatic retry wrapper or error suppression was added.


## Create experience implementation — 28 October 2026

The 83-field inventory in traceability.md is retained with updated placement labels. Old Order Context moves to General / Identity and Supplier Details; Supplier, dates, priority, department and references move to General / Basic Details; payment remains in General; remarks and entitled attachment controls move from Additional to General; shipping and insurance move to Delivery; all grid fields remain in Product and extended receipt, inspection, return and invoice fields remain in Line details. History is an authorized drawer, including existing tab=history links. Unconfigured dynamic charges and gated actions retain their explanations.

PartsPurchaseOrderDocumentPage.tsx owns the layout, keyboard picker and current save/navigation guards. PartsPurchaseOrderLines.tsx renders collapsible PR groups followed by Manual, shared controls, protected saved lines, exclusive discount editing and keyboard row addition. PartsPurchaseOrderDrawers.tsx contains Parts-only read-only source, history and extended-line presentations. partsPurchaseOrderEntry.ts contains pure summary, search, grouping, import, removal, completeness and display transformations; repository additions provide scoped readonly PR summaries and preview records. partsPurchaseOrder.css adds only Parts-scoped rules for the extra columns and picker states.

Selecting a PR re-reads its scoped eligible pending lines and compares document/line revisions and pending quantities before changing input. Supplier mapping is applied consistently to suggestions and the freshness check. All compatible pending lines import once; quantities use pending demand and Critical priority is retained. Rejected policies, stale lookup results and failed access leave entered values intact. Selection never writes source demand. A saved source chip cannot release its source claim. Before save, individual imported rows or an entire source group can be removed. An untouched single manual placeholder is replaced; populated manual rows remain. Zero rates use Parts validation rather than the reference helper's positive-number assumption.

The committed order schema, repository command execution, numbering, IDs, optimistic versions, independent fulfilment quantities and Parts calculations are unchanged by this presentation work. Success returns to the Parts catalogue; closing its dialog opens the committed record in View. Failed save retains input. Shared controls, generic grid engine, regular PO, catalogue and Parts PR receive no additional changes in this task.

Verification: 96 tests pass across the entry helpers, existing Parts PO tests and existing Parts PR domain tests, including the real New-route dynamic import. Focused TypeScript verification reports no Parts PO diagnostics; the imported shared AppDialog has an existing DialogProps diagnostic. No full build, full suite, server, browser, screenshot or package installation was run. Runtime focus and desktop/tablet portrait/phone comparison remain manual acceptance tasks. In VS Code, inspect the three tabs and test the New route using an already authorized local environment; exercise source search/selection/removal, zero-rate Add line/Tab, saved-source holds, error expansion/focus, amount totals, discard, save success and History.

## Styling correction and catalogue cross-check — 28 October 2026

The reported oversized Basic Details title came from using an h2 with utility classes: the unlayered global h2 rule supplies 24px/36px typography and takes precedence over layered Tailwind utilities. The reference regular PO uses a div with brand-section-title/font-semibold. The Parts Section renderer now uses that same element/class structure, with heading semantics retained through role/aria-level. General cards have no decorative chevron; Delivery uses the reference header wrapper and 18px chevron. No font-size override or global style change was added.

The picker now uses the existing selected-chip-text, results-row and results-number classes. Preview definitions use the actual transaction-preview field-grid/label/value classes rather than undefined field-label/field-value names. Extended reference headings use the existing preview section-title class. The Parts-only 4200px table and 110px control minimums were removed so shared table sizing and horizontal scrolling apply, as in the reference. Fields, business rules and saved data are unchanged.

The catalogue toolbar, content spacing, insights, table, cards, split preview, state headings and compact create action were checked against the existing transaction/Parts PR classes. They already use the shared components and defined styles; the catalogue receives no changes in this correction and retains incremental loading without pagination. A static class lookup of create, lines, drawers and catalogue resolves all referenced transaction class names. All 96 focused tests pass again. Type checks rooted at both Parts PO pages report no Parts PO diagnostics and existing shared AppDialog/EnterpriseFilterDialog diagnostics. Source searches, class lookup, targeted tests, focused TypeScript diagnostics and scoped git diff checks were run; no app, browser, screenshots, full build or full suite was run.

Manual acceptance in the existing authorized environment: compare Basic Details, Payment and Delivery title size/spacing against regular PO; inspect PR chips/dropdown and preview field labels; compare Product table control density and horizontal scrolling; check catalogue Table/Cards/Split and compact actions at desktop, tablet portrait and phone widths. In VS Code, inspect the Section renderer and confirm it uses the reference class structure without an h2 utility override.
