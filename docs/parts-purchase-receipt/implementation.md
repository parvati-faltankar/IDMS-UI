# Part Purchase Receipt — first-delivery implementation

## Delivered boundary

This is the approved development-only UI and validation delivery, not a production Receipt service. Navigation is Spare Parts → Procurement → Part Purchase Receipt, after Part Purchase Order. Routes are `/part-purchase-receipt` and `/part-purchase-receipt/new`. The regular Receipt catalogue/create modules and their data are unchanged.

The existing Receipt presentation provides the catalogue toolbar, Table/Cards toggle, insight styling, sortable catalogue table, create header, inline PO option picker/chips, General/Product/Delivery tabs, section cards, grouped line table, sticky footer and drawers. Cards actually render cards. Section headings use the reference's div/class structure with heading semantics; no global heading override is introduced. Only Parts-scoped CSS is added.

Default catalogue is explicitly **provider unavailable**, not empty/successful. Default New uses unsaved development input and readonly actual Parts PO sources. `preview=sample` is a separate, visibly labelled in-memory sample environment with its own Receipt/PO fixtures. Sample receipts cover editable Direct and PO-based records, stock/invoice-locked Finalized evidence, and Cancelled evidence. Sample edits are discarded on exit, never written back into fixtures, used downstream, or committed. Exit sample mode and document Back preserve the correct mode boundary. Production providers deny access and published menus exclude the new leaf; direct production routes show unavailable.

## Behavior and responsibilities

| Files / group | Purpose |
| --- | --- |
| `src/pages/part-purchase-receipt/partsReceiptDomain.ts` | Parts input/record/source types, pure validation, grouping, import/removal, completeness, exact decimal totals/caps, source revision and refresh checks. |
| `partsReceiptData.ts` | Explicit available/unavailable provider outcomes, isolated samples, development lookup context, readonly PO access and unconditional validation-only Save outcome. |
| Catalogue page/content/query modules | Separate Table and Cards presentations, search/date/status/source/location/dependency filters, numeric sorting, latest-date defaults, sample preview and source-safe row actions. |
| Document page, Lines, Drawers and CSS | Faithful Receipt structure with Parts fields, three tabs, keyboard picker, grouped controls, error navigation, source/line/history/reference drawers and quantity footer. |
| `partsReceiptNavigation.ts` and AppShell navigation hook | Dirty sidebar/navigation/unload confirmation without persistent draft storage. |
| Route constants/screens/list/create registration; canonical menu and published-menu filter | Route resolution and singular canonical Spare Parts placement, including customized menus and production exclusion. |
| Parts PO repository `readReceiptSources` | One scoped readonly getAll; no `ensureSeedData`, command, PO mutation or schema upgrade is added by this feature. Existing database opening behavior is reused. |

First source selection imports every locally eligible pending line once with blank Received Qty. Document/line IDs and revisions, source pending/received/ordered quantities, and commercial snapshots are preserved. Supplier conflicts, branch/Place of Supply conflicts, duplicate sources, disabled multiple/mixed paths and stale selections do not modify input. Source status and receipt progress are separate; partially received lines remain eligible. An untouched initial placeholder is replaced; entered manual lines remain when allowed. Selected chips derive from active lines. Removing the last PO retains PO-based mode and its source requirement. Header mode actions explicitly restart after discard confirmation.

Only accepted Received Qty is entered; positive values must respect UOM precision and latest pending. Decimal totals/caps do not silently round through binary arithmetic. Damage is non-additive and capped; its reason is conditional. Invoice references require pairing and the FPD date window. Rate/invoice quantity are not generic completeness requirements. Product/UOM/source fields are protected for PO lines. Line locations default from the header; tracking is conditional on explicit preview Product policy. Actual tracking/active-master grants remain unverified. Supplier Invoice Quantity and description override are held by the preview policy unless independently enabled in a tested policy input. No arbitrary length or format policy is invented.

Unknown shortage, excess, invoiceable/returnable balances, stock quantities and downstream references remain unavailable. In particular, the remaining PO balance is never reported as shortage and full PO commercial amounts are labelled references rather than prorated receipt payables. Available source commercial snapshots are retained; refreshing pending/source versions never recalculates commercials from live masters.

## Save and integration holds

Save validates, re-reads sources where needed, distinguishes field errors from unresolved provider checks, and always returns `kind: blocked`. There is no successful commit return variant. A busy ref prevents overlapping UI attempts. Errors expand the relevant group/tab and focus the corresponding control. Source refresh retains user quantities and invalid lines for correction. No first-save number, success dialog, Receipt storage, PO/PR change, stock event or business audit event is created.

Runtime publication, scoped permissions, active master/date/format policy, supplier-invoice uniqueness, accepted-custody evidence, tracking identity registry, PO effective-event reconciliation, inventory ownership/idempotency and atomic audit remain owning-service dependencies. Preview configuration and sample capabilities do not grant any runtime rights. Actual PO reads reuse existing development PO view scope; this is not production authorization or security implementation.

Saved-record mutation, cancellation/reversal, finalization, attachments, output/export/share, downstream creation, Inspection-first routes, over-receipt, posting retries, stock buckets, tax/finance/claims and notifications are unavailable. Sample history is fixture evidence, not an audit event. No persistence endpoints, data-store migrations, dependency changes or global style changes were introduced.

## Requirement evidence

The approved FPD is preserved byte-for-byte beside this report. `traceability.md` inventories all 89 fields and every BR-001–BR-214, FR-01–FR-14 and AC-001–AC-131. Inventory coverage is not acceptance success. Local UI and pure validations are implemented where provable; all positive commit, posting, reversal, publication/security, output and integration scenarios remain held/unexecuted.

## Verification

Five focused suites pass: **146 tests**, comprising 50 Receipt domain/provider/menu/presentation cases and 96 existing Parts PO/PR cases. Non-browser static rendering proves Table/Cards differ and checks readonly/editable line presentation; it does not establish visual geometry or runtime focus. Tests cover source freshness, preserved input, no source impact, pending limits, exact decimal caps, damage/reference requirements, source-group removal, sample isolation, production provider denial, readonly storage transactions, blocked Save, menu merging and actual screen module imports.

Command run:

```text
node node_modules/vitest/vitest.mjs run src/pages/part-purchase-receipt/partsReceipt.test.ts src/pages/part-purchase-receipt/partsReceiptPresentation.test.ts src/pages/part-purchase-order/partsPurchaseOrder.test.ts src/pages/part-purchase-order/partsPurchaseOrderEntry.test.ts src/pages/parts-purchase-requisition-1/partsDomain.test.ts --configLoader native --pool threads --maxWorkers 1
```

Additional targeted `menuBuilderUtils.test.ts` execution has two existing failures: canonical default-menu validation and a section-order test assuming Sales/Procurement are the first two sections. A Receipt regression compares the menu with and without the Receipt item and verifies the same validation messages and section ordering. Those unrelated tests/source are not rewritten.

Focused TypeScript diagnostics report no new Receipt errors; the imported shared AppDialog has an existing DialogProps error at line 68. Source searches, transaction-class inspection and scoped diff checks were also run. No app/server, browser automation, screenshots, full build, full suite, package installation, formatter, or production deployment was run.

## Manual acceptance remaining

In VS Code inspect the new route imports, readonly source method and validation-only Save boundary. In an already authorized development environment, open Spare Parts → Procurement → Part Purchase Receipt. Default catalogue must show disconnected storage; Sample preview must show actual Table/Cards and editable/locked sample records. Compare both catalogue and create with regular Purchase Receipt at desktop, tablet portrait and phone widths. Check title size/card spacing, source picker keyboard/focus, collapse/expand, manual Add/Tab, all three tabs, damage/reference errors, stale-source refresh, dirty sidebar/browser navigation and quantity/reference drawers. Confirm Save always retains input and reports the integration hold. Visual and browser-focus acceptance remains outstanding until runtime review is authorized.
