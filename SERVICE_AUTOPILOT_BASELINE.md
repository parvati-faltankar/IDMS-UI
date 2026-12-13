# Service Autopilot repository baseline — P00

Date: 11 December 2026 (Asia/Calcutta). Repository: `D:\iDMS-UI\IDMS-UI`.
Branch: `IDMS-ANKIT`. HEAD: `5d3ba7a`.

## Recommendation: CONDITIONAL GO

Continue hackathon development as an isolated Service Autopilot CRM module in this repository, with its own Express/SQLite backend and server-side Anthropic integration. The existing React shell and presentation components offer useful reuse, the installed Node runtime meets the inspected dependency requirements, and the Vite frontend server starts successfully.

This is **not a green production baseline**. The existing build fails with **113 TypeScript diagnostics across 45 files**, and the existing application tests have **14 failures and 711 passes**. There are confirmed Storybook peer conflicts. No source-backed backend, SQLite persistence or Anthropic runtime is supplied. HTTP startup succeeded; browser rendering and complete user flows were not verified.

Conditions for proceeding:

1. Preserve the current working tree and agree which existing failures must be resolved before a release. New module isolation will not bypass the root build's checking of existing modules.
2. Keep CRM state, API calls, contracts and persistence separate from existing fixture/browser stores. Reuse presentation through adapters.
3. Give the backend its own manifest, configuration, tests, migrations and database ownership. Plan dependency selection explicitly; existing ignored `backend/node_modules` is not a reproducible backend.
4. Attribute new failures against this report. Recheck routing, shared components and the existing test failures after integration.
5. Keep Anthropic access server-side. The API key is expected on **12 December 2026**; live AI verification is deferred until then. Deterministic synthetic fixtures/provider stubs can support later development, but are not evidence of working agentic AI.

The previous assessment recommended a separate application (Option C). The user has now chosen an isolated module in this repository (Option B). This report evaluates that direction; it does not change the project architecture or implement anything.

## Scope and preservation

Read `AGENTS.md` and `EXISTING_PROJECT_ASSESSMENT.md`, plus targeted configuration, routing, component and test source. Instruction discovery found the root `AGENTS.md`; no additional applicable file was found in the searched source tree or at `D:\AGENTS.md` / `D:\iDMS-UI\AGENTS.md`.

The P00 request explicitly authorized build, test and frontend-start checks, satisfying the repository's requirement for explicit authorization of those commands. No application source, dependency manifests, lockfiles or configuration was changed. No reset, discard, checkout, staging, commit, installation or upgrade was performed. No live customer systems, customer databases, browser profiles or secret files were intentionally accessed; no secret values were requested or printed. Existing test fixtures were exercised.

The only persistent project deliverable is this report. Verification logs and file-hash records were written under `%TEMP%\service-autopilot-p00-baseline`. Vite/Vitest can update ignored dependency caches under `node_modules`; these are verification side effects, not source changes. Existing `dist` and `storybook-static` output was not replaced.

Before execution, SHA-256 hashes were recorded for **1,458 existing tracked and non-ignored untracked files**. After build, tests and startup, **zero file-content differences** were found. TypeScript's two existing `.tsbuildinfo` files were saved in memory and restored byte-for-byte in a `finally` block. Git status still matched the initial status before creating this report. Hashes do not cover all ignored dependency/cache contents.

### Initial working tree

Thirteen tracked files had unstaged modifications; no staged modifications were reported. `git diff --stat` reported **106 insertions and 21 deletions**. Git emitted LF-to-CRLF warnings for several existing files; no normalization was performed.

```text
 M docs/component-contracts.md
 M docs/main-header-frd.md
 M src/components/app/AppDrawer.tsx
 M src/components/common/AppSidebar.tsx
 M src/components/common/AppTopHeader.tsx
 M src/components/common/appShellShared.ts
 M src/localization/i18nConfig.ts
 M src/main.tsx
 M src/routes/listRoutes.tsx
 M src/routes/routeConfig.ts
 M src/routes/routeScreens.ts
 M src/utils/catalogueViewModes.ts
 M src/utils/menuBuilderNavigation.ts
?? EXISTING_PROJECT_ASSESSMENT.md
?? docs/notification-drawer.md
?? src/features/notifications/
?? src/pages/booking/
```

The complete initial untracked file inventory appears in the appendix. Booking and notification work is part of this working-tree baseline, not guaranteed to exist in a clean checkout. Several proposed integration files already contain user changes and must be edited additively in a later phase.

## Tools, scripts and dependency availability

| Check | Actual result |
|---|---|
| `node --version` | `v22.23.2` |
| `npm --version` | `10.9.8` |
| `git --version` | `git version 2.55.0.windows.4` |
| `npm ls --depth=0` | Exit 0; all declared top-level packages present; eight extraneous packages reported |
| `npm ls vite @storybook/test --all` | Exit 1, `ELSPROBLEMS`; invalid peer relationships confirmed |

Installed versions: React/React DOM `19.2.5`, React Router DOM `7.14.2`, MUI `9.0.0`, Emotion React `11.14.0`, Emotion Styled `11.14.1`, Recharts `3.8.1`, TypeScript `6.0.2`, Vite `8.0.8`, React Vite plugin `6.0.1`, Vitest `4.1.5`, Tailwind `4.2.2`, ESLint `9.39.4`. Storybook core and React integrations are `8.6.18`, top-level Storybook test is `8.6.15`, and addons resolve to `8.6.14`.

Extraneous top-level dependencies: `@emnapi/core`, `@emnapi/runtime`, `@emnapi/wasi-threads`, `@napi-rs/wasm-runtime`, `@tybys/wasm-util`, `framer-motion`, `motion-dom`, `motion-utils`. These were not removed. Presence alone does not establish a runtime conflict.

### Existing package scripts

| Script | Command |
|---|---|
| `dev` | `vite` |
| `build` | `tsc -b && vite build` |
| `test` | `vitest run` |
| `lint` | `eslint .` |
| `preview` | `vite preview` |
| `storybook` | `storybook dev -p 6006` |
| `build-storybook` | `storybook build` |
| `ui:empty-check` | `node scripts/check-empty-files.js` |
| `ui:help-check` | `node scripts/check-help-topics.js` |
| `ui:stories-check` | `node scripts/check-stories.js` |
| `ui:contracts-check` | `node scripts/check-component-contracts.js` |
| `ui:future-check` | `node scripts/check-future-feature-standard.js` |
| `ui:audit`, `ui:governance` | `node scripts/ui-audit.js` |
| `check-ui` | `npm run ui:audit` |

No root backend start, migration or AI verification script exists. Root package uses ESM and has no `engines` or `packageManager` pin. Application TypeScript excludes `.test.ts` / `.test.tsx` files, but includes story files under `src`.

### Compatibility findings

- Installed Vite and React plugin require Node `^20.19.0 || >=22.12.0`; **Node 22.23.2 satisfies this**. Plugin React supports Vite 8. Vitest supports Node 22 and Vite 8. React Router requires Node >=20; TypeScript requires >=14.17; MUI requires >=14. Installed React/React DOM versions match.
- A local `semver` check evaluated **262 lockfile Node-engine declarations whose package paths exist locally**, finding zero incompatible declarations for this Node version. This is a local lockfile-based compatibility check, not certification of every binary or deployment platform. Major installed package manifests were also inspected directly.
- **Existing peer conflict:** `@storybook/react-vite@8.6.18` and `@storybook/builder-vite@8.6.18` support Vite 4–6, while installed Vite is 8.0.8. The docgen TypeScript plugin also declares support only through Vite 6.
- **Existing peer conflict:** Storybook React integrations require `@storybook/test@8.6.18`, but top-level installed version is `8.6.15`; addon-interactions has a separate `8.6.14` copy. Storybook execution was not tested.
- `lucide-react`, `clsx` and `tailwind-merge` are application imports declared as dev dependencies. Frontend build environments must include dev dependencies. `@types/node@24.12.2` exceeds runtime major 22: no current Node-engine blocker was found, but future backend code must avoid assuming all Node 24 APIs exist.
- `backend/` contains only ignored dependency artifacts. `backend/node_modules/express` is `5.2.1`; root Express is absent. Neither checked dependency tree contains `better-sqlite3`, `sqlite3` or `@anthropic-ai/sdk`. This does not assess every possible SQLite interface; a driver/runtime choice and reproducible backend dependencies remain future work.
- No packages were installed, upgraded or audited against external vulnerability databases. No vulnerability or current advisory conclusion is made.

## Execution results

### Build: FAILED before bundling

Executed:

```powershell
npm run build -- --outDir (Join-Path $verificationDir 'dist')
```

Here `$verificationDir` was `%TEMP%\service-autopilot-p00-baseline`. npm expanded the command to `tsc -b && vite build --outDir <temporary-directory>`. The output-directory override protected existing build output; it did not relax type checking. The actual npm build exit code was **2**. The surrounding preservation wrapper completed successfully, so its outer shell exit must not be mistaken for build success.

`tsc -b` reported **113 diagnostics across 45 files**, so `vite build` did not execute. Production bundling and preview therefore remain unverified. No bypass build was used.

| Diagnostic | Count | Meaning in this baseline |
|---|---:|---|
| TS6133 | 53 | Unused declarations/parameters |
| TS6196 | 2 | Unused types |
| TS2322 | 26 | Incompatible props, status/step values and style types |
| TS7006 | 19 | Implicit parameter types in warehouse pages |
| TS2783 | 2 | Duplicate object properties |
| TS2367 | 2 | Comparisons between non-overlapping types |
| TS2614 | 2 | Invalid named `MasterFilterDrawer` imports |
| TS2304 | 2 | Undefined `requirementDate` |
| TS2820 | 2 | Parts invoice active leaf absent from the shared union |
| TS2741 | 1 | Missing `resourceRole` help entry |
| TS2339 | 1 | `.length` on `never` |
| TS2345 | 1 | Unsupported value passed to a class-name helper |

Material examples:

- `src/components/app/AppDialog.tsx:68`: `disableEscapeKeyDown` is not accepted by installed MUI `DialogProps`.
- `src/components/common/EnterpriseFilterDialog.tsx:239`: incompatible `SxProps` composition.
- Warehouse audit and locations pages import a named `MasterFilterDrawer`, while the module exposes a default export.
- `src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx:609` and `src/pages/job-card/JobCardCatalogueView.tsx:709` reference undefined `requirementDate` when the item is approved. This is also a source-established runtime risk on that code path, not an observed browser exception.
- Many admin forms supply widened string step/status values incompatible with shared component contracts.
- Appointment catalogue itself has an unused `cn` import. Its presentation is reusable, but it is not part of a clean passing build today.

The appendix lists every emitted TypeScript diagnostic header with its location and message. These failures existed in the inspected working tree before Service Autopilot implementation. A clean-HEAD comparison was not run, so this report does not attribute them to committed code versus existing user modifications.

### Tests: 711 PASSED, 14 FAILED

Executed the existing script with a source filter and two workers:

```powershell
npm test -- src --maxWorkers=2
```

The first sandboxed attempt exited **1** before collecting tests: Vite configuration loading failed with `spawn EPERM`. An approved unrestricted retry of the same command ran successfully as a test process and exited **1** because of test failures:

- **49 files:** 41 passed, 8 failed.
- **725 tests:** 711 passed, 14 failed.
- Reported duration: **27.67 seconds**.

| Existing failing file under `src/` | Failed tests | Observed failure |
|---|---:|---|
| `localization/localizationServices.test.ts` | 1 | Expected English fallback `Save`, received an Arabic translation |
| `print-builder/service.test.ts` | 4 | `window is not defined` in `beforeEach` under the default Node environment |
| `utils/menuBuilderUtils.test.ts` | 2 | Canonical menu validation expectation fails; reordered first section is Approval Studio rather than Sales |
| `features/ai-document/intentParser.test.ts` | 1 | `new po` returns `unknown` instead of `create_purchase_order` |
| `ui-studio/builder/builderShell.test.tsx` | 2 | Missing expected `Add Section` markup; undefined `componentsWithIssues` used with `.has` |
| `admin/masters/warehouse-master/tests/CapacityGovernance.test.ts` | 1 | Expected capacity activation issue not found |
| `admin/masters/warehouse-master/tests/WarehouseListPage.test.tsx` | 2 | `buildSummaryCounts is not a function` |
| `admin/masters/warehouse-master/tests/WarehouseLocationsPage.test.tsx` | 1 | Undefined `template.levels` used with `.find` |

All source test files were included, including the existing untracked booking/notification tests. No source files were changed to make tests pass. The environment/fixture/expectation failures remain part of the current baseline; their root causes were not repaired or conclusively assigned.

The unfiltered `npm test` was intentionally not run: `idms-ui-experience-starter-kit/tests/visual/admin-dashboard.spec.ts` imports Playwright and calls a screenshot assertion. It was inspected statically and excluded from this Node-only test run. No Playwright, browser tests, screenshot tools or Storybook were executed.

### Frontend startup: server PASS; browser behavior UNVERIFIED

Executed the installed CLI corresponding to the existing `dev: vite` script:

```powershell
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5187 --strictPort --clearScreen false
```

PowerShell started it with `Start-Process -WindowStyle Hidden`, redirected logs into the temporary verification directory, and stopped that specific process in `finally`. This was a direct equivalent CLI invocation, not an `npm run dev` invocation. The sandbox attempt failed during config loading with `spawn EPERM`; the approved unrestricted retry succeeded:

| Local HTTP request (`Invoke-WebRequest -UseBasicParsing`) | Result |
|---|---|
| `http://127.0.0.1:5187/` | 200; HTML contains root element |
| `/src/main.tsx` | 200 |
| `/src/App.tsx` | 200 |
| `/src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx` | 200 |

Vite reported **ready in 795 ms** and dependency scanning/bundling activity. The temporary Vite process was stopped, and the subsequent listener check found no listener on port 5187. No existing server was stopped or reused.

HTTP responses verify local server startup and transformation of the requested modules. They do not execute React, recursively validate every lazy route, inspect browser console errors or establish successful default-page rendering. Existing runtime risks above remain unresolved. No backend endpoints, real data operations, appointment persistence or Anthropic calls were attempted.

## UI reuse within the existing frontend

These are source-based reuse judgments supported by the server check and existing source tests, not visual acceptance results.

| Asset | Evidence | Reuse judgment and boundary |
|---|---|---|
| Application shell | `src/components/common/AppShell.tsx`, `AppSidebar.tsx`, `AppTopHeader.tsx`, `appShellShared.ts` | Reuse with small additive navigation changes. Existing responsive shell wraps children and owns desktop/mobile navigation. Keep existing providers. Several files contain user work. |
| Grid | `src/components/common/CommonDataGrid.tsx`, `dataGridTypes.ts`, `MasterDataTable.tsx` | Reuse visual grid for bounded CRM results, typed columns, selection and sorting. Supply module-owned data/query adapters and a unique `gridId`. `filteredRows = rows` means stored filter metadata does not itself filter data. Server pagination/aggregates require new module logic; large-scale CRM is not available as-is. |
| Dashboard cards/charts | `src/components/common/CatalogueInsightCards.tsx`, `DataGridChartDrawer.tsx` | Cards are controlled by item values, tone and selection callbacks: no major presentation rewrite needed. Provide CRM metrics from the new API. Charts over supplied rows must not be mistaken for complete server aggregates. |
| Drawers | `src/components/app/AppDrawer.tsx`, `src/components/common/SideDrawer.tsx`, `src/experience/components/SmartDrawer/` | Reuse with CRM content and callbacks. AppDrawer exposes controlled open/close, width, focus restoration and theme styles. Neighboring AppDialog/filter style build errors make blanket compatibility claims unsafe. Verify focus, stacking and mobile sizing later. |
| Theme | `src/theme/ThemeProvider.tsx`, `materialTheme.ts`, `themeRegistry.ts`, existing global styles | Reuse the already-mounted theme/localization infrastructure, CSS tokens and MUI context. Scope new CSS to the feature. Avoid copying or refactoring the large global stylesheet. Visual/RTL/dark-mode checks remain pending. |
| Appointments | `src/pages/appointment/AppointmentBoard.tsx`, `AppointmentTimeline.tsx`, intake/reschedule/cancel dialogs, `src/components/common/AppointmentPreviewDrawer.tsx` | Reuse presentation via DTO/action adapters. Catalogue mutations currently change local state; availability is decorative/hash-derived and capacity is placeholder configuration. Durable booking, slot validation and atomic capacity require new backend logic. This is substantial business-layer work, not a reason to rewrite the visual components. |

The shell is mounted by feature pages rather than globally enclosing every route. A new CRM page must render `AppShell` itself or use a module-local layout that does so. No second HashRouter or duplicate theme/provider stack is required.

## Exact recommended locations — future work only

None of these paths was created during P00; all four proposed top-level module locations were absent when checked.

| Concern | Recommended repository location |
|---|---|
| Frontend module entry | `src/features/service-autopilot/ServiceAutopilotPage.tsx` |
| Frontend components/pages | `src/features/service-autopilot/components/`, `pages/` |
| Frontend API/hooks/state | `src/features/service-autopilot/api/`, `hooks/`, `state/` |
| Feature styles | `src/features/service-autopilot/serviceAutopilot.css` |
| Independent backend package | `backend/service-autopilot/package.json`, own `tsconfig.json` and later own lockfile |
| Express entry/application | `backend/service-autopilot/src/server.ts`, `src/app.ts` |
| CRM services/API/storage | `backend/service-autopilot/src/routes/`, `services/`, `repositories/` |
| Anthropic adapter and agent tools | `backend/service-autopilot/src/ai/anthropicProvider.ts`, `src/ai/tools/` |
| SQLite SQL migrations | `backend/service-autopilot/db/migrations/` (numbered SQL files) |
| Synthetic seed definitions | `backend/service-autopilot/db/seeds/` |
| Local SQLite runtime file | `backend/service-autopilot/var/service-autopilot.sqlite` (ignore this directory and SQLite WAL/SHM artifacts before first use) |
| Shared API DTOs/tool contracts | `packages/service-autopilot-contracts/src/index.ts`, split domain files alongside it |
| Frontend unit/component tests | Colocated `src/features/service-autopilot/**/*.test.ts(x)` to fit current Vitest source selection |
| Backend unit/API/database tests | `backend/service-autopilot/tests/` with explicit backend-only test selection and temporary databases |
| Contract tests | `packages/service-autopilot-contracts/tests/` |
| Later synthetic integration scenarios | `tests/service-autopilot/` with explicit runner/config selection |

Keep shared contracts browser-safe and free of Express, SQLite or Anthropic runtime imports. Initially consume their source through explicit relative imports if configuration permits; a workspace/alias change is not required merely to add a frontend route. Later packaging must be verified rather than assumed. Give backend and root test commands explicit discovery boundaries before backend tests are introduced; unfiltered root Vitest can otherwise discover unrelated tests.

Use a separate backend port and the API namespace `/api/service-autopilot/v1`. A future narrow Vite proxy for `/api/service-autopilot` can preserve existing API paths and avoid redirecting existing engine clients. `vite.config.ts` currently has only the React plugin and no API proxy. Production API routing requires its own deployment decision; Vite's dev proxy is not a production backend.

The database and API are new work. Do not read existing browser customer stores as authoritative CRM persistence. Use synthetic records until an explicit integration scope is approved. Provider credentials belong only in the independent backend process configuration, never in `VITE_*` variables or shared contracts. No key is needed for the baseline or future deterministic tests.

## Smallest route integration — not implemented

For a directly accessible route `#/service-autopilot`, the smallest integration following current conventions is:

1. Create the module entry above with its own state and an `AppShell` wrapper using existing providers.
2. Add `serviceAutopilot: '/service-autopilot'` in `src/routes/routeConfig.ts`.
3. Add a lazy screen export in `src/routes/routeScreens.ts`.
4. Add one `<Route>` in `src/routes/listRoutes.tsx`. Keep module state inside the feature so `App.tsx` and `routeTypes.ts` do not need new CRM filter props.

For discoverable sidebar navigation and correct highlighting, add these small changes:

- `src/components/common/appShellShared.ts`: add `'service-autopilot'` to `ActiveLeaf` and a Services menu leaf with explicit `route: '/service-autopilot'`.
- `src/utils/menuBuilderNavigation.ts`: add its canonical route mapping so defaults/published-menu behavior recognize it.
- `src/components/common/AppSidebar.tsx`: include the key in the Services active-section checks. Its existing `item.route` handling already performs navigation; a new callback chain is unnecessary.
- `src/components/common/AppTopHeader.tsx`: include the key in its Services title/context condition so it does not fall through to an unrelated heading.

Persisted customized menus may not automatically show a new default leaf; review menu-builder merging/publishing behavior without overwriting saved user menus. A translated label may need localization additions when localization is included in the implementation scope. Existing routes, aliases, default home route and providers can remain as they are. No database, SDK or backend change is necessary merely to register the frontend route; connecting it to CRM functionality is a later task.

## Existing failures versus new risks

| Classification | Evidence/implication |
|---|---|
| Existing build failure | 113 diagnostics from the current tree; blocks the existing production build even if the CRM module is isolated |
| Existing test failures | 14 failures across 8 files; compare future runs against these exact failures |
| Existing dependency conflicts | npm peer validation rejects the Storybook/Vite and Storybook test combinations |
| Execution-environment limitation | Sandboxed Node child processes return `EPERM`; unrestricted tests/startup work. This is not evidence of an application defect |
| Existing functionality gap | No source-backed backend/SQLite/LLM integration; browser/demo persistence does not provide these capabilities |
| Existing runtime risk | Undefined approved-item `requirementDate`, warehouse export issues and UI Studio helper crashes; browser reachability not established |
| New integration risk | Shared global CSS, installed package graph and root type checking remain coupled despite module folders |
| New data/AI risk | Durable identity, transaction handling, validated tool actions and provider behavior need new backend implementation and tests |
| Credential timing | Live Anthropic verification waits for the expected key tomorrow; not a blocker to repository organization and synthetic development |

No Service Autopilot implementation exists from this phase, so no new feature-induced build/test failures were introduced or claimed.

## Command record and verification limits

Principal commands and their actual outcomes are documented above. Additional commands actually used:

- `Get-Location`; `git status --short`; `git status --porcelain=v1 -uall`; `git branch --show-current`; `git rev-parse --short HEAD`; `git diff --stat`; `git ls-files --others --exclude-standard`; `git ls-files --cached --others --exclude-standard`: inspected location, branch, changes and file inventories successfully.
- `rg --files` with bounded filename/glob filters, then `rg --files --hidden -g AGENTS.md` with dependency/output/profile exclusions: instructions, configuration, reusable UI and test discovery. The first broad filename inventory also returned profile/output filenames; their contents were not opened.
- `rg -n` over test files for process/network/write operations, and over shell/grid files for navigation and filtering: targeted static inspection. No direct filesystem writes, process launches or external fetch calls were found by that bounded test-source search; it was not a transitive security audit.
- `Get-Content` / `Select-Object` read the assessment and instructions, package/Vite/TypeScript configuration, `.gitignore`, route files, App, shell/sidebar/header/shared navigation, grid types, cards, AppDrawer, ThemeProvider and the excluded visual test. `Get-ChildItem` inspected root directories and lockfile names.
- Inline `node --input-type=module` scripts read installed package metadata, lockfile engine requirements, backend dependency availability and proposed path existence. Local installed `semver` was used; no network access or package download.
- One initial Node metadata/hash helper failed with `spawnSync git EPERM` before recording hashes. It was replaced by PowerShell Git/hash commands; this was a tooling restriction, not a repository failure.
- `New-Item`, `Set-Content`, `Get-FileHash` and JSON conversion created temporary preservation records; byte-array read/write saved/restored TypeScript caches around the build. The conditional cache-removal branch was not needed because both files already existed.
- Build/test output was redirected to temporary logs and read back. `Select-String` and `Group-Object` counted build diagnostics. Test/startup commands each had one sandbox attempt and one approved unrestricted retry. The build was run once; source tests were run once to completion.
- `Start-Process -WindowStyle Hidden`, bounded readiness polling with `Start-Sleep -Milliseconds 500`, `Invoke-WebRequest` and `Stop-Process` performed the localhost-only startup check. `Get-NetTCPConnection -LocalPort 5187 -State Listen -ErrorAction SilentlyContinue` subsequently found no listener; its no-match result made that compound inspection command exit nonzero, not a new runtime failure.
- The peer inspection command also reported inability to write npm's cache log in the sandbox. The separately reported `ELSPROBLEMS` peer conflicts are still concrete results.
- `apply_patch` created this report; a final inline Node helper appended the diagnostic/untracked inventories from the preserved logs and checked file hashes/status.

Intentionally not run: package installation/upgrades, source fixes, unfiltered root `npm test`, a second/bypass build, production preview (no successful fresh build), lint/full formatting, UI governance audits, Storybook, browser automation, screenshots, migrations, seed execution, database queries, external API calls and dependency vulnerability audits. No backend or AI command was available to verify.

### Manual verification in VS Code

1. Open Source Control and confirm the initial 13 modified files and existing untracked work remain, with this report as the only newly added deliverable.
2. Open the cited build-error locations and inspect component prop/export contracts. Inspect both undefined `requirementDate` references and their approved-item condition.
3. In an ordinary terminal, reproduce `npm test -- src --maxWorkers=2` and compare the 8 failing files above. This run does not require an Anthropic key.
4. If a visual check is desired, run `npm run dev -- --host 127.0.0.1 --port 5187 --strictPort`, open the local URL in a fresh browser profile using synthetic/demo data, and check default-route rendering, Services navigation, cards, grid, drawers, theme and appointment screens. Stop it afterward. This manual browser validation remains outstanding.
5. Review the proposed feature/backend/contract locations before implementation. No Service Autopilot route or functionality should exist as a result of P00.

Baseline verification ends with this report. No implementation or defect repair follows in this phase.


## Appendix: initial untracked files

```text
EXISTING_PROJECT_ASSESSMENT.md
docs/notification-drawer.md
src/features/notifications/NotificationDrawer.stories.tsx
src/features/notifications/NotificationDrawer.tsx
src/features/notifications/NotificationProvider.tsx
src/features/notifications/context.ts
src/features/notifications/demoAdapter.test.ts
src/features/notifications/demoAdapter.ts
src/features/notifications/domain.test.ts
src/features/notifications/domain.ts
src/features/notifications/fixtures.ts
src/features/notifications/index.ts
src/features/notifications/navigation.test.ts
src/features/notifications/navigation.ts
src/features/notifications/notifications.css
src/features/notifications/presentation.test.ts
src/features/notifications/presentation.ts
src/features/notifications/translations.ts
src/features/notifications/types.ts
src/pages/booking/BookingCatalogueView.tsx
src/pages/booking/BookingNewIntakeDialog.tsx
src/pages/booking/BookingPage.tsx
src/pages/booking/BookingPreviewDrawer.tsx
src/pages/booking/booking.css
src/pages/booking/bookingCatalogueData.ts
src/pages/booking/bookingLogic.test.ts
src/pages/booking/bookingLogic.ts
src/pages/booking/bookingQueue.ts
src/pages/booking/bookingStore.ts
```

## Appendix: complete build diagnostic locations

These are diagnostic headers from the executed build, without repeated continuation lines.

```text
src/admin/masters/code-generation-policy/components/CodeGenerationPolicyUndoToast.tsx(1,1): error TS6133: 'React' is declared but its value is never read.
src/admin/masters/CodeGenerationPolicyPage.tsx(545,24): error TS6133: 'setFilterStatus' is declared but its value is never read.
src/admin/masters/CodeGenerationPolicyPage.tsx(1161,9): error TS6133: 'renderFormLegacy' is declared but its value is never read.
src/admin/masters/customer-master/components/steps/BasicDetailsStep.tsx(37,7): error TS6133: 'sectionCard' is declared but its value is never read.
src/admin/masters/customer-master/components/steps/BusinessIdentificationStep.tsx(22,7): error TS6133: 'sectionCard' is declared but its value is never read.
src/admin/masters/customer-master/components/steps/BusinessIdentificationStep.tsx(26,7): error TS6133: 'sCardHead' is declared but its value is never read.
src/admin/masters/customer-master/components/steps/BusinessIdentificationStep.tsx(40,10): error TS6133: 'STitle' is declared but its value is never read.
src/admin/masters/customer-master/pages/CustomerFormPage.tsx(180,12): error TS6133: 'goPrev' is declared but its value is never read.
src/admin/masters/customer-master/pages/CustomerFormPage.tsx(330,9): error TS2322: Type '{ id: string; label: string; count: number | undefined; icon: ReactNode; state: string; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/customer-master/pages/CustomerListPage.tsx(21,45): error TS6133: 'CUSTOMER_TYPE_META' is declared but its value is never read.
src/admin/masters/engine-config/approval-matrix/pages/ApprovalMatrixEditor.tsx(135,13): error TS2322: Type '{ id: string; label: string; state: string; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/engine-config/rule-sets/pages/RuleSetEditor.tsx(196,13): error TS2322: Type '{ id: string; label: string; state: string; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/engine-config/service-registry/pages/ServiceDefinitionEditor.tsx(126,13): error TS2322: Type '{ id: string; label: string; state: string; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/engine-config/workflows/pages/WorkflowStepEditor.tsx(129,13): error TS2322: Type '{ id: string; label: string; state: string; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/NumberingSettingsPage.tsx(82,7): error TS6133: 'SECTIONS' is declared but its value is never read.
src/admin/masters/NumberingSettingsPage.tsx(189,10): error TS6133: 'codeGenEntries' is declared but its value is never read.
src/admin/masters/NumberingSettingsPage.tsx(190,10): error TS6133: 'codeGenDrawerOpen' is declared but its value is never read.
src/admin/masters/NumberingSettingsPage.tsx(191,10): error TS6133: 'codeGenDrawerVisible' is declared but its value is never read.
src/admin/masters/NumberingSettingsPage.tsx(237,9): error TS6133: 'openCodeGenDrawerForCreate' is declared but its value is never read.
src/admin/masters/NumberingSettingsPage.tsx(244,9): error TS6133: 'openCodeGenDrawerForEdit' is declared but its value is never read.
src/admin/masters/NumberingSettingsPage.tsx(257,9): error TS6133: 'saveCodeGenEntry' is declared but its value is never read.
src/admin/masters/NumberingSettingsPage.tsx(267,9): error TS6133: 'deleteCodeGenEntry' is declared but its value is never read.
src/admin/masters/NumberingSettingsPage.tsx(718,7): error TS6133: 'CodeGenDrawer' is declared but its value is never read.
src/admin/masters/picklist-master/pages/PicklistFormPage.tsx(593,9): error TS2322: Type '{ id: string; label: string; tooltipLabel: string; icon: Element; state: string; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/picklist-master/pages/PicklistFormPage.tsx(738,7): error TS6133: 'secondaryButtonStyle' is declared but its value is never read.
src/admin/masters/picklist-master/pages/PicklistFormPage.tsx(812,10): error TS6133: 'statusBadgeStyle' is declared but its value is never read.
src/admin/masters/picklist-master/picklistMasterStore.ts(151,11): error TS2783: 'entity' is specified more than once, so this usage will be overwritten.
src/admin/masters/picklist-master/picklistMasterStore.ts(152,11): error TS2783: 'entityType' is specified more than once, so this usage will be overwritten.
src/admin/masters/picklist-master/picklistMasterStore.ts(154,30): error TS2367: This comparison appears to be unintentional because the types 'PicklistConfigType' and '"Multi-Level Dependent"' have no overlap.
src/admin/masters/PicklistMasterPage.tsx(83,7): error TS6133: 'INITIAL_CONFIGS' is declared but its value is never read.
src/admin/masters/PicklistMasterPage.tsx(89,7): error TS6133: 'INITIAL_LEVELS' is declared but its value is never read.
src/admin/masters/PicklistMasterPage.tsx(97,7): error TS6133: 'INITIAL_VALUES' is declared but its value is never read.
src/admin/masters/PicklistMasterPage.tsx(110,7): error TS6133: 'INITIAL_MAPPINGS' is declared but its value is never read.
src/admin/masters/PicklistMasterPage.tsx(119,7): error TS6133: 'EMPTY_CONFIG' is declared but its value is never read.
src/admin/masters/PicklistMasterPage.tsx(1122,7): error TS6133: 'ConfigDrawer' is declared but its value is never read.
src/admin/masters/product-master/pages/ProductFormPage.tsx(1429,15): error TS2322: Type '{ id: string; label: string; count: number | undefined; state: string; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/service-labour-master/pages/LabourMasterFormPage.tsx(1,17): error TS6133: 'useMemo' is declared but its value is never read.
src/admin/masters/service-labour-master/pages/LabourMasterFormPage.tsx(131,3): error TS2322: Type '""' is not assignable to type '"In-house" | "Pickup & Drop" | "Outside"'.
src/admin/masters/service-labour-master/pages/LabourMasterFormPage.tsx(192,7): error TS2741: Property 'resourceRole' is missing in type '{ serviceDomain: { title: string; useCase: string; purpose: string; impact: string; outcome: string; }; serviceFamily: { title: string; useCase: string; purpose: string; impact: string; outcome: string; }; ... 22 more ...; effectiveTo: { ...; }; }' but required in type 'Record<FieldHelpKey, FieldHelpEntry>'.
src/admin/masters/service-labour-master/pages/LabourMasterFormPage.tsx(804,9): error TS2322: Type '"draft" | "active" | "inactive"' is not assignable to type '"draft" | "warning" | "neutral" | "danger" | "active" | undefined'.
src/admin/masters/service-labour-master/pages/LabourMasterFormPage.tsx(807,9): error TS2322: Type '{ id: string; label: string; icon?: ReactNode; state?: string | undefined; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/service-labour-master/pages/ServiceCatalogueListPage.tsx(1,8): error TS6133: 'React' is declared but its value is never read.
src/admin/masters/service-labour-master/pages/ServiceCatalogueListPage.tsx(282,9): error TS2322: Type '(status: string) => "draft" | "active" | "inactive"' is not assignable to type '(status: string, row: ServiceCatalogueRow) => MasterTableStatusTone'.
src/admin/masters/service-labour-master/pages/ServiceDomainFormPage.tsx(1,17): error TS6133: 'useMemo' is declared but its value is never read.
src/admin/masters/service-labour-master/pages/ServiceDomainFormPage.tsx(94,5): error TS2322: Type '"Draft"' is not assignable to type 'ServiceDomainStatus'.
src/admin/masters/service-labour-master/pages/ServiceDomainFormPage.tsx(487,9): error TS2322: Type '"draft" | "active" | "inactive"' is not assignable to type '"draft" | "warning" | "neutral" | "danger" | "active" | undefined'.
src/admin/masters/service-labour-master/pages/ServiceDomainFormPage.tsx(490,9): error TS2322: Type '{ id: string; label: string; icon?: ReactNode; state?: string | undefined; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/service-labour-master/pages/ServiceLabourFormPage.tsx(405,7): error TS2367: This comparison appears to be unintentional because the types '"family"' and '"domain"' have no overlap.
src/admin/masters/service-labour-master/pages/ServiceLabourFormPage.tsx(498,9): error TS2322: Type '{ id: string; label: string; icon?: ReactNode; state?: string | undefined; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/service-type-master/pages/ServiceTypeFormPage.tsx(353,9): error TS6133: 'statusStyle' is declared but its value is never read.
src/admin/masters/service-type-master/pages/ServiceTypeFormPage.tsx(1031,9): error TS2322: Type '{ label: string; tone: "info"; }[]' is not assignable to type 'PageHeaderBadge[]'.
src/admin/masters/service-type-master/pages/ServiceTypeFormPage.tsx(1036,9): error TS2322: Type '{ id: string; label: "Service Identity" | "Billing & Contract" | "Asset & Scheduling" | "Team & Delivery" | "Safety & SLA" | "Advanced Settings"; icon: Element; tooltipLabel: string; tooltipTitle: string; tooltipDescription: string; tooltipExample: string | undefined; state: string; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/service-type-master/pages/ServiceTypeListPage.tsx(109,9): error TS6133: 'group' is declared but its value is never read.
src/admin/masters/slot-master/pages/SlotListPage.tsx(13,10): error TS6133: 'SLOT_STATUS_META' is declared but its value is never read.
src/admin/masters/supplier-master/pages/SupplierFormPage.tsx(1375,12): error TS6133: 'renderStep4' is declared but its value is never read.
src/admin/masters/supplier-master/pages/SupplierFormPage.tsx(1411,12): error TS6133: 'renderStep5' is declared but its value is never read.
src/admin/masters/supplier-master/pages/SupplierFormPage.tsx(1489,12): error TS6133: 'renderStep6' is declared but its value is never read.
src/admin/masters/supplier-master/pages/SupplierFormPage.tsx(1831,9): error TS2322: Type '{ id: string; label: string; icon: Element; tooltipLabel: string; count: number | undefined; disabled: boolean; state: string; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/supplier-master/pages/SupplierListPage.tsx(235,12): error TS6133: 'handleQuickFilter' is declared but its value is never read.
src/admin/masters/uom-master/pages/UomFormPage.tsx(762,15): error TS2322: Type '{ id: string; label: string; count: number | undefined; state: string; }[]' is not assignable to type 'MasterFormStepItem[]'.
src/admin/masters/uom-master/pages/UomListPage.tsx(3,30): error TS6133: 'Ruler' is declared but its value is never read.
src/admin/masters/uom-master/pages/UomListPage.tsx(16,26): error TS6196: 'UomStatus' is declared but never used.
src/admin/masters/uom-master/pages/UomListPage.tsx(25,3): error TS6133: 'MasterTableBooleanValue' is declared but its value is never read.
src/admin/masters/warehouse-master/components/LocationBulkCreateDrawer.tsx(97,9): error TS6133: 'singleAllowedLevel' is declared but its value is never read.
src/admin/masters/warehouse-master/components/WarehouseTemplateLevelDrawer.tsx(88,3): error TS6133: 'parentLevelCode' is declared but its value is never read.
src/admin/masters/warehouse-master/pages/WarehouseAuditPage.tsx(6,10): error TS2614: Module '"../../../../components/common/MasterFilterDrawer"' has no exported member 'MasterFilterDrawer'. Did you mean to use 'import MasterFilterDrawer from "../../../../components/common/MasterFilterDrawer"' instead?
src/admin/masters/warehouse-master/pages/WarehouseAuditPage.tsx(146,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseAuditPage.tsx(159,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseCreateWorkspace.tsx(498,10): error TS6133: 'buildTemplateTreeFromRows' is declared but its value is never read.
src/admin/masters/warehouse-master/pages/WarehouseCreateWorkspace.tsx(556,10): error TS6133: 'findLevelBuilderRowByLevelCode' is declared but its value is never read.
src/admin/masters/warehouse-master/pages/WarehouseCreateWorkspace.tsx(1011,7): error TS6133: 'checkboxCardStyle' is declared but its value is never read.
src/admin/masters/warehouse-master/pages/WarehouseCreateWorkspace.tsx(1020,7): error TS6133: 'checkboxTitleStyle' is declared but its value is never read.
src/admin/masters/warehouse-master/pages/WarehouseCreateWorkspace.tsx(1025,7): error TS6133: 'checkboxHintStyle' is declared but its value is never read.
src/admin/masters/warehouse-master/pages/WarehouseCreateWorkspace.tsx(1030,7): error TS6133: 'checkboxPillStyle' is declared but its value is never read.
src/admin/masters/warehouse-master/pages/WarehouseCreateWorkspace.tsx(1905,25): error TS2339: Property 'length' does not exist on type 'never'.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(8,10): error TS2614: Module '"../../../../components/common/MasterFilterDrawer"' has no exported member 'MasterFilterDrawer'. Did you mean to use 'import MasterFilterDrawer from "../../../../components/common/MasterFilterDrawer"' instead?
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(414,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(428,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(441,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(455,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(469,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(480,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(492,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(503,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(515,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(529,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(540,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(551,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(562,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(573,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(587,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(598,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/admin/masters/warehouse-master/pages/WarehouseLocationsPage.tsx(609,24): error TS7006: Parameter 'value' implicitly has an 'any' type.
src/components/app/AppDialog.tsx(68,7): error TS2322: Type '{ children: (false | "" | 0 | 0n | Element | null | undefined)[]; open: boolean; onClose: (event: {}, reason: "backdropClick" | "escapeKeyDown") => void; disableEscapeKeyDown: boolean; ... 4 more ...; slotProps: { ...; }; }' is not assignable to type 'IntrinsicAttributes & DialogProps'.
src/components/common/CompactTransactionPreviewDrawer.tsx(38,11): error TS6196: 'LineCollectionPreview' is declared but never used.
src/components/common/EditableTransactionGrid.tsx(864,17): error TS2345: Argument of type 'false | "" | 0 | 0n | "btn--icon-left" | null | undefined' is not assignable to parameter of type 'string | false | null | undefined'.
src/components/common/EnterpriseFilterDialog.tsx(239,13): error TS2322: Type 'SxProps<Theme>' is not assignable to type 'SystemStyleObject<Theme> | CssVariableType | ((theme: Theme) => string | number | SystemStyleObject<Theme>)'.
src/components/common/MasterDataTable.stories.tsx(1,1): error TS6133: 'React' is declared but its value is never read.
src/experience/components/AddressPickerDrawer/AddressPickerDrawer.tsx(124,10): error TS6133: 'VerificationBadge' is declared but its value is never read.
src/experience/components/AdminPageShell/AdminPageShell.tsx(177,9): error TS6133: 'navigationMode' is declared but its value is never read.
src/experience/components/AdminPageShell/MasterFormStepper.tsx(2,8): error TS6133: 'React' is declared but its value is never read.
src/experience/components/AdminPageShell/MasterFormStepper.tsx(198,25): error TS6133: 'index' is declared but its value is never read.
src/experience/components/SmartDrawer/SmartDrawer.tsx(52,3): error TS6133: 'subtitle' is declared but its value is never read.
src/pages/appointment/AppointmentCatalogueView.tsx(28,1): error TS6133: 'cn' is declared but its value is never read.
src/pages/job-card/CreateJobCard.tsx(1157,21): error TS2322: Type '{ size: number; className: string; title: string; "aria-label": string; }' is not assignable to type 'IntrinsicAttributes & Omit<LucideProps, "ref"> & RefAttributes<SVGSVGElement>'.
src/pages/job-card/CreateJobCard.tsx(1165,21): error TS2322: Type '{ size: number; className: string; title: string; "aria-label": string; }' is not assignable to type 'IntrinsicAttributes & Omit<LucideProps, "ref"> & RefAttributes<SVGSVGElement>'.
src/pages/job-card/CreateJobCard.tsx(1173,21): error TS2322: Type '{ size: number; className: string; title: string; "aria-label": string; }' is not assignable to type 'IntrinsicAttributes & Omit<LucideProps, "ref"> & RefAttributes<SVGSVGElement>'.
src/pages/job-card/CreateJobCard.tsx(1513,19): error TS2322: Type '{ size: number; className: string; title: string; "aria-label": string; }' is not assignable to type 'IntrinsicAttributes & Omit<LucideProps, "ref"> & RefAttributes<SVGSVGElement>'.
src/pages/job-card/CreateJobCard.tsx(1521,19): error TS2322: Type '{ size: number; className: string; title: string; "aria-label": string; }' is not assignable to type 'IntrinsicAttributes & Omit<LucideProps, "ref"> & RefAttributes<SVGSVGElement>'.
src/pages/job-card/JobCardCatalogueView.tsx(709,47): error TS2304: Cannot find name 'requirementDate'.
src/pages/part-purchase-invoice/PartsPurchaseInvoiceCataloguePage.tsx(25,46): error TS2820: Type '"part-purchase-invoice"' is not assignable to type 'ActiveLeaf | undefined'. Did you mean '"purchase-invoice"'?
src/pages/part-purchase-invoice/PartsPurchaseInvoiceCataloguePage.tsx(26,20): error TS2820: Type '"part-purchase-invoice"' is not assignable to type 'ActiveLeaf | undefined'. Did you mean '"purchase-invoice"'?
src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx(609,47): error TS2304: Cannot find name 'requirementDate'.
```

Final preservation check: all 1458 pre-existing inventoried file hashes still match; zero differences.
