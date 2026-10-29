# AiDMS — Parts Purchase Order
**Standard Product Transaction Functional Process Document (FPD)**
**Version 1.0 | 26 October 2026 | Approved — Controlled Functional Baseline (Implementation Holds Apply)**
**Prepared By: Ankit Gupta**

> **Approval boundary:** This document is the Parts Purchase Order functional baseline approved by the sole accountable business owner on 26 October 2026. The approval is limited to the stated business requirements, permitted configuration choices, and explicitly blocked/conditional behaviors. It does **not** approve or activate unresolved cancellation/PR-release equations, Receipt/Invoice event partitions, automatic closure or reopening predicates, unverified tax/charge calculations, technical integrations, permission provisioning, or unexecuted acceptance tests. Those implementation holds require separate controlled approval and verification. The individually approved Parts Purchase Requisition remains unchanged.

## 1. Document Control

| Attribute | Value |
| --- | --- |
| Product | AiDMS — Standard Automotive Dealer / Distributor Management System |
| Document type | Functional Process Document (FPD) |
| Document ID | AIDMS-FPD-PARTS-PO |
| Process / transaction name | Parts Purchase Order |
| Module / functional area | Procurement / Spare Parts |
| Parent journey | Parts Procurement: requisition → purchase order → receipt / inspection → invoice → return |
| Primary transaction / business record | Parts Purchase Order |
| Document version | 1.0 |
| Document status | Approved — Controlled Functional Baseline; implementation holds apply |
| Accountable document owner | Sole accountable business owner (user-designated) |
| Prepared By | Ankit Gupta |
| Approved by and date | Sole accountable business owner — 26 October 2026; functional-baseline approval only |
| Applicable product release | Not assigned |
| Related specifications | AIDMS-FPD-PARTS-PR v1.1 (approved); Product/UOM, Supplier, Tax and Finance calendar shared specifications; downstream procurement FPDs (separate gates) |

**Governance note:** Document approval is not a PO runtime status, a configuration-publication decision, a permission grant, a downstream FPD approval, or evidence of implementation/testing. Staged operations must continue to fail closed until their exact rules and interface contracts are approved and verified.

## 2. Business Purpose, Scope and Applicability

**Business need:** Convert valid parts purchasing demand into a supplier-facing commitment, either directly or from one or several eligible Purchase Requisitions when the published PO configuration permits.
**Objective:** Capture the final Supplier, source-line provenance, products/UOM, ordered quantities, commercial and delivery terms; preserve independent Receipt/Invoice progress; prevent quantity, scope and financial-calendar violations.
**Successful business outcome:** A numbered, committed and auditable Parts PO in Open status; each sourced line consumes eligible PR pending demand exactly once. No stock, payable, payment, or accounting journal is created by the PO.
**Process boundary:** Authorized PO initiation → direct/PR source selection → Supplier and line composition → validated committed Save → permitted maintenance / downstream handoff / cancellation / closure / expiry.
**Accountable business owner:** Sole designated business owner.
**In scope:** Parts PO direct/PR-based and mixed-origin creation, multi-PR, supplier master and mapping, source compatibility, full line/commercial/delivery controls, inventory-neutral commitment, financial year/period guard, status/progress, scoped cancellation/close, edit protection, output/attachment restrictions, audit, API parity and error recovery.
**Out of scope:** Vehicle VIN/PO behavior, mandatory serial/batch allocation at PO, Purchase Receipt and Inspection execution, invoice/payable/payment/GL posting, actual inventory movement, outbound PO notifications, unapproved cross-branch consolidation, and unverified technical payload/interface schema.

### 2.1 Applicability

| Dimension | Applicability | Material restriction |
| --- | --- | --- |
| Business network level | Dealership / distributor organization and branch | Only authorized organization and branch. Source PR same branch by default; a different branch requires a separately authorized exception. |
| Automotive segment | Spare parts across supported vehicle segments | No VIN-specific purchase identity introduced in this PO. |
| Powertrain | ICE / EV / hybrid where item classification supports it | Not an independent PO workflow variation. |
| Item / asset category | Spare Parts; product/UOM-controlled lines | Services/expense products only where Parts PO product policy explicitly permits; no invented master setup. |
| Business channel | Internal procurement / replenishment | Direct or source-linked according to published controls. |
| Geography / localization | India/localization where deployed | Financial-period and tax determination are governed by configured source systems; no hardcoded rate or currency. |

## 3. Actors, Responsibilities and Authorization

**Access principle:** Deny by default; the reviewed persona and activity mapping does not by itself provision a right. Evaluate operation, role, Parts domain, organization, branch, record, line, lifecycle, field and downstream restrictions at UI and API levels. A person may hold more than one role only if approved access and separation-of-duty policy permit.

| Activity / permission | Parts PO persona / owner-approved boundary | Action, branch, lifecycle and field scope | Separation / condition | Related functional requirement |
| --- | --- | --- | --- | --- |
| Document type configuration | DMS Configuration Administrator | Configuration only; cannot self-publish; approved published document configuration is enforced | No implicit grants; re-evaluate at action and Save | FR-02 |
| Publish / unpublish | Document Product Owner / Publisher | Separate publish/unpublish privilege; impact review; no unapproved role crossover | No implicit grants; re-evaluate at action and Save | FR-02 |
| Runtime create | Procurement Buyer; Procurement Manager | Create only in authorized branch/org and enabled PR/direct paths; validate source and supplier | No implicit grants; re-evaluate at action and Save | FR-02 |
| Runtime edit | Procurement Buyer; Procurement Manager | Edit only eligible fields/states with stale checks and protected downstream data | No implicit grants; re-evaluate at action and Save | FR-02 |
| Runtime view | Business View-only Stakeholder | Masked scoped read-only; other personas require separately entitled View | No implicit grants; re-evaluate at action and Save | FR-02 |
| Purchase Requisition source access | Procurement Buyer; Procurement Manager | Choose only eligible accessible PRs/lines; same-branch default; multi-PR flag | No implicit grants; re-evaluate at action and Save | FR-02 |
| Direct Purchase Order access | Procurement Buyer; Procurement Manager | Direct PO only when PR Policy Optional/Not Allowed and direct permission exists | No implicit grants; re-evaluate at action and Save | FR-02 |
| Supplier control | Procurement Buyer; Procurement Manager | Final PO Supplier; source supplier reference not binding by default; downstream lock | No implicit grants; re-evaluate at action and Save | FR-02 |
| Commercial control | Procurement Buyer; Procurement Manager | Enter or edit only where authorized and safe; Accounts Payable / Invoice Officer read-only review only unless separately approved | No implicit grants; re-evaluate at action and Save | FR-02 |
| Receipt-facing access | Receiving / Store Operator; Procurement Buyer | Source/reference for Receipt only, no direct PO receipt-quantity updates | No implicit grants; re-evaluate at action and Save | FR-02 |
| Invoice-facing access | Accounts Payable / Invoice Officer; Procurement Buyer | PO invoice reference only subject to invoice-source precedence; no direct PO invoice-quantity updates | No implicit grants; re-evaluate at action and Save | FR-02 |
| Cancellation access | Procurement Manager only, when the specific action permission is separately assigned | Cancel only eligible document/line/remaining commitment, with separate action permission, branch, status, reason and audit | No implicit grants; re-evaluate at action and Save | FR-02 |
| Manual close access | Procurement Manager only, when the specific action permission is separately assigned | Manual Close only eligible remainder with independent action permission, branch, status, reason and audit | No implicit grants; re-evaluate at action and Save | FR-02 |
| Attachment access | None by default; separately approved permission required | Attachment add/remove/view/download separately authorized by action, field, status and classification | No implicit grants; re-evaluate at action and Save | FR-02 |
| Output / export access | None by default; separately approved permission required | Output/print/download/export separately authorized by output type, masked data, organization/branch and status | No implicit grants; re-evaluate at action and Save | FR-02 |
| Audit / history access | Auditor; Procurement Manager | Read-only audit/history within scoped roles; DMS Configuration Administrator only for system/config audit if separately entitled | No implicit grants; re-evaluate at action and Save | FR-02 |
| API / import usage | Integration Service Identity | Only explicit enabled service/API action; never bypass UI-equivalent supplier/quantity/RBAC/status validators | No implicit grants; re-evaluate at action and Save | FR-02 |
| Derived / clone access control | DMS Configuration Administrator; Document Product Owner / Publisher | Configuration vs publication separated; derived rules may tighten but not weaken controls | No implicit grants; re-evaluate at action and Save | FR-02 |

**Actor handoffs:** Procurement Buyer or Procurement Manager creates/maintains eligible PO commitment; Receiving / Store Operator consumes eligible PO for downstream Receipt; Accounts Payable / Invoice Officer accesses eligible invoice sources only via the Invoice policy; Document Product Owner / Publisher publishes tested configuration; DMS Configuration Administrator configures but cannot self-publish through that role alone.
**Overrides:** Cross-branch exceptions require distinct publication and entitlement approval. Cancel and Manual Close are Procurement Manager-only scoped actions. Attachment and output/export capabilities have **no default runtime grants**.

## 4. Triggers, Preconditions and Input Records

**Initiation trigger:** An authorized Procurement Buyer/Procurement Manager chooses Create Purchase Order, or launches a permitted PO creation action from an eligible Parts Purchase Requisition.
**Starting context:** Logged-in organization, branch, authorized actor, system business date and published Parts PO document-type policies.

| Precondition | Condition | Rule / owning capability | Failure response |
| --- | --- | --- | --- |
| PRE-01 | Published Parts PO configuration exists, including all three PR-source settings | BR-234 to BR-236 | Block Create/Save if configuration is absent, unpublished or contradictory |
| PRE-02 | Actor is permitted for the intended action, organization and branch | Section 3; FR-02 | Hide/deny the action; no record creation |
| PRE-03 | Supplier and supplier-product mapping (where enabled) are active and compatible | BR-238 | Exclude/deny ineligible source; block Save |
| PRE-04 | PR-based lines belong to eligible saved PR/lines with sufficient current uncommitted pending quantity | AIDMS-FPD-PARTS-PR v1.1; BR-242 | Reject source, request refresh; no source impact |
| PRE-05 | All selected PRs are same-branch by default and from permissible organization scope | BR-237 | Block cross-branch / cross-organization without separately authorized exception |
| PRE-06 | At least one active valid line, Product/UOM/quantity, conditional commercial, delivery and tax values | Section 8; FR-06 | Show validation errors; no PO or PR impact |
| PRE-07 | Applicable PO date and linked source financial year/period are open | BR-240 | Block Save and leave source unchanged |
| PRE-08 | Quantity, source and PO versions are fresh; duplicate request not already committed | BR-242; Section 15 | Reject stale/duplicate creation or reuse original commit outcome safely |

| Input source / record | Requiredness | Consumed information | Eligibility / authority |
| --- | --- | --- | --- |
| Published Parts PO document type | Mandatory | PR Selection Policy; multi-PR switch; manual-with-PR switch, numbering, actions, pricing and validation configuration | Published/effective, complete and Parts-specific |
| Parts Purchase Requisition | Conditional on PR policy / sourced lines | PR identifier, line, product/UOM, eligible pending qty, branch, source classification and optional Supplier reference | Saved, eligible, accessible and unchanged at committed Save |
| Supplier Master | Mandatory | Final Supplier identity and stored contact/tax/address snapshot | Active, permitted; supplier-item restrictions where configured |
| Product Master / Product-UOM Mapping | Mandatory for active lines | Product identity, name, description, HSN/SAC, UOM and precision | Active eligible purchase product and valid UOM mapping |
| Tax, pricing, charges, currency configuration | Conditional according to enabled commercial controls | Tax applicability, charge rules, rate/discount, rounding and currency compatibility | Published and valid for the PO and all selected source contexts |
| Financial Calendar | Mandatory Save guard | Open financial year and period for PO Document Date and applicable source | Open and eligible; this does not post journal entries |
| Warehouse / Branch / delivery and other picklists | Conditional | Delivery Location, Ship-to, payment and shipping terms, transporter, insurance | Values active, within organization/branch and source-specific constraints |
| Purchase Receipt / Purchase Invoice | Downstream only | Committed received/invoiced quantities and references | Read-only PO display; distinct child transactions own changes |

## 5. End-to-End Process Flow Diagram

```mermaid
flowchart TD
  A([Authorized Parts procurement need]) --> B["ST-01: Open Parts Purchase Order"]
  B --> C{"Published settings and action access valid?"}
  C -- No --> X["Explain configuration or access denial; no PO"]
  C -- Yes --> D["ST-02: Select Direct or eligible PR creation path"]
  D --> E{"PR Selection Policy?"}
  E -- Required --> F["ST-03: Select at least one eligible PR line"]
  E -- Optional --> G{"Use PR source?"}
  E -- Not Allowed --> H["ST-04: Enter Direct PO lines"]
  G -- Yes --> F
  G -- No --> H
  F --> I{"Multi-PR and branch / supplier / source checks pass?"}
  I -- No --> J["Explain ineligible/unauthorized source; correct selection"]
  J --> F
  I -- Yes --> K["ST-05: Final Supplier and sourced lines; optionally manual lines if enabled"]
  H --> L["ST-05: Final Supplier and valid manual lines"]
  K --> M["ST-06: Set quantities, commercial and delivery details"]
  L --> M
  M --> N["ST-07: Validate permission, fiscal period, source versions, totals and lifecycle"]
  N --> O{"All blocking validations passed?"}
  O -- No --> P["Show precise issues; retain editable inputs; no PR impact"]
  P --> M
  O -- Yes --> Q["ST-08: Commit PO and eligible PR source deltas atomically"]
  Q --> R{"Committed successfully?"}
  R -- No --> S["Rollback persisted PO and PR impact; number-series gap behavior needs numbering contract"]
  S --> N
  R -- Yes --> T["PO Open; audit and supplier snapshot retained"]
  T --> U{"Subsequent authorized action?"}
  U -- Edit --> V["ST-09: Validate protected fields and save allowed changes"]
  V --> T
  U -- Receipt/Invoice --> W["ST-10: Handoff to separate downstream documents"]
  W --> Y{"Child record committed?"}
  Y -- No --> T
  Y -- Yes --> Z["Refresh separate Receipt / Invoice progress; audit"]
  Z --> T
  U -- Cancel --> CA["ST-11: Manager validates safe unprocessed cancellation"]
  CA --> CB{"Eligible and fully committed?"}
  CB -- No --> T
  CB -- Yes --> CC["Cancel eligible amount; PR release only where authorized; audit"]
  U -- Close --> CL["ST-12: Manager validates Manual Close"]
  CL --> CM{"Eligible and committed?"}
  CM -- No --> T
  CM -- Yes --> CN["Close eligible remainder; NO automatic PR release"]
  U -- Expiry --> EX["ST-13: Evaluate effective validity date"]
  EX --> EY{"Expiry condition met?"}
  EY -- No --> T
  EY -- Yes --> EZ["Expired; block normal downstream selection"]
  CC --> END([Committed terminal/controlled outcome])
  CN --> END
  EZ --> END
  X --> ENO([End: no business commitment])
```

**Interpretation:** Opening a Purchase Receipt / Purchase Invoice Add form does not update the PO or close it. Only completed, committed downstream child impact updates the relevant progress. No PO flow node sends outbound notifications, posts inventory, or creates accounting. Exact mixed-status precedence and cancellation formulas remain restricted contracts in Sections 11–12; the diagram does not assert those missing technical decisions.

## 6. Process Steps and Detailed Functional Behavior

| Step ID / name | Actor and entry | Action | Required system behavior | Resulting state | Exception / next step | References |
| --- | --- | --- | --- | --- | --- | --- |
| ST-01 — Open PO | Procurement Buyer / Procurement Manager with Create | Open Parts PO catalogue or authorized PR source action | Check published policies, scope and Create right | Eligible unsaved entry form | Deny if not published/scoped | PRE-01, PRE-02, FR-01 |
| ST-02 — Choose source path | Actor with Create; published creation policy | Choose PR-sourced or Direct according to policy | Enforce Required/Optional/Not Allowed; protect API parity | Creation context established | Required cannot proceed without sourced line | BR-234, FR-01 |
| ST-03 — Select eligible PR lines | Actor permitted to source PR; PR path allowed | Choose one or more PRs and lines; set sourced quantities | Filter current accessible source; enforce multiple switch, same-branch default, eligibility and latest pending | Mapped PR document/line links; no source consumption yet | Reject stale, ineligible, cross-branch or excessive source | BR-235, BR-237, FR-03 |
| ST-04 — Add direct lines | Direct creation or PR-mixed config permits | Select parts and UOM, add manual lines | Check manual-line switch, mapping, quantity, source origin | Manual lines with no PR source effect | Reject manual-only when PR Required | BR-236, FR-04 |
| ST-05 — Choose final Supplier | Actor with supplier control | Select one final Supplier; review snapshot and item mapping | Validate active Supplier, mapped eligible Products, currency and source compatibility; change rechecks all lines | Supplier identity and snapshot prepared | Invalid lines corrected/removed before Save | BR-238, FR-05 |
| ST-06 — Complete details | Actor with edit permissions | Enter quantities, rates, discounts, charges and delivery fields where allowed | Validate derived/read-only fields, UOM precision, pricing, tax, charge and defaults | PO amount and delivery detail ready | Return to editable fields with specific errors | FR-06, Section 8 |
| ST-07 — Validate Save | User initiates Save | Submit current PO | Recheck published policies, financial year/period, source versions, permissions, totals, unique request and eligibility | Save permitted or rejected with no effect | Return to ST-03/ST-05/ST-06 for correction | BR-240, BR-242, VAL-01 |
| ST-08 — First committed Save | System after all guards pass | No further user action | Persist number/PO lines, supplier snapshot, PR consumption for linked quantities and audit as one business commit | Numbered PO; Open; source pending adjusted only for sourced lines | Rollback all effects on failure | BR-242, FR-08 |
| ST-09 — Edit governed PO | Buyer / Manager; PO and lines eligible | Change allowed inputs or soft-remove eligible lines | Protect source, system and downstream fields; revalidate affected quantities/values and source deltas | Saved permitted update / clear conflict | Deny after Receipt/Invoice or lifecycle lock | FR-09 |
| ST-10 — Downstream handoff | Receiving / Store Operator or Invoice Officer in separate FPD | Use eligible PO line as source for Receipt or Invoice | Expose only pending source lines; enforce invoice source precedence and child Save rules | Receipt/Invoice progress changes only on committed child result | Opening/abandoning child form causes no PO change | FR-11 |
| ST-11 — Cancel | Procurement Manager with distinct Cancel right | Enter eligible unprocessed cancel quantity and required reason/remark where applicable | Partition already processed obligations, authorize exact safe cancel, source release only when eligible | Cancelled status/line or partial cancellation with audit | Block conflicting, stale or closed-PR release | BR-239, BR-243, FR-10 |
| ST-12 — Manual Close | Procurement Manager with distinct Manual Close right | Close eligible remaining commitment with governed reason | Close only permitted residual scope; preserve history, do not auto-release PR | Closed / controlled outcome with audit | Reject blocked/processed scope, duplicate attempt | BR-244, FR-10 |
| ST-13 — Expiry / completion | System evaluation after date or child commit | No manual status editing | Evaluate validity, Receipt/Invoice completion and supported safe reopen path; leave mixed-state precedence staged | Open / Expired / Closed as validated; progress distinct | Block downstream source on expired without approved exception | FR-12, Section 12 |

### 6.1 Critical conditional sequence

**PR Required with manual lines enabled:** Source-line eligibility is checked at final Save, not only at first PR selection. Removing the last active sourced line blocks Save; manual-only lines cannot satisfy the Required policy.
**Multiple PR and supplier changes:** Each PR source must pass identity, branch, stale-version and pending checks; a new final PO Supplier forces mapping and currency/tax revalidation of all selected lines. Source PR Supplier remains informational unless the approved strict mode is configured.
**Atomic source quantities:** Merely selecting or loading a PR does not alter its quantities. PR consumption occurs only after committed PO Save. Manual lines never consume PR.
**Cancellation and closure:** Closed PR, already Received/Invoiced quantity, earlier cancelled amount and concurrent source changes can block cancellation/source release. Do not infer a numeric source release when the downstream event contract cannot distinguish obligations. Manual Close has no automatic PR release.

## 7. Real-Life Business Use Cases

### UC-01 — Multiple PRs with one supplier

| Element | Description |
| --- | --- |
| Business situation | Illustrative fictional dealership needs brake pads and oil filters for Parts replenishment. |
| People and setting | Procurement Buyer at a single authorized dealership branch; final Supplier is one active mapped supplier. |
| Starting records / values | PR-A: 10 brake-pad sets pending; PR-B: 20 oil filters pending. PR Selection Optional or Required, Multiple PR enabled; same branch. |
| What happens | ST-01 to ST-08: Buyer selects both PRs; validates source lines, supplier mapping and quantities; saves PO for 10 sets and 20 filters. |
| Expected business result | One PO with two sourced lines, each retaining its own PR/line. Each PR consumes only its own committed quantity. No receipt, invoice, stock or accounting posting. |
| References | ST-03, ST-08, BR-235, BR-242, AC-016, AC-118 |

### UC-02 — Mixed sourced and direct lines

| Element | Description |
| --- | --- |
| Business situation | Buyer needs five additional cleaning consumables in the same supplier order. |
| People and starting facts | One valid PR-derived line; Manual Lines with Selected PRs enabled; Product/UOM mapping valid. |
| Decision or failure | Buyer adds a manual line for five units; it has no originating PR. |
| System response | ST-04 keeps Line Origin = Manual and no PR line reference; supplier and price validations apply as normal. |
| Business outcome and recovery | PO contains sourced and manual lines, but PR ordered/pending updates cover only the sourced line. |
| References | BR-236, BR-242, AC-122 |

### UC-03 — PR required, attempted bypass

| Element | Description |
| --- | --- |
| Business situation | A branch publishes PR Selection Required while permitting manual mixed lines. |
| People and starting facts | Buyer selects a PR and then removes its only active sourced line, leaving manual lines. |
| Decision or failure | Buyer attempts Save. |
| System response | Block Save: at least one eligible PR-derived line required. No committed PO or PR source delta (technical number-series allocation remains a separate contract). |
| Business outcome and recovery | Buyer must add an eligible sourced line, or an authorized publisher must separately change the published policy. |
| References | BR-234, BR-236, AC-114, AC-123 |

### UC-04 — Concurrent source demand and rollback

| Element | Description |
| --- | --- |
| Business situation | Two buyers open the same PR line with pending quantity 10. |
| People and starting facts | Each attempts a PO for eight units before one sees the other’s update. |
| Decision or failure | The first committed PO consumes eight; second Save sees only two pending. |
| System response | Reject the second eight-unit attempt and request refresh; commit no second source effect. |
| Business outcome and recovery | Remaining source demand stays two; buyer may enter a valid amount after refresh. |
| References | BR-242, AC-130 |

### UC-05 — Supplier change with mixed PR references

| Element | Description |
| --- | --- |
| Business situation | Two source PRs display different preferred Supplier references. |
| People and starting facts | Buyer chooses one final Supplier and subsequently changes it. |
| Decision or failure | One affected Product is not mapped to the new Supplier. |
| System response | Retain final Supplier responsibility and revalidate all lines; block Save until invalid mapping is corrected/removed. No source impact before commit. |
| Business outcome and recovery | No false one-Supplier-per-PR restriction is imposed; invalid supplier-product combinations cannot be committed. |
| References | BR-238, AC-021, AC-129 |

### UC-06 — Cancellation versus Manual Close

| Element | Description |
| --- | --- |
| Business situation | A PO sourced from a PR is partially processed downstream; a Manager needs to stop remaining supplier commitment. |
| People and starting facts | Received/Invoiced progress exists and independent unprocessed amounts must be resolved. |
| Decision or failure | Manager chooses Cancel or Manual Close. |
| System response | Authorize only the safe eligible portion and apply action-specific guards. Cancel releases valid PR claim only if permitted; Manual Close does not automatically release PR demand. |
| Business outcome and recovery | Historic completed child effects remain protected; unresolved partition must be reconciled before action. |
| References | BR-239, BR-243, BR-244, AC-126, AC-127 |

## 8. Screen Interactions, Fields, Lookups and Dependencies

### 8.1 Interaction sections

| Screen / area | Business content and controls | Context / restriction |
| --- | --- | --- |
| Catalogue | Saved PO numbers, Supplier, source, status, commercial and separate downstream progress; search/filter/row actions | Only committed accessible records; Section 9 |
| Add — control header | Document Date, Organization, Branch, Buyer, creation policy, Supplier, PR selection and lineage | System fields protected; published config governs path |
| Add — lines | PR-derived source lines, manual lines where enabled, quantities, Product/UOM, commercial and delivery | Origin/PR references immutable after provenance set; required PR-line condition at Save |
| Commercial and delivery | Rate/discount/tax/charges/currency, payment and ship-to reference | Controlled by configuration, supplier and invoice/receipt locks |
| Edit — saved PO | Allowed header/line changes before or around downstream activity | Field-level and line-level editability; no general mutable status |
| Read-only view | Supplier snapshot, source provenance, receipt/invoice progress, audit and permitted output | No manual changes to derived quantities |
| Cancel / Manual Close action | Separate controlled dialogs for Manager, eligible quantity, reason/remarks and impact preview | Permissions independently assigned; fail safely on unresolved event state |
| Attachment / Output | Controls may be visible only to separately authorized actors | No default attachment or output/export grant |

### 8.2 Business field specification

Field names in this catalogue are business-facing. A field can appear in more than one context without being duplicated in the underlying business model. **Conditional** means required only under a stated configuration/action. Read-only downstream reference fields never authorize editing Receipt, Inspection, Invoice or Return from PO.

| Business field | Context | Data type / control | Required | Default / source | Editable when | Validation / dependency and business meaning |
| --- | --- | --- | --- | --- | --- | --- |
| Document Number | Header | Alphanumeric | Yes | System-generated on first successful save through Document Code Generation | System / linked controlled — no direct user edit | Unique PO number. System-controlled, read-only at runtime, and generated only after first successful save. Prefix must come from configured Prefix Template / document code setup. |
| Document Date | Header | Date | Yes | System date on creation | System / linked controlled — no direct user edit | System-generated PO date. Read-only at runtime and used as the base date for document and downstream reference validations. Save requires valid open financial year and period. |
| Status | Header | Read-only | Yes | Open on first successful save | System / linked controlled — no direct user edit | System-controlled PO lifecycle field. Users cannot edit it directly. |
| Created By | Header | Read-only | Yes | Logged-in user | System / linked controlled — no direct user edit | Auto-filled from the creation actor. Read-only at runtime for audit traceability. |
| Created On | Header | Read-only | Yes | System date-time on creation | System / linked controlled — no direct user edit | Auto-filled on first successful save. Read-only at runtime. |
| Organisation | Header | Read-only | Yes | Logged-in Organisation | System / linked controlled — no direct user edit | Auto-derived from logged-in organisation context. Read-only at runtime. |
| Branch | Header | Read-only | Yes | Logged-in branch | System / linked controlled — no direct user edit | Auto-derived from logged-in branch context. Read-only at runtime. Hidden or display-only based on view design, but not user-editable. |
| Buyer | Header | Read-only | Yes | Logged-in user | System / linked controlled — no direct user edit | Represents the buyer / procurement owner of the PO. Auto-derived from logged-in user at creation and remains traceable. |
| Creation Mode | Header | Read-only | Yes | Direct, unless created from PR selection | System / linked controlled — no direct user edit | Indicates the original creation path of the PO. It remains read-only and must not change later even if PR-derived lines are removed. |
| Source Purchase Requisition Reference | Header | Read-only | Conditional | System-derived from selected PR(s) | System / linked controlled — no direct user edit | Displays the currently active linked source PR reference set when the PO has active PR-derived lines. If no active PR-derived lines remain, the active field may clear, but historical PR linkage must remain available in audit / traceability history. Use only eligible selected PR sources under published policy; PR-linked line retains original document/line provenance. |
| Supplier | Header | Lookup | Yes | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from Supplier Master. Mandatory in PO. Supplier selection should drive product eligibility where supplier-product mapping is configured. One final supplier is mandatory even when source PR supplier references differ. Selection: Lookup from Supplier Master. |
| Supplier Contact Name | Header | Read-only | No | Auto-populated from selected Supplier Master when available | System / linked controlled — no direct user edit | Transaction snapshot field. Auto-populated based on available supplier data and remains read-only at runtime. |
| Supplier Contact Number | Header | Read-only | No | Auto-populated from selected Supplier Master when available | System / linked controlled — no direct user edit | Transaction snapshot field for supplier contact number. Auto-populated and read-only. |
| Supplier Email | Header | Read-only | No | Auto-populated from selected Supplier Master when available | System / linked controlled — no direct user edit | Transaction snapshot email field. Auto-populated and read-only. |
| Supplier GSTIN | Header | Read-only | No | Auto-populated from selected Supplier Master when available | System / linked controlled — no direct user edit | Transaction snapshot tax identity field. Auto-populated and read-only. |
| Supplier Address | Header | Read-only | No | Auto-populated from selected Supplier Master when available | System / linked controlled — no direct user edit | Transaction snapshot supplier address. Auto-populated and read-only so later master changes do not silently alter historical PO data. |
| Department | Header | Lookup | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from Department Master. Optional header-level classification field. Selection: Lookup from Department Master. |
| Priority | Header | Lookup / Picklist | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Selected from configured Priority picklist values. Optional business priority field. Selection: Lookup from configured Picklist values. |
| Place of Supply | Header | Read-only | Yes | System-derived | System / linked controlled — no direct user edit | Derived from applicable tax determination context and stored as read-only transaction output at PO level. |
| Payment Mode | Header | Lookup | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from configured Picklist values. Optional payment categorization field. Selection: Lookup from configured Picklist values. |
| Payment Method | Header | Lookup | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from configured Picklist values. Optional payment method field. Selection: Lookup from configured Picklist values. |
| Payment Term | Header | Lookup | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from configured Picklist values. Optional commercial term field. Selection: Lookup from configured Picklist values. |
| Valid Till Date | Header | Date | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional document validity date. If entered, it must not be earlier than Document Date. Any expiry behavior must follow lifecycle rules, not field entry alone. |
| Requirement Date | Header | Date | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional overall requirement date for the PO. |
| Delivery Location | Header | Lookup | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from Warehouse / Branch / Organisation Master as configured. Optional destination field for delivery fulfillment. Selection: Lookup from Warehouse / Branch / Organisation Master as configured. |
| Ship-to Location | Header | Lookup | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional header-level ship-to branch/location selected from Branch Master. If line-level Ship-to behavior is enabled, it acts as the default source for line Ship-to values. Selection: Lookup from Branch Master. |
| Delivery / Promise Date | Header | Date | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional promised / expected delivery date. |
| Shipping Terms | Header | Lookup | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from configured Picklist values. Optional logistics term field. Selection: Lookup from configured Picklist values. |
| Shipping Method | Header | Lookup | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from configured Picklist values. Optional shipping method field. Selection: Lookup from configured Picklist values. |
| Shipping Instruction | Header | Text | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional free-text instruction field. Maximum 500 characters. |
| Transporter | Header | Lookup | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from Transporter Master. Optional transporter selection for logistics reference. Selection: Lookup from Transporter Master. |
| Insurance Provider | Header | Lookup | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from Insurance Provider Master. Optional insurance reference field. Selection: Lookup from Insurance Provider Master. |
| Insurance Contact Name | Header | Text | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional insurance contact person name. Maximum 100 characters. |
| Insurance Contact Number | Header | Numeric / Text | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional insurance contact number. Maximum 20 characters/digits. |
| Insurance / Policy Number | Header | Alphanumeric | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional insurance policy or reference number. Maximum 50 characters. |
| Insurance Address | Header | Lookup / Derived | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Insurance Address is selected from addresses available in the selected Insurance Provider Master context, stored on the PO, and not editable as free text in the transaction. Selection: Lookup from Insurance Provider Master or derived from selected provider. |
| Quotation / Reference Number | Header | Alphanumeric | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional external quotation / reference field. Maximum 50 characters. |
| Remarks | Header | Text | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional free-text remarks for additional PO context. Maximum 2000 characters. |
| Attachment | Header | File | No | No default | Only after separate attachment permission; none granted by default | Controlled document attachment area, not a normal business field. Supports file upload subject to configured attachment rules, allowed file types, and file-count limits. No default user has attachment privileges; configuration and explicit action permission both required. |
| Product Code | Line | Lookup | Yes | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Single-select lookup from Product Master. Mandatory for line creation. In direct PO, product lookup should be restricted by selected supplier-product mapping where configured. In PR-based PO, only eligible source products should be allowed as per supplier resolution and conversion rules. Selection: Lookup from Product Master, filtered by supplier-product mapping where applicable. |
| Product Name | Line | Read-only | Yes | Auto-derived from Product Code | System / linked controlled — no direct user edit | Auto-derived from selected Product Code. Display-only field and not directly editable by user. |
| HSN / SAC | Line | Read-only | No | Auto-derived where available | System / linked controlled — no direct user edit | Auto-derived from product / tax classification setup where available. Display-only field for tax and statutory reference. |
| Description | Line | Read-only | No | Auto-derived where available | System / linked controlled — no direct user edit | Auto-populated from the selected product where description data is available in Product Master. Display-only and not directly editable by user. |
| UOM | Line | Lookup | Yes | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Must be selected only from valid Product-UOM mapping for the chosen product. Editable only within allowed line-state and rule boundaries. Selection: Lookup from Product-UOM Mapping. |
| Line Priority | Line | Picklist | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional line-level priority selected from configured Picklist values. Independent of header priority unless otherwise configured. Selection: Lookup from configured Picklist values. |
| Line Requirement Date | Line | Date | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional line-level requirement date. Can differ from header requirement date if allowed by business rules. |
| Source Purchase Requisition Line Reference | Line | Read-only | No | No default | System / linked controlled — no direct user edit | Captures the exact source PR line reference for PR-derived PO lines and must remain stable for traceability once the line is created. Use only eligible selected PR sources under published policy; PR-linked line retains original document/line provenance. |
| Requested Qty | Line | Read-only numeric | No | Auto-derived where PO line is PR-based | System / linked controlled — no direct user edit | Informational source-demand quantity from Purchase Requisition when PO line is PR-derived. Not applicable for direct PO lines unless separately configured. |
| Available Qty | Line | Read-only numeric | No | Auto-derived where available | System / linked controlled — no direct user edit | Informational stock / availability visibility from inventory or stock reference, where shown. Display-only and not directly editable. |
| Order Qty | Line | Numeric | Yes | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Mandatory procurement quantity to be ordered on the PO line. In PR-based PO, it must follow source-link rules and allowed conversion logic. Editable only while the line remains in an allowed editable state. PR-derived order quantity may not exceed current source pending; direct/manual quantity has no PR impact. |
| Purchase Rate | Line | Numeric / Decimal | Yes | Auto-derived where applicable, otherwise no default | During eligible Add/Edit only; downstream, field and permission guards apply | Stored commercial rate field. May default from Price Configuration but should remain the actual PO line rate subject to allowed override rules. |
| Discount Percent | Line | Numeric / Decimal | No | 0 | During eligible Add/Edit only; downstream, field and permission guards apply | Optional discount percentage field subject to Charge Authority and pricing rules. |
| Discount Amount | Line | Numeric / Decimal | No | 0 | During eligible Add/Edit only; downstream, field and permission guards apply | Optional discount amount field subject to Charge Authority and pricing rules. |
| Taxable Amount | Line | Read-only numeric | Yes | System-calculated | System / linked controlled — no direct user edit | System-calculated line taxable value based on order quantity, rate, discount logic, and approved pricing/tax basis. |
| Tax Components | Line | Read-only dynamic tax fields | No | System-calculated | System / linked controlled — no direct user edit | Dynamic tax component display derived from applicable tax logic / Charge Authority / tax setup. Display-only at line level. |
| Line Amount | Line | Read-only numeric | Yes | System-calculated | System / linked controlled — no direct user edit | System-calculated final line amount as defined in the approved Calculation Summary, including applicable discount, tax, and line charge impact where configured. |
| Cancelled Qty | Shared / action reference | Read-only numeric | Yes | 0 | System / linked controlled — no direct user edit | System-maintained cancelled quantity for the PO line based on valid PO cancellation / downstream handling rules. Not directly editable by user. Action-linked source/line quantities and reasons remain distinct; never substitute a generic field for cancellation event accounting. |
| Received Qty | Line | Read-only numeric | Yes | 0 | System / linked controlled — no direct user edit | System-derived through Purchase Receipt transactions linked to the PO line. Not directly editable by user. PO is read-only consumer of committed downstream updates; canceled Receipt and Invoice obligations are independently governed. |
| Pending Receipt Qty | Line | Read-only numeric | Yes | System-calculated | System / linked controlled — no direct user edit | System-calculated pending receipt quantity based on ordered quantity, cancelled quantity, and received quantity. PO is read-only consumer of committed downstream updates; canceled Receipt and Invoice obligations are independently governed. |
| Invoiced Qty | Line | Read-only numeric | Yes | 0 | System / linked controlled — no direct user edit | System-derived through Purchase Invoice linkage where applicable. Not directly editable by user. PO is read-only consumer of committed downstream updates; canceled Receipt and Invoice obligations are independently governed. |
| Pending Invoice Qty | Line | Read-only numeric | Yes | System-calculated | System / linked controlled — no direct user edit | System-calculated pending invoice quantity based on PO line value/qty and invoiced quantity logic where applicable. PO is read-only consumer of committed downstream updates; canceled Receipt and Invoice obligations are independently governed. |
| Line Status | Line | Read-only status | Yes | Open on line creation | System / linked controlled — no direct user edit | System-controlled line lifecycle / fulfillment status. Should show current line state such as open, partially received, fully received, cancelled, or other approved status values. |
| Line Remarks | Line | Long text | No | No default | During eligible Add/Edit only; downstream, field and permission guards apply | Optional line-level remarks for additional PO context. Editable only while the line remains in an allowed editable state. |
| Document Cancel Reason | Shared / action reference | Action-linked controlled input | Conditional on document cancellation | No default | Controlled Cancel action only; authorized Manager and eligible lifecycle | Mandatory only when document cancellation is performed. This is not a normal always-editable business field. Action-linked source/line quantities and reasons remain distinct; never substitute a generic field for cancellation event accounting. |
| Header Charges | Header | Controlled dynamic charge area | No | Auto-applied where charge rules match | During eligible Add/Edit only; downstream, field and permission guards apply | Dynamic header-level charges auto-apply from charge rules. User may add, remove, or override charges only when the charge configuration explicitly permits it. |
| Line Charges | Line | Controlled dynamic charge area | No | Auto-applied where charge rules match | During eligible Add/Edit only; downstream, field and permission guards apply | Dynamic line-level charges auto-apply from charge rules for each PO line. User may add, remove, or override charges only when the charge configuration explicitly permits it. |
| Total Charges | Header | Read-only numeric | Yes | System-calculated | System / linked controlled — no direct user edit | System-calculated total of all applicable dynamic charges on the Purchase Order. Read-only at runtime and used in commercial summary and print/output where relevant. |
| Line Origin | Line | Read-only | Yes | System-derived on line creation | System / linked controlled — no direct user edit | Indicates whether a PO line is PR-derived or Manual. Visible in add/edit line grid, reporting, export, and audit views. Never user-editable and must remain stable once the line is created. Automatically indicates PR-derived or Manual; manual lines never carry PR quantity impact. |
| Line Ship-to Location | Line | Lookup | No | Auto-populated from Header Ship-to where available | Editable if line ship-to override is enabled and branch permitted | Optional line-level ship-to branch/location. Auto-populates from Header Ship-to where configured and remains user-selectable in the transaction. |
| Cancel Qty | Line | Numeric | No | No default | Controlled Cancel action only; authorized Manager and eligible lifecycle | System allow user to enter the cancel quantity. System not allow user to enter the cancel quantity beyond the order quantity. Negative quantity not allowed. Action-linked source/line quantities and reasons remain distinct; never substitute a generic field for cancellation event accounting. |
| Cancel Reason | Line | Lookup | Conditional if Cancel Qty > 0 | No default | Controlled Cancel action only; authorized Manager and eligible lifecycle | This field will be editable when user enter the cancel quantity greater than zero. Action-linked source/line quantities and reasons remain distinct; never substitute a generic field for cancellation event accounting. |
| Cancel Remark | Line | Text | Conditional if Cancel Qty > 0 | No default | Controlled Cancel action only; authorized Manager and eligible lifecycle | This field will be editable when user enter the cancel quantity greater than zero. Action-linked source/line quantities and reasons remain distinct; never substitute a generic field for cancellation event accounting. |
| Receipt Supplier Invoice Quantity | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only reference quantity from Purchase Receipt. Shows supplier-claimed invoice quantity captured at receipt stage where available. |
| Receipt Already Received Quantity | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only quantity showing already received quantity against this Purchase Order line. |
| Receipt/Inspection Damage Qty | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only reference quantity showing damaged quantity captured at Purchase Receipt and/or Inspection stage. |
| Receipt/Inspection Shortage Qty | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only reference quantity showing shortage quantity captured at Purchase Receipt and/or Inspection stage. |
| Receipt/Inspection Excess Qty | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only reference quantity showing excess quantity captured at Purchase Receipt and/or Inspection stage. |
| Inspection Hold Quantity | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only quantity showing inspection quantity kept on hold. |
| Inspection Rejected Quantity | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only quantity showing inspection quantity rejected. |
| Inspection Quantity | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only quantity showing quantity inspected against the PO-linked source chain. |
| Inspection Return Recommended Quantity | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only quantity showing inspection quantity recommended for return. |
| Inspection Pending Decision Quantity | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only quantity showing inspected quantity not yet assigned to final accepted/rejected/hold/rework decision. |
| Already Returned Quantity | Line | Decimal / Read-only | Conditional | Derived from linked source | System / linked controlled — no direct user edit | View-only quantity showing quantity already returned through saved Purchase Return documents against this PO source chain. |

### 8.2.1 View Usage / Override Matrix

Index, Add and Edit behavior is field-specific; a visibility flag does not authorize an update. The detailed view-usage entries below preserve the identified display and edit restrictions.

| Business field | Index behavior | Add behavior | Saved Edit / View | Visibility / editability / requiredness |
| --- | --- | --- | --- | --- |
| Document Number | Display as a read-only grid column where included in index configuration | Read-only, empty before successful first Save; populated from the controlled number series on commitment. | Read-only system-assigned number. | Visible: Y; Editable: N; Required: Y |
| Document Date | Display as a read-only grid column where included in index configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Status | Display as a read-only grid column where included in index configuration | Read-only system-controlled display; Open only after committed first Save. | Read-only; changes only after a permitted committed lifecycle event. | Visible: Y; Editable: N; Required: Y |
| Created By | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Created On | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Organisation | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Branch | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Buyer | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Creation Mode | Optional display in index based on column configuration | System-derive Direct or PR-based based on the creation path before first Save. | Read-only after first Save; historical creation path must remain available even after eligible line removal. | Visible: Y; Editable: N; Required: Y |
| Source Purchase Requisition Reference | Optional display in index based on column configuration and should reflect only the currently active Purchase Requisi links | Show active selected PR references as read-only source links where PR-based creation is allowed. | Show read-only active PR references; preserve prior links in audit after eligible source-line removal. | Visible: Y; Editable: N; Required: N |
| Supplier | Display in index as an operational column where included in configuration | Mandatory Supplier lookup; subject to active supplier and item-mapping checks. | Edit only with Supplier permission and no Receipt/Invoice source lock; revalidate all affected lines. | Visible: Y; Editable: Y; Required: Y |
| Supplier Contact Name | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: N |
| Supplier Contact Number | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: N |
| Supplier Email | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: N |
| Supplier GSTIN | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: N |
| Supplier Address | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: N |
| Department | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Priority | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Place of Supply | Optional display in index based on column configuration | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Payment Mode | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Payment Method | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Payment Term | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Valid Till Date | Optional display in index based on column configuration | Editable date on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Requirement Date | Optional display in index based on column configuration | Editable date on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Delivery Location | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Ship-to Location | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Delivery / Promise Date | Optional display in index based on column configuration | Editable date on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Shipping Terms | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Shipping Method | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Shipping Instruction | Optional display in index based on column configuration | Editable business input on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Transporter | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Insurance Provider | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Insurance Contact Name | Optional display in index based on column configuration | Editable business input on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Insurance Contact Number | Optional display in index based on column configuration | Editable numeric on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Insurance / Policy Number | Optional display in index based on column configuration | Editable business input on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Insurance Address | Optional display in index based on column configuration | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Quotation / Reference Number | Optional display in index based on column configuration | Editable business input on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Remarks | Optional display in index based on column configuration | Editable business input on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Attachment | Not normally displayed as an index grid column; may appear through attachment indicator where configured | Attachment actions are unavailable unless a separate specific attachment permission is assigned. | Permission- and status-scoped Add, View, Remove or Download only; no default rights. | Visible: Y; Editable: Y; Required: N |
| Product Code | Not normally displayed in standard index unless specifically configured | Mandatory mapped product/UOM lookup subject to Parts purchase eligibility. | Edit only before any conflicting committed Receipt or Invoice impact, with source eligibility revalidated. | Visible: Y; Editable: Y; Required: Y |
| Product Name | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| HSN / SAC | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: N |
| Description | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: N |
| UOM | Not normally displayed in standard index unless specifically configured | Mandatory mapped product/UOM lookup subject to Parts purchase eligibility. | Edit only before any conflicting committed Receipt or Invoice impact, with source eligibility revalidated. | Visible: Y; Editable: Y; Required: Y |
| Line Priority | Not normally displayed in standard index unless specifically configured | Editable lookup or picklist on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Line Requirement Date | Not normally displayed in standard index unless specifically configured | Editable date on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Source Purchase Requisition Line Reference | Not normally displayed in standard index unless specifically configured | Read-only exact PR and line identity for PR-derived lines; blank for manual lines. | Read-only original PR and line identity; maintain audit provenance even after authorized line removal. | Visible: Y; Editable: N; Required: N |
| Requested Qty | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: N |
| Available Qty | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: N |
| Order Qty | Not normally displayed in standard index unless specifically configured | Mandatory positive purchase quantity; PR-derived qty limited by the latest eligible source pending. | Edit only while no active downstream/PR-source restrictions prohibit quantity changes. | Visible: Y; Editable: Y; Required: Y |
| Purchase Rate | Not normally displayed in standard index unless specifically configured | Editable numeric on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: Y |
| Discount Percent | Not normally displayed in standard index unless specifically configured | Editable numeric on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Discount Amount | Not normally displayed in standard index unless specifically configured | Editable numeric on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Taxable Amount | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Tax Components | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: N |
| Line Amount | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Cancelled Qty | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Received Qty | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Pending Receipt Qty | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Invoiced Qty | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Pending Invoice Qty | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Line Status | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Line Remarks | Not normally displayed in standard index unless specifically configured | Editable business input on Add within configured defaults, permissions and requiredness. | Editable only in an eligible saved state and only when field, source and downstream restrictions permit. | Visible: Y; Editable: Y; Required: N |
| Document Cancel Reason | Not shown in standard index listing; may influence action availability only | Not a normal Add field; available only in the separately authorized PO Cancel action. | Mandatory action-linked reason when document cancellation is performed; not an editable saved header input. | Visible: action-only; Editable: Cancel action only; Required: when cancelling a document |
| Header Charges | Not normally displayed as a primary index column; may appear through commercial summary indicators where configured | Display applicable calculated charges; direct additions/overrides only where charge policy authorizes. | Charges editable only in eligible state and under published charge action/field controls. | Visible: Y; Editable: Y; Required: N |
| Line Charges | Not normally displayed in standard index unless specifically configured | Display applicable calculated charges; direct additions/overrides only where charge policy authorizes. | Charges editable only in eligible state and under published charge action/field controls. | Visible: Y; Editable: Y; Required: N |
| Total Charges | Not normally displayed in standard index unless specifically configured | Read-only system-derived/display field; value and timing defined in Section 8.2. | Read-only on saved PO; values change only through their owning system or committed downstream event. | Visible: Y; Editable: N; Required: Y |
| Line Origin | Not normally displayed in header-level index unless line-summary style index is intentionally configured | System-derive PR-derived or Manual for each line; never manually editable. | Read-only; original provenance is retained in saved data and audit. | Visible: Y; Editable: N; Required: Y |
| Line Ship-to Location | Not normally displayed in standard index unless specifically configured | Default from permitted header Ship-to; override only where line override configuration is enabled. | Edit only while line Ship-to override and lifecycle scope permit it. | Visible: Y; Editable: Y; Required: N |

### 8.2.2 Action-linked inputs and conditional requiredness

The following controls are **action inputs**, not additional always-editable header or line fields. Their existence as an action requirement does not establish an independent persisted database column or an approved lookup source. Each must be validated at the authorized action boundary and before committing its effect.

| Action | Business input | When required | Control and Save behavior |
| --- | --- | --- | --- |
| Document cancellation | Document Cancel Reason | When an authorized document cancellation is performed | Capture reason with the cancellation event, validate permissions and eligibility, and audit; a distinct physical storage field is not assumed. |
| Line quantity cancellation | Cancel Qty; Cancel Reason; Cancel Remark | Positive Cancel Qty makes both reason and remark mandatory | Validate positive safely cancellable quantity against independently verified Receipt/Invoice obligations. When exact safe quantity is unknown, block cancellation rather than approximate. |
| Manual Close | Manual Close Reason | When the Manual Close action is performed and the source-required reason is applicable | Require the applicable reason before committing; actual input control type and storage schema need the action contract. Do not import the separately configurable Parts PR reason-waiver policy into Parts PO. |
| Eligible line removal | Delete Reason | When the source's governed Delete Reason rule applies | Capture a reason on permitted deletion/soft deletion; no physical removal of a line with committed downstream history. Exact action UI/storage contract is not established by the field catalogue. |

### 8.3 Lookup / selection behavior

| Lookup | Source/selector | Search and display | Access / eligibility / no-match | Selection effect |
| --- | --- | --- | --- | --- |
| LKP-01 | Purchase Requisition selection | Saved eligible PRs and lines; search by documented identifier and known source fields | Scope by Parts domain, organization/branch, status, current pending, PR source permission and published source policy; unauthorized/no matching choices are not selectable | Multiple PRs only when enabled; same branch default; selected line retains PR/line source |
| LKP-02 | Supplier | Active Supplier Master; search/display supplier identifiers/names where available | Supplier must be active, permitted, final and product-compatible; unauthorized/no matching choices are not selectable | Selection fills immutable supplier snapshot and revalidates affected sourced/manual lines |
| LKP-03 | Product and UOM | Active purchase-eligible Parts Product and Product-UOM mapping | Supplier-product mapping and UOM precision/eligibility when configured; unauthorized/no matching choices are not selectable | Selected Product controls description, tax classification, UOM and quantity precision |
| LKP-04 | Department | Active Department Master | Organization/branch-scope filtering; unauthorized/no matching choices are not selectable | Optional procurement classification; do not infer budget reservation |
| LKP-05 | Priority | Active configured priority list | Only active/allowed configured values; unauthorized/no matching choices are not selectable | No new line dependencies unless expressly configured |
| LKP-06 | Payment Mode / Method / Term | Configured active payment reference lists | Appropriate organization and supplier context; unauthorized/no matching choices are not selectable | References only; PO never executes payment |
| LKP-07 | Delivery Location / Ship-to / line Ship-to | Permitted Warehouse/Branch/Organization or Branch list as configured | Destination and actor branch scope; header may default line choice where enabled; unauthorized/no matching choices are not selectable | No PO stock posting; selected location informs later Receipt |
| LKP-08 | Shipping Terms / Shipping Method | Configured active logistics picklists | Scope/eligibility per document type; unauthorized/no matching choices are not selectable | Only fulfillment reference; no dispatch execution |
| LKP-09 | Transporter | Active Transporter Master | Permitted context; unauthorized/no matching choices are not selectable | Optional delivery reference |
| LKP-10 | Insurance Provider | Active Insurance Provider Master | Permitted context; unauthorized/no matching choices are not selectable | Optional insurance reference; related contact/policy fields governed separately |
| LKP-11 | Currency / Exchange Rate | Active currency/master exchange rate setup where configured | Same compatible currency for selected PR contexts; rate required if currency conversion applies; unauthorized/no matching choices are not selectable | Never assume exchange rate or base amount if setup unavailable |
| LKP-12 | Taxes / Place of Supply | Applicable tax engine and approved region configuration | Different source Place of Supply blocked by default without authorized document-specific grouping; unauthorized/no matching choices are not selectable | No hardcoded tax rate or manual tax override without specific configuration |
| LKP-13 | Charges / Discount method | Published charge and discount master rules | Applicable line/header, supplier, tax and limit constraints; unauthorized/no matching choices are not selectable | Recalculate totals only within approved calculation sequence |
| LKP-14 | Supplier-item mapping / reorder limits | Configured active Supplier-Product and reorder bounds | Only when this control is enabled; validate before final Save; unauthorized/no matching choices are not selectable | Reject unmapped products or out-of-range ordered quantity as configured |

**Common lookup interaction:** Where a source has code/name fields, code/name search and case-insensitive partial matching may be used under the approved shared lookup policy. No master column schema, remote API or unrestricted data visibility is assumed here. Empty results should inform the user without exposing unauthorized records. All selected master identities are revalidated at Save.

### 8.4 Derived values and field dependencies

| Derived/dependent value | Trigger and calculation source | Edit protection / effect |
| --- | --- | --- |
| Document Number / Status | Assigned on first committed Save / lifecycle evaluation | Never user-updated or promised for failed Save |
| Creation Mode / Line Origin | Chosen path, actual line provenance; final at Save | Cannot overwrite historic source lineage after Save |
| Supplier snapshot | Supplier Master at commitment time | Stored transaction snapshot, not a live changing print view |
| Requested / Available source quantity | Eligible PR and Product/stock references where configured | Display-only; available stock is not reserved at PO Save |
| Received / Invoiced / Pending | Committed Receipt / Invoice linkage | Separate progress dimensions, no manual PO edit |
| Taxable, tax, charges and grand total | Effective priced line, discount, charges, currency and tax configuration | Only approved calculation sequence; round and limit as configured |
| Source Pending impact | Atomic committed sourced PO deltas | Zero effect for manual lines and failed saves |
| Expiry and close eligibility | Current business date, committed children, cancellation/closure | A child Add form opening does not change state |
| PR Selection dependency | Published Required / Optional / Not Allowed plus line provenance | Save blocked if PR Required but no active sourced line |

## 9. Catalogue View, Filter, Search and Quick Links

### 9.1 Catalogue View

| Attribute | Specification |
| --- | --- |
| Catalogue | Parts Purchase Orders (saved committed records only) |
| Default scope | Authorized Parts-domain records in permitted organization/branch/record and field scope |
| Default sorting | Latest Document Date / Created Date-Time first unless user-selected supported sort |
| Pagination | Paged display; no load-all |
| Record selection | Record-specific row actions; bulk actions only if separately configured and authorized |
| Empty catalogue | No Purchase Orders found. Adjust your filters or create a new Purchase Order if you have permission. |

| Column | Data source | Visibility / display |
| --- | --- | --- |
| Document Number | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Document Date | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Status | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Organisation | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Branch | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Buyer | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Supplier | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Creation Mode | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Source Purchase Requisition Reference | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Currency | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Grand Total | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Receipt Progress Status | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Invoice Progress Status | Saved PO header / derived state | Core column; masked/hidden where field security restricts |
| Department | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Priority | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Payment Term | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Delivery Location | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Transporter | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Insurance Provider | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Attachment | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Document Cancel Reason | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Received Qty | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Pending Receipt Qty | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Invoiced Qty | Saved PO/reference/derived value | Optional configured column; permission and context dependent |
| Pending Invoice Qty | Saved PO/reference/derived value | Optional configured column; permission and context dependent |

| Catalogue action | Eligibility | Result / restriction |
| --- | --- | --- |
| Create New | Published PR settings; scoped Create permission | Starts authorized ST-01 |
| View | Saved accessible record | Read-only detail, historic supplier/source snapshot |
| Edit | Eligible status/field and runtime edit right | Open governed edit flow; forbidden after downstream restrictions |
| Cancel | Procurement Manager with separate Cancel permission and eligible unprocessed amount | Action-led validated cancellation; no unsafe release |
| Manual Close | Procurement Manager with separate Close permission and eligible remainder | No automatic PR release |
| Print / Export | No default grant; separate action permission required | Saved record only, field-level masking |
| Attachment | No default grant; separate action permission required | Status, file and security controls; audit |
| Audit / History | Scoped Auditor or Manager access | Read-only change history |
| Refresh | Accessible catalogue | Reload committed records |

### 9.2 Filter

| Filter | Control type | Values / source | Default / guard |
| --- | --- | --- | --- |
| Document Date | Date range | Saved PO date | None |
| Status | Single/multi selection | Open, Expired, Cancelled, Closed | None |
| Branch | Authorized branch selection | Accessible branches only | Authorized scope |
| Buyer | User lookup | Accessible PO actor references | None |
| Supplier | Supplier lookup | Authorized supplier references | None |
| Creation Mode | Configured list | Direct / PR-based | None |
| Source Purchase Requisition | Document lookup | Accessible linked PRs | None |
| Product | Product lookup | Accessible parts | None |
| Department | Department lookup | Permitted classifications | None |
| Currency | Currency lookup | Configured currencies | None |
| Receipt Progress | Status selection | Not Received / Partially Received / Fully Received / Closed for Receipt | None |
| Invoice Progress | Status selection | Not Invoiced / Partially Invoiced / Fully Invoiced / Closed for Invoice | None |
| Delivery Location | Location lookup | Permitted delivery references | None |

| Filter behavior | Result |
| --- | --- |
| Different filters | Apply together to the committed, permission-scoped catalogue; exact combination implementation follows shared catalogue contract |
| Multiple selected values | Only where filter supports multi-select; within-filter OR behavior to be verified in shared search specification |
| Apply / Clear | Apply displays matching records; Clear removes selected criteria and refreshes permitted scope |
| Persistence | No cross-session persistence committed by this FPD; use shared catalogue setting when approved |
| No matches | No Purchase Orders found. Adjust your filters or create a new Purchase Order if you have permission. |
| Unauthorized values | Never disclose or select inaccessible organizations/branches/suppliers/records |

### 9.3 Document Search

| Searchable business field | Source / match behavior | Restriction |
| --- | --- | --- |
| Document Number | Saved PO identifier; exact or partial where configured | Only scoped saved records |
| Supplier name | Supplier reference/snapshot; code/name matching where supported | No cross-organization exposure |
| Source PR number | Traceable originating PR references | No unauthorized source disclosure |
| Product | Line Product Code/Name where indexed | Respect Product and line visibility |
| Buyer | PO Buyer reference | Actor/branch scope applies |
| Quotation / Reference Number | PO entered external business reference | Do not treat as unique unless separately verified |
| Department / Branch | Header classification and branch | Only when allowed by indexed search configuration |

Search executes within the currently authorized catalogue and combines with applied filters. Unavailable fields are not silently searched; no matching saved PO displays the empty state. Clearing Search returns to current authorized filters.

### 9.4 Quick Links

### 9.4.1 Catalogue-Level Quick Links

| Quick link | Destination and purpose | Availability / result |
| --- | --- | --- |
| Create Parts Purchase Order | Parts PO Add view | Requires published policy and scoped Create permission; no record is committed by navigation |
| Parts Purchase Requisitions | Authorized Parts PR catalogue | Only if linked navigation configured; does not auto-select inaccessible PRs |
| Receipt / Invoice catalogues | Separate downstream transaction lists | Only if corresponding module/role access exists; links do not execute child Save |

### 9.4.2 Transaction-Level Quick Links

| Quick link | Current context sent | Availability and effect |
| --- | --- | --- |
| View linked PR | Exact PR document and line identity | Only for authorized saved PR references; opens read-only source |
| Create Purchase Receipt | Eligible PO/line references, current pending receipt | Separate Receipt permission/status/pending; no PO update before child commit |
| Create Purchase Invoice | Eligible PO/line and governing Receipt precedence | Separate Invoice policy; may be blocked if eligible Receipt must be used |
| Audit History | Saved PO identity | Scoped read-only audit |
| Print / Export | Saved PO identity | No grant by default; separately permissioned action |

**Navigation rule:** A quick link passes context, not a committed stock, invoice or PR quantity update. If current PO has unsaved changes, leaving the form must not silently Save them. Returned or inaccessible target references are rejected or display a permitted unavailable state.

## 10. Business Rules, Standard Variations and Configuration

### 10.1 Business rules

This matrix states the business obligation within each Parts PO rule. **Confirmed baseline** means described by the governing source behavior, subject to the controlling owner-approved rules in Section 10.1.9; **Owner-approved** denotes a controlling Parts PO decision; **Contract pending** means the available evidence lacks a testable predicate or mutually consistent downstream calculation. An item marked pending is not silently promoted to implementation-ready behavior.

### 10.1.1 Identity, configuration and Supplier

| Rule | Business rule / control | When applied | Operative outcome | Evidence status |
| --- | --- | --- | --- | --- |
| BR-001 | Document Number Generation | Save / Validate | Generate the Purchase Order number only after the first successful Save using the configured number series. | Confirmed baseline |
| BR-002 | Document Number Read-only | Load | Keep the Purchase Order number read-only after it is generated. Users and imports cannot change it. | Confirmed baseline |
| BR-003 | Document Date Default | Load | Default Document Date from the system business date and keep it read-only. | Confirmed baseline |
| BR-004 | Initial Status | Runtime / Save | Set the Purchase Order to Open only after successful committed first Save; no alternative first-save lifecycle state is currently authorized. | Confirmed baseline |
| BR-005 | First Save Atomicity | Save / Validate | Save header, lines, supplier snapshot, source links, source quantity impact, totals, attachments, and audit together. If any part fails, rollback everything. | Confirmed baseline |
| BR-006 | Organisation Default | Load | Default Organisation from the logged-in context and keep it read-only. | Confirmed baseline |
| BR-007 | Branch Default | Load | Derive the Parts PO Branch from the authorized logged-in/operating branch and keep it read-only in the current field contract. A separate branch-selection feature is not activated by this rule. | Confirmed baseline |
| BR-008 | Buyer Default | Load | Derive the Buyer from the authenticated creation actor and keep it read-only in the current Parts PO field contract; a different buyer-selection control is not authorized here. | Confirmed baseline |
| BR-009 | Created By Capture | Runtime / Save | Store the actual user who created the Purchase Order. | Confirmed baseline |
| BR-010 | Created Date-Time Capture | Runtime / Save | Store the create date and time on first successful Save. | Confirmed baseline |
| BR-011 | Creation Mode Derivation | Runtime / Save | Derive Creation Mode from the active creation path: Direct or Purchase Requisition-based. | Confirmed baseline |
| BR-012 | Creation Mode Control | Runtime / Save | Before first Save, the system may rederive Creation Mode if source/manual lines change. After Save, keep Creation Mode read-only and preserve history. | Confirmed baseline |
| BR-013 | Direct Purchase Order Enablement | Runtime / Save | Allow direct Purchase Order creation only when the business configuration and user permission allow it. | Confirmed baseline |
| BR-014 | Purchase Requisition-based Creation Enablement | Runtime / Save | Allow Purchase Requisition-based Purchase Order creation only when configured and authorized. | Confirmed baseline |
| BR-015 | Supplier-first Control for Direct Purchase Order | Runtime / Save | Direct PO path must begin with an active eligible Supplier where Supplier-first selection is configured; all normal final Supplier guards still apply. | Confirmed baseline; conditional |
| BR-016 | Source-first Flow Support for Purchase Requisition-based Purchase Order | Runtime / Save | PR-based PO path selects eligible PR(s)/lines under the published policy, then resolves one final PO Supplier; source-first does not create commitment until Save. | Confirmed baseline; conditional |
| BR-017 | Supplier Mandatory | Save / Validate | Require Supplier before saving any Purchase Order. | Confirmed baseline |
| BR-018 | Supplier Active Validation | Save / Validate | Allow only active and authorized Suppliers at Save. | Confirmed baseline |
| BR-019 | Supplier Commitment Ownership | Runtime / Save | Treat the Supplier selected on the Purchase Order as the final supplier commitment. Purchase Requisition supplier is only a suggestion/reference unless stricter rule is configured. | Confirmed baseline |
| BR-020 | Purchase Requisition Supplier Reference Defaulting | Load | An informational PR Supplier reference may be used as a default suggestion; the final Supplier on PO is the commitment owner. | Owner-approved policy |
| BR-021 | Supplier Conflict Detection Across Purchase Requisitions | Runtime / Save | Differing PR Supplier references are not automatically blocking when strict consistency is off; one final PO Supplier must pass mapping and source checks. | Owner-approved policy |
| BR-022 | Supplier Conflict Does Not Block by Default | Source selection / Save | Differing informational Supplier references on selected PRs do not block by default; validate the single final PO Supplier and source/supplier-product compatibility. Strict consistency, if separately published, is governed by the next rule. | Controlling owner-approved supplier policy resolves a conflicting source rule sentence |
| BR-023 | Supplier Conflict Blocking Where Configured | Runtime / Save | When a separately published strict PR Supplier consistency rule is active, reject incompatible selected PR Supplier references at source selection and Save; otherwise apply the default nonblocking reference policy. | Confirmed baseline |
| BR-024 | Supplier Snapshot Population | Runtime / Save | Copy supplier number, contact, email, tax registration, and address from Supplier Master into the Purchase Order snapshot. | Confirmed baseline |
| BR-025 | Supplier Snapshot Read-only | Load | Keep supplier snapshot fields read-only so later Supplier Master changes do not alter saved Purchase Orders. | Confirmed baseline |
| BR-026 | Supplier Change Revalidation | On change / Save | When Supplier changes, recheck products, source lines, currency, taxes, commercial values, and all affected lines. | Confirmed baseline |
| BR-027 | Supplier Change with Source Lines Confirmation | On change / Save | Changing the final Supplier after source lines are selected requires affected-source confirmation/revalidation; exact UI confirmation wording needs product acceptance. | Owner-approved outcome; wording pending |
| BR-028 | Invalid Lines After Supplier Change | On change / Save | Supplier change requires invalid sourced/manual lines to be corrected or removed before permitted Save; no stale source commitment. | Confirmed baseline |
| BR-029 | Supplier Change Blocked After Receipt | On change / Save | Block Supplier change once any receipt activity exists. | Confirmed baseline |
| BR-030 | Supplier Change Blocked After Invoice | On change / Save | Block Supplier change once any invoice activity exists. | Confirmed baseline |

### 10.1.2 Purchase Requisition source and mixed-origin composition

| Rule | Business rule / control | When applied | Operative outcome | Evidence status |
| --- | --- | --- | --- | --- |
| BR-031 | Purchase Requisition Source Eligibility | Save / Validate | Allow only eligible Purchase Requisitions with accessible pending quantity as Purchase Order sources. | Confirmed baseline |
| BR-032 | Purchase Requisition Line Eligibility | Save / Validate | Allow only active Purchase Requisition lines with pending quantity greater than zero. | Confirmed baseline |
| BR-033 | Eligible Purchase Requisition Lines Display | Load | Show eligible Purchase Requisition lines for user selection during source review. | Confirmed baseline |
| BR-034 | Ineligible Purchase Requisition Lines Display | Load | Show ineligible lines as read-only for transparency when configured. | Confirmed baseline |
| BR-035 | Ineligible Purchase Requisition Lines Not Selectable | Runtime / Save | Prevent selection or conversion of ineligible Purchase Requisition lines. | Confirmed baseline |
| BR-036 | Source Version Revalidation | Runtime / Save | Recheck the source Purchase Requisition version before Save to avoid using stale data. | Confirmed baseline |
| BR-037 | Final Source Revalidation Before Save | Runtime / Save | Immediately before Save, recheck source status, line status, pending quantity, version, and user access. | Confirmed baseline |
| BR-038 | Multi-Purchase Requisition Enablement | Runtime / Save | Allow multiple Purchase Requisitions in one Purchase Order only when configuration allows it. | Confirmed baseline |
| BR-039 | Multi-Source Compatibility | Runtime / Save | For multi-source Purchase Orders, validate supplier resolution, access, currency, product, UOM, and source eligibility. | Confirmed baseline |
| BR-040 | Multi-source Branch Access Validation | Save / Validate | Require every selected PR to pass organization and branch visibility checks. Multiple PRs must belong to the same branch by default; block unauthorized cross-branch or any cross-organization combination. | Confirmed baseline |
| BR-041 | Source Reference Mandatory for Source-derived Lines | Save / Validate | Store exact Purchase Requisition document and line reference for every source-derived Purchase Order line. | Confirmed baseline |
| BR-042 | Source Reference Read-only | Load | Keep source references read-only after they are linked. | Confirmed baseline |
| BR-043 | Historical Source Traceability After Line Removal | Runtime / Save | Historical PR document and line provenance remains traceable after a permitted sourced-line removal or soft deletion. | Confirmed baseline |
| BR-044 | Line Origin Mandatory | Save / Validate | Require every line to be clearly marked as Direct/Manual or Purchase Requisition-derived. | Confirmed baseline |
| BR-045 | Line Origin Read-only | Load | Keep Line Origin system-controlled and read-only. | Confirmed baseline |
| BR-046 | Manual Line Source Impact Block | Runtime / Save | Do not update Purchase Requisition quantities for manual/direct Purchase Order lines. | Confirmed baseline |
| BR-047 | Source-derived Line Source Impact | Runtime / Save | Update Purchase Requisition quantities only for saved source-derived lines. | Confirmed baseline |
| BR-048 | Failed Save Must Not Update Source | Runtime / Save | Do not update Purchase Requisition quantities if the Purchase Order Save fails or rolls back. | Confirmed baseline |
| BR-049 | Partial Conversion Allowed | Runtime / Save | Allow partial ordering from a Purchase Requisition line where configuration allows it. | Confirmed baseline |
| BR-050 | Partial Conversion Remaining Quantity | Runtime / Save | Keep remaining Purchase Requisition pending quantity available after partial conversion. | Confirmed baseline |
| BR-051 | Full Conversion Source Quantity Impact | Runtime / Save | When full pending quantity is ordered, set the source line pending quantity to zero and update source status as configured. | Confirmed baseline |
| BR-052 | Source Quantity Release on Quantity Reduction | Runtime / Save | If source-derived quantity is reduced before downstream activity, return the released quantity to the Purchase Requisition pending quantity. | Confirmed baseline |
| BR-053 | Source Quantity Release on Line Removal | Runtime / Save | If an eligible source-derived line is removed before downstream activity, release the source quantity back to the Purchase Requisition. | Confirmed baseline |
| BR-054 | Source Quantity Release on Cancellation | Runtime / Save | If eligible source-derived quantity is cancelled, release/recalculate the source Purchase Requisition quantity. | Confirmed baseline |
| BR-055 | Source Quantity Release Rollback | Runtime / Save | If source quantity release fails, rollback the Purchase Order update too. | Confirmed baseline |
| BR-056 | All Source Lines Removed Before First Save | Runtime / Save | Before first Save, if all source lines are removed, allow Save only when valid manual lines remain and direct Purchase Order is allowed. | Confirmed baseline |
| BR-057 | Source-based Purchase Order Becoming Manual-only After Save | Runtime / Save | After Save, do not change original Creation Mode. If source lines are removed and manual lines remain, keep source history in audit. | Confirmed baseline |

### 10.1.3 Product, UOM, quantity and edit locks

| Rule | Business rule / control | When applied | Operative outcome | Evidence status |
| --- | --- | --- | --- | --- |
| BR-058 | Product Mandatory | Save / Validate | Require Product Code on every active line. | Confirmed baseline |
| BR-059 | Product Active Validation | Save / Validate | Allow only active and authorized products/services. | Confirmed baseline |
| BR-060 | Supplier-product Mapping Active Check | Runtime / Save | Check whether supplier-product mapping is active for the selected Supplier. | Confirmed baseline |
| BR-061 | Mapped Product Eligibility | Save / Validate | Allow mapped active products when supplier-product mapping is active. | Confirmed baseline |
| BR-062 | Unmapped Product Blocked When Mapping Active | Runtime / Save | Block products that are not mapped to the selected Supplier when mapping is active. | Confirmed baseline |
| BR-063 | Mapping Not Configured Fallback | Runtime / Save | When mapping is not configured, use Product Master, UOM mapping, access, and active status for product eligibility. | Confirmed baseline |
| BR-064 | Inactive Mapped Product Blocked | Runtime / Save | Block inactive products or inactive supplier-product mappings. | Confirmed baseline |
| BR-065 | Supplier-product Mapping for Source Lines | Runtime / Save | Apply supplier-product mapping checks to Purchase Requisition-derived products too. | Confirmed baseline |
| BR-066 | Product Name Derivation | Runtime / Save | Auto-populate Product Name from Product Master or the source line and keep it read-only. | Confirmed baseline |
| BR-067 | Product Description Derivation | Runtime / Save | Default Description from Product Master/source and allow edit only when configured. | Confirmed baseline |
| BR-068 | Product Tax Classification Validation | Save / Validate | Require product tax classification only when tax setup requires it. | Confirmed baseline |
| BR-069 | UOM Mandatory | Save / Validate | Require UOM on every active line. | Confirmed baseline |
| BR-070 | UOM Mapping Validation | Save / Validate | Allow only UOMs mapped to the selected product. | Confirmed baseline |
| BR-071 | Source-derived Product Protection | Runtime / Save | Protect Product Code on source-derived lines unless controlled correction is explicitly allowed before Save. | Confirmed baseline |
| BR-072 | Source-derived UOM Protection | Runtime / Save | Protect UOM on source-derived lines unless controlled correction is explicitly allowed before Save. | Confirmed baseline |
| BR-073 | Ordered Quantity Mandatory | Save / Validate | Require Ordered Quantity on every active line. | Confirmed baseline |
| BR-074 | Ordered Quantity Positive | Runtime / Save | Ordered Quantity must be greater than zero. | Confirmed baseline |
| BR-075 | Ordered Quantity Precision | Runtime / Save | Ordered Quantity must follow the precision allowed for the selected UOM. | Confirmed baseline |

### 10.1.4 Commercial values, freight, taxes, dates and delivery

| Rule | Business rule / control | When applied | Operative outcome | Evidence status |
| --- | --- | --- | --- | --- |
| BR-076 | Source Pending Quantity Limit | Save / Validate | For Purchase Requisition-derived lines, Ordered Quantity must not exceed latest source Pending Quantity. | Confirmed baseline |
| BR-077 | Ordered Quantity Lower Limit After Receipt | Save / Validate | Do not reduce Ordered Quantity below already received quantity. | Confirmed baseline |
| BR-078 | Ordered Quantity Lower Limit After Invoice | Save / Validate | Do not reduce Ordered Quantity below already invoiced quantity. | Confirmed baseline |
| BR-079 | Ordered Quantity Lower Limit After Close | Save / Validate | Do not reduce Ordered Quantity below already processed quantity. | Confirmed baseline |
| BR-080 | Received Quantity Default | Load | Set Received Quantity to zero until Purchase Receipt updates it. | Confirmed baseline |
| BR-081 | Received Quantity Read-only | Load | Update Received Quantity only through governed Purchase Receipt linkage. | Confirmed baseline |
| BR-082 | Pending Receipt Quantity Calculation | Receipt update / selection | Calculate Pending Receipt Quantity as Ordered Quantity minus Received Quantity minus closed receipt quantity where applicable. | Confirmed baseline |
| BR-083 | Pending Receipt Quantity Non-negative | Receipt update / selection | Never allow Pending Receipt Quantity to become negative. | Confirmed baseline |
| BR-084 | Invoiced Quantity Default | Load | Set Invoiced Quantity to zero until Purchase Invoice updates it. | Confirmed baseline |
| BR-085 | Invoiced Quantity Read-only | Load | Update Invoiced Quantity only through governed Purchase Invoice linkage. | Confirmed baseline |
| BR-086 | Pending Invoice Quantity Calculation | Invoice update / selection | Calculate Pending Invoice Quantity as Ordered Quantity minus Invoiced Quantity minus closed invoice quantity where applicable. | Confirmed baseline |
| BR-087 | Pending Invoice Quantity Non-negative | Invoice update / selection | Never allow Pending Invoice Quantity to become negative. | Confirmed baseline |
| BR-088 | Rate Conditional Mandatory | Save / Validate | Require Rate when commercial value is applicable. | Confirmed baseline |
| BR-089 | Rate Non-negative | Runtime / Save | Rate cannot be negative. | Confirmed baseline |
| BR-090 | Discount Validation | Save / Validate | Validate discount type, limit, precision, and ensure discount does not make amount negative. | Confirmed baseline |
| BR-091 | Charge Configuration Validation | Save / Validate | Apply charges only when charge configuration exists and is valid. | Confirmed baseline |
| BR-092 | Tax Region Conditional Mandatory | Save / Validate | Require Tax Region where tax setup requires it. | Confirmed baseline |
| BR-093 | Tax Value Calculation | Runtime / Save | Calculate taxable amount and tax amount from configured tax setup and commercial values. | Confirmed baseline |
| BR-094 | Tax Override Restriction | Runtime / Save | Allow manual tax changes only when tax override is explicitly configured. | Confirmed baseline |
| BR-095 | Currency Mandatory | Save / Validate | Require Currency when commercial values exist. | Confirmed baseline |
| BR-096 | Exchange Rate Conditional Mandatory | Save / Validate | Require Exchange Rate for foreign currency orders when exchange-rate behavior is enabled. | Confirmed baseline |
| BR-097 | Currency Compatibility for Multi-source | Runtime / Save | Do not combine source documents with incompatible currencies unless approved configuration allows it. | Confirmed baseline |
| BR-098 | Line Amount Calculation | Runtime / Save | Calculate Line Amount using ordered quantity, rate, discount, charge, and tax basis as configured. | Confirmed baseline |
| BR-099 | Line Total Amount Calculation | Runtime / Save | Calculate final line total after discounts, charges, taxes, and rounding as configured. | Confirmed baseline |
| BR-100 | Header Totals Calculation | Runtime / Save | Calculate header totals from active lines and configured header charges. | Confirmed baseline |
| BR-101 | Grand Total Non-negative | Runtime / Save | Do not allow Grand Total to become negative. | Confirmed baseline |
| BR-102 | Rounding Adjustment Validation | Save / Validate | Allow rounding adjustment only within configured limits and only if Grand Total remains valid. | Confirmed baseline |
| BR-103 | Payment Mode Conditional Validation | Save / Validate | Validate Payment Mode Conditional before Save or action execution. | Confirmed baseline |
| BR-104 | Payment Method Conditional Validation | Save / Validate | Validate Payment Method Conditional before Save or action execution. | Confirmed baseline |
| BR-105 | Payment Terms Conditional Validation | Save / Validate | Validate Payment Terms Conditional before Save or action execution. | Confirmed baseline |
| BR-106 | Payment Boundary Rule | Runtime / Save | Store payment terms as reference only. Do not create payment, settlement, payable, or accounting posting. | Confirmed baseline |
| BR-107 | Valid Till Date Validation | Save / Validate | Validate Valid Till Date before Save or action execution. | Confirmed baseline |
| BR-108 | Requirement Date Validation | Save / Validate | Validate Requirement Date before Save or action execution. | Confirmed baseline |
| BR-109 | Expected Delivery Date Validation | Save / Validate | Validate Expected Delivery Date before Save or action execution. | Confirmed baseline |
| BR-110 | Delivery Location Validation | Save / Validate | Validate Delivery Location before Save or action execution. | Confirmed baseline |
| BR-111 | Delivery / Logistics Boundary | Runtime / Save | Use delivery/logistics fields for supplier communication and receipt readiness only; do not create inventory movement. | Confirmed baseline |

### 10.1.5 Line maintenance, cancellation and Manual Close

| Rule | Business rule / control | When applied | Operative outcome | Evidence status |
| --- | --- | --- | --- | --- |
| BR-112 | Minimum One Active Line | Runtime / Save | Require at least one active, non-deleted line before saving. | Confirmed baseline |
| BR-113 | Duplicate Line Control | Runtime / Save | Apply duplicate line checks using Product, UOM, and source line as configured. | Confirmed baseline |
| BR-114 | Line Add Eligibility | Save / Validate | Allow new lines only while the Purchase Order remains editable. | Confirmed baseline |
| BR-115 | Manual Line Add in Source-based Purchase Order | Runtime / Save | Allow manual lines in a source-based Purchase Order only if configured. | Confirmed baseline |
| BR-116 | Line Delete Before Downstream Activity | Runtime / Save | Allow line deletion/removal only before receipt, invoice, cancellation, close, or quantity history exists. | Confirmed baseline |
| BR-117 | No Physical Delete After Downstream Activity | Runtime / Save | Do not physically delete lines that have downstream or quantity history. | Confirmed baseline |
| BR-118 | Source-derived Line Removal | Runtime / Save | PR-derived line removal can release eligible PR commitment only after safe committed update, with no Receipt/Invoice conflict; otherwise block. | Owner-approved policy; exact event contract pending |
| BR-119 | Deleted Lines Excluded from Totals | Runtime / Save | Exclude deleted/soft-deleted lines from active quantity and commercial totals. | Confirmed baseline |
| BR-120 | Deleted Lines Cannot Be Restored | Runtime / Save | Do not restore deleted lines in core; add a new line if needed. | Confirmed baseline |
| BR-121 | Delete Reason Mandatory | Save / Validate | Require Delete Reason when applicable before Save. | Confirmed baseline |
| BR-122 | Line Number Not Reused | Runtime / Save | Do not reuse deleted line numbers where audit traceability is required. | Confirmed baseline |
| BR-123 | Header Edit Before Downstream Activity | Runtime / Save | Allow header edits only while lifecycle and downstream rules allow them. | Confirmed baseline |
| BR-124 | Product Change Blocked After Receipt | On change / Save | Block change of Product on a PO line that has committed Receipt impact; preserve the received product identity and audit the denial. | Confirmed baseline |
| BR-125 | Product Change Blocked After Invoice | On change / Save | Block change of Product on a PO line that has committed Invoice impact; preserve invoice source identity and audit the denial. | Confirmed baseline |
| BR-126 | UOM Change Blocked After Receipt | On change / Save | Block change of UOM on a PO line that has committed Receipt impact; preserve the received UOM and audit the denial. | Confirmed baseline |
| BR-127 | UOM Change Blocked After Invoice | On change / Save | Block change of UOM on a PO line that has committed Invoice impact; preserve invoice source UOM and audit the denial. | Confirmed baseline |
| BR-128 | Commercial Edit Blocked After Invoice | Invoice update / selection | Block commercial changes on invoiced lines unless a governed correction process exists. | Confirmed baseline |
| BR-129 | Delivery Edit Blocked After Receipt | Receipt update / selection | Block receipt-sensitive delivery changes after receipt activity unless a controlled exception exists. | Confirmed baseline |
| BR-130 | No Separate Revision Lifecycle in Core | Runtime / Save | Do not provide a separate revision/amendment lifecycle in core. Use governed edit before downstream restriction or an approved extension. | Confirmed baseline |
| BR-131 | Receipt Reference Read-only | Load | Keep Purchase Receipt references and receipt progress read-only in Purchase Order. | Confirmed baseline |
| BR-132 | Invoice Reference Read-only | Load | Keep Purchase Invoice references and invoice progress read-only in Purchase Order. | Confirmed baseline |
| BR-133 | Cancellation Eligibility | Save / Validate | Allow cancellation only when status, line state, receipt, invoice, source, and quantity rules allow it. | Confirmed baseline |
| BR-134 | Cancellation Blocked After Receipt | Receipt update / selection | Protect quantity already covered by committed Receipt obligations from cancellation. An unprocessed residual may be cancelled only when the approved event partition establishes a safe exact amount; otherwise block with no source release. | Confirmed baseline |
| BR-135 | Cancellation Blocked After Invoice | Invoice update / selection | Protect quantity already covered by committed Invoice obligations from cancellation. An unprocessed residual may be cancelled only when the approved event partition establishes a safe exact amount; otherwise block with no source release. | Confirmed baseline |
| BR-136 | Cancellation Quantity Limit | Save / Validate | Cancel Qty cannot exceed the safe unprocessed eligible commitment, accounting for independent Receipt and Invoice obligations. The exact partition equation must be approved before execution. | Owner-approved principle; formula pending |
| BR-137 | Cancellation Reason Conditional | Runtime / Save | Capture an authorized cancellation reason when performing document/line cancellation. Exact reason and remark dependencies follow action/source constraints. | Confirmed source action; detailed conditional scope pending |
| BR-138 | Cancellation Audit | Action completion | Audit every cancellation with user, time, reason where applicable, quantity impact, and old/new values. | Confirmed baseline |
| BR-139 | Manual Close Eligibility | Save / Validate | Allow manual close only when configured and when lifecycle/downstream rules allow it. | Confirmed baseline |
| BR-140 | Manual Close Reason Mandatory | Save / Validate | Require Manual Close Reason when applicable before Save. | Confirmed baseline |
| BR-141 | Manual Close Blocks Further Downstream Processing | Runtime / Save | After manual close, block further receipt/invoice processing for closed remaining quantity unless exception exists. | Confirmed baseline |
| BR-142 | Manual Close Audit | Action completion | Audit every manual close with reason, user, time, and quantity impact. | Confirmed baseline |

### 10.1.6 Document, line and downstream lifecycle

| Rule | Business rule / control | When applied | Operative outcome | Evidence status |
| --- | --- | --- | --- | --- |
| BR-143 | Open Status Maintenance | Runtime / Save | Update Open Status Maintenance only through lifecycle/system evaluation, not by manual entry. | Confirmed as system-controlled; transition predicate pending |
| BR-144 | Expired Status | Runtime / Save | Update Expired Status only through lifecycle/system evaluation, not by manual entry. | Confirmed as system-controlled; transition predicate pending |
| BR-145 | Expired Purchase Order Blocks Receipt | Receipt update / selection | Do not allow an Expired PO or expired line to be selected for normal new Receipt processing. No expiry exception is activated by this rule. | Confirmed baseline |
| BR-146 | Expired Purchase Order Blocks Invoice | Invoice update / selection | Do not allow an Expired PO or expired line to be selected for normal new Invoice processing. No expiry exception is activated by this rule. | Confirmed baseline |
| BR-147 | Partially Received Progress | Runtime / Save | Update Partially Received Progress only through lifecycle/system evaluation, not by manual entry. | Confirmed baseline |
| BR-148 | Fully Received Progress | Runtime / Save | Update Fully Received Progress only through lifecycle/system evaluation, not by manual entry. | Confirmed baseline |
| BR-149 | Partially Invoiced Progress | Invoice update / selection | Update Partially Invoiced Progress only through lifecycle/system evaluation, not by manual entry. | Confirmed baseline |
| BR-150 | Fully Invoiced Progress | Invoice update / selection | Update Fully Invoiced Progress only through lifecycle/system evaluation, not by manual entry. | Confirmed baseline |
| BR-151 | Closed Status | Runtime / Save | Update Closed Status only through lifecycle/system evaluation, not by manual entry. | Confirmed as system-controlled; transition predicate pending |
| BR-152 | Cancelled Status | Runtime / Save | Update Cancelled Status only through lifecycle/system evaluation, not by manual entry. | Confirmed as system-controlled; transition predicate pending |
| BR-153 | Final / Restricted Status Read-only | Load | Keep Final / Restricted Status read-only after it is derived or saved. | Confirmed baseline |
| BR-154 | Receipt Progress Must Not Update Invoice Progress | Receipt update / selection | Do not update invoice progress just because receipt progress changed. | Confirmed baseline |
| BR-155 | Invoice Progress Must Not Update Receipt Progress | Receipt update / selection | Do not update receipt progress just because invoice progress changed. | Confirmed baseline |
| BR-156 | Purchase Receipt Eligibility from Purchase Order | Save / Validate | Allow Purchase Receipt only from eligible Purchase Order lines with pending receipt quantity greater than zero. | Confirmed baseline |
| BR-157 | Purchase Receipt Source Revalidation | Receipt update / selection | Before Purchase Receipt Save, revalidate Purchase Order status, line status, pending receipt quantity, and version. | Confirmed baseline |
| BR-158 | Purchase Invoice Eligibility from Purchase Order | Save / Validate | Allow Purchase Invoice only from eligible Purchase Order lines with pending invoice quantity greater than zero and valid source policy. | Confirmed baseline |
| BR-159 | Purchase Invoice from Purchase Receipt When Receipt Exists | Receipt update / selection | When policy requires receipt-based invoicing and a receipt exists, block direct invoicing from Purchase Order. | Confirmed baseline |
| BR-160 | Purchase Invoice Source Revalidation | Invoice update / selection | Before Purchase Invoice Save, revalidate Purchase Order status, line status, pending invoice quantity, and version. | Confirmed baseline |

### 10.1.7 Attachments, outputs, defaults and audit

| Rule | Business rule / control | When applied | Operative outcome | Evidence status |
| --- | --- | --- | --- | --- |
| BR-161 | Matching Policy Reference | Runtime / Save | Provide Purchase Order data for matching, but Purchase Invoice owns final matching validation. | Confirmed baseline |
| BR-162 | Attachment Add Allowed in Editable State | Runtime / Save | Attachment Add may be used only in eligible PO state by a separately configured, authorized actor. No actor has a default grant. | Owner-approved no default grants |
| BR-163 | Attachment Remove Allowed in Editable State | Runtime / Save | Attachment Remove may be used only in eligible PO state by a separately configured, authorized actor. No actor has a default grant. | Owner-approved no default grants |
| BR-164 | Attachment Blocked After Restriction | Runtime / Save | Deny attachment actions unless a separately assigned attachment-specific permission exists and the PO status, user scope and applicable file policy permit that action. No default attachment grants apply. | Confirmed baseline |
| BR-165 | Attachment Audit | Action completion | Audit every attachment add/remove action. | Confirmed baseline |
| BR-166 | Version Check | Runtime / Save | Block Save when the Purchase Order version is stale. | Confirmed baseline |
| BR-167 | Line Version Check | Runtime / Save | Block Save when any edited line version is stale. | Confirmed baseline |
| BR-168 | Active Lookup Revalidation | Runtime / Save | Recheck all selected lookup values at Save. | Confirmed baseline |
| BR-169 | Historical Inactive Lookup Visibility | Load | Show saved historical inactive lookup values for traceability but do not allow new selection/reselection. | Confirmed baseline |
| BR-170 | API / Import Parity | Runtime / Save | Apply the same validations to API/import as UI. | Confirmed baseline |
| BR-171 | System Field Protection | Runtime / Save | Block manual/API/import changes to system, calculated, source, receipt, invoice, and audit fields. | Confirmed baseline |
| BR-172 | Duplicate Save Prevention | Runtime / Save | Prevent duplicate Purchase Orders and duplicate source quantity updates from duplicate saves or retries. | Confirmed baseline |
| BR-173 | Unsaved Changes Confirmation | On change / Save | Warn the user before discarding unsaved Add/Edit changes. | Confirmed baseline |
| BR-174 | Validation Error Stay on Form | Save / Validate | Keep the user on the form and show all applicable validation errors together. | Confirmed baseline |
| BR-175 | Audit on Create | Action completion | Audit the first Save with header, line, supplier, source, quantity, and commercial snapshot. | Confirmed baseline |
| BR-176 | Audit on Edit | Action completion | Audit every successful edit with old value, new value, user, and timestamp. | Confirmed baseline |
| BR-177 | Audit on Source Linkage | Action completion | Audit source selection, line addition/removal, quantity impact, and source release. | Confirmed baseline |
| BR-178 | Audit on Receipt Progress Update | Receipt update / selection | Audit receipt progress updates with Purchase Receipt reference and quantity impact. | Confirmed baseline |
| BR-179 | Audit on Invoice Progress Update | Invoice update / selection | Audit invoice progress updates with Purchase Invoice reference and quantity impact. | Confirmed baseline |
| BR-180 | Audit History Read-only | Load | Keep audit history read-only. | Confirmed baseline |
| BR-181 | No Direct Inventory Impact | Runtime / Save | Purchase Order core must not create goods receipt, stock movement, stock ledger update, or inventory posting. | Confirmed baseline |
| BR-182 | No Direct Accounting Impact | Runtime / Save | Purchase Order core must not create payable, payment, settlement, accounting entry, or ledger posting. | Confirmed baseline |
| BR-183 | Output Permission Control | Print / Export | Allow print/export only when user permission, data scope, field security, and masking rules allow it. | Confirmed baseline |
| BR-184 | Output Uses Saved Data Only | Print / Export | Generate output only from committed saved Purchase Order data. | Confirmed baseline |
| BR-185 | Output Uses Supplier Snapshot | Print / Export | Use stored supplier snapshot values in output, not current Supplier Master values. | Confirmed baseline |
| BR-186 | Output Shows Source Traceability Where Applicable | Print / Export | Show source Purchase Requisition references in output where configured and permitted. | Confirmed baseline |
| BR-187 | Rule Overlay Priority | Runtime / Save | Apply rule priority as Role > Node > Tenant > Vertical > Platform and do not weaken mandatory core controls. | Confirmed baseline |
| BR-188 | Cancel Reason Mandatory When Cancel Quantity Exists | On Cancel Quantity Entry / Save | If Cancel Quantity is entered greater than zero on any Purchase Order line, Cancel Reason must be mandatory before saving the line/document. | Confirmed baseline |
| BR-189 | Cancel Remark Mandatory When Cancel Quantity Exists | On Cancel Quantity Entry / Save | If Cancel Quantity is entered greater than zero on any Purchase Order line, Cancel Remark must be mandatory before saving the line/document. | Confirmed baseline |
| BR-190 | Cancel Quantity Cannot Exceed Order Quantity | On Cancel Quantity Entry / Save | Cancel Quantity entered on a Purchase Order line must not be greater than the Order Quantity of that line. The system must block Save if Cancel Quantity exceeds Order Quantity. | Confirmed baseline |
| BR-191 | Validate supplier-item purchase link | On Product Selection / On Save | If Allow Purchase From All Suppliers is disabled, the system must validate that each selected product/service is approved or linked for purchase from the selected Supplier. Save must be blocked for unapproved supplier-item combinations. | Confirmed baseline |
| BR-192 | Validate PO quantity against reorder limits | On Quantity Entry / On Save | If minimum reorder quantity rule is active, PO line quantity must not be below the configured minimum reorder quantity. If maximum reorder quantity rule is active, PO line quantity must not exceed the configured maximum reorder quantity. | Confirmed baseline |
| BR-193 | Warn open supplier advances on Purchase Order | On Supplier Selection / On Save | If Suppress Open Advances rule is enabled and the selected Supplier has outstanding advances, the system must warn the user while creating the Purchase Order. The warning does not block Save unless configuration explicitly makes it blocking. | Confirmed baseline |
| BR-194 | Apply default data template on Purchase Order creation | On Page Load / On New Document | If an active default data template exists for Purchase Order by document type, branch, role, or configured context, the system must auto-populate configured default fields such as payment terms, delivery terms, currency, delivery location, and document type. Runtime users may override pre-filled values before Save unless the field is configured read-only. | Confirmed baseline |

### 10.1.8 Extended branch, Finance, source and safety controls

| Rule | Business rule / control | When applied | Operative outcome | Evidence status |
| --- | --- | --- | --- | --- |
| BR-195 | Validate document date against financial year and open period | On Save | Before Purchase Order Save, system must validate that Document Date belongs to an existing financial year, the financial year is open, the financial period exists and is open, and configured back-period or post-period restrictions are satisfied. | Confirmed baseline |
| BR-196 | Validate parent financial year before linked document creation | On Source Selection / On Save | When Purchase Order is created from Purchase Requisition, or when Purchase Receipt / Purchase Invoice is created from Purchase Order, the system must validate that the applicable parent/source document financial year is not closed before allowing linked child creation. | Confirmed baseline |
| BR-197 | Configure multi-source compatibility validation | On Rule Setup | The system must allow Purchase Order multi-source compatibility validation to be configured. Default behavior validates supplier resolution, currency, product/UOM, branch/access, source status, pending quantity, and compatible tax/place-of-supply context where available. | Confirmed baseline |
| BR-198 | Validate supplier compatibility across selected sources | On Source Selection / On Save | If multiple Purchase Requisitions or source documents are selected, the system must validate that Supplier resolution remains compatible with the final Purchase Order Supplier. If source supplier is informational only, Purchase Order Supplier remains the final supplier commitment owner. | Confirmed baseline |
| BR-199 | Validate currency compatibility across selected sources | On Source Selection / On Save | Selected source documents must have compatible currency by default where currency exists on source. Mixed currency sources must be blocked unless configured source flow supports currency handling. | Confirmed baseline |
| BR-200 | Validate tax context compatibility across selected sources | On Source Selection / On Save | Selected source documents must pass configured tax context compatibility. As finalized, default blocking is required when Place of Supply differs; other tax differences may be handled through configured tax grouping. | Confirmed baseline |
| BR-201 | Validate branch and user access across selected sources | On Source Selection / On Save | The user must have access to all selected source documents. Branch restrictions must follow Purchase Order source access and document-specific branch rules. | Confirmed baseline |
| BR-202 | Validate compatible inspection requirement across selected sources | On Source Selection / On Save | If selected source lines carry an inspection requirement or inspection model reference, the system must validate whether they can be combined in one Purchase Order. Incompatible inspection requirements must be blocked unless configured. | Confirmed baseline |
| BR-203 | Validate source status and pending quantity | On Source Selection / On Save | Each selected source must be eligible, active, not cancelled/closed/expired where blocked, and must have pending orderable quantity for the Purchase Order. | Confirmed baseline |
| BR-204 | Audit multi-source compatibility validation | On Source Selection / On Save | System must audit selected source documents, compatibility checks, blocked or allowed outcome, user/system actor, timestamp, and rule ID. | Confirmed baseline |
| BR-205 | Configure currency and exchange rate inheritance | On Rule Setup | The system must allow Currency and Exchange Rate inheritance behavior to be configured by source flow. Default behavior inherits Currency/Exchange Rate from source chain where applicable and keeps them read-only unless configured editable. | Confirmed baseline |
| BR-206 | Inherit Currency from source chain by default | On Source Load | When Purchase Order is created from source documents that carry currency, Currency must default from the source chain by default. Runtime users must not manually change it unless configuration allows. | Confirmed baseline |
| BR-207 | Inherit Exchange Rate from source chain by default | On Source Load | Exchange Rate must default from the source chain where applicable. It remains read-only unless configured editable or revaluation flow exists. | Confirmed baseline |
| BR-208 | Block currency mismatch across source-derived documents by default | On Save | If Purchase Order currency differs from applicable source chain currency, Save must be blocked by default unless a configured currency conversion/revaluation rule allows it. | Confirmed baseline |
| BR-209 | Allow exchange rate edit only when configured | On Exchange Rate Edit / On Save | Exchange Rate may be editable only if the Purchase Order source flow allows rate override/revaluation. If editable, reason and audit may be required based on configuration. | Confirmed baseline |
| BR-210 | Audit currency / exchange rate inheritance or override | On Save Success | System must audit source currency, document currency, source exchange rate, document exchange rate, override reason if any, user/system actor, timestamp, and rule ID. | Confirmed baseline |
| BR-211 | Configure tax compatibility policy by document | On Rule Setup | The system must allow tax compatibility validation to be configured for Purchase Order. Default behavior blocks multi-source selection only when selected sources have different Place of Supply; other tax differences may be handled through configured tax grouping. | Confirmed baseline |
| BR-212 | Block different Place of Supply by default | On Source Selection / On Save | If multiple source documents are selected and they have different Place of Supply, system must block selection or Save by default. | Confirmed baseline |
| BR-213 | Allow different tax regime only when document supports tax grouping | On Save | If selected sources have different tax regime, tax category, or tax basis, system may allow them only when Purchase Order supports separate line-wise tax grouping and calculation. | Confirmed baseline |
| BR-214 | Calculate tax separately for allowed tax groups | On Tax Calculation | If tax grouping is configured, system must calculate tax separately by tax group, tax basis, rate, HSN/SAC, Place of Supply, and source reference. | Confirmed baseline |
| BR-215 | Preserve source tax basis at line level | On Source Load / On Save | Source-derived line must store source tax basis, tax regime, Place of Supply, and tax reference as read-only fields for traceability where available. | Confirmed baseline |
| BR-216 | Audit tax compatibility validation | On Validation / On Save | System must audit selected sources, Place of Supply, tax regime, tax grouping outcome, blocked/allowed decision, user/system actor, timestamp, and rule ID. | Confirmed baseline |
| BR-217 | Configure branch mismatch policy by document flow | On Rule Setup | The system must allow branch mismatch behavior to be configured for Purchase Order source flows and downstream child flows. Purchase Order may enforce branch/access compatibility differently from Purchase Return. | Confirmed baseline |
| BR-218 | Block branch mismatch where document flow requires same branch | On Source Selection / On Save | If the active Purchase Order flow requires source branch and current document branch to match, system must block source selection or Save when mismatch exists. | Confirmed baseline |
| BR-219 | Validate user access for source branch and document branch | On Source Selection / On Save | If branch mismatch is allowed or if sources come from different branches, user must have required access to the selected source branch and current document branch. | Confirmed baseline |
| BR-220 | Store branch mismatch as source-chain reference | On Save Success | If branch mismatch is allowed, system must store both source branch and Purchase Order branch as read-only source-chain references for audit and reporting. | Confirmed baseline |
| BR-221 | Audit branch mismatch exception | On Save Success | If branch mismatch is allowed by rule, system must audit source branch, document branch, document number, rule ID, user/system actor, and timestamp. | Confirmed baseline |
| BR-222 | Configure source line deletion policy after child impact | On Rule Setup | The system must allow source line deletion behavior to be configured by parent-child relationship. Default behavior blocks line deletion when active child impact exists and allows soft delete only after safe reversal or zero-impact validation. | Confirmed baseline |
| BR-223 | Block source line deletion when active child impact exists | On Delete Line | If a Purchase Order line has active child document impact such as received, invoiced, cancelled, closed, returned, inspected, inventory referenced, or finance referenced quantity, line deletion must be blocked by default. | Confirmed baseline |
| BR-224 | Allow soft delete only after child impact is zero/reversed | On Delete Line | Soft delete may be allowed only when child impact is cancelled, reversed, rolled back, zero-effective, and no downstream dependency exists. | Confirmed baseline |
| BR-225 | Preserve deleted line for audit when soft delete is allowed | On Soft Delete | If soft delete is allowed, the deleted line must remain stored for audit/history and must be excluded from active totals, source lookup, and downstream processing as configured. | Confirmed baseline |
| BR-226 | Recalculate totals after allowed soft delete | On Soft Delete | If a line is soft deleted after safe validation, system must recalculate parent totals, pending quantities, tax/charges where applicable, and downstream eligibility. | Confirmed baseline |
| BR-227 | Block hard delete for source-derived or child-linked lines | On Delete Line | Hard delete must be blocked for source-derived lines or any line that has child impact. Only soft delete may be allowed through configured safe path. | Confirmed baseline |
| BR-228 | Audit source line deletion attempt | On Delete Attempt / Soft Delete | System must audit deletion attempt, blocked/allowed outcome, child dependency, reversal check, deleted line details, user/system actor, timestamp, and rule ID. | Confirmed baseline |
| BR-229 | Do not close parent on unsaved child creation | On Child Add Form Open | Opening or preparing Purchase Receipt or Purchase Invoice from Purchase Order must not close the Purchase Order. Parent closure can happen only after the child document is saved and reaches configured completion/final impact stage. | Confirmed baseline |
| BR-230 | Close parent only after completed child impact | On Child Completion / Final Save | Purchase Order must be closed only when the completed/finalized child impact satisfies the configured completion condition, such as all lines fully received, fully invoiced, manually closed, or no pending eligible quantity remains. | Confirmed baseline |
| BR-231 | Reopen parent after safe child reversal or zero-impact closure | On Child Cancel / Reversal / Zero-impact Close | If a child Purchase Receipt or Purchase Invoice is cancelled, reversed, or closed with zero effective impact, the Purchase Order may be reopened or recalculated only when safe, configured, and no downstream dependency blocks reopening. | Confirmed baseline |
| BR-232 | Recalculate parent status after child closure/reversal | On Child Closure / Reversal | When child impact is cleared or reversed, the system must recalculate Purchase Order pending quantities and status based on the latest valid child impact. Parent status must not be manually forced. | Confirmed baseline |
| BR-233 | Audit parent close/reopen from child impact | On Parent Close / Reopen | System must audit child document number, child status, old parent status, new parent status, quantity impact, reopen/close reason, user/system actor, timestamp, and rule ID. | Confirmed baseline |

### 10.1.9 Parts PO source-path and operational control rules

| Rule | Business policy | Controlling outcome | Classification |
| --- | --- | --- | --- |
| BR-234 | PR Selection Policy | At publication, one PR Selection Policy must be set to Required, Optional, or Not Allowed. Required needs at least one eligible PR-derived active line on PO Save; Optional permits either eligible direct or PR-based PO; Not Allowed disables PR-source path and source injection. No unpublished or absent policy may enable runtime PO creation. | Owner-approved; technical execution separately verified |
| BR-235 | Multiple PR Selection | The independently published Multiple PR switch permits more than one eligible PR only when enabled and PR selection is permitted; else a second PR is rejected. Source document and line identity is retained separately for every sourced line. | Owner-approved; technical execution separately verified |
| BR-236 | Manual lines in PR-based PO | The independently published Manual Lines with Selected PRs switch permits manual lines alongside PR-derived lines when enabled. Manual lines must not consume or release PR quantities. When PR is Required, removal of the last active PR-derived line blocks Save, even if manual lines remain. | Owner-approved; technical execution separately verified |
| BR-237 | Branch scope for multiple PRs | PR sources in one PO must be of the same branch by default. Cross-branch PR consolidation is unavailable unless separately approved, published, and each source/destination entitlement and compatibility check succeeds. Cross-organization sourcing is not authorized. | Owner-approved; technical execution separately verified |
| BR-238 | Final supplier and mixed PR references | One final Supplier on the PO is mandatory. Different informational PR Supplier references may coexist when strict consistency is off; final supplier-item mapping and all affected source lines must revalidate if final Supplier changes. | Owner-approved; technical execution separately verified |
| BR-239 | Cancel and Manual Close entitlement | Only Procurement Manager may receive distinct Cancel and Manual Close actions, each subject to separate assignment, organization, branch, record status, affected quantity, reason, and audit checks. The role name does not automatically grant either action. | Owner-approved; technical execution separately verified |
| BR-240 | Operational financial period | At PO Save the effective Document Date and applicable source-linked financial year/period must be open and eligible. Failure blocks Save and source impact. This guard does not cause PO accounting posting. | Owner-approved; technical execution separately verified |
| BR-241 | Outbound communications | Parts PO core has no outbound notification event/channel/template/sending behavior. Document output/export is a separate controlled capability, not a notification. | Owner-approved; technical execution separately verified |
| BR-242 | Source claim and rollback | Only a successfully committed PR-derived PO quantity may affect its identified PR line. Failed, stale, repeated or rolled-back Save cannot consume a PR claim. Manual PO lines have no PR effect. | Owner-approved; technical execution separately verified |
| BR-243 | Unprocessed cancellation and source release | Cancellation may affect only eligible unprocessed commitment. A successful permitted cancellation may release the matching eligible PR claim under source/status guards; completed receipt or invoicing obligations cannot be re-released. No release occurs on failed or duplicate cancellation. | Owner-approved; technical execution separately verified |
| BR-244 | Manual Close source effect | Manual Close stops further PO downstream processing for eligible remaining quantity but does not automatically restore PR Pending demand. Any correction/reopen requires a separately approved, linked procedure. | Owner-approved; technical execution separately verified |
| BR-245 | Independent downstream obligations | Receipt and Invoice progress are distinct dimensions, not interchangeable. Canceled receipt and canceled invoice obligations are tracked separately where applicable; exact quantity-event partition/equations and precedence remain under governed reconciliation, not silently inferred from simple source formulas. | Owner-approved; technical execution separately verified |
| BR-246 | No attachment or output default privileges | No persona is pregranted attachment add/remove/view/download or PO print/export; each requires separately approved and configured activity- and field-scoped access. | Owner-approved; technical execution separately verified |
| BR-247 | Physical stock boundary | The Parts PO records procurement commitment only. It neither reserves serials/batches nor posts inventory, receipts, payable, payments, or ledger entries. The approved Parts route is Receipt-first for downstream stock inward, with one posting owner. | Owner-approved; technical execution separately verified |

### 10.2 Genuine product variations

| Variation | Condition | Changed behavior / restriction |
| --- | --- | --- |
| VAR-01 | PR Selection Required / Optional / Not Allowed | Required needs active sourced line; Optional permits direct or sourced where authorized; Not Allowed suppresses PR selection |
| VAR-02 | Multi-PR Enabled vs Disabled | One vs multiple PR source parents; source-line trace mandatory |
| VAR-03 | Manual Lines with PR Enabled vs Disabled | Manual lines may coexist only when enabled, never consume PR quantity |
| VAR-04 | Cross-branch sourcing | Blocked by default; future independently approved exception required |
| VAR-05 | Supplier mapping / reorder limit active | Extra item mapping and quantity limit validations apply |
| VAR-06 | Configured currency/tax/charge features | Commercial lookup and rate/precision behavior follow published policy |
| VAR-07 | Over-receipt exception | Downstream Receipt-owned, only if separately approved and verified; no PO stock effect |
| VAR-08 | Parts item classification | No VIN and no mandatory serial/batch capture at PO Save |

### 10.3 Configuration points

| Configuration | Allowed value / setup | Effect and invalid combination |
| --- | --- | --- |
| CFG-01 — PR Selection Policy | Required / Optional / Not Allowed — must be explicitly published | Required must have valid sourced active line on Save; Optional supports direct/source; Not Allowed bars PR source and hides/denies PR source API |
| CFG-02 — Multiple PR Selection | Enabled / Disabled (relevant only if PR selection allowed) | When disabled reject second PR, even if authorized. No cross-branch exception by enabling this alone. |
| CFG-03 — Manual Lines with Selected PRs | Enabled / Disabled (relevant only when PR-based path allowed) | Manual lines never fulfill PR Required; when off, mixing is denied |
| CFG-04 — Publish and runtime availability | Published configured Parts PO document type | Missing/inconsistent policies: block Create and Save. Branch overrides not inherited automatically. |
| CFG-05 — Supplier/product controls | Supplier-product mapping and reorder range where configured | Reject unmapped/out-of-range lines |
| CFG-06 — Financial calendar | Open year and period for PO date and source context | Required on PO Save, despite no PO journal posting |
| CFG-07 — Tax, charges, currency, rounding | Configured master and rate/tax determination | Cannot assume tax rate, rounding tolerance, exchange rate or POS grouping |
| CFG-08 — Cross-branch exception | Unavailable by default; separately published authorization required | No cross-org; source and destination access still required |
| CFG-09 — Attachment and output permissions | No default grants | Separate action, field, state and organization/branch permissions required |
| CFG-10 — Lifecycle, close/reopen and cancellation | Only verified event/status contract | No assumed auto-close, reopening or partition equation |
| CFG-11 — Document numbering and audit | Published unique series, audit policy | No official number on failed Save; protected audit trail |
| CFG-12 — PO outbound notification | Not applicable — excluded in core | No triggers, recipients, channels, templates or send implementation in PO |

## 11. Validations, Warnings and Calculations

### 11.1 Validations and user-facing responses

All blocking validations run at the action boundary and again at Save for mutable source, master, permission and lifecycle facts. A warning cannot waive a mandatory blocking validation. Error text below uses defined business language where supported; messages without approved exact copy are functional wording proposals and must be confirmed before localization.

| Validation | Trigger | User-facing response / instruction | Failure and no-side-effect requirement |
| --- | --- | --- | --- |
| VAL-01 | Published PO settings are complete | Create / Save — Parts PO is not available until its configuration is published. | No PO, number or PR impact |
| VAL-02 | PR Selection Required but no eligible sourced line | Save — Select at least one eligible Purchase Requisition line. | No PO or PR update |
| VAL-03 | PR Selection Not Allowed but PR source provided | Select / API / Save — Purchase Requisition selection is not allowed for this Purchase Order. | Reject forged/manual source IDs |
| VAL-04 | Multi-PR disabled and second PR selected | Source selection — Multiple Purchase Requisitions are not allowed for this Purchase Order. | Reject second source without clearing first |
| VAL-05 | Manual lines disabled in PR-based PO | Add line / Save — Manual lines are not allowed with selected Purchase Requisitions. | Reject source-less line |
| VAL-06 | Different source branches without authorized exception | Source selection / Save — Selected Purchase Requisitions are not eligible for this Purchase Order branch. | No source leakage |
| VAL-07 | Supplier absent or inactive | Save — Select an active, eligible Supplier. | No supplier commitment |
| VAL-08 | Supplier-product mapping invalid | Product / Supplier change / Save — Selected Product is not eligible for this Supplier. | Affected line must be corrected or removed |
| VAL-09 | PR source not eligible / zero pending | Source / Save — Purchase Requisition line has no eligible pending quantity. Refresh selection. | No source consumption |
| VAL-10 | Sourced Order Qty exceeds latest pending | Save — Ordered Quantity exceeds current eligible Purchase Requisition pending quantity. | No partial PR consumption |
| VAL-11 | Product/UOM or precision invalid | Line / Save — Select an eligible Product and UOM and enter a valid quantity precision. | No PO line committed |
| VAL-12 | Order Qty zero/negative or below processed | Line / Edit / Save — Enter an eligible positive Ordered Quantity and do not reduce below processed quantity. | Do not overwrite child history |
| VAL-13 | Source/PO changed concurrently | Save — The Purchase Order or selected Purchase Requisition has changed. Refresh and try again. | No double consumption |
| VAL-14 | Financial period/year closed | Save — Purchase Order cannot be saved in a closed or ineligible financial period. | No journal and no PR delta |
| VAL-15 | Place of Supply/currency source mismatch | Source / Save — Selected source documents have incompatible tax or currency context. | No unsupported grouping |
| VAL-16 | Rate/discount/tax/charge invalid | Line / Save — Correct the rate, discount, taxes or charges according to the active configuration. | No negative/invalid total committed |
| VAL-17 | Cancelled amount processed/unsafe | Cancel / Save — Only eligible unprocessed Purchase Order quantity can be cancelled. | No Receipt, Invoice or PR double release |
| VAL-18 | Cancel/close permission absent | Action / API — You do not have permission for this Purchase Order action. | No Manager-only bypass |
| VAL-19 | Manual Close invalid or unprocessed guard failed | Manual Close — Purchase Order is not eligible for Manual Close in its current state. | No automatic PR release |
| VAL-20 | Purchase Receipt/Invoice source not yet committed | Child Add opens or fails — No Purchase Order progress change until the child document is successfully saved. | No premature Closed status |
| VAL-21 | Attachment / print-export permission missing | Toolbar / API — You do not have permission for this action. | No download, attachment mutation or data exposure |
| VAL-22 | Duplicate request / retry | Save — Existing committed result must not be duplicated; return safe outcome or clear retry guidance. | One PO and one valid PR delta only |

### 11.2 Calculations

For exact formulas below, `active line` excludes valid soft-deleted lines. **Cancellation-related source gaps:** the simple receipt/invoice formulas do not explicitly subtract every independently cancelled obligation. They are recorded as baseline expressions only, not approved final equations for partial cancellation, child reversal or mixed closure.

| Calculation | Business value | Basis / formula from controlled behavior | Where used | Authority / qualification |
| --- | --- | --- | --- | --- |
| CAL-01 | Line Ordered Quantity | User-entered Ordered Quantity on each active, non-deleted Purchase Order line. For Purchase Requisition-derived lines, Ordered Quantity must be less than or equal to latest eligible Purchase Requisition Pending Quantity. | Line Items, supplier commitment, Purchase Requisition source quantity update, receipt eligibility, invoice eligibility, lifecycle/progress evaluation. | Baseline formula / conditional configured rule |
| CAL-02 | Line Received Quantity | Sum of quantities successfully received against the Purchase Order line through governed Purchase Receipt linkage. | Line Items, Receipt Progress Status, Pending Receipt Quantity, edit/cancel restrictions, Purchase Receipt eligibility. | Baseline formula / conditional configured rule |
| CAL-03 | Line Pending Receipt Quantity | Ordered Quantity minus Received Quantity minus Closed Receipt Quantity, where Closed Receipt Quantity is applicable. | Purchase Receipt source eligibility, receipt progress, manual close, lifecycle/status restrictions, reporting. | Contract pending: reconcile cancellation/event partition and/or status precedence |
| CAL-04 | Line Invoiced Quantity | Sum of quantities successfully invoiced against the Purchase Order line through governed Purchase Invoice linkage. | Line Items, Invoice Progress Status, Pending Invoice Quantity, commercial edit restriction, Purchase Invoice eligibility. | Baseline formula / conditional configured rule |
| CAL-05 | Line Pending Invoice Quantity | Ordered Quantity minus Invoiced Quantity minus Closed Invoice Quantity, where Closed Invoice Quantity is applicable. | Purchase Invoice source eligibility, invoice progress, commercial lock, lifecycle/status restrictions, reporting. | Contract pending: reconcile cancellation/event partition and/or status precedence |
| CAL-06 | Line Closed Quantity | Quantity closed from further downstream processing through valid manual close or lifecycle close action. | Manual close, Pending Receipt Quantity, Pending Invoice Quantity, downstream eligibility control. | Baseline formula / conditional configured rule |
| CAL-07 | Purchase Requisition Source Quantity Consumption | For Purchase Requisition-derived lines, consumed source quantity equals saved Purchase Order Ordered Quantity for the linked Purchase Requisition line. | Purchase Requisition Ordered Quantity update, Purchase Requisition Pending Quantity recalculation, source traceability, audit. | Baseline formula / conditional configured rule |
| CAL-08 | Purchase Requisition Source Pending Quantity Release | Released quantity equals reduced, removed, or cancelled Purchase Requisition-derived Purchase Order quantity before downstream receipt/invoice activity, where source release is allowed. | Purchase Requisition Pending Quantity recalculation, Purchase Order edit/cancel, source audit. | Baseline formula / conditional configured rule |
| CAL-09 | Line Gross Amount | Ordered Quantity multiplied by Rate. | Line commercial calculation, Subtotal / Gross Amount, tax basis where applicable. | Baseline formula / conditional configured rule |
| CAL-10 | Line Discount Amount | Based on configured discount method: Discount Percent applied on Line Gross Amount, or user-entered Discount Amount where allowed. | Line Amount, Line Total Amount, Total Discount. | Baseline formula / conditional configured rule |
| CAL-11 | Line Amount before Tax | Line Gross Amount minus Line Discount Amount plus applicable non-tax line charges, depending on charge configuration. | Taxable Amount, Line Total Amount, commercial validation. | Baseline formula / conditional configured rule |
| CAL-12 | Line Charges | Sum of configured line-level charges applicable to the line. | Line Amount, Line Total Amount, Total Line Charges, Total Charges. | Baseline formula / conditional configured rule |
| CAL-13 | Line Taxable Amount | Commercial taxable basis derived from Line Gross Amount, Discount, and applicable charges as per tax setup. | Tax calculation, Taxable Amount, Total Tax. | Baseline formula / conditional configured rule |
| CAL-14 | Line Tax Amount | Line Taxable Amount multiplied by applicable Tax Rate, or tax amount calculated by configured tax engine. | Line Total Amount, Total Tax, downstream invoice readiness. | Baseline formula / conditional configured rule |
| CAL-15 | Line Total Amount | Line Amount before Tax plus applicable Tax Amount plus only charges and rounding adjustments not already included in Line Amount before Tax. Exact charge inclusion and rounding sequence require the published tax/charge calculation contract; double inclusion is prohibited. | Line grid, Grand Total, supplier-facing order value, output/reporting. | Calculation contract pending — charge inclusion and rounding order |
| CAL-16 | Total Ordered Quantity | Sum of Ordered Quantity across all active, non-deleted lines. | Header summary, Index View, lifecycle/progress evaluation, reporting. | Baseline formula / conditional configured rule |
| CAL-17 | Total Received Quantity | Sum of Received Quantity across all active, non-deleted lines. | Header summary, Receipt Progress Status, reporting. | Baseline formula / conditional configured rule |
| CAL-18 | Total Pending Receipt Quantity | Sum of Pending Receipt Quantity across all active, non-deleted lines, or Total Ordered Quantity minus Total Received Quantity minus Total Closed Receipt Quantity where applicable. | Header summary, Purchase Receipt eligibility, Receipt Progress Status, reporting. | Contract pending: reconcile cancellation/event partition and/or status precedence |
| CAL-19 | Total Invoiced Quantity | Sum of Invoiced Quantity across all active, non-deleted lines. | Header summary, Invoice Progress Status, reporting. | Baseline formula / conditional configured rule |
| CAL-20 | Total Pending Invoice Quantity | Sum of Pending Invoice Quantity across all active, non-deleted lines, or Total Ordered Quantity minus Total Invoiced Quantity minus Total Closed Invoice Quantity where applicable. | Header summary, Purchase Invoice eligibility, Invoice Progress Status, reporting. | Contract pending: reconcile cancellation/event partition and/or status precedence |
| CAL-21 | Subtotal / Gross Amount | Sum of line gross amounts across all active, non-deleted lines. | Header totals, output, downstream invoice readiness. | Baseline formula / conditional configured rule |
| CAL-22 | Total Discount | Sum of applicable line-level and header-level discounts where configured. | Header totals, commercial validation, output. | Baseline formula / conditional configured rule |
| CAL-23 | Total Header Charges | Sum of configured header-level charges. | Header totals, Grand Total, output. | Baseline formula / conditional configured rule |
| CAL-24 | Total Line Charges | Sum of configured line-level charges across active, non-deleted lines. | Header totals, Grand Total, output. | Baseline formula / conditional configured rule |
| CAL-25 | Total Charges | Total Header Charges plus Total Line Charges. | Header totals, Grand Total, output. | Baseline formula / conditional configured rule |
| CAL-26 | Taxable Amount | Sum of taxable amounts from active lines and applicable configured charge/tax basis. | Tax calculation, Total Tax, output, downstream invoice readiness. | Baseline formula / conditional configured rule |
| CAL-27 | Total Tax | Sum of calculated tax amounts across active lines and applicable charges. | Header totals, output, downstream invoice readiness. | Baseline formula / conditional configured rule |
| CAL-28 | Rounding Adjustment | User-entered or system-derived rounding difference as per configured rounding rule. | Grand Total, output, commercial validation. | Baseline formula / conditional configured rule |
| CAL-29 | Grand Total | Subtotal / Gross Amount minus Total Discount plus Total Charges plus Total Tax plus/minus Rounding Adjustment, based on configured calculation sequence. | Header total, supplier-facing Purchase Order value, output, downstream invoice readiness. | Contract pending: reconcile cancellation/event partition and/or status precedence |
| CAL-30 | Base Currency Amount | Transaction currency amount multiplied by Exchange Rate, where transaction currency differs from base currency. | Reporting, finance reference, downstream invoice readiness where applicable. | Baseline formula / conditional configured rule |
| CAL-31 | Receipt Progress Status | Based on Total Received Quantity and Total Pending Receipt Quantity. Suggested logic: Not Received when Total Received Quantity is 0; Partially Received when Total Received Quantity is greater than 0 and Total Pending Receipt Quantity is greater than 0; Fully Received when Total Pending Receipt Quantity is 0 due to receipt completion. | Header progress, Index View, downstream control, reporting. | Contract pending: reconcile cancellation/event partition and/or status precedence |
| CAL-32 | Invoice Progress Status | Based on Total Invoiced Quantity and Total Pending Invoice Quantity. Suggested logic: Not Invoiced when Total Invoiced Quantity is 0; Partially Invoiced when Total Invoiced Quantity is greater than 0 and Total Pending Invoice Quantity is greater than 0; Fully Invoiced when Total Pending Invoice Quantity is 0 due to invoice completion. | Header progress, Index View, downstream control, reporting. | Contract pending: reconcile cancellation/event partition and/or status precedence |
| CAL-33 | Line Amount Recalculation after Edit | Any allowed change in Ordered Quantity, Rate, Discount, Charge, Tax basis, Currency, Exchange Rate, or Rounding Adjustment must recalculate affected line and header totals. | Add/Edit Save, commercial validation, output. | Baseline formula / conditional configured rule |
| CAL-34 | Deleted / Soft-deleted Line Exclusion | Deleted or soft-deleted lines are excluded from active quantity totals and commercial totals. | Header totals, quantity summary, reporting, downstream eligibility. | Baseline formula / conditional configured rule |
| CAL-35 | Receipt Eligibility Quantity | Pending Receipt Quantity greater than 0 on eligible lines with valid Purchase Order status and line status. | Purchase Receipt source selection and Save validation. | Baseline formula / conditional configured rule |
| CAL-36 | Invoice Eligibility Quantity | Pending Invoice Quantity greater than 0 on eligible lines with valid Purchase Order status and line status, subject to Purchase Invoice source policy. | Purchase Invoice source selection and Save validation. | Baseline formula / conditional configured rule |
| CAL-37 | No Inventory Calculation | N/A. | N/A. | Not applicable: PO does not post this ledger / stock effect |
| CAL-38 | No Accounting Posting Calculation | N/A. | N/A. | Not applicable: PO does not post this ledger / stock effect |
| CAL-39 | Reorder quantity limit validation | PO Line Ordered Quantity compared against product minimum and maximum reorder quantity where configured. | Line item Save validation | Baseline formula / conditional configured rule |
| CAL-40 | Parent status recalculation after child impact change | Latest valid child receipt/invoice impact, pending receipt quantity, pending invoice quantity, cancelled/closed quantity, and safe reversal result. | Lifecycle / Status Behavior, Downstream Impact | Contract pending: reconcile cancellation/event partition and/or status precedence |
| CAL-41 | Place of Supply compatibility | Selected source documents with different Place of Supply must be blocked by default at source selection and Save. Other tax-context differences may use document-specific approved grouping only where supported; grouping does not silently waive the different-Place-of-Supply default block. | Source selection and tax calculation | Default restriction confirmed; other tax grouping contract conditional |

**Reconciliation invariant:** receipt, invoice, cancelled-receipt, cancelled-invoice and closed quantities must not be double counted. Neither pending amount may be negative. The exact approved event identities, partition rules, and reverse/reopen arithmetic remain a separate contract before implementation acceptance.

## 12. Transaction Lifecycle, Corrections and Outputs

### 12.1 Transaction state model

| State dimension | State | Entry and permitted behavior |
| --- | --- | --- |
| Open | Active Purchase Order available for supplier-facing commitment processing. | Set automatically on first successful Save after validations pass. Open does not mean all fields are editable; editability depends on source, receipt, invoice, cancellation, close, and permission. |
| Expired | Purchase Order is no longer valid for new downstream processing. | Set when Valid Till Date or expiry rule is met and no exception applies. Read-only for normal maintenance; receipt/invoice source selection blocked unless exception exists. |
| Cancelled | Purchase Order commitment is cancelled without downstream conflict. | Set after valid cancellation passes status, receipt, invoice, source, and quantity rules. Read-only; cannot be used for receipt/invoice/inventory/payment/accounting. |
| Closed | Purchase Order is completed or operationally closed. | Set through valid manual close or approved lifecycle completion. Read-only for normal maintenance; closed quantity cannot be processed further unless exception exists. |
| Not Received | No quantity received. | Default when Total Received Quantity = 0. Receipt allowed only if status, line, pending quantity, expiry, and access rules allow. |
| Partially Received | Some quantity received and some receipt quantity pending. | Total Received Quantity > 0 and Total Pending Receipt Quantity > 0. Locks receipt-sensitive fields for affected lines. |
| Fully Received | No pending receipt quantity due to receipt completion. | Total Pending Receipt Quantity = 0 due to receipt completion. Further receipt blocked unless over-receipt/exception configured. |
| Closed for Receipt | Remaining receipt quantity closed from processing. | Valid receipt-side close/lifecycle action. Further receipt blocked for closed quantity. |
| Not Invoiced | No quantity invoiced. | Default when Total Invoiced Quantity = 0. Invoice allowed only if status, line, pending invoice quantity, source policy, expiry, and access rules allow. |
| Partially Invoiced | Some quantity invoiced and some invoice quantity pending. | Total Invoiced Quantity > 0 and Total Pending Invoice Quantity > 0. Locks invoice/commercial-sensitive fields. |
| Fully Invoiced | No pending invoice quantity due to invoice completion. | Total Pending Invoice Quantity = 0 due to invoice completion. Further invoice blocked unless exception configured. |
| Closed for Invoice | Remaining invoice quantity closed from processing. | Valid invoice-side close/lifecycle action. Further invoice blocked for closed invoice quantity. |
| Open | Active line available for permitted edit, receipt, invoice, cancellation, or close. | Valid line saved and not final/restricted. Fields editable only while downstream rules allow. |
| Partially Received | Line has receipt activity and pending receipt quantity. | Received Quantity > 0 and Pending Receipt Quantity > 0. Product, UOM, Ordered Quantity, source and receipt-sensitive fields protected. |
| Fully Received | Line receipt is complete. | Pending Receipt Quantity = 0 through Purchase Receipt linkage. Further receipt blocked unless exception. |
| Partially Invoiced | Line has invoice activity and pending invoice quantity. | Invoiced Quantity > 0 and Pending Invoice Quantity > 0. Commercial/invoice-sensitive fields protected. |
| Fully Invoiced | Line invoice is complete. | Pending Invoice Quantity = 0 through Purchase Invoice linkage. Further invoice blocked unless exception. |
| Cancelled | Line is cancelled where no downstream conflict exists. | Valid line cancellation. Read-only except audit/history; source release only where allowed. |
| Closed | Line is closed from further downstream processing. | Valid close/lifecycle action. Further receipt/invoice blocked for closed quantity. |
| Expired | Line is no longer valid due to expiry. | Document/line expiry rule applies. Further receipt/invoice blocked unless exception. |

### 12.1.1 Transition matrix

| From state | Trigger / condition | To state / progress | Committed business effect / restriction |
| --- | --- | --- | --- |
| Unsaved form | First successful Save | Open | Create backend record, generate number, save header/lines, capture supplier snapshot, calculate totals, create source linkage/update where applicable, and audit. |
| Open | Valid Purchase Receipt linkage | Open + Partially/Fully Received progress | Update Received Quantity, Pending Receipt Quantity, references, progress, and audit. |
| Open | Valid Purchase Invoice linkage | Open + Partially/Fully Invoiced progress | Update Invoiced Quantity, Pending Invoice Quantity, references, progress, and audit. |
| Open | Valid document cancellation | Cancelled | Set Cancelled, release eligible source quantity where allowed, block future downstream processing, audit. |
| Open | Valid line cancellation | Open with cancelled line or Cancelled if all lines cancelled | Cancel eligible quantity, recalculate quantities, release source quantity where allowed, audit. |
| Open | Valid manual close | Closed | Capture close reason, close eligible quantity, block downstream processing for closed quantity, audit. |
| Open | Expiry condition reached | Expired | Block normal edit and downstream source selection unless exception exists. |
| Partially Received | Additional receipt | Partially or Fully Received progress | Refresh receipt progress only; do not update invoice progress. |
| Partially Invoiced | Additional invoice | Partially or Fully Invoiced progress | Refresh invoice progress only; do not update receipt progress. |
| Fully Received + Fully Invoiced | Separately approved and published completion predicate passes | Closed, only when the predicate is active | Do not infer auto-close merely from two progress labels; if no completion policy is published, retain the current controlled lifecycle state pending authorized close. |
| Expired / Cancelled / Closed | Edit/downstream attempt | Same final status | Block action except allowed view/output/attachments/audit. |
| Open / Partially Processed | Child Purchase Receipt / Purchase Invoice add form is opened but not saved | No status change | Parent Purchase Order must not close merely because a child form is opened. Closure requires saved and completed/finalized child impact. |
| Open / Partially Processed | Committed child effect and separately published PO completion predicate passes | Closed / completed only under that predicate | Update independent progress from committed child data; do not automatically close on an unevaluated or unpublished completion condition. |
| Closed / completed state | Committed child reversal/zero-effective impact, plus separately approved safe-reopen eligibility | Recomputed status only if authorized and safe | Recalculate dependent progress after a verified reversal; automatic reopening is not active without its separate configuration and event contract. |

**Implementation gate:** Automatic closure, safe reopen, full/partial cancellation release and mixed-status precedence are not activated merely by their appearance in this transition table. Exact child-event identity, quantity partition and lifecycle priority must be approved and verified before enabling those transitions.

**Status consistency:** Document Status, Receipt Progress and Invoice Progress are separate. Child Add/preview is not a committed change. Cancellation/closure with partial downstream history, safe reversal and mixed completed/expired states require approved predicate precedence; do not infer from simple status labels alone.

### 12.2 Generated documents, printing and sharing

Only a saved and properly authorized PO may be printed/downloaded/exported as official Purchase Order output. Supplier snapshot and approved source references may appear where permitted. Draft/unsaved and rolled-back records must not produce official PO documents. **No runtime persona currently receives output/export permission by default.** Status and separate Receipt/Invoice progress must be labelled accurately; PO output is never a Receipt, Invoice or accounting voucher.

### 12.3 Attachments and supporting evidence

Attachment references may be included only if attachment capability and **specific actor permissions** are separately approved, assigned and published. Add/remove actions are blocked in protected downstream/final states, enforce file access/type/size where configured, and audit changes. No attachment rights are inferred from Create, Edit or View permissions.

## 13. Business Effects, Downstream Handoffs and Integrations

### 13.1 Business effects

| Business object / effect | When committed | What the Parts PO changes | What it does not change |
| --- | --- | --- | --- |
| Parts PO header/lines | First successful Save or permitted edit | Creates/updates supplier commitment, line status and commercial totals | No inventory, payment, payable or journal posting |
| Parts PR lines | Only successful sourced PO commit/update/safe eligible cancel | Source-linked ordered/pending commitment, exact line trace | Manual lines no effect; failed Save no effect |
| Supplier snapshot | Successful PO Save | Captures Supplier at commitment time | Never retroactively changes historic snapshot on Supplier Master edit |
| Receipt progress | Successful governed Purchase Receipt effect | Read-only Received/Pending Receipt/progress and reference | PO UI cannot directly receive/stock inward |
| Invoice progress | Successful governed Purchase Invoice effect | Read-only Invoiced/Pending Invoice/progress and reference | PO UI cannot directly invoice or post payable |
| Document status and audit | Eligible committed lifecycle action or valid system evaluation | Records Open, Expired, Cancelled or Closed and audit history | Opening child form cannot auto-close |
| Financial calendar | Read-only Save check | Validates open applicable year and period | Does not itself post Finance journal |
| Notifications | Never for Parts PO core | No outbound event or message | No recipient/channel/content assumption |

### 13.2 Business event register

| Business event | Business condition and producer | Consumer / data purpose | Commit and failure boundary |
| --- | --- | --- | --- |
| EVT-01 — PO committed | Successfully saved PO | PO catalogue, PR lineage and audit | Emit/record only after successful atomic commit; no notification send |
| EVT-02 — PR commitment updated | Committed sourced PO line quantity | Approved PR demand status/pending | Never on source selection, manual line or failed Save |
| EVT-03 — PO cancellation committed | Approved eligible unprocessed cancellation | PO status/history, valid PR release path | No duplicate source release; requires exact downstream partition |
| EVT-04 — PO Manual Close committed | Authorized eligible close | PO controlled remaining commitment | No automatic PR source release |
| EVT-05 — Downstream receipt applied | Governed committed Receipt | Receipt progress only, source eligibility | No PO stock posting |
| EVT-06 — Downstream invoice applied | Governed committed Invoice | Invoice progress only, subject to precedence | No PO payable posting |
| EVT-07 — PO expiry evaluated | Effective business date & validity rules | PO source restriction and status | No unapproved period-based reactivation |

### 13.3 External / inter-module integrations

| Integration | Contract data or business operation | Current readiness |
| --- | --- | --- |
| INT-01 — Parts PR | Document and line identity; atomic ordered/remaining source quantity | Business behavior confirmed; transaction/API concurrency and cancel release proof pending |
| INT-02 — Supplier and Supplier-Product | Active final Supplier; mapped Parts Product/UOM; immutable snapshot | Source fields confirmed; implementation/schema not independently verified |
| INT-03 — Tax/Currency/Charge | Eligible tax region/Place of Supply, rate/rounding, commercial totals | Conditional source behavior; tax rate/provider schema not assumed |
| INT-04 — Financial Calendar | Open financial year/period guard at PO Save | Owner approved; technical lookup/transaction boundary needs integration verification |
| INT-05 — Purchase Receipt | Eligible PO lines and separate receipt quantity/status outcomes | Receipt-first stock-in owner approved downstream; actual contract pending |
| INT-06 — Purchase Invoice | Eligible PO/Receipt source precedence, independent invoice progression | Receipt precedence policy retained; actual API/posting pending |
| INT-07 — Audit / RBAC / document service | Scoped permissions, document number, history and permitted output | Platform mechanics separately governed; no implicit attachment/export grants |
| INT-08 — API/Import | Same field, source, version and permission checks as UI | No payload or service authentication assumed; requires contract tests |

## 14. Notifications and Communications

**Not applicable to Parts PO core.** PO creation, edit, cancellation, Manual Close, expiry and downstream progress do **not** trigger outbound email, SMS, WhatsApp, app push or other automated notification through this FPD. No recipient, channel, template, scheduling, retry or provider contract is introduced. A future notification feature would require a separately approved specification and versioned amendment.

### 14.1 Notification matrix

| PO business condition | Outbound notification result | Reason |
| --- | --- | --- |
| PO committed / changed / cancelled / closed / expired | No outbound message | Current PO notification policy excludes notifications |
| Receipt / Invoice progress update | No outbound PO message | Governed downstream documents own their distinct effects |
| Print / export requested | Not a notification | Requires separate explicit output/export permission |

### 14.2 Delivery and content details

Not applicable: no channel-, message-, recipient- or event-specific outbound communications are enabled for Parts PO.

## 15. Exceptions, Recovery, Concurrency and Audit

| Exception / risk | Trigger | Required outcome and next action | Integrity / audit |
| --- | --- | --- | --- |
| Stale PR pending | PR changed after selection | Reject and refresh current eligible source; no PO commit or PR delta | Preserve source version and denied attempt |
| Simultaneous PO claims | Two Buyers consume same PR pending line | Only valid concurrency-controlled commits permitted; excess second attempt blocked | No duplicate demand consumption |
| Supplier changed with invalid mapped line | Final supplier updated | Revalidate all lines; correct/remove invalid ones before Save | No stale Supplier/Product commitment |
| Partial Save failure | PO record/source effect/audit cannot all commit | Rollback business transaction and safe retry | No committed PO or PR delta; number-series allocation/gaps require the numbering contract; failed attempt audit as supported |
| Duplicate user submit/API retry | Same attempted request retried | Do not create duplicate PO or PR consumption | Use available idempotency/uniqueness control; exact request key technical contract pending |
| Multi-PR branch conflict | Selected PR from other branch | Deny unless separate configured exception and all entitlements are valid | No unauthorized source exposure |
| Cancelled/Closed/Expired edit | Actor attempts normal maintenance | Deny except separately authorized read-only access or controlled exception | Protected status/audit preserved |
| Cancel/close unprocessed quantity ambiguous | Receipt or Invoice commitments overlap candidate unprocessed amount | Block irreversible action until approved quantity/event partition yields safe amount | No duplicate release, no negative balances |
| Closed PR source release | PO cancel would restore a closed PR demand | Block ordinary release; require approved linked correction/reopen path | Preserve PR history and reason |
| Child form opened then abandoned | Receipt/Invoice Add without committed Save | No change to PO progress/status; no premature closure | No child references or phantom effects |
| Child reversal or zero-impact close | Committed downstream reversal changes effective balances | Recalculate only through approved safe reopen/closure contract | Audit original and reversal, never double count |
| Financial period closed | PO Save to closed year/period | Reject with no commitment or source impact | Audit denied attempt without financial posting |
| Output/attachment action denied | Actor has no separately assigned right | No file exposed or changed; no official output | Protected field/redaction and access log |

**Business audit trail:** Record meaningful before/after supplier, source PR and line provenance, user, organization, branch, document/line status, date/time, quantity, commercial totals, cancellation/close reason, downstream child references, attachment/output activity where separately authorized, failed/stale/duplicate attempt and correction history as permitted by the audit platform. Audit review is read-only.
**Operational owner of reconciliation:** Business/technical owner of the affected PR–PO–Receipt/Invoice integration must resolve failed or ambiguous state; no automatic quantity repair is specified here.

## 16. Functional Requirements and Acceptance Criteria

### 16.1 Functional requirements

| Requirement | Product obligation | Condition / trigger | Observable outcome / restriction | References | Acceptance scenarios |
| --- | --- | --- | --- | --- | --- |
| FR-01 | Enforce published Parts PO PR Selection Required/Optional/Not Allowed and fail closed | Create / Save | Reject path violations; no unpublished settings | ST-01, ST-02, BR-234 | AC-003, AC-012, AC-114–AC-116, AC-135 |
| FR-02 | Enforce scoped action/record/line permissions including separate Manager Cancel/Close | All UI/API actions | Deny unprovisioned, cross-org/branch and status-ineligible acts | ST-01, ST-11–12, BR-239 | AC-124–AC-127 |
| FR-03 | Select one or several eligible PRs under multi-source and branch rules | PR selection and final Save | Preserve exact PR/line identity and permitted current pending | ST-03, BR-235, BR-237 | AC-011, AC-016, AC-117–AC-120 |
| FR-04 | Permit direct and manually originated lines only under published switches | Add line / Save | Manual line has no PR consumption; Required cannot be bypassed | ST-04, BR-236 | AC-027, AC-121–AC-123 |
| FR-05 | Resolve one final Supplier and revalidate all source/manual lines after change | Supplier selection/change | Block ineligible Supplier or mapped Product | ST-05, BR-238 | AC-021, AC-129 |
| FR-06 | Validate Products, UOM, order qty, commercial tax, charges, delivery and totals | Line entry / Save | No invalid supplier-facing commitment | ST-06, Section 11 | AC-030–AC-049 |
| FR-07 | Validate open financial year/period and branch/record security | PO Save | Block closed period and unauthorized branch | ST-07, BR-240 | AC-128 |
| FR-08 | Commit PO, number, source deltas and audit atomically | First Save / retry | One PO, exactly-once valid PR consumption, no impact on failure | ST-08, BR-242 | AC-025, AC-092, AC-130 |
| FR-09 | Permit only status/field/line-safe PO edits | Edit / line delete | Protect downstream and historical source identity | ST-09, Section 12 | AC-050–AC-064 |
| FR-10 | Enforce Manager-only safe cancellation and distinct Manual Close | Cancel / Close | No processed release; no auto-PR release on close | ST-11, ST-12, BR-239, BR-243–244 | AC-124–AC-127 |
| FR-11 | Expose independent Receipt/Invoice pending and status after child commit | Downstream effect | No child Add preview impact; no PO stock/ledger posting | ST-10, BR-245, Section 13 | AC-080, AC-081, AC-132 |
| FR-12 | Evaluate Open/Expired/Cancelled/Closed lifecycle and safe recovery | Effective date / committed action | No premature close/reopen; exact mixed-state precedence staged | ST-13, Section 12 | AC-070–AC-083 |
| FR-13 | Apply no-default attachment or output/export permissions | Toolbar / import | No unauthorized file attachment/output | BR-246, Section 12 | AC-084–AC-089, AC-136–AC-137 |
| FR-14 | Do not emit outbound PO notifications | All business actions | No PO email/SMS/WhatsApp/push message | BR-241, Section 14 | AC-131 |
| FR-15 | Provide searchable scoped saved PO catalogue and safe quick links | Catalogue / navigation | Only committed accessible data; link does not commit a child record | Section 9 | AC-002, AC-075 |
| FR-16 | Provide consistent UI/API/import validation and audit | Service/UI writes | No field/permission/source bypass, duplicate commit or silent repair | Section 15 | AC-090–AC-096, AC-130 |

### 16.2 Acceptance criteria

The following cases are written as observable business checks, not executed QA results. Additional cases with **acceptance predicate pending** identify precise points that require governing formula/role/interface agreement before implementation acceptance.

| Acceptance criterion | Given — business precondition | When — business action | Then — observable expected outcome | Readiness |
| --- | --- | --- | --- | --- |
| AC-001 | Purchase Order setup and relevant configuration are available. | Create direct Purchase Order with valid Supplier, Product, UOM, Ordered Quantity, commercial values, and save. | One numbered Open PO committed with correct Supplier, lines/totals and audit; no stock, invoice or ledger effect. | Documented expected result; implementation execution not verified |
| AC-002 | Purchase Order setup and relevant configuration are available. | Exit Add Purchase Order after entering unsaved data. | Unsaved form is discarded; no numbered PO, PR consumption or supplier commitment. | Documented expected result; implementation execution not verified |
| AC-003 | Purchase Order setup and relevant configuration are available. | Attempt direct Purchase Order when direct creation is disabled. | Direct creation is rejected by the published selection policy or scoped permission; no PO. | Documented expected result; implementation execution not verified |
| AC-004 | Purchase Order setup and relevant configuration are available. | Save Purchase Order without Supplier. | Save blocked: Supplier is mandatory; no PO. | Documented expected result; implementation execution not verified |
| AC-005 | Purchase Order setup and relevant configuration are available. | Save Purchase Order with active Supplier and capture supplier snapshot. | Committed Supplier snapshot retained with the PO; no hidden master lookup mutation. | Documented expected result; implementation execution not verified |
| AC-006 | Purchase Order setup and relevant configuration are available. | Open or print saved Purchase Order after Supplier Master is changed. | Output/view shows stored Supplier snapshot; later Supplier Master changes do not rewrite historical PO. | Documented expected result; implementation execution not verified |
| AC-007 | Purchase Order setup and relevant configuration are available. | Select mapped active Product when supplier-product mapping is active. | Only active supplier-mapped eligible Products offered/accepted. | Documented expected result; implementation execution not verified |
| AC-008 | Purchase Order setup and relevant configuration are available. | Select unmapped Product when supplier-product mapping is active. | Unmapped Product selection/Save blocked while mapping is enabled. | Documented expected result; implementation execution not verified |
| AC-009 | Purchase Order setup and relevant configuration are available. | Attempt product selection when Supplier has no active mapped products. | Ineligible/no mapped products are not selectable; informative no-results state. | Documented expected result; implementation execution not verified |
| AC-010 | Purchase Order setup and relevant configuration are available. | Select active Product when supplier-product mapping is not configured. | Active eligible Product accepted when supplier mapping is not configured, subject to other guards. | Documented expected result; implementation execution not verified |
| AC-011 | Purchase Order setup and relevant configuration are available. | Create Purchase Order from eligible Purchase Requisition. | Eligible PR source/line retained and PR quantity updates only after committed Save. | Documented expected result; implementation execution not verified |
| AC-012 | Purchase Order setup and relevant configuration are available. | Attempt Purchase Requisition-based creation when disabled. | PR sourcing denied when published policy is Not Allowed. | Documented expected result; implementation execution not verified |
| AC-013 | Purchase Order setup and relevant configuration are available. | Select Purchase Requisition with no eligible pending quantity. | Zero-pending PR not eligible/selectable; no PR consumption. | Documented expected result; implementation execution not verified |
| AC-014 | Purchase Order setup and relevant configuration are available. | Select cancelled, expired, closed, or zero-pending Purchase Requisition line. | Cancelled/Expired/Closed/zero-pending line blocked from source selection. | Documented expected result; implementation execution not verified |
| AC-015 | Purchase Order setup and relevant configuration are available. | View ineligible Purchase Requisition lines as read-only where configured. | Ineligible lines, if displayed, remain read-only and cannot contribute PO order quantity. | Documented expected result; implementation execution not verified |
| AC-016 | Purchase Order setup and relevant configuration are available. | Select multiple compatible Purchase Requisitions and save. | Compatible PRs may be combined only under Multi-PR enabled and same-branch source rule; each linked line traced. | Documented expected result; implementation execution not verified |
| AC-017 | Purchase Order setup and relevant configuration are available. | Attempt multi-Purchase Requisition selection when disabled. | Second PR is blocked when Multi-PR disabled; first source unchanged. | Documented expected result; implementation execution not verified |
| AC-018 | Purchase Order setup and relevant configuration are available. | Select Purchase Requisitions with different supplier references where consistency is not mandatory. | Different informational PR Supplier references may coexist with one valid final Supplier, unless strict mode active. | Documented expected result; implementation execution not verified |
| AC-019 | Purchase Order setup and relevant configuration are available. | Select conflicting supplier references where supplier consistency is mandatory. | Strict supplier consistency blocks incompatible selected sources when the mode is enabled. | Documented expected result; implementation execution not verified |
| AC-020 | Purchase Order setup and relevant configuration are available. | Save source-based Purchase Order without Supplier. | Final Supplier remains mandatory even when PRs carry informational suppliers. | Documented expected result; implementation execution not verified |
| AC-021 | Purchase Order setup and relevant configuration are available. | Change Supplier after Purchase Requisition-derived lines are loaded. | Supplier change revalidates all source/manual lines; invalid combos cannot Save. | Documented expected result; implementation execution not verified |
| AC-022 | Purchase Order setup and relevant configuration are available. | Partially convert Purchase Requisition pending quantity. | Only successfully ordered portion consumes PR demand; remainder stays eligible. | Documented expected result; implementation execution not verified |
| AC-023 | Purchase Order setup and relevant configuration are available. | Enter Ordered Quantity greater than source Pending Quantity. | Sourced Order Qty over current PR pending blocked; no PO/PR effect. | Documented expected result; implementation execution not verified |
| AC-024 | Purchase Order setup and relevant configuration are available. | Fully convert Purchase Requisition source line. | Fully converted source line has no further eligible pending for duplicate PO claims. | Documented expected result; implementation execution not verified |
| AC-025 | Purchase Order setup and relevant configuration are available. | Save after source Purchase Requisition changed by another user. | Concurrent changed PR version blocks stale Save; refresh required. | Documented expected result; implementation execution not verified |
| AC-026 | Purchase Order setup and relevant configuration are available. | Save after source Purchase Requisition becomes ineligible. | Source PR becoming ineligible blocks Save without PR impact. | Documented expected result; implementation execution not verified |
| AC-027 | Purchase Order setup and relevant configuration are available. | Remove all source lines before first Save with valid manual line remaining. | With PR Optional and valid manual-only lines, Save proceeds as Direct after source removal if direct permission exists; not under PR Required. | Documented expected result; implementation execution not verified |
| AC-028 | Purchase Order setup and relevant configuration are available. | Remove all source lines before first Save without valid manual line. | No active eligible lines means Save blocked; no number or source update. | Documented expected result; implementation execution not verified |
| AC-029 | Purchase Order setup and relevant configuration are available. | Remove saved source-derived lines where manual lines remain. | Saved sourced-line removal needs eligible soft-delete/source-release guards; blocked if any downstream impact. | Documented expected result; implementation execution not verified |
| AC-030 | Purchase Order setup and relevant configuration are available. | Save Purchase Order with no active lines. | Save without active lines blocked. | Documented expected result; implementation execution not verified |
| AC-031 | Purchase Order setup and relevant configuration are available. | Save line without Product. | Line lacking Product blocked. | Documented expected result; implementation execution not verified |
| AC-032 | Purchase Order setup and relevant configuration are available. | Save line without UOM. | Line lacking UOM blocked. | Documented expected result; implementation execution not verified |
| AC-033 | Purchase Order setup and relevant configuration are available. | Save line with UOM not mapped to Product. | UOM not mapped to Product blocked. | Documented expected result; implementation execution not verified |
| AC-034 | Purchase Order setup and relevant configuration are available. | Save line with zero or negative Ordered Quantity. | Zero/negative Order Qty blocked. | Documented expected result; implementation execution not verified |
| AC-035 | Purchase Order setup and relevant configuration are available. | Save Ordered Quantity with invalid UOM precision. | Unsupported UOM decimal precision blocked. | Documented expected result; implementation execution not verified |
| AC-036 | Purchase Order setup and relevant configuration are available. | Save duplicate Product/UOM/source-line combination where blocked. | Duplicate disallowed Product/UOM/source-line combination blocked according to configured uniqueness. | Documented expected result; implementation execution not verified |
| AC-037 | Purchase Order setup and relevant configuration are available. | Save commercial line without Rate where required. | Mandatory Rate absent blocks Save. | Documented expected result; implementation execution not verified |
| AC-038 | Purchase Order setup and relevant configuration are available. | Save negative Rate. | Negative Rate blocks Save. | Documented expected result; implementation execution not verified |
| AC-039 | Purchase Order setup and relevant configuration are available. | Save discount exceeding allowed limit or creating negative amount. | Discount over approved limit or resulting negative amount blocks Save. | Documented expected result; implementation execution not verified |
| AC-040 | Purchase Order setup and relevant configuration are available. | Save with invalid charge setup. | Invalid charge setup blocks Save. | Documented expected result; implementation execution not verified |
| AC-041 | Purchase Order setup and relevant configuration are available. | Save without mandatory Tax Region. | Mandatory Tax Region absent blocks Save. | Documented expected result; implementation execution not verified |
| AC-042 | Purchase Order setup and relevant configuration are available. | Attempt manual tax override when not configured. | Manual tax override denied unless specifically configured. | Documented expected result; implementation execution not verified |
| AC-043 | Purchase Order setup and relevant configuration are available. | Save commercial Purchase Order without Currency. | Currency required when configured; missing value blocks Save. | Documented expected result; implementation execution not verified |
| AC-044 | Purchase Order setup and relevant configuration are available. | Save foreign currency Purchase Order without required Exchange Rate. | Foreign currency without valid Exchange Rate blocks Save. | Documented expected result; implementation execution not verified |
| AC-045 | Purchase Order setup and relevant configuration are available. | Combine Purchase Requisition sources with incompatible currencies. | Incompatible PR currencies cannot be grouped. | Documented expected result; implementation execution not verified |
| AC-046 | Purchase Order setup and relevant configuration are available. | Save Rounding Adjustment outside configured limit. | Rounding outside effective configured tolerance blocks Save. | Documented expected result; implementation execution not verified |
| AC-047 | Purchase Order setup and relevant configuration are available. | Save where Grand Total becomes negative. | Negative Grand Total blocks Save. | Documented expected result; implementation execution not verified |
| AC-048 | Purchase Order setup and relevant configuration are available. | Save without mandatory Delivery Location. | Mandatory Delivery Location absent blocks Save. | Documented expected result; implementation execution not verified |
| AC-049 | Purchase Order setup and relevant configuration are available. | Save invalid Expected Delivery Date. | Expected Delivery Date violating date/term policy blocks Save. | Documented expected result; implementation execution not verified |
| AC-050 | Purchase Order setup and relevant configuration are available. | Edit Open Purchase Order before receipt/invoice activity. | Editable Open PO field may update only while no applicable downstream/status lock exists; audit change. | Documented expected result; implementation execution not verified |
| AC-051 | Purchase Order setup and relevant configuration are available. | Change Product after receipt activity exists. | Product change blocked after linked Receipt impact. | Documented expected result; implementation execution not verified |
| AC-052 | Purchase Order setup and relevant configuration are available. | Change Product after invoice activity exists. | Product change blocked after linked Invoice impact. | Documented expected result; implementation execution not verified |
| AC-053 | Purchase Order setup and relevant configuration are available. | Change UOM after receipt activity exists. | UOM change blocked after Receipt impact. | Documented expected result; implementation execution not verified |
| AC-054 | Purchase Order setup and relevant configuration are available. | Change UOM after invoice activity exists. | UOM change blocked after Invoice impact. | Documented expected result; implementation execution not verified |
| AC-055 | Purchase Order setup and relevant configuration are available. | Reduce Ordered Quantity below Received Quantity. | Order Qty cannot be reduced below committed Received Qty. | Documented expected result; implementation execution not verified |
| AC-056 | Purchase Order setup and relevant configuration are available. | Reduce Ordered Quantity below Invoiced Quantity. | Order Qty cannot be reduced below committed Invoiced Qty. | Documented expected result; implementation execution not verified |
| AC-057 | Purchase Order setup and relevant configuration are available. | Reduce Ordered Quantity below already processed quantity. | Reduction below greatest governed processed commitment is blocked; exact canceled obligation partition pending. | Contract-specific exact oracle pending |
| AC-058 | Purchase Order setup and relevant configuration are available. | Manually edit Received Quantity. | Received Qty is read-only and only committed Receipt updates it. | Documented expected result; implementation execution not verified |
| AC-059 | Purchase Order setup and relevant configuration are available. | Manually edit Invoiced Quantity. | Invoiced Qty is read-only and only committed Invoice updates it. | Documented expected result; implementation execution not verified |
| AC-060 | Purchase Order setup and relevant configuration are available. | Edit commercial values after invoice activity exists. | Commercial changes blocked after invoice-sensitive lock. | Documented expected result; implementation execution not verified |
| AC-061 | Purchase Order setup and relevant configuration are available. | Edit receipt-sensitive delivery details after receipt activity exists. | Receipt-sensitive delivery changes blocked after receipt-sensitive lock. | Documented expected result; implementation execution not verified |
| AC-062 | Purchase Order setup and relevant configuration are available. | Delete eligible saved line with reason before downstream activity. | Eligible line removal is soft-deleted with reason/audit and safe PR release only after committed update. | Documented expected result; implementation execution not verified |
| AC-063 | Purchase Order setup and relevant configuration are available. | Physically delete line with receipt or invoice reference. | Line with Receipt or Invoice references cannot be hard-deleted. | Documented expected result; implementation execution not verified |
| AC-064 | Purchase Order setup and relevant configuration are available. | Restore soft-deleted line. | Restoring a soft-deleted line requires separately approved eligible action, not unrestricted edit. | Contract-specific exact oracle pending |
| AC-065 | Purchase Order setup and relevant configuration are available. | Cancel eligible Purchase Order or line quantity. | Only safe unprocessed eligible cancellation commits; source release only under exact PR guard. | Documented expected result; implementation execution not verified |
| AC-066 | Purchase Order setup and relevant configuration are available. | Cancel received quantity. | Received quantity cannot be cancelled through PO cancellation. | Documented expected result; implementation execution not verified |
| AC-067 | Purchase Order setup and relevant configuration are available. | Cancel invoiced quantity. | Invoiced quantity cannot be cancelled through PO cancellation. | Documented expected result; implementation execution not verified |
| AC-068 | Purchase Order setup and relevant configuration are available. | Cancel quantity greater than eligible unprocessed quantity. | Cancellation above eligible unprocessed remainder rejected. | Documented expected result; implementation execution not verified |
| AC-069 | Purchase Order setup and relevant configuration are available. | Cancel without mandatory reason. | Cancellation requiring reason is blocked when absent. | Documented expected result; implementation execution not verified |
| AC-070 | Purchase Order setup and relevant configuration are available. | Manually close eligible remaining quantity with reason. | Eligible Manual Close by Manager records required governed reason and blocks further commitment; no automatic PR release. | Documented expected result; implementation execution not verified |
| AC-071 | Purchase Order setup and relevant configuration are available. | Attempt manual close when current state is not eligible. | Ineligible Manual Close rejected and no balance modified. | Documented expected result; implementation execution not verified |
| AC-072 | Purchase Order setup and relevant configuration are available. | Evaluate Purchase Order expiry condition. | PO becomes Expired only when effective expiry condition and approved precedence hold. | Contract-specific exact oracle pending |
| AC-073 | Purchase Order setup and relevant configuration are available. | Create Purchase Receipt from Expired Purchase Order. | Expired PO is not eligible for new Receipt without approved exception. | Documented expected result; implementation execution not verified |
| AC-074 | Purchase Order setup and relevant configuration are available. | Create Purchase Invoice from Expired Purchase Order. | Expired PO is not eligible for new Invoice without approved exception. | Documented expected result; implementation execution not verified |
| AC-075 | Purchase Order setup and relevant configuration are available. | Create Purchase Receipt from eligible PO line with Pending Receipt Quantity. | Eligible pending Receipt source exposed; no Receipt committed until child Save. | Documented expected result; implementation execution not verified |
| AC-076 | Purchase Order setup and relevant configuration are available. | Save Purchase Receipt after Purchase Order source changes. | Receipt Save against stale/changed PO source is rejected with no PO progress increment. | Documented expected result; implementation execution not verified |
| AC-077 | Purchase Order setup and relevant configuration are available. | Create Purchase Invoice from eligible PO line with Pending Invoice Quantity. | Eligible pending Invoice source exposed subject to Invoice source precedence. | Documented expected result; implementation execution not verified |
| AC-078 | Purchase Order setup and relevant configuration are available. | Create Purchase Invoice directly from PO when receipt-based invoicing is required. | Direct PO Invoice source blocked where eligible Receipt-first Invoice source is required. | Documented expected result; implementation execution not verified |
| AC-079 | Purchase Order setup and relevant configuration are available. | Save Purchase Invoice after Purchase Order source changes. | Invoice Save against stale PO source rejected; no PO invoice increment. | Documented expected result; implementation execution not verified |
| AC-080 | Purchase Order setup and relevant configuration are available. | Refresh Purchase Order after Purchase Receipt posting. | After committed Receipt the PO receipt-only progress refreshes; invoice progress remains distinct. | Documented expected result; implementation execution not verified |
| AC-081 | Purchase Order setup and relevant configuration are available. | Refresh Purchase Order after Purchase Invoice posting. | After committed Invoice the PO invoice-only progress refreshes; receipt progress remains distinct. | Documented expected result; implementation execution not verified |
| AC-082 | Purchase Order setup and relevant configuration are available. | Attempt additional Purchase Receipt when Pending Receipt Quantity is zero. | No additional Receipt on zero eligible pending quantity without approved exception. | Documented expected result; implementation execution not verified |
| AC-083 | Purchase Order setup and relevant configuration are available. | Attempt additional Purchase Invoice when Pending Invoice Quantity is zero. | No additional Invoice on zero eligible pending quantity. | Documented expected result; implementation execution not verified |
| AC-084 | Purchase Order setup and relevant configuration are available. | Add or remove attachment while Purchase Order is editable. | Attachment Add/Remove blocked by default until separate right assigned; if assigned and editable, audited. | Documented expected result; implementation execution not verified |
| AC-085 | Purchase Order setup and relevant configuration are available. | Add/remove attachment after downstream activity or non-editable status. | Attachment maintenance blocked after protected downstream or final state. | Documented expected result; implementation execution not verified |
| AC-086 | Purchase Order setup and relevant configuration are available. | Print or export saved Purchase Order with permission. | Printing/export requires explicit permission; absence means denied (no default role grant). | Documented expected result; implementation execution not verified |
| AC-087 | Purchase Order setup and relevant configuration are available. | Print/export unsaved Purchase Order as official output. | Official print/export of unsaved PO denied. | Documented expected result; implementation execution not verified |
| AC-088 | Purchase Order setup and relevant configuration are available. | Export without permission. | Export without assigned permission denied. | Documented expected result; implementation execution not verified |
| AC-089 | Purchase Order setup and relevant configuration are available. | Export with field-level security restrictions. | Allowed export respects organization/field-security masking. | Documented expected result; implementation execution not verified |
| AC-090 | Purchase Order setup and relevant configuration are available. | Create/update Purchase Order through valid API/import payload. | API/import applies identical validations and scoped permissions as UI. | Documented expected result; implementation execution not verified |
| AC-091 | Purchase Order setup and relevant configuration are available. | API/import attempts to overwrite system-derived fields. | API/import cannot overwrite system-derived/source/progress fields. | Documented expected result; implementation execution not verified |
| AC-092 | Purchase Order setup and relevant configuration are available. | Submit duplicate Save click, retry, or duplicate API request. | Duplicate Save/API retry cannot duplicate PO or source PR consumption. | Documented expected result; implementation execution not verified |
| AC-093 | Purchase Order setup and relevant configuration are available. | Save after another user updates Purchase Order. | Stale PO header version blocks Save; request refresh. | Documented expected result; implementation execution not verified |
| AC-094 | Purchase Order setup and relevant configuration are available. | Save after another user updates Purchase Order line. | Stale PO line version blocks Save; request refresh. | Documented expected result; implementation execution not verified |
| AC-095 | Purchase Order setup and relevant configuration are available. | Purchase Order Save fails after source quantity update begins. | Failure after source update begins must rollback PO and PR effects. | Documented expected result; implementation execution not verified |
| AC-096 | Purchase Order setup and relevant configuration are available. | Source quantity release fails during line removal/reduction/cancellation. | Failed eligible PR source release cannot partially commit a PO reduction/cancellation. | Documented expected result; implementation execution not verified |
| AC-097 | Purchase Order setup and relevant configuration are available. | Attempt direct goods receipt or stock posting from PO core outside approved flow. | PO cannot itself post physical Receipt/stock transaction outside approved Receipt flow. | Documented expected result; implementation execution not verified |
| AC-098 | Purchase Order setup and relevant configuration are available. | Attempt payable, payment, settlement, ledger posting, or accounting entry from PO core. | PO cannot directly post payable, payment, settlement, journal or accounting entry. | Documented expected result; implementation execution not verified |
| AC-099 | Purchase Order setup and relevant configuration are available. | Open Cancelled Purchase Order and attempt restricted action. | Cancelled PO view-only; restricted Create/Edit/Receipt/Invoice actions blocked. | Documented expected result; implementation execution not verified |
| AC-100 | Purchase Order setup and relevant configuration are available. | Open Closed Purchase Order and attempt restricted action. | Closed PO view-only; restricted Create/Edit/Receipt/Invoice actions blocked. | Documented expected result; implementation execution not verified |
| AC-101 | Purchase Order setup and relevant configuration are available. | Open saved Purchase Order after a saved lookup value becomes inactive. | Historical PO remains readable with stored snapshot even if referenced master later inactive; no ineligible new selection. | Documented expected result; implementation execution not verified |
| AC-102 | Purchase Order setup and relevant configuration are available. | Publish configuration that weakens mandatory core controls. | Publishing a derived PO that weakens mandatory core controls is blocked. | Documented expected result; implementation execution not verified |
| AC-103 | Open financial year and open period exist for Document Date. | Save Purchase Order. | When financial year and period for the PO Document Date are open, Save succeeds if all other validations pass; a closed or invalid year/period blocks Save and leaves PR claims unchanged. | Documented expected outcome; conditional contract where noted; not executed |
| AC-104 | Purchase Order is created from Purchase Requisition. Parent PR financial year is closed. | Select source PR and Save PO. | Reject source selection or Save when the linked PR belongs to a closed financial year; do not create a PO or consume PR pending quantity. | Documented expected outcome; conditional contract where noted; not executed |
| AC-105 | Allow Purchase From All Suppliers is disabled and item is not mapped to Supplier. | Select product and Save PO. | Reject selection/Save because the item is not approved for purchasing from the final Supplier while All Suppliers override is disabled. | Documented expected outcome; conditional contract where noted; not executed |
| AC-106 | Minimum/maximum reorder quantity is configured. | Enter PO quantity outside allowed limits. | Reject quantity entry or Save outside the configured minimum/maximum reorder quantity range; no PO or PR claim is committed. | Documented expected outcome; conditional contract where noted; not executed |
| AC-107 | Open supplier advances exist and warning rule is enabled. | Select Supplier on Add view. | Show the configured open supplier-advance warning. Save remains possible unless the separately configured rule makes that condition blocking. | Documented expected outcome; conditional contract where noted; not executed |
| AC-108 | User opens child Purchase Receipt / Purchase Invoice form from PO but does not save child. | Open child Add form. | Opening an unsaved Purchase Receipt or Purchase Invoice Add form does not change PO quantities, statuses or closure. | Documented expected outcome; conditional contract where noted; not executed |
| AC-109 | Child Purchase Receipt / Purchase Invoice is saved and all PO quantities are completed. | Save completed child document. | After a successfully committed child transaction, recalculate its own Receipt/Invoice progress; close the PO only if the separately published completion predicate is satisfied. An incomplete child effect does not close it. | Documented expected outcome; conditional contract where noted; not executed |
| AC-110 | Child impact is reversed or zero-effective and safe reopen is configured. | Reverse/cancel child impact. | On a committed child reversal or zero-effective outcome, recalculate the affected PO pending quantity and statuses. Reopen only if a separately approved safe-reopen rule applies; otherwise remain blocked/unchanged. | Documented expected outcome; conditional contract where noted; not executed |
| AC-111 | Multiple sources have different Place of Supply. | Select sources and Save PO. | Block selection and Save of PR sources with different Place of Supply by default; do not commit a PO or source impact. | Documented expected outcome; conditional contract where noted; not executed |
| AC-112 | PO line has active Receipt or Invoice child impact. | Try to delete line. | Block deletion of a PO line with active committed Receipt or Invoice impact; retain the PO line, its source provenance and child linkage. | Documented expected outcome; conditional contract where noted; not executed |
| AC-113 | Active Default Data Template exists for PO context. | Open Add view. | On opening Add, apply the active PO default data template to configured fields; keep fields editable only according to their individual field permissions and read-only restrictions. | Documented expected outcome; conditional contract where noted; not executed |

### 16.3 Targeted configuration, permission and resilience acceptance

| Acceptance criterion | Given | When | Then | Evidence status |
| --- | --- | --- | --- | --- |
| AC-114 | PR Required; manual lines enabled | Attempt manual-only PO Save | Reject; no saved PO, number or PR commitment impact | Documented acceptance scenario; not executed. |
| AC-115 | PR Optional; Direct permitted; direct actor scoped | Save direct PO with eligible manual line | Creates direct PO; no PR source quantity update | Documented acceptance scenario; not executed. |
| AC-116 | PR Not Allowed | Inject PR source reference through API or UI | PR lookup unavailable; API Save rejected without source side effects | Documented acceptance scenario; not executed. |
| AC-117 | Multiple PR switch Off | Try selecting a second PR | Block additional selection; retain first PR selection | Documented acceptance scenario; not executed. |
| AC-118 | Multiple PR switch On; same branch and compatible | Select eligible lines from two PRs and commit | Preserve distinct PR/line lineage and update each source only on committed Save | Documented acceptance scenario; not executed. |
| AC-119 | Multiple PR switch On; different branch; no exception | Select second PR from alternate branch | Reject both lookup and API source attachment; do not disclose alternate branch data | Documented acceptance scenario; not executed. |
| AC-120 | Cross-branch exception separately published; both branches authorized | Select compatible PRs from two branches | Conditional; only after exception permission, tax/supplier compatibility and source revalidation pass; cross-org never allowed | Documented acceptance scenario; not executed. Conditional downstream or permission contract remains required. |
| AC-121 | PR-based PO; Manual Lines switch Off | Insert manual item | Reject manual entry without altering derived PR lines | Documented acceptance scenario; not executed. |
| AC-122 | PR-based PO; Manual Lines switch On | Add manual line and source-derived line | Manual line commits with no source PR, and PR updates only for derived line | Documented acceptance scenario; not executed. |
| AC-123 | PR Required; one PR line and manual line | Remove all sourced lines before first Save | Reject manual-only Save despite mixed-line setting | Documented acceptance scenario; not executed. |
| AC-124 | Procurement Buyer only, no Procurement Manager action grant | Attempt Cancel or Manual Close in UI/API | Denied even when PO is otherwise eligible; no quantity release/closure | Documented acceptance scenario; not executed. |
| AC-125 | Procurement Manager with Cancel action only | Try Manual Close | Denied unless independent Manual Close action assigned | Documented acceptance scenario; not executed. |
| AC-126 | Procurement Manager authorized, unprocessed eligible remainder | Cancel part of unprocessed source-derived PO quantity | After atomic commit only: cancellation outcome and eligible PR release once; audit reason; no processed history changed | Documented acceptance scenario; not executed. Conditional downstream or permission contract remains required. |
| AC-127 | Eligible PO with unprocessed remainder | Manual Close as authorized Manager | Audit and block closed remainder; no automatic PR commitment release | Documented acceptance scenario; not executed. Conditional downstream or permission contract remains required. |
| AC-128 | PO business date in closed financial period | Save PO | Reject; no number, source impact, or partial committed PO | Documented acceptance scenario; not executed. |
| AC-129 | PO supplier changed with multiple PR lines | Save with incompatible supplier-product mapping | Reject until lines corrected/removed; PR balances unchanged if Save fails | Documented acceptance scenario; not executed. |
| AC-130 | Two concurrent POs use same PR pending | Commit both above cap | At most remaining eligible PR quantity committed across both; failed Save zero source impact | Documented acceptance scenario; not executed. Conditional downstream or permission contract remains required. |
| AC-131 | PO outbound notifications excluded | Create/cancel/close PO | No PO notification event delivery; print/output separately permissioned | Documented acceptance scenario; not executed. |
| AC-132 | Receipt and invoice have separate obligations | Commit partial receipt then invoice via eligible Receipt | Separate receipt/invoice progress, no direct PO stock or payable posting | Documented acceptance scenario; not executed. Conditional downstream or permission contract remains required. |
| AC-133 | PR closed; cancellation would release PR claim | Attempt ordinary PO cancellation | Block until authorized correction/reopen path eligible; no hidden PR mutation | Documented acceptance scenario; not executed. Conditional downstream or permission contract remains required. |
| AC-134 | PO Cancel Qty greater than zero | Omit Cancel Reason or Cancel Remark | Reject Save; no cancellation change | Documented acceptance scenario; not executed. |
| AC-135 | No published PR selection policy | Attempt create PO | Block runtime creation; do not default to Optional | Documented acceptance scenario; not executed. |
| AC-136 | Role without an explicit PO output/export entitlement | Try export from role without explicit output grant | Denied; never use generic authorized-users override | Documented acceptance scenario; not executed. |
| AC-137 | No published attachment action permissions | Try add/remove attachment | Denied; no default entitlement based on PO create role | Documented acceptance scenario; not executed. |

| AC-138 | Procurement Manager has separately assigned Manual Close action; line/remainder otherwise eligible | Invoke Manual Close but omit the required action-linked reason | Block Manual Close commit when the source-mandated reason applies; preserve all PO/PR quantities and status | Source-required conditional action input; documented acceptance scenario, not executed |
| AC-139 | Eligible pre-downstream PO line is selected for governed deletion | Attempt permitted line removal without applicable Delete Reason | Reject committed deletion where Delete Reason is mandatory; preserve saved line and PR source quantity | Source-required action input; documented acceptance scenario, not executed |

**Acceptance gate:** The 113 baseline acceptance scenarios have business-observable expected outcomes where their governing rules permit them. The 26 additional cases include 11 scenarios whose executable acceptance expectations remain conditional, as do Receipt/Invoice cancellation and automatic-closure cases without a defined event/quantity/status contract. No such conditional case may be represented as executable or passing until its contract is approved; no cases have been executed against a live DMS.

## 17. Related Specifications and Dependencies

| Relationship | Master/process/policy | Nature of dependency | Approval / owning specification | Impact of change |
| --- | --- | --- | --- | --- |
| Upstream transaction | Parts Purchase Requisition | Eligible pending source-line, ordered/pending update, cancellation-safe release | AIDMS-FPD-PARTS-PR v1.1 — Approved | Any PO source delta must remain consistent with approved PR |
| Product / Supplier masters | Parts Product, UOM Mapping, Supplier, Supplier-Product mapping | Active eligible item/supplier, precision and snapshot | External master specifications — individual implementation contracts not confirmed | Changes affect allowed Supplier/Product and mapped lines |
| Tax/Currency/Finance | Tax determination, currency, financial calendar | Validated PO commercial and open period; no PO journal | Tax/Currency shared config and Fiscal Calendar MFS; transaction interface pending | Cannot infer tax rate, rate override or calendar API |
| Downstream Receipt | Purchase Receipt / stock inward | Receipt-first posting owner; updates PO receipt-only progress | Receipt FPD and integration — separate approval pending | No duplicate inward |
| Downstream Invoice | Purchase Invoice / Receipt precedence | Separate invoiced/progress quantities and source precedence | Invoice FPD and integration — separate approval pending | No direct PO payable/GL posting |
| Status/quantity correction | Cancelled receipt/invoice obligations; closed PR releases; safe reopen | Precise partition equations and precedence must be agreed | Open technical/business reconciliation; no final implementation contract | Blocks final executable cancellation/close tests |
| Shared platform | RBAC, audit, document numbering, print/export, attachments and API | Scoped access, immutable history and no-default output/attachment grants | Platform contract and permissions to be separately configured | No assumed permission or service endpoint |
| Notifications | PO core outbound communication | Not applicable in current PO core | Owner-approved no notifications | Future activation requires independent approval |
| Other domains | Vehicle PO, other Procurement/Sales FPDs | No authorization from this Parts PO functional baseline | Separate document gates | No implied Vehicle VIN or serial behavior |

**Cross-document consistency:** The Parts PR v1.1 remains unchanged. Manual Lines never consume PR; cancellation release can affect PR only when safely committed and eligible; Manual Close does not automatically release PR. Receipt/Invoice source, stock and accounting effects remain owned by separate approved transactions.

**Controlled implementation holds:** The approved functional baseline does not authorize production activation of cancellation/PR release or mixed downstream obligation reconciliation without an exact non-overlapping event/quantity contract; automatic close or safe reopen without approved precedence predicates; or final tax, charge, allocation and rounding computations without a verified calculation contract. These dependencies are separately tracked and must be resolved before implementation acceptance. All other permissions and configuration values remain subject to their own authorized publication and technical verification.
