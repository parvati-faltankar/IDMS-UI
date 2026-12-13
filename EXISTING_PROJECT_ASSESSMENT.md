# EXISTING_PROJECT_ASSESSMENT.md

**Assessment date:** 11 December 2026  
**Repository:** `D:\iDMS-UI\IDMS-UI`  
**Intended extension:** Service Autopilot  
**Method:** Read-only source, configuration, dependency, contract and persistence inspection.

## 1. Executive assessment

**This repository is a substantial dealership-management UI prototype with reusable presentation foundations. It is not a verified, independently functioning dealership backend or Service CRM platform.**

The strongest reusable assets are its React application shell, configurable tables, catalogue views, charts, filters, forms, drawers, theme system, localization infrastructure and appointment presentation components.

Important CRM concepts already appear in source: customer contact preferences and consent, vehicle history, relationship health, coverage expiry, upsell suggestions, complaints, future advice, appointment logistics and follow-ups. Their implementation maturity varies considerably. Much of the richer business information comes from fixtures, browser memory or browser storage.

The most consequential findings are:

| Finding | Assessment |
|---|---|
| Backend implementation | No backend application source or backend manifest found. The local `backend` directory contains only `node_modules`. |
| Database | No server database schema, ORM configuration or server migration implementation found. Browser IndexedDB exists for parts procurement. |
| Persistence | Fragmented between component state, module memory, localStorage, sessionStorage and development-only IndexedDB. |
| Authentication | The engine HTTP client contains placeholder bearer-token retrieval. No complete authentication or server authorization implementation was established. |
| Appointments | Creation, cancellation and rescheduling update page state. Capacity selection includes decorative hash-generated availability. |
| Job cards and inspection | Rich forms and validation exist, but their inspected save handlers prepare JSON payloads and show success dialogs. |
| “AI” document assistant | A deterministic conversation flow using regular expressions, local arrays and browser document storage. No LLM runtime was found. |
| Scalability | Client-side collection processing dominates. No benchmark supports one lakh customers or vehicles. |
| Technical health | 49 test files and 20 story files exist under `src`. They were not executed. Lockfile evidence exposes a Storybook/Vite peer-version mismatch. |
| Recommended approach | **Option C: a separate Service Autopilot application using selected reusable foundations.** |

A 12-hour hackathon can benefit substantially from this UI investment. However, delivering all 16 target capabilities as production-grade, independently integrated functionality is not supported by the existing implementation or by evidence of an available backend.

### Evidence and status conventions

- **Working implementation verified in source:** The relevant logic and its caller are present. This does **not** mean execution was tested.
- **Partially implemented:** Meaningful functionality exists, but persistence, integration or a required workflow is incomplete.
- **Mock or hardcoded:** Behavior depends on fixtures, generated sample records or simulated outcomes.
- **Not implemented:** No supporting implementation was found in the inspected source and configuration.
- **Unverified:** Execution, deployment, external service behavior or an insufficiently inspected detail cannot be established.

Findings describe the **current working tree**, including pre-existing modified and untracked files. In particular, bookings and notifications are present as untracked feature directories. Their availability in a clean checkout is unverified.

No application files, configuration files or database records were changed during the assessment.

---

## 2. Project overview and architecture

### Existing purpose

The README describes an Excellon Purchase Requisition UI. Current routes and source show a much broader application:

- Procurement and parts procurement.
- Sale orders, allocation, invoices and delivery.
- Appointments, vehicle inspection and job cards.
- Vehicle sales bookings.
- Administrative masters and configuration.
- Approval, rule and workflow configuration interfaces.
- Theme, menu, language, print and form-layout builders.
- Global search, voice command handling and document-assistant UI.
- A notification inbox with a browser-backed demo adapter.

**Evidence:** `README.md`, `src/routes/routeConfig.ts`, `src/routes/routeScreens.ts`, `src/routes/adminRoutes.tsx`, `src/admin/adminNavConfig.ts`.

The README is therefore useful historical context but is incomplete as a current capability inventory.

### Actual communication model

```text
Browser
  main.tsx
    HashRouter
      LocalizationProvider
      ThemeProvider
      MenuBuilderProvider
      NotificationProvider
        App → lazy route screens
          ├─ React state and module-memory services
          ├─ localStorage/sessionStorage
          ├─ development-only IndexedDB repositories
          └─ fetch-based API clients
                └─ external backend expected, not supplied in this checkout
```

There is no single frontend-to-database path. Different modules use different persistence mechanisms.

### Organization and patterns

| Area | Source organization and observed pattern |
|---|---|
| Application entry | `src/main.tsx`; imports styles, initializes theme/menu and mounts providers. |
| Top-level application | `src/App.tsx`; route-related state, navigation handling, error boundary and development viewport simulator. |
| Routing | `src/routes/`; centralized paths, lazy screen imports and separate route groups. |
| Transaction modules | `src/pages/<feature>/`; screens, data definitions, view configuration and feature helpers. |
| Administrative modules | `src/admin/masters/<feature>/`; many use pages, types, services, constants and validation utilities. |
| UI primitives | `src/components/app/`; wrappers around MUI and native form primitives. |
| Shared business UI | `src/components/common/`; grids, filters, headers, previews, drawers and dialogs. |
| Experience components | `src/experience/components/`; admin shells, smart drawers, command palette, help and validation components. |
| Engine integration | `src/engine/api`, `types`, `hooks`, `seed`, `storage`; frontend contracts and configuration fallbacks. |
| Cross-cutting features | `src/features/ai-document`, `src/features/notifications`, `src/localization`, `src/theme`, `src/search`. |
| Browser repositories | Parts requisition/order repositories and the generic sale/purchase document store. |

Naming conventions are inconsistent: for example, `CreateSaleOrder.tsx` coexists with `saleorderlist.tsx`. Several large forms embed business logic, state management and presentation in one component.

### Meaningful directory tree

```text
/
├─ package.json
├─ package-lock.json
├─ vite.config.ts
├─ tsconfig*.json
├─ eslint.config.js
├─ postcss.config.js
├─ tailwind.config.js
├─ .storybook/
├─ scripts/                       UI governance checks
├─ docs/                          Specifications and component documentation
├─ backend/                       Dependency artifacts only
└─ src/
   ├─ main.tsx
   ├─ App.tsx
   ├─ routes/
   ├─ pages/
   │  ├─ appointment/
   │  ├─ booking/
   │  ├─ job-card/
   │  ├─ vehicle-inspection/
   │  ├─ purchase-*/
   │  ├─ parts-purchase-requisition-1/
   │  ├─ part-purchase-order/
   │  ├─ part-purchase-receipt/
   │  ├─ sale-*/
   │  ├─ delivery/
   │  ├─ approval-studio/
   │  ├─ profile/
   │  └─ form-layout/
   ├─ admin/
   │  ├─ AdminDashboard.tsx
   │  ├─ MasterListPage.tsx
   │  ├─ MasterFormPage.tsx
   │  └─ masters/
   ├─ components/
   │  ├─ app/
   │  └─ common/
   ├─ experience/
   ├─ engine/
   ├─ features/
   ├─ stores/
   ├─ search/
   ├─ localization/
   ├─ theme/
   ├─ ui-studio/
   ├─ print-builder/
   ├─ hooks/
   ├─ utils/
   └─ styles/
```

Generated output, binaries and dependency contents were not used as evidence of application functionality.

---

## 3. Technology inventory

Versions below distinguish manifest requirements from exact lockfile resolutions. They do not establish the versions installed in every environment.

### Runtime dependencies

**Evidence:** `package.json`, `package-lock.json`.

| Package | Manifest | Locked version | Role |
|---|---:|---:|---|
| React | `^19.2.4` | `19.2.5` | Frontend |
| React DOM | `^19.2.4` | `19.2.5` | Rendering |
| React Router DOM | `^7.14.2` | `7.14.2` | Hash routing |
| MUI Material | `^9.0.0` | `9.0.0` | UI primitives and overlays |
| Emotion React | `^11.14.0` | `11.14.0` | MUI styling |
| Emotion Styled | `^11.14.1` | `11.14.1` | Styled components |
| Recharts | `^3.8.1` | `3.8.1` | Charts |

### Development and build dependencies

| Package/group | Exact locked version |
|---|---|
| TypeScript | `6.0.2` |
| Vite | `8.0.8` |
| Vite React plugin | `6.0.1` |
| Tailwind CSS / Tailwind PostCSS plugin | `4.2.2` / `4.2.2` |
| PostCSS / Autoprefixer | `8.5.9` / `10.4.27` |
| Lucide React | `1.8.0` |
| clsx / tailwind-merge | `2.1.1` / `3.5.0` |
| ESLint / `@eslint/js` | `9.39.4` / `9.39.4` |
| typescript-eslint | `8.58.1` |
| React Hooks ESLint plugin | `7.0.1` |
| React Refresh ESLint plugin | `0.5.2` |
| globals | `17.4.0` |
| Vitest | `4.1.5` |
| Storybook / React Vite integration | `8.6.18` / `8.6.18` |
| Storybook essentials / interactions | `8.6.14` / `8.6.14` |
| Storybook test | `8.6.15` |
| Node types | `24.12.2` |
| React / React DOM types | `19.2.14` / `19.2.3` |

### Architectural dependencies and omissions

| Concern | Source-verified implementation |
|---|---|
| Package manager | npm-compatible scripts and `package-lock.json`, lockfile version 3. No `packageManager` field in the inspected manifest. |
| Backend framework/version | Not established; no backend application manifest or source found. |
| State management | React state/context, module variables, browser storage and custom events. No dedicated state-management library declared. |
| HTTP client | Native `fetch`; shared engine client and separate warehouse client. |
| API caching | No declared TanStack Query, SWR or equivalent server-state cache. |
| Forms | Custom components and React state. |
| Validation | Handwritten TypeScript validation functions and domain checks. No Zod, Yup or React Hook Form dependency declared. |
| Database/ORM | Native browser IndexedDB in parts procurement. No server ORM/database client declared in the root application manifest. |
| Authentication | Placeholder token lookup in `src/engine/api/apiClient.ts`. |
| Authorization | Browser-side permission models and UI pruning; no established server enforcement. |
| AI/LLM SDK | None declared or found in inspected application integration code. |

### TypeScript and build configuration

**Evidence:** `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`.

- Root TypeScript configuration references application and Vite configuration projects.
- Target is ES2023; module resolution is `bundler`.
- React automatic JSX runtime and `noEmit` are enabled.
- Unused locals/parameters and switch fallthrough checks are enabled.
- `skipLibCheck` is enabled.
- `strict` is **not enabled** in the inspected configurations.
- Application test files are excluded from the application TypeScript project.
- Vite configuration registers the React plugin.
- No backend proxy configuration is present in `vite.config.ts`.

### Scripts

| Script | Command/purpose |
|---|---|
| `dev` | `vite` |
| `build` | `tsc -b && vite build` |
| `preview` | `vite preview` |
| `lint` | `eslint .` |
| `test` | `vitest run` |
| `storybook` | Storybook development server on port 6006 |
| `build-storybook` | Storybook build |
| `ui:*` | Empty-file, help, story, component-contract and future-feature checks |
| `ui:audit`, `check-ui`, `ui:governance` | UI governance audit |

There is no production backend start script in the inspected root manifest. `vite preview` does not establish an application backend.

### Compatibility and dependency concerns

1. **Verified peer mismatch:** Locked `@storybook/react-vite@8.6.18` declares Vite support for versions 4, 5 and 6; the project locks Vite 8.0.8.
2. **Verified Storybook version inconsistency:** The React integrations declare `@storybook/test` version `8.6.18`; the locked top-level test package is `8.6.15`.
3. Vite and the React plugin require Node `^20.19.0 || >=22.12.0` according to lockfile metadata. Deployment runtime compatibility remains unverified.
4. Lucide, clsx and tailwind-merge are declared as development dependencies despite being imported by application source. The build environment must include them.
5. MUI, Tailwind, global CSS and inline styles coexist. This is an integration and consistency concern, not proof that any library should be removed.
6. Autoprefixer is declared but is not explicitly registered in the inspected PostCSS configuration.
7. A legacy-style Tailwind configuration exists alongside Tailwind 4 CSS imports. Its effective contribution was not verified through a build.

No dependency vulnerability audit or external advisory review was performed; this report makes no CVE or current vulnerability claim.

---

## 4. Existing screens, routes and workflow maturity

All routes below are hash routes, for example `#/appointment`.

### Transaction and service screens

**Route evidence:** `src/routes/routeConfig.ts`, `listRoutes.tsx`, `createRoutes.tsx`, `routeScreens.ts`.

| Routes | Capability | Classification and source evidence |
|---|---|---|
| `/purchase-requisition`, `/purchase-requisition/new` | Catalogue, filters, previews, create/edit form | **Partially implemented.** `CreatePurchaseRequisition.handleSave` validates lines, builds preview JSON and opens a success dialog; it does not persist the requisition. |
| `/purchase-order`, `/purchase-order/new` | Purchase-order catalogue and entry | **Working browser persistence verified in source; backend unverified.** Entry calls `upsertPurchaseOrder` in `src/stores/documentStore.ts`. |
| `/purchasereceiptlist`, `/purchase-receipt/new` | Purchase receipt | **Partially implemented/mock.** Inspected save handler checks settings and opens a success dialog. |
| `/purchaseinvoicelist`, `/purchase-invoice/new` | Purchase invoice | **Partially implemented.** Save checks business settings and required fields, then navigates to the list; no durable invoice write was found in that handler. |
| `/part-purchase-requisition-1`, `/part-purchase-requisition-1/new` | Parts requisition lifecycle | **Working development-browser implementation verified in source.** Domain commands, IndexedDB, audit, attachments and version checks exist. Production storage is explicitly unavailable. |
| `/part-purchase-order`, `/part-purchase-order/new` | Parts purchase order | **Working development-browser implementation verified in source.** IndexedDB commands include request receipts, version checks and requisition impact. No server implementation established. |
| `/part-purchase-receipt`, `/part-purchase-receipt/new` | Parts receipt catalogue, entry and validation | **Partially implemented; commit explicitly blocked.** `validateReceiptAttempt` only returns a blocked result. Sample “posted” records explicitly do not represent actual events. |
| `/sale-order`, `/sale-order/new` | Sale-order entry and catalogue | **Working browser persistence verified in source.** `CreateSaleOrder.handleSave` calls `upsertSaleOrder`. |
| `/sale-order-v2`, `/sale-order-v2/new` | Sale order with workflow integration UI | **Partially implemented.** Local save occurs first, followed by an unawaited engine call using an empty tenant ID and empty header/lines. Backend outcome does not establish local-save success. |
| `/sale-allocation-requisition`, `/sale-allocation-requisition/new` | Allocation requisition | **Mock/partial.** Inspected save action opens a success dialog. |
| `/sale-allocation`, `/sale-allocation/new` | Sale allocation | **Mock/partial.** Inspected save action opens a success dialog. |
| `/sale-invoice`, `/sale-invoice/new` | Sale invoice | **Mock/partial.** Inspected save action opens a success dialog; verified accounting posting is absent. |
| `/delivery`, `/delivery/new` | Delivery | **Mock/partial.** Inspected save action opens a success dialog. |
| `/job-card`, `/job-card/new` | Job-card catalogue, intake, customer/vehicle context, parts/labour entry | **Partially implemented.** `CreateJobCard.handleSave` validates and prepares JSON, then displays success. Several approvals, history and service actions are marked “coming soon.” |
| `/vehicle-inspection`, `/vehicle-inspection/new` | Inspection catalogue, intake and detailed entry | **Partially implemented.** Save prepares JSON and displays success; multiple actions remain placeholders. |
| `/appointment` | Catalogue, board, timeline, intake, rescheduling, cancellation, pickup/drop details | **Partially implemented.** Mutations update `AppointmentCatalogueView` state. “Convert to job card” changes status to `Inward` without creating a job card. |
| `/booking`, `/booking/new` | Vehicle sales booking, drafts, recorded payment information and next action | **Working browser-demo implementation verified in source.** localStorage persistence and validation exist. This is a vehicle sales booking flow, not service appointment booking. |

**Critical appointment evidence:**

- `AppointmentCatalogueView.tsx`: `useState(extendedAppointmentDocuments)` and local mutation handlers.
- `appointmentSchedulePicker.ts`: `getSlotCapacityStatus` derives decorative load from a stable hash.
- `appointmentSlotCapacity.ts`: hourly capacity is placeholder configuration; booked counts derive from the supplied appointment collection.
- `AppointmentNewIntakeDialog.tsx`: captures pickup/drop logistics and complaints.
- No connection between appointment capacity and Slot Master was established.

### Administration

**Evidence:** `src/routes/adminRoutes.tsx`, `src/admin/adminNavConfig.ts`, relevant service modules.

| Route family | Implementation and limitations |
|---|---|
| `/admin`, `/admin/master` | Admin dashboard and master navigation. Alerts/setup statuses include hardcoded data. This is not an operational CRM dashboard. |
| `/admin/master/customer-master[ /new /:id ]` | Customer create/edit/list and lifecycle operations. Service uses an initially empty module-memory array. |
| `/admin/supplier-master[ /new /:id ]` | Business-partner forms and seeded in-memory CRUD. |
| `/admin/product-master[ /new /:id ]` | Product forms and seeded in-memory CRUD. |
| `/admin/master/unit-of-measurement[ /new /:recordId ]` | Dedicated UOM screens/service; no server persistence established. |
| `/admin/master/slot-master[ /new /:recordId ]` | Slot generation with active days, breaks and holidays based on mock branch/employee configuration. In-memory service. |
| `/admin/master/service-type-master[ /new /:recordId ]` | Rich service-type configuration and in-memory CRUD. |
| `/admin/master/service-domain`, `/service-family`, `/labour-master`, `/service-labour`, with create/edit variants | Catalogue and form implementations. Inspected save actions change local status and display toast messages; durable persistence is not established. |
| `/admin/master/warehouse-master` and `/:warehouseId/{setup,configuration,hierarchy,locations,import,audit}`, plus `/new` | Extensive warehouse UI/domain functionality using `warehouseMockAdapter`. A separate HTTP adapter exists as an integration stub. |
| `/admin/area-dashboard`, `/area-levels`, `/areas`, `/area-tree`, `/area-import`, including create/edit routes | Area hierarchy and import interfaces backed by mock/in-memory services. |
| `/admin/master/numbering-code-setup` | Numbering configuration UI; inspected entries are held in component state. |
| `/admin/master/code-generation-policy` | Dedicated policy workbench and deterministic recommendation hooks. No AI provider established. |
| `/admin/master/kyc-setup` | Dedicated KYC configuration workflow. Runtime persistence and verification integrations remain unverified. |
| `/admin/master/picklist-master`, `/new`, `/:configId` | Browser-persisted picklist configuration. |
| `/admin/master/organisation-master/new`, `/:recordId` | Dedicated organization form; inspected save behavior simulates completion using timers. |
| `/admin/master/:masterKey`, `/new`, `/:recordId` | Generic fallback screens. `MasterListPage` generates mock records; `MasterFormPage` simulates saving with a timer. |
| `/admin/engine-config/{rule-sets,workflows,services,approval-matrix}`, with create/edit variants | Frontend configuration editors, API clients, seeds and browser fallbacks. Server execution is unverified. |

The generic master catalogue includes organization/workforce/access, product/asset, service, complaint/case, commercial and operational configuration names. Examples include PMS, service contracts, recalls, follow-ups, RBAC, notification engine, bay master and pickup/drop setup.

**These names must not be interpreted as implemented engines.** Where they resolve through generic routes, the observed implementation is a mock catalogue and simulated form save.

### Configuration, builders and global experiences

| Routes/entry | Classification |
|---|---|
| `/approval-studio`, `/approval-studio/new` | Browser-backed approval-definition editing, draft/publish/archive operations. Actual approval execution is unverified. Evidence: `approvalStudioData.ts`. |
| `/brand-guidelines` | Design-system preview. |
| `/profile/business-settings` | Browser-persisted business flags. Evidence: `src/utils/businessSettings.ts`. |
| `/profile/language-builder` | Language/translation editing with browser persistence. |
| `/profile/theme-builder` | Theme configuration connected to the theme provider. Shared deployment and server persistence are unverified. |
| `/profile/menu-builder` | Menu configuration and navigation infrastructure. Runtime permission enforcement is not established. |
| `/profile/print-builder`, `/profile/print-builder/edit` | Template configuration and preview infrastructure using localStorage. |
| `/profile/form-layout`, `/profile/form-layout/edit` | Form-layout configuration; selected forms also support `?config=form-layout`. |
| `/ui-studio`, `/ui-studio/builder` | Metadata builder, validation, draft persistence and preview infrastructure. Runtime renderer currently renders component labels/types in generic elements. It is not a complete production form renderer. |
| Global search | Local ranked search over imported document collections. |
| Voice commands | Browser speech recognition plus deterministic command parsing. Recognition language is set to `en-US` in the header. |
| AI document drawer | Guided sale/purchase order conversation; deterministic logic and local data. |
| Notifications | Inbox UI with read/snooze/archive/preferences behavior and a localStorage demo adapter. Default scope uses demo identity. |

UI Studio defaults to enabled when `VITE_UI_STUDIO_ENABLED` is absent. Its route guard is a feature-flag redirect, not authentication.

Legacy aliases and fallback redirects are centralized in `routeConfig.ts` and `redirectRoutes.tsx`.

---

## 5. UI/UX and design-system assessment

### Shell and navigation

Reusable application framing is implemented in:

- `src/components/common/AppShell.tsx`
- `src/components/common/AppTopHeader.tsx`
- `src/components/common/AppSidebar.tsx`
- `src/admin/AdminShell.tsx`
- `src/experience/components/AdminPageShell/`
- `src/experience/components/AdminListPageShell/`

`AppShell` changes navigation behavior at **1024px**: larger screens toggle sidebar collapse; smaller screens toggle a mobile navigation overlay. Escape handling and resize cleanup are implemented.

The header integrates search, voice interaction, profile/settings controls and notifications. Reusing the complete header requires removing or adapting dealership-specific destinations and demo identity assumptions.

### Responsive behavior

Source includes:

- Desktop side navigation and smaller-screen overlay navigation.
- Tablet/portrait-specific CSS.
- Mobile form/select adaptations.
- Drawers constrained to viewport width.
- Catalogue and scheduling layouts with responsive CSS.
- Development viewport simulation.

Major responsive bands include **640px and 1024px**, but the stylesheet contains many additional feature-specific thresholds, including 480, 768, 900, 1280 and 1440px.

**Assessment:** Responsive intent is well established in source. Visual correctness, touch usability and consistency across all screens remain unverified.

### Theme, typography and tokens

**Evidence:** `src/theme/ThemeProvider.tsx`, `themeRegistry.ts`, `materialTheme.ts`, `src/index.css`, `src/styles/excellon-brand-guidelines.css`.

- Dynamic brand themes and light/dark appearance are implemented.
- MUI theme creation receives localization direction.
- CSS custom properties define surfaces, text, borders, semantic states, spacing and radii.
- Base brand CSS includes an orange palette with `--brand-500: #eb6a2c`; dynamic themes can override branding.
- Spacing tokens include 4, 8, 12, 16, 20, 24 and 32px.
- Brand radius tokens include 8, 12 and 16px.
- Typography mixes Noto Sans/Transducer in brand CSS and Inter/JetBrains Mono in other application/configuration layers.
- Remote font imports exist, creating a network dependency for exact typography.

The global brand stylesheet is approximately **40,132 lines**. Its size and overlapping styling systems increase extraction and regression risk.

### States and accessibility

Source contains:

- Named tables, accessible button labels and selection controls.
- ARIA state on KPI/filter controls.
- MUI modal/drawer foundations.
- Focus-management helpers and dialog keyboard handling.
- Empty-state components and validation summaries.
- Notification loading, retry, invalid-storage and stale-update handling.
- An application error boundary.

Limitations:

- `App.tsx` uses `Suspense fallback={null}`, so lazy-loading transitions have no visible global loading indicator.
- `FormField` renders a label without automatically establishing `htmlFor` linkage.
- Some shared labels/IDs are derived from titles, requiring care when duplicate overlays coexist.
- Many strings remain hardcoded despite localization infrastructure.
- Keyboard, screen-reader, contrast and touch behavior were not tested.
- A success dialog is not evidence of successful persistence.

---

## 6. Reusable UI component inventory

Paths are repository-relative. Suitability describes reuse after the stated changes.

| Component/path | Current behavior and dependencies | Customization required | Suitability |
|---|---|---|---|
| `components/common/CatalogueInsightCards.tsx` | Controlled KPI values, selection, tones and progress; React/CSS | CRM metric definitions and API data | **REUSE WITH MINOR CHANGES** |
| `components/common/DataGridChartDrawer.tsx` | Recharts bar, line, area, donut and stacked-bar presentations; local aggregation | Server aggregates and CRM dimensions | **EXTEND EXISTING IMPLEMENTATION** |
| `components/common/CommonDataGrid.tsx` | Generic columns, sorting, selection, grouping, resize/pin/hide, CSV and preferences; MUI Tooltip/Lucide | Server query controls, bounded data and loading/error integration | **EXTEND EXISTING IMPLEMENTATION** |
| `components/common/MasterDataTable.tsx` | Grid wrapper, empty states, identifier/status/action cells | Customer/opportunity columns | **REUSE WITH MINOR CHANGES** |
| `components/common/EditableTransactionGrid.tsx` | Editable transaction rows and keyboard utilities | Domain-specific editors and validation | **EXTEND EXISTING IMPLEMENTATION** |
| `components/common/SortableTableHeader.tsx`; `utils/sortState.ts` | Sort UI and sort-state types | Map to API sort fields | **REUSE WITH MINOR CHANGES** |
| `admin/MasterListPage.tsx` | Client-side page-size controls over generated records | Replace mock collection and query ownership | **DO NOT REUSE** as a CRM data implementation |
| `components/common/CatalogueViewSelector.tsx`; `CatalogueViewConfigurator.tsx`; `utils/catalogueViews.ts` | Named/system/custom views and browser preferences | Opportunity view schema and user-owned server persistence | **EXTEND EXISTING IMPLEMENTATION** |
| `components/common/CatalogueFilterDrawer.tsx`; `EnterpriseFilterDialog.tsx`; `FilterChoiceGroup.tsx` | Filter presentation and selection | Typed CRM filters and API serialization | **REUSE WITH MINOR CHANGES** |
| `components/common/GlobalSearchPanel.tsx`; `search/globalSearch.ts` | Grouped local ranked search | Customer/vehicle/opportunity search API; avoid fixture index | **EXTEND EXISTING IMPLEMENTATION** for UI |
| `components/common/FormControls.tsx`; `components/app/AppFormPrimitives.tsx` | Inputs, selects, textarea, errors and mobile lookup behavior | IDs, labels, CRM validation and mutation states | **REUSE WITH MINOR CHANGES** |
| `components/app/AppDrawer.tsx`; `components/common/SideDrawer.tsx` | MUI drawer, viewport-constrained width, headers/footers/focus | Customer 360 and worklist content | **REUSE WITH MINOR CHANGES** |
| `components/app/AppDialog.tsx`; `ConfirmationDialog.tsx`; `CompactFormDialog.tsx` | Modal/form/confirmation primitives | Action-specific wording and API outcomes | **REUSE WITH MINOR CHANGES** |
| Tab/step patterns in `experience/components/AdminPageShell/` | Master-form sections, stepper and action rail | CRM section structure | **REUSE WITH MINOR CHANGES** |
| `components/common/DatePicker.tsx` | Custom date selection and formatting | Locale behavior and date validation review | **REUSE WITH MINOR CHANGES** |
| `pages/appointment/appointmentSchedulePicker.ts` | Five-date options, half-hour time choices, decorative availability | Real slot service and timezone policy | **DO NOT REUSE** availability logic |
| `pages/appointment/AppointmentBoard.tsx` | Status-grouped appointment cards | Real records/actions and CRM statuses | **EXTEND EXISTING IMPLEMENTATION** |
| `pages/appointment/AppointmentTimeline.tsx` | Date-grouped appointments with callbacks | CRE/task model and persisted actions | **EXTEND EXISTING IMPLEMENTATION** |
| `pages/appointment/AppointmentRescheduleDialog.tsx`; `AppointmentCancelDialog.tsx` | Scheduling and cancellation forms | Backend validation and atomic mutations | **EXTEND EXISTING IMPLEMENTATION** |
| `pages/appointment/AppointmentNewIntakeDialog.tsx` | Vehicle selection, complaints, advisor and pickup/drop capture | API lookups, persistence and capacity checks | **EXTEND EXISTING IMPLEMENTATION** |
| `components/common/AppointmentPreviewDrawer.tsx` | Appointment detail presentation | CRM DTO mapping and real outcomes | **REUSE WITH MINOR CHANGES** |
| Customer-profile UI within `pages/job-card/CreateJobCard.tsx`; `customerProfileData.ts` | Contact, vehicles, history, relationship and coverage concepts | Extract embedded UI, replace seeded lookup and identity model | **EXTEND EXISTING IMPLEMENTATION** |
| `pages/booking/BookingPreviewDrawer.tsx`; `bookingLogic.ts` | Booking details, activities and next-action helpers | Adapt sales-booking semantics to service CRM | **EXTEND EXISTING IMPLEMENTATION** selectively |
| `components/common/StatusBadge.tsx`; `VehicleAlertChip.tsx` | Domain statuses and visual indicators | Opportunity/task/complaint statuses | **REUSE WITH MINOR CHANGES** |
| `features/notifications/NotificationDrawer.tsx`; `types.ts` | Rich inbox UI and adapter contract | Authenticated CRM adapter and events | **EXTEND EXISTING IMPLEMENTATION** |
| `features/ai-document/AIDocumentDrawer.tsx` | Guided conversational document entry | New CRM messages, server conversation state and AI integration | **EXTEND EXISTING IMPLEMENTATION** for presentation |
| `experience/components/CommandPalette/` | Keyboard-oriented command selection | CRM commands and permissions | **REUSE WITH MINOR CHANGES** |
| `experience/components/EmptyStateGuide/`, `ValidationChecklist/`, `HelpDrawer/` | Reusable guidance, validation and help | CRM content | **REUSE WITH MINOR CHANGES** |
| `components/common/AttachmentsAndNotesSection.tsx` | Explicit placeholder upload/delete/notes UI | Entire persistence/upload behavior | **DO NOT REUSE** as functional attachment handling |

All abbreviated paths in this table are under `src/`.

**Grid caveat:** `CommonDataGrid` stores column-filter preferences, but the inspected rendering path assigns `filteredRows = rows`. Do not assume filter metadata automatically filters the collection.

**Calendar caveat:** Appointment board/timeline and Slot Master exist. A general CRE task calendar with durable task assignment and follow-up scheduling was not found.

---

## 7. Database and data architecture

### Actual persistence inventory

| Mechanism | Modules/evidence | Limitations |
|---|---|---|
| React component state | Appointments; numbering setup; many entry screens | Lost on remount/reload unless separately persisted |
| Module-memory arrays/maps | Customer, supplier, product, area, service type, warehouse mock adapter | No durable shared data or multi-user synchronization |
| localStorage | Sale/purchase documents, bookings, notifications, picklists, settings, translations, print templates, configuration fallbacks | Browser-local, synchronous, quota-limited; no general transactional integrity |
| sessionStorage | Job-card intake handoff | Session-local temporary data |
| IndexedDB | Parts requisition/order repositories | Development-only; browser-local |
| Server database | No source implementation established | Technology, deployment, backup, durability and access controls unverified |

### IndexedDB schema

**Evidence:** `src/pages/parts-purchase-requisition-1/partsProcurementDb.ts`.

Database: `aidms-parts-pr-1-demo`, version **2**.

| Store | Key/index |
|---|---|
| `documents` | `id` key path |
| `audit` | `id` key path; `documentId` index |
| `attachments` | `id` key path; `documentId` index |
| `meta` | Explicit keys |
| `receipts` | Explicit command-receipt keys |
| `partsPoDocuments` | `id` key path |
| `partsPoAudit` | `id` key path; `documentId` index |
| `partsPoAttachments` | `id` key path; `documentId` index |
| `partsPoCommandReceipts` | Explicit command keys |
| `partsPoMeta` | Explicit keys |

This is not a relational schema. No database-enforced foreign keys connect customers, vehicles, service visits or opportunities.

### Transactions, concurrency and idempotency

Positive source findings:

- Parts repositories use IndexedDB read/write transactions.
- Parts purchase-order commands can update purchase-order and requisition stores together.
- Command receipts prevent duplicate execution within that browser database.
- Purchase-order receipts check request signatures and actor identity.
- Document and line versions detect stale commands.
- IndexedDB upgrade blocking and version-change handling exist.
- Notification mutations use revisions, queues and Web Locks where available.

Important limits:

- These mechanisms do not establish distributed, server-side concurrency control.
- Generic localStorage document writes replace collections and do not provide equivalent transaction guarantees.
- Customer IDs/codes are generated in browser memory and are not globally coordinated.
- Engine request idempotency fields are contracts; server enforcement is unverified.
- Timestamp-generated workflow keys do not establish stable retry identity.

### Migration and seed strategy

- IndexedDB upgrades occur through `onupgradeneeded`.
- Parts requisition seeding creates **110** sample documents with a seed-version marker.
- Other modules use imported arrays, generated sample collections or empty in-memory stores.
- UI Studio and other browser stores use some versioned persistence envelopes.
- No server migration/seed pipeline was found.

### Master and transactional models

Useful existing TypeScript structures include:

- Customer, addresses, contacts, consent and KYC.
- Supplier/business partner, product, UOM and area.
- Service-type applicability, contract relations, billing and duration/meter concepts.
- Slots and employee tagging.
- Warehouse, hierarchy, capacity and audit.
- Purchase/sale documents and line references.
- Appointment customer voice and pickup/drop details.
- Customer-profile vehicles, visits, coverage and relationship health.

**Customer source fields:** `Customer` includes `sourceSystem` and `sourceReferenceId`. These are useful integration concepts but do not establish synchronization or deduplication.

### Search and pagination

- Customer and other masters retrieve browser collections and filter them locally.
- Generic master pagination slices a client collection.
- Warehouse mock pagination slices in-memory results.
- Notification cursors are offsets over locally filtered items.
- Parts repository listing uses `getAll()` followed by scope filtering.
- Global search builds its index from imported document collections.

No implemented server-side customer pagination, indexed CRM search or database query plan was established.

### Safe reuse and required additions

**Reuse as design input:** Customer/consent types, service applicability concepts, versioned commands, audit structures and repository interfaces.

**Do not reuse as the CRM database:** Fixture arrays, customer module memory, generic localStorage collections, seeded profile identity or development-only procurement IndexedDB.

Required durable CRM entities include:

- Tenant, dealership, branch, user and role.
- Customer, contacts, consent and vehicle ownership.
- Vehicle and odometer observations.
- Service visits, work lines and deferred advice.
- Service schedule/milestone definitions and eligibility evidence.
- Contracts, coverage and renewals.
- Opportunities, suppression, assignment and outcome history.
- Complaints, recovery cases and relationship interactions.
- Conversations, tasks and follow-ups.
- Appointments, resources, capacity and logistics.
- Verified conversions, invoice/payment references and contribution attribution.
- External-ID mappings, sync runs, command receipts and integration events.
- AI runs, tool calls, recommendations, evidence references and approvals.

These are recommended additions, not an existing schema or finalized database design.

---

## 8. Backend and integration architecture

### Backend availability

No source-backed server route, controller, business-service implementation, repository or server schema was found.

Frontend files under `src/engine/api` describe an expected backend. They must not be reported as implemented server endpoints.

### Existing client endpoint contracts

Unless stated otherwise, these are **frontend request definitions only**.

| Client path | Methods/purpose | Evidence |
|---|---|---|
| `/api/engine/rules/execute` | POST rule execution | `ruleEngineApi.ts` |
| `/api/engine/workflow/start`, `/resume`; `/instance/:id` | POST start/resume; GET instance | `workflowEngineApi.ts` |
| `/api/services/numbering/generate` | POST numbering | `numberingServiceApi.ts` |
| `/api/services/pricing/{calculate,validate-override,reprice}` | POST pricing operations | `pricingServiceApi.ts` |
| `/api/services/discount/{calculate,validate}` | POST discount operations | `discountServiceApi.ts` |
| `/api/services/tax/{derive-context,calculate}` | POST tax operations | `taxServiceApi.ts` |
| `/api/services/charge/{calculate,validate}` | POST charge operations | `chargeServiceApi.ts` |
| `/api/services/currency/{derive,exchange-rate,apply-rounding}` | POST currency operations | `currencyServiceApi.ts` |
| `/api/services/sale-order/{create-draft,update-draft,submit,cancel,hold,release,amend,close,reopen}` | POST sale-order commands | `saleOrderServiceApi.ts` |
| `/api/services/approval/{create-case,decision,escalate}`; `/case/:id`, `/task/:id` | POST commands; GET case/task | `approvalServiceApi.ts` |
| `/api/services/audit/write`; `/log/:entity/:id` | POST audit; GET log | `auditServiceApi.ts` |
| `/api/services/notification/send` | POST notification | `notificationServiceApi.ts` |
| `/api/services/integration-event/publish` | POST event | `integrationEventServiceApi.ts` |
| `/api/services/source-line-ledger/{generate-reference,validate-scope}`; `/:entity/:id` | POST commands; GET ledger | `sourceLineLedgerServiceApi.ts` |
| `/api/config/rule-sets`, `/workflows`, `/approval-matrix` | GET collections; POST/PUT records; DELETE supported records | `configurationApi.ts` |
| `/api/config/services` | GET, POST, PUT | `configurationApi.ts` |
| `/api/config/approval-categories` | GET | `configurationApi.ts` |

The files in the evidence column are under `src/engine/api/`. Abbreviated paths in each row share the first path's applicable prefix.

The warehouse HTTP adapter additionally defines `/api/warehouse-master` contracts for:

- Collection/detail reads, creation and versioned updates.
- Validation, activation, block/unblock/inactivation.
- Hierarchy and location creation.
- Identifier preview/validation/conflict retrieval.
- Quick-hierarchy patterns, preview, validation and commit.
- Location capacity reads/updates/validation and capacity-impact checks.
- Bulk location preview/commit.
- Import validation/commit and audit retrieval.

**Evidence:** `src/admin/masters/warehouse-master/services/warehouseApiAdapter.ts`. The inspected warehouse list imports the mock adapter instead.

### Request/response contracts

`src/engine/types/services.ts` defines a common request carrying:

- Tenant/entity/view/workflow/step/action identifiers.
- Header, lines, context, derived values and rule results.
- Correlation ID and idempotency key.

The response includes:

- `success`, completion status and typed `data`.
- Errors and warnings.
- Next action, retryability and user-intervention flags.
- Optional service reference.

This is a useful contract pattern. Broad `Record<string, unknown>` payloads and TypeScript casts do not provide runtime validation.

### HTTP behavior

`engineRequest`:

- Reads `VITE_API_BASE_URL`, defaulting to the current origin.
- Adds JSON headers and a generated correlation ID.
- Optionally reads a bearer token from browser localStorage.
- Normalizes network, HTTP and invalid-JSON failures.

No shared timeout, cancellation, automatic retry, response-schema validation or server-state cache was found in this client.

The warehouse client uses a different error shape and sends `If-Match` on selected updates. It does not share the engine client’s authentication mechanism.

### Integration readiness

| Concern | Assessment |
|---|---|
| API versioning | Existing client paths are unversioned. |
| Business-service separation | Frontend contracts/hooks exist; server separation cannot be verified. |
| External identifiers | Some customer source fields and entity references exist. No unified mapping implementation. |
| Synchronization | No verified connector, incremental synchronization worker or reconciliation pipeline. |
| Idempotency | Present in some contracts and browser command repositories; server enforcement absent from evidence. |
| Duplicate prevention | Local checks exist in selected modules; no CRM-wide durable uniqueness strategy. |
| Authentication/authorization | Incomplete as an independently deployable application. |
| API-first suitability | Useful patterns to borrow, but a new server implementation is required. |

---

## 9. AI and intelligence readiness

### What actually exists

**Evidence:** `src/features/ai-document/intentParser.ts`, `entityExtractor.ts`, `documentCreationEngine.ts`, `aiDocumentService.ts`, `AIDocumentDrawer.tsx`.

- `parseIntent` recognizes sale-order and purchase-order commands through regular expressions.
- Confidence values are fixed values associated with pattern matches.
- `extractEntities` extracts quantities, discounts and charges using regular expressions.
- A deterministic conversation state machine progresses through document entry.
- Party and product searches use local arrays.
- Preview totals are calculated locally.
- Save operations create browser-stored purchase/sale documents.

Additional deterministic intelligence exists in:

- `src/search/voiceCommand.ts`: command interpretation.
- `src/pages/job-card/customerProfileData.ts`: coverage state and upsell suggestions.
- `useCodeGenerationPolicyRecommendations.ts`: rule-based setup guidance.
- UI Studio behavior rules: show/hide/enable/disable evaluation.

### Readiness matrix

| Capability | Status |
|---|---|
| AI provider configuration | Not found |
| Server-side model access | Not found |
| Model tool/function calling | Not found |
| Structured model output validation | Not found |
| Conversational interface | Implemented in source for guided document entry |
| Prompt management | Hardcoded deterministic messages; no LLM prompt system found |
| Agent orchestration | Not found |
| AI execution logging | Not found |
| Evidence-grounded model validation | Not found |
| Provider fallback | Not found |
| Token/context management | Not found |
| General natural-language business queries | Not implemented |
| Multilingual communication generation | Not implemented |
| Conversation-to-CRM action extraction | Not implemented |

Customer-profile upsell logic is a particularly important boundary: `getUpsellOpportunities` returns no suggestions for non-seeded profiles. It is not a general opportunity engine operating over the customer master.

### Appropriate implementation location

The repository’s separation between `features`, typed API clients and shared UI offers a useful organizational precedent.

For Service Autopilot:

- Place provider access, tools, evidence retrieval and AI execution records in a new server layer.
- Keep CRM conversation UI in a dedicated frontend feature.
- Use validated CRM APIs as tool boundaries.
- Require deterministic business checks before applying model-proposed changes.

No existing AI runtime should be assumed available.

---

## 10. Performance and scalability

| Area | Source finding | Implication |
|---|---|---|
| Server filtering/pagination | No implemented CRM server found | Must be added |
| Database indexes | Browser audit/attachment `documentId` indexes exist | Not customer/opportunity search infrastructure |
| Large collection retrieval | Parts repositories call IndexedDB `getAll()` | Full collection enters browser memory |
| Grid rendering | Starts with 80 rows, adds batches of 60 above a threshold of 90 | Reduces initial DOM work, not retrieval or processing cost |
| Grid grouping | Grouped mode uses all sorted rows | Can bypass incremental-rendering benefits |
| Sorting/search | Array processing over supplied/imported collections | Cost grows with collection size |
| Global search | Imported fixture-based index | Can diverge from newly persisted records |
| Charts | Aggregate supplied rows in the browser | Cannot establish complete totals for a paginated dataset |
| Bulk processing | Warehouse mock import/bulk tools and transactional parts commands exist | Useful patterns, not a scalable processing service |
| Caching | Local preferences and browser stores | No established server cache/invalidation strategy |
| Incremental updates | Custom events, storage events and notification subscriptions | Browser coordination, not a verified live server stream |
| Concurrency | Selected browser repositories use versions/transactions | Most modules lack equivalent guarantees |
| N+1 queries | No server queries available to inspect | Cannot assess database N+1 behavior |
| Synthetic datasets | A 110-record requisition seed exists | No lakh-scale generation or benchmark established |

**Conclusion:** The repository provides UI techniques that may support a performant application after architectural changes. It does not demonstrate scalability to one lakh customers or vehicles.

Required foundations include bounded server queries, indexed search, aggregate endpoints, background opportunity processing, atomic appointment capacity enforcement and measured dataset benchmarks.

---

## 11. Testing and technical health

### Source-verified test assets

A source inventory found:

- **710 files under `src`.**
- **49 test files.**
- **20 Storybook story files.**

Representative coverage includes:

- Parts requisition/order domain and command behavior.
- Receipt validation and presentation.
- Warehouse hierarchy, capacity, governance, imports and UI markup.
- Document storage.
- Grid CSV safety and semantic rendering.
- Localization.
- Notification domain, adapters, presentation and navigation.
- Booking validation and follow-ups.
- AI-document intent/entity parsing.
- UI Studio validation, persistence, rules and routing.
- Print-builder services and menu/grid preferences.

Tests commonly use Vitest, pure functions and `react-dom/server` static markup. For example, warehouse component tests explicitly use static markup rather than React Testing Library.

### Checks performed

- Read-only file and route inventory.
- Dependency manifest and lockfile parsing.
- Targeted source and configuration inspection.
- Git status comparison.
- A static scan of literal relative imports under `src`.

The import scan found **no unresolved literal relative imports**. It is not a TypeScript compilation, package-resolution check or runtime test.

### Maintainability concerns

- Approximately 40,132 lines in the global brand stylesheet.
- Approximately 7,469 lines in `CreateApprovalWorkflow.tsx`.
- Approximately 6,995 lines in `CreateVehicleInspection.tsx`.
- Approximately 6,900 lines in `CreateJobCard.tsx`.
- Similar patterns and substantial duplication across transaction forms.
- Multiple storage abstractions and HTTP error contracts.
- README scope no longer matches current source.
- Tests are excluded from application TypeScript checking.
- Strict TypeScript checking is not enabled.
- UI Studio runtime rendering is materially less complete than its builder infrastructure.
- Several unrelated modules can display success without a durable write.

### Security-relevant findings

- Browser-only scope and permission checks are not trusted server authorization.
- Demo user/workspace identities are used by notifications.
- Customer types include sensitive identity, contact, consent and KYC fields; current browser storage patterns should not become the production CRM security model.
- Placeholder bearer-token retrieval is not a complete authentication/session design.
- Engine response payloads are cast to types without runtime validation.
- CSV export includes formula-neutralization logic and tests—a useful existing protection.
- Parts receipt commit is explicitly blocked until persistence, stock ownership, reconciliation and audit integrations are connected.

No secrets, customer records or fixture identities are reproduced here. Environment secret files and live business data were not needed for this assessment.

### Regression priorities for later implementation

- Navigation, menus and legacy aliases.
- Drawer focus, stacking and mobile width.
- Grid selection, sorting, export and preferences.
- Theme/localization direction changes.
- Customer identity and consent handling.
- Appointment capacity, rescheduling and cancellation.
- Opportunity duplicate prevention and lifecycle transitions.
- Replayed commands and concurrent updates.
- Conversion attribution and invoice/payment reconciliation.
- AI evidence links, permissions and action confirmation.

No tests, builds, lint suites, browser automation or application servers were run.

---

## 12. Service Autopilot feature-by-feature reuse assessment

Complexity is relative to a credible API-backed implementation, not just adding a screen.

| Target feature | Existing reusable capability | Evidence/file path | Reuse classification | Required changes | Complexity | Risk |
|---|---|---|---|---|---|---|
| AI operational/growth dashboard | KPI cards and charts | `src/components/common/CatalogueInsightCards.tsx`, `DataGridChartDrawer.tsx` | **EXTEND EXISTING IMPLEMENTATION** | CRM aggregates, verified metrics and evidence-backed explanations | High | High: misleading metrics |
| Multiple free-service milestones and recurring paid services | Service-type duration/meter/applicability concepts | `src/admin/masters/service-type-master/types/serviceTypeMaster.types.ts` | **DEVELOP NEW** | Durable schedule definitions, eligibility evaluation and opportunity lifecycle | High | High: incorrect eligibility |
| RSA, extended warranty and AMC opportunities | Coverage-state and seeded upsell logic | `src/pages/job-card/customerProfileData.ts` | **EXTEND EXISTING IMPLEMENTATION** | Real contracts, eligibility, source evidence and configurable rules; RSA support | High | High |
| Future advice/deferred work | Future-advice UI/data concepts in service forms | `src/pages/job-card/CreateJobCard.tsx`, `jobCardCatalogueData.ts` | **EXTEND EXISTING IMPLEMENTATION** | Persist advice, ownership, due logic and closure evidence | Medium–High | High |
| Recovery, retention and complaint intelligence | Relationship health, escalation and visit concepts | `src/pages/job-card/customerProfileData.ts` | **DEVELOP NEW** | Real complaint/survey inputs, recovery cases and explainable scoring | High | High |
| Consolidated customer opportunity worklist | Grids, filters and saved catalogue views | `src/components/common/CommonDataGrid.tsx`, `CatalogueViewSelector.tsx` | **EXTEND EXISTING IMPLEMENTATION** | Customer-level aggregation, assignment and server queries | High | High |
| Customer 360 | Customer master plus embedded service profile | `src/admin/masters/customer-master/`; `src/pages/job-card/customerProfileData.ts` | **EXTEND EXISTING IMPLEMENTATION** | Canonical customer/vehicle relationships and real history | High | High |
| Agentic investigation/orchestration/NBA | Typed API and conversation patterns | `src/engine/types/services.ts`, `src/features/ai-document/` | **DEVELOP NEW** | Server model runtime, tools, evidence, policy and audit | High | High |
| Multilingual communication and conversation-to-action | Localization and conversation UI | `src/localization/`, `src/features/ai-document/AIDocumentDrawer.tsx` | **EXTEND EXISTING IMPLEMENTATION** | Model/channel integrations, consent checks and validated action extraction | High | High |
| Appointment lifecycle, pickup/drop and capacity | Intake, dialogs, board and timeline | `src/pages/appointment/` | **EXTEND EXISTING IMPLEMENTATION** | Durable API, real slot model, atomic capacity and logistics | High | High |
| CRE calendar/tasks/follow-ups | Appointment timeline and booking next-action logic | `src/pages/appointment/AppointmentTimeline.tsx`, `src/pages/booking/bookingLogic.ts` | **EXTEND EXISTING IMPLEMENTATION** | General task/calendar model, ownership and reminders | Medium–High | Medium–High |
| Natural-language business assistant | Search panel and guided document drawer | `src/components/common/GlobalSearchPanel.tsx`, `src/features/ai-document/` | **DEVELOP NEW** | Authorized structured queries, evidence and actionable result contracts | High | High |
| Verified conversions/revenue/contribution | Transaction type concepts only | `src/pages/sale-invoice/`, `src/stores/documentStore.ts` | **DEVELOP NEW** | Authoritative events, reconciliation and attribution ledger | High | High |
| DMS-independent APIs/integration | HTTP client and correlation/idempotency contracts | `src/engine/api/apiClient.ts`, `integrationEventServiceApi.ts` | **DEVELOP NEW** | Independent backend, connectors, external-ID mapping and sync | High | High |
| Responsive desktop/tablet/mobile | Shell, overlays and responsive CSS | `src/components/common/AppShell.tsx`, `src/styles/excellon-brand-guidelines.css` | **REUSE WITH MINOR CHANGES** | CRM layouts and device/accessibility verification | Medium | Medium |
| Lakhs-scale queries/processing | Typed interfaces and limited incremental rendering | `src/components/common/CommonDataGrid.tsx`, `partsRepository.ts` | **DEVELOP NEW** | Indexed backend, bounded queries, workers and benchmarks | High | High |

Selected low-level utilities and visual primitives may qualify for **REUSE AS IS** after their existing imports and styles are included. None of the 16 target capabilities qualifies as an end-to-end **REUSE AS IS** feature.

---

## 13. Integration options

| Option | Benefits | Costs and risks | Fit |
|---|---|---|---|
| **A. Extend the existing project directly** | Immediate access to all screens and styling | Broad regression surface; fragmented persistence; inherited dealership coupling; current worktree dependencies | Suitable for a visual extension, weak fit for an independent CRM |
| **B. Isolated module inside the project** | Reuses providers/shell; can keep CRM code and API boundary separate | Still shares dependencies, global CSS, navigation and release lifecycle | Practical when repository continuity is more important than application independence |
| **C. Separate application using selected foundations** | Clean API/database ownership; avoids inheriting simulated writes and fixture identity; reduced impact on existing screens | Requires initial extraction and setup; CSS dependencies must be selected carefully | **Recommended for the stated independent, API-first application** |

### Recommendation

Use **Option C**, extracting a small set of UI foundations and adapting their data boundaries.

The repository has considerable UI value but no verified backend/database platform to preserve. Extending every existing abstraction would consume time reconciling browser stores and dealership document workflows.

For the hackathon, prioritize extraction of:

- Theme tokens and minimal styling.
- Shell and page headers.
- Grid, filter and KPI primitives.
- Drawers/dialogs and form controls.
- Appointment presentation.
- Localization infrastructure.
- Notification adapter/interface patterns.

Avoid moving the complete admin catalogue, workflow configuration suite or UI Studio into the initial CRM application.

This is a recommendation based on source architecture. No new application, database, API or dependency was created.

---

## 14. Final assessment and implementation implications

### Existing strengths

- Broad, domain-relevant dealership UI coverage.
- Reusable configurable grids and catalogue experiences.
- Strong drawer, form, help and status presentation investment.
- Existing customer, consent, vehicle and service concepts.
- Appointment logistics and multiple presentation modes.
- Selected examples of command idempotency, optimistic concurrency and audit.
- Useful tests and Storybook assets.
- Provider/adapter patterns that can separate presentation from new services.

### Critical gaps

- No supplied server application or durable shared CRM database.
- No verified authentication, tenant isolation or server authorization.
- No canonical customer/vehicle/service identity.
- No general opportunity engine or lifecycle store.
- No real appointment-capacity enforcement.
- No model provider or agent runtime.
- No communication-channel integration.
- No verified revenue/conversion attribution.
- No measured large-dataset performance.

### Components and behaviors not to carry forward unchanged

- Generic mock master list/form persistence.
- Decorative appointment availability.
- Seed-specific customer matching and upsell gating.
- localStorage as the authoritative CRM database.
- Development-only IndexedDB as a shared production store.
- Success-only save handlers.
- Hardcoded identity, branch and tenant context.
- Fixture-based global search.
- Placeholder attachments/notes behavior.
- UI Studio as a supposedly complete dynamic form runtime.
- Sale Order V2’s local-first, unawaited workflow submission pattern.

### Required additions

| Layer | Required capability |
|---|---|
| Database | Canonical CRM entities, relationships, durable constraints, query indexes, migrations and synthetic seed tooling |
| Backend | Authentication/context, customer 360, opportunities, tasks, appointments, metrics, integration ingestion, concurrency and audit |
| Frontend | CRM dashboard, customer worklist, opportunity detail, customer 360, CRE calendar and verified outcome flows |
| AI | Server provider access, tool schemas, evidence retrieval, structured output validation, run logs and action controls |
| Integration | External-ID mapping, connector adapters, retries, idempotent ingestion and reconciliation |
| Verification | Targeted domain/API tests, user-flow tests and representative dataset benchmarks |

### Suggested implementation sequence

This sequence is an assessment recommendation, not work performed:

1. Resolve the hackathon’s required end-to-end demonstration and authoritative data sources.
2. Establish independent API/database ownership and tenant/customer/vehicle identity.
3. Reuse selected UI primitives to build customer 360 and the customer-level worklist.
4. Implement deterministic opportunity generation with evidence and duplicate prevention.
5. Connect tasks, appointments and atomic capacity updates.
6. Add server-side AI investigation and communication assistance over those validated APIs.
7. Add conversion verification and dashboard aggregation.
8. Validate core flows, mobile layouts, concurrent actions and dataset behavior.

### Time-saving opportunities

The strongest savings are in **presentation and interaction design**. Existing components can shorten the path to polished catalogue, drawer, filter, appointment and customer-profile experiences.

Backend, data integration, opportunity eligibility, AI orchestration and verified attribution require new implementation. Their effort should not be estimated as simple screen reuse.

### Product Owner decisions still required

- Which capabilities must work end to end within 12 hours?
- What constitutes a verified conversion: booking, attended visit, finalized invoice or collected payment?
- Which source owns customer identity, vehicle ownership and service history?
- How are free-service milestones and paid recurrence calculated?
- How should overlapping opportunities be combined or suppressed?
- Which contract products, eligibility rules and renewal windows apply?
- What actions may AI execute, and which require human confirmation?
- Which languages and communication channels are essential?
- Are external messaging and DMS credentials available?
- What resource defines appointment capacity: bay, advisor, technician, duration or branch?
- What dataset and response-time targets constitute acceptance?
- Must the CRM share the current application’s navigation/release lifecycle?

### Confidence

| Area | Confidence |
|---|---|
| Dependency versions, entry points and route organization | High |
| Inspected save behavior and persistence mechanisms | High |
| Reusable UI implementation | High for source behavior; runtime appearance unverified |
| Absence of backend source in this checkout | High |
| External backend availability | Unverified |
| AI runtime readiness | High confidence that no implementation was established in inspected source |
| Tests/build passing | Unverified |
| Security of a deployed application | Unverified |
| One-lakh-record performance | Unverified |
| Full 16-feature delivery within 12 hours | Unsupported by current evidence |

---

## 15. Technical context summary for another AI assistant

*Approximately 1,300 words.*

The assessed repository is a React and TypeScript dealership-management interface whose README still describes a Purchase Requisition UI. Current source is considerably broader: procurement, parts purchasing, sale orders, allocation, invoices, delivery, appointments, job cards, vehicle inspection, sales bookings, administration and several configuration builders. Treat the README as incomplete historical documentation. The assessment covered the current working tree, which contains pre-existing modifications and untracked booking and notification modules. Those two features must not be assumed available in a clean committed checkout.

The root project uses React and React DOM 19.2.5, React Router DOM 7.14.2, MUI Material 9.0.0, Emotion 11.14.x and Recharts 3.8.1 according to the lockfile. Tooling includes TypeScript 6.0.2, Vite 8.0.8, Tailwind 4.2.2, Vitest 4.1.5 and Storybook 8.6.x. Storybook’s locked Vite integration declares support for Vite 4–6, creating a source-verifiable peer mismatch with Vite 8. Some Storybook packages also resolve to different patch versions. No install, build or test run was performed, so actual execution compatibility remains unverified.

`src/main.tsx` mounts a HashRouter and localization, theme, menu and notification providers. `src/App.tsx` manages route-level filter state, navigation, an error boundary and a development viewport simulator. Route paths, lazy screen imports and rendering are separated under `src/routes`. Transaction features live under `src/pages`; administrative masters are under `src/admin/masters`. Shared primitives are divided between `src/components/app`, `src/components/common` and `src/experience/components`. Existing hash routes and legacy aliases are centralized, making navigation understandable without running the application.

The decisive architectural limitation is that no backend application source, backend manifest or server database schema was found. The local `backend` directory contains only dependency artifacts. Files under `src/engine/api` are frontend HTTP clients, not proof of implemented endpoints. They define rule execution, workflow start/resume, pricing, tax, discounts, approval, audit, notifications, integration events, source-line ledgers and configuration CRUD. `engineRequest` uses native fetch, `VITE_API_BASE_URL`, JSON headers, correlation IDs and placeholder bearer-token retrieval from localStorage. It normalizes failures but does not provide runtime response validation, shared cancellation or a complete retry/cache system.

Persistence is fragmented. Customer master uses an initially empty module-memory array. Supplier, product, area, service type and warehouse modules use seeded memory stores or mock adapters. Generic master lists generate records; generic forms simulate save completion with timers. Sale and purchase orders use a shared localStorage document store. Bookings, notification inboxes, settings, picklists, translations and print templates also use browser persistence. Appointment mutations are held in the catalogue component’s state. These mechanisms cannot be treated as a durable, shared, multi-user CRM database.

Parts procurement contains stronger domain/repository examples. Its native IndexedDB database, version 2, stores requisitions, orders, audit, attachments, metadata and command receipts. Commands use transactions, document/line versions and duplicate-command receipts. Purchase-order execution can update requisition impact in the same browser transaction. However, opening this database explicitly rejects production usage when development mode is off. Listing retrieves complete collections with `getAll()`. These patterns are useful references for new server commands, but the browser database itself should not become Service Autopilot’s backend.

Several polished screens have incomplete save semantics. Purchase requisition, job-card and inspection save handlers validate inputs, prepare JSON and open success dialogs. They do not establish durable business writes. Receipt and several sales-document screens similarly stop at presentation or local interaction. Parts receipt is more explicit: commit is blocked until verified persistence, PO reconciliation, stock ownership/idempotency and atomic audit integrations exist. Sale Order V2 saves locally and then fires an unawaited workflow call with empty tenant/header/line context. Do not copy that pattern for verified CRM outcomes.

Appointments offer substantial presentation reuse: intake, vehicle/complaint selection, advisor choice, pickup/drop fields, previews, status boards, timelines, rescheduling and cancellation dialogs. Their current mutations update page state. Conversion to a job card only changes status to `Inward`; it does not create a job card. Scheduling availability in `appointmentSchedulePicker.ts` is decorative and hash-generated. The summary’s hourly capacity is placeholder configuration. Slot Master separately generates slots using mock branch hours, breaks and holidays; an operational connection between Slot Master and appointment booking was not established.

Customer master types provide useful concepts: contacts, addresses, language preferences, channel/purpose consent, KYC and source-system references. Customer activation and save validation functions exist. Rich customer-profile concepts also appear in `src/pages/job-card/customerProfileData.ts`, including vehicles, visits, relationship health, escalation, coverage expiry and upsell suggestions. The richer profile is seeded; other records receive sparse profiles derived from the current job card. Upsell suggestions are explicitly gated to seeded profiles. Reuse the concepts and selected UI, then replace identity, lookup and history with canonical server data.

The strongest reusable components are `CommonDataGrid`, `MasterDataTable`, `CatalogueInsightCards`, `DataGridChartDrawer`, catalogue filters/views, form controls, drawers, dialogs, page headers, status badges and appointment presentation. `CommonDataGrid` supports configurable columns, sorting, selection, grouping, export and browser preferences. Incremental rendering starts with 80 rows and adds 60-row batches, but the full collection remains loaded and grouping renders all sorted rows. Stored column-filter metadata does not itself filter rows in the inspected path. Add explicit server filtering, pagination and aggregate contracts.

The theme system combines CSS tokens, dynamic brand themes, MUI themes, Tailwind and inline styling. Localization supports English, Hindi, Arabic, Tamil and Marathi, with document direction and translation persistence. Many business strings remain hardcoded. Responsive navigation switches behavior at 1024px; extensive CSS includes mobile/tablet bands and viewport-constrained overlays. The main brand stylesheet is approximately 40,132 lines, so copying it wholesale brings coupling and regression risk. Accessibility foundations exist, but browser, screen-reader and touch behavior were not tested.

No LLM provider integration was established. The “AI document” feature uses regular-expression intent/entity parsing, fixed confidence values, hardcoded conversation messages, local party/product arrays and browser document saves. Voice commands are deterministic, and header speech recognition is configured for `en-US`. There is no verified server model access, tool calling, agent orchestration, structured model-output validation, provider fallback, token management or AI execution audit. Service Autopilot needs new server-side AI infrastructure operating through authorized, validated CRM tools and evidence references.

A static inventory found 49 tests and 20 stories under `src`; a literal-relative-import scan found no unresolved paths. Tests cover selected domain logic, browser adapters, static markup, localization, notifications, bookings, builders and storage. Their existence does not establish passing tests or complete business coverage. No application, tests, build, dependency installation or browser automation was run. There is no benchmark supporting one lakh customers. The recommended direction is a separate API-first Service Autopilot application with its own durable data model, extracting selected UI foundations and building one credible end-to-end workflow before expanding breadth.

---

## 16. Assessment execution record

**Files changed during the repository assessment:** None. Existing modifications and untracked files were preserved. This Markdown file was subsequently created at the user's explicit request to save the completed assessment; no application source, configuration, database or dependencies were changed.

**Read-only commands used during the assessment:**

- `Get-Content` for targeted source/configuration reads.
- `rg` and `rg --files` for bounded discovery and source searches.
- Directory listing for repository structure.
- `git status --short` and `git ls-files backend`.
- Inline Node scripts for lockfile parsing, source/test/story counts and literal-relative-import checking.

Initial lockfile parsing attempts encountered PowerShell JSON/quoting limitations; parsing subsequently succeeded through an inline Node script. No application code was executed by those scripts.

**Intentionally not run:** Development/production servers, package installation, builds, full tests, lint/format commands, Storybook, browser automation, screenshots, migrations, seed execution or database commands.

**Manual verification in VS Code:**

1. Open the cited save handlers and follow their storage/API calls.
2. Compare `routeConfig.ts` with route-rendering files.
3. Inspect `getSlotCapacityStatus` and appointment mutation handlers.
4. Review `customerService`, `documentStore` and `partsProcurementDb`.
5. Inspect the lockfile’s Storybook peer dependencies.
6. Confirm pre-existing working-tree changes in Source Control before extracting reusable code.
