# UI component implementation catalogue

Verified by static source inspection on 2026-10-22. This document records implementation and adoption; it does not approve a redesign or a migration.

Browser verification update: see the [regression verification report](ui-regression-verification.md) for current smoke-test coverage, the resolved pre-existing Picklist import blocker and remaining gaps. Picklist loading, level filtering/reset and both Add Level setting toggles passed the follow-up checks. Historical browser-unverified notes below are supplemented by that report; there is no unconditional visual/functional regression sign-off.

Remaining-flow follow-up: all 12 popover implementations now have basic browser coverage, with representative resize/scroll checks; Add Value toggles also passed. The legacy Picklist ConfigDrawer is unrendered, and Inspection's default layout contains no attachments field. These source-traced gaps were not changed. See the report for exact checks and outstanding content/action/accessibility coverage.

## Scope and interpretation

The inventory covers 89 implementation TSX files in `src/components/app`, `src/components/common`, and `src/experience/components`, excluding stories, tests and development previews. The original audit covered 84 files; TagSelect, FilterChoiceGroup, SwitchControls, CatalogueSplitViewShell and AttachmentsAndNotesSection add five implementations with three, four, four, five and three direct consumers respectively. Some files export multiple controls. Domain components elsewhere are described separately below; 89 is not a repository-wide React component count.

The audit scanned 168 page/admin screen TSX files for local declarations and native controls, traced source imports through barrel re-exports, and read repeated implementations to establish the extraction candidates. Usage counts are unique production source files importing a module, including other components; they exclude stories/tests. They are not rendered instance counts, route reachability, tree-shaking results, or test coverage. Representative consumers below are examples, not exhaustive lists. Counts describe this working-tree snapshot, including uncommitted source.

81 inventory files have production imports, including the five extracted component modules. Eight have none in the scan. An exported implementation with no production import is not automatically obsolete. Runtime behavior and appearance have not been verified by this audit.

Use this catalogue alongside [common component guidance](common-components.md), [component contracts](component-contracts.md), and the [design-system catalogue](claude-design-system/components/00-component-catalog.md). Design requirements and planned adoption in those documents must not be interpreted as proof of current production use.

## Responsibility boundaries

These are technical responsibility boundaries for future maintenance, not assignments to named people. No maintainer ownership was established by this audit.

| Layer | Responsibility | Consumer retains |
|---|---|---|
| Foundation | Control/overlay mechanics, supported visual variants, semantic attributes | Field values, validation rules, business actions |
| Application frame | Global navigation, application header, search/profile entry points | Route-specific content and permissions |
| Page shells | Page regions, header/action slots, form/list layout | Data fetching, filtering state and save lifecycle |
| Form structure | Field presentation, grouping, section summaries and step navigation | Domain values, required rules and completion decisions |
| Tables and catalogue tools | Rendering, configured selection/sort/layout interactions | Domain rows, action eligibility, persistence and conversions |
| Overlay families | Presentation, close/focus mechanics and exposed action callbacks | Transaction results, dirty state supplied by caller and business rules |
| Domain components | Warehouse/menu/workflow/document-specific presentation and interaction | Cross-domain orchestration remains outside generic primitives |

## Current inventory

Open the source link for the exact prop type, defaults and implementation. A row describes the source module; an import of one helper export still counts as a consumer.

### Foundation

| Implementation | Production importing files | Representative consumers |
|---|---:|---|
| [SwitchControls](../src/components/common/SwitchControls.tsx) | 4 | [NumberingSettingsPage](../src/admin/masters/NumberingSettingsPage.tsx), [PicklistMasterPage](../src/admin/masters/PicklistMasterPage.tsx), [KycSetupPage](../src/admin/masters/KycSetupPage.tsx), [BusinessSettings](../src/pages/profile/BusinessSettings.tsx) |
| [TagSelect](../src/components/common/TagSelect.tsx) | 3 | [FinancierConfigStep](../src/admin/masters/supplier-master/components/steps/FinancierConfigStep.tsx), [InsuranceConfigStep](../src/admin/masters/supplier-master/components/steps/InsuranceConfigStep.tsx), [TransporterConfigStep](../src/admin/masters/supplier-master/components/steps/TransporterConfigStep.tsx) |
| [AppButton](../src/components/app/AppButton.tsx) | 2 | [CompactFormDialog](../src/components/common/CompactFormDialog.tsx), [ConfirmationDialog](../src/components/common/ConfirmationDialog.tsx) |
| [AppDialog](../src/components/app/AppDialog.tsx) | 16 | [CustomerTypePickerDialog](../src/admin/masters/customer-master/components/CustomerTypePickerDialog.tsx), [ConsentDetailsStep](../src/admin/masters/customer-master/components/steps/ConsentDetailsStep.tsx) |
| [AppDrawer](../src/components/app/AppDrawer.tsx) | 4 | [SideDrawer](../src/components/app/SideDrawer.tsx), [SideDrawer](../src/components/common/SideDrawer.tsx) |
| [AppFormPrimitives](../src/components/app/AppFormPrimitives.tsx) | 1 | [FormControls](../src/components/common/FormControls.tsx) |
| [FormControls](../src/components/common/FormControls.tsx) | 41 | [CancelDocumentDialog](../src/components/common/CancelDocumentDialog.tsx), [CatalogueFilterDrawer](../src/components/common/CatalogueFilterDrawer.tsx) |
| [DatePicker](../src/components/common/DatePicker.tsx) | 1 | [FormControls](../src/components/common/FormControls.tsx) |

### Application frame and navigation

| Implementation | Production importing files | Representative consumers |
|---|---:|---|
| [AppShell](../src/components/common/AppShell.tsx) | 35 | [MenuBuilderPage](../src/components/common/MenuBuilder/MenuBuilderPage.tsx), [AppointmentCatalogueView](../src/pages/appointment/AppointmentCatalogueView.tsx) |
| [AppSidebar](../src/components/common/AppSidebar.tsx) | 1 | [AppShell](../src/components/common/AppShell.tsx) |
| [AppTopHeader](../src/components/common/AppTopHeader.tsx) | 2 | [AdminShell](../src/admin/AdminShell.tsx), [AppShell](../src/components/common/AppShell.tsx) |
| [SmartSidebar](../src/experience/components/SmartSidebar/SmartSidebar.tsx) | 1 | [AdminSidebar](../src/admin/AdminSidebar.tsx) |
| [GlobalHeader](../src/experience/components/GlobalHeader/GlobalHeader.tsx) | 0 | No production imports found |
| [GlobalSearchPanel](../src/components/common/GlobalSearchPanel.tsx) | 1 | [AppTopHeader](../src/components/common/AppTopHeader.tsx) |
| [CommandPalette](../src/experience/components/CommandPalette/CommandPalette.tsx) | 0 | No production imports found |
| [ProfilePanel](../src/components/common/ProfilePanel.tsx) | 1 | [AppTopHeader](../src/components/common/AppTopHeader.tsx) |
| [ThemeSwitcher](../src/components/common/ThemeSwitcher.tsx) | 0 | No production imports found |

### Page shells and headers

| Implementation | Production importing files | Representative consumers |
|---|---:|---|
| [AdminConfigShell](../src/experience/components/AdminConfigShell/AdminConfigShell.tsx) | 0 | No production imports found |
| [AdminListPageShell](../src/experience/components/AdminListPageShell/AdminListPageShell.tsx) | 23 | [MasterListPage](../src/admin/MasterListPage.tsx), [AreaLevelListPage](../src/admin/masters/area-master/pages/AreaLevelListPage.tsx) |
| [AdminPageShell](../src/experience/components/AdminPageShell/AdminPageShell.tsx) | 5 | [MasterFormPage](../src/admin/MasterFormPage.tsx), [CodeGenerationPolicyPage](../src/admin/masters/CodeGenerationPolicyPage.tsx) |
| [MasterCreateFormShell](../src/experience/components/AdminPageShell/MasterCreateFormShell.tsx) | 8 | [CodeGenerationPolicyFormExperience](../src/admin/masters/code-generation-policy/components/CodeGenerationPolicyFormExperience.tsx), [LabourMasterFormPage](../src/admin/masters/service-labour-master/pages/LabourMasterFormPage.tsx) |
| [PageHeader](../src/experience/components/PageHeader/PageHeader.tsx) | 2 | [AdminDashboard](../src/admin/AdminDashboard.tsx), [AdminPageShell](../src/experience/components/AdminPageShell/AdminPageShell.tsx) |
| [HeaderIconButton](../src/experience/components/PageHeader/HeaderIconButton.tsx) | 5 | [AreaFormPage](../src/admin/masters/area-master/pages/AreaFormPage.tsx), [AreaLevelFormPage](../src/admin/masters/area-master/pages/AreaLevelFormPage.tsx) |
| [TransactionCatalogueHeader](../src/components/common/TransactionCatalogueHeader.tsx) | 4 | [AppointmentCatalogueView](../src/pages/appointment/AppointmentCatalogueView.tsx), [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx) |
| [TransactionCreateHeader](../src/components/common/TransactionCreateHeader.tsx) | 4 | [CreateJobCard](../src/pages/job-card/CreateJobCard.tsx), [CreatePurchaseOrder](../src/pages/purchase-order/CreatePurchaseOrder.tsx) |

### Master form structure

| Implementation | Production importing files | Representative consumers |
|---|---:|---|
| [AttachmentsAndNotesSection](../src/components/common/AttachmentsAndNotesSection.tsx) | 3 | [CreatePurchaseRequisition](../src/pages/purchase-requisition/CreatePurchaseRequisition.tsx), [CreateJobCard](../src/pages/job-card/CreateJobCard.tsx), [CreateVehicleInspection](../src/pages/vehicle-inspection/CreateVehicleInspection.tsx) |
| [MasterFormAccordionSection](../src/experience/components/AdminPageShell/MasterFormAccordionSection.tsx) | 9 | [CodeGenerationPolicyFormExperience](../src/admin/masters/code-generation-policy/components/CodeGenerationPolicyFormExperience.tsx), [LabourMasterFormPage](../src/admin/masters/service-labour-master/pages/LabourMasterFormPage.tsx) |
| [MasterFormActionRail](../src/experience/components/AdminPageShell/MasterFormActionRail.tsx) | 0 | No production imports found |
| [MasterFormField](../src/experience/components/AdminPageShell/MasterFormField.tsx) | 1 | [SupplierFormPage](../src/admin/masters/supplier-master/pages/SupplierFormPage.tsx) |
| [MasterFormGrid](../src/experience/components/AdminPageShell/MasterFormGrid.tsx) | 1 | [SupplierFormPage](../src/admin/masters/supplier-master/pages/SupplierFormPage.tsx) |
| [MasterFormSectionCard](../src/experience/components/AdminPageShell/MasterFormSectionCard.tsx) | 0 | No production imports found |
| [MasterFormSectionSummary](../src/experience/components/AdminPageShell/MasterFormSectionSummary.tsx) | 16 | [CodeGenerationPolicyFormExperience](../src/admin/masters/code-generation-policy/components/CodeGenerationPolicyFormExperience.tsx), [AddressDetailsStep](../src/admin/masters/customer-master/components/steps/AddressDetailsStep.tsx) |
| [MasterFormStepper](../src/experience/components/AdminPageShell/MasterFormStepper.tsx) | 7 | [ApprovalMatrixEditor](../src/admin/masters/engine-config/approval-matrix/pages/ApprovalMatrixEditor.tsx), [RuleSetEditor](../src/admin/masters/engine-config/rule-sets/pages/RuleSetEditor.tsx) |
| [MasterSubgridCard](../src/experience/components/AdminPageShell/MasterSubgridCard.tsx) | 1 | [SupplierFormPage](../src/admin/masters/supplier-master/pages/SupplierFormPage.tsx) |
| [MasterSubgridTable](../src/experience/components/AdminPageShell/MasterSubgridTable.tsx) | 1 | [SupplierFormPage](../src/admin/masters/supplier-master/pages/SupplierFormPage.tsx) |

### Tables and grid tools

| Implementation | Production importing files | Representative consumers |
|---|---:|---|
| [CommonDataGrid](../src/components/common/CommonDataGrid.tsx) | 8 | [MasterDataTable](../src/components/common/MasterDataTable.tsx), [ApprovalStudioList](../src/pages/approval-studio/ApprovalStudioList.tsx) |
| [MasterDataTable](../src/components/common/MasterDataTable.tsx) | 11 | [AreaLevelListPage](../src/admin/masters/area-master/pages/AreaLevelListPage.tsx), [AreaListPage](../src/admin/masters/area-master/pages/AreaListPage.tsx) |
| [EditableTransactionGrid](../src/components/common/EditableTransactionGrid.tsx) | 3 | [CreateJobCard](../src/pages/job-card/CreateJobCard.tsx), [CreatePurchaseRequisition](../src/pages/purchase-requisition/CreatePurchaseRequisition.tsx) |
| [SortableTableHeader](../src/components/common/SortableTableHeader.tsx) | 7 | [CommonDataGrid](../src/components/common/CommonDataGrid.tsx), [deliverylist](../src/pages/delivery/deliverylist.tsx) |
| [DataGridChartDrawer](../src/components/common/DataGridChartDrawer.tsx) | 1 | [CommonDataGrid](../src/components/common/CommonDataGrid.tsx) |
| [DataGridConfigurator](../src/components/common/DataGridConfigurator.tsx) | 1 | [CommonDataGrid](../src/components/common/CommonDataGrid.tsx) |
| [DataGridRowActionMenu](../src/components/common/DataGridRowActionMenu.tsx) | 3 | [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx), [PurchaseRequisitionCatalogueView](../src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx) |
| [GridColumnConfigurator](../src/components/common/GridColumnConfigurator.tsx) | 4 | [FormLayoutEditor](../src/pages/form-layout/FormLayoutEditor.tsx), [CreateJobCard](../src/pages/job-card/CreateJobCard.tsx) |

### Catalogue configuration and filters

| Implementation | Production importing files | Representative consumers |
|---|---:|---|
| [CatalogueSplitViewShell](../src/components/common/CatalogueSplitViewShell.tsx) | 5 | [saleorderlist](../src/pages/sale-order/saleorderlist.tsx), [SaleOrderV2List](../src/pages/sale-order-v2/SaleOrderV2List.tsx), [PurchaseRequisitionCatalogueView](../src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx), [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx), [VehicleInspectionCatalogueView](../src/pages/vehicle-inspection/VehicleInspectionCatalogueView.tsx) |
| [FilterChoiceGroup](../src/components/common/FilterChoiceGroup.tsx) | 4 | [AppointmentCatalogueView](../src/pages/appointment/AppointmentCatalogueView.tsx), [PurchaseRequisitionCatalogueView](../src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx), [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx), [VehicleInspectionCatalogueView](../src/pages/vehicle-inspection/VehicleInspectionCatalogueView.tsx) |
| [CatalogueFieldDisplaySettings](../src/components/common/CatalogueFieldDisplaySettings.tsx) | 1 | [CatalogueSplitViewShell](../src/components/common/CatalogueSplitViewShell.tsx) |
| [CatalogueFilterDrawer](../src/components/common/CatalogueFilterDrawer.tsx) | 4 | [deliverylist](../src/pages/delivery/deliverylist.tsx), [saleallocationlist](../src/pages/sale-allocation/saleallocationlist.tsx) |
| [CatalogueInsightCards](../src/components/common/CatalogueInsightCards.tsx) | 12 | [deliverylist](../src/pages/delivery/deliverylist.tsx), [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx) |
| [CatalogueSectionLayoutSettings](../src/components/common/CatalogueSectionLayoutSettings.tsx) | 5 | [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx), [PurchaseRequisitionCatalogueView](../src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx) |
| [CatalogueViewConfigurator](../src/components/common/CatalogueViewConfigurator.tsx) | 6 | [AppointmentCatalogueView](../src/pages/appointment/AppointmentCatalogueView.tsx), [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx) |
| [CatalogueViewSelector](../src/components/common/CatalogueViewSelector.tsx) | 3 | [TransactionCatalogueHeader](../src/components/common/TransactionCatalogueHeader.tsx), [saleorderlist](../src/pages/sale-order/saleorderlist.tsx) |
| [EnterpriseFilterDialog](../src/components/common/EnterpriseFilterDialog.tsx) | 4 | [AppointmentCatalogueView](../src/pages/appointment/AppointmentCatalogueView.tsx), [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx) |
| [MasterFilterDrawer](../src/components/common/MasterFilterDrawer.tsx) | 17 | [AreaLevelListPage](../src/admin/masters/area-master/pages/AreaLevelListPage.tsx), [AreaListPage](../src/admin/masters/area-master/pages/AreaListPage.tsx) |

### Drawers and previews

| Implementation | Production importing files | Representative consumers |
|---|---:|---|
| [SideDrawer (app copy)](../src/components/app/SideDrawer.tsx) | 0 | No production imports found |
| [SideDrawer (common)](../src/components/common/SideDrawer.tsx) | 23 | [AmountBreakdownDrawer](../src/components/common/AmountBreakdownDrawer.tsx), [AppointmentPreviewDrawer](../src/components/common/AppointmentPreviewDrawer.tsx) |
| [SmartDrawer](../src/experience/components/SmartDrawer/SmartDrawer.tsx) | 9 | [ServiceDomainHelpDrawer](../src/admin/masters/service-labour-master/components/ServiceDomainHelpDrawer.tsx), [ProductApplicabilityDrawer](../src/admin/masters/service-type-master/components/ProductApplicabilityDrawer.tsx) |
| [SmartFormDrawer](../src/experience/components/SmartFormDrawer/SmartFormDrawer.tsx) | 7 | [AreaFormPage](../src/admin/masters/area-master/pages/AreaFormPage.tsx), [AreaLevelFormPage](../src/admin/masters/area-master/pages/AreaLevelFormPage.tsx) |
| [SmartPreviewDrawer](../src/experience/components/SmartPreviewDrawer/SmartPreviewDrawer.tsx) | 13 | [AreaLevelListPage](../src/admin/masters/area-master/pages/AreaLevelListPage.tsx), [AreaListPage](../src/admin/masters/area-master/pages/AreaListPage.tsx) |
| [SmartReviewDrawer](../src/experience/components/SmartReviewDrawer/SmartReviewDrawer.tsx) | 9 | [AreaFormPage](../src/admin/masters/area-master/pages/AreaFormPage.tsx), [AreaLevelFormPage](../src/admin/masters/area-master/pages/AreaLevelFormPage.tsx) |
| [AmountBreakdownDrawer](../src/components/common/AmountBreakdownDrawer.tsx) | 8 | [CreateJobCard](../src/pages/job-card/CreateJobCard.tsx), [CreatePurchaseOrder](../src/pages/purchase-order/CreatePurchaseOrder.tsx) |
| [AppointmentPreviewDrawer](../src/components/common/AppointmentPreviewDrawer.tsx) | 1 | [AppointmentCatalogueView](../src/pages/appointment/AppointmentCatalogueView.tsx) |
| [CompactTransactionPreviewDrawer](../src/components/common/CompactTransactionPreviewDrawer.tsx) | 3 | [JobCardPreviewDrawer](../src/components/common/JobCardPreviewDrawer.tsx), [PurchaseRequisitionPreviewDrawer](../src/components/common/PurchaseRequisitionPreviewDrawer.tsx) |
| [DocumentPreviewDrawer](../src/components/common/DocumentPreviewDrawer.tsx) | 9 | [deliverylist](../src/pages/delivery/deliverylist.tsx), [purchaseinvoicelist](../src/pages/purchase-invoice/purchaseinvoicelist.tsx) |
| [JobCardPreviewDrawer](../src/components/common/JobCardPreviewDrawer.tsx) | 1 | [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx) |
| [PurchaseRequisitionPreviewDrawer](../src/components/common/PurchaseRequisitionPreviewDrawer.tsx) | 2 | [CreatePurchaseOrder](../src/pages/purchase-order/CreatePurchaseOrder.tsx), [PurchaseRequisitionCatalogueView](../src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx) |
| [VehicleInspectionPreviewDrawer](../src/components/common/VehicleInspectionPreviewDrawer.tsx) | 1 | [VehicleInspectionCatalogueView](../src/pages/vehicle-inspection/VehicleInspectionCatalogueView.tsx) |
| [AddressPickerDrawer](../src/experience/components/AddressPickerDrawer/AddressPickerDrawer.tsx) | 2 | [AddressDetailsStep](../src/admin/masters/customer-master/components/steps/AddressDetailsStep.tsx), [SupplierFormPage](../src/admin/masters/supplier-master/pages/SupplierFormPage.tsx) |

### Dialogs, help and status

| Implementation | Production importing files | Representative consumers |
|---|---:|---|
| [CancelDocumentDialog](../src/components/common/CancelDocumentDialog.tsx) | 11 | [deliverylist](../src/pages/delivery/deliverylist.tsx), [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx) |
| [CompactFormDialog](../src/components/common/CompactFormDialog.tsx) | 4 | [FormLayoutEditor](../src/pages/form-layout/FormLayoutEditor.tsx), [CreateJobCard](../src/pages/job-card/CreateJobCard.tsx) |
| [ConfirmationDialog](../src/components/common/ConfirmationDialog.tsx) | 19 | [ApprovalStudioList](../src/pages/approval-studio/ApprovalStudioList.tsx), [CreateDelivery](../src/pages/delivery/CreateDelivery.tsx) |
| [HeaderSettingsDialog](../src/components/common/HeaderSettingsDialog.tsx) | 1 | [AppTopHeader](../src/components/common/AppTopHeader.tsx) |
| [SuccessSummaryDialog](../src/components/common/SuccessSummaryDialog.tsx) | 11 | [CreateDelivery](../src/pages/delivery/CreateDelivery.tsx), [CreateJobCard](../src/pages/job-card/CreateJobCard.tsx) |
| [GuidedTour](../src/components/common/GuidedTour.tsx) | 6 | [CreateJobCard](../src/pages/job-card/CreateJobCard.tsx), [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx) |
| [TourInvitePopup](../src/components/common/TourInvitePopup.tsx) | 3 | [JobCardCatalogueView](../src/pages/job-card/JobCardCatalogueView.tsx), [PurchaseRequisitionCatalogueView](../src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx) |
| [AdminSetupAssistant](../src/experience/components/AdminSetupAssistant/AdminSetupAssistant.tsx) | 1 | [AdminDashboard](../src/admin/AdminDashboard.tsx) |
| [EmptyStateGuide](../src/experience/components/EmptyStateGuide/EmptyStateGuide.tsx) | 0 | No production imports found |
| [FieldHelpPopover](../src/experience/components/FieldHelpPopover/FieldHelpPopover.tsx) | 6 | [KycSetupPage](../src/admin/masters/KycSetupPage.tsx), [LabourMasterFormPage](../src/admin/masters/service-labour-master/pages/LabourMasterFormPage.tsx) |
| [HelpDrawer](../src/experience/components/HelpDrawer/HelpDrawer.tsx) | 27 | [AdminDashboard](../src/admin/AdminDashboard.tsx), [MasterFormPage](../src/admin/MasterFormPage.tsx) |
| [ValidationChecklist](../src/experience/components/ValidationChecklist/ValidationChecklist.tsx) | 1 | [KycSetupPage](../src/admin/masters/KycSetupPage.tsx) |
| [StatusBadge](../src/components/common/StatusBadge.tsx) | 22 | [AppointmentPreviewDrawer](../src/components/common/AppointmentPreviewDrawer.tsx), [CompactTransactionPreviewDrawer](../src/components/common/CompactTransactionPreviewDrawer.tsx) |
| [VehicleAlertChip](../src/components/common/VehicleAlertChip.tsx) | 5 | [AppointmentBoard](../src/pages/appointment/AppointmentBoard.tsx), [AppointmentNewIntakeDialog](../src/pages/appointment/AppointmentNewIntakeDialog.tsx) |
| [FormLayoutPreviewOverlay](../src/components/common/FormLayoutPreviewOverlay.tsx) | 4 | [FormLayoutEditor](../src/pages/form-layout/FormLayoutEditor.tsx), [CreateJobCard](../src/pages/job-card/CreateJobCard.tsx) |

### Menu builder domain

| Implementation | Production importing files | Representative consumers |
|---|---:|---|
| [MenuBuilderPage](../src/components/common/MenuBuilder/MenuBuilderPage.tsx) | 1 | [MenuBuilder](../src/pages/profile/MenuBuilder.tsx) |
| [MenuConfirmationDialog](../src/components/common/MenuBuilder/MenuConfirmationDialog.tsx) | 1 | [MenuBuilderPage](../src/components/common/MenuBuilder/MenuBuilderPage.tsx) |
| [MenuFormDialog](../src/components/common/MenuBuilder/MenuFormDialog.tsx) | 1 | [MenuBuilderPage](../src/components/common/MenuBuilder/MenuBuilderPage.tsx) |
| [MenuPreview](../src/components/common/MenuBuilder/MenuPreview.tsx) | 1 | [MenuBuilderPage](../src/components/common/MenuBuilder/MenuBuilderPage.tsx) |
| [MenuStatusBadge](../src/components/common/MenuBuilder/MenuStatusBadge.tsx) | 1 | [MenuBuilderPage](../src/components/common/MenuBuilder/MenuBuilderPage.tsx) |
| [MenuTree](../src/components/common/MenuBuilder/MenuTree.tsx) | 1 | [MenuBuilderPage](../src/components/common/MenuBuilder/MenuBuilderPage.tsx) |
| [MenuValidationSummary](../src/components/common/MenuBuilder/MenuValidationSummary.tsx) | 1 | [MenuBuilderPage](../src/components/common/MenuBuilder/MenuBuilderPage.tsx) |

## Contracts and presentation differences to preserve

| Family | Current contract / variants | Compatibility constraint |
|---|---|---|
| SwitchControls | Toggle (checked/activeColor), LabeledSwitch (value/disabled/label/description/size), CheckboxSwitch (checked/indicatorClassName) | Separate exports preserve the existing plain-button, switch-button and labeled-checkbox structures. KYC imports LabeledSwitch as Toggle; Business Settings keeps its local label/warning wrapper. No new semantics or keyboard rules. |
| FilterChoiceGroup | Controlled single/multiple choices, optional controlled search and helper text; explicit ID prefix | Preserve existing ID namespaces, radio/checkbox semantics, All-as-empty selection, option order and callback payloads. Screen retains draft state and Apply/Clear actions. |
| TagSelect | Controlled string-array options/selected/onChange; disabled, placeholder; compact/rounded variants | Financier/Insurance use compact; Transporter explicitly uses rounded. Preserve default placeholders, option order, chip styles, disabled editing and Transporter's empty disabled dash. |
| FormControls | Native control props; Input delegates date inputs to DatePicker; Select supports searchable/mobile lookup presentation | Do not introduce another date/basic select component. Preserve read-only, disabled and tab behavior. FormField currently does not establish label/control or helper associations automatically. |
| Master form structure | MasterFormField has required/hint/error/fullWidth; MasterFormGrid has 1/2/3 columns and default/identity/details/financial/full-width variants | These are distinct existing layouts. Field accessibility should be extended compatibly, rather than adding a third field wrapper. |
| AppButton | Explicit tone and size, with existing class-based inference | Replacing native buttons may alter appearance or behavior; low adoption does not authorize a bulk conversion. |
| ConfirmationDialog | neutral/warning/danger; centered/bottom-sheet compact presentation; processing, backdrop and focus options; labels default to localized common.confirm/common.cancel | Preserve each caller's labels, processing/close rules and presentation. Do not replace specialized cancellation payload collection with a confirmation. |
| CatalogueFilterDrawer | Controlled draftFilters, primary/branch/priority/date controls, range error, explicit Apply/Reset callbacks | Parent owns applying drafts; switching to immediate filtering changes behavior. |
| MasterFilterDrawer | Configured string-select fields, each field's onChange, optional reset and Done/close | No independent draft/apply contract. Caller decides whether changes are immediate or staged. |
| EnterpriseFilterDialog | Sections render domain controls; Apply/Clear all callbacks; compact viewport uses a drawer | Reuse the container for rich filters while sharing repeated option controls. Preserve section state and parent draft semantics. |
| CommonDataGrid / MasterDataTable / EditableTransactionGrid | Catalogue display, master table composition, and editable transaction rows respectively; their APIs are different | Select by use case. Preserve row identifiers, keyboard navigation, validation, totals, selection and mobile editing behavior when considering reuse. |
| SideDrawer copies | Both wrap AppDrawer and accept header/footer/content slots; common copy has recall/future-advise width branches, app copy has transaction-preview width branch | Common copy has production imports; app copy has none. They are not identical. Do not merge/delete until width-dependent callers and intended use are resolved. |
| SmartDrawer family | SmartDrawer exposes sm/md/lg/xl widths, footer actions and dirty/loading options; SmartFormDrawer adds save/cancel and validation summary; SmartPreviewDrawer uses fields/sections/actions; SmartReviewDrawer uses checklist/consequence/confirm contracts | These are purpose-specific compositions, not interchangeable aliases for SideDrawer. Retain action, dirty-close and sizing behavior. |
| StatusBadge | requisition-status, priority, line-status, labour-status, appointment-status kinds | Domain badges outside this module have other value contracts. Do not flatten every status into one growing union. |

Source anchors: [FormControls](../src/components/common/FormControls.tsx), [MasterFormField](../src/experience/components/AdminPageShell/MasterFormField.tsx), [MasterFormGrid](../src/experience/components/AdminPageShell/MasterFormGrid.tsx), [ConfirmationDialog](../src/components/common/ConfirmationDialog.tsx), [SmartDrawer types](../src/experience/components/SmartDrawer/SmartDrawer.types.ts).

## Implemented without production adoption in this scan

- App copy of SideDrawer
- ThemeSwitcher
- AdminConfigShell
- MasterFormActionRail
- MasterFormSectionCard
- CommandPalette
- EmptyStateGuide
- GlobalHeader

Several have stories or public exports. Preserve them until their intended adoption/retirement is decided. In particular, EmptyStateGuide already exists; empty-state work should evaluate it before creating a replacement.

## Domain reuse outside the general inventory

- [Engine components](../src/engine/components/index.ts): WorkflowStatusBar, RuleEngineErrorSummary, EngineOfflineBanner, WorkflowHistoryDrawer, AuditTrailPanel, ApprovalActionPanel, HoldDialog, ReleaseDialog, CancelDialog and AmendDialog. Keep engine action semantics separate from general confirmations.
- [Warehouse components](../src/admin/masters/warehouse-master/components): hierarchy/tree designers and inspectors, location drawers, warehouse previews, activation/validation panels and warehouse-specific badges. Reuse within warehouse first; these are not proof that a generic tree or badge contract fits other domains.
- Customer and supplier components under their master folders own their business-specific steps. Repeated controls inside those steps may be extracted without moving the step's business rules into the UI foundation.
- Document-specific preview drawers in the inventory are domain compositions despite their shared-folder location.

## Shared behavior hook outside the component inventory

[useAnchoredPopoverEffects](../src/hooks/useAnchoredPopoverEffects.ts) is used by HexUpdatePopover, PriorityDelayReasonPopover, PriorityReasonPopover, RecallDeclineReasonPopover, RepeatVisitPopover and ValueAddServicesPopover in each of [Job Card](../src/pages/job-card) and [Vehicle Inspection](../src/pages/vehicle-inspection). These 12 consumers retain local state, JSX, IDs, triggers, domain actions and original width constants (360/400/414/480). The hook shares only the identical positioning and dismissal effects at their original call location, including after the Value Add Services tab effects.

The hook is a TS file outside the three component directories, so it does not add to the implementation-file inventory or adopted-module counts above. FieldHelpPopover's hover/focus timers and existing MUI popovers remain separate. The hook requires stable refs and React state setters; current callers use fixed widths. It preserves current placement calculations and listener/capture behavior, with no added collision handling or focus changes.

## Evidence-backed extraction backlog

All six evidence-backed extractions below are complete at the documented boundaries. They preserve existing presentation and behavior; they do not authorize functional attachments, permission normalization, visual standardization or other feature changes. Browser regression verification remains outstanding.

| Order | Candidate | Source evidence | Smallest useful boundary | Risks / exclusions |
|---|---|---|---|---|
| 1 (extracted) | [TagSelect](../src/components/common/TagSelect.tsx) | Imported by [FinancierConfigStep](../src/admin/masters/supplier-master/components/steps/FinancierConfigStep.tsx), [InsuranceConfigStep](../src/admin/masters/supplier-master/components/steps/InsuranceConfigStep.tsx), [TransporterConfigStep](../src/admin/masters/supplier-master/components/steps/TransporterConfigStep.tsx); 14 JSX call sites | selected string array, options, add/remove, disabled state and placeholder; compact/rounded presentation variants | Existing styles and callbacks retained. Isolated element-tree/style and callback comparison against all three originals passed 90 input cases and 279 event invocations. Browser equivalence remains unverified. |
| 2 (extracted) | [FilterChoiceGroup](../src/components/common/FilterChoiceGroup.tsx) | Imported by [Appointment](../src/pages/appointment/AppointmentCatalogueView.tsx), [Purchase Requisition](../src/pages/purchase-requisition/PurchaseRequisitionCatalogueView.tsx), [Job Card](../src/pages/job-card/JobCardCatalogueView.tsx), [Vehicle Inspection](../src/pages/vehicle-inspection/VehicleInspectionCatalogueView.tsx); 12 JSX call sites | Identical existing single/multiple selection, search and empty-option rendering; caller supplies its original ID prefix | Isolated comparison against all four original implementations passed 1,920 element/ID cases and 3,840 event invocations. Surrounding screen syntax trees match after accounting for extraction imports and ID-prefix props. Draft/apply behavior unchanged in source; browser equivalence remains unverified. |
| 3 (extracted) | [SwitchControls](../src/components/common/SwitchControls.tsx) | Imported by [Numbering](../src/admin/masters/NumberingSettingsPage.tsx), [Picklist](../src/admin/masters/PicklistMasterPage.tsx), [KYC](../src/admin/masters/KycSetupPage.tsx), [BusinessSettings](../src/pages/profile/BusinessSettings.tsx); 17 shared-control JSX call sites, with the Business Settings call composed inside 11 local SwitchField usages | Shared identical Numbering/Picklist toggle; separate KYC and checkbox exports preserve existing structures without a broad variant API | Isolated comparison against the originals passed 202 DOM/style/semantics cases and 226 event invocations. Surrounding screen code and Business Settings labels/warnings remain unchanged. Browser equivalence remains unverified. |
| 4 (extracted for matching consumers) | [useAnchoredPopoverEffects](../src/hooks/useAnchoredPopoverEffects.ts) | Six corresponding popover files in each of [Job Card](../src/pages/job-card) and [Vehicle Inspection](../src/pages/vehicle-inspection) | Identical positioning and Escape/outside-mousedown effects, including listener cleanup; domain content and triggers stay local | Isolated comparison against the originals passed 240 lifecycle scenarios covering viewport changes, null refs, repeated renders, reopening and cleanup. Remaining source matches after inlining the original effects. FieldHelpPopover and MUI popovers retain their distinct behavior. Browser equivalence remains unverified. |
| 5 (all five views migrated) | [CatalogueSplitViewShell](../src/components/common/CatalogueSplitViewShell.tsx) | Sale Order, Sale Order V2, Purchase Requisition, Job Card and Vehicle Inspection; [compatibility review](catalogue-split-view-compatibility.md) covers all five views | Controlled compact-list/frame shell; parent retains all four state values, selection fallback, domain preview sections and actions | Initial Sale Order pair: 240 isolated frame cases and 480 compared event invocations. Remaining views: 720 cases and 1,440 compared event invocations, checked one migration at a time. Sale Order retains maxFields 7 and its own actions; the other three retain maxFields 8 and permission flags. Browser equivalence remains unverified. |
| 6 (extracted) | [AttachmentsAndNotesSection](../src/components/common/AttachmentsAndNotesSection.tsx) | Imported as AttachmentsSection by [CreateJobCard](../src/pages/job-card/CreateJobCard.tsx), [CreatePurchaseRequisition](../src/pages/purchase-requisition/CreatePurchaseRequisition.tsx), [CreateVehicleInspection](../src/pages/vehicle-inspection/CreateVehicleInspection.tsx) | Identical existing placeholder presentation, including fixed sample file and uncontrolled notes; no new API | 12 isolated section comparisons (three originals, four file-list states) and surrounding-form source comparisons passed. Upload/delete remain inactive and notes are not persisted. Functional attachments require separate approval. Browser equivalence remains unverified. |

## Safe adoption procedure

1. Select one backlog item and compare all current callers before specifying its API.
2. Record the existing markup, classes, inline values, defaults, callbacks, value shape and state transitions for every variant.
3. Extract the smallest common behavior; retain domain composition and presentation differences. Do not standardize visuals incidentally.
4. Make a small migration and perform targeted static checks. Runtime verification is still necessary to establish rendered/interactivity equivalence; static reasoning cannot guarantee it.
5. Obtain approval before any intentional UI/functionality impact. The prior approvals for failure-only Sale Order feedback and warehouse tree restoration do not authorize other changes.
6. Follow AGENTS.md: no application/server, browser automation, screenshots, full builds/suites or installs without explicit permission.

## Maintenance and verification

When source contracts or consumers change, update this implementation snapshot and the corresponding guidance. Do not treat illustrative examples as an exhaustive consumer list or enforce numerical counts as architecture rules.

The original catalogue was checked using source/import analysis and targeted reads only. The three component extractions used isolated in-memory comparison of element trees and callbacks; the popover hook used mocked effect/event lifecycle comparison against the originals. These checks do not verify browser layout or focus. No application, browser, screenshots, build or test suite was run for these steps. In VS Code, follow source links, use Find All References and compare the caller diffs to confirm that values, callbacks and surrounding business rules remain unchanged.
