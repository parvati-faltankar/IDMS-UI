# Part Purchase Requisition - 1 — FPD traceability

Source: approved AiDMS Parts Purchase Requisition FPD v1.1. A disposition is scope, **not a passed-test claim**.

- **Local module:** implemented in the labelled development demo only. Browser identity, storage, audit and numbering are not production authority.
- **Isolated fixture:** business rules exercised without wiring the existing Purchase Order Save path.
- **Production contract:** gated on a verified service, master, configuration, downstream data or runtime QA.

Approved decisions: separate Procurement entry; Manual Close for Manager or explicitly granted Buyer; a partially cancelled unordered line keeps the document Open and locks that line's ordinary edits.

Production publication remains off until identity and field scope, period and numbering services, master eligibility, atomic PO impact and reversal, durable audit and attachments, notification authorization and runtime regression checks are verified. Budget is validation-only. Notifications remain off.

## Fields (69)

| ID / field | FPD item | Disposition |
| --- | --- | --- |
| Document Number | Document Number | Local module |
| Document Date | Document Date | Local module |
| Document Status | Document Status | Local module |
| Organisation Name | Organisation Name | Local module |
| Branch Name | Branch Name | Local module |
| Requester | Requester | Local module |
| Created By | Created By | Local module |
| Created Date-Time | Created Date-Time | Local module |
| Department | Department | Production contract |
| Cost Center | Cost Center | Production contract |
| Project | Project | Production contract |
| Priority | Priority | Local module |
| Requirement Date | Requirement Date | Local module |
| Valid Till Date | Valid Till Date | Local module |
| Supplier Reference | Supplier Reference | Production contract |
| Reference Number | Reference Number | Local module |
| Remarks | Remarks | Local module |
| Attachment | Attachment | Local module |
| Budget Check Status | Budget Check Status | Production contract |
| Budget Check Message | Budget Check Message | Production contract |
| Total Requested Quantity | Total Requested Quantity | Local module |
| Total Ordered Quantity | Total Ordered Quantity | Local module |
| Total Cancelled Quantity | Total Cancelled Quantity | Local module |
| Total Pending Quantity | Total Pending Quantity | Local module |
| Line Number | Line Number | Local module |
| Line Status | Line Status | Local module |
| Product Code | Product Code | Local module |
| Product Name | Product Name | Local module |
| Product Description | Product Description | Local module |
| UOM | UOM | Local module |
| Requested Quantity | Requested Quantity | Local module |
| Ordered Quantity | Ordered Quantity | Local module |
| Cancelled Quantity | Cancelled Quantity | Local module |
| Pending Quantity | Pending Quantity | Local module |
| Line Requirement Date | Line Requirement Date | Local module |
| Line Priority | Line Priority | Local module |
| Preferred Supplier Reference | Preferred Supplier Reference | Production contract |
| Source Purchase Order Reference | Source Purchase Order Reference | Isolated fixture |
| Source Purchase Order Line Reference | Source Purchase Order Line Reference | Isolated fixture |
| Line Remarks | Line Remarks | Local module |
| Line Cancel Reason | Line Cancel Reason | Local module |
| Document Cancel Reason | Document Cancel Reason | Local module |
| Manual Close Reason | Manual Close Reason | Local module |
| Version Number | Version Number | Local module |
| Last Updated By | Last Updated By | Local module |
| Last Updated Date-Time | Last Updated Date-Time | Local module |
| Audit Reference | Audit Reference | Local module |
| Product Type | Product Type | Production contract |
| PO Cancelled Quantity | PO Cancelled Quantity | Production contract |
| PO Cancelled Reason | PO Cancelled Reason | Production contract |
| PO Cancelled Remark | PO Cancelled Remark | Production contract |
| Line Close Reason | Line Close Reason | Production contract |
| Is Deleted / Soft Delete Flag | Is Deleted / Soft Delete Flag | Local module |
| Line Version Number | Line Version Number | Local module |
| Line Audit Reference | Line Audit Reference | Production contract |
| Receipt Supplier Invoice Quantity | Receipt Supplier Invoice Quantity | Production contract |
| Receipt Already Received Quantity | Receipt Already Received Quantity | Production contract |
| Receipt Received Qty | Receipt Received Qty | Production contract |
| Receipt/Inspection Damage Qty | Receipt/Inspection Damage Qty | Production contract |
| Receipt/Inspection Shortage Qty | Receipt/Inspection Shortage Qty | Production contract |
| Receipt/Inspection Excess Qty | Receipt/Inspection Excess Qty | Production contract |
| Already Invoice Quantity | Already Invoice Quantity | Production contract |
| Invoice Remaining Quantity | Invoice Remaining Quantity | Production contract |
| Inspection Hold Quantity | Inspection Hold Quantity | Production contract |
| Inspection Rejected Quantity | Inspection Rejected Quantity | Production contract |
| Inspection Quantity | Inspection Quantity | Production contract |
| Inspection Return Recommended Quantity | Inspection Return Recommended Quantity | Production contract |
| Inspection Pending Decision Quantity | Inspection Pending Decision Quantity | Production contract |
| Already Returned Quantity | Already Returned Quantity | Production contract |

## Lookups (13)

| ID / field | FPD item | Disposition |
| --- | --- | --- |
| LKP-01 | Branch - demand branch | Local module |
| LKP-02 | Requester - user/employee | Local module |
| LKP-03 | Department - header | Production contract |
| LKP-04 | Cost Center - header | Production contract |
| LKP-05 | Cost Center - line | Production contract |
| LKP-06 | Project - header | Production contract |
| LKP-07 | Project - line | Production contract |
| LKP-08 | Priority - header | Local module |
| LKP-09 | Line Priority | Local module |
| LKP-10 | Supplier Reference - header | Production contract |
| LKP-11 | Preferred Supplier Reference - line | Production contract |
| LKP-12 | Product Code - Parts line | Local module |
| LKP-13 | Unit of Measure - Parts line | Local module |

## Rules (124)

| ID / field | FPD item | Disposition |
| --- | --- | --- |
| BR-001 | Document Number Generation | Production contract |
| BR-002 | Document Number Read-only | Local module |
| BR-003 | Document Date Default | Local module |
| BR-004 | Initial Status Open | Local module |
| BR-005 | First Save Atomicity | Local module |
| BR-006 | Organisation Default | Local module |
| BR-007 | Branch Default | Local module |
| BR-008 | Requester Default | Local module |
| BR-009 | Created By Capture | Local module |
| BR-010 | Created Date-Time Capture | Local module |
| BR-011 | Department Active Validation | Production contract |
| BR-012 | Cost Center Conditional Mandatory | Production contract |
| BR-013 | Project Conditional Mandatory | Production contract |
| BR-014 | Priority Lookup Validation | Local module |
| BR-015 | Requirement Date Validation | Local module |
| BR-016 | Valid Till Date Validation | Local module |
| BR-017 | Supplier Reference Optional | Production contract |
| BR-018 | Supplier Reference Active Validation | Production contract |
| BR-019 | Supplier Commitment Boundary | Production contract |
| BR-020 | Reference Number Optional | Local module |
| BR-021 | Remarks Length Validation | Local module |
| BR-022 | Minimum One Active Line | Local module |
| BR-023 | Product Mandatory | Local module |
| BR-024 | Product Active Validation | Local module |
| BR-025 | Product Demand-only Control | Local module |
| BR-026 | Product Name Derivation | Local module |
| BR-027 | Product Description Derivation | Local module |
| BR-028 | Product Type Derivation | Local module |
| BR-029 | UOM Mandatory | Local module |
| BR-030 | UOM Mapping Validation | Local module |
| BR-031 | Requested Quantity Mandatory | Local module |
| BR-032 | Requested Quantity Positive | Local module |
| BR-033 | Requested Quantity Precision | Local module |
| BR-034 | Ordered Quantity Default | Local module |
| BR-035 | Ordered Quantity Read-only | Local module |
| BR-036 | Cancelled Quantity Default | Local module |
| BR-037 | Cancelled Quantity Read-only | Local module |
| BR-038 | Pending Quantity Calculation | Local module |
| BR-039 | Pending Quantity Non-negative | Local module |
| BR-040 | Total Requested Quantity Calculation | Local module |
| BR-041 | Total Ordered Quantity Calculation | Local module |
| BR-042 | Total Cancelled Quantity Calculation | Local module |
| BR-043 | Total Pending Quantity Calculation | Local module |
| BR-044 | Duplicate Product-Line Control | Local module |
| BR-045 | Line Requirement Date Validation | Local module |
| BR-046 | Line Priority Validation | Local module |
| BR-047 | Preferred Supplier Reference Optional | Production contract |
| BR-048 | Line Cost Center Conditional Mandatory | Production contract |
| BR-049 | Line Project Conditional Mandatory | Production contract |
| BR-050 | Line Remarks Length Validation | Local module |
| BR-051 | Line Add Before Ordering | Local module |
| BR-052 | Line Delete Before Ordering | Local module |
| BR-053 | No Physical Delete After Quantity Movement | Local module |
| BR-054 | Soft Deleted Lines Excluded from Totals | Local module |
| BR-055 | Deleted Lines Cannot Be Restored | Local module |
| BR-056 | Deleted Line Numbers Not Reused | Local module |
| BR-057 | Delete Reason Mandatory | Local module |
| BR-058 | Open Document Must Have Usable Demand | Local module |
| BR-059 | Header Edit Before Ordering | Local module |
| BR-060 | Line Edit Before Ordering | Local module |
| BR-061 | Cancelled Lines Direct Edit Block | Local module |
| BR-062 | Edit Blocked After Ordering Starts | Local module |
| BR-063 | Product Change Blocked After Movement | Local module |
| BR-064 | UOM Change Blocked After Movement | Local module |
| BR-065 | Requested Quantity Lower Limit After Movement | Local module |
| BR-066 | Action-linked Input Validation | Local module |
| BR-067 | Purchase Order Conversion Eligibility | Isolated fixture |
| BR-068 | Conversion Blocked for Final Status | Isolated fixture |
| BR-069 | Final Conversion Revalidation | Isolated fixture |
| BR-070 | Purchase Requisition-to-Purchase Order Linkage Integrity | Isolated fixture |
| BR-071 | Ordered Quantity Update by Successful Purchase Order Only | Isolated fixture |
| BR-072 | Failed Purchase Order Must Not Update Requisition | Isolated fixture |
| BR-073 | Purchase Order Linkage Read-only | Isolated fixture |
| BR-074 | Open Status Maintenance | Local module |
| BR-075 | Partially Ordered Status | Isolated fixture |
| BR-076 | Fully Ordered Transitional Status | Isolated fixture |
| BR-077 | Fully Ordered Auto-Closure | Isolated fixture |
| BR-078 | Cancelled Status | Local module |
| BR-079 | Expired Status | Production contract |
| BR-080 | Closed Status | Local module |
| BR-081 | Line Status Update | Local module |
| BR-082 | Document Cancellation Quantity Limit | Local module |
| BR-083 | Line Cancellation Quantity Limit | Local module |
| BR-084 | Cancellation Reason Conditional | Local module |
| BR-085 | Cancellation Recalculates Pending Quantity | Local module |
| BR-086 | Cancellation Audit | Local module |
| BR-087 | Cancellation Correction Before Ordering | Local module |
| BR-088 | Cancellation Correction Recalculates Pending | Local module |
| BR-089 | Cancellation Correction Audit | Local module |
| BR-090 | Manual Close Eligibility | Local module |
| BR-091 | Manual Close Reason | Local module |
| BR-092 | Manual Close Blocks Further Conversion | Local module |
| BR-093 | Closed Requisition Quantity Refresh Control | Isolated fixture |
| BR-094 | Budget Validation Trigger | Production contract |
| BR-095 | Budget Validation Failure | Production contract |
| BR-096 | Budget Warning | Production contract |
| BR-097 | No Budget Reservation | Production contract |
| BR-098 | Attachment Allowed in Editable State | Local module |
| BR-099 | Attachment Removal Allowed in Editable State | Local module |
| BR-100 | Attachment Blocked After Ordering | Local module |
| BR-101 | Attachment Audit | Local module |
| BR-102 | Version Check | Local module |
| BR-103 | Line Version Check | Local module |
| BR-104 | Active Lookup Revalidation | Production contract |
| BR-105 | Historical Inactive Lookup Visibility | Production contract |
| BR-106 | API / Import Parity | Production contract |
| BR-107 | System Field Protection | Local module |
| BR-108 | Unsaved Changes Confirmation | Production contract |
| BR-109 | Validation Error Stay on Form | Local module |
| BR-110 | Audit on Create | Local module |
| BR-111 | Audit on Edit | Local module |
| BR-112 | Audit on Purchase Order Linkage | Production contract |
| BR-113 | Audit History Read-only | Local module |
| BR-114 | No Stock Reservation | Local module |
| BR-115 | No Accounting Impact | Local module |
| BR-116 | Rule Overlay Priority | Production contract |
| BR-117 | Apply default data template on document creation | Production contract |
| BR-118 | Validate document date against financial year and open period | Local module |
| BR-119 | Validate parent financial year before linked document creation | Isolated fixture |
| BR-120 | Do not close parent on unsaved child creation | Isolated fixture |
| BR-121 | Close parent only after completed child impact | Isolated fixture |
| BR-122 | Reopen parent after safe child reversal or zero-impact closure | Isolated fixture |
| BR-123 | Recalculate parent status after child closure/reversal | Isolated fixture |
| BR-124 | Audit parent close/reopen from child impact | Isolated fixture |

## Validations (74)

| ID / field | FPD item | Disposition |
| --- | --- | --- |
| VAL-001 | Document Number Generation | Production contract |
| VAL-002 | First Save Atomicity | Local module |
| VAL-003 | Department Active Validation | Production contract |
| VAL-004 | Cost Center Conditional Mandatory | Production contract |
| VAL-005 | Project Conditional Mandatory | Production contract |
| VAL-006 | Priority Lookup Validation | Local module |
| VAL-007 | Requirement Date Validation | Local module |
| VAL-008 | Valid Till Date Validation | Local module |
| VAL-009 | Supplier Reference Active Validation | Production contract |
| VAL-010 | Remarks Length Validation | Local module |
| VAL-011 | Minimum One Active Line | Local module |
| VAL-012 | Product Mandatory | Local module |
| VAL-013 | Product Active Validation | Local module |
| VAL-014 | UOM Mandatory | Local module |
| VAL-015 | UOM Mapping Validation | Local module |
| VAL-016 | Requested Quantity Mandatory | Local module |
| VAL-017 | Requested Quantity Positive | Local module |
| VAL-018 | Requested Quantity Precision | Local module |
| VAL-019 | Ordered Quantity Read-only | Local module |
| VAL-020 | Cancelled Quantity Read-only | Local module |
| VAL-021 | Pending Quantity Non-negative | Local module |
| VAL-022 | Duplicate Product-Line Control | Local module |
| VAL-023 | Line Requirement Date Validation | Local module |
| VAL-024 | Line Priority Validation | Local module |
| VAL-025 | Line Cost Center Conditional Mandatory | Local module |
| VAL-026 | Line Project Conditional Mandatory | Local module |
| VAL-027 | Line Remarks Length Validation | Local module |
| VAL-028 | Line Add Before Ordering | Local module |
| VAL-029 | Line Delete Before Ordering | Local module |
| VAL-030 | No Physical Delete After Quantity Movement | Local module |
| VAL-031 | Deleted Lines Cannot Be Restored | Local module |
| VAL-032 | Delete Reason Mandatory | Local module |
| VAL-033 | Open Document Must Have Usable Demand | Local module |
| VAL-034 | Header Edit Before Ordering | Local module |
| VAL-035 | Line Edit Before Ordering | Local module |
| VAL-036 | Cancelled Lines Direct Edit Block | Local module |
| VAL-037 | Edit Blocked After Ordering Starts | Local module |
| VAL-038 | Product Change Blocked After Movement | Local module |
| VAL-039 | UOM Change Blocked After Movement | Local module |
| VAL-040 | Requested Quantity Lower Limit After Movement | Local module |
| VAL-041 | Action-linked Input Validation | Local module |
| VAL-042 | Purchase Order Conversion Eligibility | Isolated fixture |
| VAL-043 | Conversion Blocked for Final Status | Isolated fixture |
| VAL-044 | Final Conversion Revalidation | Isolated fixture |
| VAL-045 | Purchase Requisition-to-Purchase Order Linkage Integrity | Isolated fixture |
| VAL-046 | Failed Purchase Order Must Not Update Requisition | Isolated fixture |
| VAL-047 | Cancelled Status | Local module |
| VAL-048 | Document Cancellation Quantity Limit | Local module |
| VAL-049 | Line Cancellation Quantity Limit | Local module |
| VAL-050 | Cancellation Reason Conditional | Local module |
| VAL-051 | Cancellation Correction Before Ordering | Local module |
| VAL-052 | Manual Close Eligibility | Local module |
| VAL-053 | Manual Close Reason | Local module |
| VAL-054 | Closed Requisition Quantity Refresh Control | Isolated fixture |
| VAL-055 | Budget Validation Failure | Production contract |
| VAL-056 | Budget Warning | Production contract |
| VAL-057 | Attachment Blocked After Ordering | Local module |
| VAL-058 | Version Check | Local module |
| VAL-059 | Line Version Check | Local module |
| VAL-060 | Active Lookup Revalidation | Production contract |
| VAL-061 | API / Import Parity | Production contract |
| VAL-062 | System Field Protection | Local module |
| VAL-063 | Unsaved Changes Confirmation | Production contract |
| VAL-064 | Validation Error Stay on Form | Local module |
| VAL-065 | Validate document date against financial year and open period | Local module |
| VAL-066 | Validate parent financial year before linked document creation | Isolated fixture |
| VAL-067 | Close parent only after completed child impact | Isolated fixture |
| VAL-068 | Reopen parent after safe child reversal or zero-impact closure | Isolated fixture |
| VAL-069 | Recalculate parent status after child closure/reversal | Isolated fixture |
| VAL-070 | Mixed-quantity Manual Close grant | Local module |
| VAL-071 | Manual Close Reason | Local module |
| VAL-072 | Unverified PO cancellation mapping | Isolated fixture |
| VAL-073 | Out-of-scope lookup exclusion | Production contract |
| VAL-074 | Unauthorized notification suppression | Production contract |

## Calculations (24)

| ID / field | FPD item | Disposition |
| --- | --- | --- |
| CAL-01 | Line Requested Quantity | Local module |
| CAL-02 | Line Ordered Quantity | Local module |
| CAL-03 | Line Cancelled Quantity | Local module |
| CAL-04 | Line Pending Quantity | Local module |
| CAL-05 | Total Requested Quantity | Local module |
| CAL-06 | Total Ordered Quantity | Local module |
| CAL-07 | Total Cancelled Quantity | Local module |
| CAL-08 | Total Pending Quantity | Local module |
| CAL-09 | Soft-deleted Line Quantity Exclusion | Local module |
| CAL-10 | Open Status Quantity Check | Local module |
| CAL-11 | Partially Ordered Status Check | Local module |
| CAL-12 | Fully Ordered Transitional Check | Isolated fixture |
| CAL-13 | Closed Status Check | Local module |
| CAL-14 | Cancelled Status Check | Local module |
| CAL-15 | Expired Status Check | Isolated fixture |
| CAL-16 | Purchase Order Conversion Eligibility Quantity | Isolated fixture |
| CAL-17 | Cancellation Eligible Quantity | Local module |
| CAL-18 | Manual Close Remaining Quantity | Local module |
| CAL-19 | Budget Check Amount / Value | Production contract |
| CAL-20 | Line Amount | Production contract |
| CAL-21 | Subtotal | Production contract |
| CAL-22 | Tax Summary | Production contract |
| CAL-23 | Grand Total | Production contract |
| CAL-24 | Parent status recalculation after child impact change | Isolated fixture |

## Configuration (18)

| ID / field | FPD item | Disposition |
| --- | --- | --- |
| CFG-01 | Document type creation / cloning | Production contract |
| CFG-02 | View setup | Production contract |
| CFG-03 | Toolbar / row actions / filters | Production contract |
| CFG-04 | Default values | Production contract |
| CFG-05 | Lookup configuration | Production contract |
| CFG-06 | Supplier reference setup | Production contract |
| CFG-07 | Budget validation setup | Production contract |
| CFG-08 | Rule setup | Production contract |
| CFG-09 | Quantity calculation setup | Production contract |
| CFG-10 | Code generation setup | Production contract |
| CFG-11 | Attachment setup | Production contract |
| CFG-12 | Audit setup | Production contract |
| CFG-13 | Publish readiness | Production contract |
| CFG-14 | Default data template setup | Production contract |
| CFG-15 | Financial year / period validation setup | Production contract |
| CFG-16 | Parent financial year validation setup | Production contract |
| CFG-17 | Parent-child closure / reopen setup | Production contract |
| CFG-18 | Manual Close Reason exception | Production contract |

## Acceptance (93)

| ID / field | FPD item | Disposition |
| --- | --- | --- |
| AC-001 | User creates a Purchase Requisition with mandatory header details and at least one valid active line. | Local module |
| AC-002 | User creates a Purchase Requisition without Supplier Reference. | Local module |
| AC-003 | User selects Supplier Reference where enabled. | Production contract |
| AC-004 | User adds multiple valid product lines before Save. | Local module |
| AC-005 | User edits an Open Purchase Requisition before ordering starts. | Local module |
| AC-006 | User deletes an unsaved line before first Save. | Local module |
| AC-007 | User soft-deletes an eligible saved line before ordering starts and provides delete reason. | Local module |
| AC-008 | User cancels eligible pending line quantity before ordering starts. | Local module |
| AC-009 | User performs valid cancellation correction before ordering starts. | Local module |
| AC-010 | Purchase Requisition line is converted into Purchase Order successfully. | Isolated fixture |
| AC-011 | Purchase Requisition has partial Purchase Order conversion and remaining Pending Quantity. | Isolated fixture |
| AC-012 | All active demand is fully ordered. | Isolated fixture |
| AC-013 | User manually closes eligible remaining pending demand. | Production contract |
| AC-014 | Valid Till Date expires as per configured expiry rule. | Production contract |
| AC-015 | User views a Closed Purchase Requisition. | Local module |
| AC-016 | User downloads/prints a saved Purchase Requisition where permitted. | Local module |
| AC-017 | Budget validation is configured and returns Passed. | Production contract |
| AC-018 | Budget validation is configured as warning-only and user acknowledges warning. | Production contract |
| AC-019 | API/import creates a Purchase Requisition with valid data. | Production contract |
| AC-020 | Saved historical lookup value becomes inactive later. | Production contract |
| AC-021 | User tries to save Purchase Requisition without any active line. | Local module |
| AC-022 | User saves a line without Product Code. | Local module |
| AC-023 | User selects inactive or unauthorized product. | Local module |
| AC-024 | User saves line without UOM. | Local module |
| AC-025 | User selects UOM not mapped to selected product. | Local module |
| AC-026 | User enters Requested Quantity as 0 or negative. | Local module |
| AC-027 | Requested Quantity does not follow configured UOM precision. | Local module |
| AC-028 | Duplicate product/UOM line is entered when one product = one demand trail rule is enabled. | Local module |
| AC-029 | User tries to manually edit Ordered Quantity. | Local module |
| AC-030 | User tries to manually edit Pending Quantity. | Local module |
| AC-031 | User tries to manually edit Cancelled Quantity from normal Edit View. | Local module |
| AC-032 | User tries to reduce Requested Quantity below Ordered Quantity + Cancelled Quantity. | Isolated fixture |
| AC-033 | User tries to change Product after ordering or cancellation history exists on the line. | Local module |
| AC-034 | User tries to change UOM after ordering or cancellation history exists on the line. | Local module |
| AC-035 | User tries to physically delete a line with Ordered Quantity > 0. | Local module |
| AC-036 | User tries to restore a deleted line. | Local module |
| AC-037 | User tries to cancel quantity greater than Pending Quantity. | Local module |
| AC-038 | User tries to cancel already ordered quantity from Purchase Requisition. | Local module |
| AC-039 | Cancellation Reason is mandatory by configuration but user does not enter it. | Local module |
| AC-040 | Delete Reason is mandatory and user deletes eligible saved line without reason. | Local module |
| AC-041 | Manual Close Reason is mandatory and user tries to close without reason. | Local module |
| AC-042 | User tries to convert Cancelled, Expired, or Closed Purchase Requisition into Purchase Order. | Isolated fixture |
| AC-043 | User tries to convert line with Pending Quantity = 0 into Purchase Order. | Isolated fixture |
| AC-044 | Purchase Requisition data changes after user opens it and user tries to save old version. | Local module |
| AC-045 | Purchase Requisition data changes before Purchase Order creation finalization. | Isolated fixture |
| AC-046 | Purchase Order creation fails or rolls back. | Isolated fixture |
| AC-047 | User tries to reopen Closed Purchase Requisition through quantity refresh. | Isolated fixture |
| AC-048 | User selects inactive Department, Cost Center, Project, Supplier Reference, or Priority at Save. | Production contract |
| AC-049 | Budget validation is configured as blocking and fails. | Production contract |
| AC-050 | User attempts to reserve stock from Purchase Requisition. | Production contract |
| AC-051 | User attempts to create inventory movement from Purchase Requisition. | Production contract |
| AC-052 | User attempts to create accounting entry, payable, payment, tax calculation, or budget reservation from Purchase Requisition. | Production contract |
| AC-053 | User attempts to treat Supplier Reference as final supplier commitment. | Production contract |
| AC-054 | User exits Add/Edit View with unsaved changes. | Production contract |
| AC-055 | Save validation fails. | Local module |
| AC-056 | Unauthorized user attempts to view or edit restricted Purchase Requisition. | Local module |
| AC-057 | View-only user attempts to edit, cancel, close, or convert Purchase Requisition. | Local module |
| AC-058 | User attempts to export fields restricted by field-level security. | Production contract |
| AC-059 | API/import attempts to overwrite system-derived fields. | Production contract |
| AC-060 | Duplicate API/import request is submitted. | Production contract |
| AC-061 | Attachment upload fails during required save. | Local module |
| AC-062 | Output generation fails. | Production contract |
| AC-063 | User tries to add/remove attachment after ordering starts. | Local module |
| AC-064 | Rule overlay tries to weaken mandatory platform-level quantity or lifecycle control. | Production contract |
| AC-065 | User tries to access draft/unpublished document type at runtime. | Local module |
| AC-066 | User opens Purchase Order Add form from eligible Purchase Requisition but exits without saving the Purchase Order. | Isolated fixture |
| AC-067 | A linked Purchase Order is saved and fully consumes all active Purchase Requisition pending quantities. | Isolated fixture |
| AC-068 | A linked Purchase Order is safely cancelled/reversed with no downstream dependency and reopen/recalculation rule is enabled. | Isolated fixture |
| AC-069 | User tries to save Purchase Requisition with Document Date in closed financial year or closed period. | Production contract |
| AC-070 | User tries to reopen closed Purchase Requisition after child reversal when downstream dependency blocks safe reopen. | Isolated fixture |
| AC-071 | User tries to create Purchase Order from Purchase Requisition whose financial year is closed. | Production contract |
| AC-072 | Requested 10; effective ordered 6; valid cancelled 4; pending 0; status Partially Ordered; explicitly granted Procurement Manager selects Manual Close with required reason. | Isolated fixture |
| AC-073 | The same mixed state but actor lacks Manual Close grant. | Isolated fixture |
| AC-074 | Pending 0 due solely to 10 effective ordered and no cancellation. | Isolated fixture |
| AC-075 | Manual Close actor omits reason; no approved active exception setting is configured. | Local module |
| AC-076 | A valid Manual Close actor is within a separately approved and active reason-exception configuration; all other lifecycle and permission checks pass, and the actor leaves the reason blank. | Production contract |
| AC-077 | A downstream PO cancellation reference is present but origin/field mapping not approved. | Isolated fixture |
| AC-078 | Multiple field definitions describe the header Remarks purpose. | Local module |
| AC-079 | Branch lookup search matches records in another organization. | Production contract |
| AC-080 | Any of 13 lookup contexts: selected value becomes inactive before Save. | Production contract |
| AC-081 | Any applicable lookup query has no eligible authorized matching value. | Production contract |
| AC-082 | Code/name partial query differs in case for supported master attributes. | Production contract |
| AC-083 | User selects an active Part without any eligible mapped UOM. | Production contract |
| AC-084 | View-only Stakeholder attempts Edit, Cancel or Manual Close. | Local module |
| AC-085 | API service identity supplies an otherwise valid out-of-branch record. | Production contract |
| AC-086 | Actor has PR View but no explicit attachment download grant. | Local module |
| AC-087 | Authorized audit-only persona tries modifying audit history. | Local module |
| AC-088 | Successful PR create occurs while candidate event mapping, recipient, channel or message content lacks authorization. | Production contract |
| AC-089 | Failed or rolled-back Save with notification capability enabled. | Production contract |
| AC-090 | A committed PR event is replayed but its notification event/recipient/channel/content contract remains inactive. | Production contract |
| AC-091 | PO Add opened but never committed, or Save rolls back. | Isolated fixture |
| AC-092 | Saved record includes reference number, Created By and timestamps; user authorized to see them. | Production contract |
| AC-093 | Authorized pre-order edit with configured Branch/Requester selection and eligible record. | Production contract |
