# P04 flagship engagement and calendar acceptance

Use the actual P02/P03 scenario index retained below, not obsolete fixture IDs. Synthetic date/time: **10 December 2026,09:00 Asia/Kolkata**. Configured dealer/outlet:demo-dealer/demo-outlet. Active employee records:demo-cre-1…3; flagship assigned CRE isdemo-cre-2. This selector is local synthetic role simulation with no authentication.

Open `http://127.0.0.1:5198/service-autopilot.html#/service-autopilot/customers/demo-customer-000007?vehicleId=demo-vehicle-000007` and select a demo CRE. Use Record Interaction or Quick Book Appointment. Customer/vehicle/current owner/CRE are prefilled. For a roleplayed incoming request, explicitly select customer_initiated with actual classification evidence. Do not use that classification to imply future promotion permission.

> I can bring my vehicle on Saturday at 2 PM. I want the paid service. I do not want RSA today. Please leave the brake discussion for later.

| Actual opportunity | Human-reviewed action | Expected committed lifecycle |
|---|---|---|
| Paid service opp_c4f924a269d9c784cbff6930 | Accepted, evidence “Customer wants paid service” | IN_PROGRESS, not conversion |
| RSA recovery opp_29d6c803c26b653a2c27f490 | Declined, explicit scope none, “not today” evidence | DECLINED for this opportunity only |
| Brake advice opp_408da7588d9a08fd0e43bfa7 | Unselected/unchanged; no assessment or callback agreed | OPEN unchanged; no invented task/date |
| Vehicle demo-vehicle-000047 | Unmentioned | Every opportunity unchanged |

Select Saturday **12 December 2026**.11AM is a persistent workshop closure;2PM has fixed vehicle capacity2, initially2 remaining. Select PAID, self-drop, no pickup/drop. Explicitly check customer acceptance of the service/date/slot/self-drop and record acceptance evidence. Review the readable summary, then **Confirm and save all reviewed changes**. Inspect activity history and Calendar/My Tasks; the scenario creates an appointment but no callback task. No revenue, service completion or contract issuance is created.

Automated tests and actual HTTP flagship verification used consistent temporary database copies. Observed HTTP201 produced CONFIRMED at2026-12-12T08:30:00.000Z; paid IN_PROGRESS, RSA DECLINED, brake OPEN; seven unmentioned customer opportunity documents remained exactly equal. Identical retry returned the same interaction/appointment IDs. **The live2PM slot remains2/2**; manual booking will intentionally consume capacity.

Additional manual scenarios:

- Explicit deferred paid callback: select deferred + callbackAgreed, future local time/assigned active CRE/evidence. Verify DEFERRED + OPEN task, next commitment, My Tasks and future-callback outreach hold. No agreed callback means no date/lifecycle invention.
- Task: open customer/task and refresh; status stays OPEN. Complete/cancel explicitly with evidence/reason. Due commitments use band2 after safety and remain subject to contact/ownership/fatigue gates; summary refresh follows affected commands or existing maintenance.
- Last-place conflict on a temporary database: prepare two different eligible vehicles for one remaining place. One saves; other gets structured409 with complete rollback. Keep response/evidence, refresh/reconfirm a new slot, or explicitly prepare/review without booking.
- Reschedule: renew acceptance on a different available slot. Original becomes RESCHEDULED, linked replacement CONFIRMED; capacity changes together. Cancel requires reason; duplicate new actions/stale versions fail. No-show requires operational time after slot end and creates only a supporting signal. Complete is operational only.
- Advance local synthetic clock/business date deliberately before due/arrival/no-show scenarios; default remains10December09:00. Calendar configuration is a strict expected-version/idempotent API; future appointment records block operating reconfiguration. No automatic date advancement/scheduler is provided.
- Denied/unknown purpose/channel and three recorded outbound attempts: subsequent optional outbound attempt is held. Incoming/internal classification requires actual evidence and never changes permission. No messages/calls are sent.

Browser/native helper failures prevented automated click/focus/viewport acceptance; follow UI_SPEC manual checks in VS Code. No screenshot or input-protection bypass was used.

---

# P02 synthetic demo scenario index

Clock: 2026-12-10 Asia/Kolkata. Dealer `demo-dealer`, outlet `demo-outlet`. Explicit idempotent seed: `synthetic-commercial-v1:demo-dealer:demo-outlet`. These IDs were read from the actual generated database, not assumed from another kit.

Flagship: **Synthetic Isha 000007**, customer `demo-customer-000007`, CRE `demo-cre-2`. Owns `demo-vehicle-000007` and `demo-vehicle-000047`.

| Need on vehicle 000007 | Actual ID | Current outcome |
|---|---|---|
| Original paid service | `opp_c4f924a269d9c784cbff6930` | PAID / OVERDUE / ELIGIBLE |
| RSA recovery | `opp_29d6c803c26b653a2c27f490` | Contract `p02-rsa-recovery`, expired 10 days ago; RECOVERY / ELIGIBLE; INR 499 estimate |
| Stock-deferred brake advice | `opp_408da7588d9a08fd0e43bfa7` | Advice `p02-fa-stock-flagship`, part `p02-part-brake-model1`, quantity 2; EVENT_READY reassessment; amount unknown |

The customer has 9 current independent evaluations across both vehicles: eligible counts 2 SERVICE / 4 CONTRACT / 1 FUTURE_ADVICE, plus 1 review and 1 suppressed. Summary priority 4, outreach allowed under the explicit synthetic permission records. This is not a conversion, reservation or diagnosis.

Additional vehicle `p02-vehicle-lapsed` belongs to `demo-customer-000020`; `p02-lapsed-paid-anchor` is 200 days old, creating the genuine LAPSED_SERVICE signal. Original P01 customers/vehicles/history/permission rows remain unchanged. The seed adds one vehicle, ownership, assignment, observations/history and new source records; it never destroys/reseeds P01.

## Actual generated category/source index

Vehicle 000005 has equivalent bundled RSA; vehicle 000006 has discount-only RSA. Vehicle 000018 is renewal; 000029 is expired beyond recovery; 000008 is unknown coverage. Customer 000010 has open and resolved same-category complaints supporting unresolved/repeated signals. Vehicle 000054 retains old-owner advice requiring reconciliation. Vehicle 000053 retains unverified ownership suppression; inactive 000055 remains suppressed. Original restricted communication cases remain in P01 data.

| Source/product/contract/advice ID | Customer ID | Vehicle ID | Opportunity ID | Classification |
|---|---|---|---|---|
| `RSA-DEMO` | `demo-customer-000001` | `demo-vehicle-000001` | `opp_e6543f35b8180847ec2cf1a8` | RSA / NEW_ENROLMENT / DUE / ELIGIBLE / OPEN |
| `EW-DEMO` | `demo-customer-000001` | `demo-vehicle-000001` | `opp_e674dd18856e2d8dcdb87f41` | WARRANTY / NEW_ENROLMENT / DUE / ELIGIBLE / OPEN |
| `AMC-DEMO` | `demo-customer-000001` | `demo-vehicle-000001` | `opp_f21224e792aa00724e2bdc37` | MAINTENANCE / NEW_ENROLMENT / DUE / REVIEW_REQUIRED / REVIEW |
| `p02-fa-date` | `demo-customer-000001` | `demo-vehicle-000001` | `opp_36eee522209f4d3b3fe3070d` | FUTURE_ADVICE / REASSESSMENT / UPCOMING / ELIGIBLE / OPEN |
| `p02-fa-mileage` | `demo-customer-000002` | `demo-vehicle-000002` | `opp_251f4bfbc7c7e44abad3e99c` | FUTURE_ADVICE / REASSESSMENT / DUE / ELIGIBLE / OPEN |
| `p02-fa-wrong-part` | `demo-customer-000003` | `demo-vehicle-000003` | `opp_174bb365904a0ba9fd0ea8ed` | FUTURE_ADVICE / REASSESSMENT / NOT_DUE / REVIEW_REQUIRED / REVIEW |
| `p02-fa-cost` | `demo-customer-000004` | `demo-vehicle-000004` | `opp_b5e18a83389e28c01aef389f` | FUTURE_ADVICE / REASSESSMENT / NOT_DUE / ELIGIBLE / MONITORING |
| `p02-amc-bundled-rsa` | `demo-customer-000005` | `demo-vehicle-000005` | `opp_493252d19867726efda27ee4` | MAINTENANCE / RENEWAL / NOT_DUE / ELIGIBLE / MONITORING |
| `p02-fa-fulfilled` | `demo-customer-000005` | `demo-vehicle-000005` | `opp_ce9fcdf9497b0bf6cbd0f309` | FUTURE_ADVICE / REASSESSMENT / NOT_DUE / ELIGIBLE / COMPLETED |
| `RSA-DEMO` | `demo-customer-000006` | `demo-vehicle-000006` | `opp_07631c8cc18bcd0d0d7bcc73` | RSA / NEW_ENROLMENT / DUE / ELIGIBLE / OPEN |
| `p02-amc-rsa-discount` | `demo-customer-000006` | `demo-vehicle-000006` | `opp_4d4dbc58aade2263cf56cafa` | MAINTENANCE / RENEWAL / NOT_DUE / ELIGIBLE / MONITORING |
| `EW-DEMO` | `demo-customer-000006` | `demo-vehicle-000006` | `opp_9bd59c13d26721ce454aef78` | WARRANTY / NEW_ENROLMENT / DUE / INELIGIBLE / SUPPRESSED |
| `p02-fa-stale` | `demo-customer-000006` | `demo-vehicle-000006` | `opp_1c9b17f75f885c3de05091e4` | FUTURE_ADVICE / REASSESSMENT / DUE / REVIEW_REQUIRED / REVIEW |
| `p02-fa-safety-declined` | `demo-customer-000006` | `demo-vehicle-000006` | `opp_91d6057e0510e0733f40b0f8` | FUTURE_ADVICE / REASSESSMENT / DUE / INELIGIBLE / REVIEW |
| `p02-rsa-recovery` | `demo-customer-000007` | `demo-vehicle-000007` | `opp_29d6c803c26b653a2c27f490` | RSA / RECOVERY / OVERDUE / ELIGIBLE / OPEN |
| `p02-fa-stock-flagship` | `demo-customer-000007` | `demo-vehicle-000007` | `opp_408da7588d9a08fd0e43bfa7` | FUTURE_ADVICE / REASSESSMENT / EVENT_READY / ELIGIBLE / OPEN |
| `p02-rsa-unknown` | `demo-customer-000008` | `demo-vehicle-000008` | `opp_73363b8a26d5bb8a867282b1` | RSA / RENEWAL / UNKNOWN / REVIEW_REQUIRED / REVIEW |
| `p02-fa-unknown-severity` | `demo-customer-000010` | `demo-vehicle-000010` | `opp_ac5bdc1000e65771722182f6` | FUTURE_ADVICE / REASSESSMENT / DUE / REVIEW_REQUIRED / REVIEW |
| `p02-rsa-renewal` | `demo-customer-000018` | `demo-vehicle-000018` | `opp_dfda72fd88f0b5d03874895b` | RSA / RENEWAL / UPCOMING / ELIGIBLE / OPEN |
| `p02-rsa-expired-long` | `demo-customer-000029` | `demo-vehicle-000029` | `opp_f3b57f473403f10712165b9e` | RSA / RECOVERY / OVERDUE / INELIGIBLE / SUPPRESSED |
| `p02-fa-previous-owner` | `demo-customer-000040` | `demo-vehicle-000054` | `opp_ec379b34a2729b14f14d4364` | FUTURE_ADVICE / REASSESSMENT / NOT_DUE / REVIEW_REQUIRED / REVIEW |

Parts: `p02-part-brake-model1` (model1/variant1), `p02-part-ev-model2` (model2/variant2), and `p02-part-unrelated`. Stock IDs append `-stock`; all are at the demo outlet. Physical 10, reserved 3, unusable 2, authoritative available 5. No customer reservation is created. In a temporary test database the stock API first removes availability, then restores it and verifies exactly the compatible vehicle regains EVENT_READY; the live seed retains available stock.

## Manual verification in the running app

1. In VS Code's browser or a normal browser, open `http://127.0.0.1:5198/service-autopilot.html` (Service Autopilot). Confirm connected backend/SQLite and AI unavailable; the synthetic date is 2026-12-10.
2. Select All opportunities, Service, Contracts and Future advice. Totals should be 229 / 55 / 165 / 9 respectively with 25 rows per page; switch pages and timing filters, including EVENT_READY. Free/paid service filtering remains available.
3. Select Relationship review. There are 40 unique customer summaries, with priority, evidence, category counts and explicit outreach restrictions. Find customer 000006 for internal safety priority and 000010 for complaint recovery.
4. Search `Synthetic Isha 000007`, open the customer drawer, and inspect both vehicles, independent opportunity evidence, actual contract, advice and relevant outlet parts availability. Advice amounts must remain unknown unless a current verified quotation exists.
5. Find stale advice and previous-owner advice, suppressed beyond-window RSA and discount-only/equivalent cover cases using IDs above. Confirm review/suppressed records are distinct from open requirements.
6. Use Reload to read the database again. Evaluate next batch invokes the existing bounded generation endpoint; no scheduler runs in the background. Avoid editing demo source records unless intentionally testing versions and restoring them through valid domain updates.

Browser click-through was not completed automatically: the browser access host was unavailable, and native Chrome inspection reported a minimized window. No input restriction was bypassed. The actual HTML and proxy API returned HTTP 200, and the real live responses passed the frontend guards.


## P06 - verified outcomes and growth

Use the existing flagship customer `demo-customer-000007`, vehicle `demo-vehicle-000007`, paid `opp_c4f924a269d9c784cbff6930`, RSA `opp_29d6c803c26b653a2c27f490` and brake `opp_408da7588d9a08fd0e43bfa7`. Select actual CRE `demo-cre-2`.

1. Open Today, inspect business date and scoped workload. Open Growth; review snapshot versus period definitions and known/unknown values. Generate insights only by explicit action.
2. Review the established Saturday 2 PM response through Customer360. Independently accept paid service, decline RSA for today and leave brake unmentioned. Explicitly confirm the Saturday 12 December 2026 14:00 appointment/self-drop. Confirm **zero conversions from booking**.
3. In a **separate consistent copy**, advance the synthetic business clock after Saturday 16:00 (the verification script uses Sunday 13 December 09:00 operational time), prepare the flagship paid event and import it through the versioned integration API. The source invoice uses 120000 paise revenue and 45000 paise contribution, coherent opened/completed times, exact cycle/policy/ownership and odometer.
4. Confirm one VERIFIED conversion. Original paid opportunity is COMPLETED; RSA remains DECLINED; brake remains OPEN. Next maintenance is due **2027-03-12 / 15200 km**, anchored to the actual imported source. Repeat the identical event: no extra conversion or revenue.
5. Growth [2026-12-01,2026-12-14) reports one verified fulfilment, 120000/45000 paise. Open filtered conversion evidence and funnel flags; reconcile counts across pages. Estimates remain independent.
6. For explicit verified corrections/reversals, submit a new supported event with the same source entity, a higher source version, expected conversion version and evidence. Never edit/delete the original event. Already attributed invoices require review, not duplicate attribution.

Commands from repository root: `node backend/service-autopilot/scripts/verify-p06-migration.mjs` verifies migration on a populated copy; `node backend/service-autopilot/scripts/verify-p06-flagship.mjs` runs the HTTP-backed deterministic flagship on a copy; append `--live-ai` only when the server credential is configured and synthetic evidence transmission to api.anthropic.com is authorized. The script never imports into the live demo database. Prior migrations and user work remain preserved.

The current synthetic business date is intentionally independent of the wall clock. To change it manually, use existing server DEMO_BUSINESS_DATE configuration and restart; persisted operationalTime is controlled by the existing validated calendar configuration API. Do not reset the demo database. Browser presentation acceptance belongs to mandatory P06.1, including both React entries, top-level navigation, compact layouts, theme loading and recoverable business errors.
