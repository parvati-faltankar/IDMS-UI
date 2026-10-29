# AiDMS — Parts Purchase Receipt

**Functional Process Document (FPD)**  
**Standard product template:** AiDMS Standard Transaction FPD v2.0  
**Prepared by:** Ankit Gupta  
**Document status:** **Approved — Controlled Functional Baseline (Implementation Holds Apply)**  
**Approval authority:** Approved by the sole accountable business owner on 26 October 2026. Approval covers the specified Parts Receipt functional baseline, including approved policies and explicit hold/blocking behavior; it does not authorize runtime configuration, permissions or unverified technical contracts.

## 1. Document Control

| Attribute | Value |
| --- | --- |
| Product | AiDMS — Standard Automotive Dealer / Distributor Management System |
| Document type | Functional Process Document (FPD) |
| Document ID | AIDMS-FPD-PARTS-PREC |
| Process / transaction name | Parts Purchase Receipt |
| Module / functional area | Parts Procurement / Inventory Receipt |
| Parent journey | Parts Procurement |
| Primary business record | Parts Purchase Receipt |
| Document version | 1.0 |
| Document status | Approved — Controlled Functional Baseline; implementation holds apply |
| Document owner | Sole accountable business owner |
| Prepared by | Ankit Gupta |
| Approved by and date | Sole accountable business owner — 26 October 2026; functional-baseline approval only |
| Applicable product release | Not assigned |
| Related functional specifications | Approved Parts Purchase Requisition v1.1; Approved Parts Purchase Order v1.0; Purchase Inspection; Purchase Invoice; Purchase Return Requisition; Purchase Return; Product/Inventory master policies |

**Approval boundary:** The sole accountable business owner has approved this individual Parts Purchase Receipt FPD as a controlled functional baseline. Approval does not activate permission grants, outbound notifications, over-receipt exceptions, unpublished stock-owner routes or unverified technical integrations. Any behavior dependent on an unpublished or unverified contract remains blocked or conditional as specified. Acceptance tests are not represented as executed.

## 2. Business Purpose, Scope and Applicability

**Business need:** Record eligible supplier goods accepted into the dealership/distributor Parts receipt process, with source Purchase Order lineage where present, physical-location evidence, and tightly controlled downstream handoffs.  
**Objective:** Record accepted quantities correctly without double-counting damaged/short/held goods, updating Purchase Order receipt progress only for successfully committed PO-derived lines and stock only under the single published inventory-event owner.  
**Successful outcome:** One committed receipt and audit record, appropriate PO receipt progress where sourced, and at most one accepted-stock posting for a physical event.  
**Process boundary:** Authorized Receipt initiation through successful save/finalize, safe correction/cancellation, and read-only downstream references.  
**In scope:** Direct/PO-based/multiple-PO modes; optional manual lines, supplier, product/UOM, accepted quantity, damage/shortage/excess references, location, tracking identity, inventory handoff, cancellation and audit.  
**Out of scope:** Supplier invoice/payable posting; accounting/tax posting; Inspection acceptance decisions; stock revaluation; return execution; claim/settlement; Vehicle VIN identification; unapproved excess processing; outbound notifications.

### 2.1 Applicability

| Dimension | Applicability | Material restriction |
| --- | --- | --- |
| Business network | Dealer, distributor, organization and authorized branch | Effective user organization/branch/source/receiving-location scope |
| Automotive segment | Parts across supported automotive segments | Do not extrapolate Vehicle receipt/VIN rules |
| Powertrain | Not materially distinguishing core Parts Receipt | Apply product-specific tracking where configured |
| Product / asset | Spare parts, accessories, lubricants and consumables where permitted | Serialized, batch-managed and nonserialized product policies differ |
| Procurement channel | Authorized supplier procurement | PO-sourced and direct routes configured independently |
| Geography | Configured operating jurisdiction | Date, quantity precision and regulatory master rules apply; no hard-coded tax posting |

## 3. Actors, Responsibilities and Authorization

**Authorization model:** Named personas are candidate mappings only. Every runtime activity requires a separate affirmative grant scoped by action, organization, branch, status, field and channel. Default is deny. A user who can View a Receipt cannot automatically edit, cancel, attach, print, export, navigate cross-branch sources or use APIs.

| Activity / permission | Named candidate personas / limited function | Scope / grant condition | Mandatory business restriction | Additional separation / hold |
| --- | --- | --- | --- | --- |
| ACT-01: Document type configuration | DMS Configuration Administrator | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Configuration access is allowed only in setup mode. Runtime users must not access draft or unpublished configuration. Mandatory controls for source traceability, same-supplier receipt, Received Qty validation, Purchase Order update, cancellation safety, and audit must not be weakened. | Deny by default. Enforce action + organization + branch + status + field scope and API parity. |
| ACT-02: Publish / unpublish control | Document Product Owner / Publisher publication authority; DMS Configuration Administrator setup separately controlled | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Purchase Receipt must not be available at runtime until published. Unpublishing must not break existing saved Purchase Receipts, Purchase Order receipt progress, Purchase Invoice references, Purchase Return references, or audit history. | No publication with incomplete setting or missing mandatory validation; maintain old saved records |
| ACT-03: Runtime create | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Buyer / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Create is allowed only for authorized users. Save must be blocked if source, supplier, same-supplier, Product/UOM, Received Qty, Damage Qty, Damage Reason, Receiving Location, lifecycle, stock reference, or access validation fails. | Deny by default. Enforce action + organization + branch + status + field scope and API parity. |
| ACT-04: Direct Purchase Receipt access | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Direct receipt is allowed only where configured. Direct/manual lines must not update Purchase Order Received Qty, Pending Receipt Qty, or receipt progress. | Switches must be published; same Supplier and same branch; mixed-origin PO-based receipt retains PO line |
| ACT-05: Purchase Order-based receipt access | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Buyer / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | User must have access to selected Purchase Orders. Source Purchase Order must be eligible, source line must have Pending Receipt Qty > 0, and source version must be valid at Save. | Switches must be published; same Supplier and same branch; mixed-origin PO-based receipt retains PO line |
| ACT-06: Same-supplier multi-Purchase Order access | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | All selected Purchase Orders must belong to the same Supplier. Mixed-supplier Purchase Receipt must be blocked. | Switches must be published; same Supplier and same branch; mixed-origin PO-based receipt retains PO line |
| ACT-07: Runtime edit | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Buyer / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Source-derived Supplier, Product, UOM, Purchase Order references, source-controlled quantities, status fields, audit fields, and protected commercial/tax references must remain read-only. | Deny by default. Enforce action + organization + branch + status + field scope and API parity. |
| ACT-08: Runtime view | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Buyer / Procurement Manager / Accounts Payable / Invoice Officer / Business View-only Stakeholder | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | View access must follow role, organisation, branch, supplier, source document access, data scope, and field-level security. View-only users cannot edit, cancel, delete lines, maintain attachments, or trigger lifecycle actions. | Deny by default. Enforce action + organization + branch + status + field scope and API parity. |
| ACT-09: Supplier control | Receiving / Store Operator / Procurement Buyer / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | In Purchase Order-based receipt, Supplier is read-only after source selection. Supplier change is not allowed after Purchase Order-derived lines are loaded. | Deny by default. Enforce action + organization + branch + status + field scope and API parity. |
| ACT-10: Source Purchase Order control | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Source Purchase Order references are read-only after selection. Ineligible Purchase Orders or lines must not be selectable. Source eligibility must be revalidated before Save. | Deny by default. Enforce action + organization + branch + status + field scope and API parity. |
| ACT-11: Line control | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Buyer / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Purchase Order-derived Product, UOM, source references, source pending receipt details, and source commercial references remain protected. Manual lines are allowed only where configured. | Switches must be published; same Supplier and same branch; mixed-origin PO-based receipt retains PO line |
| ACT-12: Received Qty control | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Received Qty must be greater than zero. For Purchase Order-derived lines, Received Qty must not exceed latest source Pending Receipt Qty in core. | Deny by default. Enforce action + organization + branch + status + field scope and API parity. |
| ACT-13: Damage Qty / Damage Reason control | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Damage Qty must not exceed Received Qty. Damage Reason is mandatory when Damage Qty > 0. Damage Qty must not separately update Purchase Order Received Qty or Pending Receipt Qty. | Only eligible accepted quantities; damage reason and configured evidence; no inappropriate custody posting |
| ACT-14: Shortage / Excess visibility control | Receiving / Store Operator / Warehouse / Inventory Controller / Procurement Manager | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Shortage Qty is system-derived for Purchase Order-derived lines. Excess Qty is only visibility/validation in core. It must not create over-receipt, claim, settlement, approval, or exception workflow. | Deny by default. Enforce action + organization + branch + status + field scope and API parity. |
| ACT-15: Receiving Location control | Receiving / Store Operator / Warehouse / Inventory Controller | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Receiving Location is mandatory in core Purchase Receipt and must be active and authorized. Detailed bin/internal inventory rules remain outside this core document. | Deny by default. Enforce action + organization + branch + status + field scope and API parity. |
| ACT-16: Commercial / tax reference access | Procurement Manager / Accounts Payable / Invoice Officer (read-only) | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Purchase Order-derived commercial/tax values are read-only in core Purchase Receipt. Purchase Receipt must not create payable, payment, settlement, tax posting, or accounting posting. | Read-only/reference scope only; cannot trigger Invoice/Return posting or grant cross-branch source visibility |
| ACT-17: Cancellation access | Procurement Manager only as eligible persona; explicit cancellation action grant required | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Cancellation is blocked if source Purchase Order reversal is unsafe, stock reference reversal is unsafe, Purchase Invoice dependency exists, Purchase Return Requisition dependency exists, Purchase Return dependency exists, or status does not allow cancellation. | No Buyer/Receiving/Inventory cancellation; check child, PO, stock, Invoice and Return reversibility; reason and audit |
| ACT-18: Stock / inventory reference access | Warehouse / Inventory Controller / Receiving / Store Operator reference view only as separately granted; posting service identity separately controlled | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Purchase Receipt must not bypass inventory rules. If stock/inventory update is part of the same Save transaction and fails, Purchase Receipt Save must rollback. | No direct stock movement authorization inferred; verify posting service and event-idempotency contract |
| ACT-19: Purchase Invoice-facing access | Accounts Payable / Invoice Officer / Procurement Buyer (reference only) | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Purchase Receipt does not create supplier invoice, payable, payment, settlement, or accounting posting. Purchase Invoice owns invoice validation and finance processing. | Read-only/reference scope only; cannot trigger Invoice/Return posting or grant cross-branch source visibility |
| ACT-20: Purchase Return-facing access | Procurement Buyer / Receiving / Store Operator / Warehouse / Inventory Controller (reference only) | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Purchase Receipt does not execute return deduction. Purchase Return owns return inventory impact. Return eligibility must be validated by downstream rules. | Read-only/reference scope only; cannot trigger Invoice/Return posting or grant cross-branch source visibility |
| ACT-21: Attachment access | NONE — requires independent positive grant and security contract | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Attachment add/remove is allowed only while Purchase Receipt is editable. After final/controlled status or downstream dependency, attachment maintenance is blocked unless a controlled exception is configured. | Upload/download/read/replace/delete or print/export are separate actions; no grant even if View permitted |
| ACT-22: Output / export access | NONE — requires independent positive grant and security contract | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Output/export must follow role, organisation, branch, supplier, data-scope, field-level permission, masking, and attachment permission. Output must show Purchase Receipt as receipt evidence only. | Upload/download/read/replace/delete or print/export are separate actions; no grant even if View permitted |
| ACT-23: Audit / history access | Auditor / Procurement Manager / DMS Configuration Administrator only where separately granted read-only history access | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Audit records are read-only. No runtime user or API process may edit or delete audit history. | Audit visibility separately granted, masked and immutable; no amendment to audit by source actor |
| ACT-24: API / import usage | Integration Service Identity only with scoped machine identity and UI-equivalent validation | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | API/import must not bypass source eligibility, same-supplier rule, Received Qty validation, Damage Qty / Damage Reason rules, Receiving Location, stock reference, lifecycle, cancellation safety, system-field protection, version control, or audit. | Never bypass source, status, branch, uniqueness, cancellation or attachment rules; no automatic machine grant |
| ACT-25: Derived / clone access control | DMS Configuration Administrator / Document Product Owner / Publisher | Configured accessible organization, branch, record, lifecycle and field; no automatic grant | Derived document types may add stricter controls but must not weaken source traceability, same-supplier control, Received Qty integrity, Purchase Order update, cancellation safety, stock reference control, lifecycle, audit, or system-field protection. | Deny by default. Enforce action + organization + branch + status + field scope and API parity. |

**Cancellation:** Procurement Manager is the sole Parts Receipt cancellation persona *candidate*. A specific Cancel permission and safe inventory, PO, Invoice and Return dependency checks are mandatory. **Attachment, output/export and other sensitive rights have no default grants.** Audit and API visibility are distinct permissions; service identities must meet the same business guards as the UI.

## 4. Triggers, Preconditions and Input Records

**Initiation trigger:** Authorized Create from the Receipt catalogue, an eligible Purchase Order, or an enabled source document workflow. **Starting context:** operating organization, branch, user, published Parts Receipt configuration, business date, receipt route and target receiving location.

| Prerequisite | Required condition | Owning source / policy | Failure response |
| --- | --- | --- | --- |
| PRE-01 | Parts Receipt document type is published and relevant mode is enabled. | Published document configuration | Block creation/use until corrected |
| PRE-02 | Actor has explicit Create and corresponding source activity grants. | Access-control policy | Deny the action; log denied access |
| PRE-03 | Supplier is valid and authorized; all selected POs have the same Supplier. | Supplier Master and selected PO snapshots | Reject incompatible source set |
| PRE-04 | PO source and each PO line are active, eligible, accessible and have effective receivable quantity. | Approved Parts PO and event/state ledger | Exclude or block source, refresh changed source |
| PRE-05 | Multi-PO selection is enabled if more than one PO is selected; same branch unless published exception. | Published configuration and branch grants | Reject cross-branch or multiple-PO attempt |
| PRE-06 | Product/UOM and Receiving Location are active, compatible and user-authorized. | Product, UOM, warehouse/location masters | Block Save for ineligible value |
| PRE-07 | Received Qty represents accepted eligible goods and is positive; tracked stock identity is provided when required. | Inspection/custody evidence, Product/Inventory controls | Do not post held/rejected/pending goods |
| PRE-08 | Receipt/Inspection/Invoice stock-event owner and event identity can be proven. | Published Inventory event ownership contract | Hold stock-affecting Save; never double-post |
| PRE-09 | No conflicting invoice, return, source, posting, or version change exists at commit. | Downstream effective event state | Block/rollback and require refresh |
| PRE-10 | Receipt Date conforms to approved period/date rules; inherited open-period PO guards remain intact. | Fiscal/operating date configuration; approved PO | Block only the defined invalid action; do not create GL posting |

| Input record | Requiredness | Information consumed | Eligibility / effective date | Reference |
| --- | --- | --- | --- | --- |
| Published Parts Receipt configuration | Mandatory | Direct, PO-based, multiple-PO and manual-line switches; status and stock-owner route | Active, published, noncontradictory | CFG-01–CFG-09 |
| Supplier Master | Mandatory | Supplier identification, operational availability, applicable branch | Eligible/active and authorized | PRE-03 |
| Purchase Order and lines | Conditional | Selected supplier, Product/UOM, ordered/received/pending, source versions, branch | Active and receivable at Save | INT-01 |
| Product / UOM / warehouse masters | Mandatory | Product tracking class, precision, unit conversion, Receiving Location | Eligible and effective | INT-02 |
| Inspection/custody outcome | Conditional | Accepted quantity, status and held/rejected/rework/pending disposition | Authoritative receipt-eligible quantity | INT-03 |
| Inventory posting contract | Conditional | Unique stock event, posting owner, bucket, identity, location | No conflicting owner or duplicate posting | INT-04 |
| Purchase Invoice / Returns | Conditional for correction/cancellation | Effective downstream consumption and lock/reversal state | Authoritative dependency state | INT-05 |
| Fiscal/date policy | Conditional by source and active deployment | Business date, receipt date, period eligibility | Must preserve approved source date restrictions | INT-06 |

## 5. End-to-End Process Flow Diagram

```mermaid
flowchart TD
  A([Authorized Parts Receipt initiation]) --> B["ST-01 Check published mode, permissions and context"]
  B --> C{"Creation permitted?"}
  C -- No --> X["Reject with clear reason; no saved Receipt"]
  C -- Yes --> D{"ST-02 Select Direct or PO-based route"}
  D -- Direct --> E["Validate direct mode; select Supplier and permitted manual lines"]
  D -- PO-based --> F["Select eligible PO source lines"]
  F --> G{"Same Supplier, branch policy and multi-PO setting valid?"}
  G -- No --> Z["Reject source set and correct selection"]
  Z --> F
  G -- Yes --> H["Load source-controlled PO lines; Supplier locked"]
  H --> I{"Manual lines in PO-based mode enabled?"}
  I -- Yes --> J["Add eligible manual lines separately"]
  I -- No --> K["Keep eligible PO-derived lines"]
  J --> K
  E --> L["ST-03 Capture accepted Qty, date, location and conditional tracking"]
  K --> L
  L --> M["ST-04 Validate acceptance, source pending, damage, date and permissions"]
  M --> N{"All business validations passed?"}
  N -- No --> O["Show errors; allow correction"]
  O --> L
  N -- Yes --> P["ST-05 Recheck versions, child locks and stock-event owner"]
  P --> Q{"Current source and inventory contracts safe?"}
  Q -- No --> R["Block commit; reload or await published contract"]
  R --> L
  Q -- Yes --> S["ST-06 Atomic Save: Receipt, source PO progress, stock if Receipt owner, audit"]
  S --> T{"All required writes committed?"}
  T -- No --> U["Rollback Receipt, PO and stock; preserve source"]
  T -- Yes --> V["ST-07 Saved or configured Finalized; downstream eligible"]
  V --> W{"Controlled correction or cancellation requested?"}
  W -- No --> Y([End: traceable committed receipt])
  W -- Yes --> AA["ST-08 Check manager/action rights and all downstream dependencies"]
  AA --> AB{"Safe source/stock reversal and no Invoice/Return locks?"}
  AB -- No --> AC["Block; Receipt unchanged"]
  AB -- Yes --> AD["ST-09 Atomic permitted edit/cancel, reversal, audit"]
  AD --> AE{"Reversal committed?"}
  AE -- No --> AF["Rollback; Receipt unchanged"]
  AE -- Yes --> AG([End: updated / Cancelled with source recalculated])
  X --> Y0([End: no business commitment])
  U --> Y0
  AC --> Y1([End: existing Receipt unchanged])
  AF --> Y1
```

**Diagram interpretation:** Accepted Qty excludes physical goods in Hold, Rework, Rejected or Pending Decision custody. Every PO-derived line retains source PO and line linkage; direct/manual lines have no PO impact. Save and cancellation are all-or-nothing when linked stock/source events form part of the same governed transaction. A failed or unpublished stock ownership/reversal contract is a **blocking gate**, not an automatic success. The Inspection-first route is a separate published variation; it cannot post the same event again.

## 6. Process Steps and Detailed Functional Behavior

| Step | Actor / entry | User action | Required system behavior | Output / resulting state | Exception | Rules / integration |
| --- | --- | --- | --- | --- | --- | --- |
| ST-01 — Initialize | Authorized receiving user; published configuration | Open the permitted Receipt mode | Apply grants, branch scope, mode compatibility, business date and read-only defaults | Unsaved form only | Denied route → no official receipt | PRE-01, CFG-01 |
| ST-02 — Select sourcing | Eligible direct path or accessible POs | Choose Supplier for direct route; choose one or more POs where enabled | Derive Supplier from PO, enforce same-Supplier and default same-branch, identify line provenance | Eligible PO-origin / manual-origin selections | Incompatible/changed source → reject and reload | BR-090–BR-100 |
| ST-03 — Capture accepted receipt | Valid Supplier and eligible lines | Enter receipt date, receiving location, accepted Qty; capture damage and conditional identity | Validate active Product/UOM, physical accepted quantity, supplier reference, permission, and conditional tracking | Draft header and line values | Hold/reject/pending goods remain custody-only | VAL-01–VAL-12 |
| ST-04 — Validate | User requests Save | Resolve all mandatory field, source, accepted Qty, and action-specific validation | Evaluate eligible pending quantity, rate/reference restrictions, line origin, version and downstream locks | Ready for governed commit or correction | Show actual user-facing error; retain unsaved form | BR-001–BR-204 |
| ST-05 — Revalidate and route stock event | Ready-to-save form | Re-read source versions, stock-event owner, linked child state | Require exactly one inventory owner; no duplicate event or unsafe config/version drift | Commit candidate | Changed source/contract → hold Save | INT-01, INT-04 |
| ST-06 — Commit Receipt | Validated and current context | Save transaction | Persist header, lines, number, PO progress only for PO-derived, eligible accepted-stock posting, attachments where authorized, audit atomically | Saved committed Receipt or rollback | Any mandatory write failure → no partial commit | BR-101, BR-115 |
| ST-07 — Read and hand off | Committed and accessible Receipt | View / export when separately permitted; request eligible invoice/return | Expose immutable source lineage, stock status and downstream references, keeping Invoice/Return events owned downstream | Saved, optional Finalized; progress visible | No implicit invoice/payable/return creation | BR-123–BR-145 |
| ST-08 — Evaluate correction / cancellation | Saved record; specific action permission | Request change or cancellation; provide mandatory document cancellation reason | Revalidate locks, PO reversal, stock reversal, invoice/return dependencies and line version | Eligible or refused action | Manager is only cancellation candidate; denial is safe | BR-112–BR-122 |
| ST-09 — Atomic correction / cancellation | All reversal contracts verified and positive permission active | Confirm governed action | Commit receipt edit/cancel plus effective PO/Inventory reversal and audit; refresh progress once | Updated or Cancelled, read-only as applicable | Failure → rollback and preserve previous record | BR-117–BR-122 |

### 6.1 Conditional processing details

**Stock ownership and damaged-goods meaning:** In the published Receipt-first Parts route, Receipt is the single accepted-stock posting owner. **Damage Qty is a non-additive reference within the entered accepted Received Qty and must satisfy each applicable cap; physically damaged or otherwise nonaccepted goods remain in separately controlled Inspection/custody evidence and cannot be made accepted stock by populating Damage Qty.** A separately approved Inspection-first route can own the posting event only if its publication, event identity and idempotency contracts are in place. An Inspection-held item is not transformed into accepted stock by entering an arbitrary positive Received Qty. **Stock bucket mapping:** Any configured common-bucket default applies only to eligible accepted quantity under the published Parts posting route. Quantity-bucket allocation across Inspection and Inventory remains implementation-gated.

**PO quantities and reversals:** A committed PO-derived line consumes eligible effective PO Pending Receipt Qty once; manual lines do not change it. Any edit/reversal must be based on authoritative effective event state, not an independently guessed equation; source version drift or linked invoice/return use blocks unsafe actions. Receipt never modifies originating PR demand directly.

## 7. Real-Life Business Use Cases

### UC-01 — Partial PO receipt

| Context | Description |
| --- | --- |
| Situation | An eligible PO line has 20 units available; receiving location and product are authorized. |
| Business action | Receiver selects the PO and records 7 accepted units. |
| Expected result | Receipt commits if latest source quantity and inventory event ownership pass; PO progress consumes only the 7 accepted units. |
| Exception | If another receiver changes source pending during entry, Save is blocked and source refreshed. |

### UC-02 — Two PO sources, one Supplier

| Context | Description |
| --- | --- |
| Situation | Two active POs share a Supplier and authorized branch; multi-PO mode is enabled. |
| Business action | Receiver selects accepted lines across both POs. |
| Expected result | One receipt retains both document/line provenances and separately updates each source line only after successful Save. |
| Exception | A second Supplier or a non-authorized branch blocks selection. |

### UC-03 — PO lines plus manual consumable

| Context | Description |
| --- | --- |
| Situation | PO-based Receipt and manual lines within PO-based Receipt are both enabled. |
| Business action | Receiver selects a PO line and adds a permitted manual spare line. |
| Expected result | PO linkage is retained for its sourced line, manual-origin line does not update any PO. |
| Exception | If all PO-derived lines are removed, the PO-based Receipt cannot be saved as a disguised direct Receipt. |

### UC-04 — Goods physically arrived but Inspection-held

| Context | Description |
| --- | --- |
| Situation | Ten units arrived; seven accepted; three held for inspection. |
| Business action | User requests a Receipt for ten. |
| Expected result | Only seven accepted eligible units may enter Received Qty; the three held units remain in Inspection/custody evidence. |
| Exception | A zero-accepted or held/rejected-only Receipt is blocked. |

### UC-05 — Serialized versus nonserialized

| Context | Description |
| --- | --- |
| Situation | Two products have different tracking policies. |
| Business action | Receiver records the accepted quantity for each. |
| Expected result | Serial/batch capture applies only when required by the actual Product/Inventory policy; no Vehicle VIN assumption. |
| Exception | Missing or duplicate required identity blocks accepted-stock commitment under active tracking rules. |

### UC-06 — Cancellation blocked by downstream usage

| Context | Description |
| --- | --- |
| Situation | A saved Receipt has been consumed by Purchase Invoice / Return or posted stock that cannot be reversed. |
| Business action | Procurement Manager requests cancellation with reason. |
| Expected result | The system denies cancellation when the required child reversal/stock source is not safe; receipt/PO/stock remain unchanged. |
| Exception | Manager persona alone does not grant Cancel; missing explicit permission also denies. |

### UC-07 — Stock posting failure

| Context | Description |
| --- | --- |
| Situation | Receipt-first route owns posting and mandatory inventory service fails. |
| Business action | Receiver attempts Save. |
| Expected result | Receipt, PO quantities, stock and audit are rolled back together; no official receipt appears. |
| Exception | Retry must use a stable transaction/event key to avoid duplicate stock or Receipt. |

### UC-08 — Over-receipt without exception

| Context | Description |
| --- | --- |
| Situation | Source Pending Receipt Qty is 5 and the receiver enters 6. |
| Business action | Receiver attempts Save. |
| Expected result | Core path blocks excess consumption and retains source state. |
| Exception | Only a separately published and approved exception can vary the rule; no tolerance/default is invented. |

## 8. Screen Interactions, Fields, Lookups and Dependencies

### 8.1 Interaction sections

| Area | Business content / controls | Access / restriction |
| --- | --- | --- |
| Catalogue | Receipt number, Supplier, date, creation mode, PO references, accepted quantity, location, document and stock state | Committed accessible records only; Section 9 |
| Add — Header | Organization/branch context; Receipt Date; Supplier and logistics references | Direct versus PO-derived Supplier control; published mode |
| PO source selection | Eligible POs, linked PO lines, current pending and supplier identity | Same Supplier; same branch by default; revalidate at Save |
| Add — Lines | Product/UOM, accepted Qty, damage overlay, shortage/excess, location, conditional tracking | Read-only PO-origin fields; manual lines only when enabled |
| Inspection / inventory context | Accepted outcome, inventory-event ownership and references | Read-only authoritative references; no duplicate posting |
| Saved Edit / Cancel | Editable fields per status and downstream locks; reason required on cancellation | No unsafe edits, reversal or duplicate Save |
| View / Output / Audit | Committed record, lineage, statuses, Invoice/Return reference, audit | Attachment, export and audit separate permissions |

### 8.2 Business field specification

| Business field | Business context | Data type / control | Requiredness | Editable when | Validation / dependency and business meaning |
| --- | --- | --- | --- | --- | --- |
| Document Number | Header / record | Alphanumeric / Read-only | Y after Save | Read-only derived/reference; owning process controls changes | Unique Purchase Receipt number. It must not be manually edited. |
| Document Date | Header / record | Date / Read-only | Y | Read-only derived/reference; owning process controls changes | System-controlled document date. |
| Receipt Date | Header / record | Date | Y | Add / eligible Edit only; authorization and child/posting locks | Date on which goods are received. Must follow configured date rules. |
| Document Status | Header / record | Read-only status | Y | Read-only derived/reference; owning process controls changes | System-controlled status. User cannot edit directly. |
| Creation Mode | Header / record | Read-only enum | Y | Read-only derived/reference; owning process controls changes | Identifies whether receipt is direct or created from Purchase Order. |
| Organisation Name | Header / record | Read-only | Y | Read-only derived/reference; owning process controls changes | Read-only organisation context. |
| Branch Name | Header / record | Read-only / Lookup as configured | Y | Read-only derived/reference; owning process controls changes | Branch where receipt is recorded. |
| Created By | Header / record | Read-only | Y | Read-only derived/reference; owning process controls changes | Captures user who created the receipt. |
| Created Date-Time | Header / record | DateTime / Read-only | Y | Read-only derived/reference; owning process controls changes | Captured on first successful Save. |
| Supplier | Header / record | Lookup / Read-only when PO-derived | Y | Read-only derived/reference; owning process controls changes | In PO-based receipt, Supplier is source-derived and locked. In direct receipt, user selects Supplier. |
| Supplier Code / Number | Header / record | Read-only | N | Read-only derived/reference; owning process controls changes | Supplier identifier for traceability. |
| Supplier Address | Header / record | Read-only | N | Read-only derived/reference; owning process controls changes | Historical supplier address/reference where available. |
| Supplier Contact Details | Header / record | Read-only | N | Read-only derived/reference; owning process controls changes | Optional supplier contact reference. |
| Source Purchase Order Reference | Header / record | Read-only reference / Multi-reference | Conditional | Read-only derived/reference; owning process controls changes | Required when receipt is Purchase Order-based. Supports one PO or same-supplier multiple POs where configured. |
| Source Purchase Order Count | Header / record | Number / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Used for same-supplier multi-PO receipt visibility. |
| Receiving Location / Warehouse | Header / record | Lookup | Y | Add / eligible Edit only; authorization and child/posting locks | Mandatory in core Purchase Receipt. Must be active and authorized. |
| Storage Location | Header / record | Lookup | Conditional | Add / eligible Edit only; authorization and child/posting locks | Required only where enabled by inventory/warehouse setup. |
| Department | Header / record | Lookup | N | Add / eligible Edit only; authorization and child/posting locks | Optional reporting/classification field. |
| Supplier Invoice Number | Header / record | Text | Conditional | Add / eligible Edit only; authorization and child/posting locks | Reference only. If entered, Supplier Invoice Date must also be entered. Does not create Purchase Invoice. |
| Supplier Invoice Date | Header / record | Date | Conditional | Add / eligible Edit only; authorization and child/posting locks | Reference only. If entered, Supplier Invoice Number must also be entered. |
| Supplier Challan Number | Header / record | Text | N | Add / eligible Edit only; authorization and child/posting locks | Optional supplier challan/reference number. |
| Supplier Dispatch Reference | Header / record | Text | N | Add / eligible Edit only; authorization and child/posting locks | Optional dispatch reference. |
| Transporter | Header / record | Lookup | N | Add / eligible Edit only; authorization and child/posting locks | Optional logistics reference. |
| Vehicle Number | Header / record | Text | N | Add / eligible Edit only; authorization and child/posting locks | Optional logistics vehicle number only; not Vehicle VIN / chassis or Parts serialized-product identity. |
| Insurance Provider | Header / record | Lookup | N | Add / eligible Edit only; authorization and child/posting locks | Optional insurance reference. |
| Insurance Details | Header / record | Text | N | Add / eligible Edit only; authorization and child/posting locks | Optional insurance details. |
| Commercial Reference Summary | Header / record | Read-only summary | Conditional | Read-only derived/reference; owning process controls changes | Read-only in core Purchase Receipt. Used only for visibility and downstream matching. |
| Tax Reference Summary | Header / record | Read-only summary | Conditional | Read-only derived/reference; owning process controls changes | Reference only. Purchase Receipt does not create tax posting. |
| Total Received Qty | Header / record | Decimal / Read-only | Y | Read-only derived/reference; owning process controls changes | Sum of accepted Received Qty from active, non-deleted lines. |
| Total Damage Qty | Header / record | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Visible where Damage Qty is enabled. |
| Total Shortage Qty | Header / record | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | For visibility/control only. |
| Total Excess Qty | Header / record | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Visibility/validation only in core. Does not create over-receipt workflow. |
| Total Line Count | Header / record | Number / Read-only | Y | Read-only derived/reference; owning process controls changes | Count of active receipt lines. |
| Stock / Inventory Reference Status | Header / record | Read-only status | Conditional | Read-only derived/reference; owning process controls changes | Used only where stock reference/update is configured. |
| Purchase Invoice Reference Summary | Header / record | Read-only reference | Conditional | Read-only derived/reference; owning process controls changes | Shows invoice references where Purchase Receipt is used downstream. |
| Purchase Return Requisition Reference Summary | Header / record | Read-only reference | Conditional | Read-only derived/reference; owning process controls changes | Shows downstream return requisition references where applicable. |
| Purchase Return Reference Summary | Header / record | Read-only reference | Conditional | Read-only derived/reference; owning process controls changes | Shows downstream Purchase Return references where applicable. |
| Header Remarks | Header / record | Text | N | Add / eligible Edit only; authorization and child/posting locks | Optional receipt remarks. |
| Attachment | Header / record | File upload | N | Add / eligible Edit only; authorization and child/posting locks | Allowed only where attachment setup permits. |
| Cancellation Reason | Header / record | Action-linked input | Conditional — mandatory on cancellation | Only during eligible governed cancellation action | Mandatory nonblank reason for every authorized Parts Receipt document cancellation; immutable audit history required. |
| Version Number | Header / record | Number / Read-only | Y | Read-only derived/reference; owning process controls changes | Used for stale-record protection. |
| Last Updated By | Header / record | Read-only | N | Read-only derived/reference; owning process controls changes | Updated on successful edit. |
| Last Updated Date-Time | Header / record | DateTime / Read-only | N | Read-only derived/reference; owning process controls changes | Updated on successful edit. |
| Audit Reference | Header / record | Read-only reference | Y | Read-only derived/reference; owning process controls changes | Links document to audit/history records. |
| Line Number | Line | Number / Read-only | Y | Read-only derived/reference; owning process controls changes | Unique sequence number within Purchase Receipt. |
| Line Status | Line | Read-only status | Y | Read-only derived/reference; owning process controls changes | System-controlled line status. |
| Line Origin | Line | Read-only enum | Y | Read-only derived/reference; owning process controls changes | Identifies whether line updates Purchase Order or not. |
| Source Purchase Order Number | Line | Read-only reference | Conditional | Read-only derived/reference; owning process controls changes | Required for Purchase Order-derived lines. |
| Source Purchase Order Line Reference | Line | Read-only reference | Conditional | Read-only derived/reference; owning process controls changes | Required for Purchase Order-derived lines. |
| Source Purchase Order Ordered Qty | Line | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Source reference only. |
| Source Purchase Order Already Received Qty | Line | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Shows already received quantity before this receipt. |
| Source Purchase Order Pending Receipt Qty | Line | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Latest pending receivable quantity. Must be revalidated at Save. |
| Product Code | Line | Lookup / Read-only when source-derived | Y | Read-only derived/reference; owning process controls changes | Mandatory line field. Source-derived Product is protected. |
| Product Name | Line | Read-only | Y | Read-only derived/reference; owning process controls changes | Auto-populated and read-only. |
| Product Description | Line | Text / conditionally editable | N | Read-only for PO-derived lines; editable on direct/manual lines only if published and before dependency lock | Source-controlled description cannot be changed. Direct/manual description is editable only when explicitly configured and authorized. |
| Product Type | Line | Read-only | N | Read-only derived/reference; owning process controls changes | Classification only. |
| UOM | Line | Lookup / Read-only when source-derived | Y | Read-only derived/reference; owning process controls changes | Mandatory. Source-derived UOM is protected. |
| Received Qty | Line | Decimal | Y | Add / eligible Edit only; authorization and child/posting locks | Positive accepted eligible quantity only; PO-derived line cannot exceed latest effective pending in core. Held, rejected, rework and pending decision are custody evidence, not accepted Qty. |
| Damage Qty | Line | Decimal | Conditional | Add / eligible Edit only; authorization and child/posting locks | If enabled, cannot exceed Received Qty; it is an annotation/overlay within accepted quantity, not additional stock or PO progress. Damage Reason required when positive. |
| Damage Reason | Line | Picklist / Lookup | Conditional | Add / eligible Edit only; authorization and child/posting locks | Mandatory when Damage Qty > 0. |
| Damaged Item Attachment | Line | File upload | Conditional | Add / eligible Edit only; authorization and child/posting locks | Required only where configured for damaged items. |
| Shortage Qty | Line | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | System-derived for PO-derived lines where enabled. Visibility/control only. |
| Excess Qty | Line | Decimal / Read-only or calculated visibility | Conditional | Read-only derived/reference; owning process controls changes | Visible/validated reference where enabled; core source PO over-receipt blocked unless separately published owner-approved excess route with tolerance and stock contract. |
| Line Receiving Location | Line | Lookup | Conditional | Add / eligible Edit only; authorization and child/posting locks | Required only where line-level location is enabled. |
| Batch / Serial Reference | Line | Structured reference | Conditional | Conditional tracking entry before accepted-stock lock | Conditional only for Product/Inventory tracking type; capture identity subject to approved number/uniqueness/UOM policy; no blanket serial requirement. |
| Purchase Rate Reference | Line | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Read-only reference in core Purchase Receipt. |
| Discount Reference | Line | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Read-only reference where carried from source. |
| Tax Reference | Line | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Reference only. No tax posting in core Purchase Receipt. |
| Line Amount Reference | Line | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Used for visibility/matching only. |
| Stock / Inventory Line Reference | Line | Read-only reference | Conditional | Read-only derived/reference; owning process controls changes | Used only where inventory/stock touchpoint is configured. |
| Purchase Invoice Line Reference | Line | Read-only reference | Conditional | Read-only derived/reference; owning process controls changes | Shows downstream invoice line reference where applicable. |
| Purchase Return Requisition Line Reference | Line | Read-only reference | Conditional | Read-only derived/reference; owning process controls changes | Shows downstream Purchase Return Requisition reference where applicable. |
| Purchase Return Line Reference | Line | Read-only reference | Conditional | Read-only derived/reference; owning process controls changes | Shows downstream Purchase Return reference where applicable. |
| Line Remarks | Line | Text | N | Add / eligible Edit only; authorization and child/posting locks | Optional line remarks. |
| Line Cancellation Reason | Line | Action-linked input | Conditional | Only during eligible governed cancellation action | Required where line cancellation reason is mandatory. Separate line action; do not import mandatory document cancellation reason to line without its own published policy. |
| Is Deleted / Soft Delete Flag | Line | Boolean / Read-only | Conditional | Read-only derived/reference; owning process controls changes | Used where soft delete is supported before dependency lock. |
| Line Version Number | Line | Number / Read-only | Y | Read-only derived/reference; owning process controls changes | Used for line-level stale-record protection. |
| Line Audit Reference | Line | Read-only reference | Y | Read-only derived/reference; owning process controls changes | Links line-level changes to audit/history. |
| Receipt Supplier Invoice Quantity | Line — supplemental context | Number | No | Optional authorized input only when published; unverified invoice synchronization disabled | Optional supplier-claimed line quantity reference. May be entered only in an authorized published control. It must not change Received Qty, inventory, PO progress, payable or Purchase Invoice quantities. Synchronization/precision contract requires separate approval. |
| Already Invoice Quantity | Line — supplemental context | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | View-only quantity showing quantity already invoiced from this Purchase Receipt line. Supplemental field: its interaction/precision/downstream contract requires separate publication where not specified. |
| Invoice Remaining Quantity | Line — supplemental context | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | View-only calculated quantity showing remaining quantity pending for invoice from this Purchase Receipt line. Supplemental field: its interaction/precision/downstream contract requires separate publication where not specified. |
| Inspection Hold Quantity | Line — supplemental context | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | View-only quantity showing receipt quantity kept on hold by Inspection Document. Supplemental field: its interaction/precision/downstream contract requires separate publication where not specified. |
| Inspection Rejected Quantity | Line — supplemental context | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | View-only quantity showing receipt quantity rejected by Inspection Document. Supplemental field: its interaction/precision/downstream contract requires separate publication where not specified. |
| Inspection Quantity | Line — supplemental context | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | View-only quantity showing quantity selected or processed for inspection against this receipt line. Supplemental field: its interaction/precision/downstream contract requires separate publication where not specified. |
| Inspection Return Recommended Quantity | Line — supplemental context | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | View-only quantity showing inspection quantity recommended for return. Supplemental field: its interaction/precision/downstream contract requires separate publication where not specified. |
| Inspection Pending Decision Quantity | Line — supplemental context | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | View-only quantity showing inspected quantity not yet assigned to final accepted/rejected/hold/rework decision. Supplemental field: its interaction/precision/downstream contract requires separate publication where not specified. |
| Already Returned Quantity | Line — supplemental context | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | View-only quantity showing quantity already returned through saved Purchase Return documents against this receipt line. Supplemental field: its interaction/precision/downstream contract requires separate publication where not specified. |
| Requested Quantity | Line — supplemental context | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | View-only upstream reference quantity from Purchase Requisition where receipt source chain originates from requisition. Supplemental field: its interaction/precision/downstream contract requires separate publication where not specified. |
| PO Cancelled Quantity | Line — supplemental context | Decimal / Read-only | Conditional | Read-only derived/reference; owning process controls changes | View-only upstream reference quantity showing cancelled quantity from the linked Purchase Order line where applicable. Supplemental field: its interaction/precision/downstream contract requires separate publication where not specified. |

### 8.2.1 View Usage / Override Matrix

| Business field | Catalogue | Add | Edit | Visible | Editable | Business restriction | View dependency |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Document Number | Display / Search / Filter | Hidden before Save or temporary display as configured | Display as read-only | Y | N | Y after Save | N |
| Document Date | Display / Filter | System-derived read-only | Display as read-only | Y | N | Y | N |
| Receipt Date | Display / Filter | Editable date with default as system business date | Editable only while receipt is editable | Y | Y before lock | Y | N |
| Document Status | Display / Filter | Hidden before Save; system-set after Save | Display as read-only | Y | N | Y after Save | N |
| Creation Mode | Display / Filter as configured | System-derived as Direct or Purchase Order-based | Display as read-only | Y | N | Y | N |
| Organisation Name | Display / Filter as configured | System-derived read-only | Display as read-only | Y | N | Y | N |
| Branch Name | Display / Filter | Default from user context / operating branch | Display as read-only unless configured before lock | Y | Conditional | Y | N |
| Created By | Display as configured | Hidden before Save | Display as read-only | Y | N | Y after Save | N |
| Created Date-Time | Display as configured | Hidden before Save | Display as read-only | Y | N | Y after Save | N |
| Supplier | Display / Search / Filter | Editable for direct receipt; source-derived read-only for PO-based receipt | Read-only for PO-based receipt; editable for direct receipt only before dependency lock | Y | Conditional | Y | N |
| Supplier Code / Number | Display as configured | Auto-derived read-only | Display as read-only | Y | N | N | N |
| Supplier Address | Display as configured | Auto-derived read-only | Display as read-only | Y | N | N | N |
| Supplier Contact Details | Display as configured | Auto-derived read-only | Display as read-only | Y | N | N | N |
| Source Purchase Order Reference | Display / Filter as configured | Select / display for PO-based receipt | Display as read-only | Conditional | Conditional before Save only | Conditional | N |
| Source Purchase Order Count | Display as configured | System-calculated read-only | Display as read-only | Conditional | N | Conditional | N |
| Receiving Location / Warehouse | Display / Filter | Editable lookup | Editable only before stock/downstream/status lock | Y | Conditional | Y | N |
| Storage Location | Display as configured | Editable where enabled | Editable only before stock/downstream/status lock | Conditional | Conditional | Conditional | N |
| Department | Display / Filter as configured | Editable lookup where enabled | Editable only while receipt is editable | Conditional | Conditional | N / Conditional | N |
| Supplier Invoice Number | Display / Search as configured | Editable where enabled | Editable only while receipt is editable and before downstream lock | Conditional | Conditional | Conditional with Supplier Invoice Date | N |
| Supplier Invoice Date | Display / Filter as configured | Editable where enabled | Editable only while receipt is editable and before downstream lock | Conditional | Conditional | Conditional with Supplier Invoice Number | N |
| Supplier Challan Number | Display / Search as configured | Editable where enabled | Editable only while receipt is editable | Conditional | Conditional | N / Conditional | N |
| Supplier Dispatch Reference | Display as configured | Editable where enabled | Editable only while receipt is editable | Conditional | Conditional | N | N |
| Transporter | Display as configured | Editable lookup where enabled | Editable only while receipt is editable | Conditional | Conditional | N | N |
| Vehicle Number | Display as configured | Editable where enabled | Editable only while receipt is editable | Conditional | Conditional | N | N |
| Insurance Provider | Display as configured | Editable lookup where enabled | Editable only while receipt is editable | Conditional | Conditional | N | N |
| Insurance Details | Display as configured | Editable where enabled | Editable only while receipt is editable | Conditional | Conditional | N | N |
| Commercial Reference Summary | Display as configured | Source-derived read-only where applicable | Display as read-only | Conditional | N | N | N |
| Tax Reference Summary | Display as configured | Source-derived read-only where applicable | Display as read-only | Conditional | N | N | N |
| Total Received Qty | Display / Sort as configured | Calculated read-only | Display as read-only | Y | N | Y | N |
| Total Damage Qty | Display as configured | Calculated read-only where enabled | Display as read-only | Conditional | N | Conditional | N |
| Total Shortage Qty | Display as configured | Calculated read-only where enabled | Display as read-only | Conditional | N | Conditional | N |
| Total Excess Qty | Display as configured | Calculated / visibility only where enabled | Display as read-only | Conditional | N | Conditional | N |
| Total Line Count | Display as configured | Calculated read-only | Display as read-only | Y | N | Y | N |
| Stock / Inventory Reference Status | Display / Filter as configured | Hidden or default before Save | Display as read-only | Conditional | N | Conditional | N |
| Purchase Invoice Reference Summary | Display as configured | Hidden before Save | Display as read-only when downstream exists | Conditional | N | N | N |
| Purchase Return Requisition Reference Summary | Display as configured | Hidden before Save | Display as read-only when downstream exists | Conditional | N | N | N |
| Purchase Return Reference Summary | Display as configured | Hidden before Save | Display as read-only when downstream exists | Conditional | N | N | N |
| Header Remarks | Display as configured | Editable | Editable only while receipt is editable | Y | Conditional | N | N |
| Attachment | Attachment indicator / count | Add/remove where enabled | Add/remove only while editable; view/download where allowed | Y | Conditional | N | N |
| Cancellation Reason | Display if cancelled and permitted | Hidden unless cancellation action is triggered | Action-linked input only | Conditional | Conditional action-only | Conditional | N |
| Version Number | Hidden / Display as configured | Hidden/system-maintained | Hidden/read-only | Y system | N | Y | N |
| Last Updated By | Display as configured | Hidden before Save | Display as read-only | Y | N | N | N |
| Last Updated Date-Time | Display as configured | Hidden before Save | Display as read-only | Y | N | N | N |
| Audit Reference | Audit action/link where permitted | Hidden before Save | Audit action/link where permitted | Y | N | Y after Save | N |
| Line Number | Not applicable / summary only | Auto sequence read-only | Display as read-only | Y | N | Y | N |
| Line Status | Display as configured | Hidden before Save; system-set after Save | Display as read-only | Y | N | Y after Save | N |
| Line Origin | Display / Filter as configured | System-derived as PO-derived or Direct/Manual | Display as read-only | Y | N | Y | N |
| Source Purchase Order Number | Display / Filter as configured | Auto-populated for PO-derived lines | Display as read-only | Conditional | N | Conditional | N |
| Source Purchase Order Line Reference | Display as configured | Auto-populated for PO-derived lines | Display as read-only | Conditional | N | Conditional | N |
| Source Purchase Order Ordered Qty | Display as configured | Source-derived read-only | Display as read-only | Conditional | N | Conditional | N |
| Source Purchase Order Already Received Qty | Display as configured | Source-derived read-only | Display as read-only | Conditional | N | Conditional | N |
| Source Purchase Order Pending Receipt Qty | Display as configured | Source-derived read-only and revalidated on Save | Display as read-only | Conditional | N | Conditional | N |
| Product Code | Display / Search as configured | Read-only for PO-derived lines; editable lookup for direct/manual lines | Read-only for PO-derived lines; editable for direct/manual lines only before dependency lock | Y | Conditional | Y | N |
| Product Name | Display | Auto-populated read-only | Display as read-only | Y | N | Y | N |
| Product Description | Display as configured | Source-derived / auto-populated; editable only where configured for manual lines | Editable only for direct/manual lines before lock where configured | Y | Conditional | N | N |
| Product Type | Display as configured | Auto-derived read-only | Display as read-only | Conditional | N | N | N |
| UOM | Display | Read-only for PO-derived lines; editable lookup for direct/manual lines | Read-only for PO-derived lines; editable for direct/manual lines only before dependency lock | Y | Conditional | Y | N |
| Received Qty | Display | Editable quantity | Editable only before source update / stock / invoice / return / status lock | Y | Conditional | Y | N |
| Damage Qty | Display where enabled | Editable where enabled | Editable only while line is editable | Conditional | Conditional | Conditional | N |
| Damage Reason | Display where enabled | Editable when Damage Qty > 0 | Editable only while line is editable and Damage Qty > 0 | Conditional | Conditional | Conditional when Damage Qty > 0 | N |
| Damaged Item Attachment | Attachment indicator where enabled | Add/remove where configured and Damage Qty > 0 | Add/remove only while editable and allowed | Conditional | Conditional | Conditional where configured | N |
| Shortage Qty | Display where enabled | System-derived read-only | Display as read-only | Conditional | N | N | N |
| Excess Qty | Display where enabled | System-derived / visibility only | Display as read-only | Conditional | N | N | N |
| Line Receiving Location | Display as configured | Default from header or editable where enabled | Editable only before stock/downstream/status lock | Conditional | Conditional | Conditional | N |
| Batch / Serial Reference | Display as configured | Editable / captured where product or inventory setup requires | Editable only before stock/downstream/status lock | Conditional | Conditional | Conditional | N |
| Purchase Rate Reference | Display as configured | Source-derived read-only | Display as read-only | Conditional | N | N | N |
| Discount Reference | Display as configured | Source-derived read-only | Display as read-only | Conditional | N | N | N |
| Tax Reference | Display as configured | Source-derived read-only | Display as read-only | Conditional | N | N | N |
| Line Amount Reference | Display as configured | Source-derived / calculated reference read-only | Display as read-only | Conditional | N | N | N |
| Stock / Inventory Line Reference | Display as configured | Hidden before stock reference | Display as read-only | Conditional | N | N | N |
| Purchase Invoice Line Reference | Display as configured | Hidden before downstream invoice | Display as read-only when downstream exists | Conditional | N | N | N |
| Purchase Return Requisition Line Reference | Display as configured | Hidden before downstream return requisition | Display as read-only when downstream exists | Conditional | N | N | N |
| Purchase Return Line Reference | Display as configured | Hidden before downstream return | Display as read-only when downstream exists | Conditional | N | N | N |
| Line Remarks | Display as configured | Editable | Editable only while line is editable | Y | Conditional | N | N |
| Line Cancellation Reason | Display if line cancelled and permitted | Hidden unless line cancellation action is triggered | Action-linked input only | Conditional | Conditional action-only | Conditional | N |
| Is Deleted / Soft Delete Flag | Hidden / audit-visible as configured | Hidden/system-maintained | Hidden/read-only; audit-visible where permitted | Conditional | N | N | N |
| Line Version Number | Hidden | Hidden/system-maintained | Hidden/read-only | Y system | N | Y | N |
| Line Audit Reference | Audit action/link where permitted | Hidden before Save | Audit action/link where permitted | Y | N | Y after Save | N |
| Receipt Supplier Invoice Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |
| Already Invoice Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |
| Invoice Remaining Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |
| Inspection Hold Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |
| Inspection Rejected Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |
| Inspection Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |
| Inspection Return Recommended Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |
| Inspection Pending Decision Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |
| Already Returned Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |
| Requested Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |
| PO Cancelled Quantity | No default catalogue use established | Conditional display only when published | Read-only reference or gated input as separately approved | Conditional — downstream authority | Not automatically granted | Requires published view/field contract | No inferred edit/stock/PO effects |

### 8.2.2 Action-linked requiredness

| Action / field | Trigger and required behavior |
| --- | --- |
| Receipt Date | Required on Save; validate configured date rules and active source restrictions. |
| Supplier | Mandatory; direct selected, PO-based derived/locked from single compatible Supplier. |
| Receiving Location / Warehouse | Mandatory authorized destination; line override only if configured. |
| Received Qty | Mandatory > 0 per active line and accepted eligibility. |
| Damage Reason | Mandatory whenever Damage Qty > 0. |
| Cancellation Reason | Mandatory nonblank on each authorized document cancellation. |
| Batch / Serial Reference | Required only when product/inventory tracking requires it. |
| Receipt Supplier Invoice Quantity | Optional reference; cannot be treated as payable/stock/PO posting quantity. |
| Attachments and export | No default positive right; separate approved security and publication contracts. |

### 8.3 Lookup / selection behavior

| Lookup | Business object | Source / authority | Selection and default contract | Invalid / no-result behavior |
| --- | --- | --- | --- | --- |
| LKP-01 | Supplier | Eligible Supplier Master | Direct mode user selection; PO-based locked source Supplier; active accessible filter | Reject ineligible, unrecognized or conflicting Supplier |
| LKP-02 | Source Purchase Order | Committed eligible PO and line | PO-based only; same Supplier; same branch default; effective pending > 0 | Block cancelled/expired/closed/fully received/source-changed |
| LKP-03 | Product | Product Master / PO source line | Direct/manual eligible lookup; PO-derived product read-only | Reject inactive/unapproved product mapping |
| LKP-04 | UOM | Product UOM mapping | Direct/manual eligible option; PO-derived read-only; precision by product | Reject incompatible conversion or unsupported fractional quantity |
| LKP-05 | Receiving Location | Authorized warehouse/location | Active org/branch location; line override per published setting | Reject ineligible target |
| LKP-06 | Storage Location | Configured warehouse/bucket | Optional or conditionally required based on published setup | Reject missing mandatory bucket mapping |
| LKP-07 | Inspection/custody reference | Authoritative Inspection record | Only receipt-eligible accepted outcome in applicable published route | Block unverified/held/rejected outcomes |
| LKP-08 | Batch/Serial identity | Tracking policy / Inventory registry | Conditional by product type and tracking policy | Reject unvalidated or duplicate identities under active policy |
| LKP-09 | Supplier/logistics references | Supplier and allowed reference lists | Subject to conditional date, pairing and format rules | Reject malformed invoice number/date pairing where configured |
| LKP-10 | Source downstream documents | Purchase Invoice / Return reference registries | Read-only navigation only where permitted and committed | No cross-module update from Receipt |

**Lookup usability:** Search and filtering must follow the published shared lookup capability and user permissions. This FPD does not invent a common choice of partial-match algorithm, sorting or newly exposed selection filters where the applicable master configuration is not verified.

### 8.4 Derived values and field dependencies

Accepted Received Qty drives only the approved PO-derived receipt progress and eligible inventory event; the same value must not be increased by Damage, Shortage, Inspection Hold, Rejected or Pending Decision quantities. Source pending/Received and downstream Invoice/Return references are read-only and must come from owning effective ledgers. Section 11.2 governs source calculation text and marks the technical dependencies requiring proof.

## 9. Catalogue View, Filter, Search and Quick Links

### 9.1 Catalogue View

Show **committed saved Receipts only**, scoped to the authorized organization, branch and record. Default ordering is latest Receipt Date / Created Date-Time unless the user chooses an allowed sort. No unsaved, failed or rolled-back transaction appears. Status-based row actions are independently controlled.

| Catalogue column | Source / display | Visibility / restriction |
| --- | --- | --- |
| Document Number | Saved Receipt field or committed derived summary | Core |
| Receipt Date | Saved Receipt field or committed derived summary | Core |
| Document Date | Saved Receipt field or committed derived summary | Core |
| Document Status | Saved Receipt field or committed derived summary | Core |
| Creation Mode | Saved Receipt field or committed derived summary | Core |
| Organisation Name | Saved Receipt field or committed derived summary | Core |
| Branch Name | Saved Receipt field or committed derived summary | Core |
| Supplier | Saved Receipt field or committed derived summary | Core |
| Source Purchase Order Reference | Saved Receipt field or committed derived summary | Core |
| Receiving Location / Warehouse | Saved Receipt field or committed derived summary | Core |
| Total Received Qty | Saved Receipt field or committed derived summary | Core |
| Total Damage Qty | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Total Shortage Qty | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Total Excess Qty | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Stock / Inventory Reference Status | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Created By | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Created Date-Time | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Last Updated By | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Last Updated Date-Time | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Supplier Invoice Number | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Supplier Invoice Date | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Supplier Challan Number | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Transporter | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Vehicle Number | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |
| Attachment | Saved Receipt field or committed derived summary | Optional, only if configured and field-accessible |

### 9.2 Filter

| Filter | Behavior |
| --- | --- |
| Receipt Date range | Permission-scoped; eligible values from committed records and relevant master/source |
| Document Date range | Permission-scoped; eligible values from committed records and relevant master/source |
| Document Status | Permission-scoped; eligible values from committed records and relevant master/source |
| Creation Mode | Permission-scoped; eligible values from committed records and relevant master/source |
| Branch | Permission-scoped; eligible values from committed records and relevant master/source |
| Supplier | Permission-scoped; eligible values from committed records and relevant master/source |
| Source Purchase Order number | Permission-scoped; eligible values from committed records and relevant master/source |
| Receiving Location | Permission-scoped; eligible values from committed records and relevant master/source |
| Product | Permission-scoped; eligible values from committed records and relevant master/source |
| Created By | Permission-scoped; eligible values from committed records and relevant master/source |
| Stock / Inventory Reference Status | Permission-scoped; eligible values from committed records and relevant master/source |
| Invoice/Return linked state | Permission-scoped; eligible values from committed records and relevant master/source |

**Quick filters:** Open/Saved, Cancelled, Direct, PO-based, Pending Invoice, Used in Invoice, Damage Qty > 0, Shortage Qty > 0 and attachment indicator only where source-supported/configured; counts and state of pending Invoice/Return require owning-module authoritative data. Never derive action eligibility from a quick-filter label alone.

### 9.3 Document Search

Search by Receipt Number, Supplier name/code, PO Number, Product code/name, Supplier Challan Number, Supplier Invoice Number, Vehicle Number, Transporter and Branch as enabled. Apply record-level and field-level access restrictions; exclude unsaved/discarded records. Clear/Reset returns authorized catalogue view without exposing out-of-scope data.

### 9.4 Quick Links

### 9.4.1 Catalogue-Level Quick Links

| Action | Availability | System result |
| --- | --- | --- |
| Create New | Explicit create grant and published enabled mode | Open unsaved Add form |
| Search/Filter/Clear | View/catalogue grant | Refresh eligible result set |
| Refresh | View grant | Re-read committed status/quantity |
| Export / bulk action | No default permission; separate published contract | Only authorized masked data if enabled |

### 9.4.2 Transaction-Level Quick Links

| Action | Availability | System result |
| --- | --- | --- |
| View / Back | Authorized saved record | Read-only committed evidence |
| Edit | Explicit Edit permission and no child/posting lock | Eligible field updates only |
| Cancel | Procurement Manager candidate + explicit Cancel permission + safe reversible event | Audit mandatory reason; atomic reversal or deny |
| Source PO / downstream navigation | Separate source/child View permission | View effective linked source only |
| Print / Export / Attachment | Separate positive authorization | Render saved committed data only |
| Audit / History | Independent read-only audit grant | Immutable historical changes; no privileged edit |

## 10. Business Rules, Standard Variations and Configuration

### 10.1 Business rules (authoritative business behavior)

Business-rule identifiers in this document are local and stable. Where a configured variation lacks a published technical contract, it remains protected by a **blocking activation condition**; the stated variation is not authorization to execute unverified behavior.

| Business rule | Subject | Operative requirement | User-facing validation / denial |
| --- | --- | --- | --- |
| BR-001 | Document Number Generation | System generates the Purchase Receipt number only after first successful Save. | Document number could not be generated. Please try again. |
| BR-002 | Document Number Read-only | Document Number is system-controlled and cannot be edited manually. | Document Number cannot be edited. |
| BR-003 | Document Date Default | Document Date defaults from system business date and remains read-only. | N/A |
| BR-004 | Receipt Date Mandatory and Valid | Receipt Date is mandatory and must follow configured date rules. | Receipt Date is required or invalid. |
| BR-005 | Status System-controlled | Status is set by the system on Save and through lifecycle rules. User cannot change it manually. | Status cannot be edited manually. |
| BR-006 | Creation Mode Assignment | Creation Mode is set as Direct or Purchase Order-based based on selected create path and remains read-only after assignment. | Creation Mode is system-controlled. |
| BR-007 | Organisation Default | Organisation defaults from logged-in context and remains read-only. | N/A |
| BR-008 | Branch Default and Access | Branch defaults from logged-in / operating context and must be within user access. | Selected branch is not allowed. |
| BR-009 | Created By Capture | Created By captures the logged-in user on first successful Save. | N/A |
| BR-010 | Created Date-Time Capture | Created Date-Time captures system date-time on first successful Save. | N/A |
| BR-011 | Supplier Mandatory | Supplier is mandatory for Purchase Receipt. | Supplier is required. |
| BR-012 | Supplier Behavior by Creation Mode | In Direct Receipt, Supplier is selected by user. In Purchase Order-based Receipt, Supplier is derived from source Purchase Order and locked. | Supplier cannot be changed for Purchase Order-based receipt. |
| BR-013 | Supplier Code Derivation | Supplier Code is derived from Supplier or source Purchase Order and remains read-only. | N/A |
| BR-014 | Supplier Address Derivation | Supplier Address is derived from Supplier / source snapshot and remains read-only. | N/A |
| BR-015 | Supplier Contact Derivation | Supplier contact details are derived from Supplier / source snapshot and remain read-only. | N/A |
| BR-016 | Source Purchase Order Reference Required | Source Purchase Order reference is required for Purchase Order-based receipt. | Source Purchase Order reference is required. |
| BR-017 | Source Purchase Order Reference Read-only | Source Purchase Order references are read-only after selection. | Source Purchase Order reference cannot be edited manually. |
| BR-018 | Source Purchase Order Count Calculation | Source Purchase Order Count is calculated from selected source Purchase Orders. | N/A |
| BR-019 | Receiving Location Mandatory | Receiving Location / Warehouse is mandatory in core Purchase Receipt. | Receiving Location is required. |
| BR-020 | Storage Location Conditional | Storage Location is required only where inventory / warehouse setup makes it mandatory. | Storage Location is required. |
| BR-021 | Department Validation | Department is optional unless configured as mandatory. If selected, it must be active and allowed. | Selected Department is inactive or not allowed. |
| BR-022 | Supplier Invoice Number and Date Pairing | If Supplier Invoice Number is entered, Supplier Invoice Date must also be entered. If Supplier Invoice Date is entered, Supplier Invoice Number must also be entered. | Supplier Invoice Number and Supplier Invoice Date must be entered together. |
| BR-023 | Supplier Invoice Number Format and Length | Supplier Invoice Number must follow configured length and allowed-character rules. | Supplier Invoice Number is invalid. |
| BR-024 | Duplicate Supplier Invoice Reference Check | If duplicate-control policy is enabled, the same Supplier + Supplier Invoice Number + Supplier Invoice Date must not be reused. | Duplicate Supplier Invoice reference already exists. |
| BR-025 | Supplier Challan Number Validation | Supplier Challan Number must follow configured length and format rules where enabled. | Supplier Challan Number is invalid. |
| BR-026 | Supplier Dispatch Reference Validation | Supplier Dispatch Reference must follow configured length and format rules where enabled. | Supplier Dispatch Reference is invalid. |
| BR-027 | Transporter Active Validation | Selected Transporter must be active and allowed. | Selected Transporter is inactive or not allowed. |
| BR-028 | Vehicle Number Validation | Vehicle Number must follow configured format where enabled. | Vehicle Number is invalid. |
| BR-029 | Insurance Provider Validation | Selected Insurance Provider must be active and allowed. | Selected Insurance Provider is inactive or not allowed. |
| BR-030 | Insurance Details Length Validation | Insurance Details must stay within configured text length. | Insurance Details exceed allowed length. |
| BR-031 | Commercial Reference Read-only | Purchase Order-derived commercial references are read-only in core Purchase Receipt. | Commercial reference values cannot be edited. |
| BR-032 | Tax Reference Read-only | Tax references are read-only in core Purchase Receipt and do not create tax posting. | Tax reference values cannot be edited. |
| BR-033 | Commercial and Tax Reference Preservation | Stored commercial and tax reference values must be preserved for visibility, output, and downstream matching where configured. They must not be replaced by live changed master/source values without governed correction. | N/A |
| BR-034 | Total Received Qty Calculation | Total Received Qty is the sum of Received Qty from active non-deleted lines. | N/A |
| BR-035 | Total Damage Qty Calculation | Total Damage Qty is the sum of Damage Qty from active non-deleted lines where enabled. | N/A |
| BR-036 | Total Shortage Qty Calculation | Total Shortage Qty is a sum of valid system-derived Shortage Qty across active PO-derived lines only when the line-level expected-delivery contract has been verified and the control is enabled. Otherwise do not present a fabricated numeric total. | N/A |
| BR-037 | Total Excess Qty Visibility | Total Excess Qty is visibility-only in core and must not enable over-receipt. | N/A |
| BR-038 | Total Line Count Calculation | Total Line Count is calculated from active non-deleted lines. | N/A |
| BR-039 | Stock Reference Status Control | Stock / Inventory Reference Status is system-controlled where stock touchpoint is configured. | Stock Reference Status cannot be edited manually. |
| BR-040 | Purchase Invoice Reference Read-only | Purchase Invoice references are read-only once created downstream. | Purchase Invoice reference cannot be edited. |
| BR-041 | Purchase Return Requisition Reference Read-only | Purchase Return Requisition references are read-only once created downstream. | Purchase Return Requisition reference cannot be edited. |
| BR-042 | Purchase Return Reference Read-only | Purchase Return references are read-only once created downstream. | Purchase Return reference cannot be edited. |
| BR-043 | Header Remarks Validation | Header Remarks are optional but must stay within configured text length. | Remarks exceed allowed length. |
| BR-044 | Attachment Rule | Attachments are allowed only where configured and within allowed type, size, count, permission, and status rules. | Attachment is not allowed due to file type, size, count, status, or permission restriction. |
| BR-045 | Cancellation Reason Mandatory | For Parts Receipt **document cancellation**, a nonempty Cancellation Reason is mandatory for every authorized cancellation, independent of the former optional setting; line cancellation has its own action contract. | Cancellation Reason is required. |
| BR-046 | Version Number Check | Save is blocked if Purchase Receipt version is stale. | This Purchase Receipt was updated by another user. Please refresh and try again. |
| BR-047 | Last Updated By Capture | Last Updated By updates after successful edit Save. | N/A |
| BR-048 | Last Updated Date-Time Capture | Last Updated Date-Time updates after successful edit Save. | N/A |
| BR-049 | Audit Reference Creation | System creates or updates audit reference for saved Purchase Receipt actions. | N/A |
| BR-050 | Line Number Generation | Line Number is system-generated and must remain stable for traceability. | N/A |
| BR-051 | Line Status Control | Line Status is system-controlled and cannot be manually changed. | Line Status cannot be edited manually. |
| BR-052 | Line Origin Mandatory and Read-only | Every line must have Line Origin as Purchase Order-derived or Direct/Manual. User cannot edit it. | Line Origin is required and system-controlled. |
| BR-053 | Source Purchase Order Number Required | Source Purchase Order Number is required for every Purchase Order-derived line. | Source Purchase Order Number is required for PO-derived line. |
| BR-054 | Source Purchase Order Line Reference Required | Source Purchase Order Line Reference is required for every Purchase Order-derived line. | Source Purchase Order Line Reference is required. |
| BR-055 | Source Ordered Qty Read-only | Source Ordered Qty is derived from source Purchase Order and read-only. | Source Ordered Qty cannot be edited. |
| BR-056 | Already Received Qty Read-only | Already Received Qty is derived from source Purchase Order and read-only. | Already Received Qty cannot be edited. |
| BR-057 | Pending Receipt Qty Revalidation | Source Pending Receipt Qty must be revalidated from the latest Purchase Order line before Save. | One or more Purchase Order lines no longer have sufficient pending receivable quantity. Please refresh and review the line quantities. |
| BR-058 | Product Mandatory | Product Code is mandatory on every active line. | Product is required. |
| BR-059 | Product Active Validation for Manual Lines | For direct/manual lines, selected Product must be active and allowed. | Selected product is inactive or not allowed. |
| BR-060 | Product Name Derivation | Product Name is auto-populated from Product or source and read-only. | N/A |
| BR-061 | Product Description Behavior | Product Description is source-derived/read-only for Purchase Order-derived lines and editable only for manual lines where configured. | Product Description cannot be edited for source-derived line. |
| BR-062 | Product Type Derivation | Product Type is derived from Product Master and read-only. | N/A |
| BR-063 | UOM Mandatory | UOM is mandatory on every active line. | UOM is required. |
| BR-064 | UOM Validation and Protection | For Purchase Order-derived lines, UOM is source-derived and read-only. For manual lines, UOM must be valid for Product. | Selected UOM is not valid for this product. / Source-derived UOM cannot be edited. |
| BR-065 | Received Qty Mandatory | Received Qty is mandatory on every active line. | Received Qty is required. |
| BR-066 | Received Qty Positive and Precision | Received Qty must be greater than zero and must follow UOM precision. | Received Qty must be greater than zero. |
| BR-067 | Received Qty Cannot Exceed Source Pending Qty | For Purchase Order-derived lines, Received Qty must not exceed latest source Pending Receipt Qty in core. | Received Qty cannot exceed pending receivable quantity of the source PO line. |
| BR-068 | Damage Qty Boundary | Damage Qty must be zero or positive and must not exceed accepted Received Qty; when Receipt Supplier Invoice Quantity is captured, the additional invoice-quantity cap also applies. Damage Qty cannot be used to turn physically rejected/held goods into accepted stock. | Damage Qty cannot exceed Received Qty or the applicable captured Supplier Invoice Quantity. |
| BR-069 | Damage Qty Has No Source PO Impact | Damage Qty is reference/control only and must not separately update Purchase Order received or pending quantity. | N/A |
| BR-070 | Damage Reason Mandatory | Damage Reason is mandatory when Damage Qty is greater than zero. | Damage Reason is mandatory when Damage Qty is greater than zero. |
| BR-071 | Damaged Item Attachment Mandatory Where Configured | If damaged-item attachment rule is active, attachment is mandatory when Damage Qty is greater than zero. | Attachment is mandatory for damaged items. |
| BR-072 | Shortage Qty System-derived | Shortage Qty is a non-editable system-derived reference where a separately approved expected-delivery basis and derivation contract exist. Do not infer physical shortage merely because a PO has unreceived pending quantity. Until this contract is published, computed Shortage Qty is unavailable rather than guessed or shown as a reliable zero. | Shortage Qty cannot be edited manually; automatic derivation requires a verified expected-delivery basis. |
| BR-073 | Shortage Qty Has No Source / Stock / Settlement Impact | Shortage Qty is for visibility/control only. It must not update Purchase Order received quantity, Purchase Order pending quantity, stock quantity, claim, settlement, approval, or exception workflow in core. | N/A |
| BR-074 | Excess Qty Core Behavior | Excess Qty is visibility/validation only in core. It must not allow over-receipt in Purchase Order-derived receipt. Any overreceipt exception beyond this core guard requires independently published approval, tolerance and stock handling. | Excess receipt is not allowed in core Purchase Receipt. |
| BR-075 | Line Receiving Location Validation | Line Receiving Location is required only where line-level location is enabled. | Line Receiving Location is required. |
| BR-076 | Batch / Serial Conditional Capture | Batch / Serial Reference is required only where Product or inventory setup requires it. | Batch / Serial details are required for this product. |
| BR-077 | Purchase Rate Reference Read-only | Purchase Order-derived Purchase Rate Reference is read-only in core Purchase Receipt. | Purchase Rate Reference cannot be edited. |
| BR-078 | Discount Reference Read-only | Purchase Order-derived Discount Reference is read-only in core Purchase Receipt. | Discount Reference cannot be edited. |
| BR-079 | Tax Reference Read-only | Purchase Order-derived Tax Reference is read-only in core Purchase Receipt. | Tax Reference cannot be edited. |
| BR-080 | Line Amount Reference Read-only | Line Amount Reference is read-only where source-derived or system-calculated. | Line Amount Reference cannot be edited. |
| BR-081 | Stock Line Reference Read-only | Stock / Inventory Line Reference is system-controlled and read-only. | Stock reference cannot be edited manually. |
| BR-082 | Purchase Invoice Line Reference Read-only | Purchase Invoice Line Reference is read-only after downstream invoice usage. | Purchase Invoice Line Reference cannot be edited. |
| BR-083 | Purchase Return Requisition Line Reference Read-only | Purchase Return Requisition Line Reference is read-only after downstream usage. | Purchase Return Requisition Line Reference cannot be edited. |
| BR-084 | Purchase Return Line Reference Read-only | Purchase Return Line Reference is read-only after downstream usage. | Purchase Return Line Reference cannot be edited. |
| BR-085 | Line Remarks Validation | Line Remarks are optional but must stay within configured text length. | Line Remarks exceed allowed length. |
| BR-086 | Line Cancellation Reason Mandatory | Line Cancellation Reason is mandatory where configured. | Line Cancellation Reason is required. |
| BR-087 | Soft Delete Flag Control | Soft Delete Flag is system-maintained. User cannot edit it directly. | Soft Delete Flag cannot be edited manually. |
| BR-088 | Line Version Check | Save is blocked if any edited line version is stale. | One or more lines were updated by another user. Please refresh and try again. |
| BR-089 | Line Audit Reference | Line Audit Reference links line changes to audit/history. | N/A |
| BR-090 | Direct Receipt Enablement | Direct Receipt is allowed only where configured and authorized. Direct Receipt requires its own independently enabled published control. | Direct Purchase Receipt creation is not allowed. |
| BR-091 | Purchase Order-based Receipt Enablement | Purchase Order-based Receipt is allowed only where configured and authorized. | Purchase Order-based Purchase Receipt creation is not allowed. |
| BR-092 | Source Purchase Order Eligibility | Source Purchase Order must be eligible, accessible, allowed by type/status, and must have pending receivable quantity. | Selected Purchase Order is not eligible for Purchase Receipt creation. |
| BR-093 | Source Purchase Order Line Eligibility | Source Purchase Order line must be active and must have Pending Receipt Qty greater than zero. | Selected Purchase Order line is not eligible for receipt. |
| BR-094 | Same-supplier Multi-PO Control | Multiple Purchase Orders can be selected in one Purchase Receipt only when all selected Purchase Orders belong to the same Supplier. Mixed-supplier receipt is blocked. | All selected Purchase Orders must belong to the same supplier. |
| BR-095 | Ineligible Source Line Display Only | Ineligible Purchase Order lines may be shown read-only where configured, but cannot be selected or saved. | This Purchase Order line is not eligible for receipt. |
| BR-096 | Explicit Source Status Exclusion | Cancelled, Closed, Expired, Fully Received, or blocked Purchase Orders must not be eligible as source. | Selected Purchase Order status is not allowed for Purchase Receipt. |
| BR-097 | Final Source Revalidation Before Save | Source Purchase Order status, line status, Pending Receipt Qty, version, and user access must be rechecked immediately before Save. | Source Purchase Order data changed. Please refresh and try again. |
| BR-098 | Manual Lines in PO-based Receipt | Manual lines in Purchase Order-based receipt are allowed only where mixed-origin receipt is configured. | Manual line addition is not allowed for this Purchase Receipt. |
| BR-099 | Minimum PO-derived Line in PO-based Receipt | In Purchase Order-based receipt, at least one Purchase Order-derived line must remain at Save. | At least one Purchase Order-derived line is required for PO-based Purchase Receipt. |
| BR-100 | No Auto-merge of Line Origins | Purchase Order-derived and manual lines must remain separately traceable. They must not be auto-merged. | N/A |
| BR-101 | First Save Atomicity | Header, lines, document number, source references, source update, stock update where applicable, attachments, and audit must save together or rollback together. | Purchase Receipt could not be created completely. No partial record was saved. |
| BR-102 | Final Save Validation Gate | Save is blocked if any mandatory validation remains unresolved. | Purchase Receipt cannot be saved because mandatory validations are pending. |
| BR-103 | Duplicate Save Prevention | Duplicate Save clicks, retries, or duplicate API/import requests must not create duplicate receipts or duplicate source updates. | Duplicate save request detected. Please wait or refresh. |
| BR-104 | Unsaved Receipt Not Official | Unsaved, failed, discarded, or rolled-back receipts must not appear in index, reports, or official output. | Output cannot be generated for unsaved Purchase Receipt. |
| BR-105 | Minimum One Active Line | Purchase Receipt must have at least one active non-deleted line. | At least one line item is required to save the document. |
| BR-106 | Duplicate Line Control | Duplicate line validation must follow configuration and must preserve source line traceability. | Duplicate Purchase Receipt line is not allowed. |
| BR-107 | Manual Line Has No PO Impact | Manual lines must not update Purchase Order Received Qty, Pending Receipt Qty, or Purchase Order receipt progress. | Source update is not allowed because valid PO traceability is missing. |
| BR-108 | PO-derived Line Updates PO Receipt Progress | Only Purchase Order-derived lines update source Purchase Order Received Qty, Pending Receipt Qty, and receipt progress. | N/A |
| BR-109 | Source Update Rollback | If Purchase Receipt Save fails, related Purchase Order receipt updates must rollback. | Purchase Receipt was not saved. Source Purchase Order quantities were not updated. |
| BR-110 | Edit Allowed Only in Editable State | Normal edit is allowed only while document and affected lines are in editable state and have no blocking dependency. | Document cannot be edited in the current state. |
| BR-111 | Source Re-link Blocked After Save | Saved Purchase Order-derived lines cannot be re-linked to another Purchase Order through normal edit. | Source Purchase Order cannot be changed after Save. |
| BR-112 | Received Qty Locked After Stock Reference | Received Qty cannot be edited after stock/inventory reference exists unless approved correction/reversal flow exists. | Received Qty cannot be changed because stock reference exists. |
| BR-113 | Received Qty Locked by Invoice / Return Dependency | Received Qty cannot be edited when Purchase Invoice, Purchase Return Requisition, or Purchase Return dependency exists. | Received Qty cannot be changed because downstream dependency exists. |
| BR-114 | Received Qty Reduction Releases PO Pending Qty | If an editable PO-derived Received Qty is reduced, released quantity must return to source PO Pending Receipt Qty. | N/A |
| BR-115 | Stock / Inventory Update Atomicity | If stock/inventory update is part of Save and it fails, the full Purchase Receipt Save must rollback. | Purchase Receipt could not be saved because stock update failed. |
| BR-116 | Stock Reference Locks Unsafe Edits | Once stock reference makes reversal unsafe, normal edit/delete/cancel must be blocked. | Action cannot be completed because stock reference cannot be safely reversed. |
| BR-117 | Cancellation Eligibility | Cancellation is allowed only when source PO reversal, stock reversal, and downstream dependency checks are safe. Only an explicitly authorized Procurement Manager may request document cancellation and must provide a nonempty Cancellation Reason. | Purchase Receipt is not eligible for cancellation. |
| BR-118 | Cancellation Reverses PO Receipt Progress | Valid cancellation of Purchase Order-derived lines must reverse/recalculate PO Received Qty, Pending Receipt Qty, and receipt progress. | N/A |
| BR-119 | Cancellation Requires Safe Stock Reversal | Cancellation is blocked if stock/inventory reversal is unsafe or fails. | Purchase Receipt cannot be cancelled because stock reversal is not safe. |
| BR-120 | Cancellation Blocked by Purchase Invoice | Cancellation is blocked if the receipt line/document is already used in Purchase Invoice. | Purchase Receipt cannot be cancelled because Purchase Invoice exists. |
| BR-121 | Cancellation Blocked by Return Dependency | Cancellation is blocked if the receipt line/document is already used in Purchase Return Requisition or Purchase Return. | Purchase Receipt cannot be cancelled because return dependency exists. |
| BR-122 | Cancellation Audit | Cancellation must capture user, timestamp, reason where required, old values, new values, source reversal, and stock reversal result. | N/A |
| BR-123 | Initial Saved Status | On first successful Save, system sets the configured initial saved/editable Purchase Receipt status. | N/A |
| BR-124 | Finalized Status Trigger Where Enabled | If Finalized status is enabled, it must be reached only through a defined trigger such as successful save/post/finalize action. | Finalization trigger is not configured. |
| BR-125 | Cancelled and Final States Read-only | Cancelled, Finalized, stock-locked, invoice-linked, return-linked, or controlled records open as read-only for normal maintenance. | Document cannot be edited in the current state. |
| BR-126 | No Invoice / Payment / Accounting Posting | Purchase Receipt must not create Purchase Invoice, payable, payment, settlement, tax posting, accounting entry, or ledger posting in core. | N/A |
| BR-127 | No Claim / Settlement Workflow | Damage, shortage, and excess fields must not create claim, settlement, approval, or exception workflow in core. | N/A |
| BR-128 | API / Import Parity | API/import must follow the same rules as UI. It cannot bypass source, supplier, quantity, location, stock, lifecycle, cancellation, or audit rules. | Purchase Receipt import failed due to validation errors. |
| BR-129 | System Field Protection | System-derived, source-derived, calculated, status, source reference, downstream reference, stock reference, and audit fields cannot be overwritten manually. | System-derived fields cannot be updated manually. |
| BR-130 | Active Lookup Revalidation | Selected lookup values must be active and allowed at Save. | One or more selected values are inactive or not allowed. |
| BR-131 | Historical Inactive Lookup Visibility | Saved inactive lookup values remain visible for history but cannot be newly selected or reselected. | N/A |
| BR-132 | Validation Error Stay on Form | If validation fails, user remains on the form and all applicable errors should be shown together. | Please correct the highlighted errors before saving. |
| BR-133 | Output Uses Saved Data Only | Print/export must use saved committed Purchase Receipt data only. | Output cannot be generated for unsaved Purchase Receipt. |
| BR-134 | Output Uses Stored Transaction Values | Output must use stored transaction values captured on the saved Purchase Receipt and its source snapshot, not live master/source values that changed later. | N/A |
| BR-135 | Output Label Boundary | Output must show the document as Purchase Receipt / receipt evidence, not invoice, payment, claim, settlement, or accounting voucher. | N/A |
| BR-136 | Security and Field-level Control | Access must follow role, organisation, branch, supplier, source document, data scope, field security, status, and action permission. | You do not have permission to perform this action. |
| BR-137 | Rule Overlay Safety | Lower-level rules may add stricter controls but must not weaken source traceability, same-supplier control, quantity integrity, cancellation safety, stock control, lifecycle, or audit. | Mandatory core controls cannot be weakened. |
| BR-138 | Purchase Invoice Readiness | Saved eligible Purchase Receipt may become source for Purchase Invoice where configured. Purchase Invoice owns invoice validation and finance processing. | N/A |
| BR-139 | Return Readiness | Saved eligible Purchase Receipt may become source for Purchase Return Requisition or Purchase Return. Returnable quantity must be based on actual received quantity minus already requested/returned quantity where applicable. | N/A |
| BR-140 | Source PO Receipt Status Refresh | Source Purchase Order receipt progress/status is refreshed only from Purchase Order-derived receipt line impact. | N/A |
| BR-141 | Receipt Must Not Update PO Invoice Progress | Purchase Receipt updates only Purchase Order receipt progress. It must not update Purchase Order invoice progress. | N/A |
| BR-142 | Damage Qty Has No Commercial Impact in Core | Damage Qty must not separately change source PO commercial values or receipt commercial reference values in core. | N/A |
| BR-143 | Purchase Receipt Edit Save Atomicity | Edit Save must update allowed fields, totals, source PO impact, stock reference where applicable, version, and audit together or rollback together. | Purchase Receipt could not be updated completely. No partial update was saved. |
| BR-144 | Validate supplier invoice date range | Supplier Invoice Date, where captured on Purchase Receipt, must be on or before the Purchase Receipt Document Date and must not be older than one year from the document date. This rule applies with the configured supplier-invoice reference behavior and does not create Purchase Invoice, payable, payment, settlement, or accounting posting. | Supplier Invoice Date must be on or before Document Date and must not be more than one year old. |
| BR-145 | Validate supplier invoice number uniqueness | The system must block duplicate Supplier Invoice Number for the same Supplier and Company where supplier invoice reference capture is enabled for Purchase Receipt. The duplicate check must be revalidated on Save to prevent stale duplicate creation. | Supplier Invoice Number is already used for this supplier and company. |
| BR-146 | Validate damaged quantity against supplier invoice quantity | If Receipt Supplier Invoice Quantity is captured, Damage Qty must also not exceed that entered quantity. The Received Qty cap remains in force in every case; neither value authorizes acceptance of physically held/rejected goods. | Damaged Quantity cannot exceed the applicable Received Qty or Supplier Invoice Quantity limit. |
| BR-147 | Create Excess Quantity when Receipt exceeds PO Quantity | If Allow Receipt Exceeding PO Quantity is enabled and supplier delivers more than ordered or more than pending PO quantity, the system must allow over-receipt and record the difference as Excess Quantity. Formula: Excess Quantity = Received Quantity - PO Pending Receipt Quantity. If the rule is disabled, Save must be blocked. | Received Quantity exceeds PO pending quantity and over-receipt is not allowed. |
| BR-148 | Apply default data template on Purchase Receipt creation | If an active default data template exists for Purchase Receipt by document type, branch, role, or configured context, the system must auto-populate configured default fields such as Receiving Location, storage reference, transporter reference, default warehouse, and receipt reference fields. Runtime users may override pre-filled values before Save unless the field is configured read-only or source-derived. | N/A |
| BR-149 | Validate document date against financial year and open period | Before Purchase Receipt Save, system must validate that Document Date belongs to an existing financial year, the financial year is open, the financial period exists and is open, and configured back-period/post-period restrictions are satisfied. This validation runs before normal receipt validations. | Document Date is not allowed because financial year or period validation failed. |
| BR-150 | Validate parent financial year before linked document creation | When creating Purchase Receipt from Purchase Order, the system must validate that the selected parent Purchase Order financial year is not closed. If the parent financial year is closed, source selection or Save must be blocked. | Selected parent document belongs to a closed financial year. |
| BR-151 | Retry failed stock and financial postings with idempotency | **Technical contract held:** The source defines a retry model with a 60-second interval and five attempts where enabled, but it does not establish how a committed Receipt could coexist with a failed **mandatory** stock/PO posting under the approved atomic-Save requirement. A failed mandatory posting blocks or rolls back Save; post-commit retries may be used only for a separately authorized non-mandatory handshake with a published idempotency, Posting Status, failure and compensation contract. No Receipt GL/JV posting is introduced. | Mandatory posting failure: Receipt Save not committed. Optional retry route unavailable until an approved contract exists. |
| BR-152 | Maintain technical Posting Status separately from business Document Status | Technical Posting Status must track stock/JV/integration processing state separately from business Document Status. Posting Status values may include pending, stock_posted, stock_pending, jv_posted, and jv_pending where applicable. It must not replace business receipt lifecycle/status values. | N/A |
| BR-153 | Allow Inspection Document as Purchase Receipt source where configured | The system must allow Inspection Document to be available as a source for Purchase Receipt only where the inspection-to-receipt flow is configured. The source lookup must show only eligible, saved/finalized inspection records with receipt-eligible quantity and valid user access. | Selected Inspection Document is not eligible for Purchase Receipt. |
| BR-154 | Load receipt-eligible quantity from Inspection source | When Purchase Receipt is created from Inspection Document, the system must load only receipt-eligible inspection quantities based on Product Status, Product Availability Status, Next Transaction Eligibility, source UOM, and configured receipt quantity formula. | No receipt-eligible inspection quantity is available. |
| BR-155 | Revalidate Inspection source eligibility before Receipt Save | If Inspection Document is used as source, the system must revalidate inspection status, product status, availability status, next transaction eligibility, pending receipt quantity, and source version immediately before Save. Save must be blocked if the inspection became ineligible or changed while the user was working. | Selected Inspection source is no longer eligible. Please reload latest data. |
| BR-156 | Keep embedded Inspection child status independent from Receipt status | When inspection is embedded as a tab inside Purchase Receipt, the Inspection tab must maintain its own child Inspection Status. The parent Purchase Receipt status must remain independent unless an approved status-impact rule is enabled. | N/A |
| BR-157 | Configure Inspection-to-Receipt status impact | The system must allow configuration to decide whether Inspection Status affects Purchase Receipt status. Default behavior keeps parent and child statuses independent. If configured, mapping must explicitly define which Inspection Status can change or restrict the Receipt status/action. | Inspection-to-Receipt status mapping is not configured. |
| BR-158 | Block Receipt status update from Inspection when impact rule is disabled | If inspection-to-parent status impact is disabled, changing or completing embedded Inspection must not change Purchase Receipt business status. The inspection result may still appear as a read-only reference. | Inspection status cannot update Purchase Receipt status because impact rule is disabled. |
| BR-159 | Validate existing child document during source selection | When a source document number is selected, the system must check whether an eligible child document already exists for that source. If a valid child exists and the configured flow requires using that child, the user must be informed to select the child document instead of the original source. | A child document already exists for the selected source document. Please select the child document to proceed. |
| BR-160 | Configure inventory posting owner for receipt stock event | The system must allow exactly one inventory posting owner for the same stock event across Purchase Receipt, Purchase Invoice, and Inspection Document. Purchase Receipt can own inventory posting only when the configured inventory rule assigns ownership to Receipt for that flow. Parts default event owner is Receipt; Inspection-first requires a separately published route. | Inventory posting owner is not configured for this stock event. |
| BR-161 | Prevent duplicate inventory posting across Receipt, Invoice, and Inspection | Before Purchase Receipt posts inventory, the system must confirm that no other document already owns or posted inventory for the same stock event. If Purchase Invoice or Inspection owns the stock event, Receipt must not post duplicate inventory. Duplicate event detection must be proven; otherwise block the stock-affecting commit. | Inventory cannot be posted from Receipt because another document owns this stock event. |
| BR-162 | Validate inventory configuration conflict during rule setup | When configuring inventory posting rules, if the same stock event is already assigned to another document, the system must block conflicting configuration or educate the configurator about the existing active owner. | Inventory rule conflict found. This stock event is already configured under another document. |
| BR-163 | Configure inventory bucket movement by inspection bucket | The system must allow inventory bucket movement to be configured by inspection quantity bucket. Business may decide whether Accepted, Rework, Rejected, Damage, Hold, and Excess quantities should move to separate inventory buckets/statuses or one common stock bucket. In the Parts accepted-only route, any stock posting is limited to accepted eligible Received Qty. An Inspection-held/rejected/pending bucket cannot be posted into available accepted stock without a separately approved Inventory custody contract. | Inventory bucket movement rule is not configured. |
| BR-164 | Post all received quantities into one stock bucket by default | Default behavior must post all received quantities into one common stock bucket, regardless of inspection bucket, unless bucket-wise inventory movement is enabled by configuration. In the Parts accepted-only route, any stock posting is limited to accepted eligible Received Qty. An Inspection-held/rejected/pending bucket cannot be posted into available accepted stock without a separately approved Inventory custody contract. | Inventory posting to common stock bucket failed. |
| BR-165 | Enable bucket-wise inventory movement only by rule | **Conditional route held:** Bucket-wise inventory movement requires a separately approved owning module, stock-bucket map, event identity and posted-quantity allocation. In the current accepted-only Receipt route, only eligible accepted quantity may post through Receipt; Rework, Rejected, Hold and Pending Decision remain Inspection/custody owned. Do not create additional stock events from the Damage/Shortage/Excess reference fields. A published Inspection-first route may have a different explicit owner and map, never double-posted. | Block bucket posting without the authorized route, owner, mapping and no-duplication contract. |
| BR-166 | Validate bucket mapping before inventory posting | If bucket-wise posting is enabled, every quantity bucket selected for posting must have a valid inventory bucket/status mapping. Save/posting must be blocked if any required mapping is missing. | Inventory bucket mapping is missing for one or more quantity buckets. |
| BR-167 | Prevent duplicate posting between common bucket and bucket-wise posting | The same quantity must not be posted to both the common stock bucket and separate bucket-wise stock buckets. Only one posting mode may apply for the same stock event. | Duplicate inventory posting mode detected. |
| BR-168 | Audit selected inventory bucket posting mode | System must audit whether Purchase Receipt inventory was posted into one common stock bucket or separate bucket-wise stock buckets, including rule ID, document number, quantity, bucket/status, user/system actor, and timestamp. | N/A |
| BR-169 | Block Shortage Quantity from Purchase Receipt received quantity by default | Shortage Quantity must not be included in Purchase Receipt Received Quantity by default because shortage was not physically received. It remains reference/claim quantity unless configured otherwise. | Shortage Quantity cannot be included in Purchase Receipt quantity. |
| BR-170 | Block inventory posting for Shortage Quantity by default | Shortage Quantity must not create stock-in, stock-out, or bucket movement by default because it is not physical inventory. | Shortage Quantity cannot create inventory impact. |
| BR-171 | Allow Receipt eligibility for receipt-eligible inspected quantity | If Inspection is the Receipt source, **Physical Inspected Quantity alone is not proof of acceptance**. Only the quantity explicitly classified as accepted and receipt-eligible by the authoritative Inspection status/availability/next-transaction contract may populate Received Qty. The proposed physical-inspected basis cannot activate until an approved, non-overlapping acceptance formula and event identity are published. | Inspection quantity is not confirmed as accepted and receipt-eligible. |
| BR-172 | Use committed saved Purchase Receipts only for reporting | Purchase Receipt reports must use committed saved documents only. Unsaved forms, failed Save attempts, discarded forms, and rolled-back transactions must not be included. | N/A |
| BR-173 | Enforce same validations for UI, API, and import | API and import must follow the same validations as UI for source eligibility, source-child validation, inspection requirement, quantity rules, inventory ownership, bucket returnability, parent freeze, cancellation restriction, audit, and atomic Save. | API/import validation failed. Same rules as UI are enforced. |
| BR-174 | Configure concurrency conflict handling | The system must allow concurrency handling to be configured. Default behavior blocks Save and requires reload when another user/process changes source eligibility, inspection result, source pending quantity, or inventory ownership while current user is editing. | Concurrency policy is not configured. |
| BR-175 | Block Save when child document is created during edit | If another user creates a valid child document after the current user opened the source/parent document, system must block Save and ask user to reload latest data. | A child document was created while you were editing. Please reload latest data. |
| BR-176 | Block Save when source pending quantity changes during edit | If source pending receipt quantity changes before Save, system must block Save and require the user to reload latest data. | Source pending quantity changed while you were editing. Please reload latest data. |
| BR-177 | Block Save when inventory owner/configuration changes during edit | If active inventory owner or posting rule changed while the user was editing, Save must be blocked to prevent wrong inventory impact. | Inventory configuration changed while you were editing. Please reload latest data. |
| BR-178 | Configure inspection/receipt quantity precision by product or UOM | The system must allow quantity precision to be configured by product, UOM, product tracking type, or document type. Default precision must follow product/UOM quantity precision. | Quantity precision configuration is missing. |
| BR-179 | Validate manual quantity entry against precision | If user enters quantity with decimal precision beyond configured product/UOM precision, system must block or round as per configuration. Default behavior should block invalid precision to avoid hidden quantity changes. | Entered quantity exceeds allowed decimal precision. |
| BR-180 | Block negative Purchase Receipt quantities | Purchase Receipt quantities including Received Quantity, Pending Receipt Quantity, Already Receipted Quantity, Damage Quantity, Shortage Quantity, Excess Quantity, and inspection-derived receipt quantity must not be negative. | Purchase Receipt quantity cannot be negative. |
| BR-181 | Block negative inventory quantities | Inventory posting, bucket movement, reversal, reposting, and return inventory reduction must not create negative inventory quantity unless a separate inventory module rule explicitly supports negative stock outside procurement core. | Inventory posting cannot create negative quantity in procurement core. |
| BR-182 | Use source document UOM for Purchase Receipt source-derived lines | For source-derived Purchase Receipt lines, the system must use the same UOM as the selected source document line or inspection source. Source-derived UOM is copied into receipt line fields and kept read-only by default. | N/A |
| BR-183 | Block Purchase Receipt UOM mismatch | If Purchase Receipt source-derived line UOM differs from source document UOM, system must block Save by default unless a configured document flow explicitly supports conversion. | Receipt UOM must match source document UOM. |
| BR-184 | Configure branch mismatch policy by document flow | The system must allow branch mismatch behavior to be configured by document flow. For Purchase Receipt, the default policy may block or allow branch mismatch based on inventory ownership and branch access configuration. | Branch mismatch policy is not configured for this document flow. |
| BR-185 | Block branch mismatch where Receipt flow requires same branch | If the active Purchase Receipt flow requires source branch and Receipt branch to match, system must block source selection or Save when mismatch exists. | Selected source document branch does not match current document branch. |
| BR-186 | Validate user access for source branch and receipt branch | If branch mismatch is allowed or sources are selected across branch context, the user must have required access to the selected source document branch and the Purchase Receipt branch. | User does not have access to source branch or document branch. |
| BR-187 | Configure warehouse/location inheritance policy | The system must allow Warehouse/Location behavior to be configured by document, source flow, inventory owner, product tracking type, and inspection bucket. Default behavior derives location from source where available and allows edit before Save only if Receipt rules permit it. | Warehouse / Location policy is not configured. |
| BR-188 | Derive warehouse/location from source where available | When Purchase Receipt is source-derived, Warehouse/Location should default from source document, source line, or inspection bucket where available. | N/A |
| BR-189 | Allow warehouse/location edit before Save only where configured | User may edit Warehouse/Location before Save only if Purchase Receipt rule allows it. After Save or child impact, the field becomes read-only unless approved correction flow allows change. | Warehouse / Location cannot be changed for this document flow. |
| BR-190 | Use inventory owner rule to decide final posting location | Final inventory posting location must be decided by active inventory owner rule. If Receipt owns inventory, Receipt location applies. If Inspection owns inventory, inspection bucket/location rule applies. | Inventory posting location could not be determined. |
| BR-191 | Configure tax compatibility policy by document | The system must allow tax compatibility validation to be configured by document type. Default behavior must block multi-source selection only when selected sources have different Place of Supply. Other tax differences may be handled through document-specific tax grouping if configured. | Tax compatibility policy is not configured. |
| BR-192 | Block different Place of Supply by default | If multiple source documents are selected and they have different Place of Supply, system must block selection or Save by default. | Selected source documents have different Place of Supply. |
| BR-193 | Preserve source tax basis at line level | Source-derived receipt line must store source tax basis, tax regime, Place of Supply, and tax reference as read-only fields for traceability where available. | N/A |
| BR-194 | Configure product substitution policy | The system must allow wrong product/substitute product handling to be configured. Default behavior blocks product change in downstream source-derived Receipt. Substitution may be allowed only through approved exception rule. | Product substitution policy is not configured. |
| BR-195 | Block product change by default in source-derived receipt lines | Product Code and Product Name loaded from source must not be changed by default in Purchase Receipt source-derived lines. | Product cannot be changed because it is derived from the selected source document. |
| BR-196 | Allow substitute product only through approved exception | Substitute product may be allowed only if substitution rule is enabled and required reason, approval, source-chain update, tax validation, inventory validation, and audit are completed. | Product substitution requires approved exception. |
| BR-197 | Configure source line deletion policy after child impact | The system must allow source line deletion behavior to be configured by parent-child relationship. Default behavior blocks line deletion when active child impact exists and allows soft delete only after safe reversal or zero-impact validation. | Source line deletion policy is not configured. |
| BR-198 | Block source line deletion when active child impact exists | If a Purchase Receipt line has active child impact such as invoice, return requisition, purchase return, inventory posted, or finance/accounting reference, line deletion must be blocked by default. | Line cannot be deleted because active child document impact exists. |
| BR-199 | Allow soft delete only after child impact is zero/reversed | Soft delete may be allowed only when child impact is cancelled, reversed, rolled back, zero-effective, and no downstream dependency exists. | Line cannot be deleted because child impact is not fully reversed or zero-impact. |
| BR-200 | Do not close parent on unsaved child creation | Opening or preparing a child document must not close the parent document. Purchase Order/Receipt closure or progress update must happen only after the child document is saved and reaches the configured completion/final impact stage. | N/A |
| BR-201 | Close parent only after completed child impact | Parent document must be closed only when the child document is completed/finalized and the parent completion condition is met, such as all quantities consumed, all lines closed, or no pending quantity remains. | Parent document cannot be closed because child impact is not completed. |
| BR-202 | Reopen parent after safe child reversal or zero-impact closure | If a child document is cancelled, reversed, or closed with zero effective impact, the parent may be reopened or recalculated only when safe, configured, and no downstream dependency blocks reopening. | Parent document cannot be reopened because child impact is not safely reversible. |
| BR-203 | Recalculate parent status after child closure/reversal | When child impact is cleared or reversed, the system must recalculate parent pending quantities and status based on the latest valid child impact. Parent status must not be manually forced. | Parent status could not be recalculated after child impact change. |
| BR-204 | Audit parent close/reopen from child impact | System must audit child document number, child status, old parent status, new parent status, quantity impact, reopen/close reason, user/system actor, timestamp, and rule ID. | N/A |

### 10.1.1 Parts-specific approved policy and guarded rules

| Rule | Topic | Parts-specific requirement |
| --- | --- | --- |
| BR-205 | Exactly one accepted-stock owner | Published Parts standard: Receipt-first; Inspection-first only as a separately published route. Never double-post the same stock event. |
| BR-206 | Nonaccepted custody | Hold, Rework, Rejected and Pending Decision quantities belong to Inspection/custody, not accepted Received Qty. |
| BR-207 | Multi-PO branch segregation | Same Supplier for all selected POs; same branch by default; cross-branch only with explicitly published exception and access. |
| BR-208 | Supplier-claimed quantity reference | Receipt Supplier Invoice Quantity is an optional source reference, not stock, PO-progress, payables or invoicing quantity. |
| BR-209 | Receipt document cancellation actor | Only Procurement Manager is a cancellation persona candidate; separate action grant, organization/branch and status guards required. |
| BR-210 | Document cancellation reason | Nonempty Cancellation Reason is mandatory for every authorized document cancellation. |
| BR-211 | Independent mode controls | Direct, PO-based, multiple PO and manual-line-with-PO creation are separately published. Unsupported dependent setting combinations cannot be active. |
| BR-212 | Overreceipt activation gate | Block PO-origin accepted quantity above current effective pending in core; a separate published exception requires verified tolerance, approval and stock custody. |
| BR-213 | No runtime grant by FPD | No default attachment, export, output, cancellation or API privilege; individually scoped positive authorization is required. |
| BR-214 | No unverified posting/reversal | When authoritative stock-owner, idempotency, source reversal or downstream entitlement contract is missing, block the affected transaction; do not infer a formula. |

### 10.2 Genuine product variations

| Variation | Business condition | Permitted difference | Safety / dependency |
| --- | --- | --- | --- |
| VAR-01 | Direct Receipt enabled | Supplier and eligible manual Product/UOM lines entered without PO | Never update PO/PR quantities |
| VAR-02 | PO-based Receipt enabled | Eligible PO-derived lines; may include multi-PO if separately enabled | Source Supplier locked; source lineage immutable |
| VAR-03 | Manual lines in PO-based Receipt enabled | Direct-origin lines can coexist with PO-derived | At least one eligible PO-derived line remains; manual no PO impact |
| VAR-04 | Serialized / batch-managed Parts | Capture required tracking identities under actual Product policy | Nonserialized Parts must not be forced to provide serial; no VIN |
| VAR-05 | Inspection-first route separately published | Inspection owns same accepted-stock event instead of Receipt | Single event ownership; custody and idempotency contract mandatory |
| VAR-06 | Cross-branch sourcing separately published | Allow eligible same-Supplier POs across branches only with approved grants | Default remains same-branch |
| VAR-07 | Overreceipt exception published | Tolerance/excess handling may differ from core | Exception contract and excess custody must be approved; no default |

### 10.3 Configuration points

| Config | Setting | Allowed scope | Publication / safe behavior |
| --- | --- | --- | --- |
| CFG-01 | Enable Direct Receipt | Enabled / Disabled | No mode auto-enabled |
| CFG-02 | Enable PO-based Receipt | Enabled / Disabled | Multiple-PO and manual-with-PO require this |
| CFG-03 | Enable multiple PO selection | Enabled / Disabled | Same Supplier; same branch default |
| CFG-04 | Allow manual lines in PO-based Receipt | Enabled / Disabled | At least one PO-derived line must remain |
| CFG-05 | Cross-branch source exception | Disabled by default / explicitly published | Separate branch scope and approvals |
| CFG-06 | Inventory posting owner | Receipt-first standard / separately approved Inspection-first | One event key and one owner; no double posting |
| CFG-07 | Tracking and location policy | Per Product/Inventory/UOM/warehouse settings | No invented serial, batch, precision, bucket default |
| CFG-08 | Overreceipt exception | Blocked by default / published controlled extension | Tolerance and excess identity not supplied here |
| CFG-09 | Finalize / Inspection status impact | Applicable only where defined and published | Never infer status transition from form opening |
| CFG-10 | Cancellation/permissions | Positive grants, lifecycle, organization, branch and field checks | Manager-only cancellation candidate |
| CFG-11 | Output/attachment/export | Separately published and permissioned | No default grants |
| CFG-12 | Supplier reference/duplicate policy | Reference format, pairing and duplicate check if enabled | No payable or invoice posting |
| CFG-13 | Notifications | No outbound core notification activation | Separate owner-approved event/recipient/channel/message contract required for future use |

## 11. Validations, Warnings and Calculations

### 11.1 Validations and user-facing responses

| Validation | Condition | Required failure response |
| --- | --- | --- |
| VAL-01 | Published route and Create permission | Reject unavailable or unauthorized mode; do not create backend record. |
| VAL-02 | Source Supplier and selected PO set | All selected POs same Supplier; branch-compatible; eligible and authorized; source version current. |
| VAL-03 | PO-derived lines | Source PO and line must be receivable; product/UOM/source identity read-only; effective pending >0. |
| VAL-04 | Received Qty | Positive accepted eligible quantity; within latest PO effective pending for core; not zero-accepted. |
| VAL-05 | Physical nonacceptance | Hold/rejected/rework/pending Decision not copied into accepted Qty or posted stock. |
| VAL-06 | Damage Qty | Nonnegative reference within accepted Received Qty and, if captured, not above Receipt Supplier Invoice Quantity; Damage Reason required if positive. Physically nonaccepted goods remain outside Receipt. |
| VAL-07 | Shortage/Excess Qty | No separate PO, stock, claim, settlement or finance impact; excess cannot bypass core limit. |
| VAL-08 | Date and supplier reference | Receipt Date valid; Supplier Invoice Number/Date pairing and conditional duplicate format where enabled. |
| VAL-09 | Product/UOM and tracking | Valid precision, active mapping, identity if serialized/batch-managed, authorized location. |
| VAL-10 | Manual/sourced mix | Manual lines allowed only with published setting; PO-based Receipt retains one PO-derived line. |
| VAL-11 | Posting owner/idempotency | One event owner and reliable uniqueness; block if posting route, state or bucket cannot be proven. |
| VAL-12 | Cancellation | Procurement Manager with explicit Cancel grant; nonempty reason; no unsafe stock/PO/invoice/return dependency. |
| VAL-13 | Stale version and concurrency | Block if source pending, downstream child, configuration/stock owner or document version changed. |
| VAL-14 | API parity and audit | UI/API/import obey same source, quantity, grants, idempotency and rollback. |
| VAL-15 | Attachment/output | Block ungranted attachment, print/export or field exposure; read-only audit access independent. |

### 11.2 Calculations

| Calculation | Business value | Definition / basis | Used in | Restrictions / notes | Activation condition |
| --- | --- | --- | --- | --- | --- |
| CAL-01 | Line Received Qty | User-entered accepted quantity on each active Purchase Receipt line. | Line item grid, Total Received Qty, Purchase Order receipt progress update, stock/inventory reference, Purchase Invoice readiness, Purchase Return Requisition readiness, Purchase Return readiness, reporting. | Received Qty must be greater than zero. For Purchase Order-derived lines, it must not exceed latest source Purchase Order Pending Receipt Qty in core. | Preserve source guards; owning-event validation applies |
| CAL-02 | Source Purchase Order Already Received Qty | Total quantity already received earlier against the same source Purchase Order line through saved Purchase Receipts. | Source line review, pending receipt validation, edit restriction, reporting. | Read-only source reference. Must be rechecked before Save. | Verification required before event posting |
| CAL-03 | Source Purchase Order Pending Receipt Qty | Source Purchase Order Ordered Qty − Purchase Order Already Received Qty − closed/blocked receipt quantity where applicable. | Source Purchase Order line selection, Received Qty validation, final source revalidation, Purchase Order receipt progress update. | Must be greater than zero for PO-derived line selection. Must be revalidated immediately before Purchase Receipt Save. | Verification required before event posting |
| CAL-04 | Received Qty Limit for PO-derived Line | Received Qty ≤ latest source Purchase Order Pending Receipt Qty. | Add/Edit Save validation. | Core Purchase Receipt does not allow over-receipt. Excess Qty must not be used to bypass this rule. | Verification required before event posting |
| CAL-05 | Purchase Order Received Qty Update | Existing Purchase Order Received Qty + saved Purchase Receipt Received Qty for each PO-derived line. | Source Purchase Order receipt progress, Purchase Order pending receipt recalculation, audit. | Only Purchase Order-derived lines update Purchase Order quantities. Direct/manual lines do not update Purchase Order. | Verification required before event posting |
| CAL-06 | Purchase Order Pending Receipt Qty Update | Purchase Order Ordered Qty − updated Purchase Order Received Qty − closed/blocked receipt quantity where applicable. | Purchase Order receipt eligibility, Purchase Order receipt progress/status refresh, downstream reporting. | Must never be negative. Update happens only after successful committed Purchase Receipt Save. | Verification required before event posting |
| CAL-07 | Received Qty Reduction Release | Previous saved Received Qty − revised Received Qty, only where edit is allowed. | Edit Save, Purchase Order pending receipt recalculation, audit. | Released quantity returns to source Purchase Order Pending Receipt Qty only if source reversal is safe. | Verification required before event posting |
| CAL-08 | Purchase Receipt Cancellation Reversal Qty | Cancelled PO-derived line Received Qty. | Cancellation, source Purchase Order quantity reversal, receipt progress refresh, audit. | Cancellation must reverse/recalculate Purchase Order Received Qty and Pending Receipt Qty only when cancellation is safe. | Verification required before event posting |
| CAL-09 | Line Damage Qty | User-entered damage reference quantity where Damage Qty is enabled. | Line item grid, Total Damage Qty, damage visibility, audit. | Damage Qty must be zero or positive and must not exceed Received Qty. It does not separately update Purchase Order quantity. | Preserve source guards; owning-event validation applies |
| CAL-10 | Damage Qty Limit | Damage Qty ≤ Received Qty. | Add/Edit Save validation. | If Damage Qty > 0, Damage Reason is mandatory. Damaged item attachment is mandatory only where configured. | Preserve source guards; owning-event validation applies |
| CAL-11 | Line Shortage Qty | Existing source expression: Pending Receipt Qty selected/expected for this receipt − accepted Received Qty. **Held pending authoritative definition of the expected quantity for the actual supplier delivery**; the full unreceived PO balance cannot automatically be treated as short-delivered goods. | Line item grid, Total Shortage Qty, reporting, audit. | Do not compute or display a definitive shortage until the owning delivery/Inspection basis, UOM, quantities and event identity are confirmed. Reference only: no PO, stock, claim, settlement or accounting effect. | Verification required before event posting |
| CAL-12 | Line Excess Qty | Visibility/validation field only where enabled. | Line item grid, Total Excess Qty visibility, validation, audit. | In core PO-derived receipt, Received Qty must not exceed source Pending Receipt Qty. Excess Qty does not allow over-receipt and does not create claim, settlement, approval, or exception workflow. | Verification required before event posting |
| CAL-13 | Total Received Qty | Sum of Received Qty across active, non-deleted lines. | Header summary, index, output, stock/inventory reference, downstream invoice/return readiness, reporting. | Includes PO-derived and direct/manual lines. Only PO-derived portion updates Purchase Order. | Preserve source guards; owning-event validation applies |
| CAL-14 | Total PO-derived Received Qty | Sum of Received Qty for active Purchase Order-derived lines. | Purchase Order update, receipt progress, source traceability, reporting. | Used to update source Purchase Order receipt progress after successful Save. | Preserve source guards; owning-event validation applies |
| CAL-15 | Total Direct / Manual Received Qty | Sum of Received Qty for active direct/manual lines. | Header summary, reporting, stock/inventory reference where applicable. | Does not update Purchase Order quantities. | Preserve source guards; owning-event validation applies |
| CAL-16 | Total Damage Qty | Sum of Damage Qty across active, non-deleted lines where Damage Qty is enabled. | Header summary, index, output, reporting. | Damage Qty remains separate from Received Qty and source Purchase Order update logic. | Preserve source guards; owning-event validation applies |
| CAL-17 | Total Shortage Qty | Sum of system-derived Shortage Qty across active PO-derived lines where enabled. | Header summary, index, output, reporting. | Visibility/control only. It must not create claim or settlement workflow in core. | Verification required before event posting |
| CAL-18 | Total Excess Qty | Sum of Excess Qty visibility values where enabled. | Header summary, index, output, reporting. | Visibility/validation only. It must not enable over-receipt in core. | Verification required before event posting |
| CAL-19 | Total Line Count | Count of active, non-deleted receipt lines. | Header summary, index, validation, reporting. | Deleted/soft-deleted lines are excluded from active count. | Preserve source guards; owning-event validation applies |
| CAL-20 | Active Line Totals | Include only active, non-deleted lines. | Total Received Qty, Total Damage Qty, Total Shortage Qty, Total Excess Qty, Total Line Count. | Soft-deleted lines remain available in audit/history where configured but are excluded from active totals. | Preserve source guards; owning-event validation applies |
| CAL-21 | Receiving Location Default | Line Receiving Location defaults from header Receiving Location where line-level location is enabled. | Add/Edit line entry, stock/inventory reference readiness. | Location must be active and authorized. Receiving Location is mandatory in core Purchase Receipt. | Preserve source guards; owning-event validation applies |
| CAL-22 | Batch / Serial Requirement | Product setup / inventory setup determines whether batch or serial reference is required. | Line validation, stock/inventory reference. | Detailed inventory logic remains outside core Purchase Receipt. | Preserve source guards; owning-event validation applies |
| CAL-23 | Commercial Reference Values | Source Purchase Order commercial values carried into Purchase Receipt where configured. | Visibility, output, downstream matching. | Read-only in core Purchase Receipt. Purchase Receipt does not calculate payable, payment, settlement, tax posting, or accounting entry. | Verification required before event posting |
| CAL-24 | Tax Reference Values | Source Purchase Order tax reference values carried into Purchase Receipt where configured. | Visibility, output, downstream matching. | Read-only in core Purchase Receipt. Tax reference does not create tax posting in core. | Verification required before event posting |
| CAL-25 | Commercial / Tax Reference Preservation | Stored transaction values captured on saved Purchase Receipt/source snapshot. | Output, audit, downstream matching. | Saved output must use stored transaction values, not live master/source values that changed later. | Verification required before event posting |
| CAL-26 | Stock / Inventory Reference Quantity | Accepted Received Qty from saved active lines, with Product, UOM, Branch, Supplier, and Receiving Location. | Stock/inventory touchpoint where configured. | If stock/inventory update is part of the same Save transaction and fails, Purchase Receipt Save must rollback. | Verification required before event posting |
| CAL-27 | Purchase Invoice Readiness Quantity | Eligible saved Received Qty not already consumed by Purchase Invoice, subject to downstream invoice rules. | Purchase Invoice source selection, invoice matching, reporting. | Purchase Invoice owns invoice validation, matching, payable readiness, and finance processing. | Verification required before event posting |
| CAL-28 | Purchase Return Requisition Returnable Qty | Source expression: Actual Received Qty − Already Requested Qty − Already Returned Qty. Effective executable quantity requires the *shared* authoritative reservation-and-return event ledger to avoid subtracting the same units twice. | Purchase Return Requisition source eligibility and quantity validation. | Not a live calculation until the cross-document entitlement, cancellation and reservation release contract is verified. Return Requisition does not perform stock-out. | Verification required before event posting |
| CAL-29 | Purchase Return Returnable Qty | Source expression: Actual Received Qty − Already Returned Qty. Actual return eligibility must also account for *effective unfulfilled return requisition reservations* under the single shared entitlement ledger; no additional formula is presumed. | Purchase Return source eligibility and quantity validation. | Do not expose a calculated eligible balance before the owning Return contract resolves reservation consumption/release and prior returns. | Verification required before event posting |
| CAL-30 | Purchase Order Receipt Progress Status Refresh | Based on updated Purchase Order Received Qty and Pending Receipt Qty after saved Purchase Receipt impact. | Source Purchase Order lifecycle/progress update. | Purchase Receipt updates only Purchase Order receipt progress. It must not update Purchase Order invoice progress. | Verification required before event posting |
| CAL-31 | Cancelled Receipt Quantity Impact | Cancelled eligible Received Qty is reversed from source Purchase Order received quantity where safe. | Cancellation, source Purchase Order progress refresh, audit. | Cancellation is blocked if Purchase Invoice, Purchase Return Requisition, Purchase Return, stock/inventory, or source reversal dependency makes reversal unsafe. | Verification required before event posting |
| CAL-32 | No Payable / Payment Calculation | N/A. | N/A. | Purchase Receipt does not calculate payable, payment, settlement, or accounting posting in core. | Preserve source guards; owning-event validation applies |
| CAL-33 | No Claim / Settlement Calculation | N/A. | N/A. | Damage, Shortage, and Excess fields do not create claim, settlement, approval, or exception workflow in core. | Preserve source guards; owning-event validation applies |
| CAL-34 | No PO Invoice Progress Calculation | N/A. | N/A. | Purchase Receipt must not update Purchase Order invoice progress. Invoice progress is updated by Purchase Invoice only. | Preserve source guards; owning-event validation applies |
| CAL-35 | Excess Quantity for allowed over-receipt | Excess Quantity = Received Quantity - PO Pending Receipt Quantity when Allow Receipt Exceeding PO Quantity is enabled. | Line item grid, source validation, inventory/posting handoff, downstream reporting. | If over-receipt is disabled, Save is blocked instead of calculating Excess Quantity. Exception disabled until specific tolerance and approval contract is published. | Preserve source guards; owning-event validation applies |
| CAL-36 | Receipt-eligible quantity from Inspection | Accepted quantity confirmed by the authoritative Inspection product status, availability, next-transaction eligibility and published receipt-eligible event balance; physical inspected total by itself is insufficient. | Inspection-source line loading and Save validation. | Block pending, held, rejected and rework goods; configuration and event-balance formula are required before source integration is enabled. | Verification required before event posting |
| CAL-37 | Common stock bucket posting quantity | Default inventory posting quantity equals the received/accepted receipt quantity posted into one common stock bucket unless bucket-wise posting is enabled. | Inventory posting / stock reference. | Prevents duplicate common-bucket and bucket-wise posting. Accepted quantity only; do not mix held/rejected physical quantity into available stock. | Verification required before event posting |
| CAL-38 | Parent status recalculation after child reversal | Parent pending quantities and status are recalculated from latest valid child impact after safe cancellation/reversal/zero-impact closure. | Lifecycle, source progress, downstream impact. | Applies only where safe reopen/recalculation is configured and dependency checks pass. | Verification required before event posting |

**Calculation safety:** Formula expressions involving effective PO pending, reversals, canceled/reissued receipts, invoiceable/returnable quantities and stock bucket transitions require verified committed-event definitions from the owning modules. The displayed conditional calculation descriptions are not proof that the event-ledger contracts have been implemented. Never double-subtract a reservation or release the same PR/PO obligation twice.

## 12. Transaction Lifecycle, Corrections and Outputs

### 12.1 Transaction state model

| Status / state | Meaning | Entry condition | Restriction |
| --- | --- | --- | --- |
| New / Unsaved | No backend Receipt; not official | Open Add form | Discard only with user confirmation |
| Saved | Committed Receipt, normal starting state | Successful atomic Save and number generation | Edit only if permissions and dependency locks allow |
| Finalized | Optional separately published controlled status | Configured deterministic successful finalize/post action | No general edit/cancel except approved reversal |
| Cancelled | Governed cancellation with safe reversal | Authorized Manager action, mandatory reason, no child/stock/source blockers | Read-only, no new invoice/return source use |
| Controlled / Restricted | Business lock condition, not necessarily separate status | Stock, PO, Invoice, Return or policy dependencies | Only explicitly permitted actions |
| Line Active / PO-derived Active / Manual Active | Committed, origin-specific source effect | Successful save and eligible active source or manual line | Manual lines never change source PO progress |
| Line Cancelled / Soft-deleted / Locked | Controlled line exception states | Governed line reversal, removal, or effective child lock | No unsafe deletion/source reassignment |

### 12.1.1 Transition matrix

| From | Trigger / guard | To | Commit / failure treatment |
| --- | --- | --- | --- |
| Unsaved | Validation/Save failed | Unsaved | Show failures; no receipt/PO/stock/audit commit |
| Unsaved | Save and mandatory side effects committed | Saved | Number, lines, source progress, authorized stock, audit committed once |
| Saved | Configured Finalize action succeeds | Finalized | Only if published trigger and posting contract verified |
| Saved | Authorized eligible field edit | Saved | Versioned atomic update; child/source stock effects consistent |
| Saved | Procurement Manager cancels; safety verified | Cancelled | Reason mandatory; source and stock reversal atomic |
| Saved | Invoice/Return/stock dependency appears | Saved / Restricted | Read-only locked fields; cancellation may be blocked |
| Saved | Unsafe reversal, stale source, version or inventory owner | Saved unchanged | Reject and reload, no side effects |
| Cancelled / Finalized | Normal user edit or source relink | Unchanged | Reject unless separately approved reversal/correction route |
| PO source | Receipt committed / reversed | PO receipt progress recalculated | No PO invoice progress or PR direct update |

### 12.2 Generated documents, printing and sharing

Official output uses only a saved committed receipt with status, Supplier, source PO/line references, accepted Qty, location, damage/shortage/excess annotations and permitted downstream reference fields. Printing and exporting are independently gated; no default grant or unapproved sharing channel. Output is not a Purchase Invoice, financial voucher, stock-correction tool or customer-facing automatic notification.

### 12.3 Attachments and supporting evidence

General supporting attachments and damaged-item evidence are eligible only under published document/field and authorization contracts. Damaged-item attachments may be conditionally required when configured; missing required evidence blocks the relevant action. Attachments are subject to lifecycle locks, audit, validation and access masking. Attachment view/download rights are separate from Receipt View; no privilege is inherited automatically.

## 13. Business Effects, Downstream Handoffs and Integrations

### 13.1 Business effects

| Owning process / module | Committed effect | Prohibited / conditional effect |
| --- | --- | --- |
| Parts Receipt | Saved accepted evidence, source lineage, immutable audit | No unsaved/partial official record |
| Parts Purchase Order | Commit accepted PO-derived receipt progress once; reverse only on safe governed cancellation | Manual lines and failed Save never affect PO |
| Parts Purchase Requisition | Traceability only via PO | No direct PR quantity update |
| Inventory / stock | Exactly one accepted-stock inward posting when Receipt is approved event owner | No duplicate Inspection/Invoice stock event; no unverified bucket mapping |
| Inspection / custody | Read-only acceptance/custody reference when applicable | Held/rejected/rework/pending not accepted |
| Purchase Invoice | Receipt available as source only when eligible and committed | No automatic invoice, payable, payment, tax or ledger |
| Return Requisition / Return | Eligible source and effective references to downstream process | No direct return execution or duplicate stock movement |
| Finance / Fiscal | Respect applicable published date/period controls | No Receipt GL/charge/payable posting contract inferred |

### 13.2 Business event register

| Event | Business trigger | Source and committed payload | Consumer / permitted side effect | Required gate |
| --- | --- | --- | --- | --- |
| EVT-01 | Receipt committed | Document, lines, origin, accepted Qty, Supplier, location, version | PO receipt progress for sourced lines; stock where Receipt owner | Atomic commit and exactly-once effective impact |
| EVT-02 | Receipt amended | Approved change delta and prior version | Recompute effective source and stock only where safe | No child lock or stale version |
| EVT-03 | Receipt cancelled | Reason, actor, linked source/stock effective reversals | Reverse PO/stock and restrict further use | Manager permission; safe dependency ledger |
| EVT-04 | Inspection acceptance/custody evidence | Published inspected outcome and availability | Accept only eligible quantity; route posting owner | Single ownership, verified inspection contract |
| EVT-05 | Invoice/Return linked | Authoritative child reference and effective quantity | Lock relevant Receipt maintenance | Owning module must confirm committed child |

### 13.3 External / inter-module integrations

| Integration | Owner / dependency | Information and expected behavior | Missing activation contract |
| --- | --- | --- | --- |
| INT-01 | Parts Purchase Order v1.0 | Effective source eligible/pending, committed PO Receipt progress and rollback | Source ledger, cancellation/reversal and lifecycle precedence must be proved before integration |
| INT-02 | Product/UOM and warehouse/location | Tracking policy, UOM precision, active location, eligible batch/serial | Published master controls, identity validation and stock buckets |
| INT-03 | Inspection / custody | Approved accepted amount, hold/reject/rework/pending custody and parent/child status mapping | Inspection event and route publication, status ownership, physical identity |
| INT-04 | Inventory / stock | Exactly one stock event posting owner, event key, bucket and transactional rollback | Idempotent event ledger, atomicity or compensating protocol, retry behavior |
| INT-05 | Purchase Invoice / Return Requisition / Return | Downstream effective consumption, locks, invoiceable/returnable entitlement | Precedence, cancellation and reversal reconciliation by owning process |
| INT-06 | Fiscal/date policy | Authorized receipt business date and inherited PO period control | Fiscal provider availability and failure responses |
| INT-07 | Access / audit / API | Named persona grant, scoped view/edit/cancel and immutable audit | Service identity parity, masking, event security |

## 14. Notifications and Communications

**No outbound Purchase Receipt notification is authorized in the core Parts Receipt functional baseline.** This FPD does not create any email, SMS, WhatsApp, app alert, recipient list, message template, trigger delivery or retry rule. Any future communication capability requires independent recipient, event, channel, content, permission, audit and failure-contract approvals. Audit/event recording under Section 13 is not outbound notification delivery.

### 14.1 Notification matrix

| Event | Recipient | Channel | Core action |
| --- | --- | --- | --- |
| Receipt creation, amendment, cancellation or stock/Inspection update | Not specified | None authorized | No outbound send |

### 14.2 Delivery and content details

Not applicable to the current core transaction. No message templates or delivery retries are active.

## 15. Exceptions, Recovery, Concurrency and Audit

| Exception / recovery | Detection / user response | Required retained outcome | Control / audit |
| --- | --- | --- | --- |
| Unsaved form exit | Confirm discard if edited | No official Receipt or PO/stock impact | Track only applicable UI/system diagnostic |
| Source PO pending/version changed | Reject Save; reload source | No stale PO consumption | Audit denied stale action as configured |
| Mixed supplier / branch / disabled mode | Reject source selection or Save | No receipt / source impact | Preserve security scope |
| Duplicate Save / API retry | Deduplicate request using effective event identity | One Receipt and one stock/PO impact | Immutable event/audit key |
| Stock posting fails | Rollback mandatory Save | No partially posted Receipt, PO or stock | Audit failure and retry under verified idempotency |
| Inventory owner changes mid-edit | Reject and reload | No posting under wrong owner | Log version/route mismatch |
| Inspection acceptance stale | Reject; return to authoritative Inspection/custody | No acceptance of held goods | Reference inspection event/version |
| Tracked identity incomplete | Block accepted-stock commit | No noncompliant serial/batch stock | Field-level validation record |
| Cancelled Receipt with Invoice/Return child | Block cancellation | Document, source, stock unchanged | Linked child reason and actor |
| Unsafe reversal / PO reconciliation | Block or rollback correction | Existing committed state remains | Do not infer pending formula |
| Unpublished overreceipt exception | Reject quantity above core pending | No excess accepted/stock posted | No invented tolerance |
| Unauthorized attachment/export/cancel | Deny action | No data leakage or mutation | Security/audit log as policy allows |

## 16. Functional Requirements and Acceptance Criteria

### 16.1 Functional requirements

| Requirement | Verifiable behavior | Primary reference |
| --- | --- | --- |
| FR-01 | Provide configurable Direct and PO-sourced Parts Receipt routes without implicit enablement. | CFG-01–CFG-04 |
| FR-02 | Allow multiple compatible same-Supplier POs when enabled, same branch by default. | BR-207 |
| FR-03 | Keep PO-derived and manual lines traceably distinct and apply PO impact only to sourced lines. | ST-02, ST-06 |
| FR-04 | Capture positive accepted Received Qty separately from damage, shortage and Inspection custody quantities. | BR-206, VAL-04–VAL-07 |
| FR-05 | Validate Product/UOM, tracking type, receiving location and latest source eligibility at commit. | VAL-03, VAL-09 |
| FR-06 | Persist Receipt and all mandatory source/stock effects atomically or rollback. | ST-06, INT-04 |
| FR-07 | Guarantee a single effective stock-event owner across Receipt, Inspection and Invoice. | BR-205, INT-04 |
| FR-08 | Restrict actions by named persona, org/branch/status/field and separate positive grants. | Section 3 |
| FR-09 | Allow cancellation only to explicitly authorized Procurement Manager with mandatory reason and safe reversals. | BR-209–BR-210 |
| FR-10 | Preserve immutable audit, status, source link and downstream child reference for committed records. | Section 12–15 |
| FR-11 | Prevent Receipt from creating automatic Invoice, payables, claims, settlement, GL/tax postings or outbound alerts. | BR-126, Section 14 |
| FR-12 | Require independent contract publication for overreceipt, Inspection-first stock route, complex reversals and supplemental fields. | CFG-06–CFG-09 |
| FR-13 | Offer stable, authorized catalogues, filters, row actions and conditional output/attachments. | Section 9 |
| FR-14 | Apply identical quantity, permission, source and idempotency checks to UI and APIs. | VAL-14 |

### 16.2 Acceptance criteria

| Case | Given / precondition | When / action | Then / expected result | Negative / validation response | Execution status |
| --- | --- | --- | --- | --- | --- |
| AC-001 | User has create access. Purchase Receipt document type is published. Direct receipt is enabled. | User creates a direct Purchase Receipt with valid Supplier, Product, UOM, Received Qty, Receiving Location, and saves. | Purchase Receipt is saved successfully. Receipt Number is generated. Status becomes Saved / configured initial status. Audit is created. | If mandatory data is missing: “Supplier is required.” / “Product is required.” / “Received Qty is required.” / “Receiving Location is required.” | Not executed |
| AC-002 | User opens Add Purchase Receipt and enters data. | User closes or navigates away before Save. | System shows unsaved changes confirmation. Data is discarded only after user confirms. | “You have unsaved changes. Do you want to discard them?” | Not executed |
| AC-003 | Direct receipt is disabled. | User attempts to create Purchase Receipt without Purchase Order source. | Direct receipt creation is blocked. | “Direct Purchase Receipt creation is not allowed.” | Not executed |
| AC-004 | Purchase Order-based receipt is enabled. Eligible Purchase Order exists with Pending Receipt Qty > 0. | User creates Purchase Receipt from the Purchase Order and saves. | Receipt is saved with source Purchase Order references. PO Received Qty, Pending Receipt Qty, and receipt progress are updated after successful Save. | If source is not eligible: “Selected Purchase Order is not eligible for Purchase Receipt creation.” | Not executed |
| AC-005 | Purchase Order-based receipt is disabled. | User attempts to create receipt from Purchase Order. | Purchase Order-based receipt creation is blocked. | “Purchase Order-based Purchase Receipt creation is not allowed.” | Not executed |
| AC-006 | Purchase Order source is selected. | System loads source lines. | Only eligible Purchase Order lines with Pending Receipt Qty > 0 are selectable. | “Selected Purchase Order line is not eligible for receipt.” | Not executed |
| AC-007 | Purchase Order has ineligible lines. | User opens source line review. | Ineligible lines may be shown read-only with reason where configured. | “This Purchase Order line is not eligible for receipt.” | Not executed |
| AC-008 | Source Purchase Order is Cancelled, Closed, Expired, Fully Received, or blocked. | User attempts source selection or Save. | Source selection / Save is blocked. | “Selected Purchase Order status is not allowed for Purchase Receipt.” | Not executed |
| AC-009 | Multiple eligible Purchase Orders belong to same Supplier. Multi-PO receipt is enabled. | User selects multiple Purchase Orders and saves receipt. | Receipt is saved. All selected PO lines retain source traceability and update their respective PO receipt progress. | N/A | Not executed |
| AC-010 | Multiple Purchase Orders belong to different Suppliers. | User attempts to select/save them in one Purchase Receipt. | Save / selection is blocked. | “All selected Purchase Orders must belong to the same supplier.” | Not executed |
| AC-011 | Multi-PO receipt is disabled. | User attempts to select multiple Purchase Orders. | Multi-PO selection is blocked. | “Multiple Purchase Order selection is not allowed for this Purchase Receipt.” | Not executed |
| AC-012 | Purchase Order-based receipt is being created. | User tries to change Supplier after PO lines are loaded. | Supplier change is blocked. | “Supplier cannot be changed for Purchase Order-based receipt.” | Not executed |
| AC-013 | Direct receipt is being created. Supplier is inactive or unauthorized. | User selects Supplier and saves. | Save is blocked. | “Selected supplier is inactive or not allowed.” | Not executed |
| AC-014 | PO-derived line is loaded. | User views Product, UOM, source PO number, source PO line reference, source ordered qty, already received qty, and pending receipt qty. | Source-derived fields are read-only. | “Source-derived field cannot be edited.” | Not executed |
| AC-015 | Direct/manual line is added. | User selects active Product and valid UOM. | Line entry is allowed. | If invalid: “Selected product is inactive or not allowed.” / “Selected UOM is not valid for this product.” | Not executed |
| AC-016 | Mixed-origin receipt is disabled. | User tries to add manual line into PO-based receipt. | Manual line addition is blocked. | “Manual line addition is not allowed for this Purchase Receipt.” | Not executed |
| AC-017 | Mixed-origin receipt is enabled. | User adds manual line into PO-based receipt. | Manual line is saved with Line Origin = Direct/Manual and does not update PO quantities. | N/A | Not executed |
| AC-018 | PO-based receipt has source-derived lines. | User removes all PO-derived lines and tries to save as PO-based receipt. | Save is blocked. | “At least one Purchase Order-derived line is required for PO-based Purchase Receipt.” | Not executed |
| AC-019 | User adds a line without Product. | User saves. | Save is blocked. | “Product is required.” | Not executed |
| AC-020 | User adds a line without UOM. | User saves. | Save is blocked. | “UOM is required.” | Not executed |
| AC-021 | User enters Received Qty = 0 or negative. | User saves. | Save is blocked. | “Received Qty must be greater than zero.” | Not executed |
| AC-022 | PO-derived source Pending Receipt Qty is 10. | User enters Received Qty = 8 and saves. | Receipt saves successfully. PO Received Qty increases by 8. PO Pending Receipt Qty reduces by 8. | N/A | Not executed |
| AC-023 | PO-derived source Pending Receipt Qty is 10; no separately published over-receipt exception applies. | User enters Received Qty = 11. | Save is blocked. Core does not allow over-receipt without an authorized, published exception. | “Received Qty cannot exceed pending receivable quantity of the source PO line.” | Not executed |
| AC-024 | Source Purchase Order is changed by another user after selection. | User saves Purchase Receipt. | Save is blocked by source revalidation. | “Source Purchase Order data changed. Please refresh and try again.” | Not executed |
| AC-025 | Source pending qty becomes lower before Save. | User saves with old Received Qty. | Save is blocked. | “One or more Purchase Order lines no longer have sufficient pending receivable quantity. Please refresh and review the line quantities.” | Not executed |
| AC-026 | Direct/manual line exists. | User saves receipt. | Direct/manual line is included in Total Received Qty but does not update Purchase Order. | If system attempts PO update without source reference: “Source update is not allowed because valid PO traceability is missing.” | Not executed |
| AC-027 | PO-derived line is saved. | System completes Save. | Source PO Received Qty, Pending Receipt Qty, and receipt progress are updated only after successful committed Save. | If Save fails: “Purchase Receipt was not saved. Source Purchase Order quantities were not updated.” | Not executed |
| AC-028 | Purchase Receipt Save fails after source update starts. | System detects failure. | Full transaction rolls back. No partial receipt or PO quantity update remains. | “Purchase Receipt could not be created completely. No partial record was saved.” | Not executed |
| AC-029 | Stock/inventory update is configured as part of Save. | Stock update succeeds. | Receipt saves and stock reference status updates as configured. | N/A | Not executed |
| AC-030 | Stock/inventory update is configured as part of Save. | Stock update fails. | Purchase Receipt Save rolls back. | “Purchase Receipt could not be saved because stock update failed.” | Not executed |
| AC-031 | Receiving Location is missing. | User saves. | Save is blocked. | “Receiving Location is required.” | Not executed |
| AC-032 | Receiving Location is inactive or unauthorized. | User saves. | Save is blocked. | “Selected receiving location is inactive or not allowed.” | Not executed |
| AC-033 | Storage Location is mandatory by setup. | User saves without Storage Location. | Save is blocked. | “Storage Location is required.” | Not executed |
| AC-034 | Product requires batch/serial reference. | User saves without batch/serial details. | Save is blocked. | “Batch / Serial details are required for this product.” | Not executed |
| AC-035 | Damage Qty field is enabled. | User enters Damage Qty less than or equal to Received Qty and saves. | Save is allowed if all other validations pass. Damage Qty is stored as reference/control quantity. | N/A | Not executed |
| AC-036 | Received Qty = 5. | User enters Damage Qty = 6. | Save is blocked. | “Damage Qty cannot exceed Received Qty.” | Not executed |
| AC-037 | Damage Qty > 0. | User saves without Damage Reason. | Save is blocked. | “Damage Reason is mandatory when Damage Qty is greater than zero.” | Not executed |
| AC-038 | Damage Qty > 0 and damaged item attachment is mandatory by configuration. | User saves without attachment. | Save is blocked. | “Attachment is mandatory for damaged items.” | Not executed |
| AC-039 | Damage Qty is entered. | Receipt is saved. | Damage Qty does not separately update PO Received Qty, PO Pending Receipt Qty, stock qty, commercial values, claim, settlement, or accounting. | N/A | Not executed |
| AC-040 | Shortage Qty is enabled for PO-derived line, and a verified *expected consignment* quantity is separately provided by the owning source contract. | User saves an accepted quantity below the expected consignment amount. | Show the validated shortage as read-only visibility only. Without a verified consignment quantity contract, do not infer shortage from total PO pending demand. | Shortage Qty cannot be edited manually. | Not executed |
| AC-041 | User attempts to manually edit Shortage Qty. | User saves. | Save is blocked. | “Shortage Qty cannot be edited manually.” | Not executed |
| AC-042 | Excess Qty is visible. | User tries to use Excess Qty to save over-receipt. | Save is blocked in core. | “Excess receipt is not allowed in core Purchase Receipt.” | Not executed |
| AC-043 | Supplier Invoice Number is entered. | User saves without Supplier Invoice Date. | Save is blocked. | “Supplier Invoice Number and Supplier Invoice Date must be entered together.” | Not executed |
| AC-044 | Supplier Invoice Date is entered. | User saves without Supplier Invoice Number. | Save is blocked. | “Supplier Invoice Number and Supplier Invoice Date must be entered together.” | Not executed |
| AC-045 | Supplier Invoice Number has invalid length/characters. | User saves. | Save is blocked. | “Supplier Invoice Number is invalid.” | Not executed |
| AC-046 | Duplicate-control policy is enabled. Existing receipt has same Supplier + Supplier Invoice Number + Supplier Invoice Date. | User saves duplicate reference. | Save is blocked. | “Duplicate Supplier Invoice reference already exists.” | Not executed |
| AC-047 | Supplier Challan Number is enabled with format rules. | User enters invalid challan value. | Save is blocked. | “Supplier Challan Number is invalid.” | Not executed |
| AC-048 | Transporter lookup is enabled. | User selects inactive Transporter. | Save is blocked. | “Selected Transporter is inactive or not allowed.” | Not executed |
| AC-049 | Insurance Provider lookup is enabled. | User selects inactive Insurance Provider. | Save is blocked. | “Selected Insurance Provider is inactive or not allowed.” | Not executed |
| AC-050 | User enters Header Remarks or Line Remarks beyond allowed length. | User saves. | Save is blocked. | “Remarks exceed allowed length.” / “Line Remarks exceed allowed length.” | Not executed |
| AC-051 | Duplicate line rule is enabled. | User adds duplicate Product/UOM/source-line combination. | Save is blocked. | “Duplicate Purchase Receipt line is not allowed.” | Not executed |
| AC-052 | Purchase Receipt has no active line. | User saves. | Save is blocked. | “At least one line item is required to save the document.” | Not executed |
| AC-053 | User clicks Save multiple times quickly. | Duplicate requests are submitted. | System creates only one Purchase Receipt and one source/stock update. | “Duplicate save request detected. Please wait or refresh.” | Not executed |
| AC-054 | User imports or submits receipt through API. | Payload is valid and rules pass. | Purchase Receipt is created/updated with same validations as UI and audit is captured. | N/A | Not executed |
| AC-055 | API/import tries to overwrite system fields. | Payload includes Receipt Number, status, source references, stock references, or audit fields. | Request is blocked. | “System-derived fields cannot be updated manually.” | Not executed |
| AC-056 | Another user updates the receipt before current user saves. | Current user saves. | Save is blocked by version check. | “This Purchase Receipt was updated by another user. Please refresh and try again.” | Not executed |
| AC-057 | Another user updates a line before current user saves. | Current user saves. | Save is blocked by line version check. | “One or more lines were updated by another user. Please refresh and try again.” | Not executed |
| AC-058 | Receipt is editable and has no stock, invoice, or return dependency. | User edits allowed fields and saves. | Edit succeeds. Totals, version, last updated fields, source PO impact where applicable, and audit are updated. | N/A | Not executed |
| AC-059 | Receipt is in non-editable/controlled state. | User attempts normal edit. | Edit is blocked. | “Document cannot be edited in the current state.” | Not executed |
| AC-060 | Saved PO-derived line exists. | User attempts to re-link it to another Purchase Order. | Re-link is blocked. | “Source Purchase Order cannot be changed after Save.” | Not executed |
| AC-061 | PO-derived line has Received Qty = 10; separately verified correction and stock/PO reversal contracts are published, and no dependent stock consumption, Invoice or Return lock exists. | Authorized user reduces the eligible effective Received Qty to 7 through the governed correction route. | The authoritative reversal ledger releases precisely 3 eligible effective units back to PO receipt pending once; audit records the versioned correction. Without the correction contract, normal edit is blocked. | On unsafe child, stock or source reversal: block/rollback with no quantity impact. | Not executed |
| AC-062 | PO-derived line correction is authorized; mandatory stock and source delta contracts are verified; no downstream usage blocks amendment and latest source has sufficient eligible pending. | User requests increased Received Qty through the governed correction action. | Only the additional eligible effective quantity updates Receipt/PO/stock once, atomically under the published correction model. Without that model, normal edit is blocked. | Insufficient effective source pending, stock contract or permission: reject with no partial effects. | Not executed |
| AC-063 | Stock reference exists for receipt line. | User tries to change Received Qty. | Edit is blocked unless governed correction/reversal exists. | “Received Qty cannot be changed because stock reference exists.” | Not executed |
| AC-064 | Purchase Invoice exists for receipt line. | User tries to change Received Qty. | Edit is blocked. | “Received Qty cannot be changed because downstream dependency exists.” | Not executed |
| AC-065 | Purchase Return Requisition or Purchase Return exists for receipt line. | User tries to change Received Qty. | Edit is blocked. | “Received Qty cannot be changed because downstream dependency exists.” | Not executed |
| AC-066 | Saved PO-derived line has no blocking dependency and source reversal is safe. | User removes/cancels the line where allowed. | PO receipt progress is reversed/recalculated. Line is soft-deleted/cancelled as configured. Audit is created. | If unsafe: “Action cannot be completed because stock reference cannot be safely reversed.” | Not executed |
| AC-067 | Saved manual line has no blocking dependency. | User removes manual line. | Manual line is removed/soft-deleted. No Purchase Order update occurs. | N/A | Not executed |
| AC-068 | Line has stock, invoice, return, cancellation, or audit dependency. | User attempts physical delete. | Physical deletion is blocked. | “Line cannot be deleted because dependency exists.” | Not executed |
| AC-069 | Purchase Receipt is eligible for cancellation; Procurement Manager has explicit Cancel grant and a verified safe reversal. | Manager cancels document and enters the mandatory nonblank cancellation reason. | Receipt is cancelled. PO receipt progress and stock reference are reversed where safe. Audit is created. | N/A | Not executed |
| AC-070 | Cancellation reason is mandatory. | User cancels without reason. | Cancellation is blocked. | “Cancellation Reason is required.” | Not executed |
| AC-071 | Line cancellation reason is mandatory. | User cancels line without reason. | Line cancellation is blocked. | “Line Cancellation Reason is required.” | Not executed |
| AC-072 | Purchase Invoice exists against receipt. | User attempts cancellation. | Cancellation is blocked. | “Purchase Receipt cannot be cancelled because Purchase Invoice exists.” | Not executed |
| AC-073 | Purchase Return Requisition or Purchase Return exists against receipt. | User attempts cancellation. | Cancellation is blocked. | “Purchase Receipt cannot be cancelled because return dependency exists.” | Not executed |
| AC-074 | Stock reversal is unsafe or fails. | User attempts cancellation. | Cancellation is blocked or rolled back. | “Purchase Receipt cannot be cancelled because stock reversal is not safe.” | Not executed |
| AC-075 | Purchase Receipt cancellation starts and PO reversal fails. | System detects failure. | Cancellation rolls back; receipt remains unchanged. | “Purchase Receipt is not eligible for cancellation.” | Not executed |
| AC-076 | Purchase Receipt is cancelled. | User attempts edit, source change, quantity change, stock update, invoice source use, or return source use. | Action is blocked. Receipt remains read-only. | “Document cannot be edited in the current state.” | Not executed |
| AC-077 | Finalized status is configured. | Finalize/Post action succeeds. | Receipt moves to Finalized and normal maintenance is locked. | If trigger missing: “Finalization trigger is not configured.” | Not executed |
| AC-078 | Receipt is Finalized. | User attempts normal edit or quantity change. | Edit is blocked unless approved correction/reversal process exists. | “Document cannot be edited in the current state.” | Not executed |
| AC-079 | Saved eligible Purchase Receipt exists. Purchase Invoice from Receipt is configured. | User selects Purchase Receipt as source for Purchase Invoice. | Receipt can be used as invoice source subject to Purchase Invoice rules. | If not eligible, Purchase Invoice blocks source selection. | Not executed |
| AC-080 | Purchase Invoice is created from receipt. | User opens Purchase Receipt. | Purchase Invoice reference is visible/read-only where permitted. Related quantity/source edits are restricted. | “Purchase Invoice reference cannot be edited.” | Not executed |
| AC-081 | Saved eligible Purchase Receipt exists. Purchase Return Requisition from Receipt is configured. | User selects receipt line as source for Purchase Return Requisition. | Source is allowed if returnable/requestable quantity is available. | If no quantity: downstream document blocks source selection. | Not executed |
| AC-082 | Saved eligible Purchase Receipt exists. Purchase Return from Receipt is configured. | User selects receipt line as source for Purchase Return. | Source is allowed if returnable quantity is available. | If no quantity: downstream Purchase Return blocks source selection. | Not executed |
| AC-083 | Purchase Return or Purchase Return Requisition uses the receipt. | User opens Purchase Receipt. | Return references are visible/read-only where permitted. Quantity changes/cancellation are restricted. | “Purchase Return reference cannot be edited.” | Not executed |
| AC-084 | Attachments are enabled and document is editable. | User uploads valid attachment. | Attachment is accepted and audited after Save. | If invalid: “Attachment is not allowed due to file type, size, count, status, or permission restriction.” | Not executed |
| AC-085 | Attachment is uploaded before first Save. | User exits without saving. | Temporary attachment is discarded. | N/A | Not executed |
| AC-086 | Receipt is stock-locked, invoice-linked, return-linked, cancelled, or finalized. | User attempts to remove attachment. | Attachment removal is blocked unless controlled exception exists. | “Attachment is not allowed due to file type, size, count, status, or permission restriction.” | Not executed |
| AC-087 | User has output permission and receipt is saved. | User prints/exports receipt. | Output uses saved committed data and stored transaction values. | N/A | Not executed |
| AC-088 | Receipt is unsaved. | User attempts official output. | Output is blocked. | “Output cannot be generated for unsaved Purchase Receipt.” | Not executed |
| AC-089 | User lacks output permission. | User attempts export/download. | Output is blocked. | “You do not have permission to perform this action.” | Not executed |
| AC-090 | Saved receipt has supplier/source/commercial references. Master/source values later change. | User prints receipt. | Output shows stored transaction values from saved receipt/source snapshot, not changed live values. | N/A | Not executed |
| AC-091 | Output is generated. | User reviews output title and labels. | Output clearly shows Purchase Receipt / receipt evidence only. | It must not show as Purchase Invoice, payment, claim, settlement, or accounting voucher. | Not executed |
| AC-092 | Field-level security restricts certain values. | User exports receipt. | Restricted values are hidden or masked. | Output must not bypass field-level security. | Not executed |
| AC-093 | User opens audit/history with permission. | User reviews audit. | Audit shows create, edit, source, quantity, damage, location, stock, cancellation, downstream reference, attachment, output, and lifecycle events where applicable. | Audit records are read-only. | Not executed |
| AC-094 | User without audit permission opens receipt. | User attempts audit access. | Audit access is blocked. | “You do not have permission to perform this action.” | Not executed |
| AC-095 | Saved lookup value becomes inactive later. | User opens receipt. | Historical inactive value remains visible for traceability. | User cannot newly select or reselect inactive value. | Not executed |
| AC-096 | Rule overlay attempts to weaken same-supplier, quantity, source, stock, cancellation, or audit control. | Configuration is evaluated. | Publish/config validation blocks weakening. | “Mandatory core controls cannot be weakened.” | Not executed |
| AC-097 | User tries to create payable/payment/accounting entry from Purchase Receipt core. | User performs action. | Action is unavailable or blocked. | Purchase Receipt must not create payable, payment, settlement, tax posting, accounting entry, or ledger posting in core. | Not executed |
| AC-098 | User tries to create claim/settlement workflow from Damage, Shortage, or Excess fields in core. | User performs action. | Action is unavailable or blocked. | Damage, shortage, and excess fields must not create claim, settlement, approval, or exception workflow in core. | Not executed |
| AC-099 | Purchase Receipt is saved from PO-derived line. | User checks Purchase Order. | Only PO receipt progress is updated. PO invoice progress remains unchanged. | Receipt must not update PO invoice progress. | Not executed |
| AC-100 | Failed Save / failed stock update / failed source update occurs. | User checks Index and reports. | Failed/rolled-back receipt is not visible in Index, reports, official output, or downstream lookup. | N/A | Not executed |
| AC-101 | Purchase Order source selected with open financial year and pending quantity. | User creates Purchase Receipt from Purchase Order and saves. | Receipt saves only after document date, parent financial year, source eligibility, quantity, location, inventory owner, and audit validations pass. | If parent financial year is closed, Save is blocked. | Not executed |
| AC-102 | A separately approved and published over-receipt exception applies, including tolerance, owner authorization, accepted-stock routing and PO Pending Receipt Qty = 10. | User enters Received Quantity 12. | System records Excess Quantity = 2 and allows Save if all other validations pass. | If over-receipt rule is disabled, Save is blocked. | Not executed; separately published exception required |
| AC-103 | Inspection Document is configured as Purchase Receipt source and has receipt-eligible quantity. | User selects Inspection Document and saves Purchase Receipt. | System loads receipt-eligible quantity, validates inspection status/availability/eligibility again on Save, and saves Receipt if still eligible. | If inspection became ineligible or changed, Save is blocked and user must reload. | Not executed; source route requires separate publication and accepted-balance contract |
| AC-104 | Receipt owns inventory for the stock event. | User saves Purchase Receipt. | System posts inventory once using the configured common or bucket-wise posting mode and audits posting mode. | If Invoice or Inspection owns the same stock event, Receipt inventory posting is blocked. | Not executed; single-owner route and posting mode must be verified |
| AC-105 | User opens child document Add form from Purchase Receipt but does not save child. | User exits child Add form. | Purchase Receipt parent/source status and quantities remain unchanged. | Parent must not close simply because child Add form was opened. | Not executed |
| AC-106 | Receipt line has active Purchase Invoice or Purchase Return impact. | User tries to delete receipt line. | System blocks deletion because active child impact exists. | Line deletion is allowed only after safe reversal/zero-impact validation where configured. | Not executed |

### 16.3 Additional negative and integration acceptance tests

| Case | Given / precondition | When / action | Then / expected result | Test status |
| --- | --- | --- | --- | --- |
| AC-107 | Direct disabled | Attempt manual-only Receipt | Reject; no Receipt, stock or PO effect | Not executed |
| AC-108 | PO-based enabled, direct disabled | Save PO-derived accepted line | Commit only after compatible PO, source pending, stock and audit validations | Not executed |
| AC-109 | PR origin not relevant, PO-based Receipt enabled, manual lines enabled | Mix multiple PO-derived and manual lines | Manual line has no PO effect; PO-derived quantities update only committed source PO | Not executed |
| AC-110 | PO-based Receipt allows manual lines | Delete last PO-derived line before Save | Reject PO-based Receipt without any eligible PO line; no manual-line bypass | Not executed |
| AC-111 | Multiple POs enabled, same branch | Select POs of different suppliers | Reject incompatible Supplier at selection/Save | Not executed |
| AC-112 | Multiple POs enabled, cross-branch exception not published | Select POs across branches | Reject even for same Supplier; deny unauthorized source lookup | Not executed |
| AC-113 | Separate cross-branch exception published and scoped | Select POs across branches under strict location checks | Allow only if exception, org/branch/source scopes and Supplier match | Not executed |
| AC-114 | Receipt-first normal route | Commit accepted tracked/nontracked Parts | Only Receipt-owned stock event posts; repeated request no duplicate | Not executed |
| AC-115 | Inspection-first not published | Attempt to post same physical stock event via Inspection and Receipt | Block duplicate, block unapproved owner, retain audit | Not executed |
| AC-116 | Inspection has Held/Rework/Rejected units | Attempt Receipt Save for nonaccepted units | Reject those quantities; no zero-accepted Receipt record | Not executed |
| AC-117 | Accepted quantity and Damage Qty provided | Save with Damage Qty > Received Qty or missing Damage Reason | Reject; damage nonadditive, no extra stock | Not executed |
| AC-118 | PO pending lower than proposed Received Qty; no overreceipt exception | Save overpending line | Hard block; no source/stock event | Not executed |
| AC-119 | Optional Receipt Supplier Invoice Quantity exposed | Enter supplier-claimed qty distinct from Received Qty | Reference captured; PO progress, accepted stock and payable unaffected | Not executed |
| AC-120 | Receiving Operator has normal create/view | Attempt to cancel saved Receipt | Deny; PM-only eligible candidate, action grant absent | Not executed |
| AC-121 | Procurement Manager has explicit valid cancel right | Cancel Receipt with blank reason | Reject reason required; no partial reversals | Not executed |
| AC-122 | PM cancel authorized but downstream invoice/return present | Attempt unsafe cancel | Block or invoke approved correction contract; no forced child history alteration | Not executed |
| AC-123 | User has view but no attachment / export grants | Attempt download or report export | Deny, independently of View | Not executed |
| AC-124 | API receives stale PO version | Save Receipt from stale source quantity | Reject and rollback; no Receipt, PO or stock partial commit | Not executed |
| AC-125 | Product tracking policy serialized or batch | Save without needed identity | Reject first required stock-in; nonserialized line does not require serial | Not executed |
| AC-126 | Supplier Invoice Number entered without paired date | Save | Reject paired reference validation; no invoice created | Not executed |
| AC-127 | Parent PO financial period invalid | Create PO-based Receipt violating PO parent rule | Reject inherited PO source-year eligibility, with no Receipt GL posting | Not executed |
| AC-128 | PO-derived Receipt Save succeeds, child event later reversed safely | Perform governed reversal | Recalculate only on verified committed event; no duplicate PR release | Not executed |
| AC-129 | Published setup invalid: both Direct and PO-based disabled | Attempt to create Receipt | No runtime creation path; configuration requires governed correction | Not executed |
| AC-130 | PO-based Receipt with multiple-PO control disabled | Attempt selecting two source POs | Reject multi-PO without altering first source | Not executed |
| AC-131 | Inspection source holds pending accepted qty unresolved | Attempt to fabricate receipt eligibility | Reject until verified acceptance / stock-route mapping | Not executed |

## 17. Related Specifications and Dependencies

| Specification / capability | Role / connection | Publication or evidence boundary |
| --- | --- | --- |
| Parts Purchase Requisition v1.1 — Approved functional baseline | PO is the only downstream path that consumes PR demand; Receipt keeps read-only lineage | No direct PR demand update by Receipt |
| Parts Purchase Order v1.0 — Approved functional baseline | Effective pending and receipt progress for source PO-derived lines | Outstanding PO cancellation/event-ledger and closure precedence implementation holds apply |
| Purchase Inspection functional specification | Accepted quantity, custody, conditional Inspection-first event ownership | Own FPD and event/state contract must be verified; not approved here |
| Product/UOM and Parts Inventory master specifications | Tracking identity, quantity precision, warehouse/location, event bucket | Master-specific contracts must be published before active stock posting |
| Purchase Invoice functional specification | Invoice linkage, quantity eligibility and payable ownership | Receipt cannot post invoice or payable and must honor child lock |
| Purchase Return Requisition / Purchase Return specifications | Return eligibility, request reservation and actual return impact | Receipt must respect downstream child state; no direct execution |
| Shared Access Control / Audit / API | Named personas, scoped grants, masking, idempotency and audit | Approved functional persona mapping does not grant runtime access |
| Fiscal-calendar and finance configuration | Relevant date / open-period controls | No unverified Receipt accounting / tax posting |
| Shared Notifications capability | No core outbound send | Separate recipient/channel/message/event activation approval would be required |

**Implementation activation gates:** Stock event owner, idempotent commit/reversal, PO effective pending and closure, Inspection custody/acceptance, invoice/return entitlements, overreceipt extension, supplier-claimed quantity mapping, per-Product identity controls, configuration publication and runtime access/security must be verified by their owners. Until proven, affected transactions must be blocked or limited to already safe paths. This document is **Approved — Controlled Functional Baseline (Implementation Holds Apply)**; the technical activation gates above remain open until independently verified and authorized.

