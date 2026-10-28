# Shared UI extraction: browser verification

Date: 2026-10-22. Scope: the six completed shared-component/hook extractions. Result: **browser smoke checks completed for the reachable flows documented below; not an unconditional regression sign-off**.

The user authorized running the app/browser checks by continuing the proposed verification step. The initial pass changed no application code. In the authorized follow-up, the Picklist import below was corrected and its blocked checks rerun. Tests used the existing dependencies and Vite at http://127.0.0.1:5174; port 5173 was already occupied and was left alone. Each test server was stopped and temporary browser tab closed afterward; the initial viewport override was also reset.

## Observed results

| Area | Screens / actions actually checked | Result |
|---|---|---|
| TagSelect | Financier: add/remove Vehicle; Insurance: add/remove Motor; Transporter: add/remove India | Chips appeared and disappeared; selected options were excluded from the dropdown and returned on removal. No partner was saved. Both compact and rounded variants were exercised. |
| FilterChoiceGroup | Purchase Requisition: search/no-results, two supplier choices, All and Apply; Job Card: customer choice/All; Vehicle Inspection: customer search; Appointment: customer choice/All and no-results | Tested choices/search behaved as expected. These are interaction smoke checks, not exhaustive validation of every section or saved filter combination. |
| SwitchControls | Numbering: Default Prefix click then Space; Business Settings: Space toggle then restore; KYC: view-only disabled switch and editable Space toggle/restore; Picklist: both Add Level toggles and Add Value Is Active/Is Default | Tested state/style/aria-checked changes worked. Original states were restored without saving. All four live Picklist shared-toggle call sites were exercised after the import fix. The fifth is inside the unrendered legacy ConfigDrawer (see source trace below). |
| useAnchoredPopoverEffects | All six popover types in each of Job Card and Vehicle Inspection: PriorityReason, RepeatVisit, HexUpdate, ValueAddServices, RecallDeclineReason and PriorityDelayReason | All 12 implementations were opened with demo data across the initial/follow-up passes. Specific close, tab, scroll and responsive checks are recorded below; this does not mean every action, content variant or viewport was tested. |
| CatalogueSplitViewShell | Split view opened on all five catalogues. Purchase Requisition: select another row, add/remove Status field, single/two-column preview layout. Sale Order: seven-field settings drawer. V2: desktop/mobile rendering | Tested views rendered their preview sections. PR selection updated its preview; changing fields updated the compact list. PR showed max 8 and Sale Order max 7. A 390×844 V2 viewport had document clientWidth/scrollWidth 390 (no document-level horizontal overflow). This is not comprehensive mobile content/focus validation. |
| AttachmentsAndNotesSection | Purchase Requisition Additional Details and Job Card Warranty & More | Sample file and notes fields rendered. PR notes accepted typing and reset on section remount, matching their uncontrolled lifetime. Upload/delete functionality was not added or claimed. Vehicle Inspection's current tabs did not expose this section. |

Draft interactions were not submitted with document/configuration Save actions. The initial Job Card intake attempt did not expose data-dependent triggers. The follow-up opened seeded edit records instead, which exposed the remaining popovers in the real forms without fixtures, route changes or production code edits.

## Remaining-flow follow-up

Seeded records ending 00821 supplied repeat/hex/VAS/recall data in both document families; records ending 00774 supplied overdue priority SLA data. No recall was accepted/declined, no delay reason was submitted, no VAS service was resolved and no document was saved.

- Job Card RepeatVisit showed matched previous-visit details and closed through its close button. HexUpdate showed ECU/version details, stayed within the 390-pixel viewport horizontally and closed on Escape.
- Job Card VAS rendered Renewals, Opportunity and Active content; after reopening and allowing effects to settle, Renewals was selected again. Escape closed it. An immediate same-call read briefly saw the previous tab before the reset effect settled; the subsequent visible snapshot confirmed the intended default.
- Both RecallDeclineReason implementations opened from the enabled Hydraulic hose clamp recheck recall and displayed the reason selector. Escape closed the popover and its parent recall drawer. This existing propagation behavior was retained, not modified. Safety-critical recall Decline remained disabled in the inspected drawer.
- Job Card PriorityDelayReason opened on an overdue seeded record, displayed its reason choices and closed on Escape.
- Vehicle Inspection RepeatVisit showed previous-inspection details and closed through its close button. HexUpdate showed ECU/version data and closed on an outside heading click. VAS rendered all three categories and closed on Escape.
- At 1024×500, PageDown scrolled the Inspection content container from scrollTop 0 to 173. The open VAS tooltip top was 188 pixels while the trigger bottom was 180, retaining the existing 8-pixel gap after scrolling.
- Vehicle Inspection PriorityDelayReason displayed the overdue message and reason choices. After resize to 390×844 and effect settlement, its rectangle was left 12, right 378, width 366, within the existing horizontal margins. Escape closed it. Immediate measurements after resizing can precede the effect update; final values were read after a fresh screenshot.
- Picklist Add Value Is Active and Is Default each changed style on click and returned to the original style on Space. Drafts were not saved and the page was reloaded afterward.

### Why two controls are not reachable in the current UI

Vehicle Inspection: [VEHICLE_INSPECTION_LAYOUT](../src/utils/formLayoutRegistry.ts) defines six default sections; none contains the attachments field. Maintenance & Check uses maintenanceCheckPlaceholder and Additional Jobs uses additionalJobsPlaceholder. [CreateVehicleInspection](../src/pages/vehicle-inspection/CreateVehicleInspection.tsx) still implements the attachments rendering case, but the current layout does not select it. Its normal layout loader uses a published layout when present, a legacy stored layout next, then the default. No layout was published or altered during testing. Exposing attachments would be a separate UI change requiring approval.

Picklist: [PicklistMasterPage](../src/admin/masters/PicklistMasterPage.tsx) declares the legacy ConfigDrawer and its isActive Toggle but has zero ConfigDrawer JSX render calls. Configuration New/Edit navigate to dedicated PicklistFormPage routes. This fifth legacy shared-toggle call site is therefore not available through the current page; it was not forced into the UI. The four live Level/Value shared-toggle call sites have now been exercised.

## Resolved blocker: Picklist import

The original [PicklistMasterPage.tsx](../src/admin/masters/PicklistMasterPage.tsx) imported `{ MasterFilterDrawer }` as a named export. [MasterFilterDrawer.tsx](../src/components/common/MasterFilterDrawer.tsx) exports the component as default. Before the fix, visiting `/admin/master/picklist-master` displayed:

> The requested module '/src/components/common/MasterFilterDrawer.tsx' does not provide an export named 'MasterFilterDrawer'

`git show HEAD:src/admin/masters/PicklistMasterPage.tsx` contains the same named import, confirming the blocker predates the switch extraction. Its existing drawer props match the default component's open/title/description/fields/onClose/onReset contract on inspection.

Authorized follow-up: changed that single import to default. Browser verification then confirmed the page loads, the Picklist Levels filter drawer opens, selecting Region District reduces five levels to two and Reset restores five, and both Add Level setting toggles change appearance on click and return to their original state on Space. No configuration or level was saved. A reload discarded temporary drawer state. The missing-export error was not observed in this follow-up.

## Other observations and limits

- Sale Order view-mode buttons have no accessible names or title attributes. Their layout-grid/columns icons distinguish them visually. The extraction did not change these parent controls; no accessibility behavior was altered during this pass.
- The browser console reported `disableEscapeKeyDown` being forwarded to a DOM element. Origin and pre-extraction status were not established in this pass. Do not attribute it to a particular extraction without tracing it.
- The Picklist follow-up logged a React warning about mixing border shorthand and borderColor during rerender. Its origin was not established; no style changes were made as part of the import fix.
- The AppDrawer TS2322 diagnostic was resolved in the type-only follow-up below; no full build was attempted.
- Vehicle Inspection's shared attachment section remains browser-unverified because it is absent from the current layout, as traced above. Its isolated comparison against the original section still applies; no layout configuration was changed to expose it.
- There are no pre-refactor browser screenshots. Current screenshots and interaction checks cannot establish pixel-for-pixel equivalence or guarantee zero regressions.
- All permission combinations, popover content/action variants, resize/scroll/focus cases, field-limit boundaries, sorting/filter disappearance/reappearance and every responsive breakpoint were not exhaustively checked in the browser. All 12 popover implementations have basic browser coverage, with representative scroll/resize checks; earlier isolated/source comparisons remain complementary evidence, not exhaustive browser coverage.

## AppDrawer type-only follow-up

`getMasterOverlayBackdropSx` now infers its object return type and validates it with `satisfies SxProps<Theme>`, instead of declaring the wider union that also permits arrays. AppDrawer source is unchanged, and comparing the helper's transpiled JavaScript before and after produced identical output.

The targeted AppDrawer no-emit check passed with zero diagnostics. A supplemental dependency check produced three diagnostics before and two afterward: only the AppDrawer error was removed. The existing AppDialog `disableEscapeKeyDown` prop error and EnterpriseFilterDialog paper-style array error remain outside this task.

In Picklist Levels, the filter drawer opened, closed through its close button, reopened, closed with Escape and reopened again. No records were saved. The temporary browser tab was closed and the server started for this check was stopped.

## Evidence and commands

Screenshots were saved as `picklist-regression-blocker.png`, `purchase-requisition-split-desktop.png`, `picklist-regression-fixed.png`, `inspection-sla-mobile-regression.png` and `appdrawer-type-fix-verified.png` in this chat's visualization artifact directory. They capture the original route error, rendered PR split view, loaded Picklist Levels page, settled mobile Inspection SLA popover and verified filter drawer respectively. They do not provide pre-extraction visual baselines for the shared controls.

Commands used: targeted package/route/component/AGENTS reads and rg searches, scoped git status/diff and git show for blocker provenance; `node node_modules/vite/bin/vite.js --host 127.0.0.1` to run the local app, then Ctrl+C to stop that server. The initial sandbox start failed with spawn EPERM; the approved elevated retry started successfully on 5174. Browser actions used the available in-app browser tools and its temporary viewport override.

Intentionally not run: full build, full test suite, lint/format-all, Storybook, dependency installation, production server or deployment.

The drawer follow-up also used the installed TypeScript compiler API for targeted no-emit diagnostics and an in-memory before/after JavaScript comparison. In VS Code, inspect the helper's inferred return type and its `satisfies` constraint, then review the two-line source diff; AppDrawer's rendering and handlers remain unchanged.

Manual verification in VS Code: inspect the corrected default import in the two linked files, compare the scoped Picklist diff with HEAD and follow the [component catalogue](ui-component-catalogue.md) for the extracted controls' consumers. The Picklist blocker is resolved; the other coverage limits above still apply before calling verification complete.
