# Part Purchase Requisition - 1: local implementation and activation gates

This is a development-only, explicitly labelled local demo of the approved Parts PR FPD. It is separate from the existing Purchase Requisition and Purchase Order modules. Its routes are `#/part-purchase-requisition-1` and `#/part-purchase-requisition-1/new` with `id` and `mode=view|edit` for saved records. The menu entry appears under Procurement in development. The repository refuses to open outside development, and saved menu arrangements are filtered in production.

## Current local contract

- `partsDomain.ts` owns editable input, derived quantities, lifecycle rules, validation, and a pure committed-PO-impact fixture. Requested, ordered and cancelled values are scaled integers at six decimal places and validated against mapped UOM precision. User input cannot set system-owned balances or status.
- `partsRepository.ts` stores documents, audit snapshots, attachments, command receipts, and local numbering in one IndexedDB database. First Save writes its number, document, initial attachments, audit and receipt in one transaction. On failure the transaction is aborted. Saved changes require expected document version; line actions additionally require expected line version. Retried command IDs return the existing result.
- Product and UOM options come only from the active, purchasable, scoped Spare Part seed and active mapped UOMs. Priority is an explicit demo picklist. Other master-backed selections are unavailable and disabled. The demo identity and open month are fixtures, not production authority.
- The catalogue reads only in-scope committed records before searching, counting, previewing and exporting. CSV is a fixed permission-checked field set. The print-only view is a separate Parts identity generated from the committed document. Attachments are Parts-specific, stored as blobs, and maintained only before ordering.
- The `po-impact` command is restricted to an isolated fixture actor. The live Purchase Order Save path and “Create Purchase Order” action are not connected. Notifications are disabled. Budget checks are not simulated as a passed outcome.

## Required production adapters

Implement server-enforced contracts for authenticated actor and field/record scope; financial year and period; configured document numbering; Branch/Employee/Department/Cost Center/Project/Supplier/Product/UOM/Priority lookups and eligibility; budget validation; durable attachment access and malware/file policy; append-only audit; committed PO impact and safe reversal; notification event/recipient/channel/content authorization; API/import parity; and approved configuration inheritance. The PO impact contract must atomically commit the child PO and parent PR update or use a proven event/outbox protocol with idempotent recovery. Browser-side grants, command IDs, local numbering and IndexedDB audit do not satisfy those production guarantees.

## Review gates

The attached FPD is indexed item by item in `parts-pr-1-traceability.md`. Production-dependent rows remain gated, not passed. Targeted domain tests cover precision, Save validation order, eligibility, cancellation edit locks, mixed zero-pending demand, stale/duplicate PO revision, overconsumption, full ordering and safe reversal. IndexedDB failure recovery, HashRouter navigation and print layout require a browser review before release. The repository's `AGENTS.md` forbids running the app, browser automation, full builds and full suites without explicit permission, so this implementation does not claim those checks passed.

Manual review in VS Code: inspect the new Procurement route and menu mapping; compare existing requisition and PO Save handlers for absence of coupling; inspect `partsRepository.ts` transaction stores and the production gate; review `partsDomain.ts` status/quantity derivation; inspect form error and action states; check the matrix for every `AC-001` through `AC-093` disposition.
