# Synthetic contract rules - P02

These are explicit fictional configurations, not OEM terms. Evaluator: `evaluateContracts` in `domain/commercialEngine.ts`; products: `demoProducts` in `seeds/commercialSeed.ts`. The selected business date is 2026-12-10 Asia/Kolkata. Purchase age requires a verified vehicle/purchase date.

| Parameter | RSA-DEMO | EW-DEMO | AMC-DEMO |
|---|---|---|---|
| Family | RSA | WARRANTY | MAINTENANCE |
| Inclusive age days | 0-1095 | 0-365 | 0-1825 |
| Purchase window, new sale | Through day 1095 | Through day 180 | Through day 1825 |
| Inclusive mileage maximum | Not required | 20,000 km | 100,000 km |
| Tenure stored | 365 days | 730 days | 365 days |
| Renewal | Enabled, 0-30 days before expiry | Disabled | Enabled, 0-30 days |
| Post-expiry recovery | Enabled, days 1-30 | Disabled | Disabled |
| Transferability | Explicit verified transfer | No | Explicit verified transfer |
| Maintenance compliance | None | None | Latest relevant verified qualifying service within 180 days |
| Verified synthetic price | 49,900 paise (INR 499) | 999,900 paise (INR 9,999) | 699,900 paise (INR 6,999) |
| Contribution | null | 200,000 paise | null |
| Components | Equivalent RSA coverage | Limited component warranty; 20,000,000 paise benefit cap | Three maintenance benefits |

All apply to demo-oem/models 1 and 2, effective from 2020-01-01; product version 1. No taxes, policy issuance, claim adjudication, automatic end-date generation, benefit redemption or real OEM compliance is implemented. Unsupported complex conditions return review, never assumed eligibility. Applicability/mileage/purchase-window/compliance are evaluated separately for EW/AMC and tested; those names do not imply full real product support.

Validity is inclusive through `validThrough`. At expiry day: DUE renewal. At +1 through +30 days after expiry: OVERDUE recovery. Day 31 after expiry is suppressed and retains RECOVERY/TERM identity. Day 31 before expiry is monitoring; day 30 through day 1 is UPCOMING renewal. A display label of EXPIRED cannot override verified active dates.

New enrolment requires applicable terms and a latest explicit verified `none` coverage check. Unknown/conflicting coverage or missing activation evidence requires review. An active contract's actual equivalent coverage components prevent redundant sale across products. A discount component conveys no coverage. Verified cancellation requires explicit review rather than automatic new-sale relabeling. Expired terms remain attached to their original cycle; a changed product version does not create another business identity.

The maximum age 1095 is inclusive, including renewal/recovery eligibility. Known ineligibility is not erased by missing evidence. Odometers must be verified and at most 30 days old; unresolved reset evidence produces review. Active coverage transferred from a different customer requires product transferability plus verified target/date/evidence. Nontransferable old-owner cover is not silently attributed to the new owner.

A verified matching activated contract closes its preceding enrolment (or explicitly replaced term) without completing other categories. Actual contract amounts/transaction references stay source facts; estimates come only from verified current product prices and basis. Unknown contribution stays null. The API stores evidence; it does not issue a policy or take payment.

Optional new-sale promotion is restricted while a complaint remains unresolved. Actual business eligibility stays distinct from contact permission; summary engagement prioritizes complaint recovery. There is no automatic solicitation.
