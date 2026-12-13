# P01 service rules

All schedules and records in this phase are **fictional demonstration configurations, not manufacturer maintenance instructions**. No model or AI decides eligibility.

## Evidence and business clock

The configured demo clock is initially **2026-12-10, Asia/Kolkata**, independent of the actual system date. `DEMO_BUSINESS_DATE` changes evaluation's civil business date, not the system clock or stored source records. Tests inject a clock. Created/evaluated timestamps use actual UTC instants; seed source timestamps are synthetic.

Civil dates use `YYYY-MM-DD`. Event timestamps are validated and normalized to UTC. Evidence is usable when its outlet-local business date is on or before the evaluation business date; the whole business date is included. Future evidence is excluded. Ownership, policy effective dates and assignment end dates are **exclusive**. Due-range queries are `[dueFrom,dueTo)`.

Vehicle purchase, delivery and invoice dates remain separate fields. The two demo policies use purchase date for applicability and free-service age. They use absolute vehicle mileage for free milestones. Delivery date is not substituted for purchase date.

The latest verified observation is usable for mileage when its age is **at most 30 days**, including day 30. Missing, unverified, future or older readings do not become zero. A known date can establish urgency while mileage remains unknown; missing-information flags and the priority reason explicitly warn that unknown mileage can indicate greater urgency. Date evidence also requires a verified vehicle source.

Verified decreasing mileage is rejected unless an explicit correction/reset references an earlier verified reading with a reason. Reset evidence is retained; absolute mileage, or a paid anchor spanning that reset, requires reconciliation instead of arithmetic across incomparable readings. A reading before the maintenance anchor or below its mileage is also not usable for recurrence.

## Synthetic policy versions

Both policies are version 1, have explicit model/variant applicability and an inclusive effective start of 2020-01-01. Every vehicle has a stored assignment to a specific version. Publishing a version does not reassign a vehicle. Stored policy versions are immutable; a changed version and explicit dated assignment are required. Milestone IDs stay stable across versions of a policy.

| Policy / milestone | Target days | Target km | Inclusive maximum days | Inclusive maximum km |
|---|---:|---:|---:|---:|
| SP-DEMO-1 F1 | 30 | 750 | 45 | 1,000 |
| SP-DEMO-1 F2 | 120 | 3,000 | 150 | 3,500 |
| SP-DEMO-1 F3 | 240 | 6,000 | 270 | 6,500 |
| SP-DEMO-2 F1 | 45 | 750 | 75 | 1,250 |
| SP-DEMO-2 F2 | 135 | 3,000 | 165 | 3,500 |
| SP-DEMO-2 F3 | 225 | 6,000 | 255 | 6,500 |
| SP-DEMO-2 F4 | 315 | 9,000 | 345 | 9,500 |
| SP-DEMO-2 F5 | 405 | 12,000 | 435 | 12,500 |

Due triggers use **OR**; free entitlement uses **AND**. Date reminders are 10 days and mileage reminders 300 km. No additional earliest free-service window is configured in these policies. The generic milestone schema supports optional earliest day/km windows; configured minimums must be established before commercial eligibility is affirmed. Contradictory minimum/target/maximum intervals and duplicate IDs/sequences are rejected.

Paid recurrence is **90 days OR 3,000 km** for SP-DEMO-1 and **120 days OR 4,000 km** for SP-DEMO-2, from the latest verified qualifying completed maintenance. Paid entitlement is `NOT_APPLICABLE`.

## Separate evaluation dimensions

For the configured OR due trigger:

1. `OVERDUE`: at least one usable applicable target is strictly exceeded.
2. `DUE`: at least one equals its target, and none is exceeded.
3. `UPCOMING`: at least one is within its inclusive reminder start and below target; no known target is reached.
4. `NOT_DUE`: every configured target dimension is usable and below its reminder start.
5. `UNKNOWN`: remaining cases where usable evidence cannot establish a definitive non-due condition.

The generic evaluator also accepts AND triggers: all dimensions must establish reaching the target; all strictly exceeded means overdue, all reached with any exact boundary means due, and all within reminders means upcoming. An incomplete AND trigger cannot establish a reached condition. The seeded demonstration and required boundary tests use OR.

For AND free entitlement, a known maximum exceeded is `EXPIRED`, even if another dimension is unknown. All required maxima verified and satisfied means `ELIGIBLE`; otherwise `REVIEW_REQUIRED`. Exact maximum values are included. The generic OR entitlement operator accepts any verified satisfied maximum; all known exceeded means expired; otherwise review. These operators are data, not free-milestone enums.

Maintenance timing does not equal free-benefit entitlement. An overdue vehicle can retain free entitlement within its maxima. Expiry creates `RECOVERY_REVIEW`; the explanation explicitly says not to promise free service. Unknown evidence creates `EVIDENCE_REVIEW`. Non-due records are `MONITORING`, not fabricated actionable leads. Inactive/review customer or inactive/review vehicle status suppresses commercial action. Missing current verified ownership suppresses generation altogether.

Communication is evaluated separately for the **service** purpose. Missing permission means `UNKNOWN`. Only explicit allowed evidence with a suitable active verified contact allows a channel. The preferred channel is respected. Denied evidence blocks a channel, and unresolved unknown evidence is not upgraded to allowed; same-instant conflicts conservatively favor denial over unknown over allowance. No communication is sent. Service need is retained even when communication is denied or unknown.

## Progression and history

Free milestones are sorted by sequence and linked by explicit prerequisites. A free milestone is completed only by a verified completed, qualifying source service record tied to that policy's stable milestone ID. Future, open, cancelled, unverified or nonqualifying records cannot complete a milestone. Later milestone records do not silently skip a missing earlier one.

Missed handling is `verified_transition_required`. An explicit verified, authorized record can advance to the immediate next milestone or terminate the free sequence. Advancing from the final free milestone to paid service additionally requires a verified qualifying maintenance anchor. An appointment, contact or human disposition never creates maintenance history. The five-milestone policy uses the same loop as the three-milestone policy.

Qualifying maintenance types are configured arrays (`PERIODIC` and `FREE_MAINTENANCE` in the demo). A qualifying record must be verified, completed by the business date, explicitly qualifying and of an allowed maintenance type. Verified external service can satisfy a milestone or reset maintenance recurrence. It never contributes to local realized invoice totals. The historical customer is verified against ownership on the **job-card opening business date** and is not replaced after transfer.

Next paid due date is the maintenance completion business date plus the policy interval. Next paid due mileage is that service's verified reading plus the policy interval. Unknown maintenance mileage stays unknown even when a date anchor is sufficient to establish urgency.

## Identity, lifecycle and historical queries

- Free identity: dealer + vehicle + stable milestone ID.
- Paid identity: dealer + vehicle + qualifying maintenance anchor ID.
- Policy version is recorded separately, outside business identity.

Evaluation reads and writes happen in a SQLite transaction. Database uniqueness prevents duplicate business identities and multiple current service opportunities per vehicle. Repeated evaluation updates the same record and increments its record version. It does not fabricate several missed paid cycles to inflate revenue opportunities.

When an actual new maintenance anchor replaces the current paid cycle, the older row becomes non-current/superseded and retains its due date. `currentOnly=false` includes retained history; due-date filters distinguish stored current backlog from stored historical cycles. It does not reconstruct unrecorded missed visits or manufacture historic cycles. Evaluation snapshots preserve business-date/policy-version evaluations. Same-day repeated evaluation replaces that day's snapshot rather than appending duplicates.

Verified terminal outcomes remain terminal. Human dispositions carry immutable customer/ownership context. Customer/vehicle and vehicle-level permanent decline scopes survive regeneration; a later ordinary contact does not clear a permanent decline. After verified transfer, the current evaluation can follow the vehicle to its new owner, while previous-owner dispositions and service history retain their original customer/ownership references. Future interaction views must use those ownership references, not the opportunity's current customer alone.

Estimated value and value basis remain null unless evidence exists; no estimated revenue is invented. Supplied money is integer paise, currency INR. Aggregate realized invoice totals include only known verified completed local invoice references/amounts, not attribution or unknown values treated as earned revenue.

The pure evaluator is `backend/service-autopilot/src/domain/serviceEngine.ts:evaluateVehicle`. Persistence and duplicate/disposition handling are in `repositories/crmRepository.ts:saveEvaluation`. Tests document exact boundaries in `tests/serviceEngine.test.ts`.
