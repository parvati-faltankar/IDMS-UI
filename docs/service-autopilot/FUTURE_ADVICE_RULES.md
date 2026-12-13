# Future advice and relationship rules - P02

`FA-DEMO-1` version 1: date reminder 7 days, mileage reminder 200 km, date OR mileage, stale only when more than 180 days since the last relevant verified original advice or technical reassessment. Verified current odometer freshness is 30 days; outlet stock freshness is 7 days. The schema also supports an explicitly stored AND operator. Missing review evidence remains unknown.

`evaluateAdvice` produces an independent `ADVICE:<vehicle>:<original-advice-id>` cycle. Date/km equality is DUE; exceeding either known threshold is OVERDUE for OR. A reminder includes its lower bound. Unknown mileage is not zero. A known date threshold can establish urgency while missing technical evidence still requires review.

EVENT_READY requires all of: unresolved original advice; explicit `parts_unavailable` deferral; a specified positive required quantity; verified part compatibility matching all specified model/variant restrictions; sufficient fresh verified net stock at the configured outlet; current technical source/severity evidence without stale/new-owner review; and no permanent decline/cancellation/safety escalation invalidating optional reassessment. Cost deferral or unrelated stock never creates EVENT_READY. A stock update reevaluates only explicitly stock-deferred matching advice/compatible vehicles. Availability is shared and does not reserve inventory or guarantee quantity for every customer.

Authoritative available quantity is already net. Otherwise available = physical - reserved - unusable. Negative/incoherent values and availability greater than the usable ceiling are rejected. Reservations are never deducted twice.

Advice older than 180 days, unknown severity, unverified technical source, or old-owner advice without current-owner verified reassessment requires technical review. A customer's statement cannot establish reassessment. Verified reassessment includes evidence, timestamp and customer reconciliation. Reassessment remains required before promising repair/replacement.

Matching same-vehicle verified completed history, matching component, completion after recording, and verified fulfilment evidence close the advice and remove it from current results. A COMPLETED label alone does not close it. Permanent commercial decline prevents optional outreach; a recorded safety concern still creates INTERNAL_ESCALATION and summary priority 1 with no outreach recommendation. This does not establish a fresh diagnosis.

Historical parts/labor/total estimates remain historical fields on advice. They never become opportunity values. A verified referenced current quotation valid through the business date may support a nullable estimate, with its basis explicitly requiring reassessment; no quote means null value/contribution.

## Relationship intelligence

Signals are separate persistent records, not additional commercial opportunities. They cover unresolved/repeated verified complaints, paid-lifecycle inactivity strictly over 180 days, first-free stage, free-to-paid stage, contact restrictions and multiple independent eligible needs. `latestMaintenance` includes verified qualifying external service; it resets inactivity but creates no local revenue. Lapsed does not prove churn or explain its cause. A verified resolution date/evidence is required to treat a complaint as resolved.

Priority is deterministic: 1 recorded internal technical escalation; 2 real verified due commitments when supplied by P04; 3 unresolved complaint recovery; 4 time-sensitive service/contract/advice need; 5 compatible consolidated needs; 6 advance reminders. No P02 records populate band 2. Operational extension types exist without fabricated callbacks, appointments, no-shows or fatigue records.

Outreach additionally requires active customer, current verified ownership and suitable explicit contact permission with a usable verified contact. Complaint recovery precedes optional promotion. A business requirement may stay eligible while outreach is denied/unknown. Safety remains internal. Customer totals count each customer once; opportunities retain independent IDs and outcomes.
