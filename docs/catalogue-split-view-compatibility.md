# Catalogue split-view compatibility review

Static review of the working tree on 2026-10-22. This is a proposal; no application component, behavior, style or persistence is changed by this review.

Implementation update: [CatalogueSplitViewShell](../src/components/common/CatalogueSplitViewShell.tsx) now implements the controlled contract below and is used by all five views. The declaration sizes in the source-evidence table describe their pre-extraction baselines. The initial Sale Order pair passed 240 isolated frame cases and 480 compared event invocations. Purchase Requisition, Job Card and Vehicle Inspection were then migrated one at a time, each passing 240 cases and 480 compared event invocations (720/1,440 combined). Source comparisons confirm unchanged parent state, preview/action JSX, permissions and surrounding screen code. All three retain maxFields 8 and their original list labels. Browser layout/focus remain unverified.

Type verification update: the initial shell/control comparison found the same existing TS2322 diagnostic in AppDrawer.tsx at getMasterOverlayBackdropSx(). A subsequent type-only helper correction resolved that diagnostic, with identical emitted JavaScript and a passing targeted AppDrawer check. Supplemental checks still report existing AppDialog and EnterpriseFilterDialog errors; this is not a repository-wide type-check signoff. See [the follow-up verification](ui-regression-verification.md#appdrawer-type-only-follow-up). Adapter prop/import checks, documentation links and scoped whitespace checks passed.

## Source evidence

| Screen / local declaration | Declaration size | Available compact fields | Default compact fields | Maximum selected fields |
|---|---:|---:|---|---:|
| [Job Card](../src/pages/job-card/JobCardCatalogueView.tsx) CatalogueSplitView | 285 lines | 12 | number, supplierName, priority, requirementDate | 8 |
| [Vehicle Inspection](../src/pages/vehicle-inspection/VehicleInspectionCatalogueView.tsx) CatalogueSplitView | 285 lines | 12 | number, supplierName, priority, requirementDate | 8 |
| [Purchase Requisition](../src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx) CatalogueSplitView | 285 lines | 12 | number, supplierName, priority, requirementDate | 8 |
| [Sale Order](../src/pages/sale-order/saleorderlist.tsx) CatalogueSplitView | 312 lines | 7 | number, customerName, priority, requestedDeliveryDate | 7 |
| [Sale Order V2](../src/pages/sale-order-v2/SaleOrderV2List.tsx) CatalogueSplitView | 312 lines | 7 | number, customerName, priority, requestedDeliveryDate | 7 |

Line counts describe only each local declaration in this snapshot, not screen size. The Sale Order and V2 declarations are identical after newline normalization. Their surrounding screen flows are not assumed identical. Every caller passes sortedRows; filtering, sorting, loading and view-mode decisions belong to the parent screen.

Existing [CatalogueFieldDisplaySettings](../src/components/common/CatalogueFieldDisplaySettings.tsx) and [CatalogueSectionLayoutSettings](../src/components/common/CatalogueSectionLayoutSettings.tsx) already supply the configuration controls. A new configuration dialog is unnecessary.

## State behavior to preserve

All five views:

1. Initialize selectedId to rows[0]?.id ?? null on mount.
2. Resolve the effective selected item as rows.find(item => item.id === selectedId) ?? rows[0] ?? null. There is no effect that writes the fallback back into selectedId.
3. Render rows in the supplied order and select a row only through its existing button callback. Row identity and active state use item.id; buttons retain aria-pressed.
4. Filter the domain field definitions by selectedFieldIds. Display order follows field-definition order, not the order in which fields were selected.
5. Initialize section order from the domain section definitions and layout mode to single. Section rendering follows sectionOrder and omits IDs absent from the section map.
6. Keep four state values local: selectedId, selectedFieldIds, previewSectionOrder and previewLayoutMode. These declarations do not read/write storage or call persistence helpers.

Selection has a subtle compatibility requirement: if selected row A temporarily disappears while the split component remains mounted, B can be displayed as the fallback without replacing stored A. If A returns, A becomes selected again. Adding automatic selection synchronization would change this behavior.

All five parents render the split component only when loading is ready, sortedRows is non-empty and the split view mode is active. Losing that condition unmounts the component and resets its local settings on the next mount. A fallback empty preview exists within the local component, but the normal parent condition hides/unmounts the component when there are no rows. Keep both contracts; do not introduce a new empty screen or retain settings across unmount as part of extraction.

Screen-level saved catalogue modes/custom views and Job Card/Inspection intake session storage are separate features. Their presence elsewhere in a file does not make these four split settings persistent.

## Domain and action differences

| Concern | Job Card / Vehicle Inspection / Purchase Requisition | Sale Order / Sale Order V2 |
|---|---|---|
| Header | Document number link, title, supplierName and department | Document number link, customerName, orderSource and salesExecutive fallbacks |
| View action | Document-number link invokes onView | Document-number link plus separate Eye/View button invoke onView |
| Edit disabled | !canEdit | selectedItem.status === 'Cancelled' |
| Edit tooltip | Driven by canEdit | Driven by cancellation status |
| Cancel disabled | !canCancel OR cancelled | Cancelled |
| Permission source | Parent supplies actionSettings.allowEdit and allowCancel | Local split props do not include permission booleans |
| View callback wiring | handleViewDocument | handlePreviewDocument |
| Edit callback wiring | handleEditDocument | Parent onEdit prop |
| Other domain content | Priority, timeline, requester, reference/fulfilment and document notes/lines | Commercial summary, delivery/fulfilment, payment/shipping/insurance remarks and Sale Order lines |

The different Edit rules are existing behavior, not a normalization opportunity. A generic shell must not infer availability from a status union, call a business-settings hook, hide buttons, or replace callbacks. Do not repair supplier-oriented labels/content in the Job Card/Inspection views during extraction; that would be a separate UI change.

Every view defines six preview sections. The first three use document-information, party-details, a domain timeline ID (job-card-timeline / vehicle-inspection-timeline / requisition-timeline), reference-fulfilment, notes and product-lines. The Sale Order pair uses document-information, party-details, commercial-summary, delivery-fulfilment, notes and product-lines. Keep all section metadata, order, isWide markers, line tables, formatting and empty-state copy local.

## Smallest useful shared shell

Proposed first extraction: a controlled CatalogueSplitViewShell responsible for the existing outer/list/preview DOM and compact-list rendering only. No implementation is introduced by this document.

Illustrative contract, using the existing CatalogueDisplayField<TItem> type:

```ts
type CatalogueSplitViewShellProps<TItem extends { id: string }> = {
  rows: TItem[];
  fields: CatalogueDisplayField<TItem>[];
  selectedFieldIds: string[];
  onSelectedFieldIdsChange: (ids: string[]) => void;
  activeItemId: string | null;
  onSelectItem: (id: string) => void;
  maxFields: number;
  listLabel: string;
  children: React.ReactNode;
};
```

The parent adapter retains the current four state values, effective selectedItem computation, previewSectionMap/orderedPreviewSections and all preview JSX. It supplies selectedItem?.id ?? null as activeItemId and setSelectedId as onSelectItem. The existing selected/empty preview body becomes children; the shell wraps it with the existing preview div and aria-live value. Domain preview headers/actions and layout settings remain in that child content.

The shell preserves:

- The existing catalogue-split-view root and its two list/preview regions, with no additional DOM wrappers.
- The exact compact-list field-count header, title Compact List Fields and existing CatalogueFieldDisplaySettings, with explicit per-screen maxFields.
- Existing field-definition ordering, field render callbacks, number-field title treatment, item keys, classes and aria-pressed behavior.
- Existing preview region aria-live="polite". It does not create a second empty state, title, toolbar or actions area.

It does not take permissions, onEdit/onCancel, a document status, persistence keys, custom-view configuration or workflow types. Those would duplicate domain responsibilities and unnecessarily broaden the API. It does not move selection or configuration state upward or add a selected-row synchronization effect.

This first boundary shares the stable list/frame structure while leaving most domain preview code local. It intentionally does not attempt to eliminate all 285/312 lines. A later section-rendering abstraction would need separate evidence and review.

## Layout compatibility

Keep [excellon-brand-guidelines.css](../src/styles/excellon-brand-guidelines.css) unchanged. Existing catalogue-split-view rules include mobile stacking at max-width 640px and configured-section rules using first-child/nth-child. Extra wrappers or changed section order can alter borders and layout even when the text is unchanged.

Retain current compact-list labels exactly: Job card compact list, Vehicle inspection compact list, Purchase requisition compact list and Sale order compact list. Keep domain empty-state messages and icon sizes in the parent preview content.

## Proposed implementation sequence and verification

1. Capture all five working-tree implementations, including untracked/pre-existing work, before edits.
2. Introduce the stateless shell and migrate Sale Order first, then its identical V2 local split implementation. Keep the parent component boundary and conditional mount unchanged.
3. Compare rendered element structure/classes/attributes and callback payloads against originals with isolated checks, including field ordering and both maxFields limits.
4. Migrate Purchase Requisition, Job Card and Vehicle Inspection while retaining their domain adapters, settings, permissions and callbacks.
5. Verify reorder/filtered rows while mounted, disappearance/reappearance of a selection, zero selected fields, unknown section IDs, single/two-column modes, cancelled status, permission combinations and remount defaults.
6. Run targeted no-emit type/import and scoped whitespace checks. Do not run the app, screenshots, browsers, builds or full suites without explicit approval under AGENTS.md.

Browser verification remains necessary to establish appearance/focus equivalence at desktop and mobile sizes; static and isolated checks cannot guarantee zero runtime impact. Any required functionality/UI change must be proposed for approval before implementation. This proposal contains no intentional behavior or visual changes.

## Review verification

Read-only searches, TypeScript AST inspection, declaration comparison and targeted source/CSS reads established this report. No application code was changed and no application, browser, screenshot, build or test suite was run. In VS Code, locate CatalogueSplitView in the five linked screens and compare their action buttons, state initialization and parent mount conditions side by side.
