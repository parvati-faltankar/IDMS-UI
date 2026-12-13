# P03 business query contract

Implementation: `BusinessQueryService.compile/execute` in `backend/service-autopilot/src/services/businessQuery.ts`; shared DTOs/guards in `packages/service-autopilot-contracts/src/businessQuery.ts`. No model or sentence-specific interpretation is implemented.

`POST /api/service-autopilot/v1/business-query` is read-only. Strict JSON body, maximum 16 KB. Unknown keys, sort names, category/subtype conflicts, invalid dates and pages are HTTP 400 structured errors. Scope and business date come from server configuration. No SQL/column/expression input is accepted.

```json
{"granularity":"customerGroups","filters":{"category":"SERVICE","subtype":"PAID","timing":"OVERDUE"},"page":1,"pageSize":25,"sort":"priority","direction":"asc"}
```

Granularities: `customers` (directory, including customers without matching opportunities); `vehicles` (one matching current verified owned vehicle per row); `customerGroups` (customers with matching opportunities); `opportunities` (independent evaluations). Ownership joins use current verified relationships. Historical ownership remains visible in Customer 360; the new query does not route former-owner outreach from vehicle search.

Defaults: customerGroups, filters {}, any [], requires [], currentOnly true, actionableOnly false, page 1, pageSize 25 (maximum 100), priority ascending. Sorts: priority/name/due/value, direction asc/desc. IDs break ties; unknown priority/due sort last. Priority is the persisted P02 customer recommendation, including internal restrictions.

## Supported filters

Fields within one filter object combine with AND. Top-level `any` contains up to four filter objects combined with OR, then ANDed with `filters`. `requires` contains up to four independent eligible-current opportunity requirements for the same customer, each required before grouping/pagination. Requirements may match different vehicles; no same-vehicle intersection is implied.

- q: normalized prefix across name, customer/vehicle IDs, customer/vehicle external reference, contact, registration and chassis. Names use NFKD/lowercase; identity/phone fields remove non-alphanumeric characters; email retains punctuation and uses trimmed lowercase. Literal wildcard characters are escaped. No contains/token search. Shared mobile numbers preserve independent customers.
- customerId, vehicleId, creId, oemId, modelId, variantId.
- category SERVICE/CONTRACT/FUTURE_ADVICE; subtype FREE/PAID/NEW_ENROLMENT/RENEWAL/RECOVERY/REASSESSMENT, with category validation.
- milestoneId: actual configured milestone ID; firstPaidCycle: a paid cycle anchored by recorded completed FREE milestone history (no inferred missing first-paid events).
- timing OVERDUE/DUE/UPCOMING/NOT_DUE/UNKNOWN/EVENT_READY; entitlement; eligibility; communication; lifecycle.
- channel and purpose: persisted allowed channels / engagement purpose (SERVICE defaults to service); these do not grant permission.
- priority 1-6, signal (P02 relationship signal codes), hasRelationshipSignals boolean.
- productId, productCategory RSA/EW/AMC; expiryFrom/expiryTo: actual source term expiry, not product tenure or an invented coverage end. These exclude enrolments without an actual term.
- component: exact recorded advice component; deferralReason; parts EVENT_READY or REVIEW_REQUIRED: persisted reassessment classification, not a reservation or all-inventory availability search. Advice filters cannot be combined with an explicit non-advice category.
- dueFrom/dueTo: stored dates, half-open interval. overdueDays: strictly more than N days past a stored date on an OVERDUE evaluation; unknown/mileage-only urgency is not assigned an invented duration.
- multipleVehicles: more than one active verified current owned vehicle; multipleOpportunities: more than one eligible active requirement in persisted P02 summary; false selects the complement.
- restrictedPurpose service/promotion/recovery/callback: absence of an allowed communication action using the P02 rules, including latest customer/contact permissions, timestamp, explicit denial/unknown, preferred channel, contact validity/usability and active customer. Unknown permission is restricted. Global in-person permission can authorize in-person contact without a telephone record. This filter does not invent a current employee or permission.

`actionableOnly` selects ELIGIBLE + OPEN/IN_PROGRESS/DEFERRED business requirements. Permission remains independent. Monitoring, suppressed and review rows are available explicitly and are not silently promoted into actionable sales.

## Historical and relative dates

`currentOnly:false` includes retained cycles attached to current ownership. It does not reconstruct missing cycles or an immutable same-day audit history. Former-owner retained cycles remain accessible through the existing P02 historical endpoints; current-owner joins deliberately limit this new worklist query.

`relativeRange:{kind:"rolling_months",months:2}` on business date 2026-12-10 resolves to [2026-10-10,2026-12-11): same calendar-day anchor with end including today, clamping month-end. `previous_months` resolves to [2026-10-01,2026-12-01). Months 1-120. Explicit due ranges cannot be combined with relativeRange. Response returns absolute dates and the interpretation.

`history:{kind:"stored_due_without_verified_completion",from:"2026-10-01",to:"2026-12-01",observationThrough:"2026-12-10"}` searches retained PAID due cycles and excludes actual verified qualifying completions with matching cycleReference during [from,observationThrough). `observationThrough` must be at least to and no later than business-date tomorrow. It returns an explicit incomplete-coverage limitation: no matching recorded completion does not prove a missed visit. Empty retained evidence is not a list of fictional missed events. Same-day/rule snapshots use inherited upserts, not immutable event sourcing.

`history.kind:"no_paid_completion"` returns **422 UNSUPPORTED_HISTORICAL_QUERY**. Existing maintenance history does not consistently identify independently paid completions, so this is not treated as equivalent to missed due service. Unrecorded visits and vehicles without a recorded paid-service classification cannot be reliably separated from missing evidence. There is no historical coverage guarantee or natural-language parser. These limitations are deliberate answers to insufficient evidence.

## Result semantics

Response includes validated canonical query, resolvedRange, scope, businessDate, granularity, distinct matching customer/vehicle/opportunity totals, category totals, knownValuePaise/currency/unknownValueCount, page/pageSize/totalRows, bounded rows, evidenceReferences, freshness and limitations. Send the canonical body again for drill-downs; no unbounded stored result reference is needed.

Grouping filters the complete matching population before LIMIT/OFFSET. Each customer row has matchingOpportunities/category counts and allCurrentOpportunities separately. Amounts sum each matching opportunity once; null is not zero. When non-actionable records are included, values describe that selected population, including monitoring values; they are not realized revenue or a conversion forecast. Directory vehicle totals count matching current verified ownership, including clearly classified inactive vehicles; activeVehicles is a separate persisted active verified count. The demo contains 56 vehicles but 55 have a current verified ownership join.

Rows include frontend contact indicators. A future assistant adapter must minimize these fields and use bounded summaries/selected evidence; Customer 360 must not be forwarded wholesale to a model. No live assistant/model tool was introduced.

## Actual query examples (synthetic data)

- `queue`: `{"actionableOnly":true}` -> 39 customers, 52 vehicles, 133 opportunities, 39 result rows.
- `paidOverdue`: `{"filters":{"category":"SERVICE","subtype":"PAID","timing":"OVERDUE"}}` -> 6 customers, 6 vehicles, 6 opportunities, 6 result rows.
- `serviceAndRSA`: `{"requires":[{"category":"SERVICE"},{"category":"CONTRACT","productId":"RSA-DEMO"}]}` -> 29 customers, 42 vehicles, 177 opportunities, 29 result rows.
- `complaints`: `{"filters":{"signal":"UNRESOLVED_COMPLAINT"}}` -> 1 customers, 2 vehicles, 9 opportunities, 1 result rows.
- `stockReady`: `{"filters":{"parts":"EVENT_READY"}}` -> 1 customers, 1 vehicles, 1 opportunities, 1 result rows.
- `registration`: `{"granularity":"customers","filters":{"q":"DEMO R000007"}}` -> 1 customers, 1 vehicles, 5 opportunities, 1 result rows.
- `directory`: `{"granularity":"customers"}` -> 40 customers, 55 vehicles, 229 opportunities, 40 result rows.
- `cost`: `{"filters":{"deferralReason":"cost"}}` -> 1 customers, 1 vehicles, 1 opportunities, 1 result rows.
- `historical`: `{"history":{"kind":"stored_due_without_verified_completion","from":"2026-10-01","to":"2026-12-01","observationThrough":"2026-12-10"}}` -> 0 customers, 0 vehicles, 0 opportunities, 0 result rows.

For service + RSA eligibility, `requires:[{category:"SERVICE"},{category:"CONTRACT",productId:"RSA-DEMO"}]` performs two independent eligible-current EXISTS requirements on the customer. Add filters.category SERVICE when only matching service rows should be counted. Querying new RSA enrolment with verified absence uses category CONTRACT/product RSA-DEMO/subtype NEW_ENROLMENT/eligibility ELIGIBLE; equivalent cover and unknown evidence remain handled by the P02 engine. No names or scenario IDs are hardcoded into evaluation.

## Read-only Customer 360

`GET /customer360/:id?vehicleId=<portfolio-id>&historyPage=1` returns actual profile/contacts/addresses/permissions, bounded ownership portfolio (maximum 100), selected context, 25 chronological history rows with total/page, selected contracts/advice/parts/stock/opportunities, effective coverage states, customer-wide complaints and P02 recommendation. Nonportfolio IDs are 404. Histories order completed_at descending and ID descending, with incomplete rows last. Switching vehicle clears selection/action context. Portfolio/detail overflow returns the existing explicit pagination-required error; this endpoint is not an unbounded fleet export.

The endpoint is read-only. There is no interaction/disposition/appointment save in P03. Existing P02 mutation endpoints are retained for compatibility but are not wired to P03 controls.
