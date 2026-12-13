# Service Autopilot foundation — P00.1

Implemented 11 December 2026. This is an isolated technical foundation, not a CRM business implementation.

## Architecture and ownership

```text
Existing index.html#/service-autopilot     Independent service-autopilot.html#/service-autopilot
                   \                       /
                    ServiceAutopilotPage
                    existing React shell, header, theme, localization and drawer
                                |
                    /api/service-autopilot/v1
                                |
                    Express backend (localhost:4317)
                                |
                    Node 22 node:sqlite → persistent SQLite file
```

The integrated route uses the existing providers and HashRouter. The independent entry mounts those same provider components and a separate instance of the existing router for that entry; it does not introduce another framework or design system. It avoids importing the old application route tree. Both entry points use the same Service Autopilot page and API client.

The isolated TypeScript configurations start from the standalone entry and follow its complete imported source graph, including the real shell, header, drawer, notification provider and shared contracts. They enable strict checking and check imported library declarations (`skipLibCheck: false`). The Vite configuration builds an actual production artifact from this entry; dev-server startup is not used as evidence of a production build. Tests and Vite configuration also have explicit type-checks.

The backend owns its package manifest, npm lockfile, local dependencies, TypeScript compilation, validation, migrations, database and tests. The shared contracts package has no third-party runtime dependencies; it supplies DTOs, an API prefix and response guards to both sides. Backend installation links that local package, and backend build compiles it before the server.

For a Product Team explanation: the browser displays live connection information and retrieves the application identity from an API. Express receives and validates requests, and SQLite persists the identity on disk. The frontend owns presentation; the backend owns storage and validation; shared contracts describe the messages between them. The restart verification proves the saved identity survives a backend process restart. Existing dealership screens remain separate. AI is explicitly unavailable: no model, business reasoning or CRM workflow is being simulated. The foundation provides the technical boundaries on which those features can later be built and tested.

## Start from the repository root

The installed/tested runtime is Node **22.23.2**, npm **10.9.8**. The backend currently pins the supported runtime to Node >=22.23.2 and <23 because its SQLite interface was verified on that line.

For a fresh checkout with the existing root frontend dependencies already available:

```powershell
npm ci --prefix backend/service-autopilot --ignore-scripts --no-audit --no-fund
npm run build --prefix backend/service-autopilot
npm run migrate --prefix backend/service-autopilot
```

The `npm ci` command is the reproducible setup instruction, not an additional installation performed during verification. Initial installation actually used `npm install --ignore-scripts --no-audit --no-fund` in the backend directory and generated its lockfile. Root dependencies were not reinstalled or upgraded.

Terminal 1:

```powershell
npm start --prefix backend/service-autopilot
```

Terminal 2:

```powershell
npm run service-autopilot:dev -- --host 127.0.0.1 --port 5197 --strictPort
```

Open:

- Independent entry: `http://127.0.0.1:5197/service-autopilot.html#/service-autopilot`
- Integrated route: `http://127.0.0.1:5197/index.html#/service-autopilot`

`npm run dev` also retains the existing application and now has the same narrow API proxy. Both Vite configurations proxy only `/api/service-autopilot` to `http://127.0.0.1:4317`. Backend services bind to loopback by default; non-loopback backend binding is rejected. If the backend port is intentionally changed, update the proxy target as part of that configuration change.

No `.env` file is required. `backend/service-autopilot/.env.example` documents safe defaults. Optional `.env` files and SQLite runtime artifacts are ignored. Node's `--env-file-if-exists` reads only the new backend's optional configuration when invoked through its npm scripts. No existing environment secret file was opened during this task.

## API and persistence

| Endpoint | Behavior |
|---|---|
| `GET /api/service-autopilot/v1/health` | Queries the actual database and metadata schema. HTTP 200 when connected; HTTP 503 when degraded. Returns backend status/version, database state, migration version, foreign-key state, journal mode, AI state and timestamp. |
| `GET /api/service-autopilot/v1/metadata` | Reads the persisted application identity and timestamps. |
| `PUT /api/service-autopilot/v1/metadata` | Validates JSON `{ "displayName": "..." }` with Zod; trims, limits to 1–100 characters and rejects unknown properties. Updates only application metadata. |

Errors have `error.code`, `message` and `requestId`; request-validation failures include field issues. Malformed JSON, unsupported content type, oversized input, unknown endpoints and internal failures have structured responses. Internal stack traces and database paths are not returned to the browser. JSON requests are limited to 16 KB. Responses are not cached. No authentication is implemented in this local foundation.

Default database: `backend/service-autopilot/var/service-autopilot.sqlite`. Relative database paths resolve from the backend package, independent of the caller's working directory. SQLite uses foreign keys, WAL, a 5-second busy timeout and synchronous NORMAL. Node prints an experimental SQLite warning on the verified Node version; it has not been hidden.

`db/migrations/001_application_metadata.sql` creates one strict metadata table. The migration runner maintains a version/checksum ledger, rejects duplicate versions and changed applied migrations, and applies each migration in a transaction. `db/seeds/001_application_metadata.sql` inserts the synthetic application identity only if it does not exist, preserving updates on restart. There are no customer, service, contract or opportunity tables.

```powershell
npm run db:smoke --prefix backend/service-autopilot
npm run verify:persistence --prefix backend/service-autopilot
```

The first smoke test writes/reads metadata, reopens SQLite and verifies the write persisted. The second refuses an occupied backend port, launches an owned Express process, writes a unique synthetic marker through the API, restarts the process and verifies the same marker through the API. Both restore the original display name; `updatedAt` legitimately changes. Do not run these checks against a future customer database or concurrently with editing application metadata. The restart script must run while the ordinary backend is stopped.

## Build and test commands

```powershell
npm run typecheck --prefix backend/service-autopilot
npm run build --prefix backend/service-autopilot
npm test --prefix backend/service-autopilot
npm run service-autopilot:typecheck
npm run service-autopilot:build
npm run service-autopilot:test
```

Backend output: `backend/service-autopilot/dist/`. Contract output: `packages/service-autopilot-contracts/dist/`. Frontend output: `dist/service-autopilot/`, with `service-autopilot.html` and its assets. Outputs are ignored by Git. Serve that directory as the root of the independent frontend and route API traffic to Express; the Vite development proxy is not a production deployment setup.

The isolated artifact contains only the new entry, not the old application. Existing-module navigation from that entry redirects to `./index.html#<existing-route>`. Those destinations require the existing application to be hosted alongside it; the current whole-project build remains blocked. In development Vite serves `index.html` as before. Registering the integrated route does not repair the old production build.

## Navigation and reuse

The default Services menu contains Service Autopilot with an explicit route and correct Services context. For a saved menu without that item, the sidebar adds a separate fallback button in memory; it does not replace, republish or rewrite the saved menu. No existing route or home destination was removed. Module state stays in the new page rather than adding CRM state to App.

The screen uses `AppShell`, `TransactionCatalogueHeader`, `AppDrawer`, existing providers and design tokens. The details drawer exposes real persisted timestamps, localized with the existing locale, and actual database configuration. Technical readiness labels are currently English; full business localization is future work. The inherited header/notifications continue to use their existing demo behavior and are not CRM capabilities.

## AI boundary

The server status boundary returns `provider: anthropic`, `state: unavailable`, and an explicit not-configured reason. Contracts distinguish unavailable, test and live modes. Only unavailable is implemented; unsupported `AI_PROVIDER` modes fail configuration validation. No Anthropic SDK, model call, hardcoded business response, ElevenLabs capability or browser credential was added. A future key must remain server-side, never under a `VITE_` variable. Providing the key alone will not turn this foundation into a live provider.

See [STATUS.md](STATUS.md) for observed verification results and limitations, and [DECISIONS.md](DECISIONS.md) for scope and implementation choices.
