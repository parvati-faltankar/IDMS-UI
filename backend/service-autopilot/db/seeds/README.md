# Explicit synthetic seed

`npm run seed --prefix backend/service-autopilot` invokes `src/seeds/functionalSeed.ts` after build/migration.
It writes 40 customers and 55 vehicles using a fixed configurable synthetic business date, initially 2026-12-10 in Asia/Kolkata.
It is not called by server startup. A seed ledger prevents subsequent runs from overwriting changes.
All names, contacts, addresses, vehicles and policies are synthetic. Demo contact identifiers are non-callable; emails use `.invalid`.

`npm run benchmark:generate --prefix backend/service-autopilot -- 10000` (or `100000`) creates a new, separate benchmark database and refuses an existing benchmark file. These are generators, not performance claims.
