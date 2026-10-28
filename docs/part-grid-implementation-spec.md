---
title: Part Details Grid — Implementation Spec
status: implementation-handover
version: 1.0
last_verified: 2026-08-07
---

# Part Details Grid — Implementation Spec

A complete, self-contained specification for the **Part Details** editable grid from the Job Card create screen. Written so an implementer with no access to the originating codebase can reproduce it exactly.

Everything needed is in this file: dependencies, data model, column geometry, calculation formulas, validation rules, keyboard contract, mobile behaviour, styling with resolved token values, mock data, and the complete verbatim source in the appendix.

---

## 1. Purpose and scope

The Part Details grid is a **dense, spreadsheet-style editable table** for capturing the parts consumed on a service job card. An advisor picks a product code, enters a quantity, and the grid derives rate, discount, taxable amount, CGST/SGST and line total live from a product catalogue. It supports 27 configurable columns, four saved column views, row selection with bulk actions, per-row validation, and a completely separate mobile presentation.

### In scope

- The grid itself: columns, cell editors, editing behaviour, validation, calculations, totals.
- The **generic engine** it is built on (`EditableTransactionGrid`), carried in full.
- Its **section shell**: the collapsible "Part Details" section, its status chip and summary, and the sticky footer strip.
- Mobile/tablet presentation, including the bottom-sheet row editor.
- The column configurator (show / hide / reorder) and how column layout persists.

### Out of scope

- The rest of the Job Card create screen (identity fields, approvals, print, save pipeline).
- The **Labour** grid as a feature — but *not* omitted entirely: parts and labour share one component and one row interface, so the `variant` switch and its differences are documented where they bite: §7 (the `orderedQty` label), §12 (which bulk actions exist), §14 (the labour-only autofill icon), §16 (inline fields), and the `if (variant === 'labour')` branches left in place in A14. You cannot cleanly copy one without knowing where the other branches.
- Any server API. All data here is local mock data.

### One warning before you start

The original codebase contains a **second, unrelated grid** called `CommonDataGrid` with its own `dataGridTypes.ts`. It is a *read-only catalogue table* with an incompatible API. Nothing connects the two. If you find yourself reading about `DataGridColumn`, `sortState`, or `initialBatchSize`, you are looking at the wrong component.

---

## 2. Dependency inventory

**Read this before writing any code.** The grid is not self-contained; a partial copy will not compile.

### Packages to install

| Package | Used for |
|---|---|
| `react` 18 + `react-dom` | — |
| `@mui/material` | `Drawer` (mobile row editor bottom sheet), `Tooltip` (row action + header help tooltips), `useMediaQuery` (breakpoint switching) — **and `@mui/material/styles`**, see below |
| `@emotion/react` + `@emotion/styled` | required peers of MUI v5+; `styled()` will not work without them |
| `lucide-react` | every icon in the grid |

```bash
npm install react react-dom @mui/material @emotion/react @emotion/styled lucide-react
```

**MUI theme, not just CSS tokens.** `AppFormPrimitives` (A4) derives its border, hover, focus, disabled and error colours from `theme.palette.divider / primary.main / error.main / action.hover`, and branches on `theme.palette.mode === 'dark'`. Those come from MUI's theme, **not** from the CSS custom properties in §18. With MUI's defaults you get MUI blue `#1976d2` focus and MUI red errors instead of the `#eb6a2c` brand — and the dark branch never activates. To match the original you must wrap the grid in a `ThemeProvider` whose palette mirrors the §18 tokens (`primary.main: '#eb6a2c'`, `error.main: '#d14343'`, `divider: '#d9dee5'`) and drive `palette.mode` from the same signal as `data-appearance`. This is the one place where the doc's two styling systems have to be reconciled by hand.

**MUI is a hard requirement, and it goes deeper than three component imports.** The text inputs, selects and textareas are not plain elements: `FormControls` is a thin wrapper over `AppFormPrimitives`, which defines them with MUI's `styled()` from `@mui/material/styles` (plus `alpha` and the `Theme` type). So every editable cell in the grid is an MUI-styled component. If your project is otherwise "React + plain CSS", you cannot drop MUI without rewriting the input layer — and `Tooltip` also changes the wrapper DOM if swapped.

### Modules that must all travel together

| File (target path) | Lines | Why it is not optional |
|---|---|---|
| `components/common/EditableTransactionGrid.tsx` | 2,418 | the engine |
| `components/common/editableTransactionGridTypes.ts` | 237 | every public type, including the props interface |
| `components/common/StatusBadge.tsx` | 96 | renders the whole `status` column and the mobile row status. Not optional — the column has no other rendering. |
| `components/common/MasterFormAccordionSection.tsx` | 165 | the collapsible "Part Details" section shell (§15) |
| `components/common/FormControls.tsx` | 401 | `Input` / `Select` / `Textarea`. Owns `aria-invalid`, the DatePicker wiring behind `type="date"`, and the searchable mobile lookup sheet. The grid renders no raw inputs of its own. |
| `components/app/AppFormPrimitives.tsx` | 70 | the MUI `styled()` input / select / textarea that `FormControls` wraps. Easy to miss, and nothing compiles without it. |
| `components/common/DatePicker.tsx` | 332 | the custom calendar every `kind: 'date'` column renders |
| `components/common/gridKeyboard.ts` | 65 | `handleGridLastCellTab` — the entire Tab-to-add-row rule |
| `utils/formLayoutConfig.ts` | 609 | `FormLayoutGridColumn`, `getVisibleGridColumns`, `moveGridColumn`, `updateGridColumnVisibility`, plus sanitize + persistence. Imports nothing — fully self-contained. |
| `utils/classNames.ts` | 3 | `cn()`, used by every class expression |
| `components/common/GridColumnConfigurator.tsx` | 124 | the show / hide / reorder UI |
| `utils/formLayoutRegistry.ts` (excerpt) | 54 | the `column()` factory and `JOB_CARD_PRODUCT_COLUMNS` — the canonical column order and locked flags (§7) |
| the part-grid consumer (`LineItemsSection` + model + maths + validation) | 2,281 | see §6, §9, §10, §12. Slices of a larger page — read the A13/A14 note below. |
| consumer scaffolding (imports, external types, state, focus effect) | 93 | hand-written; without it the consumer slices do not compile |
| the stylesheet | 3,264 | grid, section shell, form base, buttons, badge, flags, lookup sheet, configurator, bulk-edit modal, tokens, page base |

All of the above appear in the [appendix](#appendix-verbatim-source).

**A13 and A14 are not drop-in files.** A14 is cut out of a 6,900-line page component and has no imports and no state declarations; A13 supplies them. See the note at the head of the appendix before you start pasting.

---

## 3. Contents

1. [Purpose and scope](#1-purpose-and-scope)
2. [Dependency inventory](#2-dependency-inventory)
3. Contents
4. [Visual anatomy](#4-visual-anatomy)
5. [Architecture](#5-architecture)
6. [Data model](#6-data-model)
7. [Column specification](#7-column-specification)
8. [View presets](#8-view-presets)
9. [Derived-value rules](#9-derived-value-rules)
10. [Validation](#10-validation)
11. [Interaction and keyboard contract](#11-interaction-and-keyboard-contract)
12. [Row lifecycle](#12-row-lifecycle)
13. [Product picker](#13-product-picker)
14. [Flags column](#14-flags-column)
15. [Section shell](#15-section-shell)
16. [Responsive and mobile](#16-responsive-and-mobile)
17. [Accessibility contract](#17-accessibility-contract)
18. [Styling contract](#18-styling-contract)
19. [Known defects](#19-known-defects)
20. [Mock data](#20-mock-data)
21. [Implementation order](#21-implementation-order)
22. [Acceptance checklist](#22-acceptance-checklist)
23. [Appendix: verbatim source](#appendix-verbatim-source)

---

## 4. Visual anatomy

The grid sits inside a collapsible section. On desktop, top to bottom:

```
┌─ "Part Details"  [status chip]  [3 lines · Requested: 6 · Pending: 5] ────── ⌄ ─┐  ← section shell (§15)
│                                                                                  │
│  [Entry][Progress][Discount & Taxes][All]                    [＋ Add line]       │  ← view tabs + add button
│                                                                                  │
│  ┌───────────────────────────────────────────────────────────────────────────┐  │
│  │ ☐ │ Product Code  │▲│ Product Name │ UOM │ HSN │ … │ Rate │ Action        │  │  ← sticky header (z 4/7)
│  ├───┼───────────────┼─┼──────────────┼─────┼─────┼───┼──────┼───────────────┤  │
│  │ ☐ │ P-1001 - Ind… │⚠│ Industrial…  │Unit │8482 │ … │450.00│  ⧉   🗑        │  │  ← data row
│  ├───┴───────────────┴─┴──────────────┴─────┴─────┴───┴──────┴───────────────┤  │
│  │ Product Code - Product code is required.  UOM - UOM is required.  +1 more │  │  ← row-validation row (§10)
│  ├───┬───────────────┬─┬──────────────┬─────┬─────┬───┬──────┬───────────────┤  │
│  │ ☐ │ P-1003 - Hyd… │↻│ Hydraulic…   │Pack │4016 │ … │210.00│  ⧉   🗑        │  │
│  ├───┼───────────────┼─┼──────────────┼─────┼─────┼───┼──────┼───────────────┤  │
│  │ ☐ │ P-1002 - Sta… │ │ Stainless…   │Box  │7318 │ … │120.00│  ⧉   🗑        │  │
│  ├───┴───────────────┴─┴──────────────┴─────┴─────┴───┴──────┴───────────────┤  │
│  │        │               │ │              │     │     │ 6 │ 1,803.00        │  │  ← sticky footer totals (z 5)
│  └───────────────────────────────────────────────────────────────────────────┘  │
│    ↑ pinned left (z 3, edge shadow)                    pinned right ↑           │
└──────────────────────────────────────────────────────────────────────────────────┘
```

Key visual characteristics:

- **Cell inputs are invisible until you interact.** Controls have `border-color: transparent` and a transparent background. A `1px #d9e2ec` border on `#ffffff` appears on **row hover**, and the border turns `--color-primary` on focus. This is the grid's signature look — it reads as a table until you touch it, then behaves as a form.
- **Dense rows.** Body cells are `padding: 3px 8px`, controls `min-height: 28px`, font-size `13px`. The base `field-control` height of 40px is deliberately overridden down to 28px.
- **Three pinned columns.** `productCode` and `flags` pin left, `action` pins right, each with an edge shadow. A selection checkbox column is injected pinned-left when selection is enabled.
- **Capped scroll box.** `max-height: min(58vh, 560px)` with both axes scrollable; the header row and footer row stay stuck.
- **Numeric columns** are right-aligned with `font-variant-numeric: tabular-nums`.

When selection is active, a **bulk toolbar** (blue, `#eff6ff` on `#bfdbfe`) replaces the header actions with a count and Bulk edit / Duplicate / Delete.

Empty state: a single full-width centred cell — *"Add the first part line to start this Job Card."*

---

## 5. Architecture

The single most important thing to understand before reading any code:

> **The grid engine is a generic, fully-controlled renderer. It holds no row state and contains no calculation logic. The consumer owns rows, validation, and all arithmetic.**

Two layers:

**Layer 1 — `EditableTransactionGrid<TRow>`** (generic, reusable)
- Renders a table (or a mobile alternative) from `rows` + `columns`.
- Owns only *presentational* state: which view tab is active, which mobile row is expanded, which mobile editor is open, long-press timers.
- Has **no** internal row array, **no** draft/phantom row, **no** formula engine, **no** dependency graph, **no** virtualization.
- Every value change is pushed out via `column.onChange` (consumer-owned) or `column.setValue` + `onRowsChange`.

**Layer 2 — the consumer** (`LineItemsSection` + the page that owns it)
- Holds `rows` in state.
- Defines the 27 column descriptors, including a `renderDisplay` or `getValue` for every derived column.
- Runs every calculation on each render, from the row plus the product catalogue.
- Owns validation and the `errors` map.

Consequence for you: if a total looks wrong, the bug is in the consumer, never in the engine. And if you go looking for `taxableAmount` on the row object, you will not find it — see §6.

---

## 6. Data model

### The row interface

```ts
interface LineItem {
  id: string;
  productCode: string;
  productName: string;
  description: string;
  uom: string;
  priority: '' | 'Low' | 'Medium' | 'High' | 'Critical';
  requirementDate: string;
  requestedQty: string;
  orderedQty: string;
  cancelledQty: string;
  cancellationReason: string;
  remarks: string;
  serviceType?: string;
  technician?: string;
  discountPercent?: string;
  recallCampaignReference?: string;
  repeatVisitReference?: string;
  labourStatus?: '' | 'Awaiting' | 'Started' | 'Paused' | 'Completed';
  pauseReason?: string;
  pauseRemarks?: string;
  startedAt?: string;
  endedAt?: string;
  isAutofilled?: boolean;
  isOutsideLabour?: boolean;
  recallPartAction?: RecallPartAction;
}
```

**Two warnings.**

**(a) This interface is shared between parts and labour.** These fields are labour-only and unused by the part grid: `labourStatus`, `pauseReason`, `pauseRemarks`, `startedAt`, `endedAt`, `isOutsideLabour`, `isAutofilled`. If you only need parts, you may split the type — but the shared component branches on `variant`, so keep the shape compatible or fork the component too.

**(b) Every numeric field is a `string`**, not a number: `requestedQty`, `orderedQty`, `cancelledQty`, `discountPercent`. They hold raw user input (including partial input like `"1."`) and are parsed on demand via `parseDecimal`. Do not "improve" these to `number` — the input masking in §13 depends on string state.

### Eleven columns that have no backing field

These are displayed by the grid but **do not exist on `LineItem`**. They are recomputed from the product catalogue on every render:

| Column | Derived from |
|---|---|
| `hsnCode` | `getProductOption(line.productCode)?.hsnCode` |
| `rate` | `getLineRate(line)` |
| `discountAmount` | `getLineDiscountAmount(line)` |
| `taxableAmount` | `getLineTaxableAmount(line)` |
| `cgstPercent` / `cgstAmount` | `getLineCgstPercent` / `getLineCgstAmount` |
| `sgstPercent` / `sgstAmount` | `getLineSgstPercent` / `getLineSgstAmount` |
| `totalAmount` | `getLineTotalAmount(line)` |
| `pendingQty` | `Math.max(getPendingQty(line), 0)` |
| `status` | `getLineStatus(line)` |

**Implication:** the rate/GST lookup is `getRateCatalogEntry`, which is `getProductOption(code) ?? getLabourOption(code)` — so an unrecognised part code **falls through to the labour catalogue** before giving up. A code that happens to match a labour entry silently prices the part line at the *labour* rate and GST. Only a code in neither catalogue yields rate 0, GST 0 and a ₹0.00 line, and there is no error in either case. `hsnCode` is separate — it reads `getProductOption` only, so a labour-matched code shows a blank HSN alongside a non-zero rate, which is the visible tell.

### Product catalogue

```ts
interface ProductOption {
  code: string;
  name: string;
  description: string;
  uoms: string[];
  hsnCode: string;
  rate: string;      // string, parsed with parseDecimal
  gstRate: number;   // whole percent, e.g. 18 — split 50/50 into CGST/SGST
  suggestedLabourCodes?: string[];
}
```

### Validation error shape

```ts
interface LineValidationErrors {
  [fieldId: string]: string | undefined;
  productCode?: string;
  uom?: string;
  requestedQty?: string;
  cancelledQty?: string;
  cancellationReason?: string;
  remarks?: string;
  pauseReason?: string;
}
```

The grid consumes these as `errors: Record<rowId, Partial<Record<columnId, string>>>` — the keys must match **column ids**.

### Editable field allow-list

```ts
type EditableLineFieldName = keyof Pick<LineItem,
  'productCode' | 'uom' | 'priority' | 'requirementDate' | 'requestedQty' |
  'cancellationReason' | 'remarks' | 'serviceType' | 'technician' |
  'discountPercent' | 'labourStatus' | 'pauseReason' | 'pauseRemarks' |
  'startedAt' | 'endedAt'>;
```

---

## 7. Column specification

**Render order comes from the layout registry, not from the column array.** The consumer defines columns in one order; a separate `JOB_CARD_PRODUCT_COLUMNS` list defines the order the user sees, plus which columns are locked. The engine reconciles them (§18, persistence).

Canonical order and locking:

```ts
const JOB_CARD_PRODUCT_COLUMNS = [
  column('productCode', 'Product Code', { locked: true }),
  column('flags', 'Flags', { locked: true }),
  column('productName', 'Product Name'),
  column('description', 'Description'),
  column('uom', 'UOM', { locked: true }),
  column('hsnCode', 'HSN'),
  column('serviceType', 'Service Type'),
  column('technician', 'Technician'),
  column('requestedQty', 'Requested Qty.', { locked: true }),
  column('rate', 'Rate'),
  column('discountPercent', 'Discount %'),
  column('discountAmount', 'Discount Amount'),
  column('taxableAmount', 'Taxable Amount'),
  column('cgstPercent', 'CGST %'),
  column('cgstAmount', 'CGST Amount'),
  column('sgstPercent', 'SGST %'),
  column('sgstAmount', 'SGST Amount'),
  column('totalAmount', 'Total Amount'),
  column('priority', 'Priority'),
  column('requirementDate', 'Requirement Date'),
  column('orderedQty', 'Issued Qty.', { locked: true }),
  column('cancelledQty', 'Cancelled Qty.', { locked: true }),
  column('pendingQty', 'Pending Qty.', { locked: true }),
  column('status', 'Status'),
  column('cancellationReason', 'Cancellation Reason'),
  column('remarks', 'Remarks'),
  column('action', 'Action', { locked: true }),
];

function column(key: string, label: string, options: { locked?: boolean; visible?: boolean } = {}): FormLayoutGridColumn {
  return { key, label, visible: options.visible ?? true, locked: options.locked };
}
```

`visible` defaults to `true`; `locked` is left `undefined` when omitted and is always falsy-checked, never compared to `false`.

### Full column table

`W/mW` = `width` / `minWidth` in px. These are not cosmetic — pinned-column `left`/`right` offsets are computed in JS by accumulating these widths and applied as inline styles.

| # | id | Label | kind | Editable | W / mW | Align | Pin | Locked | Notes |
|---:|---|---|---|---|---|---|---|---|---|
| 1 | `productCode` | Product Code | `lookup` | ✅ required | 228 / 196 | left | **left** | ✅ | `hideable: false`, mobilePriority 1. Options `CODE - Name` |
| 2 | `flags` | *(blank header)* | `computed` | — | 40 / 40 | center | **left** | ✅ | `hideable: false`. See §14 |
| 3 | `productName` | Product Name | `computed` | — | 210 / 180 | left | — | — | mobilePriority 2 |
| 4 | `description` | Description | `computed` | — | 260 / 220 | left | — | — | |
| 5 | `uom` | UOM | `select` | ✅ required | 128 / 112 | left | — | ✅ | `hideable: false`, mobilePriority 3. Options from the selected product's `uoms` |
| 6 | `hsnCode` | HSN | `computed` | — | 110 / 96 | left | — | — | from catalogue |
| 7 | `serviceType` | Service Type | `select` | ✅ | 176 / 156 | left | — | — | |
| 8 | `technician` | Technician | `select` | ✅ | 196 / 168 | left | — | — | labels `Name - N jobs today`, sorted by load |
| 9 | `requestedQty` | Requested Qty. | `number` | ✅ required | 148 / 124 | right | — | ✅ | `hideable: false`, mobilePriority 4, normalised on blur |
| 10 | `rate` | Rate | `computed` | — | 120 / 104 | right | — | — | |
| 11 | `discountPercent` | Discount % | `number` | ✅ | 128 / 108 | right | — | — | clamped 0–100 on change |
| 12 | `discountAmount` | Discount Amount | `computed` | — | 148 / 124 | right | — | — | |
| 13 | `taxableAmount` | Taxable Amount | `computed` | — | 148 / 124 | right | — | — | |
| 14 | `cgstPercent` | CGST % | `computed` | — | 108 / 92 | right | — | — | formatted `X.XX%` |
| 15 | `cgstAmount` | CGST Amount | `computed` | — | 132 / 112 | right | — | — | |
| 16 | `sgstPercent` | SGST % | `computed` | — | 108 / 92 | right | — | — | |
| 17 | `sgstAmount` | SGST Amount | `computed` | — | 132 / 112 | right | — | — | |
| 18 | `totalAmount` | Total Amount | `computed` | — | 148 / 124 | right | — | — | |
| 19 | `priority` | Priority | `select` | ✅ | 148 / 128 | left | — | — | mobile: `segmented` |
| 20 | `requirementDate` | Requirement Date | `date` | ✅ | 168 / 148 | left | — | — | |
| 21 | `orderedQty` | **Issued Qty.** | `computed` | — | 148 / 124 | right | — | ✅ | mobilePriority 6. Label is `Ordered Qty.` for labour |
| 22 | `cancelledQty` | Cancelled Qty. | `computed` | — | 148 / 124 | right | — | ✅ | mobilePriority 7. **read-only yet validated — see §19** |
| 23 | `pendingQty` | Pending Qty. | `computed` | — | 148 / 124 | right | — | ✅ | mobilePriority 5 |
| 24 | `status` | Status | `status` | — | 168 / 148 | left | — | — | renders a badge, mobilePriority 8 |
| 25 | `cancellationReason` | Cancellation Reason | `select` | ✅ conditional | 210 / 180 | left | — | — | `disabled` when `cancelledQty <= 0` |
| 26 | `remarks` | Remarks | `remarks` | ✅ | 240 / 200 | left | — | — | `maxLength: 500`; textarea on mobile |
| 27 | `action` | Action | `actions` | — | 72 / 72 | center | **right** | ✅ | `hideable: false`; Duplicate + Delete |
| — | `__editable-grid-selection__` | *(injected)* | `actions` | — | 46 / 46 | center | **left** | ✅ | added automatically when `selection` is supplied |

**Four details in this table are easy to get wrong, because the column definitions do not say what you'd expect:**

- `className: 'editable-transaction-grid__control--number'` is set on the **money** columns only — `rate`, `discountAmount`, `taxableAmount`, `cgstAmount`, `sgstAmount`, `totalAmount`, and the quantity columns. It is **not** set on `discountPercent`, `cgstPercent` or `sgstPercent`. Since that class is what supplies `font-variant-numeric: tabular-nums`, those three percent columns do **not** get tabular figures — right-alignment comes from their `align`, but the digits are proportional.
- The `flags` column sets **no `align`**. Its kind is `computed`, whose default alignment is unset, so it inherits the cell default rather than centring. The "center" in the table above describes how its 40px single-icon content *appears*, not a property you should set — adding `align: 'center'` emits a class the original does not have.
- The `action` column's label is `'Action'`, but the header **never renders it**: for `kind: 'actions'` the engine renders `<span className="sr-only">Line actions</span>` instead. The header cell is visually blank. The label exists only for the column configurator.
- `orderedQty` and `cancelledQty` carry `mobilePriority` **6** and **7**. They are omitted from the table's Notes column above; set them or the mobile card ordering differs.

### Cell kinds

Nine kinds. Note there is **no `currency` kind** — money is `computed` plus a `format` function.

| kind | Rendered as | Editable |
|---|---|---|
| `text` | `<Input type="text">` | ✅ |
| `number` | `<Input type="text" inputMode="decimal">`, right-aligned | ✅ |
| `date` | `<Input type="date">` → custom DatePicker | ✅ |
| `select` | native `<select>` | ✅ |
| `lookup` | `<Select mobileLookup>` — searchable bottom sheet **only ≤640px** | ✅ |
| `remarks` | `<Textarea>` on mobile, `<Input>` on desktop | ✅ |
| `status` | `<Input readOnly disabled>`, or `renderDisplay` | ❌ hard-coded |
| `computed` | same as `status` | ❌ hard-coded |
| `actions` | duplicate + delete buttons | — |

Default widths by kind, used when a column omits `width`: `actions 78, text 168, number 132, date 160, select 148, lookup 196, status 150, computed 140, remarks 220`, otherwise `156`. Resolution is `column.width ?? Math.max(column.minWidth ?? 0, kindFallback)`.

Default alignment: `number → right`, `actions → center`, otherwise unset.

`readOnly` implies `disabled`. `computed` and `status` cells are **always** rendered read-only — a `readOnly: false` predicate cannot unlock them.

---

## 8. View presets

Four column views, rendered as a segmented tablist. **Tabs only appear when at least two usable presets exist.**

| Preset | Columns |
|---|---|
| **`entry`** *(default)* | `flags, productCode, productName, uom, hsnCode, serviceType, technician, requestedQty, rate, action` |
| `progress` | `flags, productCode, productName, requestedQty, orderedQty, pendingQty, cancelledQty, action` |
| `discountAndTaxes` | `flags, productCode, productName, requestedQty, rate, discountAmount, discountPercent, taxableAmount, cgstPercent, cgstAmount, sgstPercent, sgstAmount, totalAmount, action` |
| `all` | every column |

> **Critical for reproduction:** the default view is `entry`, so **only 10 of the 27 configured columns are visible on first paint**. A rebuild that renders all 27 immediately looks finished but is wrong. Verify against the `entry` list.

A preset **filters** the layout-resolved column list; it never reorders. If a preset resolves to zero columns, the engine falls back to showing all of them. View tabs are suppressed entirely in the compact-inline mobile presentation.

---

## 9. Derived-value rules

Every formula, verbatim. These are pure functions of the row plus the catalogue.

```ts
function parseDecimal(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDecimal(value: number): string {
  return value.toFixed(2);
}

function isValidDecimalInput(value: string): boolean {
  return /^(\d+(\.\d{0,2})?|\.\d{0,2})?$/.test(value);
}

function getProductOption(code: string): ProductOption | undefined {
  return productOptions.find((product) => product.code === code);
}

function getLabourOption(code: string): LabourOption | undefined {
  return labourOptions.find((labour) => labour.code === code);
}

// Every rate and GST calculation goes through this, and it falls back to the
// LABOUR catalogue when a code is not a known product. A parts-only project
// should reduce it to getProductOption alone — see §19 defect 8.
function getRateCatalogEntry(code: string): { rate: string; gstRate: number } | undefined {
  return getProductOption(code) ?? getLabourOption(code);
}

function getPendingQty(line: LineItem): number {
  return parseDecimal(line.requestedQty) - parseDecimal(line.orderedQty) - parseDecimal(line.cancelledQty);
}

function getLineRate(line: LineItem): number {
  return parseDecimal(getRateCatalogEntry(line.productCode)?.rate ?? '');
}

function getLineGstRate(line: LineItem): number {
  return getRateCatalogEntry(line.productCode)?.gstRate ?? 0;
}

function getLineBaseAmount(line: LineItem): number {
  return parseDecimal(line.requestedQty) * getLineRate(line);
}

function getLineDiscountAmount(line: LineItem): number {
  const percent = Math.min(100, Math.max(0, parseDecimal(line.discountPercent ?? '')));
  return getLineBaseAmount(line) * (percent / 100);
}

function getLineTaxableAmount(line: LineItem): number {
  return Math.max(getLineBaseAmount(line) - getLineDiscountAmount(line), 0);
}

function getLineCgstPercent(line: LineItem): number { return getLineGstRate(line) / 2; }
function getLineSgstPercent(line: LineItem): number { return getLineGstRate(line) / 2; }

function getLineCgstAmount(line: LineItem): number {
  return (getLineTaxableAmount(line) * getLineCgstPercent(line)) / 100;
}
function getLineSgstAmount(line: LineItem): number {
  return (getLineTaxableAmount(line) * getLineSgstPercent(line)) / 100;
}

function getLineTotalAmount(line: LineItem): number {
  return getLineTaxableAmount(line) + getLineCgstAmount(line) + getLineSgstAmount(line);
}
```

### Business rules encoded above — do not "fix" these silently

1. **Base amount uses `requestedQty` only.** Issuing or cancelling quantity never reduces `taxableAmount` or `totalAmount`. A fully cancelled line still contributes its full value.
2. **GST is always split 50/50 into CGST and SGST.** There is no IGST path, no place-of-supply logic, no exempt/zero-rated handling. An 18% product yields 9% + 9%.
3. **Discount is percent-only.** There is no absolute-discount input; `discountAmount` is always derived.
4. **Rounding happens at format time** (`toFixed(2)`), not in the maths. The only real rounding is on the page-level grand total.
5. **`getPendingQty` can go negative**, and it is validation — not the formula — that rejects it. The `pendingQty` *column* clamps with `Math.max(…, 0)` for display, so a negative pending value is invisible in the cell but still blocks Save.

### Line status

Evaluated in this order, where `pending` is the **clamped** value `Math.max(getPendingQty(line), 0)`:

```
requestedQty <= 0                                            → 'Open'
ordered = 0, cancelled = 0, pending > 0                       → 'Open'
ordered = 0, cancelled > 0, pending > 0                       → 'Partially Cancelled'
ordered = requested, cancelled = 0, pending = 0               → 'Fully Ordered'
ordered = 0, cancelled = requested, pending = 0               → 'Cancelled'
otherwise                                                     → 'Partially Ordered'
```

The `ordered = 0` guard on the `'Cancelled'` branch matters: a line that was partly issued and then fully cancelled falls through to `'Partially Ordered'`, not `'Cancelled'`.

### Totals

Footer aggregates, shown in the sticky footer row and keyed to column ids:

```ts
const totalRequestedQty  = items.reduce((s, i) => s + parseDecimal(i.requestedQty), 0);
const totalOrderedQty    = items.reduce((s, i) => s + parseDecimal(i.orderedQty), 0);
const totalCancelledQty  = items.reduce((s, i) => s + parseDecimal(i.cancelledQty), 0);
const totalPendingQty    = items.reduce((s, i) => s + Math.max(getPendingQty(i), 0), 0);
const totalTaxableAmount = items.reduce((s, i) => s + getLineTaxableAmount(i), 0);
const totalAmount        = items.reduce((s, i) => s + getLineTotalAmount(i), 0);
```

Page-level grand total — the **only** place rounding is applied to a sum:

```ts
const rawTotal = lineItems.reduce((s, l) => s + getLineTotalAmount(l), 0)
               + labourLineItems.reduce((s, l) => s + getLineTotalAmount(l), 0);
const totalJobCardAmount = Math.round(rawTotal * 100) / 100;
```

---

## 10. Validation

One validator for the whole row, verbatim:

```ts
const validateLine = (line: LineItem): LineValidationErrors => {
  const errors: LineValidationErrors = {};
  const requestedQty = parseDecimal(line.requestedQty);
  const orderedQty = parseDecimal(line.orderedQty);
  const cancelledQty = parseDecimal(line.cancelledQty);
  const pendingQty = getPendingQty(line);

  if (!line.productCode) {
    errors.productCode = 'Product code is required.';
  }

  if (!line.uom) {
    errors.uom = 'UOM is required.';
  }

  if (!line.requestedQty) {
    errors.requestedQty = 'Requested quantity is required.';
  } else if (!isValidDecimalInput(line.requestedQty)) {
    errors.requestedQty = 'Use up to 2 decimal places.';
  } else if (requestedQty <= 0) {
    errors.requestedQty = 'Requested quantity must be greater than 0.';
  }

  if (!line.cancelledQty) {
    errors.cancelledQty = 'Cancelled quantity is required.';
  } else if (!isValidDecimalInput(line.cancelledQty)) {
    errors.cancelledQty = 'Use up to 2 decimal places.';
  } else if (cancelledQty < 0) {
    errors.cancelledQty = 'Cancelled quantity cannot be negative.';
  } else if (cancelledQty > requestedQty - orderedQty) {
    errors.cancelledQty = 'Cancelled quantity cannot exceed the remaining quantity.';
  }

  if (pendingQty < 0) {
    errors.cancelledQty = 'Pending quantity cannot be negative.';
  }

  if (cancelledQty > 0 && !line.cancellationReason) {
    errors.cancellationReason = 'Cancellation reason is required.';
  }

  if (line.remarks.length > 500) {
    errors.remarks = 'Remarks cannot exceed 500 characters.';
  }

  if (line.labourStatus === 'Paused' && !line.pauseReason) {
    errors.pauseReason = 'Pause reason is required while a labour line is paused.';
  }

  return errors;
};
```

**Required for a part line:** `productCode`, `uom`, `requestedQty > 0`, a valid `cancelledQty`, and `cancellationReason` whenever `cancelledQty > 0`. Nothing validates `priority`, `requirementDate`, `serviceType`, `technician` or `discountPercent`.

### When it runs

| Trigger | Effect |
|---|---|
| any field change | **clears** that row's errors |
| row blur | recomputes that row |
| `requestedQty` blur | normalises to 2 dp, then recomputes that row |
| add row | validates the whole grid first; blocks the add on failure |
| Tab out of last cell | validates the row; blocks and writes errors on failure |
| save | validates the whole grid |
| duplicate / bulk edit | writes errors for affected rows |

Because change clears and only blur recomputes, editing a field that has **no** `onBlur` wired leaves validation stale — see §19.

### How errors are displayed

Mode is `validationDisplay="row-summary"`. Instead of a message under each cell, an **extra table row** is inserted beneath the offending row:

- messages gathered in **column order**, one per column, error preferred over warning
- at most **2** messages, then `+N more`
- each formatted `` `${columnLabel} - ${message}` ``
- cell tone `--error` (red `#fff1f1` on `#991b1b`) if any message is an error, else `--warning` (amber)
- an `sr-only` span repeats **all** messages for screen readers
- hidden per-cell description anchors are still emitted so each control's `aria-describedby` resolves

The alternative mode, `cell-inline`, renders a small `<p>` under the control instead. Mobile always renders inline messages regardless of mode.

> **Trap:** messages are collected only over **currently visible** columns. In the default `entry` view, `cancelledQty` / `cancellationReason` / `remarks` are not visible, so those errors produce **no visible text** while still blocking Save. See §19.

---

## 11. Interaction and keyboard contract

**The grid is Tab-only.** There is no arrow-key navigation, no Enter-to-commit, no Escape-to-revert, no `role="grid"`, and no roving tabindex. Do not add them if you want parity — and do not assume they exist.

| Key | Behaviour |
|---|---|
| **Tab** | Move to the next *editable* cell, skipping `computed` / `status` / readonly / disabled cells. At the end of a row, continue into the first editable cell of the next row. |
| **Tab** on the last editable cell of the **last** row | Add a new row — but only if **both** `onAddRow` and `isRowComplete` are supplied. If the row is incomplete, `preventDefault()` and call `onIncompleteRow` instead. |
| **Shift+Tab** | Deliberately untouched — native reverse order. |
| Anything else | Native input behaviour. |

Implementation details that matter:

- `column.onKeyDown` runs **first** and can cancel the grid's Tab logic via `preventDefault()`.
- The keydown handler is registered **twice** per control — a React `onKeyDownCapture` *and* a native capture-phase listener — because MUI's DatePicker and Select internals can swallow React synthetic events. The handler is idempotent (it bails on `event.defaultPrevented`).
- Focus moves inside `window.setTimeout(…, 0)`, then calls `element.scrollIntoView({ block: 'nearest', inline: 'nearest' })` — this is what keeps a horizontally-scrolled grid tracking the focused cell. Tests using fake timers must flush them.
- Cell elements are tracked in a `Map` keyed `` `${rowId}:${columnId}` ``. Consumers can also grab their own refs via `column.inputRef`.
- Focused non-pinned cells are promoted to `position: relative; z-index: 6` so open dropdowns escape the sticky stacking context. Pinned cells stay `sticky`.

---

## 12. Row lifecycle

### Blank row

```ts
function createEmptyLine(index: number, idPrefix = 'line'): LineItem {
  return {
    id: `${idPrefix}-${Date.now()}-${index}`,
    productCode: '',
    productName: '',
    description: '',
    uom: '',
    priority: '',
    requirementDate: '',
    requestedQty: '',
    orderedQty: '0.00',
    cancelledQty: '0.00',
    cancellationReason: '',
    remarks: '',
  };
}
```

It is called as `createEmptyLine(currentLines.length + 1)` — **one-based**, so the first row of an empty grid gets index `1`. The `index` only disambiguates ids created in the same millisecond, so the off-by-one is harmless here, but do not assume it is a zero-based row index.

`cancelledQty` is seeded `'0.00'` specifically so `validateLine`'s "Cancelled quantity is required" branch passes — the field is read-only in the UI and the user could not otherwise satisfy it.

### Add

1. Validate the **entire grid**. On failure, set a form message and abort — no row is added.
2. Build a blank row, remember its id in `focusLineIdRef`.
3. Append it.
4. An effect on the rows array focuses that row's `productCode` cell, then clears the ref.

For a mobile add, the new row id is also stored in `pendingMobileLineIdRef` and the editor drawer opens on it automatically.

### Delete

`window.confirm("Delete part line N?")`, then remove the row, its error entry, and its selection id. **There is no focus restoration after delete.**

Rows flagged `recallPartAction === 'mandatory-replacement'` cannot be deleted (button disabled, tooltip *"This part is mandatory for the recall and cannot be removed"*) and cannot be selected, so they also survive bulk delete.

### Duplicate

Copies the row with a fresh id, inserted immediately after the source, and **strips**: `recallCampaignReference`, `repeatVisitReference`, all labour status/timing fields, and `isAutofilled`. Clears selection and shows *"Line duplicated. Review quantity and requirement date before submitting."*

### Mobile add-then-cancel

If the row being closed is the one in `pendingMobileLineIdRef` **and** it is still a blank draft, it is removed along with its errors and selection. This prevents an empty row being left behind when a user opens the mobile editor from Add and then dismisses it.

### Bulk actions

Parts get **Bulk edit**, **Duplicate**, **Delete** (labour gets bulk edit only). Bulk edit can set only `priority`, `requirementDate`, `remarks`. Selection is pruned automatically when rows disappear.

### State-update rule

> Row updates that touch several fields **must** use a functional state update — `setRows(prev => …)` — not a spread of a captured row object. Several toggles or edits dispatched inside one React batch will otherwise overwrite each other, and the bug only shows under fast input or keyboard repeat.

---

## 13. Product picker

Options are built as `` `${code} - ${name}` `` from a module-level catalogue array. Lookup is a linear `find` on `code`.

Selecting a code sets:

```ts
const product = getProductOption(value);
return {
  ...line,
  productCode: value,
  productName: product?.name ?? '',
  description: product?.description ?? '',
  uom: product?.uoms[0] ?? '',
  requestedQty: '',
  cancelledQty: '0.00',
  cancellationReason: '',
  discountPercent: '',
};
```

Note what it does **not** do: `hsnCode`, `rate` and `gstRate` are never copied onto the row. They are read live from the catalogue by the column getters and the maths in §9. Changing a product code therefore reprices the line immediately.

Note also that it **resets** quantity, cancellation and discount — changing the product on an existing line clears the user's numbers.

### Input masking

| Field | Rule |
|---|---|
| `requestedQty` | rejects input failing `/^(\d+(\.\d{0,2})?|\.\d{0,2})?$/` — max 2 dp, digits only, **no negatives** (there is no `-` in the pattern). Normalised to 2 dp on blur. |
| `discountPercent` | same pattern, then **`String(Math.min(100, Math.max(0, parseDecimal(value))))` on every keystroke**. Because that runs per-character, `"1."` is immediately rewritten to `"1"` — so **fractional discounts cannot be typed at all**: `12.5` is unreachable. Unlike `requestedQty`, this field is integer-only in practice despite the 2-dp pattern. See §19 defect 20. |
| `remarks` | truncated to 500 characters on change |

### Desktop is not an autocomplete

Although the column is `kind: 'lookup'` with `searchable: true`, the searchable bottom-sheet is gated behind `(max-width: 640px)`. **On desktop it is a plain native `<select>` listing the entire catalogue.** If your catalogue is large, this is the first thing you will want to change — but it is not what the original does.

---

## 14. Flags column

A 40px pinned-left column with a blank header, no value, and content entirely from `renderDisplay`. Renders nothing unless the row carries a flag:

| Condition | Icon | Tooltip |
|---|---|---|
| `recallCampaignReference` set | `AlertTriangle` | `Recall {reference}` |
| `repeatVisitReference` set | `RotateCcw` | `Repeat visit {reference}` |

**There is no autofill icon on the part grid.** The `Sparkles` "Added via Autofill" icon exists only in the labour variant, because part lines are never autofilled.

`recallPartAction` is not rendered here — it only controls selectability and deletability (§12).

Both icons resolve to the same colour (`#b42318`) despite having distinct modifier classes — see §19.

---

## 15. Section shell

The grid lives inside a collapsible section rendered by `MasterFormAccordionSection` (component in **A10**, CSS under "Section shell" in **A15**). The section carries no description.

**Two different titles are in play, and the distinction matters.** The *section* is titled **"Part Details"** — that string comes from the layout registry (`sections['job-card-product-lines'].label`, see A12), not from the grid. The *grid inside it* is given `title="Part lines"` together with `hideHeaderIdentity`, which suppresses that title from rendering. So "Part lines" exists in the props but never appears on screen; what the user reads is "Part Details" from the section header.

### Status chip

| State | Predicate | Label |
|---|---|---|
| `error` | any row has any truthy error | Needs attention |
| `complete` | rows exist **and** every row passes `validateLine` | Complete |
| `partial` | any row has any of `productCode`, `uom`, `requestedQty`, `priority`, `requirementDate`, `remarks` | In progress |
| `default` | otherwise | *(none)* |

### Collapsed summary chips

`"{n} line(s)"`, then conditionally `Requested: X`, `Pending: X`, `Cancelled: X`, and `"{n} line(s) need attention"`. Counts are formatted with an `en-IN` number formatter.

### Sticky footer strip

A status chip plus the grand total:

| State | Priority | Label / tone |
|---|---|---|
| any row error | 1 | **Needs attention** — warning |
| no rows | 2 | **No lines** — muted |
| any `cancelledQty > 0` | 3 | **Partial cancellation** — caution |
| otherwise | 4 | **Part lines ready** — success |

Followed by `Total Amount` = the rounded page grand total, currency-formatted.

---

## 16. Responsive and mobile

**This is roughly a third of the component. It is not a responsive-table trick — the table is not rendered at all below the breakpoint.** Two entirely separate DOM trees.

### Breakpoint

```ts
const isPhoneViewport = useMediaQuery('(max-width: 640px)');
const isTabletPortraitViewport = useMediaQuery('(max-width: 1024px) and (orientation: portrait)');
// breakpoint 'phone' (engine default) → isPhoneViewport
// breakpoint 'tablet-portrait' (what the part grid uses) → isPhoneViewport || isTabletPortraitViewport
```

The part grid opts into `tablet-portrait`, so it leaves the table at **≤1024px in portrait**.

### Two presentations

**`cards`** — the engine default. One card per row with title, subtitle, metrics, error, status, checkbox and row actions. Tapping the card body opens the full editor drawer.

**`compact-inline`** — what the part grid uses. Dense one-line rows: a status dot (error / warning / valid), a primary line showing the first issue message if there is one (otherwise the row title), and secondary chips. Tapping **expands in place** to show only the configured inline fields, a read-only progress strip, and All details / Duplicate / Delete buttons.

Part grid config: inline fields `productCode, uom, requestedQty, rate, totalAmount`; row title `CODE - Name`; subtitle `UOM x`; metrics Requested and Pending.

> **Only three of those five inline fields actually render.** The engine filters `inlineFieldIds` through `isEditableGridInputColumn`, which excludes `computed` — and `rate` and `totalAmount` are both `computed`. So the expanded compact row shows `productCode`, `uom` and `requestedQty` only. The config is not wrong to copy verbatim (it matches the original), but do not expect five fields, and do not "fix" it by making them editable.

### The editor drawer

A bottom-sheet `Drawer`, full width, `border-radius: 20px 20px 0 0`, and two size properties set **together**, not as alternatives:

```ts
height:    shouldUseCompactInlineMobile ? '84dvh' : undefined,
maxHeight: '92dvh',
```

So compact-inline (what the part grid uses) gets a **fixed** `height: 84dvh` *plus* the `92dvh` cap. Implementing `84dvh` as a `max-height` gives a sheet that shrinks to its content instead of a stable panel. Neither value appears in the stylesheet — both are inline styles.

Body layout, in priority order:
1. **accordions** (what parts use) — one open at a time, per-group error/warning tone, and a `"N fields - M editable"` meta line. Groups: **Identity / Assignment / Requirement / Pricing & Tax / Progress**.
2. plain grouped sections, if groups exist but accordions are off
3. a flat field list, if no groups

Which accordion opens by default: the first group containing an error wins; otherwise a configured new-row / existing-row group; otherwise a fallback group; otherwise the first.

### Other mobile-only behaviours

- **Long-press for 450ms enters selection mode** (pointer events; cancelled on up/leave/cancel). There is **no keyboard equivalent** — an accessibility gap.
- A **sticky add button** replaces the header add button, offset by a CSS variable supplied by the page wrapper. Hidden during bulk selection, in read-only, and while the editor is open.
- `priority` becomes a **segmented radiogroup** instead of a select, with a Clear affordance.
- `lookup` columns get the **searchable bottom sheet**.
- View tabs are suppressed.
- Issue chips are clickable and **scroll to and focus** the offending cell.

---

## 17. Accessibility contract

### What is provided

A plain semantic `<table>`/`<thead>`/`<tbody>`/`<tfoot>` — deliberately **not** an ARIA grid. Screen readers treat it as a data table containing form fields.

| Element | Attributes |
|---|---|
| `<table>` | `aria-label`, plus an `sr-only` `<caption>` with the same text |
| `<th>` | `scope="col"`; the actions header has an `sr-only` "Line actions" |
| cell controls | `aria-describedby` → `` `${gridId}-${rowId}-${columnId}-error|warning` ``; `aria-invalid` (from the form primitives) |
| count pill | `aria-label="{n} lines"` |
| select-all | `aria-label`, `indeterminate` set imperatively |
| row checkbox | `aria-label="Select line {n}"` |
| duplicate / delete | `aria-label="Duplicate line {n}"` / `"Delete line {n}"` + tooltip |
| view tabs | `role="tablist"` + `role="tab"` + `aria-selected` |
| bulk toolbars | `role="toolbar"` + `aria-label="{n} selected rows"` |
| segmented select | `role="radiogroup"` / `role="radio"` + `aria-checked` |
| compact row toggle | `aria-expanded` |
| editor accordion | `aria-expanded` + `aria-controls`, panel `hidden` when closed |
| all icons | `aria-hidden="true"` |
| row-summary validation | duplicate `sr-only` full message list + per-cell description anchors |

### Honest gaps

Reproduce these knowingly, or fix them deliberately:

- **No `aria-required`** on required cells. The `*` marker exists only in mobile field labels and is `aria-hidden`.
- **No `aria-live` region** for row add/delete or validation changes — a screen-reader user gets no announcement when a row appears or an error is raised.
- **No `role="alert"` / `role="status"`** on inline error text.
- **No keyboard path** to the mobile long-press selection gesture.
- Delete/duplicate labels use the **positional index**, not a business identifier, so they change meaning when rows reorder.
- **Three mobile controls render no focus ring at all**, because the `outline` shorthand in their `:focus-visible` rules references the undefined `--color-ring` (§18; §19 defect 12). Keyboard focus is genuinely invisible on those controls.

---

## 18. Styling contract

### Design tokens

Light-theme values. Dark theme swaps the same names under a `:root[data-appearance='dark']` selector.

This is the **exact** set of tokens the grid's CSS references — derived mechanically from the rules in [A12](#a12-stylesheet), not hand-assembled. Defining more is harmless; defining fewer breaks rules. The same list appears as a ready-to-paste `:root` block at the top of A12.

| Token | Light value | Dark value |
|---|---|---|
| `--color-text` | `#1f2937` | `#e7edf6` |
| `--color-text-muted` | `#6b7280` | `#9aa7ba` |
| `--color-border` | `#d9dee5` | `#263244` |
| `--color-border-strong` | `#c7ced8` | `#344156` |
| `--color-surface` | `var(--color-white)` → `#ffffff` | `#101720` |
| `--color-surface-elevated` | `#ffffff` | `#151e2a` |
| `--color-surface-subtle` | `#f8fafc` | `#0b1118` |
| `--color-surface-hover` | `#f5f7fa` | `#182231` |
| `--color-white` | `#ffffff` | — |
| `--color-danger` | `#d14343` | `#ff7d7d` |
| `--color-focus-ring` | `rgb(235 106 44 / 22%)` | `color-mix(in srgb, var(--brand-400) 32%, transparent)` |
| `--color-primary` | `var(--brand-500)` → `#eb6a2c` | inherits light |
| `--color-primary-hover` | `var(--brand-600)` → `#c44b1b` | inherits light |
| `--color-primary-active` | `var(--brand-700)` → `#9e320e` | inherits light |
| `--color-primary-contrast` | `var(--color-white)` → `#ffffff` | inherits light |
| `--color-brand-surface` | `var(--brand-50)` → `#fff7f0` | `color-mix(in srgb, var(--brand-500) 14%, #101720)` |
| `--color-brand-surface-strong` | `var(--brand-100)` → `#ffe7d4` | `color-mix(… 24%, #101720)` |
| `--color-brand-border` | `var(--brand-200)` → `#ffceab` | `color-mix(in srgb, var(--brand-400) 44%, #263244)` |
| `--color-brand-border-strong` | `var(--brand-300)` → `#ffb282` | `color-mix(… 58%, #344156)` |
| `--color-brand-text` | `var(--brand-700)` → `#9e320e` | `color-mix(in srgb, var(--brand-100) 70%, #ffffff)` |
| `--color-brand-text-strong` | `var(--brand-800)` → `#781e05` | `color-mix(… 72%, #ffffff)` |
| `--brand-50 … --brand-900` | `#fff7f0 · #ffe7d4 · #ffceab · #ffb282 · #f78f57 · #eb6a2c · #c44b1b · #9e320e · #781e05 · #521102` | — |
| `--brand-10` / `--brand-30` | aliases of `--brand-50` / `--brand-200` | — |
| `--font-size-10 / 12 / 14 / 16` | `10px / 12px / 14px / 16px` | — |
| `--font-weight-medium / semibold` | `500 / 600` | — |
| `--line-height-16 / 20 / 24` | `16px / 20px / 24px` | — |
| `--radius-sm / md` | `8px / 12px` | — |
| `--space-2` | `8px` | — |

Note what is **absent**: the grid's own rules reference no `--shadow-soft`, no `--radius-lg`, no `--space-1/3/4…`, and no `--font-weight-regular`. `--font-family-base` (`"Noto Sans", sans-serif`) is also not referenced by any grid rule — it is applied once on `html, body, #root`, which is where the grid inherits its typeface from.

### ⚠ Seven tokens are referenced but never defined

The grid CSS references these seven tokens **with no fallback**, and none of them is defined anywhere in the original stylesheet:

`--font-size-11` · `--font-size-13` · `--line-height-14` · `--line-height-18` · `--line-height-22` · `--color-border-muted` · `--color-ring`

A `var()` referencing an undefined custom property with no fallback is **invalid at computed-value time (IACVT)**. The declaration is not merely ignored — it computes to `unset`, and what that means depends on the property:

- **inherited** properties (`font-size`, `line-height`) → take the **inherited** value
- **non-inherited** properties (`border`, `outline`) → take the **initial** value

That difference is why these are not all cosmetic:

| Token | Refs | Lands on | What actually renders |
|---|---:|---|---|
| `--font-size-11` | 3 | `font-size` — count pill, summary chip, configurator grid title | inherits → **14px** (body base), not 11px |
| `--font-size-13` | 5 | `font-size` — empty cell, mobile accordion title, configurator title + visibility, bulk-edit toggle | inherits → **14px**, not 13px |
| `--line-height-14` | 2 | `line-height` — mobile metric label, compact progress label | inherits |
| `--line-height-18` | 3 | `line-height` — header `<th>` (`__cell`), mobile accordion title, bulk-edit toggle | inherits → **24px** (body base), not 18px |
| `--line-height-22` | 2 | `line-height` — mobile editor header `h3`, bulk-edit header `h3` | inherits |
| `--color-border-muted` | 7 | `border` / `border-top` / `border-bottom` **shorthands** (5 rules), `border-color` **longhand** (2 rules) | shorthand → `border-style: none`, so **no border is drawn at all** on the mobile metric, compact selection bar, compact issue divider, compact expanded divider and compact progress item. The two longhand uses fall back to `currentColor`. |
| `--color-ring` | 3 | `outline` shorthand on three `:focus-visible` rules | `outline-style: none` → **no visible focus indicator** on the compact issue button, the mobile editor accordion header, or the mobile field clear button. This is an accessibility defect, not a cosmetic one — see §17. |

> **Do not define these.** The instinct is to add `--font-size-11: 11px` and `--color-border-muted: #e5e7eb`, and it makes the rebuild diverge: chips shrink, mobile borders appear where the original has none, and focus rings appear where the original has none. Either leave all seven undefined so the same IACVT fallbacks occur, or hard-code the effective values listed above. If you want the *correct* behaviour rather than parity — particularly the missing focus ring — fix it deliberately and note it, per §19.

One further token is referenced but **legitimately** undefined in CSS: `--editable-transaction-grid-mobile-sticky-offset`, used three times in `bottom:` **with a fallback**, and supplied at runtime by the page wrapper. That one is by design and needs no action.

### Hard-coded colours — copy literally

These are not tokens in the original and must be reproduced as literals:

| Purpose | Value |
|---|---|
| header background / text | `#f7f7f8` / `#374151` |
| header borders | `#d0d5dd` (bottom), `#e6e8eb` (right) |
| body cell borders | `#edf1f5` |
| table wrap border | `#e5eaf0` |
| row hover | `#fbfcfe` |
| error row | `#fffafa` |
| control hover border / bg | `#d9e2ec` / `#ffffff` |
| error control border | `#dc2626` |
| warning control border | `#b45309` |
| pinned column edge | `#e8eef5` |
| footer background | `#f8fafc` |
| body cell + control font-size | **`13px` literal**, not a token |
| selected row / hover | `#eff6ff` / `#dbeafe` |
| validation row error / warning | `#fff1f1` on `#991b1b` / `#fffbeb` on `#92400e` |
| count pill | `#eff6ff` on `#2563eb`, border `#93c5fd` |
| bulk toolbar | `#eff6ff` on `#bfdbfe`, count `#1d4ed8` |

### The signature control treatment

```css
.editable-transaction-grid__control {
  border-color: transparent;
  background: transparent;
  min-height: 28px;
  padding: 3px 8px;
  font-size: 13px;
  box-shadow: none;
}

/* border appears on ROW hover, or direct hover */
.editable-transaction-grid__table tbody tr:hover .editable-transaction-grid__control:not(…--readonly):not(…--mobile):not(:disabled),
.editable-transaction-grid__control:not(…--readonly):not(…--mobile):not(:disabled):hover {
  border-color: #d9e2ec;
  background-color: #ffffff;
}

.editable-transaction-grid__control:focus {
  border-color: var(--color-primary);
  background-color: #ffffff;
  box-shadow: none;
}
```

Note this **overrides** the base `field-control` height from 40px down to 28px, and strips its border and background. Copy both layers.

### Layout mechanics

| Concern | Rule |
|---|---|
| scroll box | `max-height: min(58vh, 560px); overflow: auto` |
| table sizing | `width: max-content; min-width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0` |
| header stickiness | `position: sticky; top: 0` |
| footer stickiness | `position: sticky; bottom: 0` |
| pinned columns | `position: sticky` + **inline** `left`/`right` px computed in JS by accumulating column widths |
| z-index ladder | mobile editor/overlay layers **9** and **8** · pinned header **7** · focused cell **6** · footer **5** · sticky header **4** · pinned body/footer **3** |
| select chevron | 14px inline SVG data-URI, `right 10px center`, `padding-right: 32px` |

### Class inventory

The engine emits roughly 140 classes under the `editable-transaction-grid` block. Fifteen of them are **generated**, not literal — alignment modifiers built as `` `editable-transaction-grid__${element}--align-${alignment}` `` for `element ∈ {cell, body-cell, footer-cell, control, display-cell}` × `alignment ∈ {left, center, right}`.

Families: root/header, view tabs, header actions, table/cells, pinned/sticky modifiers, controls, row actions, validation, selection, bulk toolbar, mobile cards, compact-inline mobile, and the mobile editor drawer. All present in the appendix CSS.

Non-block classes it also emits: `sr-only`, `btn btn--outline btn--icon-left`, `btn btn--primary btn--icon-left`, `field-control`, `field-select`, `field-textarea`, their `--error` variants, and `mobile-lookup-sheet__*`.

Classes emitted by the surrounding pieces rather than the engine, all styled in A15: `form-layout-section*` and `master-form-section*` (the section shell, A10), `grid-column-configurator__*` (A9), `job-card-line-flags*` (the Flags cell, §14), `job-card-labour-status-control*` (labour variant only), `create-pr-bulk-edit*` (the bulk-edit modal), and `form-layout-empty`.

Non-class DOM hooks: `data-grid-id` on the root, `data-tour` on cell controls.

### Fonts and icons

```css
@import url("https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600&display=swap");
```

`--font-family-base: "Noto Sans", sans-serif`, applied on `html, body, #root`. Numeric columns rely on `font-variant-numeric: tabular-nums`.

Icons are all `lucide-react` at `size={14}` unless noted: `ChevronDown` (16, header), `ChevronRight`, `CircleHelp`, `Copy`, `Plus`, `Trash2`, `X` from the engine; `AlertTriangle`, `RotateCcw` in the Flags cell; `GripVertical` (14) and `LockKeyhole` (12) in the column configurator.

### Adjacent CSS the grid depends on

`field-control` / `field-select` / `field-textarea` (base inputs it overrides), `.btn` / `.btn--outline`, `.brand-badge` (used by the `status` column), `.sr-only`, the bulk-edit modal opened from the bulk bar, and the mobile sticky-add-button offset, which involves **two** variable names — the consumer passes `stickyActionOffset: 'var(--create-pr-mobile-grid-action-offset, 0px)'`, and the engine's CSS reads `var(--editable-transaction-grid-mobile-sticky-offset, …)`. The **page wrapper** sets the former. A cross-component coupling that is easy to miss.

### Column layout persistence

Three `localStorage` keys, each suffixed with the form id:

```
form-layout-config:{formId}      (legacy)
form-layout-draft:{formId}
form-layout-published:{formId}
```

The draft and published keys store `{ config, updatedAt, publishedAt? }`; the **legacy key stores the bare config object**, with no wrapper — `saveFormLayoutConfig` writes it directly. Read order: published → legacy → default. Then a sanitize/merge step which:

- takes ordering from the saved array
- drops unknown column keys
- appends newly-added default columns
- **forces `visible: true` for any `locked` column**
- **discards the entire saved config if its `version` — or its `formId` — does not match the default**

The hand-off to the grid is:

```ts
config.grids?.[gridId]?.columns.filter((column) => column.visible !== false || column.locked) ?? []
```

The consumer then strips the `action` entry before passing the list down; the engine appends any real column missing from the layout list to the end, which is how `action` survives as the last column.

---

## 19. Known defects

All of these are present in the original. The spec above describes **current behaviour** so your rebuild matches. Fix them deliberately, not accidentally.

### Functional, user-visible

1. **`cancelledQty` is validated but not editable.** The column is `computed` (read-only), yet `validateLine` requires it to be present, numeric, non-negative and within the remaining quantity. The only reason this is not a dead end is that the blank-row factory seeds `'0.00'`. A user can never fix a `cancelledQty` error in this grid.
2. **Blank rows block Save.** Part validation never skips blank draft rows (unlike labour, which passes `ignoreBlankRows`). A freshly added empty row fails validation, so it blocks both Save and the next Add.
3. **Blocking errors can be invisible.** Row-summary messages are collected only over *visible* columns. In the default `entry` view, `cancelledQty` / `cancellationReason` / `remarks` are hidden, so those errors show no text — the row is merely tinted — while still failing Save.
4. **Amounts ignore issued and cancelled quantities.** `taxableAmount` and `totalAmount` derive from `requestedQty` alone, so a fully cancelled line still contributes its full value to the grand total.
5. **Stale validation on two fields.** `priority` and `requirementDate` wire `onChange` but no `onBlur`. Editing only those clears the row's errors and never recomputes them.
6. **No focus restoration after delete.** Focus is lost to the document body.
7. **No IGST path.** GST is unconditionally split 50/50 CGST/SGST — wrong for inter-state supply.
8. **The part rate lookup falls through to the labour catalogue.** `getRateCatalogEntry` is `getProductOption(code) ?? getLabourOption(code)`, so a code that is not a product but *is* a labour operation prices the part line at the labour rate and GST — silently, with a blank HSN as the only visible tell. A code in neither catalogue gives rate 0, GST 0 and a ₹0.00 line, also with no error. In a parts-only rebuild, drop the fallback.
9. **Desktop product picker is an unfiltered native `<select>`** over the entire catalogue; search only exists ≤640px.
10. **Fractional discounts cannot be entered.** `discountPercent` is clamped with `String(Math.min(100, Math.max(0, parseDecimal(value))))` on *every keystroke*, so the intermediate `"1."` is rewritten to `"1"` and a value like `12.5` is unreachable. The field is effectively integer-only despite its 2-dp validation pattern (§13).
11. **Hiding a column moves it instead of hiding it.** The consumer hands the engine `columns.filter((c) => c.visible !== false || c.locked)` — hidden columns are *removed from the layout list* rather than passed as `visible: false`. But the engine appends any real column missing from that list to the end. Net effect: hiding `hsnCode` relocates it to second-last and it stays visible. The §22 and §21 checks that say hiding persists across reload are testing persistence of the stored flag, not a visible hide.

### Visual

12. **Seven undefined tokens** (§18). Five are typographic — chips and the empty state render at 14px instead of 11/13px, the header row and two mobile labels inherit their line-height. The sixth, `--color-border-muted`, is used in five `border` **shorthands**, so five mobile elements that the CSS says are bordered render with **no border at all**. Note that "fixing" any of these makes the rebuild diverge from the original.
13. **Two emitted classes have no CSS.** `job-card-line-flags__icon--recall` and `--repeat` are both rendered, but neither has a rule, so recall and repeat icons are the same red.

### Accessibility

14. **Three focusable mobile controls have no visible focus indicator.** The `:focus-visible` rules for the compact issue button, the mobile editor accordion header and the mobile field clear button all set `outline: … var(--color-ring)`, and `--color-ring` is undefined with no fallback — so the `outline` shorthand is dropped and `outline-style` computes to `none`. Unlike the other token defects, this one is worth fixing rather than reproducing.
15. No `aria-required`, no `aria-live` for row add/delete or validation changes, no `role="alert"` on inline errors, and no keyboard equivalent for the mobile long-press selection gesture (§17).

### Engine API

16. **Tab-to-add silently no-ops** unless *both* `onAddRow` and `isRowComplete` are supplied. With only one, Tab falls through to native order and nothing happens.
17. `computed` and `status` cells are hard-coded `readOnly disabled`; `column.readOnly` / `column.disabled` predicates cannot unlock them.
18. `column.maxWidth` is declared in the type and never read anywhere.
19. `getColumnValue` uses `??`, so a `getValue` returning `null` silently falls back to `row[column.id]`.
20. The keydown handler is registered twice per control (React capture + native capture) to survive MUI event swallowing. Intentional, but surprising — and it means `preventDefault` semantics matter.
21. The engine's `createRow` prop is gated behind `createRow && onRowsChange`, and the part grid supplies **neither** — it adds rows through its own `onAddLine` handler instead. So `createRow` is dead for this grid; the row factory that actually runs is `createEmptyLine` (§12).

### Also present in the original, deliberately excluded here

An unreachable "quantity breakdown" drawer and its backing memo exist in the source: the open-state is initialised `false` and never set `true`, and the summary metric that looks like its trigger has no click handler. It is dead code and is **not** part of this spec.

---

## 20. Mock data

Enough to render a working grid immediately. Real values from the original catalogue.

```ts
const productOptions: ProductOption[] = [
  {
    code: 'P-1001',
    name: 'Industrial Bearing Assembly',
    description: 'Precision grade bearing assembly for conveyor equipment',
    uoms: ['Unit', 'Set'],
    hsnCode: '8482',
    rate: '450.00',
    gstRate: 18,
  },
  {
    code: 'P-1002',
    name: 'Stainless Steel Fasteners Kit',
    description: 'Fasteners kit covering M10 to M20 sizes',
    uoms: ['Box', 'Unit'],
    hsnCode: '7318',
    rate: '120.00',
    gstRate: 18,
  },
  {
    code: 'P-1003',
    name: 'Hydraulic Seal Pack',
    description: 'High-pressure seal pack for maintenance shutdowns',
    uoms: ['Pack', 'Unit'],
    hsnCode: '4016',
    rate: '210.00',
    gstRate: 12,
  },
];

const mockLineItems: LineItem[] = [
  {
    id: 'line-1',
    productCode: 'P-1001',
    productName: 'Industrial Bearing Assembly',
    description: 'Precision grade bearing assembly for conveyor equipment',
    uom: 'Unit',
    priority: 'High',
    requirementDate: '2026-08-12',
    requestedQty: '2.00',
    orderedQty: '0.00',
    cancelledQty: '0.00',
    cancellationReason: '',
    remarks: '',
    discountPercent: '10',
    recallCampaignReference: 'R-2026-014',   // renders the recall flag
  },
  {
    id: 'line-2',
    productCode: 'P-1003',
    productName: 'Hydraulic Seal Pack',
    description: 'High-pressure seal pack for maintenance shutdowns',
    uom: 'Pack',
    priority: 'Medium',
    requirementDate: '2026-08-14',
    requestedQty: '3.00',
    orderedQty: '0.00',
    cancelledQty: '0.00',
    cancellationReason: '',
    remarks: 'Confirm seal diameter before fitting.',
    repeatVisitReference: 'JC-26-03918',     // renders the repeat-visit flag
  },
  {
    id: 'line-3',
    productCode: 'P-1002',
    productName: 'Stainless Steel Fasteners Kit',
    description: 'Fasteners kit covering M10 to M20 sizes',
    uom: 'Box',
    priority: '',
    requirementDate: '',
    requestedQty: '1.00',
    orderedQty: '1.00',
    cancelledQty: '0.00',
    cancellationReason: '',
    remarks: '',
  },
];
```

> The original seeds **60** rows (2 hand-written plus 58 generated) to exercise scrolling. That is a load-test fixture, not a sensible starting point — three rows is enough to see every state, and row 3 above is `Fully Ordered` so you can check the status logic.

---

## 21. Implementation order

Each step is independently verifiable — do not move on until the check passes.

| # | Step | Check |
|---:|---|---|
| 1 | Install dependencies (§2) | project builds |
| 2 | Copy `classNames.ts`, `AppFormPrimitives.tsx`, `DatePicker.tsx`, `FormControls.tsx`, base CSS | a standalone `<Input>` renders at 40px with a focus ring; `<Input type="date">` opens the custom calendar |
| 3 | Copy `editableTransactionGridTypes.ts`, `gridKeyboard.ts` | types compile |
| 4 | Copy `EditableTransactionGrid.tsx` + grid CSS | renders an empty grid with the empty-state message |
| 5 | Add the `LineItem` type and mock data (§6, §20) | 3 rows render, all cells blank-bordered until hover |
| 6 | Add the column definitions (§7) with widths and pins | `productCode`/`flags` stick left, `action` sticks right while scrolling horizontally |
| 7 | Add the derived-value functions (§9) | selecting `P-1001` with qty 2 and 10% discount shows the numbers in §22 |
| 8 | Add view presets (§8) | tabs appear; `entry` shows exactly 10 columns on load |
| 9 | Add `validateLine` + the errors map (§10) | clearing a product code inserts a red validation row reading `Product Code - Product code is required.` |
| 10 | Add row lifecycle: add / duplicate / delete / Tab-to-add (§12), **including the focus-after-add effect from A13** | Tab from the last cell of the last row appends a row and focuses its product code. If focus does not move, you omitted the `useEffect` on `[lineItems]` — the handlers only set `focusLineIdRef`, they never focus anything themselves. |
| 11 | Add selection + bulk actions | the blue bulk toolbar replaces the header actions |
| 12 | Add the section shell and footer strip (§15) — component A10, CSS in A15 | with the 3 mock rows and no blank row present, the chip reads **Complete**; clear row 1's product code and it becomes **Needs attention**. You will *not* see "In progress" while any row fails validation (defects 2 and 3), so test `partial` with a single row holding only a `priority`. |
| 13 | Add the column configurator + persistence (§18) | the hidden flag survives reload and locked columns cannot be hidden — but expect the column to move to the end rather than disappear (defect 11) |
| 14 | Add mobile presentation and the editor drawer (§16) | at 800px portrait the table is gone and compact rows render |
| 15 | Dark theme + accessibility sweep (§17) | tab through a row: focus never lands on a computed cell |

---

## 22. Acceptance checklist

Concrete, checkable statements. Every number below is computed from the formulas in §9 against the catalogue in §20.

### Arithmetic — the critical one

**Case A** — `P-1001` (rate `450.00`, GST 18%), `requestedQty = 2`, `discountPercent = 10`:

| Value | Expected |
|---|---|
| base amount | `2 × 450.00` = **900.00** |
| discount amount | `900 × 10/100` = **90.00** |
| taxable amount | `900 − 90` = **810.00** |
| CGST % / SGST % | **9.00%** / **9.00%** |
| CGST amount | `810 × 9/100` = **72.90** |
| SGST amount | **72.90** |
| **total amount** | `810 + 72.90 + 72.90` = **955.80** |

**Case B** — `P-1003` (rate `210.00`, GST 12%), `requestedQty = 3`, no discount:

| Value | Expected |
|---|---|
| taxable amount | **630.00** |
| CGST % / SGST % | **6.00%** / **6.00%** |
| CGST / SGST amount | **37.80** each |
| **total amount** | **705.60** |

**Case C** — footer totals for the three mock rows (A, B, plus `P-1002` qty 1 ordered 1, no discount → taxable 120.00, GST 18% → total 141.60):

| Total | Expected |
|---|---|
| Requested qty | **6.00** |
| Issued qty | **1.00** |
| Cancelled qty | **0.00** |
| Pending qty | **5.00** |
| Taxable amount | `810 + 630 + 120` = **1,560.00** |
| Total amount | `955.80 + 705.60 + 141.60` = **1,803.00** |

**Case D** — cancellation does *not* reduce the amount (defect 4, reproduced intentionally). `cancelledQty` is a read-only `computed` column, so you **cannot** set it through the UI (defect 1). Verify it in the mock data instead: change row A's seed to `cancelledQty: '2.00'` with `cancellationReason: 'Scope Change'`. Expected: `Pending Qty` shows **0.00**, `Status` reads **Cancelled**, and Total Amount is still **955.80** — unchanged.

### Behaviour

- [ ] On first load, exactly **10** configured columns are visible; the `All` tab reveals 27. Counting rendered `<th>` elements gives **11** and **28**, because selection is enabled and the engine prepends its own `__editable-grid-selection__` column (§7).
- [ ] `productCode` and `flags` remain visible when scrolled fully right; `action` remains visible when scrolled fully left.
- [ ] Cell borders are invisible until the row is hovered.
- [ ] Tab from `productCode` skips `flags`, `productName` and `description` (all computed) and lands on `uom`.
- [ ] Tab from the last editable cell of the last row appends a row and focuses its `productCode`.
- [ ] With an incomplete last row, that same Tab does **not** add a row and instead surfaces the row's errors.
- [ ] Clearing `productCode` inserts a validation row reading `Product Code - Product code is required.`
- [ ] A row with three or more errors shows two messages then `+N more`.
- [ ] `requestedQty` rejects `abc`, `-1` and `1.234`; accepts `1.23`. Blur normalises to 2 dp — check with `1.2` → `1.20`, not `1.2300` → `1.23`: the change handler rejects a third decimal outright, so `1.2300` can never be typed.
- [ ] `discountPercent` of `150` clamps to `100`, and `12.5` is **not** enterable — the decimal point is stripped as you type (defect 10).
- [ ] Selecting a different product clears `requestedQty` and reprices the line.
- [ ] Row A shows the recall triangle; row B shows the repeat-visit arrow; neither shows a sparkle.
- [ ] `cancellationReason` is disabled while `cancelledQty` is `0.00`.
- [ ] Deleting a row prompts for confirmation first.
- [ ] Duplicating row A produces a copy **without** the recall reference.
- [ ] At 800px portrait the `<table>` is absent from the DOM and compact rows render instead.
- [ ] Hiding `description` in the configurator persists across reload, and `productCode` cannot be hidden. Note what "hiding" actually does: the column **moves to the end and stays visible** (defect 11). The check is that the stored flag survives the reload, not that the column disappears.

### Visual parity

- [ ] The count pill and summary chips render at **14px**, not 11px.
- [ ] The header row's line-height is **24px**.
- [ ] All **seven** of `--font-size-11`, `--font-size-13`, `--line-height-14`, `--line-height-18`, `--line-height-22`, `--color-border-muted`, `--color-ring` are **not defined** anywhere in your CSS.
- [ ] At mobile width, the metric tiles and compact progress items have **no border**, and the compact issue button shows **no focus ring** on keyboard focus. Both are consequences of the line above; if you see a border or a ring, you defined a token you shouldn't have.
- [ ] Body cells are `padding: 3px 8px` at `font-size: 13px`.
- [ ] Pinned columns cast an edge shadow; a focused cell's dropdown escapes the sticky header.

---

# Appendix: verbatim source

A1–A12 are each the complete, unmodified contents of one file, headed with the path it should live at in your project.

**A13–A14 are different, and reading them as whole files will waste your time.** A14 is a set of *slices* cut from a 6,900-line page component: it has no import block, does not declare the state its handlers close over, and contains references to identity-screen types (`JobCardData` and friends) that are explicitly out of scope per §1. **A13 supplies that missing scaffolding** — the imports, the two external types, the state and refs, and the focus-after-add effect. Paste A13 first, then A14, then delete the out-of-scope references A14 carries rather than chasing them.

A15 is a stylesheet assembled from the rules the grid depends on, not a verbatim copy of the original 39,000-line file.

Copy them whole — the line counts are stated so you can confirm nothing was truncated.

### A1. classNames

**Target path:** `src/utils/classNames.ts` — 3 lines

```ts
export function cn(...classes: Array<string | undefined | false | null>) {
  return classes.filter(Boolean).join(' ');
}
```

### A2. Grid types

**Target path:** `src/components/common/editableTransactionGridTypes.ts` — 237 lines

```ts
import type React from 'react';

export type EditableGridColumnKind =
  | 'actions'
  | 'text'
  | 'number'
  | 'date'
  | 'select'
  | 'lookup'
  | 'status'
  | 'computed'
  | 'remarks';

export type EditableGridPin = 'left' | 'right' | null;
export type EditableGridColumnAlignment = 'left' | 'center' | 'right';

export type EditableGridCellElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLButtonElement;

export interface EditableGridOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface EditableGridLayoutColumn {
  key: string;
  label?: string;
  visible?: boolean;
  locked?: boolean;
}

export interface EditableGridViewPreset {
  id: string;
  label: string;
  columnIds: string[];
  description?: string;
  hidden?: boolean;
  disabled?: boolean;
}

export interface EditableGridMobileMetric {
  label: string;
  value: React.ReactNode;
}

export interface EditableGridMobileSummary {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  status?: React.ReactNode;
  metrics?: EditableGridMobileMetric[];
  detail?: React.ReactNode;
}

export type EditableGridMobileBreakpoint = 'phone' | 'tablet-portrait';
export type EditableGridMobilePresentation = 'cards' | 'compact-inline';
export type EditableGridMobileEditorPresentation = 'groups' | 'accordions';
export type EditableGridMobileControlPresentation = 'default' | 'segmented';

export interface EditableGridMobileFieldGroup<TRow> {
  id: string;
  label: string;
  columnIds: Array<keyof TRow | string>;
}


export interface EditableGridMobileEditorAccordionDefaults {
  newRowOpenGroupIds?: string[];
  existingRowOpenGroupIds?: string[];
}
export interface EditableGridMobileLayoutConfig<TRow> {
  breakpoint?: EditableGridMobileBreakpoint;
  presentation?: EditableGridMobilePresentation;
  stickyAddAction?: boolean;
  stickyActionOffset?: string;
  inlineFieldIds?: Array<keyof TRow | string>;
  showIssueSummary?: boolean;
  editorPresentation?: EditableGridMobileEditorPresentation;
  editorAccordionDefaults?: EditableGridMobileEditorAccordionDefaults;
  fieldGroups?: EditableGridMobileFieldGroup<TRow>[];
}

export interface EditableGridColumnContext<TRow> {
  gridId: string;
  row: TRow;
  rowId: string;
  rowIndex: number;
  column: EditableGridColumn<TRow>;
  error?: string;
  warning?: string;
  readOnly: boolean;
  disabled: boolean;
}

type EditableGridRowFlag<TRow> = boolean | ((row: TRow, context: EditableGridColumnContext<TRow>) => boolean);
type EditableGridRowText<TRow> = string | ((row: TRow, context: EditableGridColumnContext<TRow>) => string);

export interface EditableGridColumn<TRow> {
  id: string;
  label: string;
  kind: EditableGridColumnKind;
  dateInputType?: 'date' | 'datetime-local';
  align?: EditableGridColumnAlignment;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  locked?: boolean;
  pinned?: EditableGridPin;
  hideable?: boolean;
  mobilePriority?: number;
  required?: EditableGridRowFlag<TRow>;
  readOnly?: EditableGridRowFlag<TRow>;
  disabled?: EditableGridRowFlag<TRow>;
  placeholder?: EditableGridRowText<TRow>;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  maxLength?: number;
  options?: EditableGridOption[] | ((row: TRow, context: EditableGridColumnContext<TRow>) => EditableGridOption[]);
  mobileControlPresentation?: EditableGridMobileControlPresentation;
  mobileLookup?: boolean;
  lookupTitle?: EditableGridRowText<TRow>;
  searchPlaceholder?: EditableGridRowText<TRow>;
  searchable?: boolean;
  getValue?: (row: TRow) => unknown;
  setValue?: (row: TRow, value: string, context: EditableGridColumnContext<TRow>) => TRow;
  renderDisplay?: (row: TRow, context: EditableGridColumnContext<TRow>) => React.ReactNode;
  onChange?: (row: TRow, value: string, context: EditableGridColumnContext<TRow>) => void;
  onBlur?: (row: TRow, context: EditableGridColumnContext<TRow>) => void;
  onKeyDown?: (event: React.KeyboardEvent<EditableGridCellElement>, row: TRow, context: EditableGridColumnContext<TRow>) => void;
  inputRef?: (row: TRow, element: EditableGridCellElement | null, context: EditableGridColumnContext<TRow>) => void;
  validate?: (row: TRow, value: unknown, context: EditableGridColumnContext<TRow>) => string | undefined;
  format?: (value: unknown, row: TRow, context: EditableGridColumnContext<TRow>) => string;
  parse?: (value: string, row: TRow, context: EditableGridColumnContext<TRow>) => string;
  aggregate?: (rows: TRow[]) => React.ReactNode;
  dataTour?: string | ((row: TRow, rowIndex: number) => string | undefined);
  className?: string;
  headerClassName?: string;
  footerClassName?: string;
}

export type EditableGridErrors<TRow> = Record<string, Partial<Record<keyof TRow | string, string | undefined>> | undefined>;
export type EditableGridWarnings<TRow> = EditableGridErrors<TRow>;
export type EditableGridValidationDisplay = 'cell-inline' | 'row-summary';

export interface EditableGridAddRowContext {
  source: 'desktop' | 'mobile';
}

export type EditableGridAddRowResult = string | { rowId?: string } | void;

export type EditableGridFooterAggregates<TRow> =
  | Record<string, React.ReactNode>
  | ((rows: TRow[], columns: EditableGridColumn<TRow>[]) => Record<string, React.ReactNode>);

export interface EditableGridSelectionChangeMeta {
  reason: 'row' | 'range' | 'all' | 'clear' | 'external';
}

export interface EditableGridSelectionContext<TRow> {
  row: TRow;
  rowId: string;
  rowIndex: number;
}

export interface EditableGridSelectionConfig<TRow> {
  selectedRowIds: string[];
  onSelectionChange: (nextIds: string[], meta: EditableGridSelectionChangeMeta) => void;
  getRowSelectable?: (row: TRow, context: EditableGridSelectionContext<TRow>) => boolean;
  ariaLabel?: string;
}

export interface EditableGridBulkActionContext<TRow> {
  selectedRowIds: string[];
  selectedRows: TRow[];
  clearSelection: () => void;
}

export type EditableGridBulkActionFlag<TRow> =
  | boolean
  | ((context: EditableGridBulkActionContext<TRow>) => boolean);

export interface EditableGridBulkAction<TRow> {
  id: string;
  label: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'primary' | 'danger';
  disabled?: EditableGridBulkActionFlag<TRow>;
  hidden?: EditableGridBulkActionFlag<TRow>;
  onAction: (context: EditableGridBulkActionContext<TRow>) => void;
}

export interface EditableTransactionGridProps<TRow> {
  gridId: string;
  title: string;
  description?: string;
  lineCountLabel?: string;
  hideHeaderIdentity?: boolean;
  summaryItems?: React.ReactNode[];
  attentionMessage?: React.ReactNode;
  headerHelp?: React.ReactNode;
  headerActions?: React.ReactNode;
  primaryActionLabel?: string;
  showInstructionalHint?: boolean;
  rows: TRow[];
  columns: EditableGridColumn<TRow>[];
  rowId: (row: TRow) => string;
  errors?: EditableGridErrors<TRow>;
  warnings?: EditableGridWarnings<TRow>;
  validationDisplay?: EditableGridValidationDisplay;
  maxRowValidationMessages?: number;
  onRowsChange?: (rows: TRow[]) => void;
  onAddRow?: (context: EditableGridAddRowContext) => EditableGridAddRowResult;
  onMobileEditorClose?: (rowId: string, row: TRow, rowIndex: number) => void;
  onDuplicateRow?: (rowId: string, row: TRow, rowIndex: number) => void;
  onDeleteRow?: (rowId: string, row: TRow, rowIndex: number) => void;
  isRowDeletable?: (row: TRow, context: EditableGridSelectionContext<TRow>) => boolean;
  selection?: EditableGridSelectionConfig<TRow>;
  bulkActions?: EditableGridBulkAction<TRow>[];
  selectionColumnLabel?: string;
  isRowComplete?: (row: TRow) => boolean;
  createRow?: (rowIndex: number) => TRow;
  onIncompleteRow?: (row: TRow) => void;
  footerAggregates?: EditableGridFooterAggregates<TRow>;
  layoutColumns?: EditableGridLayoutColumn[];
  viewPresets?: EditableGridViewPreset[];
  activeViewId?: string;
  defaultViewId?: string;
  onViewChange?: (viewId: string) => void;
  readOnly?: boolean;
  emptyState?: React.ReactNode;
  ariaLabel: string;
  mobileEditorTitle?: string | ((row: TRow, rowIndex: number) => string);
  getMobileRowSummary?: (
    row: TRow,
    context: { rowId: string; rowIndex: number; firstError?: string }
  ) => EditableGridMobileSummary;
  mobileLayout?: EditableGridMobileLayoutConfig<TRow>;
  forceMobileLayout?: boolean;
}
```

### A3. Grid keyboard helper

**Target path:** `src/components/common/gridKeyboard.ts` — 65 lines

```ts
export interface GridKeyboardEventLike {
  key: string;
  shiftKey: boolean;
  defaultPrevented: boolean;
  preventDefault: () => void;
}

export interface GridLastCellTabOptions<TLine> {
  event: GridKeyboardEventLike;
  line: TLine;
  lineIndex: number;
  lines: TLine[];
  canAddLine?: boolean;
  isLineComplete: (line: TLine) => boolean;
  onAddLine: () => void;
  onIncompleteLine?: (line: TLine) => void;
}

export function hasRequiredGridValues<TLine>(
  line: TLine,
  requiredFields: Array<keyof TLine>
) {
  return requiredFields.every((field) => {
    const value = line[field];
    if (typeof value === 'number') {
      return Number.isFinite(value) && value > 0;
    }

    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) {
        return false;
      }

      const numericValue = Number(trimmed);
      return Number.isNaN(numericValue) || numericValue > 0;
    }

    return Boolean(value);
  });
}

export function handleGridLastCellTab<TLine>({
  event,
  line,
  lineIndex,
  lines,
  canAddLine = true,
  isLineComplete,
  onAddLine,
  onIncompleteLine,
}: GridLastCellTabOptions<TLine>) {
  if (event.key !== 'Tab' || event.shiftKey || !canAddLine || lineIndex !== lines.length - 1) {
    return;
  }

  if (!isLineComplete(line)) {
    event.preventDefault();
    onIncompleteLine?.(line);
    return;
  }

  event.preventDefault();
  onAddLine();
}
```

### A4. MUI-styled input primitives

**Target path:** `src/components/app/AppFormPrimitives.tsx` — 70 lines

`FormControls` is a thin wrapper over these. They are MUI `styled()` components built on `@mui/material/styles` — which is why MUI is a hard dependency rather than a convenience (§2).

```tsx
import { alpha, styled, type Theme } from '@mui/material/styles';

interface AppPrimitiveProps {
  hasError?: boolean;
}

const selectArrow = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 14 14' fill='none'%3E%3Cpath d='M3.5 5.25L7 8.75L10.5 5.25' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`;

function controlStyles() {
  return ({ theme, hasError = false }: { theme: Theme; hasError?: boolean }) => ({
    width: '100%',
    border: `1px solid ${hasError ? theme.palette.error.main : theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
    fontFamily: 'inherit',
    fontSize: theme.typography.pxToRem(14),
    lineHeight: '24px',
    transition: 'border-color 0.2s ease, background-color 0.2s ease, color 0.2s ease',
    '&::placeholder': {
      color: theme.palette.text.secondary,
      opacity: 1,
    },
    '&:hover': {
      borderColor: hasError
        ? theme.palette.error.main
        : alpha(theme.palette.text.primary, theme.palette.mode === 'dark' ? 0.34 : 0.24),
    },
    '&:focus': {
      outline: 'none',
      borderColor: hasError ? theme.palette.error.main : theme.palette.primary.main,
      boxShadow: 'none',
    },
    '&:disabled': {
      backgroundColor: theme.palette.action.hover,
      color: theme.palette.text.secondary,
      cursor: 'not-allowed',
    },
  });
}

export const AppInputPrimitive = styled('input', {
  shouldForwardProp: (prop) => prop !== 'hasError',
})<AppPrimitiveProps>(({ theme, hasError = false }) => ({
  ...controlStyles()({ theme, hasError }),
  minHeight: 40,
  padding: '8px 12px',
}));

export const AppSelectPrimitive = styled('select', {
  shouldForwardProp: (prop) => prop !== 'hasError',
})<AppPrimitiveProps>(({ theme, hasError = false }) => ({
  ...controlStyles()({ theme, hasError }),
  minHeight: 40,
  padding: '8px 36px 8px 12px',
  appearance: 'none',
  backgroundImage: selectArrow,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 12px center',
  backgroundSize: '14px 14px',
}));

export const AppTextareaPrimitive = styled('textarea', {
  shouldForwardProp: (prop) => prop !== 'hasError',
})<AppPrimitiveProps>(({ theme, hasError = false }) => ({
  ...controlStyles()({ theme, hasError }),
  minHeight: 96,
  padding: 12,
  resize: 'vertical',
}));
```

### A5. DatePicker

**Target path:** `src/components/common/DatePicker.tsx` — 332 lines

The custom calendar rendered whenever a column is `kind: "date"`. `FormControls` swaps it in behind `type="date"`.

```tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/classNames';

type DateInputChangeEvent = React.ChangeEvent<HTMLInputElement>;

export interface DatePickerProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  value?: React.InputHTMLAttributes<HTMLInputElement>['value'];
  onChange?: (event: DateInputChangeEvent) => void;
  error?: string;
}

const monthFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
});

const weekdayLabels = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseIsoDate(value?: string) {
  if (!value) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) {
    return null;
  }

  const parsed = new Date(year, month - 1, day);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDisplayDate(value?: string) {
  const parsed = parseIsoDate(value);
  if (!parsed) {
    return '';
  }

  return `${`${parsed.getDate()}`.padStart(2, '0')}-${`${parsed.getMonth() + 1}`.padStart(2, '0')}-${parsed.getFullYear()}`;
}

function normalizeDateValue(value: React.InputHTMLAttributes<HTMLInputElement>['value']) {
  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'number') {
    return String(value);
  }

  return '';
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function isSameDay(left: Date | null, right: Date | null) {
  return Boolean(
    left &&
      right &&
      left.getFullYear() === right.getFullYear() &&
      left.getMonth() === right.getMonth() &&
      left.getDate() === right.getDate()
  );
}

function isBeforeDay(left: Date, right: Date) {
  return startOfDay(left).getTime() < startOfDay(right).getTime();
}

function isAfterDay(left: Date, right: Date) {
  return startOfDay(left).getTime() > startOfDay(right).getTime();
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function buildCalendarDays(viewDate: Date) {
  const monthStart = startOfMonth(viewDate);
  const startOffset = (monthStart.getDay() + 6) % 7;
  const gridStart = new Date(monthStart);
  gridStart.setDate(monthStart.getDate() - startOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
}

export const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
  (
    {
      value = '',
      onChange,
      className,
      disabled,
      readOnly,
      placeholder = 'dd-mm-yyyy',
      min,
      max,
      name,
      id,
      error,
      onBlur,
      onFocus,
      onKeyDown,
      ...props
    },
    ref
  ) => {
    const dateValue = normalizeDateValue(value);
    const minValue = normalizeDateValue(min);
    const maxValue = normalizeDateValue(max);
    const selectedDate = useMemo(() => parseIsoDate(dateValue), [dateValue]);
    const minDate = useMemo(() => parseIsoDate(minValue), [minValue]);
    const maxDate = useMemo(() => parseIsoDate(maxValue), [maxValue]);
    const [isOpen, setIsOpen] = useState(false);
    const [viewDate, setViewDate] = useState(() => startOfMonth(selectedDate ?? new Date()));
    const rootRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
      if (!isOpen) {
        return;
      }

      const handlePointerDown = (event: MouseEvent) => {
        if (!rootRef.current?.contains(event.target as Node)) {
          setIsOpen(false);
        }
      };

      const handleEscape = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          setIsOpen(false);
          inputRef.current?.focus();
        }
      };

      window.addEventListener('mousedown', handlePointerDown);
      window.addEventListener('keydown', handleEscape);

      return () => {
        window.removeEventListener('mousedown', handlePointerDown);
        window.removeEventListener('keydown', handleEscape);
      };
    }, [isOpen]);

    const setRefs = (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    };

    const emitChange = (nextValue: string) => {
      if (!onChange) {
        return;
      }

      const event = {
        target: { value: nextValue, name },
        currentTarget: { value: nextValue, name },
      } as DateInputChangeEvent;

      onChange(event);
    };

    const canSelectDate = (date: Date) => {
      if (minDate && isBeforeDay(date, minDate)) {
        return false;
      }

      if (maxDate && isAfterDay(date, maxDate)) {
        return false;
      }

      return true;
    };

    const selectDate = (date: Date) => {
      if (!canSelectDate(date)) {
        return;
      }

      emitChange(toIsoDate(date));
      setIsOpen(false);
      inputRef.current?.focus();
    };

    const goToMonth = (monthOffset: number) => {
      setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + monthOffset, 1));
    };

    const openCalendar = () => {
      setViewDate(startOfMonth(selectedDate ?? new Date()));
      setIsOpen(true);
    };

    const today = startOfDay(new Date());
    const days = buildCalendarDays(viewDate);
    const isInteractive = !disabled && !readOnly;

    return (
      <div ref={rootRef} className={cn('date-picker', isOpen && 'date-picker--open')}>
        <div className="date-picker__control-wrap">
          <input
            ref={setRefs}
            {...props}
            id={id}
            name={name}
            type="text"
            value={formatDisplayDate(dateValue)}
            placeholder={placeholder}
            disabled={disabled}
            readOnly
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-invalid={Boolean(error)}
            className={cn('field-control date-picker__control', error && 'field-control--error', className)}
            onFocus={onFocus}
            onBlur={onBlur}
            onKeyDown={(event) => {
              onKeyDown?.(event);
              if (event.defaultPrevented || !isInteractive) {
                return;
              }
              if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
                event.preventDefault();
                openCalendar();
              }
            }}
            onClick={() => isInteractive && openCalendar()}
          />
          <button
            type="button"
            className="date-picker__trigger"
            aria-label="Open date picker"
            disabled={!isInteractive}
            onClick={() => {
              if (isOpen) {
                setIsOpen(false);
              } else {
                openCalendar();
              }
            }}
            tabIndex={-1}
          >
            <CalendarDays size={16} aria-hidden="true" />
          </button>
        </div>

        {isOpen && isInteractive && (
          <div className="date-picker__popover" role="dialog" aria-label="Choose date">
            <div className="date-picker__header">
              <div className="date-picker__month-label" aria-live="polite">
                {monthFormatter.format(viewDate)}
              </div>
              <div className="date-picker__nav">
                <button type="button" className="date-picker__nav-button" aria-label="Previous month" onClick={() => goToMonth(-1)}>
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <button type="button" className="date-picker__nav-button" aria-label="Next month" onClick={() => goToMonth(1)}>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="date-picker__weekdays" aria-hidden="true">
              {weekdayLabels.map((weekday) => (
                <span key={weekday}>{weekday}</span>
              ))}
            </div>

            <div className="date-picker__grid">
              {days.map((date) => {
                const isoDate = toIsoDate(date);
                const isOutsideMonth = date.getMonth() !== viewDate.getMonth();
                const isSelected = isSameDay(date, selectedDate);
                const isToday = isSameDay(date, today);
                const isDisabled = !canSelectDate(date);

                return (
                  <button
                    key={isoDate}
                    type="button"
                    className={cn(
                      'date-picker__day',
                      isOutsideMonth && 'date-picker__day--muted',
                      isToday && 'date-picker__day--today',
                      isSelected && 'date-picker__day--selected'
                    )}
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    onClick={() => selectDate(date)}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="date-picker__footer">
              <button type="button" className="date-picker__footer-action" onClick={() => emitChange('')}>
                Clear
              </button>
              <button type="button" className="date-picker__footer-action" onClick={() => selectDate(today)}>
                Today
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
);

DatePicker.displayName = 'DatePicker';
```

### A6. Form primitives

**Target path:** `src/components/common/FormControls.tsx` — 401 lines

Owns `aria-invalid`, the DatePicker wiring, and the searchable mobile lookup sheet. The grid renders no raw `<input>` of its own.

```tsx
import React from 'react';
import Drawer from '@mui/material/Drawer';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Check, Search, X } from 'lucide-react';
import { AppInputPrimitive, AppSelectPrimitive, AppTextareaPrimitive } from '../app/AppFormPrimitives';
import { cn } from '../../utils/classNames';
import { DatePicker } from './DatePicker';

interface FormFieldProps {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  help?: string;
}

export const FormField: React.FC<FormFieldProps> = ({ label, required, children, help }) => (
  <div className="flex flex-col gap-2">
    <label className="field-label">
      {label}
      {required && <span className="field-label__required ml-1">*</span>}
    </label>
    {children}
    {help && <p className="field-helper">{help}</p>}
  </div>
);

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

function getDerivedTabIndex(
  tabIndex: number | undefined,
  shouldSkipTabOrder: boolean
): number | undefined {
  if (tabIndex !== undefined) {
    return tabIndex;
  }

  return shouldSkipTabOrder ? -1 : undefined;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ error, className, readOnly, disabled, tabIndex, type, ...props }, ref) => {
    if (type === 'date') {
      return (
        <DatePicker
          ref={ref}
          {...props}
          error={error}
          readOnly={readOnly}
          disabled={disabled}
          tabIndex={getDerivedTabIndex(tabIndex, Boolean(readOnly || disabled))}
          className={className}
        />
      );
    }

    return (
      <AppInputPrimitive
        ref={ref}
        {...props}
        type={type}
        hasError={Boolean(error)}
        aria-invalid={Boolean(error)}
        readOnly={readOnly}
        disabled={disabled}
        tabIndex={getDerivedTabIndex(tabIndex, Boolean(readOnly || disabled))}
        className={cn('field-control', error && 'field-control--error', className)}
      />
    );
  }
);

Input.displayName = 'Input';

type SelectOption = { value: string; label: string; disabled?: boolean };

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options?: SelectOption[];
  error?: string;
  mobileLookup?: boolean;
  lookupTitle?: string;
  searchPlaceholder?: string;
  searchable?: boolean;
  emptyLabel?: string;
}

function getScalarSelectValue(value: unknown): string {
  if (value === undefined || value === null) {
    return '';
  }

  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : '';
}

function getStringSelectValue(value: SelectProps['value'] | SelectProps['defaultValue']): string {
  if (Array.isArray(value)) {
    return getScalarSelectValue(value[0]);
  }

  return getScalarSelectValue(value);
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      options,
      error,
      className,
      children,
      mobileLookup = false,
      lookupTitle = 'Select option',
      searchPlaceholder = 'Search options',
      searchable,
      emptyLabel,
      disabled,
      value,
      defaultValue,
      onChange,
      onBlur,
      onClick,
      onMouseDown,
      onTouchStart,
      onKeyDown,
      ...props
    },
    ref
  ) => {
    const selectRef = React.useRef<HTMLSelectElement | null>(null);
    const searchInputRef = React.useRef<HTMLInputElement | null>(null);
    const titleId = React.useId();
    const isMobileLookupViewport = useMediaQuery('(max-width: 640px)');
    const [isLookupOpen, setIsLookupOpen] = React.useState(false);
    const [searchTerm, setSearchTerm] = React.useState('');

    const setCombinedRef = React.useCallback(
      (element: HTMLSelectElement | null) => {
        selectRef.current = element;

        if (typeof ref === 'function') {
          ref(element);
        } else if (ref) {
          (ref as React.MutableRefObject<HTMLSelectElement | null>).current = element;
        }
      },
      [ref]
    );

    const lookupOptions = React.useMemo(
      () =>
        (options ?? [])
          .filter((option) => option.value !== '' || Boolean(emptyLabel))
          .map((option) => (option.value === '' && emptyLabel ? { ...option, label: emptyLabel } : option)),
      [emptyLabel, options]
    );
    const normalizedValue = value === undefined ? undefined : getStringSelectValue(value);
    const normalizedDefaultValue = value === undefined && defaultValue !== undefined
      ? getStringSelectValue(defaultValue)
      : undefined;
    const selectedValue = normalizedValue ?? normalizedDefaultValue ?? '';
    const shouldUseMobileLookup = Boolean(mobileLookup && isMobileLookupViewport && !disabled && lookupOptions.length > 0);
    const shouldShowSearch = searchable ?? lookupOptions.length > 7;
    const normalizedSearchTerm = searchTerm.trim().toLowerCase();
    const filteredLookupOptions = React.useMemo(() => {
      if (!normalizedSearchTerm) {
        return lookupOptions;
      }

      return lookupOptions.filter((option) => {
        const label = option.label.toLowerCase();
        const optionValue = option.value.toLowerCase();
        return label.includes(normalizedSearchTerm) || optionValue.includes(normalizedSearchTerm);
      });
    }, [lookupOptions, normalizedSearchTerm]);

    React.useEffect(() => {
      if (!isLookupOpen || !shouldShowSearch || searchable !== true || lookupOptions.length <= 7) {
        return;
      }

      window.setTimeout(() => searchInputRef.current?.focus(), 120);
    }, [isLookupOpen, lookupOptions.length, searchable, shouldShowSearch]);

    const openLookup = () => {
      setSearchTerm('');
      setIsLookupOpen(true);
    };

    const closeLookup = () => {
      setIsLookupOpen(false);
      setSearchTerm('');
    };

    const handleLookupSelect = (option: SelectOption) => {
      if (option.disabled) {
        return;
      }

      const selectElement = selectRef.current;

      if (selectElement) {
        selectElement.value = option.value;
      }

      onChange?.({
        target: selectElement ?? ({ value: option.value } as HTMLSelectElement),
        currentTarget: selectElement ?? ({ value: option.value } as HTMLSelectElement),
      } as React.ChangeEvent<HTMLSelectElement>);

      if (selectElement) {
        onBlur?.({
          target: selectElement,
          currentTarget: selectElement,
        } as React.FocusEvent<HTMLSelectElement>);
      }

      closeLookup();
    };

    const handleMouseDown = (event: React.MouseEvent<HTMLSelectElement>) => {
      if (shouldUseMobileLookup) {
        event.preventDefault();
        event.stopPropagation();
        openLookup();
        return;
      }

      onMouseDown?.(event);
    };

    const handleTouchStart = (event: React.TouchEvent<HTMLSelectElement>) => {
      if (shouldUseMobileLookup) {
        event.preventDefault();
        event.stopPropagation();
        openLookup();
        return;
      }

      onTouchStart?.(event);
    };

    const handleClick = (event: React.MouseEvent<HTMLSelectElement>) => {
      if (shouldUseMobileLookup) {
        event.preventDefault();
        event.stopPropagation();
        openLookup();
        return;
      }

      onClick?.(event);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLSelectElement>) => {
      if (shouldUseMobileLookup && ['Enter', ' ', 'ArrowDown'].includes(event.key)) {
        event.preventDefault();
        openLookup();
        return;
      }

      onKeyDown?.(event);
    };

    return (
      <>
        <AppSelectPrimitive
          ref={setCombinedRef}
          {...props}
          value={normalizedValue}
          defaultValue={normalizedDefaultValue}
          disabled={disabled}
          hasError={Boolean(error)}
          aria-haspopup={shouldUseMobileLookup ? 'dialog' : undefined}
          aria-expanded={shouldUseMobileLookup ? isLookupOpen : undefined}
          aria-invalid={Boolean(error)}
          onChange={onChange}
          onBlur={onBlur}
          onClick={handleClick}
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          onKeyDown={handleKeyDown}
          className={cn('field-select appearance-none', error && 'field-select--error', className)}
        >
          {options?.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
          {children}
        </AppSelectPrimitive>

        {shouldUseMobileLookup && (
          <Drawer
            anchor="bottom"
            open={isLookupOpen}
            onClose={closeLookup}
            ModalProps={{ keepMounted: true }}
            aria-labelledby={titleId}
            slotProps={{
              paper: {
                className: 'mobile-lookup-sheet__paper',
                sx: {
                  width: '100vw',
                  maxWidth: '100vw',
                  maxHeight: '86dvh',
                  m: 0,
                  borderRadius: '20px 20px 0 0',
                  backgroundImage: 'none',
                  overflow: 'hidden',
                },
              },
            }}
          >
            <section className="mobile-lookup-sheet" aria-labelledby={titleId}>
              <header className="mobile-lookup-sheet__header">
                <h2 id={titleId} className="mobile-lookup-sheet__title">
                  {lookupTitle}
                </h2>
                <button type="button" className="mobile-lookup-sheet__close" onClick={closeLookup} aria-label="Close lookup">
                  <X size={18} aria-hidden="true" />
                </button>
              </header>

              <div className="mobile-lookup-sheet__content">
                {shouldShowSearch && (
                  <div className="mobile-lookup-sheet__search-wrap">
                    <div className="mobile-lookup-sheet__search-shell">
                      <Search size={16} className="mobile-lookup-sheet__search-icon" aria-hidden="true" />
                      <input
                        ref={searchInputRef}
                        value={searchTerm}
                        onChange={(event) => setSearchTerm(event.target.value)}
                        className="mobile-lookup-sheet__search-input"
                        placeholder={searchPlaceholder}
                        type="search"
                      />
                    </div>
                  </div>
                )}

                <div className="mobile-lookup-sheet__list" role="listbox" aria-label={lookupTitle}>
                  {filteredLookupOptions.length === 0 ? (
                    <div className="mobile-lookup-sheet__empty" role="status">
                      No results found
                    </div>
                  ) : (
                    filteredLookupOptions.map((option) => {
                      const isSelected = option.value === selectedValue;

                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={option.disabled}
                          onClick={() => handleLookupSelect(option)}
                          className={cn(
                            'mobile-lookup-sheet__option',
                            isSelected && 'mobile-lookup-sheet__option--selected'
                          )}
                        >
                          <span className="mobile-lookup-sheet__option-label">{option.label}</span>
                          {isSelected && <Check size={17} className="mobile-lookup-sheet__check" aria-hidden="true" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          </Drawer>
        )}
      </>
    );
  }
);

Select.displayName = 'Select';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ error, className, readOnly, disabled, tabIndex, ...props }, ref) => (
    <AppTextareaPrimitive
      ref={ref}
      {...props}
      hasError={Boolean(error)}
      aria-invalid={Boolean(error)}
      readOnly={readOnly}
      disabled={disabled}
      tabIndex={getDerivedTabIndex(tabIndex, Boolean(readOnly || disabled))}
      className={cn('field-textarea', error && 'field-textarea--error', className)}
    />
  )
);

Textarea.displayName = 'Textarea';
```

### A7. Status badge

**Target path:** `src/components/common/StatusBadge.tsx` — 96 lines

Renders the `status` column and the mobile row status. The part grid uses `kind="line-status"`; the labour variant uses `kind="labour-status"`.

```tsx
import React from 'react';
import { cn } from '../../utils/classNames';

type RequisitionStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Cancelled';
type RequisitionPriority = 'Low' | 'Medium' | 'High' | 'Critical';
type LineStatus = 'Open' | 'Partially Cancelled' | 'Partially Ordered' | 'Fully Ordered' | 'Cancelled';
type LabourLineStatus = '' | 'Awaiting' | 'Started' | 'Paused' | 'Completed';
type AppointmentStatus = 'Scheduled' | 'No show' | 'Inward' | 'Closed' | 'Cancelled';

type BadgeKind = 'requisition-status' | 'priority' | 'line-status' | 'labour-status' | 'appointment-status';
type BadgeValue = RequisitionStatus | RequisitionPriority | LineStatus | LabourLineStatus | AppointmentStatus;

function getBadgeModifier(kind: BadgeKind, value: BadgeValue): string {
  if (kind === 'appointment-status') {
    switch (value) {
      case 'Scheduled':
        return 'brand-badge--info';
      case 'No show':
        return 'brand-badge--rejected';
      case 'Inward':
        return 'brand-badge--pending';
      case 'Closed':
        return 'brand-badge--approved';
      case 'Cancelled':
        return 'brand-badge--cancelled';
      default:
        return 'brand-badge--draft';
    }
  }

  if (kind === 'priority') {
    switch (value) {
      case 'Critical':
        return 'brand-badge--priority-critical';
      case 'High':
        return 'brand-badge--priority-high';
      case 'Medium':
        return 'brand-badge--priority-medium';
      default:
        return 'brand-badge--priority-low';
    }
  }

  if (kind === 'line-status') {
    switch (value) {
      case 'Fully Ordered':
        return 'brand-badge--approved';
      case 'Partially Ordered':
        return 'brand-badge--pending';
      case 'Partially Cancelled':
        return 'brand-badge--priority-high';
      case 'Cancelled':
        return 'brand-badge--cancelled';
      default:
        return 'brand-badge--draft';
    }
  }

  if (kind === 'labour-status') {
    switch (value) {
      case 'Started':
        return 'brand-badge--pending';
      case 'Paused':
        return 'brand-badge--priority-high';
      case 'Completed':
        return 'brand-badge--approved';
      default:
        return 'brand-badge--draft';
    }
  }

  switch (value) {
    case 'Approved':
      return 'brand-badge--approved';
    case 'Pending Approval':
      return 'brand-badge--pending';
    case 'Rejected':
      return 'brand-badge--rejected';
    case 'Cancelled':
      return 'brand-badge--cancelled';
    default:
      return 'brand-badge--draft';
  }
}

interface StatusBadgeProps {
  kind: BadgeKind;
  value: BadgeValue;
  className?: string;
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ kind, value, className }) => (
  <span className={cn('brand-badge', getBadgeModifier(kind, value), className)}>{value}</span>
);

export default StatusBadge;
```

### A8. Grid engine

**Target path:** `src/components/common/EditableTransactionGrid.tsx` — 2418 lines

The engine. Fully controlled: no internal row state, no formula engine — see §5.

```tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Drawer from '@mui/material/Drawer';
import Tooltip from '@mui/material/Tooltip';
import useMediaQuery from '@mui/material/useMediaQuery';
import { ChevronDown, ChevronRight, CircleHelp, Copy, Plus, Trash2, X } from 'lucide-react';
import { cn } from '../../utils/classNames';
import { handleGridLastCellTab } from './gridKeyboard';
import type { GridKeyboardEventLike } from './gridKeyboard';
import { Input, Select, Textarea } from './FormControls';
import type {
  EditableGridAddRowResult,
  EditableGridBulkActionContext,
  EditableGridCellElement,
  EditableGridColumn,
  EditableGridColumnContext,
  EditableGridFooterAggregates,
  EditableGridLayoutColumn,
  EditableGridMobileFieldGroup,
  EditableGridMobileSummary,
  EditableGridViewPreset,
  EditableTransactionGridProps,
} from './editableTransactionGridTypes';

const selectionColumnId = '__editable-grid-selection__';

type EditableGridValidationTone = 'error' | 'warning';

interface EditableGridRowValidationMessage {
  columnId: string;
  columnLabel: string;
  message: string;
  tone: EditableGridValidationTone;
}

interface EditableGridMobileIssueSummaryItem<TRow> extends EditableGridRowValidationMessage {
  key: string;
  rowCount: number;
  rowIds: string[];
  rows: TRow[];
  firstRow: TRow;
  firstRowIndex: number;
}

export interface EditableGridMobileLayoutResolutionInput {
  forceMobileLayout?: boolean;
  breakpoint?: 'phone' | 'tablet-portrait';
  isPhoneViewport: boolean;
  isTabletPortraitViewport: boolean;
}

export interface ResolvedEditableGridMobileFieldGroup<TRow> {
  id: string;
  label: string;
  columns: EditableGridColumn<TRow>[];
}

export interface EditableGridMobileEditorOpenGroupResolutionInput {
  groupIds: string[];
  isNewRow: boolean;
  firstErrorGroupId?: string;
  newRowOpenGroupIds?: string[];
  existingRowOpenGroupIds?: string[];
  fallbackGroupId?: string;
}


export function resolveEditableGridMobileLayout({
  forceMobileLayout,
  breakpoint = 'phone',
  isPhoneViewport,
  isTabletPortraitViewport,
}: EditableGridMobileLayoutResolutionInput): boolean {
  if (forceMobileLayout !== undefined) {
    return forceMobileLayout;
  }

  return breakpoint === 'tablet-portrait'
    ? isPhoneViewport || isTabletPortraitViewport
    : isPhoneViewport;
}

export function resolveEditableGridMobileFieldGroups<TRow>(
  columns: EditableGridColumn<TRow>[],
  fieldGroups?: EditableGridMobileFieldGroup<TRow>[]
): ResolvedEditableGridMobileFieldGroup<TRow>[] {
  if (!fieldGroups?.length) {
    return [];
  }

  const columnById = new Map(columns.map((column) => [column.id, column]));
  const usedColumnIds = new Set<string>();
  const resolvedGroups = fieldGroups
    .map((group) => {
      const groupColumns = group.columnIds
        .map((columnId) => columnById.get(String(columnId)))
        .filter((column): column is EditableGridColumn<TRow> => column !== undefined && !usedColumnIds.has(column.id));

      groupColumns.forEach((column) => usedColumnIds.add(column.id));

      return { id: group.id, label: group.label, columns: groupColumns };
    })
    .filter((group) => group.columns.length > 0);

  const ungroupedColumns = columns.filter((column) => !usedColumnIds.has(column.id));
  if (ungroupedColumns.length > 0) {
    resolvedGroups.push({ id: 'other-details', label: 'Other details', columns: ungroupedColumns });
  }

  return resolvedGroups;
}

export function formatEditableGridMobileFieldCount(count: number): string {
  return `${count} ${count === 1 ? 'field' : 'fields'}`;
}

export function resolveEditableGridMobileEditorOpenGroupIds({
  groupIds,
  isNewRow,
  firstErrorGroupId,
  newRowOpenGroupIds,
  existingRowOpenGroupIds,
  fallbackGroupId,
}: EditableGridMobileEditorOpenGroupResolutionInput): string[] {
  const validGroupIds = new Set(groupIds);
  if (firstErrorGroupId && validGroupIds.has(firstErrorGroupId)) {
    return [firstErrorGroupId];
  }

  const configuredGroupIds = isNewRow ? newRowOpenGroupIds : existingRowOpenGroupIds;
  const resolvedGroupIds = Array.from(new Set(configuredGroupIds ?? [])).filter((groupId) => validGroupIds.has(groupId));
  if (resolvedGroupIds.length > 0) {
    return resolvedGroupIds.slice(0, 1);
  }

  if (fallbackGroupId && validGroupIds.has(fallbackGroupId)) {
    return [fallbackGroupId];
  }

  return groupIds.slice(0, 1);
}

export function resolveEditableGridAddedRowId(result: EditableGridAddRowResult): string | undefined {
  if (typeof result === 'string') {
    const rowId = result.trim();
    return rowId || undefined;
  }

  if (result && typeof result === 'object') {
    const rowId = result.rowId;
    return typeof rowId === 'string' && rowId.trim() ? rowId : undefined;
  }

  return undefined;
}
const defaultColumnWidthByKind: Record<EditableGridColumn<unknown>['kind'], number> = {
  actions: 78,
  text: 168,
  number: 132,
  date: 160,
  select: 148,
  lookup: 196,
  status: 150,
  computed: 140,
  remarks: 220,
};

function getColumnWidth<TRow>(column: EditableGridColumn<TRow>): number {
  const fallback = defaultColumnWidthByKind[column.kind as EditableGridColumn<unknown>['kind']] ?? 156;
  return column.width ?? Math.max(column.minWidth ?? 0, fallback);
}

function resolveColumnAlignment<TRow>(column: EditableGridColumn<TRow>): 'left' | 'center' | 'right' | undefined {
  return column.align ?? (column.kind === 'number' ? 'right' : column.kind === 'actions' ? 'center' : undefined);
}

function getColumnAlignmentClass<TRow>(
  column: EditableGridColumn<TRow>,
  element: 'cell' | 'body-cell' | 'footer-cell' | 'control' | 'display-cell'
): string | undefined {
  const alignment = resolveColumnAlignment(column);
  return alignment ? `editable-transaction-grid__${element}--align-${alignment}` : undefined;
}

function getStringValue(value: unknown): string {
  if (value === undefined || value === null) {
    return '';
  }

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  return '';
}

function getColumnValue<TRow>(
  column: EditableGridColumn<TRow>,
  row: TRow
): unknown {
  return column.getValue?.(row) ?? (row as Record<string, unknown>)[column.id];
}

function getFormattedValue<TRow>(
  column: EditableGridColumn<TRow>,
  row: TRow,
  context: EditableGridColumnContext<TRow>
): string {
  const value = getColumnValue(column, row);
  return column.format?.(value, row, context) ?? getStringValue(value);
}

function resolveFlag<TRow>(
  flag: EditableGridColumn<TRow>['required'] | undefined,
  row: TRow,
  context: EditableGridColumnContext<TRow>
): boolean {
  return typeof flag === 'function' ? flag(row, context) : Boolean(flag);
}

function resolveText<TRow>(
  text: EditableGridColumn<TRow>['placeholder'] | undefined,
  row: TRow,
  context: EditableGridColumnContext<TRow>
): string | undefined {
  return typeof text === 'function' ? text(row, context) : text;
}


function resolveBulkActionFlag<TRow>(
  flag: boolean | ((context: EditableGridBulkActionContext<TRow>) => boolean) | undefined,
  context: EditableGridBulkActionContext<TRow>
): boolean {
  return typeof flag === 'function' ? flag(context) : Boolean(flag);
}

export function isEditableGridInputColumn<TRow>(column: EditableGridColumn<TRow>): boolean {
  return column.kind !== 'actions' && column.kind !== 'computed' && column.kind !== 'status';
}

export function getEditableGridInputColumns<TRow>(
  columns: EditableGridColumn<TRow>[],
  isColumnEnabled: (column: EditableGridColumn<TRow>) => boolean = (column) => column.disabled !== true && column.readOnly !== true
): EditableGridColumn<TRow>[] {
  return columns.filter((column) => isEditableGridInputColumn(column) && isColumnEnabled(column));
}

export function getNextEditableGridColumn<TRow>(
  columns: EditableGridColumn<TRow>[],
  currentColumnId: string,
  isColumnEnabled: (column: EditableGridColumn<TRow>) => boolean = (column) => column.disabled !== true && column.readOnly !== true
): EditableGridColumn<TRow> | undefined {
  const editableColumns = getEditableGridInputColumns(columns, isColumnEnabled);
  const currentIndex = editableColumns.findIndex((column) => column.id === currentColumnId);

  return currentIndex >= 0 ? editableColumns[currentIndex + 1] : undefined;
}

export function getLastEditableGridColumn<TRow>(
  columns: EditableGridColumn<TRow>[],
  isColumnEnabled: (column: EditableGridColumn<TRow>) => boolean = (column) => column.disabled !== true && column.readOnly !== true
): EditableGridColumn<TRow> | undefined {
  const editableColumns = getEditableGridInputColumns(columns, isColumnEnabled);

  return editableColumns[editableColumns.length - 1];
}

function getFirstRowError<TRow>(
  errors: EditableTransactionGridProps<TRow>['errors'],
  rowId: string
): string | undefined {
  const rowErrors = errors?.[rowId];
  if (!rowErrors) {
    return undefined;
  }

  return Object.values(rowErrors).find((error): error is string => Boolean(error));
}

function getRowColumnError<TRow>(
  errors: EditableTransactionGridProps<TRow>['errors'],
  rowId: string,
  columnId: string
): string | undefined {
  return errors?.[rowId]?.[columnId];
}

function getRowColumnWarning<TRow>(
  warnings: EditableTransactionGridProps<TRow>['warnings'],
  rowId: string,
  columnId: string
): string | undefined {
  return warnings?.[rowId]?.[columnId];
}

function getCellValidationDescriptionId(
  gridId: string,
  rowId: string,
  columnId: string,
  tone: EditableGridValidationTone = 'error'
): string {
  return `${gridId}-${rowId}-${columnId}-${tone}`;
}

function getValidationColumnLabel<TRow>(column: EditableGridColumn<TRow>): string {
  return column.label.replace(/[.:]+$/, '');
}

function formatValidationMessage(message: EditableGridRowValidationMessage): string {
  return `${message.columnLabel} - ${message.message}`;
}

export function resolveEditableGridColumns<TRow>(
  columns: EditableGridColumn<TRow>[],
  layoutColumns?: EditableGridLayoutColumn[]
): EditableGridColumn<TRow>[] {
  if (!layoutColumns || layoutColumns.length === 0) {
    return columns;
  }

  const columnMap = new Map(columns.map((column) => [column.id, column]));
  const usedColumnIds = new Set<string>();
  const arrangedColumns: EditableGridColumn<TRow>[] = layoutColumns.flatMap((layoutColumn) => {
    const column = columnMap.get(layoutColumn.key);
    if (!column || usedColumnIds.has(column.id)) {
      return [];
    }

    usedColumnIds.add(column.id);
    const isLocked = Boolean(column.locked || layoutColumn.locked);
    const isVisible = isLocked || layoutColumn.visible !== false || column.hideable === false;
    if (!isVisible) {
      return [];
    }

    return [{
      ...column,
      label: layoutColumn.label?.trim() || column.label,
      locked: isLocked,
    }];
  });

  columns.forEach((column) => {
    if (!usedColumnIds.has(column.id)) {
      arrangedColumns.push(column);
    }
  });

  return arrangedColumns;
}

export function getEditableGridUsableViewPresets(
  viewPresets?: EditableGridViewPreset[]
): EditableGridViewPreset[] {
  return viewPresets?.filter((preset) => !preset.hidden && !preset.disabled) ?? [];
}

export function resolveEditableGridActiveViewPreset(
  viewPresets: EditableGridViewPreset[],
  activeViewId?: string,
  defaultViewId?: string
): EditableGridViewPreset | undefined {
  if (viewPresets.length === 0) {
    return undefined;
  }

  const findPreset = (viewId?: string) => viewId ? viewPresets.find((preset) => preset.id === viewId) : undefined;

  return findPreset(activeViewId) ?? findPreset(defaultViewId) ?? viewPresets[0];
}

export function resolveEditableGridViewColumns<TRow>(
  columns: EditableGridColumn<TRow>[],
  activeViewPreset?: EditableGridViewPreset
): EditableGridColumn<TRow>[] {
  if (!activeViewPreset) {
    return columns;
  }

  const viewColumnIds = new Set(activeViewPreset.columnIds);
  if (viewColumnIds.size === 0) {
    return columns;
  }

  const viewColumns = columns.filter((column) => viewColumnIds.has(column.id));

  return viewColumns.length > 0 ? viewColumns : columns;
}

function buildOffsets<TRow>(
  columns: EditableGridColumn<TRow>[],
  side: 'left' | 'right'
): Record<string, number> {
  const offsets: Record<string, number> = {};
  const pinnedColumns = columns.filter((column) => column.pinned === side);
  const orderedColumns = side === 'right' ? [...pinnedColumns].reverse() : pinnedColumns;

  orderedColumns.reduce((offset, column) => {
    offsets[column.id] = offset;
    return offset + getColumnWidth(column);
  }, 0);

  return offsets;
}

const EditableTransactionGrid = <TRow,>({
  gridId,
  title,
  description,
  lineCountLabel,
  hideHeaderIdentity = false,
  summaryItems,
  attentionMessage,
  headerHelp,
  headerActions,
  primaryActionLabel = 'Add line',
  showInstructionalHint = false,
  selection,
  bulkActions = [],
  selectionColumnLabel = 'Select rows',
  rows,
  columns,
  rowId,
  errors,
  warnings,
  validationDisplay = 'cell-inline',
  maxRowValidationMessages = 2,
  onRowsChange,
  onAddRow,
  onMobileEditorClose,
  onDuplicateRow,
  onDeleteRow,
  isRowDeletable,
  isRowComplete,
  createRow,
  onIncompleteRow,
  footerAggregates,
  layoutColumns,
  viewPresets,
  activeViewId,
  defaultViewId,
  onViewChange,
  readOnly = false,
  emptyState,
  ariaLabel,
  mobileEditorTitle,
  getMobileRowSummary,
  mobileLayout,
  forceMobileLayout,
}: EditableTransactionGridProps<TRow>) => {
  const isPhoneViewport = useMediaQuery('(max-width: 640px)');
  const isTabletPortraitViewport = useMediaQuery('(max-width: 1024px) and (orientation: portrait)');
  const useMobileLayout = resolveEditableGridMobileLayout({
    forceMobileLayout,
    breakpoint: mobileLayout?.breakpoint,
    isPhoneViewport,
    isTabletPortraitViewport,
  });
  const mobilePresentation = mobileLayout?.presentation ?? 'cards';
  const shouldUseCompactInlineMobile = useMobileLayout && mobilePresentation === 'compact-inline';
  const shouldUseMobileEditorAccordions = useMobileLayout && mobileLayout?.editorPresentation === 'accordions';
  const [mobileEditingRowId, setMobileEditingRowId] = useState<string | null>(null);
  const [mobileAddedRowId, setMobileAddedRowId] = useState<string | null>(null);
  const [mobileExpandedRowId, setMobileExpandedRowId] = useState<string | null>(null);
  const [mobileFocusColumnId, setMobileFocusColumnId] = useState<string | null>(null);
  const [mobileEditorOpenGroupIds, setMobileEditorOpenGroupIds] = useState<string[]>([]);
  const [isMobileSelectionMode, setIsMobileSelectionMode] = useState(false);
  const cellControlRefs = useRef(new Map<string, EditableGridCellElement>());
  const lastSelectionAnchorIndexRef = useRef<number | null>(null);
  const mobileLongPressTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);

  const [uncontrolledActiveViewId, setUncontrolledActiveViewId] = useState<string | undefined>();

  const usableViewPresets = useMemo(
    () => getEditableGridUsableViewPresets(viewPresets),
    [viewPresets]
  );
  const resolvedActiveViewPreset = useMemo(
    () => resolveEditableGridActiveViewPreset(
      usableViewPresets,
      activeViewId ?? uncontrolledActiveViewId,
      defaultViewId
    ),
    [activeViewId, defaultViewId, uncontrolledActiveViewId, usableViewPresets]
  );
  const shouldUseViewPresets = usableViewPresets.length >= 2;
  const shouldShowViewTabs = shouldUseViewPresets && !shouldUseCompactInlineMobile;
  const layoutVisibleColumns = useMemo(
    () => resolveEditableGridColumns(columns, layoutColumns),
    [columns, layoutColumns]
  );
  const visibleColumns = useMemo(
    () => resolveEditableGridViewColumns(
      layoutVisibleColumns,
      shouldUseViewPresets ? resolvedActiveViewPreset : undefined
    ),
    [layoutVisibleColumns, resolvedActiveViewPreset, shouldUseViewPresets]
  );
  const editableColumns = useMemo(
    () => visibleColumns.filter((column) => column.kind !== 'actions'),
    [visibleColumns]
  );
  const layoutColumnById = useMemo(
    () => new Map(layoutVisibleColumns.map((column) => [column.id, column])),
    [layoutVisibleColumns]
  );
  const mobileValidationColumns = useMemo(
    () => layoutVisibleColumns.filter((column) => column.kind !== 'actions'),
    [layoutVisibleColumns]
  );
  const configuredMobileInlineColumnIds = useMemo(
    () => (mobileLayout?.inlineFieldIds ?? []).map((columnId) => String(columnId)),
    [mobileLayout?.inlineFieldIds]
  );
  const configuredMobileInlineColumnIdSet = useMemo(
    () => new Set(configuredMobileInlineColumnIds),
    [configuredMobileInlineColumnIds]
  );
  const baseMobileInlineColumns = useMemo(() => {
    const configuredColumns = configuredMobileInlineColumnIds
      .map((columnId) => layoutColumnById.get(columnId))
      .filter((column): column is EditableGridColumn<TRow> => column !== undefined && isEditableGridInputColumn(column));

    return configuredColumns.length > 0
      ? configuredColumns
      : editableColumns.filter(isEditableGridInputColumn);
  }, [configuredMobileInlineColumnIds, editableColumns, layoutColumnById]);
  const mobileProgressColumns = useMemo(() => {
    const progressGroup = mobileLayout?.fieldGroups?.find((group) => group.id === 'progress');
    const candidateColumns = progressGroup
      ? progressGroup.columnIds
        .map((columnId) => layoutColumnById.get(String(columnId)))
        .filter((column): column is EditableGridColumn<TRow> => column !== undefined)
      : layoutVisibleColumns;

    return candidateColumns.filter(
      (column) =>
        (column.kind === 'computed' || column.kind === 'status') &&
        !configuredMobileInlineColumnIdSet.has(column.id)
    );
  }, [configuredMobileInlineColumnIdSet, layoutColumnById, layoutVisibleColumns, mobileLayout?.fieldGroups]);
  const mobileEditorColumns = useMemo(
    () => (shouldUseMobileEditorAccordions ? layoutVisibleColumns : editableColumns)
      .filter((column) => column.kind !== 'actions'),
    [editableColumns, layoutVisibleColumns, shouldUseMobileEditorAccordions]
  );
  const mobileEditorGroups = useMemo(
    () => resolveEditableGridMobileFieldGroups(mobileEditorColumns, mobileLayout?.fieldGroups),
    [mobileEditorColumns, mobileLayout?.fieldGroups]
  );
  const selectionColumn = useMemo<EditableGridColumn<TRow> | null>(() => {
    if (!selection) {
      return null;
    }

    return {
      id: selectionColumnId,
      label: selectionColumnLabel,
      kind: 'actions',
      width: 46,
      minWidth: 46,
      locked: true,
      pinned: 'left',
      hideable: false,
    };
  }, [selection, selectionColumnLabel]);
  const tableColumns = useMemo(
    () => selectionColumn ? [selectionColumn, ...visibleColumns] : visibleColumns,
    [selectionColumn, visibleColumns]
  );
  const leftOffsets = useMemo(() => buildOffsets(tableColumns, 'left'), [tableColumns]);
  const rightOffsets = useMemo(() => buildOffsets(tableColumns, 'right'), [tableColumns]);
  const aggregateValues = useMemo(
    () => resolveFooterAggregates(rows, visibleColumns, footerAggregates),
    [footerAggregates, rows, visibleColumns]
  );
  const mobileEditingRow = rows.find((row) => rowId(row) === mobileEditingRowId);
  const mobileEditingRowIndex = mobileEditingRow ? rows.indexOf(mobileEditingRow) : -1;
  const isMobileEditingAddedRow = Boolean(mobileEditingRowId && mobileAddedRowId === mobileEditingRowId);
  const resolvedLineCountLabel = lineCountLabel ?? String(rows.length);
  const resolvedLineCountAriaLabel = `${rows.length} ${rows.length === 1 ? 'line' : 'lines'}`;
  const hasHeaderSummary = Boolean(summaryItems?.length || attentionMessage || description);
  const shouldUseRowValidationSummary = validationDisplay === 'row-summary';
  const resolvedMaxRowValidationMessages = Math.max(1, maxRowValidationMessages);

  const controlledSelectedRowIdSet = useMemo(
    () => new Set(selection?.selectedRowIds ?? []),
    [selection?.selectedRowIds]
  );
  const isSelectionEnabled = Boolean(selection);
  const canUseSelection = Boolean(selection && !readOnly);

  const isRowSelectable = (row: TRow, rowIndex: number) => {
    if (!selection || readOnly) {
      return false;
    }

    return selection.getRowSelectable?.(row, { row, rowId: rowId(row), rowIndex }) ?? true;
  };

  const selectableRowIds = rows
    .filter((row, index) => isRowSelectable(row, index))
    .map((row) => rowId(row));
  const selectableRowIdSet = new Set(selectableRowIds);
  const selectedRows = rows.filter((row, index) => controlledSelectedRowIdSet.has(rowId(row)) && isRowSelectable(row, index));
  const selectedRowIdsInOrder = selectedRows.map((row) => rowId(row));
  const selectedRowIdSet = new Set(selectedRowIdsInOrder);
  const selectedCount = selectedRows.length;
  const isMobileBulkSelectionActive = useMobileLayout && (isMobileSelectionMode || selectedCount > 0);
  const selectedSelectableCount = selectedRowIdsInOrder.filter((id) => selectableRowIdSet.has(id)).length;
  const areAllSelectableRowsSelected = selectableRowIds.length > 0 && selectedSelectableCount === selectableRowIds.length;
  const isSomeSelectableRowSelected = selectedSelectableCount > 0 && !areAllSelectableRowsSelected;

  useEffect(() => {
    if (!mobileExpandedRowId || !mobileFocusColumnId) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      const element = cellControlRefs.current.get(`${mobileExpandedRowId}:${mobileFocusColumnId}`);
      if (element && !element.disabled) {
        element.focus();
        element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      setMobileFocusColumnId(null);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [mobileExpandedRowId, mobileFocusColumnId, rows]);

  useEffect(() => {
    if (!mobileEditingRow || !shouldUseMobileEditorAccordions || mobileEditorGroups.length === 0) {
      setMobileEditorOpenGroupIds([]);
      return;
    }

    setMobileEditorOpenGroupIds(getInitialMobileEditorOpenGroupIds(mobileEditingRow, mobileEditingRowIndex));
  }, [mobileEditingRowId, shouldUseMobileEditorAccordions, mobileEditorGroups]);

  const toggleMobileEditorGroup = (groupId: string) => {
    setMobileEditorOpenGroupIds((currentGroupIds) => (
      currentGroupIds.includes(groupId) ? [] : [groupId]
    ));
  };
  const changeSelection = (nextIds: string[], reason: 'row' | 'range' | 'all' | 'clear' | 'external') => {
    if (!selection || readOnly) {
      return;
    }

    const nextIdSet = new Set(nextIds);
    const normalizedIds = rows
      .map((row) => rowId(row))
      .filter((id, index) => nextIdSet.has(id) && isRowSelectable(rows[index], index));

    selection.onSelectionChange(normalizedIds, { reason });

    if (normalizedIds.length === 0) {
      setIsMobileSelectionMode(false);
    }
  };

  const clearSelection = () => changeSelection([], 'clear');

  const bulkActionContext: EditableGridBulkActionContext<TRow> = {
    selectedRowIds: selectedRowIdsInOrder,
    selectedRows,
    clearSelection,
  };

  const visibleBulkActions = bulkActions.filter((action) => !resolveBulkActionFlag(action.hidden, bulkActionContext));

  const handleSelectAllRows = (checked: boolean) => {
    lastSelectionAnchorIndexRef.current = checked && selectableRowIds.length > 0 ? 0 : null;
    changeSelection(checked ? selectableRowIds : [], 'all');
  };

  const handleRowSelectionChange = (row: TRow, rowIndex: number, checked: boolean, shiftKey: boolean) => {
    if (!isRowSelectable(row, rowIndex)) {
      return;
    }

    const currentIds = new Set(selectedRowIdsInOrder);
    let reason: 'row' | 'range' = 'row';

    if (shiftKey && lastSelectionAnchorIndexRef.current !== null) {
      const startIndex = Math.min(lastSelectionAnchorIndexRef.current, rowIndex);
      const endIndex = Math.max(lastSelectionAnchorIndexRef.current, rowIndex);
      rows.slice(startIndex, endIndex + 1).forEach((rangeRow, rangeOffset) => {
        const absoluteIndex = startIndex + rangeOffset;
        if (!isRowSelectable(rangeRow, absoluteIndex)) {
          return;
        }

        const rangeRowId = rowId(rangeRow);
        if (checked) {
          currentIds.add(rangeRowId);
        } else {
          currentIds.delete(rangeRowId);
        }
      });
      reason = 'range';
    } else if (checked) {
      currentIds.add(rowId(row));
    } else {
      currentIds.delete(rowId(row));
    }

    lastSelectionAnchorIndexRef.current = rowIndex;
    changeSelection(Array.from(currentIds), reason);
  };

  const handleMobileLongPressStart = (row: TRow, rowIndex: number) => {
    if (!canUseSelection || !isRowSelectable(row, rowIndex)) {
      return;
    }

    if (mobileLongPressTimerRef.current) {
      window.clearTimeout(mobileLongPressTimerRef.current);
    }

    mobileLongPressTimerRef.current = window.setTimeout(() => {
      setIsMobileSelectionMode(true);
      handleRowSelectionChange(row, rowIndex, true, false);
    }, 450);
  };

  const cancelMobileLongPress = () => {
    if (mobileLongPressTimerRef.current) {
      window.clearTimeout(mobileLongPressTimerRef.current);
      mobileLongPressTimerRef.current = null;
    }
  };

  const setSelectAllCheckboxRef = (element: HTMLInputElement | null) => {
    if (element) {
      element.indeterminate = isSomeSelectableRowSelected;
    }
  };

  const updateRow = (targetRowId: string, updater: (row: TRow) => TRow) => {
    if (!onRowsChange) {
      return;
    }

    onRowsChange(rows.map((row) => (rowId(row) === targetRowId ? updater(row) : row)));
  };

  const openMobileEditorForAddedRow = (addResult: EditableGridAddRowResult) => {
    const addedRowId = resolveEditableGridAddedRowId(addResult);
    if (!useMobileLayout || !addedRowId) {
      return;
    }

    setIsMobileSelectionMode(false);
    setMobileExpandedRowId(null);
    setMobileAddedRowId(addedRowId);
    setMobileEditingRowId(addedRowId);
  };

  const handleAddRow = () => {
    if (readOnly) {
      return;
    }

    if (onAddRow) {
      openMobileEditorForAddedRow(onAddRow({ source: useMobileLayout ? 'mobile' : 'desktop' }));
      return;
    }

    if (createRow && onRowsChange) {
      const nextRow = createRow(rows.length + 1);
      onRowsChange([...rows, nextRow]);
      openMobileEditorForAddedRow(rowId(nextRow));
    }
  };

  const closeMobileEditor = () => {
    if (mobileEditingRow) {
      onMobileEditorClose?.(rowId(mobileEditingRow), mobileEditingRow, mobileEditingRowIndex);
    }

    setMobileEditingRowId(null);
    setMobileAddedRowId(null);
    setMobileEditorOpenGroupIds([]);
  };

  const renderBulkToolbar = (variant: 'desktop' | 'mobile' = 'desktop') => {
    if (!isSelectionEnabled || readOnly || selectedCount === 0) {
      return null;
    }

    return (
      <div
        className={cn(
          'editable-transaction-grid__bulk-toolbar',
          variant === 'mobile' && 'editable-transaction-grid__bulk-toolbar--mobile'
        )}
        role="toolbar"
        aria-label={`${selectedCount} selected rows`}
      >
        <span className="editable-transaction-grid__bulk-count">
          {selectedCount} selected
        </span>
        <div className="editable-transaction-grid__bulk-actions">
          {visibleBulkActions.map((action) => {
            const isDisabled = resolveBulkActionFlag(action.disabled, bulkActionContext);

            return (
              <button
                key={action.id}
                type="button"
                className={cn(
                  'editable-transaction-grid__bulk-action',
                  action.tone === 'primary' && 'editable-transaction-grid__bulk-action--primary',
                  action.tone === 'danger' && 'editable-transaction-grid__bulk-action--danger'
                )}
                disabled={isDisabled}
                onClick={() => action.onAction(bulkActionContext)}
              >
                {action.icon}
                <span>{action.label}</span>
              </button>
            );
          })}
          <button type="button" className="editable-transaction-grid__bulk-action" onClick={clearSelection}>
            Clear
          </button>
        </div>
      </div>
    );
  };

  const renderHeaderSelectedCount = () => {
    if (!isSelectionEnabled || readOnly || selectedCount === 0 || useMobileLayout) {
      return null;
    }

    return (
      <span className="editable-transaction-grid__header-selected-count">
        {selectedCount} selected
      </span>
    );
  };

  const renderHeaderBulkActions = () => {
    if (!isSelectionEnabled || readOnly || selectedCount === 0 || useMobileLayout) {
      return null;
    }

    return (
      <div
        className="editable-transaction-grid__header-selection-actions"
        role="toolbar"
        aria-label={`${selectedCount} selected rows`}
      >
        {visibleBulkActions.map((action) => {
          const isDisabled = resolveBulkActionFlag(action.disabled, bulkActionContext);

          return (
            <button
              key={action.id}
              type="button"
              className={cn(
                'btn btn--outline editable-transaction-grid__header-bulk-action',
                action.icon && 'btn--icon-left',
                action.tone === 'danger' && 'editable-transaction-grid__header-bulk-action--danger'
              )}
              disabled={isDisabled}
              onClick={() => action.onAction(bulkActionContext)}
            >
              {action.icon}
              <span>{action.label}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const shouldUseStickyMobileAddAction = Boolean(mobileLayout?.stickyAddAction);
  const shouldHideHeaderAddAction = useMobileLayout && shouldUseStickyMobileAddAction;
  const shouldShowStickyMobileAddAction =
    shouldHideHeaderAddAction && !readOnly && !isMobileBulkSelectionActive && !mobileEditingRow;
  const mobileStickyActionOffsetStyle = mobileLayout?.stickyActionOffset
    ? ({ '--editable-transaction-grid-mobile-sticky-offset': mobileLayout.stickyActionOffset } as React.CSSProperties)
    : undefined;

  const renderStickyMobileAddAction = (placement: 'sticky' | 'compact-footer' = 'sticky') => {
    if (!shouldShowStickyMobileAddAction) {
      return null;
    }

    const isCompactFooter = placement === 'compact-footer';

    return (
      <div
        className={cn(
          'editable-transaction-grid__mobile-sticky-action',
          isCompactFooter && 'editable-transaction-grid__compact-mobile-add-action'
        )}
        style={isCompactFooter ? undefined : mobileStickyActionOffsetStyle}
      >
        <button
          type="button"
          onClick={handleAddRow}
          className="btn btn--outline btn--icon-left editable-transaction-grid__mobile-sticky-add-button"
        >
          <Plus size={14} aria-hidden="true" />
          {primaryActionLabel}
        </button>
      </div>
    );
  };

  const handleViewPresetChange = (viewId: string) => {
    if (viewId === resolvedActiveViewPreset?.id) {
      return;
    }

    if (activeViewId === undefined) {
      setUncontrolledActiveViewId(viewId);
    }

    onViewChange?.(viewId);
  };

  const renderViewPresetTabs = () => {
    if (!shouldShowViewTabs) {
      return null;
    }

    return (
      <div className="editable-transaction-grid__view-tabs" role="tablist" aria-label={`${title} grid views`}>
        {usableViewPresets.map((preset) => {
          const isActive = preset.id === resolvedActiveViewPreset?.id;

          return (
            <button
              key={preset.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={cn(
                'editable-transaction-grid__view-tab',
                isActive && 'editable-transaction-grid__view-tab--active'
              )}
              title={preset.description}
              onClick={() => handleViewPresetChange(preset.id)}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    );
  };

  const renderSelectionHeaderCell = (column: EditableGridColumn<TRow>) => {
    const style = {
      width: `${getColumnWidth(column)}px`,
      minWidth: `${getColumnWidth(column)}px`,
      left: `${leftOffsets[column.id]}px`,
    };

    return (
      <th
        key={column.id}
        scope="col"
        className="editable-transaction-grid__cell editable-transaction-grid__cell--selection editable-transaction-grid__cell--pinned-left"
        style={style}
      >
        <input
          ref={setSelectAllCheckboxRef}
          type="checkbox"
          className="editable-transaction-grid__selection-checkbox"
          aria-label={selection?.ariaLabel ?? selectionColumnLabel}
          checked={areAllSelectableRowsSelected}
          disabled={!canUseSelection || selectableRowIds.length === 0}
          onChange={(event) => handleSelectAllRows(event.target.checked)}
        />
      </th>
    );
  };

  const renderSelectionCell = (column: EditableGridColumn<TRow>, row: TRow, rowIndex: number) => {
    const id = rowId(row);
    const selectable = isRowSelectable(row, rowIndex);
    const style = {
      width: `${getColumnWidth(column)}px`,
      minWidth: `${getColumnWidth(column)}px`,
      left: `${leftOffsets[column.id]}px`,
    };

    return (
      <td
        key={column.id}
        className="editable-transaction-grid__body-cell editable-transaction-grid__body-cell--selection editable-transaction-grid__cell--pinned-left"
        style={style}
      >
        <input
          type="checkbox"
          className="editable-transaction-grid__selection-checkbox"
          aria-label={`Select line ${rowIndex + 1}`}
          checked={selectedRowIdSet.has(id)}
          disabled={!canUseSelection || !selectable}
          onChange={(event) => {
            const nativeEvent = event.nativeEvent;
            handleRowSelectionChange(row, rowIndex, event.target.checked, nativeEvent instanceof MouseEvent && nativeEvent.shiftKey);
          }}
        />
      </td>
    );
  };

  const renderActions = (row: TRow, rowIndex: number) => {
    const id = rowId(row);
    const isDeletable = isRowDeletable?.(row, { row, rowId: id, rowIndex }) ?? true;

    return (
      <div className="editable-transaction-grid__row-actions">
        {onDuplicateRow && (
          <Tooltip title="Duplicate line" arrow placement="top">
            <button
              type="button"
              onClick={() => onDuplicateRow(id, row, rowIndex)}
              className="editable-transaction-grid__icon-action"
              aria-label={`Duplicate line ${rowIndex + 1}`}
              disabled={readOnly}
            >
              <Copy size={14} aria-hidden="true" />
            </button>
          </Tooltip>
        )}
        {onDeleteRow && (
          <Tooltip title={isDeletable ? 'Delete line' : 'This part is mandatory for the recall and cannot be removed'} arrow placement="top">
            <button
              type="button"
              onClick={() => onDeleteRow(id, row, rowIndex)}
              className="editable-transaction-grid__icon-action editable-transaction-grid__delete"
              aria-label={`Delete line ${rowIndex + 1}`}
              disabled={readOnly || !isDeletable}
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          </Tooltip>
        )}
      </div>
    );
  };

  const buildCellContext = (
    row: TRow,
    rowIndex: number,
    column: EditableGridColumn<TRow>,
    error?: string,
    warning?: string
  ): EditableGridColumnContext<TRow> => {
    const id = rowId(row);
    const baseContext = {
      gridId,
      row,
      rowId: id,
      rowIndex,
      column,
      error,
      warning,
      readOnly: false,
      disabled: false,
    };
    const columnReadOnly = readOnly || resolveFlag(column.readOnly, row, baseContext);
    const columnDisabled = columnReadOnly || resolveFlag(column.disabled, row, {
      ...baseContext,
      readOnly: columnReadOnly,
    });

    return {
      ...baseContext,
      readOnly: columnReadOnly,
      disabled: columnDisabled,
    };
  };

  const getResolvedColumnError = (
    row: TRow,
    rowIndex: number,
    column: EditableGridColumn<TRow>
  ): string | undefined => {
    const id = rowId(row);
    const externalError = getRowColumnError(errors, id, column.id);
    if (externalError) {
      return externalError;
    }

    if (!column.validate) {
      return undefined;
    }

    const context = buildCellContext(row, rowIndex, column);
    return column.validate(row, getColumnValue(column, row), context);
  };

  const getResolvedColumnWarning = (
    row: TRow,
    _rowIndex: number,
    column: EditableGridColumn<TRow>
  ): string | undefined => getRowColumnWarning(warnings, rowId(row), column.id);

  const getRowValidationMessages = (
    row: TRow,
    rowIndex: number,
    sourceColumns: EditableGridColumn<TRow>[] = visibleColumns
  ): EditableGridRowValidationMessage[] => {
    const messages: EditableGridRowValidationMessage[] = [];

    sourceColumns.forEach((column) => {
      if (column.kind === 'actions') {
        return;
      }

      const columnLabel = getValidationColumnLabel(column);
      const error = getResolvedColumnError(row, rowIndex, column);
      if (error) {
        messages.push({ columnId: column.id, columnLabel, message: error, tone: 'error' });
        return;
      }

      const warning = getResolvedColumnWarning(row, rowIndex, column);
      if (warning) {
        messages.push({ columnId: column.id, columnLabel, message: warning, tone: 'warning' });
      }
    });

    return messages;
  };

  const getFirstMobileEditorErrorGroupId = (row: TRow, rowIndex: number): string | undefined =>
    mobileEditorGroups.find((group) =>
      group.columns.some((column) => Boolean(getResolvedColumnError(row, rowIndex, column)))
    )?.id;

  const getFirstMobileEditorIncompleteRequiredGroupId = (row: TRow, rowIndex: number): string | undefined =>
    mobileEditorGroups.find((group) =>
      group.columns.some((column) => {
        const context = buildCellContext(row, rowIndex, column);
        return resolveFlag(column.required, row, context) && !getFormattedValue(column, row, context).trim();
      })
    )?.id;

  const getInitialMobileEditorOpenGroupIds = (row: TRow, rowIndex: number) =>
    resolveEditableGridMobileEditorOpenGroupIds({
      groupIds: mobileEditorGroups.map((group) => group.id),
      isNewRow: Boolean(mobileAddedRowId && mobileAddedRowId === rowId(row)),
      firstErrorGroupId: getFirstMobileEditorErrorGroupId(row, rowIndex),
      newRowOpenGroupIds: mobileLayout?.editorAccordionDefaults?.newRowOpenGroupIds,
      existingRowOpenGroupIds: mobileLayout?.editorAccordionDefaults?.existingRowOpenGroupIds,
      fallbackGroupId: mobileEditorGroups[0]?.id,
    });

  const getLastEditableColumn = (row: TRow, rowIndex: number) =>
    getLastEditableGridColumn(visibleColumns, (candidate) => {
      const candidateContext = buildCellContext(row, rowIndex, candidate);
      return !candidateContext.disabled && !candidateContext.readOnly;
    });

  const isLastEditableColumn = (column: EditableGridColumn<TRow>, row: TRow, rowIndex: number) =>
    getLastEditableColumn(row, rowIndex)?.id === column.id;

  const getRowEditableColumns = (row: TRow, rowIndex: number) =>
    getEditableGridInputColumns(visibleColumns, (candidate) => {
      const candidateContext = buildCellContext(row, rowIndex, candidate);
      return !candidateContext.disabled && !candidateContext.readOnly;
    });

  const focusEditableCell = (row: TRow, column: EditableGridColumn<TRow>) => {
    const element = cellControlRefs.current.get(`${rowId(row)}:${column.id}`);

    if (!element || element.disabled) {
      return;
    }

    element.focus();
    element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const getNextEditableCell = (row: TRow, rowIndex: number, column: EditableGridColumn<TRow>) => {
    const editableColumns = getRowEditableColumns(row, rowIndex);
    const currentColumnIndex = editableColumns.findIndex((candidate) => candidate.id === column.id);

    if (currentColumnIndex >= 0 && currentColumnIndex < editableColumns.length - 1) {
      return { row, column: editableColumns[currentColumnIndex + 1] };
    }

    for (let nextRowIndex = rowIndex + 1; nextRowIndex < rows.length; nextRowIndex += 1) {
      const nextRow = rows[nextRowIndex];
      const [firstEditableColumn] = getRowEditableColumns(nextRow, nextRowIndex);

      if (firstEditableColumn) {
        return { row: nextRow, column: firstEditableColumn };
      }
    }

    return undefined;
  };

  const handleEditableCellTab = (
    event: GridKeyboardEventLike,
    row: TRow,
    rowIndex: number,
    column: EditableGridColumn<TRow>
  ) => {
    if (event.defaultPrevented || event.key !== 'Tab' || event.shiftKey) {
      return;
    }

    const nextEditableCell = getNextEditableCell(row, rowIndex, column);

    if (nextEditableCell) {
      event.preventDefault();
      window.setTimeout(() => focusEditableCell(nextEditableCell.row, nextEditableCell.column), 0);
      return;
    }

    if (isLastEditableColumn(column, row, rowIndex)) {
      handleRowBoundaryTab(event, row, rowIndex);
    }
  };

  const renderCellControl = (
    column: EditableGridColumn<TRow>,
    row: TRow,
    rowIndex: number,
    variant: 'table' | 'mobile'
  ) => {
    const id = rowId(row);
    const error = getResolvedColumnError(row, rowIndex, column);
    const warning = error ? undefined : getResolvedColumnWarning(row, rowIndex, column);
    const context = buildCellContext(row, rowIndex, column, error, warning);
    const value = getFormattedValue(column, row, context);
    const validationDescriptionId = error
      ? getCellValidationDescriptionId(gridId, id, column.id, 'error')
      : warning
        ? getCellValidationDescriptionId(gridId, id, column.id, 'warning')
        : undefined;
    const className = cn(
      'editable-transaction-grid__control',
      column.kind === 'number' && 'editable-transaction-grid__control--number',
      warning && 'editable-transaction-grid__control--warning',
      getColumnAlignmentClass(column, 'control'),
      (context.readOnly || column.kind === 'computed' || column.kind === 'status') && 'editable-transaction-grid__control--readonly',
      variant === 'mobile' && 'editable-transaction-grid__control--mobile',
      column.className
    );
    let currentControlElement: EditableGridCellElement | null = null;
    const handleNativeControlKeyDown = (nativeEvent: Event) => {
      if (!(nativeEvent instanceof KeyboardEvent)) {
        return;
      }

      const target = nativeEvent.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }

      handleEditableCellTab(nativeEvent, row, rowIndex, column);
    };
    const setControlRef = (element: EditableGridCellElement | null) => {
      if (currentControlElement) {
        currentControlElement.removeEventListener('keydown', handleNativeControlKeyDown, true);
      }

      currentControlElement = element;

      if (element) {
        cellControlRefs.current.set(`${id}:${column.id}`, element);
      } else {
        cellControlRefs.current.delete(`${id}:${column.id}`);
      }

      column.inputRef?.(row, element, context);

      if (element && !context.disabled && !context.readOnly) {
        element.addEventListener('keydown', handleNativeControlKeyDown, true);
      }
    };
    const handleControlKeyDownCapture = (event: React.KeyboardEvent<EditableGridCellElement>) => {
      handleEditableCellTab(event, row, rowIndex, column);
    };

    if (column.kind === 'actions') {
      return renderActions(row, rowIndex);
    }

    if (column.renderDisplay && (context.readOnly || column.kind === 'computed' || column.kind === 'status')) {
      return (
        <div className={cn('editable-transaction-grid__display-cell', getColumnAlignmentClass(column, 'display-cell'))}>
          {column.renderDisplay(row, context)}
        </div>
      );
    }

    if (column.kind === 'status' || column.kind === 'computed') {
      return (
        <Input
          value={value}
          readOnly
          disabled
          className={className}
          aria-describedby={validationDescriptionId}
        />
      );
    }

    if (column.kind === 'select' || column.kind === 'lookup') {
      const options = typeof column.options === 'function' ? column.options(row, context) : column.options;

      if (variant === 'mobile' && column.kind === 'select' && column.mobileControlPresentation === 'segmented') {
        const choiceOptions = (options ?? []).filter((option) => option.value !== '');
        const selectedChoiceIndex = choiceOptions.findIndex((option) => option.value === value);
        const fallbackRefIndex = selectedChoiceIndex >= 0 ? selectedChoiceIndex : 0;

        return (
          <div
            role="radiogroup"
            aria-label={column.label}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={validationDescriptionId}
            className={cn(
              'editable-transaction-grid__mobile-choice-control',
              error && 'editable-transaction-grid__mobile-choice-control--error',
              warning && 'editable-transaction-grid__mobile-choice-control--warning',
              context.disabled && 'editable-transaction-grid__mobile-choice-control--disabled'
            )}
          >
            {choiceOptions.map((option, optionIndex) => {
              const selected = option.value === value;
              const disabled = context.disabled || option.disabled;

              return (
                <button
                  key={option.value}
                  ref={optionIndex === fallbackRefIndex ? setControlRef : undefined}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={cn(
                    'editable-transaction-grid__mobile-choice-option',
                    selected && 'editable-transaction-grid__mobile-choice-option--selected'
                  )}
                  disabled={disabled}
                  data-tour={optionIndex === fallbackRefIndex ? resolveDataTour(column, row, rowIndex) : undefined}
                  onClick={() => {
                    if (disabled) {
                      return;
                    }

                    handleCellChange(column, row, option.value, context);
                  }}
                  onBlur={() => column.onBlur?.(row, context)}
                  onKeyDownCapture={handleControlKeyDownCapture}
                  onKeyDown={(event) => handleCellKeyDown(event, column, row, rowIndex, context)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        );
      }

      return (
        <Select
          ref={setControlRef}
          value={value}
          error={error}
          disabled={context.disabled}
          mobileLookup={column.kind === 'lookup' || column.mobileLookup}
          lookupTitle={resolveText(column.lookupTitle, row, context)}
          searchPlaceholder={resolveText(column.searchPlaceholder, row, context)}
          searchable={column.searchable}
          aria-describedby={validationDescriptionId}
          data-tour={resolveDataTour(column, row, rowIndex)}
          options={options}
          onChange={(event) => handleCellChange(column, row, event.target.value, context)}
          onBlur={() => column.onBlur?.(row, context)}
          onKeyDownCapture={handleControlKeyDownCapture}
          onKeyDown={(event) => handleCellKeyDown(event, column, row, rowIndex, context)}
          className={className}
        />
      );
    }

    if (column.kind === 'remarks' && variant === 'mobile') {
      return (
        <Textarea
          ref={setControlRef}
          value={value}
          error={error}
          maxLength={column.maxLength}
          placeholder={resolveText(column.placeholder, row, context)}
          readOnly={context.readOnly}
          disabled={context.disabled}
          aria-describedby={validationDescriptionId}
          data-tour={resolveDataTour(column, row, rowIndex)}
          onChange={(event) => handleCellChange(column, row, event.target.value, context)}
          onBlur={() => column.onBlur?.(row, context)}
          onKeyDownCapture={handleControlKeyDownCapture}
          onKeyDown={(event) => handleCellKeyDown(event, column, row, rowIndex, context)}
          className={cn(className, 'editable-transaction-grid__textarea')}
        />
      );
    }

    return (
      <Input
        ref={setControlRef}
        value={value}
        type={column.kind === 'date' ? (column.dateInputType ?? 'date') : 'text'}
        error={error}
        maxLength={column.maxLength}
        inputMode={column.kind === 'number' ? column.inputMode ?? 'decimal' : column.inputMode}
        placeholder={resolveText(column.placeholder, row, context)}
        readOnly={context.readOnly}
        disabled={context.disabled}
        aria-describedby={validationDescriptionId}
        data-tour={resolveDataTour(column, row, rowIndex)}
        onChange={(event) => handleCellChange(column, row, event.target.value, context)}
        onBlur={() => column.onBlur?.(row, context)}
        onKeyDownCapture={handleControlKeyDownCapture}
        onKeyDown={(event) => handleCellKeyDown(event, column, row, rowIndex, context)}
        className={className}
      />
    );
  };

  const handleCellChange = (
    column: EditableGridColumn<TRow>,
    row: TRow,
    value: string,
    context: EditableGridColumnContext<TRow>
  ) => {
    if (context.disabled) {
      return;
    }

    const nextValue = column.parse?.(value, row, context) ?? value;

    if (column.onChange) {
      column.onChange(row, nextValue, context);
      return;
    }

    if (column.setValue) {
      updateRow(context.rowId, (currentRow) => column.setValue?.(currentRow, nextValue, context) ?? currentRow);
    }
  };

  const handleRowBoundaryTab = useCallback((
    event: GridKeyboardEventLike,
    row: TRow,
    rowIndex: number
  ) => {
    if (event.defaultPrevented || event.key !== 'Tab' || event.shiftKey || !onAddRow || !isRowComplete) {
      return;
    }

    handleGridLastCellTab({
      event,
      line: row,
      lineIndex: rowIndex,
      lines: rows,
      canAddLine: !readOnly,
      isLineComplete: isRowComplete,
      onAddLine: () => onAddRow({ source: 'desktop' }),
      onIncompleteLine: onIncompleteRow,
    });
  }, [isRowComplete, onAddRow, onIncompleteRow, readOnly, rows]);

  const handleCellKeyDown = (
    event: React.KeyboardEvent<EditableGridCellElement>,
    column: EditableGridColumn<TRow>,
    row: TRow,
    rowIndex: number,
    context: EditableGridColumnContext<TRow>
  ) => {
    column.onKeyDown?.(event, row, context);
    if (event.defaultPrevented) {
      return;
    }

    handleEditableCellTab(event, row, rowIndex, column);
  };

  const renderError = (row: TRow, rowIndex: number, column: EditableGridColumn<TRow>) => {
    const id = rowId(row);
    const error = getResolvedColumnError(row, rowIndex, column);
    if (!error) {
      return null;
    }

    return (
      <p id={getCellValidationDescriptionId(gridId, id, column.id, 'error')} className="editable-transaction-grid__error">
        {error}
      </p>
    );
  };

  const renderWarning = (row: TRow, rowIndex: number, column: EditableGridColumn<TRow>) => {
    const id = rowId(row);
    const warning = getResolvedColumnWarning(row, rowIndex, column);
    if (!warning || getResolvedColumnError(row, rowIndex, column)) {
      return null;
    }

    return (
      <p id={getCellValidationDescriptionId(gridId, id, column.id, 'warning')} className="editable-transaction-grid__error editable-transaction-grid__error--warning">
        {warning}
      </p>
    );
  };

  const renderValidationDescriptionNodes = (
    row: TRow,
    messages: EditableGridRowValidationMessage[]
  ) => {
    const id = rowId(row);

    return messages.map((message) => (
      <span
        key={`${message.columnId}-${message.tone}`}
        id={getCellValidationDescriptionId(gridId, id, message.columnId, message.tone)}
        className="sr-only"
      >
        {formatValidationMessage(message)}
      </span>
    ));
  };

  const renderRowValidationSummary = (
    row: TRow,
    messages: EditableGridRowValidationMessage[]
  ) => {
    if (messages.length === 0) {
      return null;
    }

    const visibleMessages = messages.slice(0, resolvedMaxRowValidationMessages);
    const hiddenCount = Math.max(0, messages.length - visibleMessages.length);
    const tone = messages.some((message) => message.tone === 'error') ? 'error' : 'warning';

    return (
      <tr className="editable-transaction-grid__validation-row">
        <td
          colSpan={tableColumns.length}
          className={cn(
            'editable-transaction-grid__validation-cell',
            tone === 'error'
              ? 'editable-transaction-grid__validation-cell--error'
              : 'editable-transaction-grid__validation-cell--warning'
          )}
        >
          <div className="editable-transaction-grid__validation-content">
            {visibleMessages.map((message) => (
              <span key={`${message.columnId}-${message.tone}`} className="editable-transaction-grid__validation-message">
                {formatValidationMessage(message)}
              </span>
            ))}
            {hiddenCount > 0 && (
              <span className="editable-transaction-grid__validation-message">+{hiddenCount} more</span>
            )}
            <span className="sr-only">
              {messages.map(formatValidationMessage).join(' ')}
            </span>
            {renderValidationDescriptionNodes(row, messages)}
          </div>
        </td>
      </tr>
    );
  };

  const renderTableCell = (column: EditableGridColumn<TRow>, row: TRow, rowIndex: number) => {
    if (column.id === selectionColumnId) {
      return renderSelectionCell(column, row, rowIndex);
    }

    const error = getResolvedColumnError(row, rowIndex, column);
    const warning = error ? undefined : getResolvedColumnWarning(row, rowIndex, column);
    const isNumberColumn = column.kind === 'number';
    const pinState = column.pinned;
    const style =
      pinState === 'left'
        ? { width: `${getColumnWidth(column)}px`, minWidth: `${getColumnWidth(column)}px`, left: `${leftOffsets[column.id]}px` }
        : pinState === 'right'
          ? { width: `${getColumnWidth(column)}px`, minWidth: `${getColumnWidth(column)}px`, right: `${rightOffsets[column.id]}px` }
          : { width: `${getColumnWidth(column)}px`, minWidth: `${getColumnWidth(column)}px` };

    return (
      <td
        key={column.id}
        className={cn(
          'editable-transaction-grid__body-cell',
          column.kind === 'actions' && 'editable-transaction-grid__body-cell--action',
          isNumberColumn && 'editable-transaction-grid__body-cell--number',
          getColumnAlignmentClass(column, 'body-cell'),
          error && 'editable-transaction-grid__body-cell--error',
          warning && 'editable-transaction-grid__body-cell--warning',
          pinState === 'left' && 'editable-transaction-grid__cell--pinned-left',
          pinState === 'right' && 'editable-transaction-grid__cell--pinned-right'
        )}
        style={style}
      >
        {renderCellControl(column, row, rowIndex, 'table')}
        {!shouldUseRowValidationSummary && (error || warning) && (
          <div className="editable-transaction-grid__meta-row">
            {error ? renderError(row, rowIndex, column) : renderWarning(row, rowIndex, column)}
          </div>
        )}
      </td>
    );
  };

  const renderMobileSummary = (row: TRow, rowIndex: number): EditableGridMobileSummary => {
    const id = rowId(row);
    const firstValidationError = getRowValidationMessages(row, rowIndex, mobileValidationColumns)
      .find((message) => message.tone === 'error')?.message;
    const firstError = firstValidationError ?? getFirstRowError(errors, id);
    if (getMobileRowSummary) {
      return getMobileRowSummary(row, { rowId: id, rowIndex, firstError });
    }

    const prioritizedColumns = [...editableColumns]
      .sort((left, right) => (left.mobilePriority ?? 99) - (right.mobilePriority ?? 99))
      .slice(0, 4);
    const [titleColumn, subtitleColumn, ...metricColumns] = prioritizedColumns;
    const titleContext = titleColumn ? buildCellContext(row, rowIndex, titleColumn) : undefined;

    return {
      title: titleColumn && titleContext ? getFormattedValue(titleColumn, row, titleContext) || `Line ${rowIndex + 1}` : `Line ${rowIndex + 1}`,
      subtitle: subtitleColumn ? getFormattedValue(subtitleColumn, row, buildCellContext(row, rowIndex, subtitleColumn)) : undefined,
      detail: firstError,
      metrics: metricColumns.map((column) => ({
        label: column.label,
        value: getFormattedValue(column, row, buildCellContext(row, rowIndex, column)),
      })),
    };
  };

  const getMobileIssueSummaryItems = (): EditableGridMobileIssueSummaryItem<TRow>[] => {
    const issueMap = new Map<string, EditableGridMobileIssueSummaryItem<TRow>>();

    rows.forEach((row, rowIndex) => {
      getRowValidationMessages(row, rowIndex, mobileValidationColumns).forEach((message) => {
        const key = `${message.tone}:${message.columnId}:${message.message}`;
        const existingIssue = issueMap.get(key);

        if (existingIssue) {
          existingIssue.rowCount += 1;
          existingIssue.rowIds.push(rowId(row));
          existingIssue.rows.push(row);
          return;
        }

        issueMap.set(key, {
          ...message,
          key,
          rowCount: 1,
          rowIds: [rowId(row)],
          rows: [row],
          firstRow: row,
          firstRowIndex: rowIndex,
        });
      });
    });

    return Array.from(issueMap.values());
  };

  const renderCompactMobileIssueSummary = () => {
    if (!mobileLayout?.showIssueSummary) {
      return null;
    }

    const issues = getMobileIssueSummaryItems();
    if (issues.length === 0) {
      return null;
    }

    return (
      <div className="editable-transaction-grid__compact-mobile-issues" aria-label="Line issues">
        {issues.map((issue) => (
          <button
            key={issue.key}
            type="button"
            className={cn(
              'editable-transaction-grid__compact-mobile-issue',
              issue.tone === 'warning' && 'editable-transaction-grid__compact-mobile-issue--warning'
            )}
            onClick={() => {
              const firstRowId = issue.rowIds[0];
              setMobileExpandedRowId(firstRowId);
              setMobileFocusColumnId(issue.columnId);
            }}
          >
            <span className="editable-transaction-grid__compact-mobile-issue-dot" aria-hidden="true" />
            <span className="editable-transaction-grid__compact-mobile-issue-copy">
              <span className="editable-transaction-grid__compact-mobile-issue-title">{issue.message}</span>
              <span className="editable-transaction-grid__compact-mobile-issue-meta">
                {issue.rowCount} {issue.rowCount === 1 ? 'line' : 'lines'} - {issue.columnLabel}
              </span>
            </span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
        ))}
      </div>
    );
  };

  const renderCompactMobileSelectionControls = () => {
    if (!canUseSelection || !isMobileBulkSelectionActive) {
      return null;
    }

    return (
      <div className="editable-transaction-grid__compact-mobile-selection-bar">
        <span>{selectedCount} selected</span>
        <button type="button" onClick={clearSelection}>Done</button>
      </div>
    );
  };

  const renderMobileField = (
    column: EditableGridColumn<TRow>,
    row: TRow,
    rowIndex: number,
    variant: 'drawer' | 'compact' = 'drawer'
  ) => {
    const error = getResolvedColumnError(row, rowIndex, column);
    const warning = error ? undefined : getResolvedColumnWarning(row, rowIndex, column);
    const context = buildCellContext(row, rowIndex, column, error, warning);
    const required = resolveFlag(column.required, row, context);
    const value = getFormattedValue(column, row, context);
    const showClearAction =
      variant === 'drawer' &&
      column.kind === 'select' &&
      column.mobileControlPresentation === 'segmented' &&
      Boolean(value) &&
      !context.disabled &&
      !context.readOnly;

    return (
      <div
        key={column.id}
        className={cn(
          variant === 'compact'
            ? 'editable-transaction-grid__compact-mobile-field'
            : 'editable-transaction-grid__mobile-field'
        )}
      >
        <div className="editable-transaction-grid__mobile-field-heading">
          <span className={variant === 'compact'
            ? 'editable-transaction-grid__compact-mobile-field-label'
            : 'editable-transaction-grid__mobile-field-label'}>
            {column.label}
            {required && <span aria-hidden="true"> *</span>}
          </span>
          {showClearAction && (
            <button
              type="button"
              className="editable-transaction-grid__mobile-field-clear"
              onClick={() => {
                handleCellChange(column, row, '', context);
                column.onBlur?.(row, context);
              }}
            >
              Clear
            </button>
          )}
        </div>
        {renderCellControl(column, row, rowIndex, 'mobile')}
        {(error || warning) && (
          <span className="editable-transaction-grid__meta-row editable-transaction-grid__meta-row--mobile">
            {error ? renderError(row, rowIndex, column) : renderWarning(row, rowIndex, column)}
          </span>
        )}
      </div>
    );
  };

  const renderCompactMobileProgress = (row: TRow, rowIndex: number) => {
    if (mobileProgressColumns.length === 0) {
      return null;
    }

    return (
      <div className="editable-transaction-grid__compact-mobile-progress">
        {mobileProgressColumns.map((column) => {
          const context = buildCellContext(row, rowIndex, column);
          return (
            <div key={column.id} className="editable-transaction-grid__compact-mobile-progress-item">
              <span>{column.label}</span>
              <strong>{getFormattedValue(column, row, context) || '-'}</strong>
            </div>
          );
        })}
      </div>
    );
  };

  const openMobileEditorForExistingRow = (id: string) => {
    setMobileAddedRowId(null);
    setMobileEditingRowId(id);
  };

  const renderCompactMobileExpanded = (row: TRow, rowIndex: number) => {
    const id = rowId(row);
    const isDeletable = isRowDeletable?.(row, { row, rowId: id, rowIndex }) ?? true;

    return (
      <div className="editable-transaction-grid__compact-mobile-expanded">
        {baseMobileInlineColumns.length > 0 && (
          <div className="editable-transaction-grid__compact-mobile-fields">
            {baseMobileInlineColumns.map((column) => renderMobileField(column, row, rowIndex, 'compact'))}
          </div>
        )}
        {renderCompactMobileProgress(row, rowIndex)}
        <div className="editable-transaction-grid__compact-mobile-actions">
          <button type="button" onClick={() => openMobileEditorForExistingRow(id)}>
            All details
          </button>
          {!readOnly && onDuplicateRow && (
            <button type="button" onClick={() => onDuplicateRow(id, row, rowIndex)}>
              <Copy size={14} aria-hidden="true" />
              Duplicate
            </button>
          )}
          {!readOnly && onDeleteRow && (
            <Tooltip title={isDeletable ? 'Delete line' : 'This part is mandatory for the recall and cannot be removed'} arrow placement="top">
              <button
                type="button"
                className="editable-transaction-grid__compact-mobile-action--danger"
                onClick={() => onDeleteRow(id, row, rowIndex)}
                disabled={!isDeletable}
              >
                <Trash2 size={14} aria-hidden="true" />
                Delete
              </button>
            </Tooltip>
          )}
        </div>
      </div>
    );
  };

  const renderCompactMobileRow = (row: TRow, rowIndex: number) => {
    const id = rowId(row);
    const summary = renderMobileSummary(row, rowIndex);
    const messages = getRowValidationMessages(row, rowIndex, mobileValidationColumns);
    const firstError = messages.find((message) => message.tone === 'error');
    const firstWarning = messages.find((message) => message.tone === 'warning');
    const primaryIssue = firstError ?? firstWarning;
    const selected = selectedRowIdSet.has(id);
    const selectable = isRowSelectable(row, rowIndex);
    const isExpanded = mobileExpandedRowId === id;
    const secondaryItems: React.ReactNode[] = primaryIssue
      ? [`Line ${rowIndex + 1}`, primaryIssue.columnLabel]
      : [
          summary.subtitle,
          ...(summary.metrics ?? []).map((metric) => (
            <React.Fragment key={metric.label}>{metric.label} {metric.value}</React.Fragment>
          )),
        ].filter((item): item is React.ReactNode => Boolean(item));

    return (
      <article
        key={id}
        className={cn(
          'editable-transaction-grid__compact-mobile-row',
          firstError && 'editable-transaction-grid__compact-mobile-row--error',
          !firstError && firstWarning && 'editable-transaction-grid__compact-mobile-row--warning',
          selected && 'editable-transaction-grid__compact-mobile-row--selected'
        )}
        onPointerDown={() => handleMobileLongPressStart(row, rowIndex)}
        onPointerUp={cancelMobileLongPress}
        onPointerLeave={cancelMobileLongPress}
        onPointerCancel={cancelMobileLongPress}
      >
        <div className="editable-transaction-grid__compact-mobile-row-shell">
          {isMobileBulkSelectionActive && canUseSelection && (
            <input
              type="checkbox"
              className="editable-transaction-grid__selection-checkbox editable-transaction-grid__mobile-selection-checkbox"
              aria-label={`Select line ${rowIndex + 1}`}
              checked={selected}
              disabled={!selectable}
              onPointerDown={(event) => event.stopPropagation()}
              onChange={(event) => {
                setIsMobileSelectionMode(true);
                const nativeEvent = event.nativeEvent;
                handleRowSelectionChange(row, rowIndex, event.target.checked, nativeEvent instanceof MouseEvent && nativeEvent.shiftKey);
              }}
            />
          )}
          <button
            type="button"
            className="editable-transaction-grid__compact-mobile-summary"
            aria-expanded={isExpanded}
            onClick={() => {
              cancelMobileLongPress();
              if (isMobileBulkSelectionActive && selectable) {
                handleRowSelectionChange(row, rowIndex, !selected, false);
                return;
              }

              setMobileExpandedRowId(isExpanded ? null : id);
            }}
          >
            <span
              className={cn(
                'editable-transaction-grid__compact-mobile-dot',
                firstError && 'editable-transaction-grid__compact-mobile-dot--error',
                !firstError && firstWarning && 'editable-transaction-grid__compact-mobile-dot--warning',
                !firstError && !firstWarning && 'editable-transaction-grid__compact-mobile-dot--valid'
              )}
              aria-hidden="true"
            />
            <span className="editable-transaction-grid__compact-mobile-content">
              <span className="editable-transaction-grid__compact-mobile-primary">
                {primaryIssue?.message ?? summary.title}
              </span>
              {secondaryItems.length > 0 && (
                <span className="editable-transaction-grid__compact-mobile-secondary">
                  {secondaryItems.map((item, itemIndex) => (
                    <span key={itemIndex}>{item}</span>
                  ))}
                </span>
              )}
            </span>
            <span className="editable-transaction-grid__compact-mobile-chevron" aria-hidden="true">
              <ChevronRight size={16} />
            </span>
          </button>
        </div>
        {isExpanded && renderCompactMobileExpanded(row, rowIndex)}
      </article>
    );
  };

  const renderCompactMobileLayout = () => (
    <div className="editable-transaction-grid__compact-mobile">
      {renderBulkToolbar('mobile')}
      {renderCompactMobileSelectionControls()}
      {renderCompactMobileIssueSummary()}
      {rows.length === 0 ? (
        <div className="editable-transaction-grid__empty">{emptyState ?? 'No lines added yet.'}</div>
      ) : (
        <div className="editable-transaction-grid__compact-mobile-list">
          {rows.map((row, rowIndex) => renderCompactMobileRow(row, rowIndex))}
        </div>
      )}
      {renderStickyMobileAddAction('compact-footer')}
    </div>
  );

  const renderLegacyMobileLayout = () => (
    <div className="editable-transaction-grid__mobile-list">
      {renderBulkToolbar('mobile')}
      {rows.length === 0 ? (
        <div className="editable-transaction-grid__empty">{emptyState ?? 'No lines added yet.'}</div>
      ) : (
        rows.map((row, rowIndex) => {
          const id = rowId(row);
          const summary = renderMobileSummary(row, rowIndex);
          const firstError = getFirstRowError(errors, id);
          const selected = selectedRowIdSet.has(id);
          const selectable = isRowSelectable(row, rowIndex);

          return (
            <article
              key={id}
              className={cn(
                'editable-transaction-grid__mobile-card',
                firstError && 'editable-transaction-grid__mobile-card--error',
                selected && 'editable-transaction-grid__mobile-card--selected',
                isMobileSelectionMode && 'editable-transaction-grid__mobile-card--selection-mode'
              )}
              onPointerDown={() => handleMobileLongPressStart(row, rowIndex)}
              onPointerUp={cancelMobileLongPress}
              onPointerLeave={cancelMobileLongPress}
              onPointerCancel={cancelMobileLongPress}
            >
              <button
                type="button"
                className="editable-transaction-grid__mobile-card-main"
                aria-pressed={isMobileSelectionMode ? selected : undefined}
                onClick={() => {
                  cancelMobileLongPress();
                  if (isMobileSelectionMode && selectable) {
                    handleRowSelectionChange(row, rowIndex, !selected, false);
                    return;
                  }

                  setMobileEditingRowId(id);
                }}
              >
                <span className="editable-transaction-grid__mobile-card-title">{summary.title}</span>
                {summary.subtitle && <span className="editable-transaction-grid__mobile-card-subtitle">{summary.subtitle}</span>}
                {summary.metrics && summary.metrics.length > 0 && (
                  <span className="editable-transaction-grid__mobile-metrics">
                    {summary.metrics.map((metric) => (
                      <span key={metric.label} className="editable-transaction-grid__mobile-metric">
                        <span>{metric.label}</span>
                        <strong>{metric.value}</strong>
                      </span>
                    ))}
                  </span>
                )}
                {summary.detail && <span className="editable-transaction-grid__mobile-error">{summary.detail}</span>}
              </button>
              <div className="editable-transaction-grid__mobile-card-side">
                {canUseSelection && (
                  <input
                    type="checkbox"
                    className="editable-transaction-grid__selection-checkbox editable-transaction-grid__mobile-selection-checkbox"
                    aria-label={`Select line ${rowIndex + 1}`}
                    checked={selected}
                    disabled={!selectable}
                    onPointerDown={(event) => event.stopPropagation()}
                    onChange={(event) => {
                      setIsMobileSelectionMode(true);
                      const nativeEvent = event.nativeEvent;
                      handleRowSelectionChange(row, rowIndex, event.target.checked, nativeEvent instanceof MouseEvent && nativeEvent.shiftKey);
                    }}
                  />
                )}
                {summary.status}
                {!readOnly && !isMobileSelectionMode && renderActions(row, rowIndex)}
              </div>
            </article>
          );
        })
      )}
      {renderStickyMobileAddAction()}
    </div>
  );

  const renderMobileLayout = () => (
    shouldUseCompactInlineMobile ? renderCompactMobileLayout() : renderLegacyMobileLayout()
  );

  const handleMobileEditorSubmit = () => {
    if (!mobileEditingRow) {
      return;
    }

    if (isMobileEditingAddedRow && isRowComplete && !isRowComplete(mobileEditingRow)) {
      onIncompleteRow?.(mobileEditingRow);
      const firstGroupId =
        getFirstMobileEditorErrorGroupId(mobileEditingRow, mobileEditingRowIndex) ??
        getFirstMobileEditorIncompleteRequiredGroupId(mobileEditingRow, mobileEditingRowIndex) ??
        mobileEditorGroups[0]?.id;

      if (firstGroupId) {
        setMobileEditorOpenGroupIds([firstGroupId]);
      }
      return;
    }

    closeMobileEditor();
  };

  const renderMobileEditorAccordion = (
    group: ResolvedEditableGridMobileFieldGroup<TRow>,
    row: TRow,
    rowIndex: number
  ) => {
    const groupHasError = group.columns.some((column) => Boolean(getResolvedColumnError(row, rowIndex, column)));
    const groupHasWarning = !groupHasError && group.columns.some((column) => Boolean(getResolvedColumnWarning(row, rowIndex, column)));
    const isOpen = mobileEditorOpenGroupIds.includes(group.id);
    const panelId = `${gridId}-${rowId(row)}-${group.id}-panel`;
    const editableFieldCount = group.columns.filter((column) => {
      const context = buildCellContext(row, rowIndex, column);
      return isEditableGridInputColumn(column) && !context.disabled && !context.readOnly;
    }).length;
    const fieldCountText = formatEditableGridMobileFieldCount(group.columns.length);
    const metaText = editableFieldCount > 0 && editableFieldCount !== group.columns.length
      ? `${fieldCountText} - ${editableFieldCount} editable`
      : fieldCountText;

    return (
      <section
        key={group.id}
        className={cn(
          'editable-transaction-grid__mobile-editor-accordion',
          isOpen && 'editable-transaction-grid__mobile-editor-accordion--open',
          groupHasError && 'editable-transaction-grid__mobile-editor-accordion--error',
          groupHasWarning && 'editable-transaction-grid__mobile-editor-accordion--warning'
        )}
      >
        <button
          type="button"
          className="editable-transaction-grid__mobile-editor-accordion-header"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => toggleMobileEditorGroup(group.id)}
        >
          <span className="editable-transaction-grid__mobile-editor-accordion-title">{group.label}</span>
          <span className="editable-transaction-grid__mobile-editor-accordion-meta">
            {metaText}
            <ChevronDown size={14} aria-hidden="true" />
          </span>
        </button>
        <div
          id={panelId}
          className="editable-transaction-grid__mobile-editor-accordion-panel"
          hidden={!isOpen}
        >
          <div className="editable-transaction-grid__mobile-editor-group-fields">
            {group.columns.map((column) => renderMobileField(column, row, rowIndex))}
          </div>
        </div>
      </section>
    );
  };

  const renderMobileEditorBody = (row: TRow, rowIndex: number) => {
    if (shouldUseMobileEditorAccordions && mobileEditorGroups.length > 0) {
      return (
        <div className="editable-transaction-grid__mobile-editor-accordions">
          {mobileEditorGroups.map((group) => renderMobileEditorAccordion(group, row, rowIndex))}
        </div>
      );
    }

    if (mobileEditorGroups.length > 0) {
      return mobileEditorGroups.map((group) => (
        <section key={group.id} className="editable-transaction-grid__mobile-editor-group">
          <h4 className="editable-transaction-grid__mobile-editor-group-title">{group.label}</h4>
          <div className="editable-transaction-grid__mobile-editor-group-fields">
            {group.columns.map((column) => renderMobileField(column, row, rowIndex))}
          </div>
        </section>
      ));
    }

    return mobileEditorColumns.map((column) => renderMobileField(column, row, rowIndex));
  };

  const renderMobileEditor = () => {
    if (!mobileEditingRow) {
      return null;
    }

    const titleText =
      typeof mobileEditorTitle === 'function'
        ? mobileEditorTitle(mobileEditingRow, mobileEditingRowIndex)
        : mobileEditorTitle ?? `Line ${mobileEditingRowIndex + 1}`;

    return (
      <Drawer
        anchor="bottom"
        open={Boolean(mobileEditingRow)}
        onClose={closeMobileEditor}
        ModalProps={{ keepMounted: true }}
        slotProps={{
          paper: {
            className: 'editable-transaction-grid__mobile-editor-paper',
            sx: {
              width: '100vw',
              maxWidth: '100vw',
              height: shouldUseCompactInlineMobile ? '84dvh' : undefined,
              maxHeight: '92dvh',
              m: 0,
              borderRadius: '20px 20px 0 0',
              backgroundImage: 'none',
              overflow: 'hidden',
            },
          },
        }}
      >
        <section
          className={cn(
            'editable-transaction-grid__mobile-editor',
            shouldUseCompactInlineMobile && 'editable-transaction-grid__mobile-editor--compact-inline',
            isMobileEditingAddedRow && 'editable-transaction-grid__mobile-editor--has-footer'
          )}
          aria-label={titleText}
        >
          <header className="editable-transaction-grid__mobile-editor-header">
            <h3>{titleText}</h3>
            <button
              type="button"
              className="editable-transaction-grid__mobile-editor-close"
              onClick={closeMobileEditor}
              aria-label="Close line editor"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          <div className="editable-transaction-grid__mobile-editor-body">
            {renderMobileEditorBody(mobileEditingRow, mobileEditingRowIndex)}
          </div>
          {isMobileEditingAddedRow && (
            <footer className="editable-transaction-grid__mobile-editor-footer">
              <button
                type="button"
                className="btn btn--primary btn--icon-left editable-transaction-grid__mobile-editor-add-button"
                onClick={handleMobileEditorSubmit}
              >
                <Plus size={14} aria-hidden="true" />
                Add line
              </button>
            </footer>
          )}
        </section>
      </Drawer>
    );
  };

  return (
    <section
      className={cn(
        'editable-transaction-grid',
        shouldShowViewTabs && 'editable-transaction-grid--has-view-presets',
        shouldUseCompactInlineMobile && 'editable-transaction-grid--compact-inline-mobile'
      )}
      data-grid-id={gridId}
    >
      <div className="editable-transaction-grid__header">
        <div className="editable-transaction-grid__title-wrap">
          {!hideHeaderIdentity && (
            <div className="editable-transaction-grid__title-row">
              <ChevronDown size={16} className="editable-transaction-grid__title-icon" aria-hidden="true" />
              <h4 className="editable-transaction-grid__title">{title}</h4>
              <span className="editable-transaction-grid__count" aria-label={resolvedLineCountAriaLabel}>{resolvedLineCountLabel}</span>
            </div>
          )}
          {hasHeaderSummary && (
            <div className="editable-transaction-grid__summary-row">
              {summaryItems?.map((item, index) => (
                <span key={index} className="editable-transaction-grid__summary-chip">{item}</span>
              ))}
              {attentionMessage && <span className="editable-transaction-grid__attention">{attentionMessage}</span>}
              {description && <span className="editable-transaction-grid__subtitle">{description}</span>}
            </div>
          )}
          {renderViewPresetTabs()}
          {renderHeaderSelectedCount()}
        </div>

        <div className="editable-transaction-grid__header-actions">
          {showInstructionalHint && headerHelp && (
            <Tooltip title={headerHelp} arrow>
              <button type="button" className="editable-transaction-grid__help-button" aria-label="Grid help">
                <CircleHelp size={14} aria-hidden="true" />
              </button>
            </Tooltip>
          )}
          {headerActions}
          {renderHeaderBulkActions()}
          {!shouldHideHeaderAddAction && (
            <button
              type="button"
              onClick={handleAddRow}
              className="btn btn--outline btn--icon-left editable-transaction-grid__add-button"
              disabled={readOnly}
            >
              <Plus size={14} aria-hidden="true" />
              {primaryActionLabel}
            </button>
          )}
        </div>
      </div>

      {useMobileLayout ? (
        renderMobileLayout()
      ) : (
        <div className="editable-transaction-grid__table-wrap">
          <table aria-label={ariaLabel} className="editable-transaction-grid__table">
            <caption className="sr-only">{ariaLabel}</caption>
            <thead>
              <tr>
                {tableColumns.map((column) => {
                  if (column.id === selectionColumnId) {
                    return renderSelectionHeaderCell(column);
                  }

                  const style =
                    column.pinned === 'left'
                      ? { width: `${getColumnWidth(column)}px`, minWidth: `${getColumnWidth(column)}px`, left: `${leftOffsets[column.id]}px` }
                      : column.pinned === 'right'
                        ? { width: `${getColumnWidth(column)}px`, minWidth: `${getColumnWidth(column)}px`, right: `${rightOffsets[column.id]}px` }
                        : { width: `${getColumnWidth(column)}px`, minWidth: `${getColumnWidth(column)}px` };

                  return (
                    <th
                      key={column.id}
                      scope="col"
                      className={cn(
                        'editable-transaction-grid__cell',
                        column.kind === 'actions' && 'editable-transaction-grid__cell--action',
                        column.kind === 'number' && 'editable-transaction-grid__cell--number',
                        getColumnAlignmentClass(column, 'cell'),
                        column.pinned === 'left' && 'editable-transaction-grid__cell--pinned-left',
                        column.pinned === 'right' && 'editable-transaction-grid__cell--pinned-right',
                        column.headerClassName
                      )}
                      style={style}
                    >
                      {column.kind === 'actions' ? <span className="sr-only">Line actions</span> : column.label}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length} className="editable-transaction-grid__empty-cell">
                    {emptyState ?? 'No lines added yet.'}
                  </td>
                </tr>
              ) : (
                rows.map((row, rowIndex) => {
                  const id = rowId(row);
                  const rowValidationMessages = shouldUseRowValidationSummary
                    ? getRowValidationMessages(row, rowIndex)
                    : [];
                  const hasError = rowValidationMessages.some((message) => message.tone === 'error') || Boolean(getFirstRowError(errors, id));

                  return (
                    <React.Fragment key={id}>
                      <tr
                        className={cn(
                          hasError && 'editable-transaction-grid__row--error',
                          selectedRowIdSet.has(id) && 'editable-transaction-grid__row--selected'
                        )}
                      >
                        {tableColumns.map((column) => renderTableCell(column, row, rowIndex))}
                      </tr>
                      {shouldUseRowValidationSummary && renderRowValidationSummary(row, rowValidationMessages)}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
            {tableColumns.length > 0 && (
              <tfoot>
                <tr>
                  {tableColumns.map((column) => {
                    const businessColumnIndex = visibleColumns.findIndex((visibleColumn) => visibleColumn.id === column.id);
                    const footerContent = column.id === selectionColumnId
                      ? ''
                      : businessColumnIndex === 0
                        ? 'Total'
                        : aggregateValues[column.id] ?? '';

                    return (
                      <td
                        key={column.id}
                        className={cn(
                          'editable-transaction-grid__footer-cell',
                          column.kind === 'number' && 'editable-transaction-grid__footer-cell--number',
                          getColumnAlignmentClass(column, 'footer-cell'),
                          column.pinned === 'left' && 'editable-transaction-grid__cell--pinned-left',
                          column.pinned === 'right' && 'editable-transaction-grid__cell--pinned-right',
                          column.footerClassName
                        )}
                        style={
                          column.pinned === 'left'
                            ? { width: `${getColumnWidth(column)}px`, minWidth: `${getColumnWidth(column)}px`, left: `${leftOffsets[column.id]}px` }
                            : column.pinned === 'right'
                              ? { width: `${getColumnWidth(column)}px`, minWidth: `${getColumnWidth(column)}px`, right: `${rightOffsets[column.id]}px` }
                              : { width: `${getColumnWidth(column)}px`, minWidth: `${getColumnWidth(column)}px` }
                        }
                      >
                        {footerContent}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {renderMobileEditor()}
    </section>
  );
};

function resolveFooterAggregates<TRow>(
  rows: TRow[],
  visibleColumns: EditableGridColumn<TRow>[],
  footerAggregates?: EditableGridFooterAggregates<TRow>
): Record<string, React.ReactNode> {
  if (typeof footerAggregates === 'function') {
    return footerAggregates(rows, visibleColumns);
  }

  if (footerAggregates) {
    return footerAggregates;
  }

  return Object.fromEntries(
    visibleColumns
      .filter((column) => column.aggregate)
      .map((column) => [column.id, column.aggregate?.(rows)])
  );
}

function resolveDataTour<TRow>(
  column: EditableGridColumn<TRow>,
  row: TRow,
  rowIndex: number
): string | undefined {
  return typeof column.dataTour === 'function' ? column.dataTour(row, rowIndex) : column.dataTour;
}

export default EditableTransactionGrid;
```

### A9. Column configurator

**Target path:** `src/components/common/GridColumnConfigurator.tsx` — 124 lines

```tsx
import React, { useState } from 'react';
import { GripVertical, LockKeyhole } from 'lucide-react';
import { cn } from '../../utils/classNames';
import {
  moveGridColumn,
  type FormLayoutConfig,
  updateGridColumnVisibility,
} from '../../utils/formLayoutConfig';

interface GridColumnConfiguratorProps {
  layoutConfig: FormLayoutConfig;
  onChange: (updater: (config: FormLayoutConfig) => FormLayoutConfig) => void;
}

interface ColumnDragPayload {
  gridId: string;
  columnKey: string;
}

const GridColumnConfigurator: React.FC<GridColumnConfiguratorProps> = ({ layoutConfig, onChange }) => {
  const [dragPayload, setDragPayload] = useState<ColumnDragPayload | null>(null);
  const grids = Object.values(layoutConfig.grids ?? {});

  if (grids.length === 0) {
    return null;
  }

  const startDrag = (event: React.DragEvent<HTMLButtonElement>, payload: ColumnDragPayload) => {
    setDragPayload(payload);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/json', JSON.stringify(payload));
  };

  const readPayload = (event: React.DragEvent<HTMLElement>): ColumnDragPayload | null => {
    const rawPayload = event.dataTransfer.getData('application/json');
    if (!rawPayload) {
      return dragPayload;
    }

    try {
      return JSON.parse(rawPayload) as ColumnDragPayload;
    } catch {
      return dragPayload;
    }
  };

  return (
    <section className="grid-column-configurator" aria-label="Grid column configuration">
      <div className="grid-column-configurator__header">
        <div>
          <h3>Grid columns</h3>
          <p>Reorder columns and hide optional columns. Locked columns stay visible to protect document logic.</p>
        </div>
      </div>

      <div className="grid-column-configurator__grids">
        {grids.map((grid) => (
          <div key={grid.id} className="grid-column-configurator__grid">
            <div className="grid-column-configurator__grid-title">
              <strong>{grid.label}</strong>
              <span>{grid.columns.filter((column) => column.visible !== false || column.locked).length} visible</span>
            </div>
            <div className="grid-column-configurator__columns">
              {grid.columns.map((column, columnIndex) => (
                <div
                  key={column.key}
                  className={cn(
                    'grid-column-configurator__column',
                    dragPayload?.gridId === grid.id &&
                      dragPayload.columnKey !== column.key &&
                      'grid-column-configurator__column--drop-target'
                  )}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const payload = readPayload(event);
                    if (payload?.gridId === grid.id) {
                      onChange((currentConfig) =>
                        moveGridColumn(currentConfig, grid.id, payload.columnKey, columnIndex)
                      );
                    }
                    setDragPayload(null);
                  }}
                >
                  <button
                    type="button"
                    draggable
                    className="grid-column-configurator__drag"
                    aria-label={`Move ${column.label}`}
                    onDragStart={(event) => startDrag(event, { gridId: grid.id, columnKey: column.key })}
                    onDragEnd={() => setDragPayload(null)}
                  >
                    <GripVertical size={14} aria-hidden="true" />
                  </button>
                  <label className="grid-column-configurator__visibility">
                    <input
                      type="checkbox"
                      checked={column.visible !== false || column.locked}
                      disabled={column.locked}
                      onChange={(event) =>
                        onChange((currentConfig) =>
                          updateGridColumnVisibility(currentConfig, grid.id, column.key, event.target.checked)
                        )
                      }
                    />
                    <span>{column.label}</span>
                  </label>
                  {column.locked && (
                    <span className="grid-column-configurator__locked">
                      <LockKeyhole size={12} aria-hidden="true" />
                      Locked
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default GridColumnConfigurator;
```

### A10. Section shell

**Target path:** `src/components/common/MasterFormAccordionSection.tsx` — 165 lines

The collapsible "Part Details" section described in §15 — the accordion header, its status icon, and the summary row. Imports only React, `lucide-react` and `cn`.

```tsx
import { CheckCircle2, ChevronDown, ChevronRight, Circle } from 'lucide-react';
import React from 'react';
import { cn } from '../../../utils/classNames';

export type MasterFormAccordionSectionState = 'default' | 'complete' | 'error' | 'partial';

type MasterFormAccordionSectionProps = {
  title: string;
  titlePrefix?: React.ReactNode;
  description?: string;
  summary?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: (open: boolean) => void;
  state?: MasterFormAccordionSectionState;
  stateLabel?: string;
  statePresentation?: 'dot' | 'label' | 'icon';
  hideAccentBorder?: boolean;
};

const STATE_ACCENT_CLASS: Record<MasterFormAccordionSectionState, string> = {
  default: 'master-form-accordion-section--state-default',
  complete: 'master-form-accordion-section--state-complete',
  error: 'master-form-accordion-section--state-error',
  partial: 'master-form-accordion-section--state-partial',
};

export function MasterFormAccordionSection({
  title,
  titlePrefix,
  description,
  summary,
  actions,
  children,
  defaultOpen = false,
  open,
  onToggle,
  state = 'default',
  stateLabel,
  statePresentation = 'dot',
  hideAccentBorder = false,
}: MasterFormAccordionSectionProps) {
  const isControlled = typeof open === 'boolean';
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
  const isOpen = isControlled ? open : internalOpen;
  const isCompact = statePresentation === 'icon';

  const handleToggle = () => {
    const next = !isOpen;
    if (!isControlled) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  return (
    <section
      className={cn(
        'master-form-accordion-section',
        STATE_ACCENT_CLASS[state],
        isCompact && 'master-form-accordion-section--no-margin',
        isOpen && 'master-form-accordion-section--open'
      )}
    >
      <div
        className={cn(
          'master-form-accordion-section__accent',
          hideAccentBorder && 'master-form-accordion-section__accent--flat',
          !hideAccentBorder && isOpen && 'master-form-accordion-section__accent--open'
        )}
      >
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={isOpen}
          className={cn(
            'master-form-accordion-section__header',
            isOpen && 'master-form-accordion-section__header--open',
            'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-primary)]'
          )}
        >
          <div className="master-form-accordion-section__body-wrap">
            <div className="master-form-accordion-section__title-row">
              {titlePrefix}
              {statePresentation === 'icon' && (
                <span
                  aria-hidden={stateLabel ? undefined : true}
                  aria-label={stateLabel}
                  role={stateLabel ? 'img' : undefined}
                  title={stateLabel}
                  className={cn(
                    'master-form-accordion-section__state-icon',
                    state === 'complete' && 'master-form-accordion-section__state-icon--complete'
                  )}
                >
                  {state === 'complete' ? (
                    <CheckCircle2 size={16} fill="#16a34a" color="var(--color-surface)" />
                  ) : (
                    <Circle size={16} />
                  )}
                </span>
              )}
              <h2
                className={cn(
                  'master-form-accordion-section__title',
                  isCompact && 'master-form-accordion-section__title--compact'
                )}
              >
                {title}
              </h2>
              {state !== 'default' && statePresentation === 'label' && (
                <span title={stateLabel} className="master-form-accordion-section__state-label">
                  {stateLabel ?? state}
                </span>
              )}
              {state !== 'default' && statePresentation === 'dot' && (
                <span
                  aria-hidden={stateLabel ? undefined : true}
                  aria-label={stateLabel}
                  role={stateLabel ? 'img' : undefined}
                  title={stateLabel}
                  className="master-form-accordion-section__state-dot"
                />
              )}
              {isCompact && !isOpen && summary && (
                <div className="master-form-accordion-section__summary-inline">{summary}</div>
              )}
            </div>
            {description && <p className="master-form-accordion-section__description">{description}</p>}
            {!isCompact && !isOpen && summary && (
              <div className="master-form-accordion-section__summary">{summary}</div>
            )}
          </div>
          <div className="master-form-accordion-section__actions-wrap">
            {actions}
            {isCompact ? (
              <span
                aria-hidden="true"
                className={cn(
                  'master-form-accordion-section__chevron-plain',
                  isOpen && 'master-form-accordion-section__chevron-plain--open'
                )}
              >
                <ChevronRight size={18} />
              </span>
            ) : (
              <span
                aria-hidden="true"
                className={cn(
                  'master-form-accordion-section__chevron-badge',
                  isOpen && 'master-form-accordion-section__chevron-badge--open'
                )}
              >
                <ChevronDown size={16} />
              </span>
            )}
          </div>
        </button>
      </div>
      {isOpen && <div className="master-form-accordion-section__body">{children}</div>}
    </section>
  );
}
```

### A11. Layout config and persistence

**Target path:** `src/utils/formLayoutConfig.ts` — 609 lines

Self-contained — imports nothing. Provides `FormLayoutGridColumn`, `getVisibleGridColumns`, `moveGridColumn`, `updateGridColumnVisibility`, and the three-key `localStorage` persistence described in §18.

```ts
export interface FormLayoutTab {
  id: string;
  label: string;
  sectionIds: string[];
}

export interface FormLayoutSection {
  id: string;
  label: string;
  fieldIds: string[];
  fieldsPerRow?: number;
}

export interface FormLayoutGridColumn {
  key: string;
  label: string;
  visible: boolean;
  locked?: boolean;
}

export interface FormLayoutGrid {
  id: string;
  label: string;
  columns: FormLayoutGridColumn[];
}

export type FormLayoutTabPlacement = 'header' | 'bottom-fixed';

export interface FormLayoutConfig {
  formId: string;
  version: number;
  tabPlacement?: FormLayoutTabPlacement;
  tabs: FormLayoutTab[];
  sections: Record<string, FormLayoutSection>;
  grids?: Record<string, FormLayoutGrid>;
}

const STORAGE_PREFIX = 'form-layout-config:';
const DRAFT_STORAGE_PREFIX = 'form-layout-draft:';
const PUBLISHED_STORAGE_PREFIX = 'form-layout-published:';

export type FormLayoutPublicationStatus = 'Draft' | 'Published' | 'Never Configured';

export interface StoredFormLayoutRecord {
  config: FormLayoutConfig;
  updatedAt: string;
  publishedAt?: string;
}

export interface FormLayoutStatus {
  status: FormLayoutPublicationStatus;
  updatedAt?: string;
  publishedAt?: string;
}

function clampFieldsPerRow(value: unknown, fallback = 3): number {
  const numericValue = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numericValue)) {
    return fallback;
  }

  return Math.max(1, Math.min(4, Math.round(numericValue)));
}

function cloneConfig(config: FormLayoutConfig): FormLayoutConfig {
  return {
    ...config,
    tabPlacement: config.tabPlacement === 'bottom-fixed' ? 'bottom-fixed' : 'header',
    tabs: config.tabs.map((tab) => ({ ...tab, sectionIds: [...tab.sectionIds] })),
    sections: Object.fromEntries(
      Object.entries(config.sections).map(([sectionId, section]) => [
        sectionId,
        {
          ...section,
          fieldsPerRow: clampFieldsPerRow(section.fieldsPerRow),
          fieldIds: [...section.fieldIds],
        },
      ])
    ),
    grids: config.grids
      ? Object.fromEntries(
          Object.entries(config.grids).map(([gridId, grid]) => [
            gridId,
            {
              ...grid,
              columns: grid.columns.map((column) => ({ ...column })),
            },
          ])
        )
      : undefined,
  };
}

function normalizeLabel(value: string, fallback: string): string {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export function sanitizeFormLayoutConfig(
  savedConfig: FormLayoutConfig | null,
  defaultConfig: FormLayoutConfig
): FormLayoutConfig {
  if (!savedConfig || savedConfig.formId !== defaultConfig.formId || savedConfig.version !== defaultConfig.version) {
    return cloneConfig(defaultConfig);
  }

  const defaultFieldIds = new Set(
    Object.values(defaultConfig.sections).flatMap((section) => section.fieldIds)
  );
  const usedFieldIds = new Set<string>();
  const sections: Record<string, FormLayoutSection> = {};

  Object.entries(savedConfig.sections).forEach(([sectionId, section]) => {
    if (!section || !Array.isArray(section.fieldIds)) {
      return;
    }

    const fieldIds = section.fieldIds.filter((fieldId) => {
      if (!defaultFieldIds.has(fieldId) || usedFieldIds.has(fieldId)) {
        return false;
      }
      usedFieldIds.add(fieldId);
      return true;
    });

    sections[sectionId] = {
      id: sectionId,
      label: normalizeLabel(section.label, defaultConfig.sections[sectionId]?.label ?? 'New section'),
      fieldsPerRow: clampFieldsPerRow(section.fieldsPerRow, defaultConfig.sections[sectionId]?.fieldsPerRow ?? 3),
      fieldIds,
    };
  });

  Object.entries(defaultConfig.sections).forEach(([sectionId, section]) => {
    if (!sections[sectionId]) {
      sections[sectionId] = { ...section, fieldsPerRow: clampFieldsPerRow(section.fieldsPerRow), fieldIds: [] };
    }

    section.fieldIds.forEach((fieldId) => {
      if (!usedFieldIds.has(fieldId)) {
        sections[sectionId].fieldIds.push(fieldId);
        usedFieldIds.add(fieldId);
      }
    });
  });

  const seenSectionIds = new Set<string>();
  const tabs = savedConfig.tabs
    .filter((tab) => tab && Array.isArray(tab.sectionIds))
    .map((tab) => {
      const sectionIds = tab.sectionIds.filter((sectionId) => {
        if (!sections[sectionId] || seenSectionIds.has(sectionId)) {
          return false;
        }
        if (sections[sectionId].fieldIds.length === 0) {
          return false;
        }
        seenSectionIds.add(sectionId);
        return true;
      });

      return {
        id: tab.id,
        label: normalizeLabel(tab.label, defaultConfig.tabs.find((defaultTab) => defaultTab.id === tab.id)?.label ?? 'New tab'),
        sectionIds,
      };
    })
    .filter((tab) => tab.sectionIds.some((sectionId) => sections[sectionId]?.fieldIds.length > 0));

  defaultConfig.tabs.forEach((defaultTab) => {
    const missingSectionIds = defaultTab.sectionIds.filter((sectionId) => !seenSectionIds.has(sectionId));
    if (missingSectionIds.length === 0) {
      return;
    }

    tabs.push({
      id: defaultTab.id,
      label: defaultTab.label,
      sectionIds: missingSectionIds,
    });
    missingSectionIds.forEach((sectionId) => seenSectionIds.add(sectionId));
  });

  const grids = sanitizeGrids(savedConfig.grids, defaultConfig.grids);

  return {
    formId: defaultConfig.formId,
    version: defaultConfig.version,
    tabPlacement: savedConfig.tabPlacement === 'bottom-fixed' ? 'bottom-fixed' : defaultConfig.tabPlacement ?? 'header',
    tabs: tabs.length > 0 ? tabs : cloneConfig(defaultConfig).tabs,
    sections,
    grids,
  };
}

function sanitizeGrids(
  savedGrids: FormLayoutConfig['grids'],
  defaultGrids: FormLayoutConfig['grids']
): FormLayoutConfig['grids'] {
  if (!defaultGrids) {
    return undefined;
  }

  return Object.fromEntries(
    Object.entries(defaultGrids).map(([gridId, defaultGrid]) => {
      const savedGrid = savedGrids?.[gridId];
      const defaultColumnMap = new Map(defaultGrid.columns.map((column) => [column.key, column]));
      const usedColumnKeys = new Set<string>();
      const columns: FormLayoutGridColumn[] = [];

      savedGrid?.columns?.forEach((savedColumn) => {
        const defaultColumn = defaultColumnMap.get(savedColumn.key);
        if (!defaultColumn || usedColumnKeys.has(savedColumn.key)) {
          return;
        }

        usedColumnKeys.add(savedColumn.key);
        columns.push({
          ...defaultColumn,
          label: savedColumn.label?.trim() || defaultColumn.label,
          visible: defaultColumn.locked ? true : savedColumn.visible !== false,
        });
      });

      defaultGrid.columns.forEach((defaultColumn) => {
        if (!usedColumnKeys.has(defaultColumn.key)) {
          columns.push({ ...defaultColumn, visible: defaultColumn.locked ? true : defaultColumn.visible !== false });
        }
      });

      return [
        gridId,
        {
          ...defaultGrid,
          label: savedGrid?.label?.trim() || defaultGrid.label,
          columns,
        },
      ];
    })
  );
}

function parseStoredRecord(rawValue: string | null, defaultConfig: FormLayoutConfig): StoredFormLayoutRecord | null {
  if (!rawValue) {
    return null;
  }

  try {
    const parsedValue = JSON.parse(rawValue) as StoredFormLayoutRecord | FormLayoutConfig;
    const possibleRecord = parsedValue as StoredFormLayoutRecord;
    const possibleConfig = possibleRecord.config ?? (parsedValue as FormLayoutConfig);
    const config = sanitizeFormLayoutConfig(possibleConfig, defaultConfig);

    return {
      config,
      updatedAt: possibleRecord.updatedAt ?? new Date().toISOString(),
      publishedAt: possibleRecord.publishedAt,
    };
  } catch {
    return null;
  }
}

function readStoredRecord(prefix: string, defaultConfig: FormLayoutConfig): StoredFormLayoutRecord | null {
  if (typeof window === 'undefined') {
    return null;
  }

  return parseStoredRecord(window.localStorage.getItem(`${prefix}${defaultConfig.formId}`), defaultConfig);
}

function writeStoredRecord(prefix: string, config: FormLayoutConfig, publishedAt?: string): StoredFormLayoutRecord {
  const record: StoredFormLayoutRecord = {
    config: sanitizeFormLayoutConfig(config, config),
    updatedAt: new Date().toISOString(),
    publishedAt,
  };

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(`${prefix}${config.formId}`, JSON.stringify(record));
  }

  return record;
}

export function loadFormLayoutConfig(defaultConfig: FormLayoutConfig): FormLayoutConfig {
  if (typeof window === 'undefined') {
    return cloneConfig(defaultConfig);
  }

  try {
    const rawConfig = window.localStorage.getItem(`${STORAGE_PREFIX}${defaultConfig.formId}`);
    return sanitizeFormLayoutConfig(rawConfig ? JSON.parse(rawConfig) : null, defaultConfig);
  } catch {
    return cloneConfig(defaultConfig);
  }
}

export function saveFormLayoutConfig(config: FormLayoutConfig): void {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(`${STORAGE_PREFIX}${config.formId}`, JSON.stringify(config));
}

export function loadPublishedFormLayoutConfig(defaultConfig: FormLayoutConfig): FormLayoutConfig {
  const publishedRecord = readStoredRecord(PUBLISHED_STORAGE_PREFIX, defaultConfig);
  if (publishedRecord) {
    return publishedRecord.config;
  }

  const legacyRecord = readStoredRecord(STORAGE_PREFIX, defaultConfig);
  return legacyRecord?.config ?? cloneConfig(defaultConfig);
}

export function loadDraftFormLayoutConfig(defaultConfig: FormLayoutConfig): FormLayoutConfig {
  const draftRecord = readStoredRecord(DRAFT_STORAGE_PREFIX, defaultConfig);
  if (draftRecord) {
    return draftRecord.config;
  }

  return loadPublishedFormLayoutConfig(defaultConfig);
}

export function saveDraftFormLayoutConfig(config: FormLayoutConfig): StoredFormLayoutRecord {
  return writeStoredRecord(DRAFT_STORAGE_PREFIX, config);
}

export function publishFormLayoutConfig(config: FormLayoutConfig): StoredFormLayoutRecord {
  const publishedAt = new Date().toISOString();
  const publishedRecord = writeStoredRecord(PUBLISHED_STORAGE_PREFIX, config, publishedAt);
  writeStoredRecord(DRAFT_STORAGE_PREFIX, config, publishedAt);
  return publishedRecord;
}

export function getFormLayoutStatus(defaultConfig: FormLayoutConfig): FormLayoutStatus {
  const draftRecord = readStoredRecord(DRAFT_STORAGE_PREFIX, defaultConfig);
  const publishedRecord = readStoredRecord(PUBLISHED_STORAGE_PREFIX, defaultConfig);
  const legacyRecord = readStoredRecord(STORAGE_PREFIX, defaultConfig);
  const publishedConfig = publishedRecord?.config ?? legacyRecord?.config;
  const hasUnpublishedDraft =
    Boolean(draftRecord) &&
    (!publishedConfig || JSON.stringify(draftRecord?.config) !== JSON.stringify(publishedConfig));

  if (draftRecord && hasUnpublishedDraft) {
    return {
      status: 'Draft',
      updatedAt: draftRecord.updatedAt,
      publishedAt: publishedRecord?.publishedAt ?? legacyRecord?.publishedAt,
    };
  }

  if (publishedRecord || legacyRecord) {
    return {
      status: 'Published',
      updatedAt: publishedRecord?.updatedAt ?? legacyRecord?.updatedAt,
      publishedAt: publishedRecord?.publishedAt ?? legacyRecord?.updatedAt,
    };
  }

  return { status: 'Never Configured' };
}

export function resetFormLayoutConfig(defaultConfig: FormLayoutConfig): FormLayoutConfig {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${defaultConfig.formId}`);
  }
  return cloneConfig(defaultConfig);
}

export function resetPublishedFormLayoutConfig(defaultConfig: FormLayoutConfig): FormLayoutConfig {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(`${PUBLISHED_STORAGE_PREFIX}${defaultConfig.formId}`);
    window.localStorage.removeItem(`${STORAGE_PREFIX}${defaultConfig.formId}`);
  }
  return cloneConfig(defaultConfig);
}

export function moveArrayItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  const nextItems = [...items];
  const [removedItem] = nextItems.splice(fromIndex, 1);
  nextItems.splice(Math.max(0, Math.min(toIndex, nextItems.length)), 0, removedItem);
  return nextItems;
}

export function moveField(
  config: FormLayoutConfig,
  fieldId: string,
  targetSectionId: string,
  targetIndex: number
): FormLayoutConfig {
  const nextConfig = cloneConfig(config);
  let sourceSectionId = '';

  Object.values(nextConfig.sections).forEach((section) => {
    const fieldIndex = section.fieldIds.indexOf(fieldId);
    if (fieldIndex >= 0) {
      sourceSectionId = section.id;
      section.fieldIds.splice(fieldIndex, 1);
    }
  });

  const targetSection = nextConfig.sections[targetSectionId];
  if (!targetSection) {
    return config;
  }

  const adjustedIndex =
    sourceSectionId === targetSectionId && targetIndex > targetSection.fieldIds.length
      ? targetSection.fieldIds.length
      : targetIndex;
  targetSection.fieldIds.splice(Math.max(0, Math.min(adjustedIndex, targetSection.fieldIds.length)), 0, fieldId);

  return removeEmptyTabs(nextConfig);
}

export function moveSection(
  config: FormLayoutConfig,
  sectionId: string,
  targetTabId: string,
  targetIndex: number
): FormLayoutConfig {
  const nextConfig = cloneConfig(config);

  nextConfig.tabs.forEach((tab) => {
    const sectionIndex = tab.sectionIds.indexOf(sectionId);
    if (sectionIndex >= 0) {
      tab.sectionIds.splice(sectionIndex, 1);
    }
  });

  const targetTab = nextConfig.tabs.find((tab) => tab.id === targetTabId);
  if (!targetTab) {
    return config;
  }

  targetTab.sectionIds.splice(Math.max(0, Math.min(targetIndex, targetTab.sectionIds.length)), 0, sectionId);
  return removeEmptyTabs(nextConfig);
}

export function renameTab(config: FormLayoutConfig, tabId: string, label: string): FormLayoutConfig {
  return {
    ...config,
    tabs: config.tabs.map((tab) => (tab.id === tabId ? { ...tab, label: normalizeLabel(label, tab.label) } : tab)),
  };
}

export function renameSection(config: FormLayoutConfig, sectionId: string, label: string): FormLayoutConfig {
  const section = config.sections[sectionId];
  if (!section) {
    return config;
  }

  return {
    ...config,
    sections: {
      ...config.sections,
      [sectionId]: { ...section, label: normalizeLabel(label, section.label) },
    },
  };
}

export function addTab(config: FormLayoutConfig, label: string): FormLayoutConfig {
  const id = `custom-tab-${Date.now()}`;
  return {
    ...config,
    tabs: [...config.tabs, { id, label: normalizeLabel(label, 'New tab'), sectionIds: [] }],
  };
}

export function addSection(config: FormLayoutConfig, tabId: string, label: string): FormLayoutConfig {
  const id = `custom-section-${Date.now()}`;
  return {
    ...config,
    tabs: config.tabs.map((tab) =>
      tab.id === tabId ? { ...tab, sectionIds: [...tab.sectionIds, id] } : tab
    ),
    sections: {
      ...config.sections,
      [id]: { id, label: normalizeLabel(label, 'New section'), fieldsPerRow: 3, fieldIds: [] },
    },
  };
}

export function updateSectionFieldsPerRow(
  config: FormLayoutConfig,
  sectionId: string,
  fieldsPerRow: number
): FormLayoutConfig {
  const section = config.sections[sectionId];
  if (!section) {
    return config;
  }

  return {
    ...config,
    sections: {
      ...config.sections,
      [sectionId]: {
        ...section,
        fieldsPerRow: clampFieldsPerRow(fieldsPerRow),
      },
    },
  };
}

export function moveGridColumn(
  config: FormLayoutConfig,
  gridId: string,
  columnKey: string,
  targetIndex: number
): FormLayoutConfig {
  const grid = config.grids?.[gridId];
  if (!grid) {
    return config;
  }

  const sourceIndex = grid.columns.findIndex((column) => column.key === columnKey);
  if (sourceIndex < 0) {
    return config;
  }

  return {
    ...config,
    grids: {
      ...config.grids,
      [gridId]: {
        ...grid,
        columns: moveArrayItem(grid.columns, sourceIndex, targetIndex),
      },
    },
  };
}

export function updateGridColumnVisibility(
  config: FormLayoutConfig,
  gridId: string,
  columnKey: string,
  visible: boolean
): FormLayoutConfig {
  const grid = config.grids?.[gridId];
  if (!grid) {
    return config;
  }

  return {
    ...config,
    grids: {
      ...config.grids,
      [gridId]: {
        ...grid,
        columns: grid.columns.map((column) =>
          column.key === columnKey
            ? { ...column, visible: column.locked ? true : visible }
            : column
        ),
      },
    },
  };
}

export function getVisibleGridColumns(
  config: FormLayoutConfig,
  gridId: string
): FormLayoutGridColumn[] {
  return config.grids?.[gridId]?.columns.filter((column) => column.visible !== false || column.locked) ?? [];
}

export function mergeSections(
  config: FormLayoutConfig,
  sourceSectionId: string,
  targetSectionId: string
): FormLayoutConfig {
  if (sourceSectionId === targetSectionId) {
    return config;
  }

  const sourceSection = config.sections[sourceSectionId];
  const targetSection = config.sections[targetSectionId];
  if (!sourceSection || !targetSection) {
    return config;
  }

  const nextConfig = cloneConfig(config);
  nextConfig.sections[targetSectionId] = {
    ...targetSection,
    fieldIds: [...targetSection.fieldIds, ...sourceSection.fieldIds],
  };
  delete nextConfig.sections[sourceSectionId];
  nextConfig.tabs = nextConfig.tabs.map((tab) => ({
    ...tab,
    sectionIds: tab.sectionIds.filter((sectionId) => sectionId !== sourceSectionId),
  }));

  return removeEmptyTabs(nextConfig);
}

export function removeEmptyTabs(config: FormLayoutConfig): FormLayoutConfig {
  const nextConfig = cloneConfig(config);
  const tabs = nextConfig.tabs.filter((tab) =>
    tab.sectionIds.some((sectionId) => nextConfig.sections[sectionId]?.fieldIds.length > 0)
  );

  return {
    ...nextConfig,
    tabs: tabs.length > 0 ? tabs : nextConfig.tabs.slice(0, 1),
  };
}
```

### A12. Canonical column order

**Target path:** `src/utils/formLayoutRegistry.ts (excerpt)` — 54 lines

Excerpt, not the whole file: the `column()` factory, `JOB_CARD_PRODUCT_COLUMNS` (the canonical order and locked flags — §7), and the `grids.productGrid` registration.

```ts
import type { FormLayoutConfig, FormLayoutGridColumn } from './formLayoutConfig';

function column(key: string, label: string, options: { locked?: boolean; visible?: boolean } = {}): FormLayoutGridColumn {
  return {
    key,
    label,
    visible: options.visible ?? true,
    locked: options.locked,
  };
}

const JOB_CARD_PRODUCT_COLUMNS = [
  column('productCode', 'Product Code', { locked: true }),
  column('flags', 'Flags', { locked: true }),
  column('productName', 'Product Name'),
  column('description', 'Description'),
  column('uom', 'UOM', { locked: true }),
  column('hsnCode', 'HSN'),
  column('serviceType', 'Service Type'),
  column('technician', 'Technician'),
  column('requestedQty', 'Requested Qty.', { locked: true }),
  column('rate', 'Rate'),
  column('discountPercent', 'Discount %'),
  column('discountAmount', 'Discount Amount'),
  column('taxableAmount', 'Taxable Amount'),
  column('cgstPercent', 'CGST %'),
  column('cgstAmount', 'CGST Amount'),
  column('sgstPercent', 'SGST %'),
  column('sgstAmount', 'SGST Amount'),
  column('totalAmount', 'Total Amount'),
  column('priority', 'Priority'),
  column('requirementDate', 'Requirement Date'),
  column('orderedQty', 'Issued Qty.', { locked: true }),
  column('cancelledQty', 'Cancelled Qty.', { locked: true }),
  column('pendingQty', 'Pending Qty.', { locked: true }),
  column('status', 'Status'),
  column('cancellationReason', 'Cancellation Reason'),
  column('remarks', 'Remarks'),
  column('action', 'Action', { locked: true }),
];

// …and how the grid is registered inside the Job Card layout default:
  grids: {
    productGrid: {
      id: 'productGrid',
      label: 'Part Details Columns',
      columns: JOB_CARD_PRODUCT_COLUMNS,
    },
    labourGrid: {
      id: 'labourGrid',
      label: 'Labour Details Columns',
      columns: JOB_CARD_LABOUR_COLUMNS,
    },
  },
```

### A13. Consumer contract — imports, types, state

**Target path:** `your page component (hand-written)` — 93 lines

**Read this before A14.** A14 is a set of *slices* cut from a 6,900-line page component, not a standalone file — it has no import block and does not declare the state its handlers close over. This section supplies exactly that missing scaffolding, plus the two types the slices reference from outside the grid. Paste this first, then the slices.

```tsx
// ============================================================================
// Imports the sliced consumer code below depends on.
// ============================================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Tooltip } from '@mui/material';
import useMediaQuery from '@mui/material/useMediaQuery';
import {
  AlertTriangle, RotateCcw, Copy, Plus, Trash2, PencilLine,
} from 'lucide-react';

import EditableTransactionGrid from './components/common/EditableTransactionGrid';
import type {
  EditableGridColumn,
  EditableGridCellElement,
  EditableGridAddRowContext,
} from './components/common/editableTransactionGridTypes';
import StatusBadge from './components/common/StatusBadge';
import { cn } from './utils/classNames';
import {
  getVisibleGridColumns,
  type FormLayoutConfig,
  type FormLayoutGridColumn,
} from './utils/formLayoutConfig';

// ============================================================================
// Types the slices reference that are NOT part of the grid itself.
// ============================================================================

// From the recall feature. Only 'mandatory-replacement' matters to the grid: it is
// the value that makes a row non-selectable and non-deletable (§12, §14).
export type RecallPartAction =
  | 'mandatory-replacement'
  | 'check-correct-with-replacement'
  | 'check-correct-no-replacement';

// Which of the two grids a handler is acting on. The part grid always passes 'part'.
type LineGridKey = 'part' | 'labour';

// Only the three fields the bulk-edit dialog can set (§12).
interface BulkEditDraft {
  priority: LineItem['priority'];
  requirementDate: string;
  remarks: string;
}
const defaultBulkEditDraft: BulkEditDraft = { priority: '', requirementDate: '', remarks: '' };

// ============================================================================
// State and refs the handlers close over. Declare these in your page component.
// ============================================================================

const [lineItems, setLineItems] = useState<LineItem[]>(mockLineItems);
const [lineErrors, setLineErrors] = useState<Record<string, LineValidationErrors>>({});
const [selectedLineIds, setSelectedLineIds] = useState<string[]>([]);
const [isBulkEditDialogOpen, setIsBulkEditDialogOpen] = useState(false);
const [bulkEditDraft, setBulkEditDraft] = useState<BulkEditDraft>(defaultBulkEditDraft);
const [bulkEditTarget, setBulkEditTarget] = useState<LineGridKey>('part');
const [layoutConfig, setLayoutConfig] = useState<FormLayoutConfig>(/* see §18 */);
const [formMessage, setFormMessage] = useState('');

const focusLineIdRef = useRef<string | null>(null);
const pendingMobileLineIdRef = useRef<string | null>(null);
const fieldRefs = useRef<Record<string, EditableGridCellElement | null>>({});

// ============================================================================
// The focus-after-add effect (§12 step 4). Without this, adding a row appends it
// but never moves focus, and the §22 acceptance check fails.
// ============================================================================

useEffect(() => {
  if (!focusLineIdRef.current) {
    return;
  }

  const field = fieldRefs.current[`${focusLineIdRef.current}:productCode`];
  if (field) {
    field.focus();
    focusLineIdRef.current = null;
  }
}, [lineItems]);

// ============================================================================
// A parts-only project should simplify this. In the original it falls back to the
// LABOUR catalogue, which is why an unmatched part code does not price at zero:
//
//   function getRateCatalogEntry(code: string) {
//     return getProductOption(code) ?? getLabourOption(code);
//   }
//
// If you drop labour entirely, use getProductOption alone and delete
// getLabourOption + labourOptions. See §9 and §19 defect 8.
// ============================================================================

```

### A14. The consumer

**Target path:** `src/pages/job-card/CreateJobCard.tsx (part-grid slices)` — 2281 lines

Nine contiguous slices of the page component, in source order, with their original line ranges marked. Together with A13 this is everything the Part Details grid needs from its consumer: the row model, the catalogues, the maths, `validateLine`, the column definitions, the view presets, the mobile configuration, the row-lifecycle handlers, and the grid instance itself. Labour-variant branches are left in place — parts and labour share this component (§6). Two caveats: the slices reference `JobCardData` and other identity-screen types that are **out of scope** (§1) — delete those references rather than chasing them; and the labour-only handlers are included only because they sit inside the same functions.

```tsx
// ──────────────────────────────────────────────────────────────────────────
// Types and interfaces
// source lines 77-245
// ──────────────────────────────────────────────────────────────────────────

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

interface LineItem {
  id: string;
  productCode: string;
  productName: string;
  description: string;
  uom: string;
  priority: '' | 'Low' | 'Medium' | 'High' | 'Critical';
  requirementDate: string;
  requestedQty: string;
  orderedQty: string;
  cancelledQty: string;
  cancellationReason: string;
  remarks: string;
  serviceType?: string;
  technician?: string;
  discountPercent?: string;
  recallCampaignReference?: string;
  repeatVisitReference?: string;
  labourStatus?: '' | 'Awaiting' | 'Started' | 'Paused' | 'Completed';
  pauseReason?: string;
  pauseRemarks?: string;
  startedAt?: string;
  endedAt?: string;
  isAutofilled?: boolean;
  isOutsideLabour?: boolean;
  recallPartAction?: RecallPartAction;
}

interface JobCardData {
  number: string;
  documentDate: string;
  title: string;
  requestor: string;
  department: string;
  costCenter: string;
  legalEntity: string;
  deliveryLocation: string;
  currency: string;
  neededByDate: string;
  validTillDate: string;
  priority: '' | 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Draft' | 'PendingApproval' | 'Approved' | 'Rejected' | 'Cancelled';
  supplier?: string;
  supplierContact?: string;
  referenceNumber: string;
  remarks: string;
  createdBy: string;
  createdOn: string;
  contractReference: string;
  budgetCode: string;
  glAccount: string;
  spendCategory: string;
  internalNotes: string;
  externalNotes: string;
  customerName?: string;
  vehicleRegistration?: string;
  vehicleModel?: string;
  vehicleVariant?: string;
  vehicleColor?: string;
  vehicleVin?: string;
  vehicleEngineNumber?: string;
  vehicleMobileNumber?: string;
  odometerReading?: number;
  serviceType?: string;
  clusterUnreadable?: boolean;
  lastRecordedOdometer?: number;
  lastRecordedDate?: string;
  intakeSource?: JobCardIntakeDraft['source'];
  approvalRequestedAt?: string;
  recallCampaignReference?: string;
  repeatVisitJobCardNumber?: string;
  hexUpdateInfo?: HexUpdateInfo;
  futureAdvise?: FutureAdviseItem[];
  promisedAt?: string;
  priorityFlaggedAt?: string;
  priorityReason?: JobCardPriorityReason;
  priorityDelayReason?: JobCardPriorityDelayReason;
  vasRenewals?: VasRenewalItem[];
  vasOffers?: VasOfferItem[];
  vasActiveContracts?: VasActiveContractItem[];
  recallDeclineReasons?: Record<string, string>;
  odometerAnomalyResolution?: 'replaced' | 'flagged';
  odometerReadingBeforeChange?: number;
  odometerLifetimeDistance?: number;
  estimatedDeliveryAt?: string;
  promisedDeliveryAt?: string;
  serviceAdvisorAssigned?: string;
  technicianAssigned?: string;
  finalInspectorAssigned?: string;
  floorSupervisorAssigned?: string;
  tripType?: 'Pickup' | 'Drop-off' | 'Both';
  estimatedTripDistanceKm?: number;
  insuranceCompany?: string;
  policyNumber?: string;
  claimNumber?: string;
  surveyorName?: string;
  surveyorContactNumber?: string;
  claimApprovalStatus?: '' | 'Pending' | 'Approved' | 'Rejected';
  lifecycleTimeline?: JobCardLifecycleEntry[];
}

interface LineValidationErrors {
  [fieldId: string]: string | undefined;
  productCode?: string;
  uom?: string;
  requestedQty?: string;
  cancelledQty?: string;
  cancellationReason?: string;
  remarks?: string;
  pauseReason?: string;
}

interface BulkEditDraft {
  priorityEnabled: boolean;
  priority: LineItem['priority'];
  requirementDateEnabled: boolean;
  requirementDate: string;
  remarksEnabled: boolean;
  remarks: string;
}

type EditableLineFieldName = keyof Pick<LineItem, 'productCode' | 'uom' | 'priority' | 'requirementDate' | 'requestedQty' | 'cancellationReason' | 'remarks' | 'serviceType' | 'technician' | 'discountPercent' | 'labourStatus' | 'pauseReason' | 'pauseRemarks' | 'startedAt' | 'endedAt'>;
type LineGridKey = 'part' | 'labour';
type CustomerProfileTabId = 'overview' | 'contact' | 'vehicles' | 'history';

const CUSTOMER_PROFILE_TABS: Array<{ id: CustomerProfileTabId; label: string; icon: LucideIcon }> = [
  { id: 'overview', label: 'Overview', icon: Eye },
  { id: 'contact', label: 'Contact', icon: Phone },
  { id: 'vehicles', label: 'Vehicles', icon: Car },
  { id: 'history', label: 'History', icon: Clock },
];

const RECALL_PART_ACTION_LABEL: Record<RecallPartAction, string> = {
  'mandatory-replacement': 'Mandatory replacement',
  'check-correct-with-replacement': 'Check & correct — replace if needed',
  'check-correct-no-replacement': 'Check & correct — no replacement',
};

const RECALL_PART_ACTION_TONE: Record<RecallPartAction, 'ok' | 'warn' | 'danger'> = {
  'mandatory-replacement': 'danger',
  'check-correct-with-replacement': 'warn',
  'check-correct-no-replacement': 'ok',
};

const JOB_CARD_LABOUR_SECTION_ID = 'job-card-labour-lines';

interface ProductOption {
  code: string;
  name: string;
  description: string;
  uoms: string[];
  hsnCode: string;
  rate: string;
  gstRate: number;
  suggestedLabourCodes?: string[];
}

interface LabourOption {
  code: string;
  name: string;
  sacCode: string;
  rate: string;
  gstRate: number;
  uoms: string[];
}


// ──────────────────────────────────────────────────────────────────────────
// Product catalogue (mock)
// source lines 330-400
// ──────────────────────────────────────────────────────────────────────────

const productOptions: ProductOption[] = [
  {
    code: 'P-1001',
    name: 'Industrial Bearing Assembly',
    description: 'Precision grade bearing assembly for conveyor equipment',
    uoms: ['Unit', 'Set'],
    hsnCode: '8482',
    rate: '450.00',
    gstRate: 18,
    suggestedLabourCodes: ['L-2001'],
  },
  {
    code: 'P-1002',
    name: 'Stainless Steel Fasteners Kit',
    description: 'Fasteners kit covering M10 to M20 sizes',
    uoms: ['Box', 'Unit'],
    hsnCode: '7318',
    rate: '120.00',
    gstRate: 18,
    suggestedLabourCodes: ['L-2004'],
  },
  {
    code: 'P-1003',
    name: 'Hydraulic Seal Pack',
    description: 'High-pressure seal pack for maintenance shutdowns',
    uoms: ['Pack', 'Unit'],
    hsnCode: '4016',
    rate: '210.00',
    gstRate: 12,
    suggestedLabourCodes: ['L-2005'],
  },
  // Recall parts — sourced from NEXON_RECALLS (customerProfileData.ts), added so the recall
  // Accept flow's newly-created lines resolve to a real catalogue entry (code/UOM/rate) instead
  // of a blank "Select product" cell and a ₹0.00 amount.
  {
    code: 'AB-44210',
    name: 'Airbag inflator, driver side',
    description: 'Recall replacement part — driver-side airbag inflator',
    uoms: ['Unit'],
    hsnCode: '8708',
    rate: '3500.00',
    gstRate: 28,
  },
  {
    code: 'HC-2210',
    name: 'Hydraulic hose clamp, front subframe',
    description: 'Recall part — hydraulic brake hose clamp, front subframe mount',
    uoms: ['Unit'],
    hsnCode: '8708',
    rate: '150.00',
    gstRate: 18,
  },
  {
    code: 'HC-2211',
    name: 'Hydraulic hose clamp, rear subframe',
    description: 'Recall part — hydraulic brake hose clamp, rear subframe mount',
    uoms: ['Unit'],
    hsnCode: '8708',
    rate: '150.00',
    gstRate: 18,
  },
  {
    code: 'FC-7790',
    name: 'Fuel filler cap seal',
    description: 'Recall part — fuel filler cap seal',
    uoms: ['Unit'],
    hsnCode: '8708',
    rate: '80.00',
    gstRate: 18,
  },
];


// ──────────────────────────────────────────────────────────────────────────
// Labour catalogue — needed only because getRateCatalogEntry falls back to it (§9)
// source lines 402-448
// ──────────────────────────────────────────────────────────────────────────

const labourOptions: LabourOption[] = [
  { code: 'L-2001', name: 'Wheel Alignment & Balancing', sacCode: '998714', rate: '350.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-2002', name: 'Engine Diagnostic Check', sacCode: '998714', rate: '500.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-2003', name: 'Brake System Repair Labour', sacCode: '998714', rate: '400.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-2004', name: 'General Service Labour', sacCode: '998714', rate: '600.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-2005', name: 'Hydraulic System Repair Labour', sacCode: '998713', rate: '800.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  // Recall labour — sourced from NEXON_RECALLS (customerProfileData.ts), see the productOptions
  // comment above for why these entries exist.
  { code: 'L-4471', name: 'Airbag inflator inspection and replacement', sacCode: '998714', rate: '600.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-4488', name: 'Hose clamp torque recheck', sacCode: '998714', rate: '400.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-4502', name: 'Fuel filler cap seal inspection and replacement', sacCode: '998714', rate: '400.00', gstRate: 18, uoms: ['Hour', 'Job'] },
];

// Labour operations that require sending the vehicle to an outside specialist vendor,
// rather than being completed in-house.
const OUTSIDE_LABOUR_CODES = new Set(['L-2005']);

// Mock value for this iteration — would be sourced from an admin-configurable business setting in a future pass.
const PRIORITY_JOB_CARD_SLA_HOURS = 2;

const JOB_CARD_SERVICE_TYPE_LABOUR_MAP: Record<string, string[]> = {
  'General Service': ['L-2004'],
  'Running Repair': ['L-2002', 'L-2003'],
  'Free Service': ['L-2004'],
  'Scheduled Service': ['L-2001', 'L-2004'],
  'Accident / Insurance': ['L-2005'],
  'Recall Campaign': ['L-2002'],
  'Pre-delivery Inspection': ['L-2002'],
};

const linePriorityOptions = [
  { value: '', label: 'Select priority' },
  { value: 'Low', label: 'Low' },
  { value: 'Medium', label: 'Medium' },
  { value: 'High', label: 'High' },
  { value: 'Critical', label: 'Critical' },
];

const defaultBulkEditDraft: BulkEditDraft = {
  priorityEnabled: false,
  priority: '',
  requirementDateEnabled: false,
  requirementDate: '',
  remarksEnabled: false,
  remarks: '',
};


// ──────────────────────────────────────────────────────────────────────────
// Select option lists
// source lines 432-465
// ──────────────────────────────────────────────────────────────────────────

const linePriorityOptions = [
  { value: '', label: 'Select priority' },
  { value: 'Low', label: 'Low' },
  { value: 'Medium', label: 'Medium' },
  { value: 'High', label: 'High' },
  { value: 'Critical', label: 'Critical' },
];

const defaultBulkEditDraft: BulkEditDraft = {
  priorityEnabled: false,
  priority: '',
  requirementDateEnabled: false,
  requirementDate: '',
  remarksEnabled: false,
  remarks: '',
};

const cancellationReasonOptions = [
  { value: '', label: 'Select reason' },
  { value: 'Scope Change', label: 'Scope Change' },
  { value: 'Demand Reduced', label: 'Demand Reduced' },
  { value: 'Supplier Constraint', label: 'Supplier Constraint' },
  { value: 'Requirement Withdrawn', label: 'Requirement Withdrawn' },
];

const pauseReasonOptions = [
  { value: '', label: 'Select reason' },
  { value: 'Awaiting Parts', label: 'Awaiting Parts' },
  { value: 'Awaiting Customer Approval', label: 'Awaiting Customer Approval' },
  { value: 'Technician Reassigned', label: 'Technician Reassigned' },
  { value: 'Bay Unavailable', label: 'Bay Unavailable' },
];

type LabourStatus = 'Awaiting' | 'Started' | 'Paused' | 'Completed';


// ──────────────────────────────────────────────────────────────────────────
// Utility functions — all derived-value maths (§9)
// source lines 548-724
// ──────────────────────────────────────────────────────────────────────────

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function parseDecimal(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDecimal(value: number): string {
  return value.toFixed(2);
}

function formatCount(value: number): string {
  return Number.isInteger(value)
    ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value)
    : new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function isValidDecimalInput(value: string): boolean {
  return /^(\d+(\.\d{0,2})?|\.\d{0,2})?$/.test(value);
}

function getProductOption(code: string): ProductOption | undefined {
  return productOptions.find((product) => product.code === code);
}

function getLabourOption(code: string): LabourOption | undefined {
  return labourOptions.find((labour) => labour.code === code);
}

function getRateCatalogEntry(code: string): { rate: string; gstRate: number } | undefined {
  return getProductOption(code) ?? getLabourOption(code);
}

function getPendingQty(line: LineItem): number {
  return parseDecimal(line.requestedQty) - parseDecimal(line.orderedQty) - parseDecimal(line.cancelledQty);
}

function getLineRate(line: LineItem): number {
  return parseDecimal(getRateCatalogEntry(line.productCode)?.rate ?? '');
}

function getLineGstRate(line: LineItem): number {
  return getRateCatalogEntry(line.productCode)?.gstRate ?? 0;
}

function getLineBaseAmount(line: LineItem): number {
  return parseDecimal(line.requestedQty) * getLineRate(line);
}

function getLineDiscountAmount(line: LineItem): number {
  const percent = Math.min(100, Math.max(0, parseDecimal(line.discountPercent ?? '')));
  return getLineBaseAmount(line) * (percent / 100);
}

function getLineTaxableAmount(line: LineItem): number {
  return Math.max(getLineBaseAmount(line) - getLineDiscountAmount(line), 0);
}

function getLineCgstPercent(line: LineItem): number {
  return getLineGstRate(line) / 2;
}

function getLineSgstPercent(line: LineItem): number {
  return getLineGstRate(line) / 2;
}

function getLineCgstAmount(line: LineItem): number {
  return (getLineTaxableAmount(line) * getLineCgstPercent(line)) / 100;
}

function getLineSgstAmount(line: LineItem): number {
  return (getLineTaxableAmount(line) * getLineSgstPercent(line)) / 100;
}

function getLineTotalAmount(line: LineItem): number {
  return getLineTaxableAmount(line) + getLineCgstAmount(line) + getLineSgstAmount(line);
}

function toDateTimeLocalString(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function applyLabourStatusTransition(
  line: LineItem,
  nextStatus: NonNullable<LineItem['labourStatus']>,
  nowLocal: string
): LineItem {
  const next: LineItem = { ...line, labourStatus: nextStatus };

  if (nextStatus === 'Started') {
    if (!next.startedAt) {
      next.startedAt = nowLocal;
    }
    if (line.labourStatus === 'Completed') {
      next.endedAt = '';
    }
  }

  if (nextStatus === 'Completed' && !next.endedAt) {
    next.endedAt = nowLocal;
  }

  return next;
}

function getLineStatus(line: LineItem): 'Open' | 'Partially Cancelled' | 'Partially Ordered' | 'Fully Ordered' | 'Cancelled' {
  const requestedQty = parseDecimal(line.requestedQty);
  const orderedQty = parseDecimal(line.orderedQty);
  const cancelledQty = parseDecimal(line.cancelledQty);
  const pendingQty = Math.max(getPendingQty(line), 0);

  if (requestedQty <= 0) {
    return 'Open';
  }

  if (orderedQty === 0 && cancelledQty === 0 && pendingQty > 0) {
    return 'Open';
  }

  if (orderedQty === 0 && cancelledQty > 0 && pendingQty > 0) {
    return 'Partially Cancelled';
  }

  if (orderedQty === requestedQty && cancelledQty === 0 && pendingQty === 0) {
    return 'Fully Ordered';
  }

  if (orderedQty === 0 && cancelledQty === requestedQty && pendingQty === 0) {
    return 'Cancelled';
  }

  return 'Partially Ordered';
}

function createEmptyLine(index: number, idPrefix = 'line'): LineItem {
  return {
    id: `${idPrefix}-${Date.now()}-${index}`,
    productCode: '',
    productName: '',
    description: '',
    uom: '',
    priority: '',
    requirementDate: '',
    requestedQty: '',
    orderedQty: '0.00',
    cancelledQty: '0.00',
    cancellationReason: '',
    remarks: '',
  };
}

function isBlankDraftLine(line: LineItem): boolean {
  return (
    line.productCode === '' &&
    line.productName === '' &&
    line.description === '' &&
    line.uom === '' &&
    line.priority === '' &&
    line.requirementDate === '' &&
    line.requestedQty === '' &&
    parseDecimal(line.orderedQty) === 0 &&
    parseDecimal(line.cancelledQty) === 0 &&
    line.cancellationReason === '' &&
    line.remarks === '' &&
    !line.serviceType &&
    !line.technician &&
    !line.discountPercent &&
    !line.labourStatus &&
    !line.startedAt &&
    !line.endedAt &&
    !line.pauseReason &&
    !line.pauseRemarks
  );
}


// ──────────────────────────────────────────────────────────────────────────
// LineItemsSection — column definitions, view presets, mobile config, grid wiring
// source lines 813-1896
// ──────────────────────────────────────────────────────────────────────────

const LineItemsSection: React.FC<{
  variant: 'part' | 'labour';
  gridId: string;
  title: string;
  lineLabel: string;
  lineLabelPlural: string;
  emptyState: React.ReactNode;
  selectionAriaLabel: string;
  productCodeDataTour?: string;
  requestedQtyDataTour?: string;
  headerActions?: React.ReactNode;
  mobileEditorTitle: (line: LineItem, index: number) => string;
  items: LineItem[];
  lineErrors: Record<string, LineValidationErrors>;
  selectedLineIds: string[];
  onAddLine: (context?: EditableGridAddRowContext) => string | undefined;
  onMobileLineEditorClose: (lineId: string, line: LineItem) => void;
  onDuplicateLine: (lineId: string) => void;
  onDeleteLine: (lineId: string) => void;
  onSelectedLineIdsChange: (lineIds: string[]) => void;
  onOpenBulkEdit: () => void;
  onBulkDuplicateLines: () => void;
  onBulkDeleteLines: () => void;
  onFieldChange: (lineId: string, fieldName: EditableLineFieldName, value: string) => void;
  onNumericBlur: (lineId: string, fieldName: 'requestedQty') => void;
  onLineBlur: (lineId: string) => void;
  onIncompleteLine: (line: LineItem) => void;
  isLineComplete: (line: LineItem) => boolean;
  setFieldRef: (
    lineId: string,
    fieldName: EditableLineFieldName
  ) => (element: EditableGridCellElement | null) => void;
  gridColumns: FormLayoutGridColumn[];
  getRowSelectable?: (line: LineItem) => boolean;
  isRowDeletable?: (line: LineItem) => boolean;
}> = ({
  variant,
  gridId,
  title,
  lineLabel,
  lineLabelPlural,
  emptyState,
  selectionAriaLabel,
  productCodeDataTour,
  requestedQtyDataTour,
  headerActions,
  mobileEditorTitle,
  items,
  lineErrors,
  selectedLineIds,
  onAddLine,
  onMobileLineEditorClose,
  onDuplicateLine,
  onDeleteLine,
  onSelectedLineIdsChange,
  onOpenBulkEdit,
  onBulkDuplicateLines,
  onBulkDeleteLines,
  onFieldChange,
  onNumericBlur,
  onLineBlur,
  onIncompleteLine,
  isLineComplete,
  setFieldRef,
  gridColumns,
  getRowSelectable,
  isRowDeletable,
}) => {
  const totalRequestedQty = items.reduce((sum, item) => sum + parseDecimal(item.requestedQty), 0);
  const totalOrderedQty = items.reduce((sum, item) => sum + parseDecimal(item.orderedQty), 0);
  const totalCancelledQty = items.reduce((sum, item) => sum + parseDecimal(item.cancelledQty), 0);
  const totalPendingQty = items.reduce((sum, item) => sum + Math.max(getPendingQty(item), 0), 0);
  const totalTaxableAmount = items.reduce((sum, item) => sum + getLineTaxableAmount(item), 0);
  const totalAmount = items.reduce((sum, item) => sum + getLineTotalAmount(item), 0);

  const bulkActions = useMemo<EditableGridBulkAction<LineItem>[]>(() => {
    const baseActions: EditableGridBulkAction<LineItem>[] = [
      {
        id: 'bulk-edit',
        label: 'Bulk edit',
        icon: <PencilLine size={14} aria-hidden="true" />,
        tone: 'primary',
        onAction: onOpenBulkEdit,
      },
      {
        id: 'duplicate',
        label: 'Duplicate',
        icon: <Copy size={14} aria-hidden="true" />,
        onAction: onBulkDuplicateLines,
      },
      {
        id: 'delete',
        label: 'Delete',
        icon: <Trash2 size={14} aria-hidden="true" />,
        tone: 'danger',
        onAction: onBulkDeleteLines,
      },
    ];

    if (variant !== 'labour') {
      return baseActions;
    }

    return baseActions.filter((action) => action.id === 'bulk-edit');
  }, [onBulkDeleteLines, onBulkDuplicateLines, onOpenBulkEdit, variant]);

  const editableColumns = useMemo<EditableGridColumn<LineItem>[]>(() => {
    const baseColumns: EditableGridColumn<LineItem>[] = [
    {
      id: 'productCode',
      label: 'Product Code',
      kind: 'lookup',
      width: 228,
      minWidth: 196,
      locked: true,
      pinned: 'left',
      hideable: false,
      mobilePriority: 1,
      required: true,
      getValue: (line) => line.productCode,
      inputRef: (line, element) => setFieldRef(line.id, 'productCode')(element),
      dataTour: (_line, index) => index === 0 ? productCodeDataTour : undefined,
      lookupTitle: variant === 'labour' ? 'Select Labour' : 'Select Product',
      searchPlaceholder: variant === 'labour' ? 'Search labour code or name' : 'Search product code or name',
      searchable: true,
      options: variant === 'labour'
        ? [
            { value: '', label: 'Select labour' },
            ...labourOptions.map((option) => ({
              value: option.code,
              label: `${option.code} - ${option.name}`,
            })),
          ]
        : [
            { value: '', label: 'Select product' },
            ...productOptions.map((option) => ({
              value: option.code,
              label: `${option.code} - ${option.name}`,
            })),
          ],
      onChange: (line, value) => onFieldChange(line.id, 'productCode', value),
      onBlur: (line) => onLineBlur(line.id),
    },
    {
      id: 'productName',
      label: 'Product Name',
      kind: 'computed',
      width: 210,
      minWidth: 180,
      mobilePriority: 2,
      readOnly: true,
      getValue: (line) => line.productName,
    },
    {
      id: 'description',
      label: 'Description',
      kind: 'computed',
      width: 260,
      minWidth: 220,
      readOnly: true,
      getValue: (line) => line.description,
    },
    {
      id: 'uom',
      label: 'UOM',
      kind: 'select',
      width: 128,
      minWidth: 112,
      locked: true,
      hideable: false,
      mobilePriority: 3,
      required: true,
      getValue: (line) => line.uom,
      inputRef: (line, element) => setFieldRef(line.id, 'uom')(element),
      options: (line) => {
        const catalogEntry = variant === 'labour' ? getLabourOption(line.productCode) : getProductOption(line.productCode);
        return [
          { value: '', label: 'Select UOM' },
          ...((catalogEntry?.uoms ?? []).map((uom) => ({ value: uom, label: uom }))),
        ];
      },
      onChange: (line, value) => onFieldChange(line.id, 'uom', value),
      onBlur: (line) => onLineBlur(line.id),
    },
    {
      id: 'priority',
      label: 'Priority',
      kind: 'select',
      width: 148,
      minWidth: 128,
      getValue: (line) => line.priority,
      inputRef: (line, element) => setFieldRef(line.id, 'priority')(element),
      options: linePriorityOptions,
      mobileControlPresentation: 'segmented',
      onChange: (line, value) => onFieldChange(line.id, 'priority', value),
    },
    {
      id: 'requirementDate',
      label: 'Requirement Date',
      kind: 'date',
      width: 168,
      minWidth: 148,
      getValue: (line) => line.requirementDate,
      inputRef: (line, element) => setFieldRef(line.id, 'requirementDate')(element),
      onChange: (line, value) => onFieldChange(line.id, 'requirementDate', value),
    },
    {
      id: 'requestedQty',
      label: 'Requested Qty.',
      kind: 'number',
      align: 'right',
      width: 148,
      minWidth: 124,
      locked: true,
      hideable: false,
      mobilePriority: 4,
      required: true,
      placeholder: '0.00',
      inputMode: 'decimal',
      getValue: (line) => line.requestedQty,
      inputRef: (line, element) => setFieldRef(line.id, 'requestedQty')(element),
      dataTour: (_line, index) => index === 0 ? requestedQtyDataTour : undefined,
      onChange: (line, value) => onFieldChange(line.id, 'requestedQty', value),
      onBlur: (line) => onNumericBlur(line.id, 'requestedQty'),
    },
    {
      id: 'orderedQty',
      label: variant === 'part' ? 'Issued Qty.' : 'Ordered Qty.',
      kind: 'computed',
      align: 'right',
      width: 148,
      minWidth: 124,
      locked: true,
      hideable: false,
      mobilePriority: 6,
      readOnly: true,
      className: 'editable-transaction-grid__control--number',
      getValue: (line) => parseDecimal(line.orderedQty),
      format: (value) => formatDecimal(Number(value) || 0),
    },
    {
      id: 'cancelledQty',
      label: 'Cancelled Qty.',
      kind: 'computed',
      align: 'right',
      width: 148,
      minWidth: 124,
      locked: true,
      hideable: false,
      mobilePriority: 7,
      readOnly: true,
      className: 'editable-transaction-grid__control--number',
      getValue: (line) => parseDecimal(line.cancelledQty),
      format: (value) => formatDecimal(Number(value) || 0),
    },
    {
      id: 'pendingQty',
      label: 'Pending Qty.',
      kind: 'computed',
      align: 'right',
      width: 148,
      minWidth: 124,
      locked: true,
      hideable: false,
      mobilePriority: 5,
      readOnly: true,
      className: 'editable-transaction-grid__control--number',
      getValue: (line) => Math.max(getPendingQty(line), 0),
      format: (value) => formatDecimal(Number(value) || 0),
    },
    {
      id: 'status',
      label: 'Status',
      kind: 'status',
      width: 168,
      minWidth: 148,
      mobilePriority: 8,
      readOnly: true,
      getValue: (line) => getLineStatus(line),
      renderDisplay: (line) => <StatusBadge kind="line-status" value={getLineStatus(line)} />,
    },
    {
      id: 'cancellationReason',
      label: 'Cancellation Reason',
      kind: 'select',
      width: 210,
      minWidth: 180,
      getValue: (line) => line.cancellationReason,
      inputRef: (line, element) => setFieldRef(line.id, 'cancellationReason')(element),
      options: cancellationReasonOptions,
      disabled: (line) => parseDecimal(line.cancelledQty) <= 0,
      onChange: (line, value) => onFieldChange(line.id, 'cancellationReason', value),
      onBlur: (line) => onLineBlur(line.id),
    },
    {
      id: 'remarks',
      label: 'Remarks',
      kind: 'remarks',
      width: 240,
      minWidth: 200,
      placeholder: 'Add remarks... (max 500 characters)',
      maxLength: 500,
      getValue: (line) => line.remarks,
      inputRef: (line, element) => setFieldRef(line.id, 'remarks')(element),
      onChange: (line, value) => onFieldChange(line.id, 'remarks', value),
      onBlur: (line) => onLineBlur(line.id),
    },
    ];

    const moneyFormat = (value: unknown) => formatDecimal(Number(value) || 0);
    const percentFormat = (value: unknown) => `${formatDecimal(Number(value) || 0)}%`;

    if (variant === 'labour') {
      const labourBaseColumns = baseColumns.filter(
        (column) => !['priority', 'requirementDate', 'orderedQty', 'cancelledQty', 'pendingQty', 'status'].includes(column.id)
      );

      return [
        ...labourBaseColumns,
        {
          id: 'flags',
          label: '',
          kind: 'computed',
          width: 40,
          minWidth: 40,
          locked: true,
          pinned: 'left',
          hideable: false,
          readOnly: true,
          getValue: () => '',
          renderDisplay: (line) => {
            const hasRecall = Boolean(line.recallCampaignReference);
            const hasRepeat = Boolean(line.repeatVisitReference);
            const hasAutofill = Boolean(line.isAutofilled);
            if (!hasRecall && !hasRepeat && !hasAutofill) {
              return null;
            }
            return (
              <span className="job-card-line-flags">
                {hasRecall && (
                  <AlertTriangle
                    size={14}
                    className="job-card-line-flags__icon job-card-line-flags__icon--recall"
                    title={`Recall ${line.recallCampaignReference}`}
                    aria-label={`Recall ${line.recallCampaignReference}`}
                  />
                )}
                {hasRepeat && (
                  <RotateCcw
                    size={14}
                    className="job-card-line-flags__icon job-card-line-flags__icon--repeat"
                    title={`Repeat visit ${line.repeatVisitReference}`}
                    aria-label={`Repeat visit ${line.repeatVisitReference}`}
                  />
                )}
                {hasAutofill && (
                  <Sparkles
                    size={14}
                    className="job-card-line-flags__icon job-card-line-flags__icon--autofill"
                    title="Added via Autofill"
                    aria-label="Added via Autofill"
                  />
                )}
              </span>
            );
          },
        },
        {
          id: 'sacCode',
          label: 'SAC',
          kind: 'computed',
          width: 110,
          minWidth: 96,
          readOnly: true,
          getValue: (line) => getLabourOption(line.productCode)?.sacCode ?? '',
        },
        {
          id: 'serviceType',
          label: 'Service Type',
          kind: 'select',
          width: 176,
          minWidth: 156,
          getValue: (line) => line.serviceType ?? '',
          inputRef: (line, element) => setFieldRef(line.id, 'serviceType')(element),
          options: JOB_CARD_SERVICE_TYPE_OPTIONS,
          onChange: (line, value) => onFieldChange(line.id, 'serviceType', value),
          onBlur: (line) => onLineBlur(line.id),
        },
        {
          id: 'technician',
          label: 'Technician',
          kind: 'select',
          width: 196,
          minWidth: 168,
          getValue: (line) => line.technician ?? '',
          inputRef: (line, element) => setFieldRef(line.id, 'technician')(element),
          options: (line) => [
            { value: '', label: 'Select technician' },
            ...getJobCardStaffAssignment(JOB_CARD_TECHNICIAN_ROSTER, line.technician).options,
          ],
          onChange: (line, value) => onFieldChange(line.id, 'technician', value),
          onBlur: (line) => onLineBlur(line.id),
        },
        {
          id: 'rate',
          label: 'Rate',
          kind: 'computed',
          align: 'right',
          width: 120,
          minWidth: 104,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineRate(line),
          format: moneyFormat,
        },
        {
          id: 'startedAt',
          label: 'Start Date & Time',
          kind: 'date',
          dateInputType: 'datetime-local',
          width: 196,
          minWidth: 176,
          getValue: (line) => line.startedAt ?? '',
          inputRef: (line, element) => setFieldRef(line.id, 'startedAt')(element),
          onChange: (line, value) => onFieldChange(line.id, 'startedAt', value),
          onBlur: (line) => onLineBlur(line.id),
        },
        {
          id: 'endedAt',
          label: 'End Date & Time',
          kind: 'date',
          dateInputType: 'datetime-local',
          width: 196,
          minWidth: 176,
          getValue: (line) => line.endedAt ?? '',
          inputRef: (line, element) => setFieldRef(line.id, 'endedAt')(element),
          onChange: (line, value) => onFieldChange(line.id, 'endedAt', value),
          onBlur: (line) => onLineBlur(line.id),
        },
        {
          id: 'discountPercent',
          label: 'Discount %',
          kind: 'number',
          align: 'right',
          width: 128,
          minWidth: 108,
          placeholder: '0.00',
          inputMode: 'decimal',
          getValue: (line) => line.discountPercent ?? '',
          inputRef: (line, element) => setFieldRef(line.id, 'discountPercent')(element),
          onChange: (line, value) => onFieldChange(line.id, 'discountPercent', value),
          onBlur: (line) => onLineBlur(line.id),
        },
        {
          id: 'discountAmount',
          label: 'Discount Amount',
          kind: 'computed',
          align: 'right',
          width: 148,
          minWidth: 124,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineDiscountAmount(line),
          format: moneyFormat,
        },
        {
          id: 'taxableAmount',
          label: 'Taxable Amount',
          kind: 'computed',
          align: 'right',
          width: 148,
          minWidth: 124,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineTaxableAmount(line),
          format: moneyFormat,
        },
        {
          id: 'cgstPercent',
          label: 'CGST %',
          kind: 'computed',
          align: 'right',
          width: 108,
          minWidth: 92,
          readOnly: true,
          getValue: (line) => getLineCgstPercent(line),
          format: percentFormat,
        },
        {
          id: 'cgstAmount',
          label: 'CGST Amount',
          kind: 'computed',
          align: 'right',
          width: 132,
          minWidth: 112,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineCgstAmount(line),
          format: moneyFormat,
        },
        {
          id: 'sgstPercent',
          label: 'SGST %',
          kind: 'computed',
          align: 'right',
          width: 108,
          minWidth: 92,
          readOnly: true,
          getValue: (line) => getLineSgstPercent(line),
          format: percentFormat,
        },
        {
          id: 'sgstAmount',
          label: 'SGST Amount',
          kind: 'computed',
          align: 'right',
          width: 132,
          minWidth: 112,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineSgstAmount(line),
          format: moneyFormat,
        },
        {
          id: 'totalAmount',
          label: 'Total Amount',
          kind: 'computed',
          align: 'right',
          width: 148,
          minWidth: 124,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineTotalAmount(line),
          format: moneyFormat,
        },
        {
          id: 'action',
          label: 'Action',
          kind: 'computed',
          width: 168,
          minWidth: 148,
          locked: true,
          pinned: 'right',
          hideable: false,
          readOnly: true,
          getValue: () => '',
          renderDisplay: (line, context) => {
            const currentStatus = line.labourStatus || 'Awaiting';
            const setStatus = (nextStatus: NonNullable<LineItem['labourStatus']>) => {
              onFieldChange(line.id, 'labourStatus', nextStatus);
              onLineBlur(line.id);
            };
            const rowIndex = context.rowIndex;

            return (
              <div className="job-card-labour-status-control">
                <div className="editable-transaction-grid__row-actions">
                  {currentStatus === 'Awaiting' && (
                    <Tooltip title="Start" arrow placement="top">
                      <button
                        type="button"
                        className="editable-transaction-grid__icon-action editable-transaction-grid__icon-action--start"
                        aria-label={`Start line ${rowIndex + 1}`}
                        onClick={() => setStatus('Started')}
                      >
                        <Play size={14} aria-hidden="true" />
                      </button>
                    </Tooltip>
                  )}
                  {currentStatus === 'Started' && (
                    <>
                      <Tooltip title="Pause" arrow placement="top">
                        <button
                          type="button"
                          className="editable-transaction-grid__icon-action editable-transaction-grid__icon-action--pause"
                          aria-label={`Pause line ${rowIndex + 1}`}
                          onClick={() => setStatus('Paused')}
                        >
                          <Pause size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                      <Tooltip title="Complete" arrow placement="top">
                        <button
                          type="button"
                          className="editable-transaction-grid__icon-action editable-transaction-grid__icon-action--complete"
                          aria-label={`Complete line ${rowIndex + 1}`}
                          onClick={() => setStatus('Completed')}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                    </>
                  )}
                  {currentStatus === 'Paused' && (
                    <>
                      <Tooltip title="Resume" arrow placement="top">
                        <button
                          type="button"
                          className="editable-transaction-grid__icon-action editable-transaction-grid__icon-action--start"
                          aria-label={`Resume line ${rowIndex + 1}`}
                          onClick={() => setStatus('Started')}
                        >
                          <Play size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                      <Tooltip title="Complete" arrow placement="top">
                        <button
                          type="button"
                          className="editable-transaction-grid__icon-action editable-transaction-grid__icon-action--complete"
                          aria-label={`Complete line ${rowIndex + 1}`}
                          onClick={() => setStatus('Completed')}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                    </>
                  )}
                  {currentStatus === 'Completed' && (
                    <Tooltip title="Reopen" arrow placement="top">
                      <button
                        type="button"
                        className="editable-transaction-grid__icon-action"
                        aria-label={`Reopen line ${rowIndex + 1}`}
                        onClick={() => setStatus('Started')}
                      >
                        <Undo2 size={14} aria-hidden="true" />
                      </button>
                    </Tooltip>
                  )}
                  <Tooltip title="Delete line" arrow placement="top">
                    <button
                      type="button"
                      className="editable-transaction-grid__icon-action editable-transaction-grid__delete"
                      aria-label={`Delete line ${rowIndex + 1}`}
                      onClick={() => onDeleteLine(line.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </Tooltip>
                </div>
                {currentStatus === 'Paused' && (
                  <div className="job-card-labour-status-control__pause-fields">
                    <select
                      className="job-card-labour-status-control__pause-reason"
                      value={line.pauseReason ?? ''}
                      onChange={(event) => onFieldChange(line.id, 'pauseReason', event.target.value)}
                      onBlur={() => onLineBlur(line.id)}
                      aria-label="Pause reason"
                    >
                      {pauseReasonOptions.map((option) => (
                        <option key={option.value || 'blank'} value={option.value}>
                          {option.value ? option.label : 'Select pause reason'}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      className="job-card-labour-status-control__pause-remarks"
                      placeholder="Pause remarks (optional)"
                      maxLength={500}
                      value={line.pauseRemarks ?? ''}
                      onChange={(event) => onFieldChange(line.id, 'pauseRemarks', event.target.value.slice(0, 500))}
                      onBlur={() => onLineBlur(line.id)}
                      aria-label="Pause remarks"
                    />
                  </div>
                )}
              </div>
            );
          },
        },
      ];
    }

    return [
      ...baseColumns,
      {
        id: 'flags',
        label: '',
        kind: 'computed',
        width: 40,
        minWidth: 40,
        locked: true,
        pinned: 'left',
        hideable: false,
        readOnly: true,
        getValue: () => '',
        renderDisplay: (line) => {
          const hasRecall = Boolean(line.recallCampaignReference);
          const hasRepeat = Boolean(line.repeatVisitReference);
          if (!hasRecall && !hasRepeat) {
            return null;
          }
          return (
            <span className="job-card-line-flags">
              {hasRecall && (
                <AlertTriangle
                  size={14}
                  className="job-card-line-flags__icon job-card-line-flags__icon--recall"
                  title={`Recall ${line.recallCampaignReference}`}
                  aria-label={`Recall ${line.recallCampaignReference}`}
                />
              )}
              {hasRepeat && (
                <RotateCcw
                  size={14}
                  className="job-card-line-flags__icon job-card-line-flags__icon--repeat"
                  title={`Repeat visit ${line.repeatVisitReference}`}
                  aria-label={`Repeat visit ${line.repeatVisitReference}`}
                />
              )}
            </span>
          );
        },
      },
      {
        id: 'hsnCode',
        label: 'HSN',
        kind: 'computed',
        width: 110,
        minWidth: 96,
        readOnly: true,
        getValue: (line) => getProductOption(line.productCode)?.hsnCode ?? '',
      },
      {
        id: 'serviceType',
        label: 'Service Type',
        kind: 'select',
        width: 176,
        minWidth: 156,
        getValue: (line) => line.serviceType ?? '',
        inputRef: (line, element) => setFieldRef(line.id, 'serviceType')(element),
        options: JOB_CARD_SERVICE_TYPE_OPTIONS,
        onChange: (line, value) => onFieldChange(line.id, 'serviceType', value),
        onBlur: (line) => onLineBlur(line.id),
      },
      {
        id: 'technician',
        label: 'Technician',
        kind: 'select',
        width: 196,
        minWidth: 168,
        getValue: (line) => line.technician ?? '',
        inputRef: (line, element) => setFieldRef(line.id, 'technician')(element),
        options: (line) => [
          { value: '', label: 'Select technician' },
          ...getJobCardStaffAssignment(JOB_CARD_TECHNICIAN_ROSTER, line.technician).options,
        ],
        onChange: (line, value) => onFieldChange(line.id, 'technician', value),
        onBlur: (line) => onLineBlur(line.id),
      },
      {
        id: 'rate',
        label: 'Rate',
        kind: 'computed',
        align: 'right',
        width: 120,
        minWidth: 104,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineRate(line),
        format: moneyFormat,
      },
      {
        id: 'discountPercent',
        label: 'Discount %',
        kind: 'number',
        align: 'right',
        width: 128,
        minWidth: 108,
        placeholder: '0.00',
        inputMode: 'decimal',
        getValue: (line) => line.discountPercent ?? '',
        inputRef: (line, element) => setFieldRef(line.id, 'discountPercent')(element),
        onChange: (line, value) => onFieldChange(line.id, 'discountPercent', value),
        onBlur: (line) => onLineBlur(line.id),
      },
      {
        id: 'discountAmount',
        label: 'Discount Amount',
        kind: 'computed',
        align: 'right',
        width: 148,
        minWidth: 124,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineDiscountAmount(line),
        format: moneyFormat,
      },
      {
        id: 'taxableAmount',
        label: 'Taxable Amount',
        kind: 'computed',
        align: 'right',
        width: 148,
        minWidth: 124,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineTaxableAmount(line),
        format: moneyFormat,
      },
      {
        id: 'cgstPercent',
        label: 'CGST %',
        kind: 'computed',
        align: 'right',
        width: 108,
        minWidth: 92,
        readOnly: true,
        getValue: (line) => getLineCgstPercent(line),
        format: percentFormat,
      },
      {
        id: 'cgstAmount',
        label: 'CGST Amount',
        kind: 'computed',
        align: 'right',
        width: 132,
        minWidth: 112,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineCgstAmount(line),
        format: moneyFormat,
      },
      {
        id: 'sgstPercent',
        label: 'SGST %',
        kind: 'computed',
        align: 'right',
        width: 108,
        minWidth: 92,
        readOnly: true,
        getValue: (line) => getLineSgstPercent(line),
        format: percentFormat,
      },
      {
        id: 'sgstAmount',
        label: 'SGST Amount',
        kind: 'computed',
        align: 'right',
        width: 132,
        minWidth: 112,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineSgstAmount(line),
        format: moneyFormat,
      },
      {
        id: 'totalAmount',
        label: 'Total Amount',
        kind: 'computed',
        align: 'right',
        width: 148,
        minWidth: 124,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineTotalAmount(line),
        format: moneyFormat,
      },
      {
        id: 'action',
        label: 'Action',
        kind: 'actions',
        width: 72,
        minWidth: 72,
        locked: true,
        pinned: 'right',
        hideable: false,
      },
    ];
  }, [onDeleteLine, onFieldChange, onLineBlur, onNumericBlur, productCodeDataTour, requestedQtyDataTour, setFieldRef, variant]);

  const gridViewPresets = useMemo<EditableGridViewPreset[]>(() => {
    if (variant === 'labour') {
      return [
        {
          id: 'entry',
          label: 'Entry',
          columnIds: ['flags', 'productCode', 'productName', 'sacCode', 'serviceType', 'technician', 'requestedQty', 'rate', 'action'],
          description: 'Capture the labour operation, its assignment, and units.',
        },
        {
          id: 'progress',
          label: 'Progress',
          columnIds: ['flags', 'productCode', 'productName', 'startedAt', 'endedAt', 'action'],
          description: 'Track start, pause, and completion of each labour operation.',
        },
        {
          id: 'discountAndTaxes',
          label: 'Discount & Taxes',
          columnIds: ['flags', 'productCode', 'productName', 'requestedQty', 'rate', 'discountAmount', 'discountPercent', 'taxableAmount', 'cgstPercent', 'cgstAmount', 'sgstPercent', 'sgstAmount', 'totalAmount', 'action'],
          description: 'Review discount, taxable amount, and tax breakdown.',
        },
        {
          id: 'all',
          label: 'All',
          columnIds: editableColumns.map((column) => column.id),
          description: 'Show every labour-line column.',
        },
      ];
    }

    return [
      {
        id: 'entry',
        label: 'Entry',
        columnIds: ['flags', 'productCode', 'productName', 'uom', 'hsnCode', 'serviceType', 'technician', 'requestedQty', 'rate', 'action'],
        description: 'Capture the part, its assignment, and the requested quantity.',
      },
      {
        id: 'progress',
        label: 'Progress',
        columnIds: ['flags', 'productCode', 'productName', 'requestedQty', 'orderedQty', 'pendingQty', 'cancelledQty', 'action'],
        description: 'Review issued, pending, and cancelled quantity.',
      },
      {
        id: 'discountAndTaxes',
        label: 'Discount & Taxes',
        columnIds: ['flags', 'productCode', 'productName', 'requestedQty', 'rate', 'discountAmount', 'discountPercent', 'taxableAmount', 'cgstPercent', 'cgstAmount', 'sgstPercent', 'sgstAmount', 'totalAmount', 'action'],
        description: 'Review discount, taxable amount, and tax breakdown.',
      },
      {
        id: 'all',
        label: 'All',
        columnIds: editableColumns.map((column) => column.id),
        description: 'Show every part-line column.',
      },
    ];
  }, [editableColumns, lineLabel, variant]);

  const mobileFieldGroups = useMemo<EditableGridMobileFieldGroup<LineItem>[]>(() => {
    if (variant === 'labour') {
      return [
        {
          id: 'identity',
          label: 'Identity',
          columnIds: ['productCode', 'flags', 'productName', 'description', 'sacCode'],
        },
        {
          id: 'assignment',
          label: 'Assignment',
          columnIds: ['serviceType', 'technician', 'requestedQty'],
        },
        {
          id: 'schedule',
          label: 'Schedule',
          columnIds: ['startedAt', 'endedAt', 'action'],
        },
        {
          id: 'pricingAndTax',
          label: 'Pricing & Tax',
          columnIds: ['rate', 'discountPercent', 'discountAmount', 'taxableAmount', 'cgstPercent', 'cgstAmount', 'sgstPercent', 'sgstAmount', 'totalAmount'],
        },
      ];
    }

    return [
      {
        id: 'identity',
        label: 'Identity',
        columnIds: ['productCode', 'flags', 'productName', 'description', 'uom', 'hsnCode'],
      },
      {
        id: 'assignment',
        label: 'Assignment',
        columnIds: ['serviceType', 'technician'],
      },
      {
        id: 'requirement',
        label: 'Requirement',
        columnIds: ['requestedQty', 'priority', 'requirementDate', 'remarks'],
      },
      {
        id: 'pricingAndTax',
        label: 'Pricing & Tax',
        columnIds: ['rate', 'discountPercent', 'discountAmount', 'taxableAmount', 'cgstPercent', 'cgstAmount', 'sgstPercent', 'sgstAmount', 'totalAmount'],
      },
      {
        id: 'progress',
        label: 'Progress',
        columnIds: ['orderedQty', 'cancelledQty', 'pendingQty', 'status', 'cancellationReason'],
      },
    ];
  }, [variant]);

  const renderedLayoutColumns = useMemo(
    () => gridColumns.filter((column) => column.key !== 'action'),
    [gridColumns]
  );

  const footerAggregates = useMemo(() => ({
    requestedQty: formatDecimal(totalRequestedQty),
    orderedQty: formatDecimal(totalOrderedQty),
    cancelledQty: formatDecimal(totalCancelledQty),
    pendingQty: formatDecimal(totalPendingQty),
    taxableAmount: formatDecimal(totalTaxableAmount),
    totalAmount: formatDecimal(totalAmount),
  }), [totalAmount, totalCancelledQty, totalOrderedQty, totalPendingQty, totalRequestedQty, totalTaxableAmount]);

  return (
    <EditableTransactionGrid
      gridId={gridId}
      title={title}
      lineCountLabel={String(items.length)}
      hideHeaderIdentity
      headerActions={headerActions}
      primaryActionLabel="Add line"
      rows={items}
      columns={editableColumns}
      rowId={(line) => line.id}
      errors={lineErrors}
      validationDisplay="row-summary"
      selection={{
        selectedRowIds: selectedLineIds,
        onSelectionChange: (nextIds) => onSelectedLineIdsChange(nextIds),
        ariaLabel: selectionAriaLabel,
        getRowSelectable,
      }}
      isRowDeletable={isRowDeletable}
      bulkActions={bulkActions}
      selectionColumnLabel={selectionAriaLabel}
      layoutColumns={renderedLayoutColumns}
      viewPresets={gridViewPresets}
      defaultViewId="entry"
      footerAggregates={footerAggregates}
      ariaLabel={`Job Card ${lineLabelPlural.toLowerCase()} editable grid`}
      mobileEditorTitle={mobileEditorTitle}
      mobileLayout={{
        breakpoint: 'tablet-portrait',
        presentation: 'compact-inline',
        stickyAddAction: true,
        stickyActionOffset: 'var(--create-pr-mobile-grid-action-offset, 0px)',
        inlineFieldIds: variant === 'part'
          ? ['productCode', 'uom', 'requestedQty', 'rate', 'totalAmount']
          : ['productCode', 'labourStatus', 'requestedQty', 'rate', 'totalAmount'],
        showIssueSummary: true,
        editorPresentation: 'accordions',
        editorAccordionDefaults: {
          newRowOpenGroupIds: ['identity'],
          existingRowOpenGroupIds: ['identity'],
        },
        fieldGroups: mobileFieldGroups,
      }}
      emptyState={emptyState}
      isRowComplete={isLineComplete}
      onAddRow={onAddLine}
      onMobileEditorClose={(lineId, line) => onMobileLineEditorClose(lineId, line)}
      onDuplicateRow={variant === 'labour' ? undefined : (lineId) => onDuplicateLine(lineId)}
      onDeleteRow={(lineId) => onDeleteLine(lineId)}
      onIncompleteRow={onIncompleteLine}
      getMobileRowSummary={(line, { rowIndex, firstError }) => {
        const status = getLineStatus(line);
        const productLabel = line.productCode
          ? `${line.productCode}${line.productName ? ` - ${line.productName}` : ''}`
          : `${lineLabel} ${rowIndex + 1}`;

        if (variant === 'labour') {
          const labourStatusValue = line.labourStatus || 'Awaiting';
          return {
            title: productLabel,
            subtitle: line.startedAt ? `Started ${line.startedAt.replace('T', ' ')}` : 'Not started yet',
            status: <StatusBadge kind="labour-status" value={labourStatusValue} />,
            detail: firstError,
            metrics: [
              { label: 'Units', value: line.requestedQty || '0.00' },
              { label: 'Rate', value: formatDecimal(getLineRate(line)) },
            ],
          };
        }

        return {
          title: productLabel,
          subtitle: line.uom ? `UOM ${line.uom}` : 'Select product and UOM',
          status: <StatusBadge kind="line-status" value={status} />,
          detail: firstError,
          metrics: [
            { label: 'Requested', value: line.requestedQty || '0.00' },
            { label: 'Pending', value: formatDecimal(Math.max(getPendingQty(line), 0)) },
          ],
        };
      }}
    />
  );
};


// ──────────────────────────────────────────────────────────────────────────
// Staff rosters and service-type options (referenced by the technician / serviceType columns)
// source lines 2082-2144
// ──────────────────────────────────────────────────────────────────────────

interface JobCardStaffOption {
  name: string;
  jobsToday: number;
}

const JOB_CARD_SERVICE_ADVISOR_NAMES = ['M. Pawar', 'S. Kulkarni', 'A. Singh', 'P. Mehta', 'D. Rao', 'R. Iyer'];

const JOB_CARD_TECHNICIAN_ROSTER: JobCardStaffOption[] = [
  { name: 'Roshan Naik', jobsToday: 2 },
  { name: 'Amit Singh', jobsToday: 3 },
  { name: 'Priya Desai', jobsToday: 0 },
  { name: 'Vikram Shetty', jobsToday: 1 },
];

const JOB_CARD_FLOOR_SUPERVISOR_ROSTER: JobCardStaffOption[] = [
  { name: 'Manoj Deshpande', jobsToday: 4 },
  { name: 'Kavita Rane', jobsToday: 2 },
];

const JOB_CARD_FINAL_INSPECTOR_ROSTER: JobCardStaffOption[] = [
  { name: 'Suresh Bhosale', jobsToday: 1 },
  { name: 'Anita Kulkarni', jobsToday: 0 },
  { name: 'Rakesh Jadhav', jobsToday: 2 },
];

const JOB_CARD_SERVICE_TYPE_OPTIONS = [
  { value: '', label: 'Select service type' },
  { value: 'General Service', label: 'General Service' },
  { value: 'Running Repair', label: 'Running Repair' },
  { value: 'Free Service', label: 'Free Service' },
  { value: 'Scheduled Service', label: 'Scheduled Service' },
  { value: 'Accident / Insurance', label: 'Accident / Insurance' },
  { value: 'Recall Campaign', label: 'Recall Campaign' },
  { value: 'Pre-delivery Inspection', label: 'Pre-delivery Inspection' },
];

function getJobCardServiceAdvisorOptions(currentAdvisor?: string) {
  const options = [
    { value: '', label: 'Select service advisor' },
    ...JOB_CARD_SERVICE_ADVISOR_NAMES.map((name) => ({ value: name, label: name })),
  ];

  if (currentAdvisor && !options.some((option) => option.value === currentAdvisor)) {
    return [...options, { value: currentAdvisor, label: currentAdvisor }];
  }

  return options;
}

function getJobCardStaffAssignment(roster: JobCardStaffOption[], currentValue?: string) {
  const sortedRoster = [...roster].sort((a, b) => a.jobsToday - b.jobsToday);
  const options = sortedRoster.map((staff) => ({
    value: staff.name,
    label: `${staff.name} - ${staff.jobsToday} ${staff.jobsToday === 1 ? 'job' : 'jobs'} today`,
  }));
  const defaultValue = sortedRoster[0]?.name ?? '';

  if (currentValue && !options.some((option) => option.value === currentValue)) {
    options.push({ value: currentValue, label: currentValue });
  }

  return { options, defaultValue };
}


// ──────────────────────────────────────────────────────────────────────────
// Row lifecycle, validation and bulk handlers (§10, §12)
// source lines 2775-3309
// ──────────────────────────────────────────────────────────────────────────

  const lineGridCopy: Record<LineGridKey, { idPrefix: string; lineLabel: string; lineLabelPlural: string }> = {
    part: {
      idPrefix: 'line',
      lineLabel: 'part line',
      lineLabelPlural: 'part lines',
    },
    labour: {
      idPrefix: 'labour-line',
      lineLabel: 'labour line',
      lineLabelPlural: 'labour lines',
    },
  };

  const getLineGridItems = (gridKey: LineGridKey) => (gridKey === 'labour' ? labourLineItems : lineItems);
  const getSelectedLineIdsInOrder = (gridKey: LineGridKey) =>
    gridKey === 'labour' ? selectedLabourLineIdsInOrder : selectedLineIdsInOrder;

  const setLineGridItems = (gridKey: LineGridKey, updater: (currentLines: LineItem[]) => LineItem[]) => {
    if (gridKey === 'labour') {
      setLabourLineItems(updater);
      return;
    }

    setLineItems(updater);
  };

  const setLineGridErrors = (
    gridKey: LineGridKey,
    updater: (currentErrors: Record<string, LineValidationErrors>) => Record<string, LineValidationErrors>
  ) => {
    if (gridKey === 'labour') {
      setLabourLineErrors(updater);
      return;
    }

    setLineErrors(updater);
  };

  const setLineGridSelectedIds = (gridKey: LineGridKey, updater: (currentIds: string[]) => string[]) => {
    if (gridKey === 'labour') {
      setSelectedLabourLineIds(updater);
      return;
    }

    setSelectedLineIds(updater);
  };

  const setScopedFieldRef =
    (gridKey: LineGridKey, lineId: string, fieldName: EditableLineFieldName) =>
    (element: EditableGridCellElement | null) => {
      const refs = gridKey === 'labour' ? labourFieldRefs : fieldRefs;
      refs.current[`${lineId}:${fieldName}`] = element;
    };

  const setFieldRef = (lineId: string, fieldName: EditableLineFieldName) => setScopedFieldRef('part', lineId, fieldName);
  const setLabourFieldRef = (lineId: string, fieldName: EditableLineFieldName) => setScopedFieldRef('labour', lineId, fieldName);

  const validateLine = (line: LineItem): LineValidationErrors => {
    const errors: LineValidationErrors = {};
    const requestedQty = parseDecimal(line.requestedQty);
    const orderedQty = parseDecimal(line.orderedQty);
    const cancelledQty = parseDecimal(line.cancelledQty);
    const pendingQty = getPendingQty(line);

    if (!line.productCode) {
      errors.productCode = 'Product code is required.';
    }

    if (!line.uom) {
      errors.uom = 'UOM is required.';
    }

    if (!line.requestedQty) {
      errors.requestedQty = 'Requested quantity is required.';
    } else if (!isValidDecimalInput(line.requestedQty)) {
      errors.requestedQty = 'Use up to 2 decimal places.';
    } else if (requestedQty <= 0) {
      errors.requestedQty = 'Requested quantity must be greater than 0.';
    }

    if (!line.cancelledQty) {
      errors.cancelledQty = 'Cancelled quantity is required.';
    } else if (!isValidDecimalInput(line.cancelledQty)) {
      errors.cancelledQty = 'Use up to 2 decimal places.';
    } else if (cancelledQty < 0) {
      errors.cancelledQty = 'Cancelled quantity cannot be negative.';
    } else if (cancelledQty > requestedQty - orderedQty) {
      errors.cancelledQty = 'Cancelled quantity cannot exceed the remaining quantity.';
    }

    if (pendingQty < 0) {
      errors.cancelledQty = 'Pending quantity cannot be negative.';
    }

    if (cancelledQty > 0 && !line.cancellationReason) {
      errors.cancellationReason = 'Cancellation reason is required.';
    }

    if (line.remarks.length > 500) {
      errors.remarks = 'Remarks cannot exceed 500 characters.';
    }

    if (line.labourStatus === 'Paused' && !line.pauseReason) {
      errors.pauseReason = 'Pause reason is required while a labour line is paused.';
    }

    return errors;
  };

  const validateLineGrid = (gridKey: LineGridKey, options: { ignoreBlankRows?: boolean } = {}) => {
    const nextErrors = getLineGridItems(gridKey).reduce<Record<string, LineValidationErrors>>((accumulator, line) => {
      if (options.ignoreBlankRows && isBlankDraftLine(line)) {
        return accumulator;
      }

      const errors = validateLine(line);
      if (Object.keys(errors).length > 0) {
        accumulator[line.id] = errors;
      }
      return accumulator;
    }, {});

    setLineGridErrors(gridKey, () => nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateAllLines = () => validateLineGrid('part');
  const validateStartedLabourLines = () => validateLineGrid('labour', { ignoreBlankRows: true });

  const updateScopedLine = (gridKey: LineGridKey, lineId: string, updater: (line: LineItem) => LineItem) => {
    setLineGridItems(gridKey, (currentLines) =>
      currentLines.map((line) => {
        if (line.id !== lineId) {
          return line;
        }
        return updater(line);
      })
    );
  };

  const handleScopedLineFieldChange = (
    gridKey: LineGridKey,
    lineId: string,
    fieldName: EditableLineFieldName,
    value: string
  ) => {
    if ((fieldName === 'requestedQty' || fieldName === 'discountPercent') && !isValidDecimalInput(value)) {
      return;
    }

    updateScopedLine(gridKey, lineId, (line) => {
      if (fieldName === 'productCode') {
        if (gridKey === 'labour') {
          const labour = getLabourOption(value);
          return {
            ...line,
            productCode: value,
            productName: labour?.name ?? '',
            description: '',
            uom: labour?.uoms[0] ?? '',
            requestedQty: '',
            cancelledQty: '0.00',
            cancellationReason: '',
            discountPercent: '',
            labourStatus: '',
            startedAt: '',
            endedAt: '',
            pauseReason: '',
            pauseRemarks: '',
            isAutofilled: false,
          };
        }

        const product = getProductOption(value);
        return {
          ...line,
          productCode: value,
          productName: product?.name ?? '',
          description: product?.description ?? '',
          uom: product?.uoms[0] ?? '',
          requestedQty: '',
          cancelledQty: '0.00',
          cancellationReason: '',
          discountPercent: '',
        };
      }

      if (fieldName === 'remarks' || fieldName === 'pauseRemarks') {
        return {
          ...line,
          [fieldName]: value.slice(0, 500),
        };
      }

      if (fieldName === 'discountPercent') {
        const clamped = value === '' ? '' : String(Math.min(100, Math.max(0, parseDecimal(value))));
        return {
          ...line,
          discountPercent: clamped,
        };
      }

      if (fieldName === 'labourStatus') {
        return applyLabourStatusTransition(
          line,
          value as NonNullable<LineItem['labourStatus']>,
          toDateTimeLocalString(new Date())
        );
      }

      return {
        ...line,
        [fieldName]: value,
      };
    });

    setLineGridErrors(gridKey, (currentErrors) => {
      if (!currentErrors[lineId]) {
        return currentErrors;
      }

      const nextErrors = { ...currentErrors };
      delete nextErrors[lineId];
      return nextErrors;
    });
  };

  const handleLineFieldChange = (lineId: string, fieldName: EditableLineFieldName, value: string) =>
    handleScopedLineFieldChange('part', lineId, fieldName, value);

  const handleLabourLineFieldChange = (lineId: string, fieldName: EditableLineFieldName, value: string) =>
    handleScopedLineFieldChange('labour', lineId, fieldName, value);

  const handleScopedNumericBlur = (gridKey: LineGridKey, lineId: string, fieldName: 'requestedQty') => {
    const currentLine = getLineGridItems(gridKey).find((line) => line.id === lineId);
    if (!currentLine) {
      return;
    }

    const currentValue = currentLine[fieldName];
    const normalizedValue = currentValue === '' ? '' : formatDecimal(parseDecimal(currentValue));

    updateScopedLine(gridKey, lineId, (line) => ({ ...line, [fieldName]: normalizedValue }));
    setLineGridErrors(gridKey, (currentErrors) => ({
      ...currentErrors,
      [lineId]: validateLine({ ...currentLine, [fieldName]: normalizedValue }),
    }));
  };

  const handleNumericBlur = (lineId: string, fieldName: 'requestedQty') => handleScopedNumericBlur('part', lineId, fieldName);
  const handleLabourNumericBlur = (lineId: string, fieldName: 'requestedQty') => handleScopedNumericBlur('labour', lineId, fieldName);

  const handleScopedLineBlur = (gridKey: LineGridKey, lineId: string) => {
    const currentLine = getLineGridItems(gridKey).find((line) => line.id === lineId);
    if (!currentLine) {
      return;
    }

    setLineGridErrors(gridKey, (currentErrors) => {
      if (gridKey === 'labour' && isBlankDraftLine(currentLine)) {
        const nextErrors = { ...currentErrors };
        delete nextErrors[lineId];
        return nextErrors;
      }

      return {
        ...currentErrors,
        [lineId]: validateLine(currentLine),
      };
    });
  };

  const handleLineBlur = (lineId: string) => handleScopedLineBlur('part', lineId);
  const handleLabourLineBlur = (lineId: string) => handleScopedLineBlur('labour', lineId);

  const handleScopedAddLine = (gridKey: LineGridKey, context?: EditableGridAddRowContext): string | undefined => {
    const gridCopy = lineGridCopy[gridKey];
    if (!validateLineGrid(gridKey)) {
      setFormMessage(`Complete the current ${gridCopy.lineLabel} details before adding another line.`);
      handleTabChange('product');
      return undefined;
    }

    const currentLines = getLineGridItems(gridKey);
    const nextLine = createEmptyLine(currentLines.length + 1, gridCopy.idPrefix);
    if (gridKey === 'labour') {
      focusLabourLineIdRef.current = nextLine.id;
      if (context?.source === 'mobile') {
        pendingMobileLabourLineIdRef.current = nextLine.id;
      }
    } else {
      focusLineIdRef.current = nextLine.id;
      if (context?.source === 'mobile') {
        pendingMobileLineIdRef.current = nextLine.id;
      }
    }

    setLineGridItems(gridKey, (currentLines) => [...currentLines, nextLine]);
    setFormMessage('');
    return nextLine.id;
  };

  const handleAddLine = (context?: EditableGridAddRowContext): string | undefined => handleScopedAddLine('part', context);
  const handleAddLabourLine = (context?: EditableGridAddRowContext): string | undefined => handleScopedAddLine('labour', context);

  const handleScopedMobileLineEditorClose = (gridKey: LineGridKey, lineId: string, line: LineItem) => {
    const pendingMobileLineIdRefForGrid = gridKey === 'labour' ? pendingMobileLabourLineIdRef : pendingMobileLineIdRef;
    const focusLineIdRefForGrid = gridKey === 'labour' ? focusLabourLineIdRef : focusLineIdRef;
    if (pendingMobileLineIdRefForGrid.current !== lineId) {
      return;
    }

    pendingMobileLineIdRefForGrid.current = null;
    if (focusLineIdRefForGrid.current === lineId) {
      focusLineIdRefForGrid.current = null;
    }

    if (!isBlankDraftLine(line)) {
      return;
    }

    setLineGridItems(gridKey, (currentLines) => currentLines.filter((currentLine) => currentLine.id !== lineId));
    setLineGridErrors(gridKey, (currentErrors) => {
      if (!currentErrors[lineId]) {
        return currentErrors;
      }

      const nextErrors = { ...currentErrors };
      delete nextErrors[lineId];
      return nextErrors;
    });
    setLineGridSelectedIds(gridKey, (currentIds) => currentIds.filter((selectedLineId) => selectedLineId !== lineId));
    setFormMessage('');
  };

  const handleMobileLineEditorClose = (lineId: string, line: LineItem) => handleScopedMobileLineEditorClose('part', lineId, line);
  const handleLabourMobileLineEditorClose = (lineId: string, line: LineItem) => handleScopedMobileLineEditorClose('labour', lineId, line);

  const handleScopedDuplicateLine = (gridKey: LineGridKey, lineId: string) => {
    const currentLines = getLineGridItems(gridKey);
    const sourceIndex = currentLines.findIndex((line) => line.id === lineId);
    const sourceLine = currentLines[sourceIndex];
    if (!sourceLine) {
      return;
    }

    const duplicatedLine: LineItem = {
      ...sourceLine,
      id: `${lineGridCopy[gridKey].idPrefix}-${Date.now()}-${currentLines.length + 1}`,
      recallCampaignReference: undefined,
      repeatVisitReference: undefined,
      labourStatus: '',
      startedAt: '',
      endedAt: '',
      pauseReason: '',
      pauseRemarks: '',
      isAutofilled: false,
    };

    const nextLines = [...currentLines];
    nextLines.splice(sourceIndex + 1, 0, duplicatedLine);
    setLineGridItems(gridKey, () => nextLines);
    setLineGridErrors(gridKey, (currentErrors) => {
      const nextErrors = { ...currentErrors };
      const duplicatedErrors = validateLine(duplicatedLine);
      if (Object.keys(duplicatedErrors).length > 0) {
        nextErrors[duplicatedLine.id] = duplicatedErrors;
      }
      return nextErrors;
    });
    setLineGridSelectedIds(gridKey, () => []);
    setFormMessage('Line duplicated. Review quantity and requirement date before submitting.');
  };

  const handleDuplicateLine = (lineId: string) => handleScopedDuplicateLine('part', lineId);
  const handleDuplicateLabourLine = (lineId: string) => handleScopedDuplicateLine('labour', lineId);

  const handleScopedDeleteLine = (gridKey: LineGridKey, lineId: string) => {
    const currentLines = getLineGridItems(gridKey);
    const lineNumber = currentLines.findIndex((line) => line.id === lineId) + 1;
    if (!window.confirm(`Delete ${lineGridCopy[gridKey].lineLabel} ${lineNumber}?`)) {
      return;
    }

    setLineGridItems(gridKey, (currentLines) => currentLines.filter((line) => line.id !== lineId));
    setLineGridErrors(gridKey, (currentErrors) => {
      const nextErrors = { ...currentErrors };
      delete nextErrors[lineId];
      return nextErrors;
    });
    setLineGridSelectedIds(gridKey, (currentIds) => currentIds.filter((selectedLineId) => selectedLineId !== lineId));
    setFormMessage('');
  };

  const handleDeleteLine = (lineId: string) => handleScopedDeleteLine('part', lineId);
  const handleDeleteLabourLine = (lineId: string) => handleScopedDeleteLine('labour', lineId);

  const handleOpenBulkEdit = (gridKey: LineGridKey) => {
    const selectedIds = getSelectedLineIdsInOrder(gridKey);
    if (selectedIds.length === 0) {
      setFormMessage(`Select one or more ${lineGridCopy[gridKey].lineLabelPlural} before using bulk edit.`);
      return;
    }

    setBulkEditTarget(gridKey);
    setBulkEditDraft(defaultBulkEditDraft);
    setIsBulkEditDialogOpen(true);
    handleTabChange('product');
  };

  const handleCloseBulkEdit = () => {
    setIsBulkEditDialogOpen(false);
  };

  const handleApplyBulkEdit = () => {
    const selectedIds = getSelectedLineIdsInOrder(bulkEditTarget);
    const selectedIdSet = new Set(selectedIds);
    const selectedCount = selectedIds.length;
    if (selectedCount === 0) {
      setIsBulkEditDialogOpen(false);
      setFormMessage(`No ${lineGridCopy[bulkEditTarget].lineLabelPlural} are selected.`);
      return;
    }

    const hasBulkEditChange = bulkEditDraft.priorityEnabled || bulkEditDraft.requirementDateEnabled || bulkEditDraft.remarksEnabled;
    if (!hasBulkEditChange) {
      setFormMessage('Choose at least one field to update for selected lines.');
      return;
    }

    const nextLines = getLineGridItems(bulkEditTarget).map((line) => {
      if (!selectedIdSet.has(line.id)) {
        return line;
      }

      return {
        ...line,
        ...(bulkEditDraft.priorityEnabled ? { priority: bulkEditDraft.priority } : {}),
        ...(bulkEditDraft.requirementDateEnabled ? { requirementDate: bulkEditDraft.requirementDate } : {}),
        ...(bulkEditDraft.remarksEnabled ? { remarks: bulkEditDraft.remarks.slice(0, 500) } : {}),
      };
    });
    const updatedLines = nextLines.filter((line) => selectedIdSet.has(line.id));

    setLineGridItems(bulkEditTarget, () => nextLines);
    setLineGridErrors(bulkEditTarget, (currentErrors) => {
      const nextErrors = { ...currentErrors };
      updatedLines.forEach((line) => {
        const errors = validateLine(line);
        if (Object.keys(errors).length > 0) {
          nextErrors[line.id] = errors;
        } else {
          delete nextErrors[line.id];
        }
      });
      return nextErrors;
    });
    setLineGridSelectedIds(bulkEditTarget, () => []);
    setIsBulkEditDialogOpen(false);
    setFormMessage(`Updated ${selectedCount} selected ${selectedCount === 1 ? lineGridCopy[bulkEditTarget].lineLabel : lineGridCopy[bulkEditTarget].lineLabelPlural}.`);
  };

  const handleBulkDuplicateLines = (gridKey: LineGridKey) => {
    const selectedIds = getSelectedLineIdsInOrder(gridKey);
    if (selectedIds.length === 0) {
      setFormMessage(`Select one or more ${lineGridCopy[gridKey].lineLabelPlural} to duplicate.`);
      return;
    }

    const selectedIdSet = new Set(selectedIds);
    const currentLines = getLineGridItems(gridKey);
    const selectedSourceLines = currentLines.filter((line) => selectedIdSet.has(line.id));
    const lastSelectedIndex = currentLines.reduce(
      (latestIndex, line, index) => selectedIdSet.has(line.id) ? index : latestIndex,
      -1
    );
    const timestamp = Date.now();
    const duplicatedLines = selectedSourceLines.map((line, index) => ({
      ...line,
      id: `${lineGridCopy[gridKey].idPrefix}-${timestamp}-bulk-${index + 1}`,
      recallCampaignReference: undefined,
      repeatVisitReference: undefined,
      labourStatus: '' as const,
      startedAt: '',
      endedAt: '',
      pauseReason: '',
      pauseRemarks: '',
      isAutofilled: false,
    }));

    if (lastSelectedIndex < 0 || duplicatedLines.length === 0) {
      setLineGridSelectedIds(gridKey, () => []);
      setFormMessage('Selected lines are no longer available.');
      return;
    }

    const nextLines = [...currentLines];
    nextLines.splice(lastSelectedIndex + 1, 0, ...duplicatedLines);
    setLineGridItems(gridKey, () => nextLines);
    setLineGridErrors(gridKey, (currentErrors) => {
      const nextErrors = { ...currentErrors };
      duplicatedLines.forEach((line) => {
        const errors = validateLine(line);
        if (Object.keys(errors).length > 0) {
          nextErrors[line.id] = errors;
        }
      });
      return nextErrors;
    });
    setLineGridSelectedIds(gridKey, () => []);
    setFormMessage(`Duplicated ${duplicatedLines.length} selected ${duplicatedLines.length === 1 ? lineGridCopy[gridKey].lineLabel : lineGridCopy[gridKey].lineLabelPlural}.`);
  };

  const handleBulkDeleteLines = (gridKey: LineGridKey) => {
    const selectedIds = getSelectedLineIdsInOrder(gridKey);
    const selectedCount = selectedIds.length;
    if (selectedCount === 0) {
      setFormMessage(`Select one or more ${lineGridCopy[gridKey].lineLabelPlural} to delete.`);
      return;
    }

    if (!window.confirm(`Delete ${selectedCount} selected ${selectedCount === 1 ? lineGridCopy[gridKey].lineLabel : lineGridCopy[gridKey].lineLabelPlural}?`)) {
      return;
    }

    const selectedIdSet = new Set(selectedIds);
    setLineGridItems(gridKey, (currentLines) => currentLines.filter((line) => !selectedIdSet.has(line.id)));
    setLineGridErrors(gridKey, (currentErrors) => {
      const nextErrors = { ...currentErrors };
      selectedIds.forEach((lineId) => delete nextErrors[lineId]);
      return nextErrors;
    });
    setLineGridSelectedIds(gridKey, () => []);
    setFormMessage(`Deleted ${selectedCount} selected ${selectedCount === 1 ? lineGridCopy[gridKey].lineLabel : lineGridCopy[gridKey].lineLabelPlural}.`);
  };


// ──────────────────────────────────────────────────────────────────────────
// The part-grid instance — every prop the Part Details grid is given
// source lines 4364-4404
// ──────────────────────────────────────────────────────────────────────────

      case 'productGrid':
        return (
          <div data-tour="job-card-product-grid">
            <LineItemsSection
              variant="part"
              gridId="job-card-product-grid"
              title="Part lines"
              lineLabel="Part line"
              lineLabelPlural="Part lines"
              emptyState="Add the first part line to start this Job Card."
              selectionAriaLabel="Select part lines"
              productCodeDataTour="job-card-product-code"
              requestedQtyDataTour="job-card-requested-qty"
              mobileEditorTitle={(_line, index) => `Part line ${index + 1}`}
              items={lineItems}
              lineErrors={lineErrors}
              selectedLineIds={selectedLineIds}
              gridColumns={getVisibleGridColumns(layoutConfig, 'productGrid')}
              onAddLine={handleAddLine}
              onMobileLineEditorClose={handleMobileLineEditorClose}
              onDuplicateLine={handleDuplicateLine}
              onDeleteLine={handleDeleteLine}
              onSelectedLineIdsChange={setSelectedLineIds}
              onOpenBulkEdit={() => handleOpenBulkEdit('part')}
              onBulkDuplicateLines={() => handleBulkDuplicateLines('part')}
              onBulkDeleteLines={() => handleBulkDeleteLines('part')}
              onFieldChange={handleLineFieldChange}
              onNumericBlur={handleNumericBlur}
              onLineBlur={handleLineBlur}
              isLineComplete={(line) => Object.keys(validateLine(line)).length === 0}
              onIncompleteLine={(line) => {
                const nextErrors = validateLine(line);
                setLineErrors((currentErrors) => ({ ...currentErrors, [line.id]: nextErrors }));
                setFormMessage('Resolve the current row errors before adding another line.');
              }}
              setFieldRef={setFieldRef}
              getRowSelectable={(line) => line.recallPartAction !== 'mandatory-replacement'}
              isRowDeletable={(line) => line.recallPartAction !== 'mandatory-replacement'}
            />
          </div>
        );
```

### A15. Stylesheet

**Target path:** `src/styles/part-grid.css` — 3264 lines

Every rule the Part Details grid depends on, grouped. Extracted mechanically from the original stylesheet, so selectors and declarations are unmodified. Rules belonging to other screens that merely reuse `.btn` / `.brand-badge` / `.field-*` have been filtered out, so what remains is load-bearing. The `@import` for the Transducer font is a tenant theme — drop it; only Noto Sans is needed.

```css
/* ==========================================================================
   Font imports
   ========================================================================== */
/* Only the Noto Sans import matters for the grid; the Transducer import belongs to a tenant theme and can be dropped. */

@import url("https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600&display=swap");
@import url("https://db.onlinewebfonts.com/c/b98274cf1aeab4d9c747ab0512a49fe9?family=Transducer");


/* ==========================================================================
   Design tokens
   ========================================================================== */

/* Design tokens referenced by the grid, resolved transitively from the original
   :root block. Only the tokens the grid actually uses are included. */
:root {
  --brand-10: var(--brand-50);
  --brand-100: #ffe7d4;
  --brand-200: #ffceab;
  --brand-30: var(--brand-200);
  --brand-400: #f78f57;
  --brand-50: #fff7f0;
  --brand-500: #eb6a2c;
  --brand-600: #c44b1b;
  --brand-700: #9e320e;
  --brand-800: #781e05;
  --brand-900: #521102;
  --color-border: #d9dee5;
  --color-border-strong: #c7ced8;
  --color-brand-border: var(--brand-200);
  --color-brand-surface: var(--brand-50);
  --color-brand-surface-strong: var(--brand-100);
  --color-brand-text: var(--brand-700);
  --color-brand-text-strong: var(--brand-800);
  --color-danger: #d14343;
  --color-focus-ring: rgb(235 106 44 / 22%);
  --color-primary: var(--brand-500);
  --color-primary-active: var(--brand-700);
  --color-primary-contrast: var(--color-white);
  --color-primary-hover: var(--brand-600);
  --color-surface: var(--color-white);
  --color-surface-elevated: #ffffff;
  --color-surface-hover: #f5f7fa;
  --color-surface-subtle: #f8fafc;
  --color-text: #1f2937;
  --color-text-muted: #6b7280;
  --color-white: #ffffff;
  --font-size-10: 10px;
  --font-size-12: 12px;
  --font-size-14: 14px;
  --font-size-16: 16px;
  --font-weight-medium: 500;
  --font-weight-semibold: 600;
  --line-height-16: 16px;
  --line-height-20: 20px;
  --line-height-24: 24px;
  --radius-md: 12px;
  --radius-sm: 8px;
  --space-2: 8px;
}

:root[data-appearance='dark'] {
  --color-border: #263244;
  --color-border-strong: #344156;
  --color-brand-border: color-mix(in srgb, var(--brand-400) 44%, #263244);
  --color-brand-surface: color-mix(in srgb, var(--brand-500) 14%, #101720);
  --color-brand-surface-strong: color-mix(in srgb, var(--brand-500) 24%, #101720);
  --color-brand-text: color-mix(in srgb, var(--brand-100) 70%, #ffffff);
  --color-brand-text-strong: color-mix(in srgb, var(--brand-50) 72%, #ffffff);
  --color-danger: #ff7d7d;
  --color-focus-ring: color-mix(in srgb, var(--brand-400) 32%, transparent);
  --color-surface: #101720;
  --color-surface-elevated: #151e2a;
  --color-surface-hover: #182231;
  --color-surface-subtle: #0b1118;
  --color-text: #e7edf6;
  --color-text-muted: #9aa7ba;
}

/* Deliberately NOT defined — see §18.

   Each token below is referenced by a rule in this file WITHOUT a fallback. An
   undefined custom property makes the declaration invalid at computed-value time,
   so it is dropped and the property computes to `unset`. What that means depends
   on the property, and the difference matters:

     inherited properties  (font-size, line-height)  -> take the INHERITED value
     non-inherited         (border, outline shorthands) -> take the INITIAL value,
                                                           i.e. style: none, so
                                                           NOTHING is drawn

     --color-border-muted     renders nothing (see §18)
     --color-ring             renders nothing (see §18)
     --font-size-11           inherits
     --font-size-13           inherits
     --line-height-14         inherits
     --line-height-18         inherits
     --line-height-22         inherits

   Defining any of them changes the rendered result. Leave them undefined to match
   the original, or hard-code the effective values from the §18 table.

   NOT in that list, despite also being undefined here:
     --editable-transaction-grid-mobile-sticky-offset
   It is always referenced WITH a fallback and is supplied at runtime by the page
   wrapper, so its declarations do not drop. Nothing to do. */


/* ==========================================================================
   Page base — where the grid inherits font, size and line-height from
   ========================================================================== */

/* No grid rule sets font-family, font-size or line-height on the root, so the grid
   inherits all three from here. This block is required: without it the Noto Sans
   @import loads a font nothing ever applies, and the inherited values that the
   seven undefined tokens fall back to (14px / 24px) would be the browser defaults
   (16px / normal) instead. See §18. */

:root {
  --font-family-base: "Noto Sans", sans-serif;
  --font-weight-regular: 400;
  --letter-spacing-normal: 0;
}

html,
body,
#root {
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  font-family: var(--font-family-base);
}

body {
  font-family: var(--font-family-base);
  font-size: var(--font-size-14);   /* 14px — the inherited font-size */
  line-height: var(--line-height-24); /* 24px — the inherited line-height */
  font-weight: var(--font-weight-regular);
  letter-spacing: var(--letter-spacing-normal);
  color: var(--color-text);
  background: var(--color-surface-subtle);
  -webkit-font-smoothing: antialiased;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}


/* ==========================================================================
   Base form-control styles
   ========================================================================== */
/* The grid **overrides** these — notably the 40px control height down to 28px. Copy both layers, base first. */

/* ==========================================================================
   Input
   ========================================================================== */

.field-label,
.field-helper,
.field-error,
.brand-caption {
  font-size: var(--font-size-12);
}

.field-label {
  color: var(--color-text);
  font-weight: var(--font-weight-medium);
  line-height: var(--line-height-20);
}

.field-error {
  color: var(--color-danger);
  line-height: var(--line-height-20);
}

.field-control,
.field-select,
.field-textarea,
.search-input {
  width: 100%;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm); /* TODO: verify from source design */
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--font-size-14);
  line-height: var(--line-height-24);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    background-color 0.2s ease;
}

.field-control,
.field-select,
.search-input {
  min-height: 40px;
  padding: 8px 12px;
}

.field-select {
  appearance: none;
  padding-right: 36px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 14 14' fill='none'%3E%3Cpath d='M3.5 5.25L7 8.75L10.5 5.25' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  background-size: 14px 14px;
}

.field-textarea {
  min-height: 96px;
  padding: 12px;
  resize: vertical;
}

.field-control::placeholder,
.field-textarea::placeholder,
.search-input::placeholder {
  color: var(--color-text-muted);
}

.field-control:hover,
.field-select:hover,
.field-textarea:hover,
.search-input:hover {
  border-color: var(--color-border-strong);
}

.field-control:focus,
.field-select:focus,
.field-textarea:focus,
.search-input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: none;
}

.field-control:disabled,
.field-select:disabled,
.field-textarea:disabled {
  background: var(--color-surface-subtle);
  color: var(--color-text-muted);
}

.field-control[type='date'] {
  padding-right: 40px;
}

.field-control[type='date']::-webkit-clear-button,
.field-control[type='date']::-webkit-inner-spin-button {
  display: none;
}

.field-control[type='date']::-webkit-calendar-picker-indicator {
  cursor: pointer;
  opacity: 0.72;
}

.field-control--error,
.field-select--error,
.field-textarea--error {
  border-color: var(--color-danger);
  background: #fff7f7; /* TODO: verify from source design */
}

@media (max-width: 1024px) {
  @media (max-width: 640px) {
    :root[data-appearance='dark'] .field-control,
    :root[data-appearance='dark'] .field-select,
    :root[data-appearance='dark'] .field-textarea,
    :root[data-appearance='dark'] .search-input,
    :root[data-appearance='dark'] .create-pr-grid__control,
    :root[data-appearance='dark'] .date-picker__control {
      background: var(--color-surface-elevated);
      color: var(--color-text);
      border-color: var(--color-border);
    }
    
    :root[data-appearance='dark'] .field-control::placeholder,
    :root[data-appearance='dark'] .field-textarea::placeholder,
    :root[data-appearance='dark'] .search-input::placeholder,
    :root[data-appearance='dark'] .create-pr-grid__control::placeholder,
    :root[data-appearance='dark'] .date-picker__control::placeholder {
      color: var(--color-text-muted);
    }
    
    :root[data-appearance='dark'] .field-control:disabled,
    :root[data-appearance='dark'] .field-select:disabled,
    :root[data-appearance='dark'] .field-textarea:disabled,
    :root[data-appearance='dark'] .create-pr-grid__control--readonly,
    :root[data-appearance='dark'] .create-pr-grid__control--readonly:disabled {
      background: color-mix(in srgb, var(--color-surface-subtle) 72%, var(--color-surface));
      color: var(--color-text-muted);
      border-color: var(--color-border);
      opacity: 1;
      cursor: default;
      -webkit-text-fill-color: var(--color-text-muted);
    }
    
    .approval-wizard-content .field-control,
    .approval-wizard-content .field-select,
    .approval-wizard-content .field-textarea {
      min-height: 28px;
    }
    
    .approval-wizard-content .field-label {
      font-size: 12px;
      letter-spacing: 0.01em;
    }
  }
}

@media (max-width: 640px) {
  .create-pr-page .field-label {
      margin-bottom: -2px;
      font-size: 12px;
      line-height: 16px;
      font-weight: var(--font-weight-medium);
    }
  
  .create-pr-page .field-control,
    .create-pr-page .field-select {
      min-height: 46px;
      border-color: #cbd5e1;
      border-radius: 8px;
      padding-right: 12px;
      padding-left: 12px;
      font-size: 14px;
      line-height: 20px;
    }
  
  .create-pr-page .field-textarea {
      min-height: 96px;
      border-color: #cbd5e1;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 14px;
      line-height: 20px;
    }
  
  .create-pr-page .field-control:focus,
    .create-pr-page .field-select:focus,
    .create-pr-page .field-textarea:focus {
      border-color: var(--color-primary);
      box-shadow: 0 0 0 3px var(--color-focus-ring);
    }
}

.editable-transaction-grid__body-cell--error .editable-transaction-grid__control,
.editable-transaction-grid__control.field-control--error,
.editable-transaction-grid__control.field-select--error,
.editable-transaction-grid__control.field-textarea--error {
  border-color: #dc2626;
  background: #ffffff;
  box-shadow: none;
}

.editable-transaction-grid__control.field-control,
.editable-transaction-grid__control.field-input,
.editable-transaction-grid__control.field-select,
.editable-transaction-grid__control.field-textarea {
  min-height: 28px;
  border-color: transparent;
  background-color: transparent;
  padding: 3px 8px;
  box-shadow: none;
}

.editable-transaction-grid__body-cell--error .editable-transaction-grid__control:focus,
.editable-transaction-grid__control.field-control--error:focus,
.editable-transaction-grid__control.field-select--error:focus,
.editable-transaction-grid__control.field-textarea--error:focus {
  border-color: #dc2626;
  background-color: #ffffff;
  box-shadow: none;
}

.editable-transaction-grid__control--warning,
.editable-transaction-grid__control.field-control--warning,
.editable-transaction-grid__control.field-select--warning,
.editable-transaction-grid__control.field-textarea--warning {
  border-color: #b45309;
  background: #ffffff;
  box-shadow: none;
}

.editable-transaction-grid__control--warning:hover,
.editable-transaction-grid__control.field-control--warning:hover,
.editable-transaction-grid__control.field-select--warning:hover,
.editable-transaction-grid__control.field-textarea--warning:hover,
.editable-transaction-grid__control--warning:focus,
.editable-transaction-grid__control.field-control--warning:focus,
.editable-transaction-grid__control.field-select--warning:focus,
.editable-transaction-grid__control.field-textarea--warning:focus {
  border-color: #b45309;
  background: #ffffff;
  box-shadow: none;
}

.editable-transaction-grid__control.field-select {
  padding-right: 32px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 14 14' fill='none'%3E%3Cpath d='M3.5 5.25L7 8.75L10.5 5.25' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 14px 14px;
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-control,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-textarea {
  min-height: 44px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface);
  color: var(--color-text);
  padding: 10px 12px;
  font-size: var(--font-size-14);
  line-height: var(--line-height-20);
  font-weight: var(--font-weight-medium);
  box-shadow: none;
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select {
  padding-right: 40px;
  background-position: right 12px center;
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile:not(.editable-transaction-grid__control--readonly):not(.editable-transaction-grid__control--warning):not(.field-control--error):not(.field-select--error):not(.field-textarea--error):not(.field-control--warning):not(.field-select--warning):not(.field-textarea--warning):not(:disabled):hover {
  border-color: var(--color-border-strong);
  background-color: var(--color-surface);
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-control--error,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select--error,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-textarea--error {
  border-color: #dc2626;
  background-color: var(--color-surface);
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-control--error:focus,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select--error:focus,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-textarea--error:focus {
  border-color: #dc2626;
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.editable-transaction-grid__control--warning,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-control--warning,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select--warning,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-textarea--warning {
  border-color: #b45309;
  background-color: var(--color-surface);
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.editable-transaction-grid__control--warning:focus,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-control--warning:focus,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select--warning:focus,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-textarea--warning:focus {
  border-color: #b45309;
}

:root[data-appearance='dark'] .editable-transaction-grid__body-cell--error .editable-transaction-grid__control,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-control--error,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-select--error,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-textarea--error {
  border-color: #f87171;
  background: var(--color-surface);
  color: var(--color-text);
  -webkit-text-fill-color: var(--color-text);
}

:root[data-appearance='dark'] .editable-transaction-grid__body-cell--error .editable-transaction-grid__control:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-control--error:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-select--error:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-textarea--error:focus {
  border-color: #f87171;
  background: var(--color-surface);
  box-shadow: none;
}

:root[data-appearance='dark'] .editable-transaction-grid__control--warning,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-control--warning,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-select--warning,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-textarea--warning {
  border-color: #f59e0b;
  background: var(--color-surface);
  color: var(--color-text);
  -webkit-text-fill-color: var(--color-text);
}

:root[data-appearance='dark'] .editable-transaction-grid__control--warning:hover,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-control--warning:hover,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-select--warning:hover,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-textarea--warning:hover,
:root[data-appearance='dark'] .editable-transaction-grid__control--warning:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-control--warning:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-select--warning:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-textarea--warning:focus {
  border-color: #f59e0b;
  background: var(--color-surface);
  box-shadow: none;
}

:root[data-appearance='dark'] .editable-transaction-grid__control.field-select {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 14 14' fill='none'%3E%3Cpath d='M3.5 5.25L7 8.75L10.5 5.25' stroke='%2394a3b8' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 14px 14px;
}


/* ==========================================================================
   Buttons
   ========================================================================== */

/* ==========================================================================
   Buttons
   ========================================================================== */

.btn {
  display: inline-flex;
  align-items: stretch;
  justify-content: center;
  gap: var(--space-2);
  min-height: 28px;
  padding: 8px 16px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm); /* TODO: verify from source design */
  background: transparent;
  color: var(--color-text);
  font-size: var(--font-size-14);
  line-height: var(--line-height-20);
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.btn:focus-visible {
  outline: none;
  box-shadow: 0 0 0 4px var(--color-focus-ring);
}

.btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.btn--primary {
  background: var(--color-primary);
  color: var(--color-primary-contrast);
}

.btn--primary:hover {
  background: var(--color-primary-hover);
}

.btn--primary:active {
  background: var(--color-primary-active);
}

.btn--secondary {
  background: var(--color-surface-subtle);
  border-color: var(--color-border);
  color: var(--color-text);
}

.btn--secondary:hover {
  background: var(--brand-10);
  border-color: var(--brand-30);
}

.btn--outline {
  background: var(--color-surface);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.btn--outline:hover {
  background: var(--brand-10);
}

.btn--ghost {
  color: var(--color-primary);
}

.btn--ghost:hover {
  background: var(--brand-10);
}

.btn--danger {
  color: #b91c1c;
}

.btn--danger:hover {
  background: rgb(185 28 28 / 8%);
}

.btn--sm {
  min-height: 30px;
  padding: 6px 10px;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
}

.btn--icon-right svg,
.btn--icon-left svg {
  flex-shrink: 0;
}

.transaction-create-action-cluster .btn {
  min-height: 36px;
  white-space: nowrap;
}

@media (max-width: 640px), (min-width: 641px) and (max-width: 1024px) and (orientation: portrait) {
  .transaction-create-action-cluster .btn {
      min-height: 42px;
    }
}

@media (max-width: 1024px) {
  @media (max-width: 640px) {
    .approval-wizard-content .btn.btn--ghost.btn--sm {
      border-radius: 10px;
    }
  }
}

@media (max-width: 640px) {
  .transaction-create-action-cluster .btn,
    .create-pr-mobile-actions__buttons .btn {
      min-height: 44px;
    }
}


/* ==========================================================================
   Status badge
   ========================================================================== */
/* Used by the `status` column. */

.brand-badge {
  display: inline-flex;
  align-items: stretch;
  justify-content: center;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: var(--font-size-12);
  line-height: var(--line-height-20);
  font-weight: var(--font-weight-medium);
}

.brand-badge--approved {
  background: #ecfdf3; /* TODO: verify from source design */
  color: #027a48; /* TODO: verify from source design */
}

.brand-badge--pending {
  background: var(--color-brand-surface);
  color: var(--color-brand-text);
}

.brand-badge--rejected {
  background: #fff1f1; /* TODO: verify from source design */
  color: #b42318; /* TODO: verify from source design */
}

.brand-badge--cancelled {
  background: #f4f4f5; /* TODO: verify from source design */
  color: #3f3f46; /* TODO: verify from source design */
}

.brand-badge--draft {
  background: var(--color-surface-subtle);
  color: var(--color-text-muted);
}

.brand-badge--info {
  background: #eff8ff;
  color: #175cd3;
}

.brand-badge--priority-low {
  background: var(--color-surface-subtle);
  color: var(--color-text-muted);
}

.brand-badge--priority-medium {
  background: var(--color-brand-surface);
  color: var(--color-brand-text);
}

.brand-badge--priority-high {
  background: var(--color-brand-surface-strong);
  color: var(--color-brand-text-strong);
}

.brand-badge--priority-critical {
  background: var(--color-brand-border);
  color: var(--brand-900);
}

.create-pr-grid__table .brand-badge {
  min-height: 20px;
  padding: 2px 8px;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
}

@media (max-width: 1024px) {
  @media (max-width: 640px) {
    :root[data-appearance='dark'] .brand-badge {
      border: 1px solid var(--color-border-strong);
      background: color-mix(in srgb, var(--color-surface-elevated) 82%, var(--brand-500));
      color: var(--color-text);
    }
    
    :root[data-appearance='dark'] .brand-badge--approved,
    :root[data-appearance='dark'] .brand-badge--pending,
    :root[data-appearance='dark'] .brand-badge--rejected,
    :root[data-appearance='dark'] .brand-badge--cancelled,
    :root[data-appearance='dark'] .brand-badge--draft,
    :root[data-appearance='dark'] .brand-badge--info,
    :root[data-appearance='dark'] .brand-badge--priority-low,
    :root[data-appearance='dark'] .brand-badge--priority-medium,
    :root[data-appearance='dark'] .brand-badge--priority-high,
    :root[data-appearance='dark'] .brand-badge--priority-critical {
      background: color-mix(in srgb, var(--color-surface-elevated) 82%, var(--brand-500));
      color: var(--color-text);
    }
  }
}

.editable-transaction-grid__display-cell .brand-badge {
  max-width: 100%;
  white-space: normal;
}


/* ==========================================================================
   Screen-reader-only utility
   ========================================================================== */

/* Editable transaction grid: shared line-entry foundation for create/edit transactions. */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.form-layout-empty {
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface-subtle);
  padding: 12px;
  color: var(--color-text-muted);
  font-size: var(--font-size-12);
}


/* ==========================================================================
   Section shell
   ========================================================================== */
/* The collapsible "Part Details" section (§15). Pairs with the component in A10. */

.form-layout-toolbar__actions,
.form-layout-section__actions {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 6px;
}

.form-layout-sections {
  display: grid;
  gap: 14px;
}

.form-layout-section {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  padding: 8px;
}

.form-layout-section--editable {
  border-style: dashed;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--color-primary) 12%, transparent);
}

.form-layout-section--drop-target {
  border-color: var(--color-primary);
  background: color-mix(in srgb, var(--color-brand-surface) 62%, var(--color-surface));
}

.form-layout-section__header {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 14px;
}

.form-layout-section__title-wrap {
  display: inline-flex;
  min-width: 0;
  align-items: stretch;
  gap: 6px;
}

.form-layout-section__title-wrap svg,
.form-layout-field__handle svg {
  color: var(--color-text-muted);
}

.form-layout-section__handle,
.form-layout-field__handle {
  border: 0;
  background: transparent;
  cursor: grab;
}

.form-layout-section__handle:active,
.form-layout-field__handle:active {
  cursor: grabbing;
}

.form-layout-section__handle:focus-visible,
.form-layout-field__handle:focus-visible {
  outline: none;
  border-radius: var(--radius-sm);
  box-shadow: 0 0 0 3px var(--color-focus-ring);
}

.form-layout-section__title {
  color: var(--color-text);
  font-size: var(--font-size-16);
  line-height: var(--line-height-24);
  font-weight: var(--font-weight-semibold);
}

.form-layout-section__count {
  border: 1px solid var(--color-border);
  border-radius: 999px;
  padding: 2px 8px;
  color: var(--color-text-muted);
  font-size: var(--font-size-10);
  line-height: var(--line-height-16);
}

.form-layout-section__fields {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: 14px;
}

@media (min-width: 768px) {
  .form-layout-section__fields {
      grid-template-columns: repeat(var(--form-layout-columns, 3), minmax(0, 1fr));
    }
}

@media (min-width: 1280px) {
  .form-layout-section__fields {
      grid-template-columns: repeat(var(--form-layout-columns, 3), minmax(0, 1fr));
    }
}

@media (min-width: 768px) and (max-width: 1024px) {
  .create-pr-master-section .form-layout-section__fields {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
}

@media (max-width: 767px) {
  .create-pr-master-section .form-layout-section__fields {
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
    }
}

@media (max-width: 640px) {
  .form-layout-sections {
      gap: 14px;
    }
  
  .form-layout-section {
      border-color: #d7dee8;
      border-radius: 8px;
      padding: 12px;
    }
  
  .form-layout-section__header {
      margin-bottom: 14px;
    }
  
  .form-layout-section__title {
      font-size: 15px;
      line-height: 20px;
    }
  
  .form-layout-section__fields,
    .create-pr-master-section .form-layout-section__fields {
      gap: 14px;
    }
}


/* ==========================================================================
   Grid engine styles
   ========================================================================== */
/* The main block: ~140 classes including the 15 generated alignment modifiers, the transparent-until-hover control treatment, the pinned-column and z-index ladder, and every mobile media query. */

.editable-transaction-grid {
  display: grid;
  min-width: 0;
  gap: 8px;
}

.editable-transaction-grid__header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 8px 16px;
  min-width: 0;
}

.editable-transaction-grid__title-wrap {
  display: grid;
  min-width: 0;
  gap: 4px;
}

.editable-transaction-grid__title-row {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.editable-transaction-grid__title-icon {
  flex: 0 0 auto;
  color: var(--color-text-muted);
}

.editable-transaction-grid__title {
  min-width: 0;
  color: var(--color-text);
  font-size: var(--font-size-16);
  line-height: var(--line-height-20);
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;
}

.editable-transaction-grid__count {
  display: inline-flex;
  min-width: 0;
  min-height: 22px;
  align-items: center;
  justify-content: center;
  border: 1px solid #93c5fd;
  border-radius: 999px;
  background: #eff6ff;
  color: #2563eb;
  padding: 2px 8px;
  font-size: var(--font-size-11);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.editable-transaction-grid__summary-row {
  display: flex;
  min-width: 0;
  max-width: 100%;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.editable-transaction-grid__summary-chip,
.editable-transaction-grid__attention,
.editable-transaction-grid__subtitle {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  border-radius: 999px;
  padding: 3px 8px;
  font-size: var(--font-size-11);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-medium);
  overflow-wrap: anywhere;
  white-space: normal;
}

.editable-transaction-grid__summary-chip {
  border: 1px solid #d9e2ec;
  background: #f8fafc;
  color: var(--color-text-muted);
}

.editable-transaction-grid__attention {
  border: 1px solid #fed7aa;
  background: #fff7ed;
  color: #9a3412;
}

.editable-transaction-grid__subtitle {
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
  padding-inline: 0;
}

.editable-transaction-grid__view-tabs {
  display: inline-flex;
  width: max-content;
  max-width: 100%;
  min-width: 0;
  align-items: center;
  gap: 2px;
  overflow-x: auto;
  border: 1px solid #e5eaf0;
  border-radius: 8px;
  background: #f8fafc;
  padding: 2px;
  scrollbar-width: none;
}

.editable-transaction-grid__view-tabs::-webkit-scrollbar {
  display: none;
}

.editable-transaction-grid__view-tab {
  display: inline-flex;
  min-height: 28px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--color-text-muted);
  padding: 0 10px;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}

.editable-transaction-grid__view-tab:hover,
.editable-transaction-grid__view-tab:focus-visible {
  background: var(--color-surface);
  color: var(--color-primary);
  outline: none;
}

.editable-transaction-grid__view-tab:focus-visible {
  box-shadow: 0 0 0 3px var(--color-focus-ring);
}

.editable-transaction-grid__view-tab--active {
  background: var(--color-surface);
  color: var(--color-primary);
  box-shadow: 0 1px 2px rgb(15 23 42 / 8%);
}

.editable-transaction-grid__header-actions {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  justify-self: end;
  gap: 8px;
}

.editable-transaction-grid__header-selection-actions {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.editable-transaction-grid__header-selected-count {
  display: inline-flex;
  min-height: 32px;
  flex: 0 0 auto;
  align-items: center;
  justify-self: start;
  color: var(--color-text-muted);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.editable-transaction-grid__header-bulk-action {
  min-height: 32px;
  align-items: center;
  padding: 0 12px;
  flex: 0 0 auto;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.editable-transaction-grid__header-bulk-action--danger {
  border-color: #fecaca;
  color: #b42318;
}

.editable-transaction-grid__header-bulk-action--danger:hover,
.editable-transaction-grid__header-bulk-action--danger:focus-visible {
  border-color: #ef4444;
  background: #fff1f1;
  color: #b42318;
}

:root[data-appearance='dark'] .editable-transaction-grid__header-bulk-action--danger {
  border-color: color-mix(in srgb, #fca5a5 55%, var(--color-border));
  color: #fca5a5;
}

:root[data-appearance='dark'] .editable-transaction-grid__header-bulk-action--danger:hover,
:root[data-appearance='dark'] .editable-transaction-grid__header-bulk-action--danger:focus-visible {
  background: color-mix(in srgb, #ef4444 12%, var(--color-surface));
  color: #fecaca;
}

.editable-transaction-grid__help-button {
  display: inline-flex;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border: 1px solid #d9e2ec;
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-text-muted);
  cursor: help;
  transition: border-color 0.2s ease, color 0.2s ease, background-color 0.2s ease;
}

.editable-transaction-grid__help-button:hover,
.editable-transaction-grid__help-button:focus-visible {
  border-color: var(--color-primary);
  background: var(--color-surface-hover);
  color: var(--color-primary);
  outline: none;
}

.editable-transaction-grid__add-button {
  min-height: 32px;
  padding: 0 14px;
  flex: 0 0 auto;
  font-size: var(--font-size-12);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.editable-transaction-grid__table-wrap {
  max-height: min(58vh, 560px);
  overflow: auto;
  border: 1px solid #e5eaf0;
  border-radius: 8px;
  background: var(--color-surface);
}

.editable-transaction-grid__table {
  width: max-content;
  min-width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
}

.editable-transaction-grid__cell {
  position: sticky;
  top: 0;
  z-index: 4;
  border-bottom: 1px solid #d0d5dd;
  border-right: 1px solid #e6e8eb;
  background: #f7f7f8;
  color: #374151;
  padding: 6px 8px;
  font-size: var(--font-size-12);
  line-height: var(--line-height-18);
  font-weight: var(--font-weight-semibold);
  text-align: left;
  white-space: nowrap;
}

.editable-transaction-grid__body-cell,
.editable-transaction-grid__footer-cell {
  border-bottom: 1px solid #edf1f5;
  border-right: 1px solid #edf1f5;
  background: var(--color-surface);
  color: var(--color-text);
  padding: 3px 8px;
  font-size: 13px;
  line-height: var(--line-height-20);
  vertical-align: top;
}

.editable-transaction-grid__body-cell--number,
.editable-transaction-grid__cell--number,
.editable-transaction-grid__footer-cell--number {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.editable-transaction-grid__cell--action,
.editable-transaction-grid__body-cell--action {
  text-align: center;
}

.editable-transaction-grid__table thead th:last-child,
.editable-transaction-grid__table tbody td:last-child,
.editable-transaction-grid__table tfoot td:last-child {
  border-right: 0;
}

.editable-transaction-grid__table tbody tr:not(.editable-transaction-grid__row--error):hover td {
  background: #fbfcfe;
}

.editable-transaction-grid__row--error td {
  background: #fffafa;
}

.editable-transaction-grid__body-cell:focus-within {
  z-index: 6;
}

.editable-transaction-grid__body-cell:not(.editable-transaction-grid__cell--pinned-left):not(.editable-transaction-grid__cell--pinned-right):focus-within {
  position: relative;
}

.editable-transaction-grid__body-cell.editable-transaction-grid__cell--pinned-left:focus-within,
.editable-transaction-grid__body-cell.editable-transaction-grid__cell--pinned-right:focus-within {
  position: sticky;
}

.editable-transaction-grid__body-cell--error {
  background: var(--color-surface);
}

.editable-transaction-grid__body-cell--error .editable-transaction-grid__control,
.editable-transaction-grid__control.field-control--error,
.editable-transaction-grid__control.field-select--error,
.editable-transaction-grid__control.field-textarea--error {
  border-color: #dc2626;
  background: #ffffff;
  box-shadow: none;
}

.editable-transaction-grid__body-cell--error .editable-transaction-grid__control--readonly,
.editable-transaction-grid__body-cell--error .editable-transaction-grid__control--readonly:disabled {
  color: var(--color-text);
  -webkit-text-fill-color: var(--color-text);
}

.editable-transaction-grid__cell--pinned-left,
.editable-transaction-grid__cell--pinned-right {
  position: sticky;
}

.editable-transaction-grid__cell.editable-transaction-grid__cell--pinned-left,
.editable-transaction-grid__cell.editable-transaction-grid__cell--pinned-right {
  z-index: 7;
  border-bottom: 1px solid #d0d5dd;
  background: #f7f7f8;
  color: #374151;
}

.editable-transaction-grid__body-cell.editable-transaction-grid__cell--pinned-left,
.editable-transaction-grid__footer-cell.editable-transaction-grid__cell--pinned-left {
  z-index: 3;
  box-shadow: 1px 0 0 #e8eef5, 12px 0 18px -18px rgb(15 23 42 / 20%);
}

.editable-transaction-grid__body-cell.editable-transaction-grid__cell--pinned-right,
.editable-transaction-grid__footer-cell.editable-transaction-grid__cell--pinned-right {
  z-index: 3;
  box-shadow: -1px 0 0 #e8eef5, -12px 0 18px -18px rgb(15 23 42 / 20%);
}

.editable-transaction-grid__table tfoot td {
  position: sticky;
  bottom: 0;
  z-index: 5;
  background: #f8fafc;
  color: var(--color-text);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.editable-transaction-grid__row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.editable-transaction-grid__icon-action {
  display: inline-flex;
  width: 30px;
  height: 30px;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.editable-transaction-grid__icon-action:hover,
.editable-transaction-grid__icon-action:focus-visible {
  background: var(--color-surface-hover);
  color: var(--color-primary);
  outline: none;
}

.editable-transaction-grid__delete:hover,
.editable-transaction-grid__delete:focus-visible {
  background: #fff1f1;
  color: #b42318;
}

.editable-transaction-grid__icon-action--start {
  color: var(--color-primary);
}

.editable-transaction-grid__icon-action--start:hover,
.editable-transaction-grid__icon-action--start:focus-visible {
  background: var(--brand-10);
  color: var(--color-primary-hover);
}

.editable-transaction-grid__icon-action--pause {
  color: #b45309;
}

.editable-transaction-grid__icon-action--pause:hover,
.editable-transaction-grid__icon-action--pause:focus-visible {
  background: #fffbeb;
  color: #92400e;
}

.editable-transaction-grid__icon-action--complete {
  color: #027a48;
}

.editable-transaction-grid__icon-action--complete:hover,
.editable-transaction-grid__icon-action--complete:focus-visible {
  background: #ecfdf3;
  color: #027a48;
}

.editable-transaction-grid__icon-action:disabled {
  cursor: not-allowed;
  opacity: 0.48;
}

.editable-transaction-grid__control {
  width: 100%;
  min-height: 28px;
  border-color: transparent;
  background: transparent;
  padding: 3px 8px;
  box-shadow: none;
  font-size: 13px;
  line-height: var(--line-height-20);
  font-weight: var(--font-weight-medium);
  color: var(--color-text);
}

.editable-transaction-grid__control.field-control,
.editable-transaction-grid__control.field-input,
.editable-transaction-grid__control.field-select,
.editable-transaction-grid__control.field-textarea {
  min-height: 28px;
  border-color: transparent;
  background-color: transparent;
  padding: 3px 8px;
  box-shadow: none;
}

.editable-transaction-grid__table tbody tr:hover .editable-transaction-grid__control:not(.editable-transaction-grid__control--readonly):not(.editable-transaction-grid__control--mobile):not(:disabled),
.editable-transaction-grid__control:not(.editable-transaction-grid__control--readonly):not(.editable-transaction-grid__control--mobile):not(:disabled):hover {
  border-color: #d9e2ec;
  background-color: #ffffff;
}

.editable-transaction-grid__control:focus {
  border-color: var(--color-primary);
  background-color: #ffffff;
  box-shadow: none;
}

.editable-transaction-grid__body-cell--error .editable-transaction-grid__control:not(:focus),
.editable-transaction-grid__body-cell--error .editable-transaction-grid__control:not(:focus):hover {
  border-color: #dc2626;
  background-color: #ffffff;
  box-shadow: none;
}

.editable-transaction-grid__body-cell--error .editable-transaction-grid__control:focus,
.editable-transaction-grid__control.field-control--error:focus,
.editable-transaction-grid__control.field-select--error:focus,
.editable-transaction-grid__control.field-textarea--error:focus {
  border-color: #dc2626;
  background-color: #ffffff;
  box-shadow: none;
}

.editable-transaction-grid__control--warning,
.editable-transaction-grid__control.field-control--warning,
.editable-transaction-grid__control.field-select--warning,
.editable-transaction-grid__control.field-textarea--warning {
  border-color: #b45309;
  background: #ffffff;
  box-shadow: none;
}

.editable-transaction-grid__control--warning:hover,
.editable-transaction-grid__control.field-control--warning:hover,
.editable-transaction-grid__control.field-select--warning:hover,
.editable-transaction-grid__control.field-textarea--warning:hover,
.editable-transaction-grid__control--warning:focus,
.editable-transaction-grid__control.field-control--warning:focus,
.editable-transaction-grid__control.field-select--warning:focus,
.editable-transaction-grid__control.field-textarea--warning:focus {
  border-color: #b45309;
  background: #ffffff;
  box-shadow: none;
}

.editable-transaction-grid__control--number {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.editable-transaction-grid__cell--align-left,
.editable-transaction-grid__body-cell--align-left,
.editable-transaction-grid__footer-cell--align-left,
.editable-transaction-grid__control--align-left,
.editable-transaction-grid__display-cell--align-left {
  text-align: left;
}

.editable-transaction-grid__display-cell--align-left {
  justify-content: flex-start;
}

.editable-transaction-grid__cell--align-center,
.editable-transaction-grid__body-cell--align-center,
.editable-transaction-grid__footer-cell--align-center,
.editable-transaction-grid__control--align-center,
.editable-transaction-grid__display-cell--align-center {
  text-align: center;
}

.editable-transaction-grid__display-cell--align-center {
  justify-content: center;
}

.editable-transaction-grid__cell--align-right,
.editable-transaction-grid__body-cell--align-right,
.editable-transaction-grid__footer-cell--align-right,
.editable-transaction-grid__control--align-right,
.editable-transaction-grid__display-cell--align-right {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.editable-transaction-grid__display-cell--align-right {
  justify-content: flex-end;
}

.editable-transaction-grid__control--readonly,
.editable-transaction-grid__control--readonly:disabled,
.editable-transaction-grid__control:disabled {
  border-color: transparent;
  background: color-mix(in srgb, var(--color-surface-subtle) 60%, transparent);
  color: var(--color-text-muted);
  opacity: 1;
  cursor: default;
  -webkit-text-fill-color: var(--color-text-muted);
}

.editable-transaction-grid__control.field-select {
  padding-right: 32px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 14 14' fill='none'%3E%3Cpath d='M3.5 5.25L7 8.75L10.5 5.25' stroke='%2364748b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 14px 14px;
}

.editable-transaction-grid__display-cell {
  display: flex;
  min-height: 28px;
  align-items: center;
  white-space: normal;
}

.editable-transaction-grid__display-cell .brand-badge {
  max-width: 100%;
  white-space: normal;
}

.editable-transaction-grid__meta-row {
  display: flex;
  min-height: 14px;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-top: 3px;
}

.editable-transaction-grid__error {
  margin: 0;
  color: var(--color-danger);
  font-size: var(--font-size-10);
  line-height: var(--line-height-16);
  white-space: normal;
}

.editable-transaction-grid__validation-row td {
  position: static;
}

.editable-transaction-grid__validation-cell {
  border-right: 0;
  border-bottom: 1px solid #edf1f5;
  padding: 0;
}

.editable-transaction-grid__validation-cell--error {
  background: #fff1f1;
  color: #991b1b;
}

.editable-transaction-grid__validation-cell--warning {
  background: #fffbeb;
  color: #92400e;
}

.editable-transaction-grid__table tbody tr.editable-transaction-grid__validation-row:hover td.editable-transaction-grid__validation-cell--error {
  background: #fff1f1;
}

.editable-transaction-grid__table tbody tr.editable-transaction-grid__validation-row:hover td.editable-transaction-grid__validation-cell--warning {
  background: #fffbeb;
}

.editable-transaction-grid__validation-content {
  display: flex;
  min-height: 26px;
  align-items: center;
  overflow: hidden;
  padding: 4px 8px;
}

.editable-transaction-grid__validation-message {
  min-width: 0;
  overflow: hidden;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editable-transaction-grid__empty-cell,
.editable-transaction-grid__empty {
  padding: 18px;
  color: var(--color-text-muted);
  font-size: var(--font-size-13);
  line-height: var(--line-height-20);
  text-align: center;
}

.editable-transaction-grid__mobile-list {
  display: grid;
  gap: 10px;
}

.editable-transaction-grid__mobile-sticky-action {
  position: sticky;
  bottom: calc(var(--editable-transaction-grid-mobile-sticky-offset, 0px) + 10px + env(safe-area-inset-bottom));
  z-index: 8;
  display: flex;
  justify-content: center;
  padding-top: 10px;
  pointer-events: none;
}

.editable-transaction-grid__mobile-sticky-add-button {
  width: min(100%, 360px);
  min-height: 44px;
  justify-content: center;
  background: var(--color-surface);
  pointer-events: auto;
  box-shadow: 0 10px 24px rgb(15 23 42 / 14%);
}

.editable-transaction-grid--compact-inline-mobile {
  gap: 0;
}

.editable-transaction-grid--compact-inline-mobile .editable-transaction-grid__mobile-sticky-action,
.editable-transaction-grid__compact-mobile-add-action {
  position: static;
  bottom: auto;
  z-index: auto;
  width: 100%;
  justify-content: stretch;
  padding-top: 0;
  pointer-events: auto;
}

.editable-transaction-grid--compact-inline-mobile .editable-transaction-grid__mobile-sticky-add-button,
.editable-transaction-grid__compact-mobile-add-action .editable-transaction-grid__mobile-sticky-add-button {
  width: 100%;
  max-width: none;
  box-shadow: none;
}

.editable-transaction-grid__mobile-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  border: 1px solid #d9e2ec;
  border-radius: 8px;
  background: var(--color-surface);
  padding: 10px;
}

.editable-transaction-grid__mobile-card--error {
  border-color: color-mix(in srgb, var(--color-danger) 44%, #d9e2ec);
  background: #fffafa;
}

.editable-transaction-grid__mobile-card--warning {
  border-color: #f59e0b;
  background: #fffbeb;
}

.editable-transaction-grid__mobile-card-main {
  display: grid;
  min-width: 0;
  gap: 5px;
  border: 0;
  background: transparent;
  color: inherit;
  padding: 0;
  text-align: left;
}

.editable-transaction-grid__mobile-card-title {
  overflow: hidden;
  color: var(--color-text);
  font-size: var(--font-size-14);
  line-height: var(--line-height-20);
  font-weight: var(--font-weight-semibold);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editable-transaction-grid__mobile-card-subtitle,
.editable-transaction-grid__mobile-error {
  color: var(--color-text-muted);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
}

.editable-transaction-grid__mobile-error {
  color: var(--color-danger);
}

.editable-transaction-grid__mobile-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.editable-transaction-grid__mobile-metric {
  display: inline-grid;
  gap: 1px;
  min-width: 92px;
  border: 1px solid var(--color-border-muted);
  border-radius: 8px;
  background: var(--color-surface-subtle);
  padding: 5px 7px;
}

.editable-transaction-grid__mobile-metric span {
  color: var(--color-text-muted);
  font-size: var(--font-size-10);
  line-height: var(--line-height-14);
  font-weight: var(--font-weight-medium);
}

.editable-transaction-grid__mobile-metric strong {
  color: var(--color-text);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
}

.editable-transaction-grid__mobile-card-side {
  display: grid;
  align-content: start;
  justify-items: end;
  gap: 8px;
}

.editable-transaction-grid__compact-mobile {
  display: grid;
  gap: 10px;
}

.editable-transaction-grid__compact-mobile-selection-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border: 1px solid var(--color-border-muted);
  border-radius: 8px;
  background: var(--color-surface-subtle);
  padding: 8px 10px;
  color: var(--color-text-muted);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
}

.editable-transaction-grid__compact-mobile-selection-bar button {
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-text);
  min-height: 32px;
  padding: 0 11px;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
}

.editable-transaction-grid__compact-mobile-issues,
.editable-transaction-grid__compact-mobile-list {
  overflow: hidden;
  border: 1px solid #d9e2ec;
  border-radius: 8px;
  background: var(--color-surface);
}

.editable-transaction-grid__compact-mobile-issue,
.editable-transaction-grid__compact-mobile-summary {
  width: 100%;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
}

.editable-transaction-grid__compact-mobile-issue {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  min-height: 58px;
  border-bottom: 1px solid var(--color-border-muted);
  padding: 9px 11px;
}

.editable-transaction-grid__compact-mobile-issue:last-child,
.editable-transaction-grid__compact-mobile-row:last-child {
  border-bottom: 0;
}

.editable-transaction-grid__compact-mobile-issue:hover,
.editable-transaction-grid__compact-mobile-issue:focus-visible,
.editable-transaction-grid__compact-mobile-summary:hover,
.editable-transaction-grid__compact-mobile-summary:focus-visible {
  background: var(--color-surface-subtle);
}

.editable-transaction-grid__compact-mobile-issue:focus-visible,
.editable-transaction-grid__compact-mobile-summary:focus-visible,
.editable-transaction-grid__compact-mobile-selection-bar button:focus-visible,
.editable-transaction-grid__compact-mobile-actions button:focus-visible {
  outline: 2px solid var(--color-ring);
  outline-offset: -2px;
}

.editable-transaction-grid__compact-mobile-issue-dot,
.editable-transaction-grid__compact-mobile-dot {
  display: inline-block;
  border-radius: 999px;
  flex: 0 0 auto;
}

.editable-transaction-grid__compact-mobile-issue-dot {
  width: 7px;
  height: 7px;
  background: var(--color-danger);
}

.editable-transaction-grid__compact-mobile-issue--warning .editable-transaction-grid__compact-mobile-issue-dot {
  background: #f59e0b;
}

.editable-transaction-grid__compact-mobile-issue-copy,
.editable-transaction-grid__compact-mobile-content {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.editable-transaction-grid__compact-mobile-issue-title,
.editable-transaction-grid__compact-mobile-primary {
  overflow: hidden;
  color: var(--color-text);
  font-size: var(--font-size-14);
  line-height: var(--line-height-20);
  font-weight: var(--font-weight-semibold);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.editable-transaction-grid__compact-mobile-issue-meta,
.editable-transaction-grid__compact-mobile-secondary {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  gap: 3px 8px;
  color: var(--color-text-muted);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
}

.editable-transaction-grid__compact-mobile-row {
  border-bottom: 0;
  background: var(--color-surface);
}

.editable-transaction-grid__compact-mobile-list > .editable-transaction-grid__compact-mobile-row:not(:last-child) {
  border-bottom: 1px solid #d9e2ec;
}

.editable-transaction-grid__compact-mobile-row--error {
  background: #fffafa;
}

.editable-transaction-grid__compact-mobile-row--warning {
  background: #fffbeb;
}

.editable-transaction-grid__compact-mobile-row--selected {
  background: color-mix(in srgb, var(--color-primary) 9%, var(--color-surface));
}

.editable-transaction-grid__compact-mobile-row-shell {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
}

.editable-transaction-grid__compact-mobile-row-shell > .editable-transaction-grid__compact-mobile-summary:first-child {
  grid-column: 1 / -1;
}

.editable-transaction-grid__compact-mobile-row-shell > .editable-transaction-grid__selection-checkbox {
  margin-left: 10px;
}

.editable-transaction-grid__compact-mobile-summary {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  min-height: 58px;
  padding: 9px 11px;
}

.editable-transaction-grid__compact-mobile-dot {
  width: 8px;
  height: 8px;
}

.editable-transaction-grid__compact-mobile-dot--error {
  background: var(--color-danger);
}

.editable-transaction-grid__compact-mobile-dot--warning {
  background: #f59e0b;
}

.editable-transaction-grid__compact-mobile-dot--valid {
  background: #16a34a;
}

.editable-transaction-grid__compact-mobile-chevron {
  display: inline-flex;
  color: var(--color-text-muted);
}

.editable-transaction-grid__compact-mobile-expanded {
  display: grid;
  gap: 11px;
  border-top: 1px solid var(--color-border-muted);
  background: var(--color-surface);
  padding: 12px;
}

.editable-transaction-grid__compact-mobile-fields {
  display: grid;
  gap: 10px;
}

.editable-transaction-grid__compact-mobile-field {
  display: grid;
  gap: 5px;
}

.editable-transaction-grid__compact-mobile-field-label {
  color: var(--color-text);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
}

.editable-transaction-grid__compact-mobile-progress {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.editable-transaction-grid__compact-mobile-progress-item {
  display: grid;
  gap: 1px;
  border: 1px solid var(--color-border-muted);
  border-radius: 8px;
  background: var(--color-surface-subtle);
  padding: 6px 8px;
}

.editable-transaction-grid__compact-mobile-progress-item span {
  color: var(--color-text-muted);
  font-size: var(--font-size-10);
  line-height: var(--line-height-14);
  font-weight: var(--font-weight-medium);
}

.editable-transaction-grid__compact-mobile-progress-item strong {
  min-width: 0;
  color: var(--color-text);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
}

.editable-transaction-grid__compact-mobile-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.editable-transaction-grid__compact-mobile-actions button {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-text);
  padding: 0 10px;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
}

.editable-transaction-grid__compact-mobile-actions .editable-transaction-grid__compact-mobile-action--danger {
  color: var(--color-danger);
}

.editable-transaction-grid__mobile-editor {
  display: grid;
  max-height: 92dvh;
  grid-template-rows: auto minmax(0, 1fr);
  background: var(--color-surface);
}

.editable-transaction-grid__mobile-editor--compact-inline {
  height: 100%;
}

.editable-transaction-grid__mobile-editor--has-footer {
  grid-template-rows: auto minmax(0, 1fr) auto;
}

.editable-transaction-grid__mobile-editor-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--color-border);
  padding: 14px 16px;
}

.editable-transaction-grid__mobile-editor-header h3 {
  margin: 0;
  color: var(--color-text);
  font-size: var(--font-size-16);
  line-height: var(--line-height-22);
  font-weight: var(--font-weight-semibold);
}

.editable-transaction-grid__mobile-editor-close {
  display: inline-flex;
  width: 38px;
  height: 38px;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-text-muted);
}

.editable-transaction-grid__mobile-editor-body {
  display: grid;
  gap: 14px;
  overflow: auto;
  padding: 14px 16px calc(18px + env(safe-area-inset-bottom));
}

.editable-transaction-grid__mobile-editor--has-footer .editable-transaction-grid__mobile-editor-body {
  padding-bottom: 14px;
}

.editable-transaction-grid__mobile-editor-footer {
  border-top: 1px solid var(--color-border);
  background: var(--color-surface);
  padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
  box-shadow: 0 -10px 24px rgb(15 23 42 / 10%);
}

.editable-transaction-grid__mobile-editor-add-button {
  width: 100%;
  min-height: 44px;
  align-items: center;
  justify-content: center;
}

.editable-transaction-grid__mobile-editor-accordions {
  display: grid;
  align-content: start;
  align-items: stretch;
  grid-auto-rows: min-content;
  row-gap: 0;
  overflow: hidden;
  margin: -14px -16px;
  border-top: 1px solid var(--color-border);
  background: #fafafa;
}

.editable-transaction-grid__mobile-editor-accordion {
  align-self: start;
  border-bottom: 1px solid #dedede;
  background: #fafafa;
}

.editable-transaction-grid__mobile-editor-accordion-header {
  display: flex;
  width: 100%;
  min-height: 50px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border: 0;
  background: transparent;
  color: var(--color-text);
  padding: 0 14px;
  text-align: left;
}

.editable-transaction-grid__mobile-editor-accordion-header:focus-visible {
  outline: 2px solid var(--color-ring);
  outline-offset: -2px;
}

.editable-transaction-grid__mobile-editor-accordion-title {
  min-width: 0;
  overflow: hidden;
  color: #374151;
  font-size: var(--font-size-13);
  line-height: var(--line-height-18);
  font-weight: var(--font-weight-semibold);
  letter-spacing: 0;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.editable-transaction-grid__mobile-editor-accordion-meta {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 7px;
  color: #6b7280;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-medium);
}

.editable-transaction-grid__mobile-editor-accordion-meta svg {
  transition: transform 0.18s ease;
}

.editable-transaction-grid__mobile-editor-accordion--open .editable-transaction-grid__mobile-editor-accordion-meta svg {
  transform: rotate(180deg);
}

.editable-transaction-grid__mobile-editor-accordion--error .editable-transaction-grid__mobile-editor-accordion-header {
  background: #fffafa;
}

.editable-transaction-grid__mobile-editor-accordion--error .editable-transaction-grid__mobile-editor-accordion-title {
  color: var(--color-danger);
}

.editable-transaction-grid__mobile-editor-accordion-panel {
  max-height: min(52dvh, 460px);
  overflow: auto;
  overscroll-behavior: contain;
  border-top: 1px solid #e5e7eb;
  background: var(--color-surface);
  padding: 14px 16px 16px;
}

.editable-transaction-grid__mobile-editor-accordion-panel[hidden] {
  display: none;
}

:root[data-appearance='dark'] .editable-transaction-grid__mobile-editor-accordion,
:root[data-appearance='dark'] .editable-transaction-grid__mobile-editor-accordions {
  border-color: var(--color-border);
  background: var(--color-surface);
}

:root[data-appearance='dark'] .editable-transaction-grid__mobile-editor-accordion--error .editable-transaction-grid__mobile-editor-accordion-header {
  background: color-mix(in srgb, #7f1d1d 18%, var(--color-surface));
}

:root[data-appearance='dark'] .editable-transaction-grid__mobile-editor-accordion-title {
  color: var(--color-text);
}

:root[data-appearance='dark'] .editable-transaction-grid__mobile-editor-accordion-meta {
  color: var(--color-text-muted);
}

:root[data-appearance='dark'] .editable-transaction-grid__mobile-editor-accordion-panel {
  border-color: var(--color-border);
  background: var(--color-surface);
}

.editable-transaction-grid__mobile-editor-group {
  display: grid;
  gap: 10px;
}

.editable-transaction-grid__mobile-editor-group-title {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
  text-transform: uppercase;
}

.editable-transaction-grid__mobile-editor-group-fields {
  display: grid;
  gap: 14px;
}

.editable-transaction-grid__mobile-field {
  display: grid;
  gap: 6px;
}

.editable-transaction-grid__mobile-field-heading {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.editable-transaction-grid__mobile-field-clear {
  border: 0;
  background: transparent;
  color: var(--color-primary);
  padding: 0;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
}

.editable-transaction-grid__mobile-field-clear:focus-visible {
  outline: 2px solid var(--color-ring);
  outline-offset: 2px;
}

.editable-transaction-grid__mobile-field-label {
  color: var(--color-text);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
}

.editable-transaction-grid__mobile-field-label span[aria-hidden='true'] {
  color: var(--color-danger);
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-control,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-textarea {
  min-height: 44px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background-color: var(--color-surface);
  color: var(--color-text);
  padding: 10px 12px;
  font-size: var(--font-size-14);
  line-height: var(--line-height-20);
  font-weight: var(--font-weight-medium);
  box-shadow: none;
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select {
  padding-right: 40px;
  background-position: right 12px center;
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile:not(.editable-transaction-grid__control--readonly):not(.editable-transaction-grid__control--warning):not(.field-control--error):not(.field-select--error):not(.field-textarea--error):not(.field-control--warning):not(.field-select--warning):not(.field-textarea--warning):not(:disabled):hover {
  border-color: var(--color-border-strong);
  background-color: var(--color-surface);
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile:focus {
  border-color: var(--color-primary);
  background-color: var(--color-surface);
  box-shadow: none;
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-control--error,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select--error,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-textarea--error {
  border-color: #dc2626;
  background-color: var(--color-surface);
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-control--error:focus,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select--error:focus,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-textarea--error:focus {
  border-color: #dc2626;
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.editable-transaction-grid__control--warning,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-control--warning,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select--warning,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-textarea--warning {
  border-color: #b45309;
  background-color: var(--color-surface);
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.editable-transaction-grid__control--warning:focus,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-control--warning:focus,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-select--warning:focus,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.field-textarea--warning:focus {
  border-color: #b45309;
}

.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile.editable-transaction-grid__control--readonly,
.editable-transaction-grid__mobile-editor .editable-transaction-grid__control--mobile:disabled {
  border-color: var(--color-border-muted);
  background-color: var(--color-surface-subtle);
  color: var(--color-text-muted);
  -webkit-text-fill-color: var(--color-text-muted);
}

.editable-transaction-grid__mobile-choice-control {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.editable-transaction-grid__mobile-choice-option {
  min-height: 44px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  color: var(--color-text);
  padding: 0 10px;
  font-size: var(--font-size-14);
  line-height: var(--line-height-20);
  font-weight: var(--font-weight-semibold);
  text-align: center;
}

.editable-transaction-grid__mobile-choice-option:hover,
.editable-transaction-grid__mobile-choice-option:focus-visible {
  border-color: var(--color-primary);
  outline: 0;
}

.editable-transaction-grid__mobile-choice-option--selected {
  border-color: var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 10%, var(--color-surface));
  color: var(--color-primary);
}

.editable-transaction-grid__mobile-choice-control--error .editable-transaction-grid__mobile-choice-option {
  border-color: #dc2626;
}

.editable-transaction-grid__mobile-choice-control--warning .editable-transaction-grid__mobile-choice-option {
  border-color: #b45309;
}

.editable-transaction-grid__mobile-choice-option:disabled {
  border-color: var(--color-border-muted);
  background: var(--color-surface-subtle);
  color: var(--color-text-muted);
  cursor: default;
}

.editable-transaction-grid__textarea {
  min-height: 92px;
  resize: vertical;
}

.editable-transaction-grid__meta-row--mobile {
  margin-top: 0;
}

@media (max-width: 900px) {
  .editable-transaction-grid__header {
      gap: 8px 12px;
    }
  
  .editable-transaction-grid__summary-row {
      gap: 5px;
    }
}

@media (max-width: 640px) {
  .editable-transaction-grid__header {
      grid-template-columns: minmax(0, 1fr);
      align-items: stretch;
    }
  
  .editable-transaction-grid__title-row {
      row-gap: 4px;
    }
  
  .editable-transaction-grid__summary-row {
      gap: 4px 8px;
    }
  
  .editable-transaction-grid__view-tabs {
      width: 100%;
    }
  
  .editable-transaction-grid__summary-chip,
    .editable-transaction-grid__attention,
    .editable-transaction-grid__subtitle {
      border: 0;
      background: transparent;
      padding: 0;
    }
  
  .editable-transaction-grid__help-button {
      display: none;
    }
  
  .editable-transaction-grid__header-actions {
      position: sticky;
      top: 8px;
      z-index: 8;
      min-width: 0;
      width: 100%;
      justify-content: stretch;
      background: var(--color-surface);
    }
  
  .editable-transaction-grid__add-button {
      width: 100%;
      min-height: 42px;
      justify-content: center;
    }
  
  .editable-transaction-grid__row-actions {
      gap: 2px;
    }
  
  .editable-transaction-grid__icon-action {
      width: 36px;
      height: 36px;
    }
}

:root[data-appearance='dark'] .editable-transaction-grid__view-tabs {
  border-color: var(--color-border);
  background: var(--color-surface-subtle);
}

:root[data-appearance='dark'] .editable-transaction-grid__view-tab:hover,
:root[data-appearance='dark'] .editable-transaction-grid__view-tab:focus-visible,
:root[data-appearance='dark'] .editable-transaction-grid__view-tab--active {
  background: var(--color-surface);
  color: var(--color-primary);
}

:root[data-appearance='dark'] .editable-transaction-grid__table-wrap,
:root[data-appearance='dark'] .editable-transaction-grid__mobile-card,
:root[data-appearance='dark'] .editable-transaction-grid__mobile-editor,
:root[data-appearance='dark'] .editable-transaction-grid__mobile-editor-close,
:root[data-appearance='dark'] .editable-transaction-grid__compact-mobile-issues,
:root[data-appearance='dark'] .editable-transaction-grid__compact-mobile-list,
:root[data-appearance='dark'] .editable-transaction-grid__compact-mobile-row,
:root[data-appearance='dark'] .editable-transaction-grid__compact-mobile-expanded,
:root[data-appearance='dark'] .editable-transaction-grid__compact-mobile-actions button,
:root[data-appearance='dark'] .editable-transaction-grid__compact-mobile-selection-bar button {
  border-color: var(--color-border);
  background: var(--color-surface);
}

:root[data-appearance='dark'] .editable-transaction-grid__compact-mobile-selection-bar,
:root[data-appearance='dark'] .editable-transaction-grid__compact-mobile-progress-item {
  border-color: var(--color-border);
  background: var(--color-surface-subtle);
}

:root[data-appearance='dark'] .editable-transaction-grid__cell,
:root[data-appearance='dark'] .editable-transaction-grid__table tfoot td {
  border-color: var(--color-border);
  background: var(--color-surface-subtle);
}

:root[data-appearance='dark'] .editable-transaction-grid__cell {
  color: var(--color-text-muted);
}

:root[data-appearance='dark'] .editable-transaction-grid__body-cell,
:root[data-appearance='dark'] .editable-transaction-grid__footer-cell {
  border-color: var(--color-border);
  background: var(--color-surface);
}

:root[data-appearance='dark'] .editable-transaction-grid__summary-chip {
  border-color: var(--color-border);
  background: var(--color-surface-subtle);
  color: var(--color-text-muted);
}

:root[data-appearance='dark'] .editable-transaction-grid__attention {
  border-color: color-mix(in srgb, #fed7aa 40%, var(--color-border));
  background: color-mix(in srgb, #fff7ed 8%, var(--color-surface));
  color: #fdba74;
}

:root[data-appearance='dark'] .editable-transaction-grid__control {
  border-color: transparent;
  background: transparent;
  color: var(--color-text);
}

:root[data-appearance='dark'] .editable-transaction-grid__table tbody tr:hover .editable-transaction-grid__control:not(.editable-transaction-grid__control--readonly):not(.editable-transaction-grid__control--mobile):not(:disabled),
:root[data-appearance='dark'] .editable-transaction-grid__control:not(.editable-transaction-grid__control--readonly):not(.editable-transaction-grid__control--mobile):not(:disabled):hover {
  border-color: var(--color-border);
  background: var(--color-surface);
}

:root[data-appearance='dark'] .editable-transaction-grid__control:focus {
  border-color: var(--color-primary);
  background: var(--color-surface);
  box-shadow: none;
}

:root[data-appearance='dark'] .editable-transaction-grid__control--readonly,
:root[data-appearance='dark'] .editable-transaction-grid__control--readonly:disabled,
:root[data-appearance='dark'] .editable-transaction-grid__control:disabled {
  border-color: transparent;
  background: color-mix(in srgb, var(--color-surface-subtle) 60%, transparent);
  color: var(--color-text-muted);
  opacity: 1;
  -webkit-text-fill-color: var(--color-text-muted);
}

:root[data-appearance='dark'] .editable-transaction-grid__control--mobile {
  border-color: var(--color-border);
  background: var(--color-surface-subtle);
  color: var(--color-text);
  -webkit-text-fill-color: var(--color-text);
}

:root[data-appearance='dark'] .editable-transaction-grid__row--error td,
:root[data-appearance='dark'] .editable-transaction-grid__body-cell--error,
:root[data-appearance='dark'] .editable-transaction-grid__row--selected .editable-transaction-grid__body-cell--error,
:root[data-appearance='dark'] .editable-transaction-grid__row--selected:hover .editable-transaction-grid__body-cell--error {
  background: var(--color-surface);
}

:root[data-appearance='dark'] .editable-transaction-grid__body-cell--error .editable-transaction-grid__control,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-control--error,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-select--error,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-textarea--error {
  border-color: #f87171;
  background: var(--color-surface);
  color: var(--color-text);
  -webkit-text-fill-color: var(--color-text);
}

:root[data-appearance='dark'] .editable-transaction-grid__body-cell--error .editable-transaction-grid__control:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-control--error:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-select--error:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-textarea--error:focus {
  border-color: #f87171;
  background: var(--color-surface);
  box-shadow: none;
}

:root[data-appearance='dark'] .editable-transaction-grid__control--warning,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-control--warning,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-select--warning,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-textarea--warning {
  border-color: #f59e0b;
  background: var(--color-surface);
  color: var(--color-text);
  -webkit-text-fill-color: var(--color-text);
}

:root[data-appearance='dark'] .editable-transaction-grid__control--warning:hover,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-control--warning:hover,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-select--warning:hover,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-textarea--warning:hover,
:root[data-appearance='dark'] .editable-transaction-grid__control--warning:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-control--warning:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-select--warning:focus,
:root[data-appearance='dark'] .editable-transaction-grid__control.field-textarea--warning:focus {
  border-color: #f59e0b;
  background: var(--color-surface);
  box-shadow: none;
}

:root[data-appearance='dark'] .editable-transaction-grid__body-cell--error .editable-transaction-grid__control--readonly,
:root[data-appearance='dark'] .editable-transaction-grid__body-cell--error .editable-transaction-grid__control--readonly:disabled {
  border-color: color-mix(in srgb, #f87171 38%, var(--color-border));
  background: var(--color-surface);
  color: var(--color-text);
  -webkit-text-fill-color: var(--color-text);
}

:root[data-appearance='dark'] .editable-transaction-grid__control.field-select {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 14 14' fill='none'%3E%3Cpath d='M3.5 5.25L7 8.75L10.5 5.25' stroke='%2394a3b8' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 14px 14px;
}

:root[data-appearance='dark'] .editable-transaction-grid__validation-cell {
  border-color: var(--color-border);
}

:root[data-appearance='dark'] .editable-transaction-grid__validation-cell--error,
:root[data-appearance='dark'] .editable-transaction-grid__table tbody tr.editable-transaction-grid__validation-row:hover td.editable-transaction-grid__validation-cell--error {
  background: color-mix(in srgb, #7f1d1d 22%, var(--color-surface));
  color: #fca5a5;
}

:root[data-appearance='dark'] .editable-transaction-grid__validation-cell--warning,
:root[data-appearance='dark'] .editable-transaction-grid__mobile-card--warning,
:root[data-appearance='dark'] .editable-transaction-grid__table tbody tr.editable-transaction-grid__validation-row:hover td.editable-transaction-grid__validation-cell--warning {
  border-color: color-mix(in srgb, #f59e0b 45%, var(--color-border));
  background: color-mix(in srgb, #78350f 20%, var(--color-surface));
  color: #fbbf24;
}

.editable-transaction-grid__bulk-toolbar {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border: 1px solid #bfdbfe;
  border-radius: 8px;
  background: #eff6ff;
  padding: 8px 10px;
  color: var(--color-text);
}

.editable-transaction-grid__bulk-count {
  flex: 0 0 auto;
  color: #1d4ed8;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.editable-transaction-grid__bulk-actions {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.editable-transaction-grid__bulk-action {
  display: inline-flex;
  min-height: 30px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-text);
  padding: 0 10px;
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
  cursor: pointer;
}

.editable-transaction-grid__bulk-action:hover,
.editable-transaction-grid__bulk-action:focus-visible {
  border-color: var(--color-primary);
  color: var(--color-primary);
  outline: none;
}

.editable-transaction-grid__bulk-action--primary {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: #fff;
}

.editable-transaction-grid__bulk-action--primary:hover,
.editable-transaction-grid__bulk-action--primary:focus-visible {
  background: color-mix(in srgb, var(--color-primary) 88%, #000);
  color: #fff;
}

.editable-transaction-grid__bulk-action--danger {
  border-color: #fecaca;
  color: #b42318;
}

.editable-transaction-grid__bulk-action--danger:hover,
.editable-transaction-grid__bulk-action--danger:focus-visible {
  border-color: #ef4444;
  background: #fff1f1;
  color: #991b1b;
}

.editable-transaction-grid__bulk-action:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.editable-transaction-grid__cell--selection,
.editable-transaction-grid__body-cell--selection {
  text-align: center;
  vertical-align: middle;
}

.editable-transaction-grid__selection-checkbox {
  width: 16px;
  height: 16px;
  accent-color: var(--color-primary);
  cursor: pointer;
}

.editable-transaction-grid__selection-checkbox:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.editable-transaction-grid__row--selected td {
  background: #eff6ff;
}

.editable-transaction-grid__row--selected:hover td {
  background: #dbeafe;
}

.editable-transaction-grid__row--selected .editable-transaction-grid__body-cell--error,
.editable-transaction-grid__row--selected:hover .editable-transaction-grid__body-cell--error {
  background: var(--color-surface);
}

.editable-transaction-grid__mobile-card--selected {
  border-color: #93c5fd;
  background: #eff6ff;
}

.editable-transaction-grid__mobile-card--selection-mode .editable-transaction-grid__mobile-card-main {
  cursor: pointer;
}

.editable-transaction-grid__mobile-selection-checkbox {
  width: 18px;
  height: 18px;
}

@media (max-width: 640px) {
  .editable-transaction-grid__bulk-toolbar--mobile {
      position: sticky;
      bottom: calc(var(--editable-transaction-grid-mobile-sticky-offset, 0px) + 8px + env(safe-area-inset-bottom));
      z-index: 9;
      align-items: stretch;
      flex-direction: column;
      box-shadow: 0 12px 24px rgb(15 23 42 / 18%);
    }
  
  .editable-transaction-grid__bulk-toolbar--mobile .editable-transaction-grid__bulk-actions {
      justify-content: stretch;
    }
  
  .editable-transaction-grid__bulk-toolbar--mobile .editable-transaction-grid__bulk-action {
      flex: 1 1 auto;
      min-height: 38px;
    }
}

@media (max-width: 1024px) and (orientation: portrait) {
  .editable-transaction-grid__bulk-toolbar--mobile {
      position: sticky;
      bottom: calc(var(--editable-transaction-grid-mobile-sticky-offset, 0px) + 8px + env(safe-area-inset-bottom));
      z-index: 9;
      align-items: stretch;
      flex-direction: column;
      box-shadow: 0 12px 24px rgb(15 23 42 / 18%);
    }
  
  .editable-transaction-grid__bulk-toolbar--mobile .editable-transaction-grid__bulk-actions {
      justify-content: stretch;
    }
  
  .editable-transaction-grid__bulk-toolbar--mobile .editable-transaction-grid__bulk-action {
      flex: 1 1 auto;
      min-height: 38px;
    }
}

:root[data-appearance='dark'] .editable-transaction-grid__bulk-toolbar,
:root[data-appearance='dark'] .editable-transaction-grid__row--selected td,
:root[data-appearance='dark'] .editable-transaction-grid__mobile-card--selected,
:root[data-appearance='dark'] .editable-transaction-grid__compact-mobile-row--selected {
  border-color: color-mix(in srgb, var(--color-primary) 40%, var(--color-border));
  background: color-mix(in srgb, var(--color-primary) 12%, var(--color-surface));
}


/* ==========================================================================
   Flags column
   ========================================================================== */
/* Note the two emitted modifier classes with no rule — defect 11 in §19. */

.job-card-line-flags {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.job-card-line-flags__icon {
  flex-shrink: 0;
  color: #b42318;
}

.job-card-line-flags__icon--autofill {
  color: #6941c6;
}

@media (max-width: 1024px) {
  @media (max-width: 640px) {
    :root[data-appearance='dark'] .job-card-line-flags__icon--autofill {
      color: color-mix(in srgb, #6941c6 70%, var(--color-text));
    }
  }
}


/* ==========================================================================
   Mobile lookup sheet
   ========================================================================== */
/* Emitted indirectly by `FormControls`, so it is easy to miss. */

/* ==========================================================================
   Mobile lookup bottom sheet
   ========================================================================== */

.mobile-lookup-sheet {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  height: min(70dvh, 640px);
  max-height: 86dvh;
  background: var(--color-surface);
  color: var(--color-text);
}

.mobile-lookup-sheet__header {
  display: flex;
  min-height: 50px;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border-bottom: 1px solid var(--color-border);
  padding: 6px 14px;
}

.mobile-lookup-sheet__title {
  margin: 0;
  color: var(--color-text);
  font-size: 15px;
  font-weight: var(--font-weight-semibold);
  line-height: 20px;
}

.mobile-lookup-sheet__close {
  display: inline-flex;
  width: 44px;
  min-width: 44px;
  height: 44px;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
}

.mobile-lookup-sheet__close:hover,
.mobile-lookup-sheet__close:focus-visible {
  outline: none;
  background: var(--color-surface-subtle);
  color: var(--color-text);
}

.mobile-lookup-sheet__content {
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  -ms-overflow-style: none;
  overscroll-behavior: contain;
  scrollbar-width: none;
}

.mobile-lookup-sheet__content::-webkit-scrollbar {
  width: 0;
  height: 0;
  display: none;
}

.mobile-lookup-sheet__search-wrap {
  position: sticky;
  top: 0;
  z-index: 2;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
  padding: 10px 16px 12px;
}

.mobile-lookup-sheet__search-shell {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 10px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
  padding: 0 12px;
}

.mobile-lookup-sheet__search-shell:focus-within {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-focus-ring);
}

.mobile-lookup-sheet__search-icon {
  color: var(--color-text-muted);
}

.mobile-lookup-sheet__search-input {
  min-width: 0;
  flex: 1;
  border: 0;
  background: transparent;
  color: var(--color-text);
  font: inherit;
  font-size: 14px;
  line-height: 20px;
  outline: none;
}

.mobile-lookup-sheet__search-input::placeholder {
  color: var(--color-text-muted);
  opacity: 1;
}

.mobile-lookup-sheet__list {
  display: grid;
  padding: 6px 0 calc(12px + env(safe-area-inset-bottom));
}

.mobile-lookup-sheet__option {
  display: flex;
  min-height: 48px;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border: 0;
  border-bottom: 1px solid color-mix(in srgb, var(--color-border) 70%, transparent);
  background: transparent;
  color: var(--color-text);
  cursor: pointer;
  padding: 0 16px;
  text-align: left;
}

.mobile-lookup-sheet__option:hover,
.mobile-lookup-sheet__option:focus-visible {
  outline: none;
  background: var(--color-surface-subtle);
}

.mobile-lookup-sheet__option:disabled {
  color: var(--color-text-muted);
  cursor: not-allowed;
  opacity: 0.62;
}

.mobile-lookup-sheet__option--selected {
  background: color-mix(in srgb, var(--color-primary) 8%, var(--color-surface));
  color: var(--color-primary);
}

.mobile-lookup-sheet__option-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  font-weight: var(--font-weight-medium);
  line-height: 20px;
}

.mobile-lookup-sheet__check {
  min-width: 17px;
  color: var(--color-primary);
}

.mobile-lookup-sheet__empty {
  padding: 32px 16px;
  color: var(--color-text-muted);
  font-size: 14px;
  line-height: 20px;
  text-align: center;
}


/* ==========================================================================
   Column configurator
   ========================================================================== */

.grid-column-configurator {
  display: grid;
  gap: 8px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  padding: 8px;
}

.grid-column-configurator__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.grid-column-configurator__header h3 {
  margin: 0;
  color: var(--color-text);
  font-size: var(--font-size-16);
  line-height: var(--line-height-24);
  font-weight: var(--font-weight-semibold);
}

.grid-column-configurator__header p {
  margin: 2px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
}

.grid-column-configurator__grids {
  display: grid;
  gap: 8px;
}

.grid-column-configurator__grid {
  display: grid;
  gap: 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-surface-subtle);
  padding: 10px;
}

.grid-column-configurator__grid-title {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 6px;
}

.grid-column-configurator__grid-title strong {
  color: var(--color-text);
  font-size: var(--font-size-13);
  line-height: var(--line-height-20);
}

.grid-column-configurator__grid-title span {
  color: var(--color-text-muted);
  font-size: var(--font-size-11);
  line-height: var(--line-height-16);
}

.grid-column-configurator__columns {
  display: grid;
  gap: 6px;
}

.grid-column-configurator__column {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: stretch;
  gap: 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  padding: 7px 9px;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.grid-column-configurator__column--drop-target {
  border-color: var(--color-primary);
  background: var(--color-brand-surface);
}

.grid-column-configurator__drag {
  display: inline-flex;
  align-items: stretch;
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
  cursor: grab;
  padding: 0;
}

.grid-column-configurator__drag:active {
  cursor: grabbing;
}

.grid-column-configurator__visibility {
  display: inline-flex;
  min-width: 0;
  align-items: stretch;
  gap: 6px;
  color: var(--color-text);
  font-size: var(--font-size-13);
  line-height: var(--line-height-20);
  font-weight: var(--font-weight-medium);
}

.grid-column-configurator__visibility input {
  width: 14px;
  height: 14px;
  accent-color: var(--color-primary);
}

.grid-column-configurator__locked {
  display: inline-flex;
  align-items: stretch;
  gap: 4px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  padding: 2px 7px;
  color: var(--color-text-muted);
  font-size: var(--font-size-10);
  line-height: var(--line-height-16);
  font-weight: var(--font-weight-semibold);
}


/* ==========================================================================
   Bulk-edit modal
   ========================================================================== */
/* Opened from the bulk toolbar. */

.create-pr-bulk-edit {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  background: rgb(15 23 42 / 36%);
  padding: 16px;
}

.create-pr-bulk-edit__panel {
  display: grid;
  width: min(620px, 100%);
  max-height: min(680px, calc(100dvh - 32px));
  grid-template-rows: auto minmax(0, 1fr) auto;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
  box-shadow: 0 18px 42px rgb(15 23 42 / 18%);
}

.create-pr-bulk-edit__header,
.create-pr-bulk-edit__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--color-border);
  padding: 14px 16px;
}

.create-pr-bulk-edit__footer {
  justify-content: flex-end;
  border-top: 1px solid var(--color-border);
  border-bottom: 0;
}

.create-pr-bulk-edit__header h3 {
  margin: 0;
  color: var(--color-text);
  font-size: var(--font-size-16);
  line-height: var(--line-height-22);
  font-weight: var(--font-weight-semibold);
}

.create-pr-bulk-edit__header p {
  margin: 2px 0 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-12);
  line-height: var(--line-height-16);
}

.create-pr-bulk-edit__close {
  display: inline-flex;
  width: 34px;
  height: 34px;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-text-muted);
  cursor: pointer;
}

.create-pr-bulk-edit__body {
  display: grid;
  gap: 14px;
  overflow: auto;
  padding: 16px;
}

.create-pr-bulk-edit__field {
  display: grid;
  gap: 8px;
}

.create-pr-bulk-edit__field-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--color-text);
  font-size: var(--font-size-13);
  line-height: var(--line-height-18);
  font-weight: var(--font-weight-semibold);
}

.create-pr-bulk-edit__field-toggle input {
  width: 16px;
  height: 16px;
  accent-color: var(--color-primary);
}

@media (max-width: 640px) {
  .create-pr-bulk-edit {
      align-items: end;
      padding: 0;
    }
  
  .create-pr-bulk-edit__panel {
      width: 100%;
      max-height: 88dvh;
      border-radius: 12px 12px 0 0;
    }
}

:root[data-appearance='dark'] .create-pr-bulk-edit__panel,
:root[data-appearance='dark'] .create-pr-bulk-edit__close {
  border-color: var(--color-border);
  background: var(--color-surface);
}
```
