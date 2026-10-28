import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import useMediaQuery from '@mui/material/useMediaQuery';
import Tooltip from '@mui/material/Tooltip';
import { Activity, AlertTriangle, Fuel, CalendarClock, Car, CheckCircle2, ChevronDown, ChevronRight, ChevronUp, Clock, Copy, Download, Eye, FileCheck, Flag, Link2, Mail, MapPin, MoreVertical, Package, Pause, Phone, Play, Plus, Receipt, Repeat, Search, Send, Settings, ShieldAlert, ShieldCheck, Sparkles, Trash2, Undo2, UserCheck, PencilLine, GripVertical, RotateCcw, Save, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import AppShell from '../../components/common/AppShell';
import AttachmentsSection from '../../components/common/AttachmentsAndNotesSection';
import AmountBreakdownDrawer from '../../components/common/AmountBreakdownDrawer';
import CompactFormDialog from '../../components/common/CompactFormDialog';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import FormLayoutPreviewOverlay from '../../components/common/FormLayoutPreviewOverlay';
import GridColumnConfigurator from '../../components/common/GridColumnConfigurator';
import GuidedTour, { type GuidedTourStep } from '../../components/common/GuidedTour';
import SideDrawer from '../../components/common/SideDrawer';
import SuccessSummaryDialog from '../../components/common/SuccessSummaryDialog';
import { FormField, Input, Select, Textarea } from '../../components/common/FormControls';
import EditableTransactionGrid from '../../components/common/EditableTransactionGrid';
import TransactionCreateHeader, { transactionCreateCompactActionsMediaQuery } from '../../components/common/TransactionCreateHeader';
import { MasterFormAccordionSection, MasterFormSectionSummary, type MasterFormAccordionSectionState } from '../../experience/components';
import type { EditableGridAddRowContext, EditableGridBulkAction, EditableGridCellElement, EditableGridColumn, EditableGridMobileFieldGroup, EditableGridViewPreset } from '../../components/common/editableTransactionGridTypes';
import StatusBadge from '../../components/common/StatusBadge';
import { useDocumentPrint } from '../../print-builder/useDocumentPrint';
import { VEHICLE_INSPECTION_LAYOUT, vehicleInspectionFieldLabels } from '../../utils/formLayoutRegistry';
import {
  VEHICLE_INSPECTION_LIFECYCLE_STAGES,
  VEHICLE_INSPECTION_PRIORITY_REASON_OPTIONS,
  type FutureAdviseItem,
  type HexUpdateInfo,
  type VehicleInspectionDocument,
  type VehicleInspectionLifecycleEntry,
  type VehicleInspectionPriorityDelayReason,
  type VehicleInspectionPriorityReason,
  type VasActiveContractItem,
  type VasOfferItem,
  type VasRenewalItem,
} from './vehicleInspectionCatalogueData';
import { VEHICLE_INSPECTION_INTAKE_DRAFT_STORAGE_KEY, type VehicleInspectionIntakeDraft } from './vehicleInspectionIntakeData';
import {
  formatCustomerProfileAmount,
  getAdvisorContinuity,
  getCoverageState,
  getCustomerProfileForVehicleInspection,
  getRepeatVisitMatch,
  getUpsellOpportunities,
  getVehicleRecalls,
  getVehicleStatusPresentation,
  type RecallPartAction,
  type RepeatVisitInfo,
  type VehicleRecall,
} from './customerProfileData';
import { RepeatVisitPopover } from './RepeatVisitPopover';
import { HexUpdatePopover } from './HexUpdatePopover';
import { PriorityReasonPopover } from './PriorityReasonPopover';
import { PriorityDelayReasonPopover } from './PriorityDelayReasonPopover';
import { RecallDeclineReasonPopover } from './RecallDeclineReasonPopover';
import { ValueAddServicesPopover } from './ValueAddServicesPopover';
import { cn } from '../../utils/classNames';
import { formatDate, formatDateTime, formatDurationShort, getElapsedSinceLabel, getPromiseDueStatus } from '../../utils/dateFormat'
import {
  loadDraftFormLayoutConfig,
  loadPublishedFormLayoutConfig,
  mergeSections,
  moveArrayItem,
  moveField,
  moveSection,
  publishFormLayoutConfig,
  renameSection,
  renameTab,
  resetFormLayoutConfig,
  saveDraftFormLayoutConfig,
  type FormLayoutConfig,
  type FormLayoutGridColumn,
  type FormLayoutSection,
  getVisibleGridColumns,
  updateSectionFieldsPerRow,
} from '../../utils/formLayoutConfig';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

interface LineItem {
  id: string;
  productCode: string;
  productName: string;
  description: string;
  uom: string;
  priority: '' | 'Low' | 'Medium' | 'High' | 'Critical';
  requirementDate: string;
  requestedQty: string;
  orderedQty: string;
  cancelledQty: string;
  cancellationReason: string;
  remarks: string;
  serviceType?: string;
  technician?: string;
  discountPercent?: string;
  recallCampaignReference?: string;
  repeatVisitReference?: string;
  labourStatus?: '' | 'Awaiting' | 'Started' | 'Paused' | 'Completed';
  pauseReason?: string;
  pauseRemarks?: string;
  startedAt?: string;
  endedAt?: string;
  isAutofilled?: boolean;
  isOutsideLabour?: boolean;
  recallPartAction?: RecallPartAction;
}

interface VehicleInspectionData {
  number: string;
  documentDate: string;
  title: string;
  requestor: string;
  department: string;
  costCenter: string;
  legalEntity: string;
  deliveryLocation: string;
  currency: string;
  neededByDate: string;
  validTillDate: string;
  priority: '' | 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Draft' | 'PendingApproval' | 'Approved' | 'Rejected' | 'Cancelled';
  supplier?: string;
  supplierContact?: string;
  referenceNumber: string;
  remarks: string;
  createdBy: string;
  createdOn: string;
  contractReference: string;
  budgetCode: string;
  glAccount: string;
  spendCategory: string;
  internalNotes: string;
  externalNotes: string;
  customerName?: string;
  vehicleRegistration?: string;
  vehicleModel?: string;
  vehicleVariant?: string;
  vehicleColor?: string;
  vehicleVin?: string;
  vehicleEngineNumber?: string;
  vehicleMobileNumber?: string;
  odometerReading?: number;
  serviceType?: string;
  clusterUnreadable?: boolean;
  /** Eighths of a tank, 0 (empty) to 1 (full). Undefined until the advisor records it. */
  fuelLevelAtIntake?: number;
  /** Set when the gauge cannot be read, e.g. dead battery or faulty cluster. */
  fuelLevelNotCheckable?: boolean;
  customerBelongings?: string[];
  lastRecordedOdometer?: number;
  lastRecordedDate?: string;
  intakeSource?: VehicleInspectionIntakeDraft['source'];
  approvalRequestedAt?: string;
  recallCampaignReference?: string;
  repeatVisitVehicleInspectionNumber?: string;
  hexUpdateInfo?: HexUpdateInfo;
  futureAdvise?: FutureAdviseItem[];
  promisedAt?: string;
  priorityFlaggedAt?: string;
  priorityReason?: VehicleInspectionPriorityReason;
  priorityDelayReason?: VehicleInspectionPriorityDelayReason;
  vasRenewals?: VasRenewalItem[];
  vasOffers?: VasOfferItem[];
  vasActiveContracts?: VasActiveContractItem[];
  recallDeclineReasons?: Record<string, string>;
  odometerAnomalyResolution?: 'replaced' | 'flagged';
  odometerReadingBeforeChange?: number;
  odometerLifetimeDistance?: number;
  estimatedDeliveryAt?: string;
  promisedDeliveryAt?: string;
  serviceAdvisorAssigned?: string;
  technicianAssigned?: string;
  finalInspectorAssigned?: string;
  floorSupervisorAssigned?: string;
  tripType?: 'Pickup' | 'Drop-off' | 'Both';
  estimatedTripDistanceKm?: number;
  insuranceCompany?: string;
  policyNumber?: string;
  claimNumber?: string;
  surveyorName?: string;
  surveyorContactNumber?: string;
  claimApprovalStatus?: '' | 'Pending' | 'Approved' | 'Rejected';
  lifecycleTimeline?: VehicleInspectionLifecycleEntry[];
}

interface LineValidationErrors {
  [fieldId: string]: string | undefined;
  productCode?: string;
  uom?: string;
  requestedQty?: string;
  cancelledQty?: string;
  cancellationReason?: string;
  remarks?: string;
  pauseReason?: string;
}

interface BulkEditDraft {
  priorityEnabled: boolean;
  priority: LineItem['priority'];
  requirementDateEnabled: boolean;
  requirementDate: string;
  remarksEnabled: boolean;
  remarks: string;
}

type EditableLineFieldName = keyof Pick<LineItem, 'productCode' | 'uom' | 'priority' | 'requirementDate' | 'requestedQty' | 'cancellationReason' | 'remarks' | 'serviceType' | 'technician' | 'discountPercent' | 'labourStatus' | 'pauseReason' | 'pauseRemarks' | 'startedAt' | 'endedAt'>;
type LineGridKey = 'part' | 'labour';
type CustomerProfileTabId = 'overview' | 'contact' | 'vehicles' | 'history';

const CUSTOMER_PROFILE_TABS: Array<{ id: CustomerProfileTabId; label: string; icon: LucideIcon }> = [
  { id: 'overview', label: 'Overview', icon: Eye },
  { id: 'contact', label: 'Contact', icon: Phone },
  { id: 'vehicles', label: 'Vehicles', icon: Car },
  { id: 'history', label: 'History', icon: Clock },
];

const RECALL_PART_ACTION_LABEL: Record<RecallPartAction, string> = {
  'mandatory-replacement': 'Mandatory replacement',
  'check-correct-with-replacement': 'Check & correct — replace if needed',
  'check-correct-no-replacement': 'Check & correct — no replacement',
};

const RECALL_PART_ACTION_TONE: Record<RecallPartAction, 'ok' | 'warn' | 'danger'> = {
  'mandatory-replacement': 'danger',
  'check-correct-with-replacement': 'warn',
  'check-correct-no-replacement': 'ok',
};

const VEHICLE_INSPECTION_LABOUR_SECTION_ID = 'vehicle-inspection-labour-lines';

interface ProductOption {
  code: string;
  name: string;
  description: string;
  uoms: string[];
  hsnCode: string;
  rate: string;
  gstRate: number;
  suggestedLabourCodes?: string[];
}

interface LabourOption {
  code: string;
  name: string;
  sacCode: string;
  rate: string;
  gstRate: number;
  uoms: string[];
}

// ============================================================================
// MOCK DATA
// ============================================================================

const mockLineItems: LineItem[] = [
  {
    id: 'line-1',
    productCode: 'P-1001',
    productName: 'Industrial Bearing Assembly',
    description: 'Precision grade bearing assembly for conveyor equipment',
    uom: 'Unit',
    priority: 'High',
    requirementDate: '2025-03-15',
    requestedQty: '150.00',
    orderedQty: '0.00',
    cancelledQty: '0.00',
    cancellationReason: '',
    remarks: 'Premium quality, OEM certified',
    recallCampaignReference: 'R-2026-014',
  },
  {
    id: 'line-2',
    productCode: 'P-1002',
    productName: 'Stainless Steel Fasteners Kit',
    description: 'Fasteners kit covering M10 to M20 sizes',
    uom: 'Box',
    priority: 'Medium',
    requirementDate: '2025-03-10',
    requestedQty: '5000.00',
    orderedQty: '0.00',
    cancelledQty: '250.00',
    cancellationReason: 'Demand Reduced',
    remarks: 'ISO 16130:2 certified',
    repeatVisitReference: 'VI-26-03918',
  },
  ...Array.from({ length: 58 }, (_, index): LineItem => {
    const rowNumber = index + 3;
    const productIndex = index % 3;
    const product =
      productIndex === 0
        ? {
            code: 'P-1001',
            name: 'Industrial Bearing Assembly',
            description: 'Precision grade bearing assembly for conveyor equipment',
            uom: 'Unit',
          }
        : productIndex === 1
          ? {
              code: 'P-1002',
              name: 'Stainless Steel Fasteners Kit',
              description: 'Fasteners kit covering M10 to M20 sizes',
              uom: 'Box',
            }
          : {
              code: 'P-1003',
              name: 'Hydraulic Seal Pack',
              description: 'High-pressure seal pack for maintenance shutdowns',
              uom: 'Pack',
            };
    const requestedQty = product.uom === 'Box'
      ? 2500 + index * 25
      : product.uom === 'Pack'
        ? 90 + index * 3
        : 100 + index * 5;
    const cancelledQty = rowNumber % 8 === 0 ? Math.min(requestedQty / 10, 75) : 0;

    return {
      id: `line-${rowNumber}`,
      productCode: product.code,
      productName: product.name,
      description: product.description,
      uom: product.uom,
      priority: rowNumber % 11 === 0 ? 'Critical' : rowNumber % 5 === 0 ? 'High' : rowNumber % 3 === 0 ? 'Low' : 'Medium',
      requirementDate: `2025-03-${String(10 + (index % 18)).padStart(2, '0')}`,
      requestedQty: formatDecimal(requestedQty),
      orderedQty: '0.00',
      cancelledQty: formatDecimal(cancelledQty),
      cancellationReason: cancelledQty > 0 ? 'Demand Reduced' : '',
      remarks: `Default stress-test line ${rowNumber}`,
    };
  }),
];

const productOptions: ProductOption[] = [
  {
    code: 'P-1001',
    name: 'Industrial Bearing Assembly',
    description: 'Precision grade bearing assembly for conveyor equipment',
    uoms: ['Unit', 'Set'],
    hsnCode: '8482',
    rate: '450.00',
    gstRate: 18,
    suggestedLabourCodes: ['L-2001'],
  },
  {
    code: 'P-1002',
    name: 'Stainless Steel Fasteners Kit',
    description: 'Fasteners kit covering M10 to M20 sizes',
    uoms: ['Box', 'Unit'],
    hsnCode: '7318',
    rate: '120.00',
    gstRate: 18,
    suggestedLabourCodes: ['L-2004'],
  },
  {
    code: 'P-1003',
    name: 'Hydraulic Seal Pack',
    description: 'High-pressure seal pack for maintenance shutdowns',
    uoms: ['Pack', 'Unit'],
    hsnCode: '4016',
    rate: '210.00',
    gstRate: 12,
    suggestedLabourCodes: ['L-2005'],
  },
  // Recall parts — sourced from NEXON_RECALLS (customerProfileData.ts), added so the recall
  // Accept flow's newly-created lines resolve to a real catalogue entry (code/UOM/rate) instead
  // of a blank "Select product" cell and a ₹0.00 amount.
  {
    code: 'AB-44210',
    name: 'Airbag inflator, driver side',
    description: 'Recall replacement part — driver-side airbag inflator',
    uoms: ['Unit'],
    hsnCode: '8708',
    rate: '3500.00',
    gstRate: 28,
  },
  {
    code: 'HC-2210',
    name: 'Hydraulic hose clamp, front subframe',
    description: 'Recall part — hydraulic brake hose clamp, front subframe mount',
    uoms: ['Unit'],
    hsnCode: '8708',
    rate: '150.00',
    gstRate: 18,
  },
  {
    code: 'HC-2211',
    name: 'Hydraulic hose clamp, rear subframe',
    description: 'Recall part — hydraulic brake hose clamp, rear subframe mount',
    uoms: ['Unit'],
    hsnCode: '8708',
    rate: '150.00',
    gstRate: 18,
  },
  {
    code: 'FC-7790',
    name: 'Fuel filler cap seal',
    description: 'Recall part — fuel filler cap seal',
    uoms: ['Unit'],
    hsnCode: '8708',
    rate: '80.00',
    gstRate: 18,
  },
];

const labourOptions: LabourOption[] = [
  { code: 'L-2001', name: 'Wheel Alignment & Balancing', sacCode: '998714', rate: '350.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-2002', name: 'Engine Diagnostic Check', sacCode: '998714', rate: '500.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-2003', name: 'Brake System Repair Labour', sacCode: '998714', rate: '400.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-2004', name: 'General Service Labour', sacCode: '998714', rate: '600.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-2005', name: 'Hydraulic System Repair Labour', sacCode: '998713', rate: '800.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  // Recall labour — sourced from NEXON_RECALLS (customerProfileData.ts), see the productOptions
  // comment above for why these entries exist.
  { code: 'L-4471', name: 'Airbag inflator inspection and replacement', sacCode: '998714', rate: '600.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-4488', name: 'Hose clamp torque recheck', sacCode: '998714', rate: '400.00', gstRate: 18, uoms: ['Hour', 'Job'] },
  { code: 'L-4502', name: 'Fuel filler cap seal inspection and replacement', sacCode: '998714', rate: '400.00', gstRate: 18, uoms: ['Hour', 'Job'] },
];

// Labour operations that require sending the vehicle to an outside specialist vendor,
// rather than being completed in-house.
const OUTSIDE_LABOUR_CODES = new Set(['L-2005']);

// Mock value for this iteration — would be sourced from an admin-configurable business setting in a future pass.
const PRIORITY_VEHICLE_INSPECTION_SLA_HOURS = 2;

const VEHICLE_INSPECTION_SERVICE_TYPE_LABOUR_MAP: Record<string, string[]> = {
  'General Service': ['L-2004'],
  'Running Repair': ['L-2002', 'L-2003'],
  'Free Service': ['L-2004'],
  'Scheduled Service': ['L-2001', 'L-2004'],
  'Accident / Insurance': ['L-2005'],
  'Recall Campaign': ['L-2002'],
  'Pre-delivery Inspection': ['L-2002'],
};

const linePriorityOptions = [
  { value: '', label: 'Select priority' },
  { value: 'Low', label: 'Low' },
  { value: 'Medium', label: 'Medium' },
  { value: 'High', label: 'High' },
  { value: 'Critical', label: 'Critical' },
];

const defaultBulkEditDraft: BulkEditDraft = {
  priorityEnabled: false,
  priority: '',
  requirementDateEnabled: false,
  requirementDate: '',
  remarksEnabled: false,
  remarks: '',
};

const cancellationReasonOptions = [
  { value: '', label: 'Select reason' },
  { value: 'Scope Change', label: 'Scope Change' },
  { value: 'Demand Reduced', label: 'Demand Reduced' },
  { value: 'Supplier Constraint', label: 'Supplier Constraint' },
  { value: 'Requirement Withdrawn', label: 'Requirement Withdrawn' },
];

const pauseReasonOptions = [
  { value: '', label: 'Select reason' },
  { value: 'Awaiting Parts', label: 'Awaiting Parts' },
  { value: 'Awaiting Customer Approval', label: 'Awaiting Customer Approval' },
  { value: 'Technician Reassigned', label: 'Technician Reassigned' },
  { value: 'Bay Unavailable', label: 'Bay Unavailable' },
];

type LabourStatus = 'Awaiting' | 'Started' | 'Paused' | 'Completed';

function getLabourFilterStatus(line: LineItem): LabourStatus {
  return line.labourStatus ? line.labourStatus : 'Awaiting';
}

const prFieldLabels: Record<string, string> = {
  documentNumber: 'Document Number',
  documentDate: 'Document Date',
  requester: 'Requester',
  status: 'Status',
  createdBy: 'Created By',
  createdOn: 'Created On',
  odometerReading: 'Odometer Reading',
  serviceType: 'Service Type',
  estimatedDeliveryAt: 'Estimated Delivery Date & Time',
  promisedDeliveryAt: 'Promised Delivery Date & Time',
  serviceAdvisorAssigned: 'Service Advisor',
  floorSupervisorAssigned: 'Floor Supervisor',
  technicianAssigned: 'Technician',
  finalInspectorAssigned: 'Final Inspector',
  tripType: 'Trip Type',
  estimatedTripDistanceKm: 'Estimated Distance',
  tripPrice: 'Trip Price',
  fuelLevelAtIntake: 'Fuel Level At Intake',
  customerBelongings: 'Customer Belongings In Vehicle',
  maintenanceCheckPlaceholder: 'Maintenance & Check',
  additionalJobsPlaceholder: 'Additional Jobs',
  approvalsPlaceholder: 'Approvals',
  productGrid: 'Part Details Grid',
  labourGrid: 'Labour Details Grid',
  attachments: 'Attachments And Notes',
};

/**
 * Fuel gauge stops. Positions are the real tank fraction, so the gap between
 * three-quarters and full is intentionally wider than the rest — it mirrors a
 * physical gauge rather than spacing the labels evenly.
 */
const FUEL_LEVEL_STOPS: { value: number; label: string }[] = [
  { value: 0, label: 'E' },
  { value: 0.125, label: '⅛' },
  { value: 0.25, label: '¼' },
  { value: 0.375, label: '⅜' },
  { value: 0.5, label: '½' },
  { value: 0.625, label: '⅝' },
  { value: 0.75, label: '¾' },
  { value: 1, label: 'F' },
];

type FuelLevelTone = 'empty' | 'critical' | 'low' | 'healthy';

function getFuelLevelTone(value: number | undefined): FuelLevelTone {
  if (value == null || value <= 0) {
    return 'empty';
  }

  if (value <= 0.125) {
    return 'critical';
  }

  if (value < 0.5) {
    return 'low';
  }

  return 'healthy';
}

function getFuelLevelStopLabel(value: number): string {
  return FUEL_LEVEL_STOPS.find((stop) => stop.value === value)?.label ?? `${Math.round(value * 100)}%`;
}

/** Two-wheeler intake belongings. "None declared" is exclusive of the rest. */
const CUSTOMER_BELONGINGS_NONE = 'None declared';

const CUSTOMER_BELONGINGS_OPTIONS = [
  'Helmet',
  'Tool kit',
  'Documents pouch',
  'Raincoat',
  'Mobile holder',
  'Top box',
  'Saddle bags',
  'Bungee cords',
  'Valuables',
  CUSTOMER_BELONGINGS_NONE,
];

const widePrFieldIds = new Set([
  'productGrid',
  'labourGrid',
  'attachments',
  'approvalsPlaceholder',
  'fuelLevelAtIntake',
  'customerBelongings',
  'maintenanceCheckPlaceholder',
  'additionalJobsPlaceholder',
]);

type LayoutDragPayload = {
  type: 'field' | 'section' | 'tab';
  id: string;
};

type LayoutDialogState =
  | { mode: 'create-tab'; initialValue: string }
  | { mode: 'create-section'; tabId: string; initialValue: string }
  | { mode: 'rename-tab'; tabId: string; initialValue: string }
  | { mode: 'rename-section'; sectionId: string; initialValue: string }
  | null;

const vehicleInspectionCreateTourSteps: GuidedTourStep[] = [
  {
    id: 'odometer',
    target: '[data-tour="vehicle-inspection-odometer-field"]',
    title: 'Confirm the odometer reading',
    body: 'The reading captured at intake is pre-filled here — adjust it if needed, and the same lower-than-recorded checks apply.',
  },
  {
    id: 'product-grid',
    target: '[data-tour="vehicle-inspection-product-grid"]',
    title: 'Add part details',
    body: 'The Part Details grid captures requested items. Product code starts the line and related details populate automatically.',
  },
  {
    id: 'product-code',
    target: '[data-tour="vehicle-inspection-product-code"]',
    title: 'Select a product',
    body: 'Start each line with a product code. The grid keeps keyboard-friendly entry for fast line creation.',
  },
  {
    id: 'requested-qty',
    target: '[data-tour="vehicle-inspection-requested-qty"]',
    title: 'Enter requested quantity',
    body: 'Enter the quantity needed. Read-only columns show ordered, cancelled, and pending quantities.',
  },
  {
    id: 'save',
    target: '[data-tour="vehicle-inspection-save-button"]',
    title: 'Save the Vehicle Inspection',
    body: 'When required line details are complete, Save creates the Vehicle Inspection and shows a confirmation summary.',
  },
];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function parseDecimal(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDecimal(value: number): string {
  return value.toFixed(2);
}

function formatCount(value: number): string {
  return Number.isInteger(value)
    ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value)
    : new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function isValidDecimalInput(value: string): boolean {
  return /^(\d+(\.\d{0,2})?|\.\d{0,2})?$/.test(value);
}

function getProductOption(code: string): ProductOption | undefined {
  return productOptions.find((product) => product.code === code);
}

function getLabourOption(code: string): LabourOption | undefined {
  return labourOptions.find((labour) => labour.code === code);
}

function getRateCatalogEntry(code: string): { rate: string; gstRate: number } | undefined {
  return getProductOption(code) ?? getLabourOption(code);
}

function getPendingQty(line: LineItem): number {
  return parseDecimal(line.requestedQty) - parseDecimal(line.orderedQty) - parseDecimal(line.cancelledQty);
}

function getLineRate(line: LineItem): number {
  return parseDecimal(getRateCatalogEntry(line.productCode)?.rate ?? '');
}

function getLineGstRate(line: LineItem): number {
  return getRateCatalogEntry(line.productCode)?.gstRate ?? 0;
}

function getLineBaseAmount(line: LineItem): number {
  return parseDecimal(line.requestedQty) * getLineRate(line);
}

function getLineDiscountAmount(line: LineItem): number {
  const percent = Math.min(100, Math.max(0, parseDecimal(line.discountPercent ?? '')));
  return getLineBaseAmount(line) * (percent / 100);
}

function getLineTaxableAmount(line: LineItem): number {
  return Math.max(getLineBaseAmount(line) - getLineDiscountAmount(line), 0);
}

function getLineCgstPercent(line: LineItem): number {
  return getLineGstRate(line) / 2;
}

function getLineSgstPercent(line: LineItem): number {
  return getLineGstRate(line) / 2;
}

function getLineCgstAmount(line: LineItem): number {
  return (getLineTaxableAmount(line) * getLineCgstPercent(line)) / 100;
}

function getLineSgstAmount(line: LineItem): number {
  return (getLineTaxableAmount(line) * getLineSgstPercent(line)) / 100;
}

function getLineTotalAmount(line: LineItem): number {
  return getLineTaxableAmount(line) + getLineCgstAmount(line) + getLineSgstAmount(line);
}

function toDateTimeLocalString(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function applyLabourStatusTransition(
  line: LineItem,
  nextStatus: NonNullable<LineItem['labourStatus']>,
  nowLocal: string
): LineItem {
  const next: LineItem = { ...line, labourStatus: nextStatus };

  if (nextStatus === 'Started') {
    if (!next.startedAt) {
      next.startedAt = nowLocal;
    }
    if (line.labourStatus === 'Completed') {
      next.endedAt = '';
    }
  }

  if (nextStatus === 'Completed' && !next.endedAt) {
    next.endedAt = nowLocal;
  }

  return next;
}

function getLineStatus(line: LineItem): 'Open' | 'Partially Cancelled' | 'Partially Ordered' | 'Fully Ordered' | 'Cancelled' {
  const requestedQty = parseDecimal(line.requestedQty);
  const orderedQty = parseDecimal(line.orderedQty);
  const cancelledQty = parseDecimal(line.cancelledQty);
  const pendingQty = Math.max(getPendingQty(line), 0);

  if (requestedQty <= 0) {
    return 'Open';
  }

  if (orderedQty === 0 && cancelledQty === 0 && pendingQty > 0) {
    return 'Open';
  }

  if (orderedQty === 0 && cancelledQty > 0 && pendingQty > 0) {
    return 'Partially Cancelled';
  }

  if (orderedQty === requestedQty && cancelledQty === 0 && pendingQty === 0) {
    return 'Fully Ordered';
  }

  if (orderedQty === 0 && cancelledQty === requestedQty && pendingQty === 0) {
    return 'Cancelled';
  }

  return 'Partially Ordered';
}

function createEmptyLine(index: number, idPrefix = 'line'): LineItem {
  return {
    id: `${idPrefix}-${Date.now()}-${index}`,
    productCode: '',
    productName: '',
    description: '',
    uom: '',
    priority: '',
    requirementDate: '',
    requestedQty: '',
    orderedQty: '0.00',
    cancelledQty: '0.00',
    cancellationReason: '',
    remarks: '',
  };
}

function isBlankDraftLine(line: LineItem): boolean {
  return (
    line.productCode === '' &&
    line.productName === '' &&
    line.description === '' &&
    line.uom === '' &&
    line.priority === '' &&
    line.requirementDate === '' &&
    line.requestedQty === '' &&
    parseDecimal(line.orderedQty) === 0 &&
    parseDecimal(line.cancelledQty) === 0 &&
    line.cancellationReason === '' &&
    line.remarks === '' &&
    !line.serviceType &&
    !line.technician &&
    !line.discountPercent &&
    !line.labourStatus &&
    !line.startedAt &&
    !line.endedAt &&
    !line.pauseReason &&
    !line.pauseRemarks
  );
}

function normalizeVehicleInspectionLayoutConfig(config: FormLayoutConfig): FormLayoutConfig {
  const defaultLabourSection = VEHICLE_INSPECTION_LAYOUT.sections[VEHICLE_INSPECTION_LABOUR_SECTION_ID];
  if (!defaultLabourSection) {
    return config;
  }

  const currentLabourSection = config.sections[VEHICLE_INSPECTION_LABOUR_SECTION_ID];
  const sections: FormLayoutConfig['sections'] = {
    ...config.sections,
    [VEHICLE_INSPECTION_LABOUR_SECTION_ID]: {
      ...defaultLabourSection,
      ...(currentLabourSection ?? {}),
      fieldIds: currentLabourSection?.fieldIds.includes('labourGrid')
        ? currentLabourSection.fieldIds
        : [...(currentLabourSection?.fieldIds ?? []), 'labourGrid'],
    },
  };

  const productSectionId =
    Object.entries(sections).find(([, section]) => section.fieldIds.includes('productGrid'))?.[0] ??
    'vehicle-inspection-product-lines';
  const productTabIndex = config.tabs.findIndex((tab) => tab.sectionIds.includes(productSectionId));
  const labourTabIndex = config.tabs.findIndex((tab) => tab.sectionIds.includes(VEHICLE_INSPECTION_LABOUR_SECTION_ID));
  const shouldMoveLabourSection =
    labourTabIndex < 0 ||
    labourTabIndex === productTabIndex ||
    (productTabIndex >= 0 && labourTabIndex >= 0 && config.tabs[labourTabIndex].label === config.tabs[productTabIndex].label);

  if (!shouldMoveLabourSection) {
    return { ...config, sections };
  }

  const tabsWithoutLabour = config.tabs
    .map((tab) => ({ ...tab, sectionIds: tab.sectionIds.filter((sectionId) => sectionId !== VEHICLE_INSPECTION_LABOUR_SECTION_ID) }))
    .filter((tab) => tab.sectionIds.length > 0);
  const nextProductTabIndex = tabsWithoutLabour.findIndex((tab) => tab.sectionIds.includes(productSectionId));
  const targetTabIndex = nextProductTabIndex >= 0 ? nextProductTabIndex : 0;
  const tabs = tabsWithoutLabour.map((tab, tabIndex) => {
    if (tabIndex !== targetTabIndex) {
      return tab;
    }

    const insertIndex = Math.max(0, tab.sectionIds.indexOf(productSectionId)) + 1;
    const sectionIds = [...tab.sectionIds];
    sectionIds.splice(insertIndex, 0, VEHICLE_INSPECTION_LABOUR_SECTION_ID);
    return { ...tab, sectionIds };
  });

  return { ...config, sections, tabs };
}
// ============================================================================
// PAGE HEADER
// ============================================================================

function getHeaderStatusLabel(status: VehicleInspectionData['status']): string {
  switch (status) {
    case 'PendingApproval':
      return 'Pending Approval';
    case 'Approved':
      return 'Approved';
    case 'Cancelled':
      return 'Cancelled';
    case 'Rejected':
      return 'Rejected';
    default:
      return 'Open';
  }
}

function getVehicleInspectionLifecycleProgress(entries: VehicleInspectionLifecycleEntry[] | undefined) {
  const entryByStage = new Map((entries ?? []).map((entry) => [entry.stage, entry]));
  let currentStageIndex = -1;
  VEHICLE_INSPECTION_LIFECYCLE_STAGES.forEach((stage, index) => {
    if (entryByStage.has(stage)) {
      currentStageIndex = index;
    }
  });
  const hasAnyStage = currentStageIndex >= 0;
  const isJourneyComplete = hasAnyStage && VEHICLE_INSPECTION_LIFECYCLE_STAGES[currentStageIndex] === 'Delivered';

  return { entryByStage, currentStageIndex, hasAnyStage, isJourneyComplete };
}

// ============================================================================
// LINE ITEMS TABLE
// ============================================================================

const LineItemsSection: React.FC<{
  variant: 'part' | 'labour';
  gridId: string;
  title: string;
  lineLabel: string;
  lineLabelPlural: string;
  emptyState: React.ReactNode;
  selectionAriaLabel: string;
  productCodeDataTour?: string;
  requestedQtyDataTour?: string;
  headerActions?: React.ReactNode;
  mobileEditorTitle: (line: LineItem, index: number) => string;
  items: LineItem[];
  lineErrors: Record<string, LineValidationErrors>;
  selectedLineIds: string[];
  onAddLine: (context?: EditableGridAddRowContext) => string | undefined;
  onMobileLineEditorClose: (lineId: string, line: LineItem) => void;
  onDuplicateLine: (lineId: string) => void;
  onDeleteLine: (lineId: string) => void;
  onSelectedLineIdsChange: (lineIds: string[]) => void;
  onOpenBulkEdit: () => void;
  onBulkDuplicateLines: () => void;
  onBulkDeleteLines: () => void;
  onFieldChange: (lineId: string, fieldName: EditableLineFieldName, value: string) => void;
  onNumericBlur: (lineId: string, fieldName: 'requestedQty') => void;
  onLineBlur: (lineId: string) => void;
  onIncompleteLine: (line: LineItem) => void;
  isLineComplete: (line: LineItem) => boolean;
  setFieldRef: (
    lineId: string,
    fieldName: EditableLineFieldName
  ) => (element: EditableGridCellElement | null) => void;
  gridColumns: FormLayoutGridColumn[];
  getRowSelectable?: (line: LineItem) => boolean;
  isRowDeletable?: (line: LineItem) => boolean;
}> = ({
  variant,
  gridId,
  title,
  lineLabel,
  lineLabelPlural,
  emptyState,
  selectionAriaLabel,
  productCodeDataTour,
  requestedQtyDataTour,
  headerActions,
  mobileEditorTitle,
  items,
  lineErrors,
  selectedLineIds,
  onAddLine,
  onMobileLineEditorClose,
  onDuplicateLine,
  onDeleteLine,
  onSelectedLineIdsChange,
  onOpenBulkEdit,
  onBulkDuplicateLines,
  onBulkDeleteLines,
  onFieldChange,
  onNumericBlur,
  onLineBlur,
  onIncompleteLine,
  isLineComplete,
  setFieldRef,
  gridColumns,
  getRowSelectable,
  isRowDeletable,
}) => {
  const totalRequestedQty = items.reduce((sum, item) => sum + parseDecimal(item.requestedQty), 0);
  const totalOrderedQty = items.reduce((sum, item) => sum + parseDecimal(item.orderedQty), 0);
  const totalCancelledQty = items.reduce((sum, item) => sum + parseDecimal(item.cancelledQty), 0);
  const totalPendingQty = items.reduce((sum, item) => sum + Math.max(getPendingQty(item), 0), 0);
  const totalTaxableAmount = items.reduce((sum, item) => sum + getLineTaxableAmount(item), 0);
  const totalAmount = items.reduce((sum, item) => sum + getLineTotalAmount(item), 0);

  const bulkActions = useMemo<EditableGridBulkAction<LineItem>[]>(() => {
    const baseActions: EditableGridBulkAction<LineItem>[] = [
      {
        id: 'bulk-edit',
        label: 'Bulk edit',
        icon: <PencilLine size={14} aria-hidden="true" />,
        tone: 'primary',
        onAction: onOpenBulkEdit,
      },
      {
        id: 'duplicate',
        label: 'Duplicate',
        icon: <Copy size={14} aria-hidden="true" />,
        onAction: onBulkDuplicateLines,
      },
      {
        id: 'delete',
        label: 'Delete',
        icon: <Trash2 size={14} aria-hidden="true" />,
        tone: 'danger',
        onAction: onBulkDeleteLines,
      },
    ];

    if (variant !== 'labour') {
      return baseActions;
    }

    return baseActions.filter((action) => action.id === 'bulk-edit');
  }, [onBulkDeleteLines, onBulkDuplicateLines, onOpenBulkEdit, variant]);

  const editableColumns = useMemo<EditableGridColumn<LineItem>[]>(() => {
    const baseColumns: EditableGridColumn<LineItem>[] = [
    {
      id: 'productCode',
      label: 'Product Code',
      kind: 'lookup',
      width: 228,
      minWidth: 196,
      locked: true,
      pinned: 'left',
      hideable: false,
      mobilePriority: 1,
      required: true,
      getValue: (line) => line.productCode,
      inputRef: (line, element) => setFieldRef(line.id, 'productCode')(element),
      dataTour: (_line, index) => index === 0 ? productCodeDataTour : undefined,
      lookupTitle: variant === 'labour' ? 'Select Labour' : 'Select Product',
      searchPlaceholder: variant === 'labour' ? 'Search labour code or name' : 'Search product code or name',
      searchable: true,
      options: variant === 'labour'
        ? [
            { value: '', label: 'Select labour' },
            ...labourOptions.map((option) => ({
              value: option.code,
              label: `${option.code} - ${option.name}`,
            })),
          ]
        : [
            { value: '', label: 'Select product' },
            ...productOptions.map((option) => ({
              value: option.code,
              label: `${option.code} - ${option.name}`,
            })),
          ],
      onChange: (line, value) => onFieldChange(line.id, 'productCode', value),
      onBlur: (line) => onLineBlur(line.id),
    },
    {
      id: 'productName',
      label: 'Product Name',
      kind: 'computed',
      width: 210,
      minWidth: 180,
      mobilePriority: 2,
      readOnly: true,
      getValue: (line) => line.productName,
    },
    {
      id: 'description',
      label: 'Description',
      kind: 'computed',
      width: 260,
      minWidth: 220,
      readOnly: true,
      getValue: (line) => line.description,
    },
    {
      id: 'uom',
      label: 'UOM',
      kind: 'select',
      width: 128,
      minWidth: 112,
      locked: true,
      hideable: false,
      mobilePriority: 3,
      required: true,
      getValue: (line) => line.uom,
      inputRef: (line, element) => setFieldRef(line.id, 'uom')(element),
      options: (line) => {
        const catalogEntry = variant === 'labour' ? getLabourOption(line.productCode) : getProductOption(line.productCode);
        return [
          { value: '', label: 'Select UOM' },
          ...((catalogEntry?.uoms ?? []).map((uom) => ({ value: uom, label: uom }))),
        ];
      },
      onChange: (line, value) => onFieldChange(line.id, 'uom', value),
      onBlur: (line) => onLineBlur(line.id),
    },
    {
      id: 'priority',
      label: 'Priority',
      kind: 'select',
      width: 148,
      minWidth: 128,
      getValue: (line) => line.priority,
      inputRef: (line, element) => setFieldRef(line.id, 'priority')(element),
      options: linePriorityOptions,
      mobileControlPresentation: 'segmented',
      onChange: (line, value) => onFieldChange(line.id, 'priority', value),
    },
    {
      id: 'requirementDate',
      label: 'Requirement Date',
      kind: 'date',
      width: 168,
      minWidth: 148,
      getValue: (line) => line.requirementDate,
      inputRef: (line, element) => setFieldRef(line.id, 'requirementDate')(element),
      onChange: (line, value) => onFieldChange(line.id, 'requirementDate', value),
    },
    {
      id: 'requestedQty',
      label: 'Requested Qty.',
      kind: 'number',
      align: 'right',
      width: 148,
      minWidth: 124,
      locked: true,
      hideable: false,
      mobilePriority: 4,
      required: true,
      placeholder: '0.00',
      inputMode: 'decimal',
      getValue: (line) => line.requestedQty,
      inputRef: (line, element) => setFieldRef(line.id, 'requestedQty')(element),
      dataTour: (_line, index) => index === 0 ? requestedQtyDataTour : undefined,
      onChange: (line, value) => onFieldChange(line.id, 'requestedQty', value),
      onBlur: (line) => onNumericBlur(line.id, 'requestedQty'),
    },
    {
      id: 'orderedQty',
      label: variant === 'part' ? 'Issued Qty.' : 'Ordered Qty.',
      kind: 'computed',
      align: 'right',
      width: 148,
      minWidth: 124,
      locked: true,
      hideable: false,
      mobilePriority: 6,
      readOnly: true,
      className: 'editable-transaction-grid__control--number',
      getValue: (line) => parseDecimal(line.orderedQty),
      format: (value) => formatDecimal(Number(value) || 0),
    },
    {
      id: 'cancelledQty',
      label: 'Cancelled Qty.',
      kind: 'computed',
      align: 'right',
      width: 148,
      minWidth: 124,
      locked: true,
      hideable: false,
      mobilePriority: 7,
      readOnly: true,
      className: 'editable-transaction-grid__control--number',
      getValue: (line) => parseDecimal(line.cancelledQty),
      format: (value) => formatDecimal(Number(value) || 0),
    },
    {
      id: 'pendingQty',
      label: 'Pending Qty.',
      kind: 'computed',
      align: 'right',
      width: 148,
      minWidth: 124,
      locked: true,
      hideable: false,
      mobilePriority: 5,
      readOnly: true,
      className: 'editable-transaction-grid__control--number',
      getValue: (line) => Math.max(getPendingQty(line), 0),
      format: (value) => formatDecimal(Number(value) || 0),
    },
    {
      id: 'status',
      label: 'Status',
      kind: 'status',
      width: 168,
      minWidth: 148,
      mobilePriority: 8,
      readOnly: true,
      getValue: (line) => getLineStatus(line),
      renderDisplay: (line) => <StatusBadge kind="line-status" value={getLineStatus(line)} />,
    },
    {
      id: 'cancellationReason',
      label: 'Cancellation Reason',
      kind: 'select',
      width: 210,
      minWidth: 180,
      getValue: (line) => line.cancellationReason,
      inputRef: (line, element) => setFieldRef(line.id, 'cancellationReason')(element),
      options: cancellationReasonOptions,
      disabled: (line) => parseDecimal(line.cancelledQty) <= 0,
      onChange: (line, value) => onFieldChange(line.id, 'cancellationReason', value),
      onBlur: (line) => onLineBlur(line.id),
    },
    {
      id: 'remarks',
      label: 'Remarks',
      kind: 'remarks',
      width: 240,
      minWidth: 200,
      placeholder: 'Add remarks... (max 500 characters)',
      maxLength: 500,
      getValue: (line) => line.remarks,
      inputRef: (line, element) => setFieldRef(line.id, 'remarks')(element),
      onChange: (line, value) => onFieldChange(line.id, 'remarks', value),
      onBlur: (line) => onLineBlur(line.id),
    },
    ];

    const moneyFormat = (value: unknown) => formatDecimal(Number(value) || 0);
    const percentFormat = (value: unknown) => `${formatDecimal(Number(value) || 0)}%`;

    if (variant === 'labour') {
      const labourBaseColumns = baseColumns.filter(
        (column) => !['priority', 'requirementDate', 'orderedQty', 'cancelledQty', 'pendingQty', 'status'].includes(column.id)
      );

      return [
        ...labourBaseColumns,
        {
          id: 'flags',
          label: '',
          kind: 'computed',
          width: 40,
          minWidth: 40,
          locked: true,
          pinned: 'left',
          hideable: false,
          readOnly: true,
          getValue: () => '',
          renderDisplay: (line) => {
            const hasRecall = Boolean(line.recallCampaignReference);
            const hasRepeat = Boolean(line.repeatVisitReference);
            const hasAutofill = Boolean(line.isAutofilled);
            if (!hasRecall && !hasRepeat && !hasAutofill) {
              return null;
            }
            return (
              <span className="vehicle-inspection-line-flags">
                {hasRecall && (
                  <span className="vehicle-inspection-line-flags__icon vehicle-inspection-line-flags__icon--recall" title={`Recall ${line.recallCampaignReference}`}>
                    <AlertTriangle size={14} aria-hidden="true" />
                  </span>
                )}
                {hasRepeat && (
                  <span className="vehicle-inspection-line-flags__icon vehicle-inspection-line-flags__icon--repeat" title={`Repeat visit ${line.repeatVisitReference}`}>
                    <RotateCcw size={14} aria-hidden="true" />
                  </span>
                )}
                {hasAutofill && (
                  <span className="vehicle-inspection-line-flags__icon vehicle-inspection-line-flags__icon--autofill" title="Added via Autofill">
                    <Sparkles size={14} aria-hidden="true" />
                  </span>
                )}
              </span>
            );
          },
        },
        {
          id: 'sacCode',
          label: 'SAC',
          kind: 'computed',
          width: 110,
          minWidth: 96,
          readOnly: true,
          getValue: (line) => getLabourOption(line.productCode)?.sacCode ?? '',
        },
        {
          id: 'serviceType',
          label: 'Service Type',
          kind: 'select',
          width: 176,
          minWidth: 156,
          getValue: (line) => line.serviceType ?? '',
          inputRef: (line, element) => setFieldRef(line.id, 'serviceType')(element),
          options: VEHICLE_INSPECTION_SERVICE_TYPE_OPTIONS,
          onChange: (line, value) => onFieldChange(line.id, 'serviceType', value),
          onBlur: (line) => onLineBlur(line.id),
        },
        {
          id: 'technician',
          label: 'Technician',
          kind: 'select',
          width: 196,
          minWidth: 168,
          getValue: (line) => line.technician ?? '',
          inputRef: (line, element) => setFieldRef(line.id, 'technician')(element),
          options: (line) => [
            { value: '', label: 'Select technician' },
            ...getVehicleInspectionStaffAssignment(VEHICLE_INSPECTION_TECHNICIAN_ROSTER, line.technician).options,
          ],
          onChange: (line, value) => onFieldChange(line.id, 'technician', value),
          onBlur: (line) => onLineBlur(line.id),
        },
        {
          id: 'rate',
          label: 'Rate',
          kind: 'computed',
          align: 'right',
          width: 120,
          minWidth: 104,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineRate(line),
          format: moneyFormat,
        },
        {
          id: 'startedAt',
          label: 'Start Date & Time',
          kind: 'date',
          dateInputType: 'datetime-local',
          width: 196,
          minWidth: 176,
          getValue: (line) => line.startedAt ?? '',
          inputRef: (line, element) => setFieldRef(line.id, 'startedAt')(element),
          onChange: (line, value) => onFieldChange(line.id, 'startedAt', value),
          onBlur: (line) => onLineBlur(line.id),
        },
        {
          id: 'endedAt',
          label: 'End Date & Time',
          kind: 'date',
          dateInputType: 'datetime-local',
          width: 196,
          minWidth: 176,
          getValue: (line) => line.endedAt ?? '',
          inputRef: (line, element) => setFieldRef(line.id, 'endedAt')(element),
          onChange: (line, value) => onFieldChange(line.id, 'endedAt', value),
          onBlur: (line) => onLineBlur(line.id),
        },
        {
          id: 'discountPercent',
          label: 'Discount %',
          kind: 'number',
          align: 'right',
          width: 128,
          minWidth: 108,
          placeholder: '0.00',
          inputMode: 'decimal',
          getValue: (line) => line.discountPercent ?? '',
          inputRef: (line, element) => setFieldRef(line.id, 'discountPercent')(element),
          onChange: (line, value) => onFieldChange(line.id, 'discountPercent', value),
          onBlur: (line) => onLineBlur(line.id),
        },
        {
          id: 'discountAmount',
          label: 'Discount Amount',
          kind: 'computed',
          align: 'right',
          width: 148,
          minWidth: 124,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineDiscountAmount(line),
          format: moneyFormat,
        },
        {
          id: 'taxableAmount',
          label: 'Taxable Amount',
          kind: 'computed',
          align: 'right',
          width: 148,
          minWidth: 124,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineTaxableAmount(line),
          format: moneyFormat,
        },
        {
          id: 'cgstPercent',
          label: 'CGST %',
          kind: 'computed',
          align: 'right',
          width: 108,
          minWidth: 92,
          readOnly: true,
          getValue: (line) => getLineCgstPercent(line),
          format: percentFormat,
        },
        {
          id: 'cgstAmount',
          label: 'CGST Amount',
          kind: 'computed',
          align: 'right',
          width: 132,
          minWidth: 112,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineCgstAmount(line),
          format: moneyFormat,
        },
        {
          id: 'sgstPercent',
          label: 'SGST %',
          kind: 'computed',
          align: 'right',
          width: 108,
          minWidth: 92,
          readOnly: true,
          getValue: (line) => getLineSgstPercent(line),
          format: percentFormat,
        },
        {
          id: 'sgstAmount',
          label: 'SGST Amount',
          kind: 'computed',
          align: 'right',
          width: 132,
          minWidth: 112,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineSgstAmount(line),
          format: moneyFormat,
        },
        {
          id: 'totalAmount',
          label: 'Total Amount',
          kind: 'computed',
          align: 'right',
          width: 148,
          minWidth: 124,
          readOnly: true,
          className: 'editable-transaction-grid__control--number',
          getValue: (line) => getLineTotalAmount(line),
          format: moneyFormat,
        },
        {
          id: 'action',
          label: 'Action',
          kind: 'computed',
          width: 168,
          minWidth: 148,
          locked: true,
          pinned: 'right',
          hideable: false,
          readOnly: true,
          getValue: () => '',
          renderDisplay: (line, context) => {
            const currentStatus = line.labourStatus || 'Awaiting';
            const setStatus = (nextStatus: NonNullable<LineItem['labourStatus']>) => {
              onFieldChange(line.id, 'labourStatus', nextStatus);
              onLineBlur(line.id);
            };
            const rowIndex = context.rowIndex;

            return (
              <div className="vehicle-inspection-labour-status-control">
                <div className="editable-transaction-grid__row-actions">
                  {currentStatus === 'Awaiting' && (
                    <Tooltip title="Start" arrow placement="top">
                      <button
                        type="button"
                        className="editable-transaction-grid__icon-action editable-transaction-grid__icon-action--start"
                        aria-label={`Start line ${rowIndex + 1}`}
                        onClick={() => setStatus('Started')}
                      >
                        <Play size={14} aria-hidden="true" />
                      </button>
                    </Tooltip>
                  )}
                  {currentStatus === 'Started' && (
                    <>
                      <Tooltip title="Pause" arrow placement="top">
                        <button
                          type="button"
                          className="editable-transaction-grid__icon-action editable-transaction-grid__icon-action--pause"
                          aria-label={`Pause line ${rowIndex + 1}`}
                          onClick={() => setStatus('Paused')}
                        >
                          <Pause size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                      <Tooltip title="Complete" arrow placement="top">
                        <button
                          type="button"
                          className="editable-transaction-grid__icon-action editable-transaction-grid__icon-action--complete"
                          aria-label={`Complete line ${rowIndex + 1}`}
                          onClick={() => setStatus('Completed')}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                    </>
                  )}
                  {currentStatus === 'Paused' && (
                    <>
                      <Tooltip title="Resume" arrow placement="top">
                        <button
                          type="button"
                          className="editable-transaction-grid__icon-action editable-transaction-grid__icon-action--start"
                          aria-label={`Resume line ${rowIndex + 1}`}
                          onClick={() => setStatus('Started')}
                        >
                          <Play size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                      <Tooltip title="Complete" arrow placement="top">
                        <button
                          type="button"
                          className="editable-transaction-grid__icon-action editable-transaction-grid__icon-action--complete"
                          aria-label={`Complete line ${rowIndex + 1}`}
                          onClick={() => setStatus('Completed')}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                        </button>
                      </Tooltip>
                    </>
                  )}
                  {currentStatus === 'Completed' && (
                    <Tooltip title="Reopen" arrow placement="top">
                      <button
                        type="button"
                        className="editable-transaction-grid__icon-action"
                        aria-label={`Reopen line ${rowIndex + 1}`}
                        onClick={() => setStatus('Started')}
                      >
                        <Undo2 size={14} aria-hidden="true" />
                      </button>
                    </Tooltip>
                  )}
                  <Tooltip title="Delete line" arrow placement="top">
                    <button
                      type="button"
                      className="editable-transaction-grid__icon-action editable-transaction-grid__delete"
                      aria-label={`Delete line ${rowIndex + 1}`}
                      onClick={() => onDeleteLine(line.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </Tooltip>
                </div>
                {currentStatus === 'Paused' && (
                  <div className="vehicle-inspection-labour-status-control__pause-fields">
                    <select
                      className="vehicle-inspection-labour-status-control__pause-reason"
                      value={line.pauseReason ?? ''}
                      onChange={(event) => onFieldChange(line.id, 'pauseReason', event.target.value)}
                      onBlur={() => onLineBlur(line.id)}
                      aria-label="Pause reason"
                    >
                      {pauseReasonOptions.map((option) => (
                        <option key={option.value || 'blank'} value={option.value}>
                          {option.value ? option.label : 'Select pause reason'}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      className="vehicle-inspection-labour-status-control__pause-remarks"
                      placeholder="Pause remarks (optional)"
                      maxLength={500}
                      value={line.pauseRemarks ?? ''}
                      onChange={(event) => onFieldChange(line.id, 'pauseRemarks', event.target.value.slice(0, 500))}
                      onBlur={() => onLineBlur(line.id)}
                      aria-label="Pause remarks"
                    />
                  </div>
                )}
              </div>
            );
          },
        },
      ];
    }

    return [
      ...baseColumns,
      {
        id: 'flags',
        label: '',
        kind: 'computed',
        width: 40,
        minWidth: 40,
        locked: true,
        pinned: 'left',
        hideable: false,
        readOnly: true,
        getValue: () => '',
        renderDisplay: (line) => {
          const hasRecall = Boolean(line.recallCampaignReference);
          const hasRepeat = Boolean(line.repeatVisitReference);
          if (!hasRecall && !hasRepeat) {
            return null;
          }
          return (
            <span className="vehicle-inspection-line-flags">
              {hasRecall && (
                <span className="vehicle-inspection-line-flags__icon vehicle-inspection-line-flags__icon--recall" title={`Recall ${line.recallCampaignReference}`}>
                  <AlertTriangle size={14} aria-hidden="true" />
                </span>
              )}
              {hasRepeat && (
                <span className="vehicle-inspection-line-flags__icon vehicle-inspection-line-flags__icon--repeat" title={`Repeat visit ${line.repeatVisitReference}`}>
                  <RotateCcw size={14} aria-hidden="true" />
                </span>
              )}
            </span>
          );
        },
      },
      {
        id: 'hsnCode',
        label: 'HSN',
        kind: 'computed',
        width: 110,
        minWidth: 96,
        readOnly: true,
        getValue: (line) => getProductOption(line.productCode)?.hsnCode ?? '',
      },
      {
        id: 'serviceType',
        label: 'Service Type',
        kind: 'select',
        width: 176,
        minWidth: 156,
        getValue: (line) => line.serviceType ?? '',
        inputRef: (line, element) => setFieldRef(line.id, 'serviceType')(element),
        options: VEHICLE_INSPECTION_SERVICE_TYPE_OPTIONS,
        onChange: (line, value) => onFieldChange(line.id, 'serviceType', value),
        onBlur: (line) => onLineBlur(line.id),
      },
      {
        id: 'technician',
        label: 'Technician',
        kind: 'select',
        width: 196,
        minWidth: 168,
        getValue: (line) => line.technician ?? '',
        inputRef: (line, element) => setFieldRef(line.id, 'technician')(element),
        options: (line) => [
          { value: '', label: 'Select technician' },
          ...getVehicleInspectionStaffAssignment(VEHICLE_INSPECTION_TECHNICIAN_ROSTER, line.technician).options,
        ],
        onChange: (line, value) => onFieldChange(line.id, 'technician', value),
        onBlur: (line) => onLineBlur(line.id),
      },
      {
        id: 'rate',
        label: 'Rate',
        kind: 'computed',
        align: 'right',
        width: 120,
        minWidth: 104,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineRate(line),
        format: moneyFormat,
      },
      {
        id: 'discountPercent',
        label: 'Discount %',
        kind: 'number',
        align: 'right',
        width: 128,
        minWidth: 108,
        placeholder: '0.00',
        inputMode: 'decimal',
        getValue: (line) => line.discountPercent ?? '',
        inputRef: (line, element) => setFieldRef(line.id, 'discountPercent')(element),
        onChange: (line, value) => onFieldChange(line.id, 'discountPercent', value),
        onBlur: (line) => onLineBlur(line.id),
      },
      {
        id: 'discountAmount',
        label: 'Discount Amount',
        kind: 'computed',
        align: 'right',
        width: 148,
        minWidth: 124,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineDiscountAmount(line),
        format: moneyFormat,
      },
      {
        id: 'taxableAmount',
        label: 'Taxable Amount',
        kind: 'computed',
        align: 'right',
        width: 148,
        minWidth: 124,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineTaxableAmount(line),
        format: moneyFormat,
      },
      {
        id: 'cgstPercent',
        label: 'CGST %',
        kind: 'computed',
        align: 'right',
        width: 108,
        minWidth: 92,
        readOnly: true,
        getValue: (line) => getLineCgstPercent(line),
        format: percentFormat,
      },
      {
        id: 'cgstAmount',
        label: 'CGST Amount',
        kind: 'computed',
        align: 'right',
        width: 132,
        minWidth: 112,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineCgstAmount(line),
        format: moneyFormat,
      },
      {
        id: 'sgstPercent',
        label: 'SGST %',
        kind: 'computed',
        align: 'right',
        width: 108,
        minWidth: 92,
        readOnly: true,
        getValue: (line) => getLineSgstPercent(line),
        format: percentFormat,
      },
      {
        id: 'sgstAmount',
        label: 'SGST Amount',
        kind: 'computed',
        align: 'right',
        width: 132,
        minWidth: 112,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineSgstAmount(line),
        format: moneyFormat,
      },
      {
        id: 'totalAmount',
        label: 'Total Amount',
        kind: 'computed',
        align: 'right',
        width: 148,
        minWidth: 124,
        readOnly: true,
        className: 'editable-transaction-grid__control--number',
        getValue: (line) => getLineTotalAmount(line),
        format: moneyFormat,
      },
      {
        id: 'action',
        label: 'Action',
        kind: 'actions',
        width: 72,
        minWidth: 72,
        locked: true,
        pinned: 'right',
        hideable: false,
      },
    ];
  }, [onDeleteLine, onFieldChange, onLineBlur, onNumericBlur, productCodeDataTour, requestedQtyDataTour, setFieldRef, variant]);

  const gridViewPresets = useMemo<EditableGridViewPreset[]>(() => {
    if (variant === 'labour') {
      return [
        {
          id: 'entry',
          label: 'Entry',
          columnIds: ['flags', 'productCode', 'productName', 'sacCode', 'serviceType', 'technician', 'requestedQty', 'rate', 'action'],
          description: 'Capture the labour operation, its assignment, and units.',
        },
        {
          id: 'progress',
          label: 'Progress',
          columnIds: ['flags', 'productCode', 'productName', 'startedAt', 'endedAt', 'action'],
          description: 'Track start, pause, and completion of each labour operation.',
        },
        {
          id: 'discountAndTaxes',
          label: 'Discount & Taxes',
          columnIds: ['flags', 'productCode', 'productName', 'requestedQty', 'rate', 'discountAmount', 'discountPercent', 'taxableAmount', 'cgstPercent', 'cgstAmount', 'sgstPercent', 'sgstAmount', 'totalAmount', 'action'],
          description: 'Review discount, taxable amount, and tax breakdown.',
        },
        {
          id: 'all',
          label: 'All',
          columnIds: editableColumns.map((column) => column.id),
          description: 'Show every labour-line column.',
        },
      ];
    }

    return [
      {
        id: 'entry',
        label: 'Entry',
        columnIds: ['flags', 'productCode', 'productName', 'uom', 'hsnCode', 'serviceType', 'technician', 'requestedQty', 'rate', 'action'],
        description: 'Capture the part, its assignment, and the requested quantity.',
      },
      {
        id: 'progress',
        label: 'Progress',
        columnIds: ['flags', 'productCode', 'productName', 'requestedQty', 'orderedQty', 'pendingQty', 'cancelledQty', 'action'],
        description: 'Review issued, pending, and cancelled quantity.',
      },
      {
        id: 'discountAndTaxes',
        label: 'Discount & Taxes',
        columnIds: ['flags', 'productCode', 'productName', 'requestedQty', 'rate', 'discountAmount', 'discountPercent', 'taxableAmount', 'cgstPercent', 'cgstAmount', 'sgstPercent', 'sgstAmount', 'totalAmount', 'action'],
        description: 'Review discount, taxable amount, and tax breakdown.',
      },
      {
        id: 'all',
        label: 'All',
        columnIds: editableColumns.map((column) => column.id),
        description: 'Show every part-line column.',
      },
    ];
  }, [editableColumns, lineLabel, variant]);

  const mobileFieldGroups = useMemo<EditableGridMobileFieldGroup<LineItem>[]>(() => {
    if (variant === 'labour') {
      return [
        {
          id: 'identity',
          label: 'Identity',
          columnIds: ['productCode', 'flags', 'productName', 'description', 'sacCode'],
        },
        {
          id: 'assignment',
          label: 'Assignment',
          columnIds: ['serviceType', 'technician', 'requestedQty'],
        },
        {
          id: 'schedule',
          label: 'Schedule',
          columnIds: ['startedAt', 'endedAt', 'action'],
        },
        {
          id: 'pricingAndTax',
          label: 'Pricing & Tax',
          columnIds: ['rate', 'discountPercent', 'discountAmount', 'taxableAmount', 'cgstPercent', 'cgstAmount', 'sgstPercent', 'sgstAmount', 'totalAmount'],
        },
      ];
    }

    return [
      {
        id: 'identity',
        label: 'Identity',
        columnIds: ['productCode', 'flags', 'productName', 'description', 'uom', 'hsnCode'],
      },
      {
        id: 'assignment',
        label: 'Assignment',
        columnIds: ['serviceType', 'technician'],
      },
      {
        id: 'requirement',
        label: 'Requirement',
        columnIds: ['requestedQty', 'priority', 'requirementDate', 'remarks'],
      },
      {
        id: 'pricingAndTax',
        label: 'Pricing & Tax',
        columnIds: ['rate', 'discountPercent', 'discountAmount', 'taxableAmount', 'cgstPercent', 'cgstAmount', 'sgstPercent', 'sgstAmount', 'totalAmount'],
      },
      {
        id: 'progress',
        label: 'Progress',
        columnIds: ['orderedQty', 'cancelledQty', 'pendingQty', 'status', 'cancellationReason'],
      },
    ];
  }, [variant]);

  const renderedLayoutColumns = useMemo(
    () => gridColumns.filter((column) => column.key !== 'action'),
    [gridColumns]
  );

  const footerAggregates = useMemo(() => ({
    requestedQty: formatDecimal(totalRequestedQty),
    orderedQty: formatDecimal(totalOrderedQty),
    cancelledQty: formatDecimal(totalCancelledQty),
    pendingQty: formatDecimal(totalPendingQty),
    taxableAmount: formatDecimal(totalTaxableAmount),
    totalAmount: formatDecimal(totalAmount),
  }), [totalAmount, totalCancelledQty, totalOrderedQty, totalPendingQty, totalRequestedQty, totalTaxableAmount]);

  return (
    <EditableTransactionGrid
      gridId={gridId}
      title={title}
      lineCountLabel={String(items.length)}
      hideHeaderIdentity
      headerActions={headerActions}
      primaryActionLabel="Add line"
      rows={items}
      columns={editableColumns}
      rowId={(line) => line.id}
      errors={lineErrors}
      validationDisplay="row-summary"
      selection={{
        selectedRowIds: selectedLineIds,
        onSelectionChange: (nextIds) => onSelectedLineIdsChange(nextIds),
        ariaLabel: selectionAriaLabel,
        getRowSelectable,
      }}
      isRowDeletable={isRowDeletable}
      bulkActions={bulkActions}
      selectionColumnLabel={selectionAriaLabel}
      layoutColumns={renderedLayoutColumns}
      viewPresets={gridViewPresets}
      defaultViewId="entry"
      footerAggregates={footerAggregates}
      ariaLabel={`Vehicle Inspection ${lineLabelPlural.toLowerCase()} editable grid`}
      mobileEditorTitle={mobileEditorTitle}
      mobileLayout={{
        breakpoint: 'tablet-portrait',
        presentation: 'compact-inline',
        stickyAddAction: true,
        stickyActionOffset: 'var(--create-pr-mobile-grid-action-offset, 0px)',
        inlineFieldIds: variant === 'part'
          ? ['productCode', 'uom', 'requestedQty', 'rate', 'totalAmount']
          : ['productCode', 'labourStatus', 'requestedQty', 'rate', 'totalAmount'],
        showIssueSummary: true,
        editorPresentation: 'accordions',
        editorAccordionDefaults: {
          newRowOpenGroupIds: ['identity'],
          existingRowOpenGroupIds: ['identity'],
        },
        fieldGroups: mobileFieldGroups,
      }}
      emptyState={emptyState}
      isRowComplete={isLineComplete}
      onAddRow={onAddLine}
      onMobileEditorClose={(lineId, line) => onMobileLineEditorClose(lineId, line)}
      onDuplicateRow={variant === 'labour' ? undefined : (lineId) => onDuplicateLine(lineId)}
      onDeleteRow={(lineId) => onDeleteLine(lineId)}
      onIncompleteRow={onIncompleteLine}
      getMobileRowSummary={(line, { rowIndex, firstError }) => {
        const status = getLineStatus(line);
        const productLabel = line.productCode
          ? `${line.productCode}${line.productName ? ` - ${line.productName}` : ''}`
          : `${lineLabel} ${rowIndex + 1}`;

        if (variant === 'labour') {
          const labourStatusValue = line.labourStatus || 'Awaiting';
          return {
            title: productLabel,
            subtitle: line.startedAt ? `Started ${line.startedAt.replace('T', ' ')}` : 'Not started yet',
            status: <StatusBadge kind="labour-status" value={labourStatusValue} />,
            detail: firstError,
            metrics: [
              { label: 'Units', value: line.requestedQty || '0.00' },
              { label: 'Rate', value: formatDecimal(getLineRate(line)) },
            ],
          };
        }

        return {
          title: productLabel,
          subtitle: line.uom ? `UOM ${line.uom}` : 'Select product and UOM',
          status: <StatusBadge kind="line-status" value={status} />,
          detail: firstError,
          metrics: [
            { label: 'Requested', value: line.requestedQty || '0.00' },
            { label: 'Pending', value: formatDecimal(Math.max(getPendingQty(line), 0)) },
          ],
        };
      }}
    />
  );
};
// ============================================================================
// ATTACHMENTS SECTION
// ============================================================================


// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

interface CreateVehicleInspectionProps {
  onBack?: () => void;
  onNavigateToList?: () => void;
  onNavigateToPurchaseOrderList?: () => void;
  editingDocument?: VehicleInspectionDocument | null;
  tourMode?: 'vehicle-inspection-create';
  configurationMode?: boolean;
}

function isVehicleInspectionIntakeDraft(value: unknown): value is VehicleInspectionIntakeDraft {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const draft = value as Partial<VehicleInspectionIntakeDraft>;
  return Boolean(
    draft.vehicleId &&
    draft.registrationNumber &&
    draft.engineNumber &&
    draft.vin &&
    draft.mobileNumber &&
    draft.customerName &&
    draft.model &&
    typeof draft.odometer === 'number'
  );
}

function loadVehicleInspectionIntakeDraft(): VehicleInspectionIntakeDraft | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const rawDraft = window.sessionStorage.getItem(VEHICLE_INSPECTION_INTAKE_DRAFT_STORAGE_KEY);

    if (!rawDraft) {
      return null;
    }

    const parsedDraft = JSON.parse(rawDraft);
    return isVehicleInspectionIntakeDraft(parsedDraft) ? parsedDraft : null;
  } catch {
    return null;
  }
}

function clearVehicleInspectionIntakeDraft() {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.removeItem(VEHICLE_INSPECTION_INTAKE_DRAFT_STORAGE_KEY);
  } catch {
    // Nothing else to clean up if storage is unavailable.
  }
}

function buildVehicleInspectionIntakeRemarks(draft: VehicleInspectionIntakeDraft): string {
  const odometerText = draft.clusterUnreadable
    ? `Odometer: Cluster unreadable (using last recorded ${draft.odometer.toLocaleString('en-IN')} km)`
    : `Odometer: ${draft.odometer.toLocaleString('en-IN')} km`;

  return [
    `Vehicle: ${draft.registrationNumber} (${draft.model})`,
    `Customer: ${draft.customerName}`,
    `VIN: ${draft.vin}`,
    `Engine: ${draft.engineNumber}`,
    `Mobile: ${draft.mobileNumber}`,
    odometerText,
    draft.lastRecordedOdometer && draft.lastRecordedDate
      ? `Last recorded: ${draft.lastRecordedOdometer.toLocaleString('en-IN')} km on ${formatDate(draft.lastRecordedDate)}`
      : '',
    draft.odometerAnomalyResolution === 'replaced' && draft.odometerLifetimeDistance
      ? `Odometer: Cluster replaced — lifetime distance ${draft.odometerLifetimeDistance.toLocaleString('en-IN')} km, pending supervisor sign-off.`
      : draft.odometerAnomalyResolution === 'flagged'
        ? 'Odometer: Reading flagged for inspection.'
        : '',
    draft.appointmentTime ? `Appointment: ${draft.appointmentTime}` : '',
    draft.concern ? `Concern: ${draft.concern}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function applyVehicleInspectionIntakeDraft(baseVehicleInspection: VehicleInspectionData, draft: VehicleInspectionIntakeDraft): VehicleInspectionData {
  return {
    ...baseVehicleInspection,
    status: draft.approvalRequestedAt ? 'PendingApproval' : baseVehicleInspection.status,
    title: `${draft.registrationNumber} - ${draft.serviceType || 'Service job'}`,
    supplier: draft.customerName,
    supplierContact: draft.mobileNumber,
    referenceNumber: draft.registrationNumber,
    deliveryLocation: draft.serviceBay || baseVehicleInspection.deliveryLocation,
    spendCategory: draft.serviceType || baseVehicleInspection.spendCategory,
    remarks: buildVehicleInspectionIntakeRemarks(draft),
    internalNotes: draft.concern,
    customerName: draft.customerName,
    vehicleRegistration: draft.registrationNumber,
    vehicleModel: draft.model,
    vehicleVariant: draft.variant,
    vehicleColor: draft.color,
    vehicleVin: draft.vin,
    vehicleEngineNumber: draft.engineNumber,
    vehicleMobileNumber: draft.mobileNumber,
    odometerReading: draft.odometer,
    serviceType: draft.serviceType,
    clusterUnreadable: draft.clusterUnreadable,
    lastRecordedOdometer: draft.lastRecordedOdometer,
    lastRecordedDate: draft.lastRecordedDate,
    odometerAnomalyResolution: draft.odometerAnomalyResolution,
    odometerReadingBeforeChange: draft.odometerReadingBeforeChange,
    odometerLifetimeDistance: draft.odometerLifetimeDistance,
    intakeSource: draft.source,
    recallCampaignReference: draft.recallCampaignReference,
    repeatVisitVehicleInspectionNumber: draft.repeatVisitVehicleInspectionNumber,
    hexUpdateInfo: draft.hexUpdateInfo,
    futureAdvise: draft.futureAdvise,
    approvalRequestedAt: draft.approvalRequestedAt,
    promisedAt: draft.promisedAt,
    priorityFlaggedAt: draft.priorityFlaggedAt,
    priorityReason: draft.priorityReason,
    priorityDelayReason: draft.priorityDelayReason,
    vasRenewals: draft.vasRenewals,
    vasOffers: draft.vasOffers,
    vasActiveContracts: draft.vasActiveContracts,
  };
}

interface VehicleInspectionStaffOption {
  name: string;
  jobsToday: number;
}

const VEHICLE_INSPECTION_SERVICE_ADVISOR_NAMES = ['M. Pawar', 'S. Kulkarni', 'A. Singh', 'P. Mehta', 'D. Rao', 'R. Iyer'];

const VEHICLE_INSPECTION_TECHNICIAN_ROSTER: VehicleInspectionStaffOption[] = [
  { name: 'Roshan Naik', jobsToday: 2 },
  { name: 'Amit Singh', jobsToday: 3 },
  { name: 'Priya Desai', jobsToday: 0 },
  { name: 'Vikram Shetty', jobsToday: 1 },
];

const VEHICLE_INSPECTION_FLOOR_SUPERVISOR_ROSTER: VehicleInspectionStaffOption[] = [
  { name: 'Manoj Deshpande', jobsToday: 4 },
  { name: 'Kavita Rane', jobsToday: 2 },
];

const VEHICLE_INSPECTION_FINAL_INSPECTOR_ROSTER: VehicleInspectionStaffOption[] = [
  { name: 'Suresh Bhosale', jobsToday: 1 },
  { name: 'Anita Kulkarni', jobsToday: 0 },
  { name: 'Rakesh Jadhav', jobsToday: 2 },
];

const VEHICLE_INSPECTION_SERVICE_TYPE_OPTIONS = [
  { value: '', label: 'Select service type' },
  { value: 'General Service', label: 'General Service' },
  { value: 'Running Repair', label: 'Running Repair' },
  { value: 'Free Service', label: 'Free Service' },
  { value: 'Scheduled Service', label: 'Scheduled Service' },
  { value: 'Accident / Insurance', label: 'Accident / Insurance' },
  { value: 'Recall Campaign', label: 'Recall Campaign' },
  { value: 'Pre-delivery Inspection', label: 'Pre-delivery Inspection' },
];

function getVehicleInspectionServiceAdvisorOptions(currentAdvisor?: string) {
  const options = [
    { value: '', label: 'Select service advisor' },
    ...VEHICLE_INSPECTION_SERVICE_ADVISOR_NAMES.map((name) => ({ value: name, label: name })),
  ];

  if (currentAdvisor && !options.some((option) => option.value === currentAdvisor)) {
    return [...options, { value: currentAdvisor, label: currentAdvisor }];
  }

  return options;
}

function getVehicleInspectionStaffAssignment(roster: VehicleInspectionStaffOption[], currentValue?: string) {
  const sortedRoster = [...roster].sort((a, b) => a.jobsToday - b.jobsToday);
  const options = sortedRoster.map((staff) => ({
    value: staff.name,
    label: `${staff.name} - ${staff.jobsToday} ${staff.jobsToday === 1 ? 'job' : 'jobs'} today`,
  }));
  const defaultValue = sortedRoster[0]?.name ?? '';

  if (currentValue && !options.some((option) => option.value === currentValue)) {
    options.push({ value: currentValue, label: currentValue });
  }

  return { options, defaultValue };
}

function getVehicleInspectionTripPriceLabel(distanceKm?: number): { amountLabel: string; helpText: string } {
  const helpText = 'Complimentary within 10 km; ₹15/km beyond that.';

  if (distanceKm == null || Number.isNaN(distanceKm) || distanceKm <= 0) {
    return { amountLabel: '—', helpText };
  }

  if (distanceKm <= 10) {
    return { amountLabel: 'Complimentary', helpText };
  }

  const chargeableDistance = distanceKm - 10;
  const price = Math.round(chargeableDistance * 15);
  return { amountLabel: `₹${price.toLocaleString('en-IN')}`, helpText };
}

const VEHICLE_INSPECTION_IDENTITY_SECTION_IDS = [
  'vehicle-inspection-service-odometer',
  'vehicle-inspection-accident-insurance',
  'vehicle-inspection-pickup-dropoff',
];

// Sections that use the compact "icon" accordion presentation (icon left of title, inline
// summary, no margin). Broader than VEHICLE_INSPECTION_IDENTITY_SECTION_IDS — also covers Parts & Labour,
// whose grids stay exactly as they are; only the section header treatment matches Identity Details.
const VEHICLE_INSPECTION_COMPACT_SECTION_IDS = [...VEHICLE_INSPECTION_IDENTITY_SECTION_IDS, 'vehicle-inspection-product-lines', 'vehicle-inspection-labour-lines'];

// The "Service Type" value arrives with different casing depending on entry path — the in-form
// dropdown uses 'Accident / Insurance' while the intake wizard uses 'Accident / insurance' — so
// this check is case-insensitive rather than relying on either literal casing.
function isAccidentInsuranceServiceType(serviceType: string | undefined): boolean {
  return serviceType?.trim().toLowerCase() === 'accident / insurance';
}

function getInitialVehicleInspection(editingDocument?: VehicleInspectionDocument | null, intakeDraft?: VehicleInspectionIntakeDraft | null): VehicleInspectionData {
  if (editingDocument) {
    return {
      number: editingDocument.number,
      documentDate: editingDocument.documentDateTime.slice(0, 10),
      title: editingDocument.title,
      requestor: editingDocument.requesterName,
      department: editingDocument.department,
      costCenter: editingDocument.costCenter,
      legalEntity: editingDocument.legalEntity,
      deliveryLocation: editingDocument.branch,
      currency: editingDocument.currency,
      neededByDate: editingDocument.requirementDate,
      validTillDate: editingDocument.validTillDate,
      priority: editingDocument.priority,
      status:
        editingDocument.status === 'Pending Approval'
          ? 'PendingApproval'
          : editingDocument.status === 'Approved'
            ? 'Approved'
            : editingDocument.status === 'Rejected'
              ? 'Rejected'
              : editingDocument.status === 'Cancelled'
                ? 'Cancelled'
              : 'Draft',
      supplier: editingDocument.supplierName,
      supplierContact: editingDocument.supplierContact,
      referenceNumber: editingDocument.contractReference,
      remarks: editingDocument.notes,
      createdBy: editingDocument.requesterName,
      createdOn: editingDocument.documentDateTime,
      contractReference: editingDocument.contractReference,
      budgetCode: editingDocument.budgetCode,
      glAccount: '5210-Manufacturing Supplies',
      spendCategory: editingDocument.spendCategory,
      internalNotes: editingDocument.notes,
      externalNotes: '',
      customerName: editingDocument.customerName,
      vehicleRegistration: editingDocument.vehicleRegistration,
      vehicleModel: editingDocument.vehicleModel,
      odometerReading: editingDocument.odometerReading,
      serviceType: editingDocument.jobType,
      serviceAdvisorAssigned: editingDocument.serviceAdvisor,
      approvalRequestedAt: editingDocument.approvalRequestedAt,
      recallCampaignReference: editingDocument.recallCampaignReference,
      repeatVisitVehicleInspectionNumber: editingDocument.repeatVisitVehicleInspectionNumber,
      hexUpdateInfo: editingDocument.hexUpdateInfo,
      futureAdvise: editingDocument.futureAdvise,
      promisedAt: editingDocument.promisedAt,
      lifecycleTimeline: editingDocument.lifecycleTimeline,
      priorityFlaggedAt: editingDocument.priorityFlaggedAt,
      priorityReason: editingDocument.priorityReason,
      priorityDelayReason: editingDocument.priorityDelayReason,
      vasRenewals: editingDocument.vasRenewals,
      vasOffers: editingDocument.vasOffers,
      vasActiveContracts: editingDocument.vasActiveContracts,
      recallDeclineReasons: editingDocument.recallDeclineReasons,
    };
  }

  const defaultVehicleInspection: VehicleInspectionData = {
    number: 'VI-2025-00847',
    documentDate: new Date().toISOString().slice(0, 10),
    title: 'Industrial Components & Hardware - Q1 2025',
    requestor: 'Alex Kumar',
    department: 'Manufacturing',
    costCenter: 'CC-2025-001',
    legalEntity: 'Global Operations Inc.',
    deliveryLocation: 'Warehouse B, Plant 1',
    currency: 'USD',
    neededByDate: '2025-03-15',
    validTillDate: '2025-03-31',
    priority: 'High',
    status: 'Draft',
    supplier: 'Techsupply Corp',
    supplierContact: 'john.smith@techsupply.com',
    referenceNumber: '',
    remarks: '',
    createdBy: 'Alex Kumar',
    createdOn: new Date().toISOString(),
    contractReference: 'CONTR-2024-001',
    budgetCode: 'BUDGET-MFG-Q1',
    glAccount: '5210-Manufacturing Supplies',
    spendCategory: 'Direct Materials',
    internalNotes: '',
    externalNotes: '',
    floorSupervisorAssigned: getVehicleInspectionStaffAssignment(VEHICLE_INSPECTION_FLOOR_SUPERVISOR_ROSTER).defaultValue,
    technicianAssigned: getVehicleInspectionStaffAssignment(VEHICLE_INSPECTION_TECHNICIAN_ROSTER).defaultValue,
    finalInspectorAssigned: getVehicleInspectionStaffAssignment(VEHICLE_INSPECTION_FINAL_INSPECTOR_ROSTER).defaultValue,
    lifecycleTimeline: [{ stage: 'Open', timestamp: new Date().toISOString() }],
  };

  return intakeDraft ? applyVehicleInspectionIntakeDraft(defaultVehicleInspection, intakeDraft) : defaultVehicleInspection;
}

const CreateVehicleInspection: React.FC<CreateVehicleInspectionProps> = ({
  onBack,
  onNavigateToList,
  onNavigateToPurchaseOrderList,
  editingDocument,
  tourMode,
  configurationMode = false,
}) => {
  const printTools = useDocumentPrint('vehicle-inspection');
  type TabKey = string;

  const intakeDraft = useMemo(() => (editingDocument ? null : loadVehicleInspectionIntakeDraft()), [editingDocument]);
  const [requisition, setRequisition] = useState<VehicleInspectionData>(() => getInitialVehicleInspection(editingDocument, intakeDraft));

  useEffect(() => {
    if (!intakeDraft || editingDocument) {
      return;
    }

    clearVehicleInspectionIntakeDraft();
  }, [editingDocument, intakeDraft]);

  const [lineItems, setLineItems] = useState<LineItem[]>(mockLineItems);
  const [lineErrors, setLineErrors] = useState<Record<string, LineValidationErrors>>({});
  const [selectedLineIds, setSelectedLineIds] = useState<string[]>([]);
  const [labourLineItems, setLabourLineItems] = useState<LineItem[]>([]);
  const [labourLineErrors, setLabourLineErrors] = useState<Record<string, LineValidationErrors>>({});
  const [selectedLabourLineIds, setSelectedLabourLineIds] = useState<string[]>([]);
  const [isBulkEditDialogOpen, setIsBulkEditDialogOpen] = useState(false);
  const [bulkEditDraft, setBulkEditDraft] = useState<BulkEditDraft>(defaultBulkEditDraft);
  const [bulkEditTarget, setBulkEditTarget] = useState<LineGridKey>('part');
  const [activeTab, setActiveTab] = useState<TabKey>('general');
  const [layoutConfig, setLayoutConfig] = useState<FormLayoutConfig>(() =>
    configurationMode
      ? normalizeVehicleInspectionLayoutConfig(loadDraftFormLayoutConfig(VEHICLE_INSPECTION_LAYOUT))
      : normalizeVehicleInspectionLayoutConfig(loadPublishedFormLayoutConfig(VEHICLE_INSPECTION_LAYOUT))
  );
  const [isLayoutEditing, setIsLayoutEditing] = useState(configurationMode);
  const [dragPayload, setDragPayload] = useState<LayoutDragPayload | null>(null);
  const [layoutDialog, setLayoutDialog] = useState<LayoutDialogState>(null);
  const [formMessage, setFormMessage] = useState('');
  const [previewPayload, setPreviewPayload] = useState('');
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false);
  const [isVehicleDetailsDrawerOpen, setIsVehicleDetailsDrawerOpen] = useState(false);
  const [customerProfileTab, setCustomerProfileTab] = useState<CustomerProfileTabId>('overview');
  const [isEscalationExpanded, setIsEscalationExpanded] = useState(false);
  const [expandedVisitIds, setExpandedVisitIds] = useState<Set<string>>(() => new Set());
  const [isStatusTimelineDrawerOpen, setIsStatusTimelineDrawerOpen] = useState(false);
  const [isQuickLinkMenuOpen, setIsQuickLinkMenuOpen] = useState(false);
  const [activeAlertChipId, setActiveAlertChipId] = useState<string | null>(null);
  const [, setDueStatusTick] = useState(0);
  const [isSaveSuccessDialogOpen, setIsSaveSuccessDialogOpen] = useState(false);
  const [isCreateTourActive, setIsCreateTourActive] = useState(tourMode === 'vehicle-inspection-create');
  const [createTourStepIndex, setCreateTourStepIndex] = useState(0);
  const [isLayoutPreviewOpen, setIsLayoutPreviewOpen] = useState(false);
  const [isQuantityDrawerOpen, setIsQuantityDrawerOpen] = useState(false);
  const [quantitySummaryBarHeight, setQuantitySummaryBarHeight] = useState(0);
  const contentScrollRef = useRef<HTMLDivElement | null>(null);
  const createPageRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const tabRowRef = useRef<HTMLDivElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [tabRowHeight, setTabRowHeight] = useState(0);
  const alertRowRef = useRef<HTMLDivElement | null>(null);
  const [alertRowHeight, setAlertRowHeight] = useState(0);
  const quickLinkMenuRef = useRef<HTMLDivElement | null>(null);
  const identityOdometerInputRef = useRef<HTMLInputElement | null>(null);
  const quantitySummaryBarRef = useRef<HTMLDivElement | null>(null);
  const focusLineIdRef = useRef<string | null>(null);
  const pendingMobileLineIdRef = useRef<string | null>(null);
  const fieldRefs = useRef<Record<string, EditableGridCellElement | null>>({});
  const focusLabourLineIdRef = useRef<string | null>(null);
  const pendingMobileLabourLineIdRef = useRef<string | null>(null);
  const labourFieldRefs = useRef<Record<string, EditableGridCellElement | null>>({});
  const isCompactCreateActionsViewport = useMediaQuery(transactionCreateCompactActionsMediaQuery, { noSsr: true });

  const handleTabChange = (nextTab: TabKey) => {
    setActiveTab(nextTab);
  };

  const handleCreateTourNext = () => {
    const currentStep = vehicleInspectionCreateTourSteps[createTourStepIndex];

    if (currentStep?.id === 'priority') {
      handleTabChange('product');
    }

    if (createTourStepIndex >= vehicleInspectionCreateTourSteps.length - 1) {
      setIsCreateTourActive(false);
      return;
    }

    setCreateTourStepIndex((current) => current + 1);
  };

  const handleCreateTourBack = () => {
    const currentStep = vehicleInspectionCreateTourSteps[createTourStepIndex];

    if (currentStep?.id === 'product-grid') {
      handleTabChange('general');
    }

    setCreateTourStepIndex((current) => Math.max(current - 1, 0));
  };

  useEffect(() => {
    if (!isVehicleDetailsDrawerOpen) {
      return;
    }

    setCustomerProfileTab('overview');
    setIsEscalationExpanded(false);
    setExpandedVisitIds(new Set());
  }, [isVehicleDetailsDrawerOpen]);

  useLayoutEffect(() => {
    document.querySelector('.vehicle-inspection-customer-profile__content')?.scrollTo({ top: 0 });
  }, [customerProfileTab]);

  const customerProfile = useMemo(
    () => getCustomerProfileForVehicleInspection(requisition),
    [
      requisition.number,
      requisition.customerName,
      requisition.vehicleRegistration,
      requisition.odometerReading,
      requisition.serviceType,
      requisition.repeatVisitVehicleInspectionNumber,
      requisition.serviceAdvisorAssigned,
    ]
  );

  const repeatVisitInfo = useMemo<RepeatVisitInfo | null>(() => {
    if (!requisition.repeatVisitVehicleInspectionNumber) {
      return null;
    }

    const richMatch = getRepeatVisitMatch(requisition);

    if (richMatch) {
      return { state: 'matched', match: richMatch };
    }

    return { state: 'unmatched', previousVehicleInspectionNumber: requisition.repeatVisitVehicleInspectionNumber };
  }, [requisition.vehicleRegistration, requisition.repeatVisitVehicleInspectionNumber]);

  const vehicleRecalls = useMemo<VehicleRecall[]>(
    () => getVehicleRecalls(requisition),
    [requisition.recallCampaignReference, requisition.number]
  );

  const [openRecallId, setOpenRecallId] = useState<string | null>(null);

  useEffect(() => {
    if (activeAlertChipId !== 'recall') {
      return;
    }
    setOpenRecallId(vehicleRecalls[0]?.id ?? null);
  }, [activeAlertChipId]);

  const [recallPartSelections, setRecallPartSelections] = useState<Record<string, Set<string>>>({});
  // Tracks recall ids currently being accepted. isRecallAccepted() alone can't guard against a
  // rapid double-click: React batches the state updates from both clicks together, so the second
  // click's handler still reads the pre-acceptance lineItems/labourLineItems and would append a
  // second copy of every line. This ref is synchronous (no re-render lag) and is cleared on the
  // next microtask, once the real lineItems-derived isRecallAccepted() has caught up.
  const recallAcceptInFlightRef = useRef<Set<string>>(new Set());

  const getSelectedRecallPartIds = (recall: VehicleRecall): Set<string> => {
    if (recall.state !== 'known') return new Set();
    return recallPartSelections[recall.id] ?? new Set(recall.parts.map((part) => part.id));
  };

  const handleToggleRecallPart = (recall: VehicleRecall, partId: string, action: RecallPartAction) => {
    if (recall.state !== 'known' || action === 'mandatory-replacement') return; // always included, cannot be unchecked
    const recallParts = recall.parts;
    setRecallPartSelections((current) => {
      const existing = current[recall.id] ?? new Set(recallParts.map((part) => part.id));
      const next = new Set(existing);
      if (next.has(partId)) {
        next.delete(partId);
      } else {
        next.add(partId);
      }
      return { ...current, [recall.id]: next };
    });
  };

  // Matches on recallCampaignReference AND productCode (not the campaign code alone) — a
  // pre-existing seed row carries recallCampaignReference: 'R-2026-014' purely to demo the
  // flags-column icon, which is the exact same code as the airbag-inflator recall. Requiring the
  // line's own productCode to also be one of this recall's real part/labour codes means that
  // unrelated seed row can never be mistaken for an actual acceptance of this recall.
  const isRecallAccepted = (recall: VehicleRecall) => {
    if (recall.state !== 'known') return false;
    const partCodes = new Set(recall.parts.map((part) => part.partNumber));
    const labourCodes = new Set(recall.labour.map((labour) => labour.code));
    return (
      lineItems.some((line) => line.recallCampaignReference === recall.code && partCodes.has(line.productCode)) ||
      labourLineItems.some((line) => line.recallCampaignReference === recall.code && labourCodes.has(line.productCode))
    );
  };

  const canAcceptRecall = (recall: VehicleRecall) =>
    recall.state === 'known' && (recall.parts.length === 0 || getSelectedRecallPartIds(recall).size > 0);

  const handleAcceptRecall = (recall: VehicleRecall) => {
    if (recall.state !== 'known' || isRecallAccepted(recall)) return;
    if (recallAcceptInFlightRef.current.has(recall.id)) return; // blocks a same-tick double-click race
    recallAcceptInFlightRef.current.add(recall.id);
    queueMicrotask(() => recallAcceptInFlightRef.current.delete(recall.id));

    const selectedIds = getSelectedRecallPartIds(recall);
    const partsToAdd = recall.parts.filter((part) => selectedIds.has(part.id));

    if (partsToAdd.length > 0) {
      const newPartLines: LineItem[] = partsToAdd.map((part, index) => ({
        ...createEmptyLine(lineItems.length + index + 1, 'recall-part'),
        productCode: part.partNumber,
        productName: part.name,
        requestedQty: part.qty.toFixed(2),
        uom: 'Unit',
        recallCampaignReference: recall.code,
        recallPartAction: part.action,
      }));
      setLineItems((current) => [...current, ...newPartLines]);
    }

    if (recall.labour.length > 0) {
      const newLabourLines: LineItem[] = recall.labour.map((labour, index) => ({
        ...createEmptyLine(labourLineItems.length + index + 1, 'recall-labour'),
        productCode: labour.code,
        productName: labour.name,
        requestedQty: labour.hours.toFixed(2),
        uom: 'Hour',
        labourStatus: '' as const,
        recallCampaignReference: recall.code,
      }));
      setLabourLineItems((current) => [...current, ...newLabourLines]);
    }

    // Accepting supersedes any earlier decline for this recall.
    setRequisition((current) => {
      if (!current.recallDeclineReasons?.[recall.id]) return current;
      const next = { ...current.recallDeclineReasons };
      delete next[recall.id];
      return { ...current, recallDeclineReasons: next };
    });
  };

  const handleDeclineRecall = (recall: VehicleRecall, reason: string) => {
    setRequisition({
      ...requisition,
      recallDeclineReasons: { ...(requisition.recallDeclineReasons ?? {}), [recall.id]: reason },
    });
  };

  const handleClearRecallDecline = (recall: VehicleRecall) => {
    setRequisition((current) => {
      const next = { ...(current.recallDeclineReasons ?? {}) };
      delete next[recall.id];
      return { ...current, recallDeclineReasons: next };
    });
  };

  const [openFutureAdviseId, setOpenFutureAdviseId] = useState<string | null>(null);

  useEffect(() => {
    if (activeAlertChipId !== 'futureAdvise') {
      return;
    }
    setOpenFutureAdviseId(null);
  }, [activeAlertChipId]);

  const lifecycleProgress = getVehicleInspectionLifecycleProgress(requisition.lifecycleTimeline);
  const isReadyForInvoice =
    lifecycleProgress.hasAnyStage &&
    VEHICLE_INSPECTION_LIFECYCLE_STAGES[lifecycleProgress.currentStageIndex] === 'Ready for Invoice';
  const hasAvailableParts = lineItems.some((line) => parseDecimal(line.requestedQty) > 0);
  const hasOutsideLabour = labourLineItems.some((line) => line.isOutsideLabour);

  const [resolvedVasIds, setResolvedVasIds] = useState<Set<string>>(new Set());
  const handleResolveVasItem = (id: string) => {
    setResolvedVasIds((current) => new Set(current).add(id));
  };
  const visibleVasRenewals = (requisition.vasRenewals ?? []).filter((item) => !resolvedVasIds.has(item.id));
  const visibleVasOffers = (requisition.vasOffers ?? []).filter((item) => !resolvedVasIds.has(item.id));

  const priorityDeadlineIso = requisition.priorityFlaggedAt
    ? new Date(new Date(requisition.priorityFlaggedAt).getTime() + PRIORITY_VEHICLE_INSPECTION_SLA_HOURS * 60 * 60 * 1000).toISOString()
    : null;
  const prioritySlaStatus = priorityDeadlineIso && !isReadyForInvoice ? getPromiseDueStatus(priorityDeadlineIso) : null;

  useEffect(() => {
    if (!configurationMode) {
      return;
    }

    saveDraftFormLayoutConfig(layoutConfig);
  }, [configurationMode, layoutConfig]);

  useEffect(() => {
    if (!focusLineIdRef.current) {
      return;
    }

    const field = fieldRefs.current[`${focusLineIdRef.current}:productCode`];
    if (field) {
      field.focus();
      focusLineIdRef.current = null;
    }
  }, [lineItems]);

  useEffect(() => {
    if (!focusLabourLineIdRef.current) {
      return;
    }

    const field = labourFieldRefs.current[`${focusLabourLineIdRef.current}:productCode`];
    if (field) {
      field.focus();
      focusLabourLineIdRef.current = null;
    }
  }, [labourLineItems]);

  useEffect(() => {
    const existingLineIds = new Set(lineItems.map((line) => line.id));
    setSelectedLineIds((currentIds) => {
      const nextIds = currentIds.filter((lineId) => existingLineIds.has(lineId));
      return nextIds.length === currentIds.length ? currentIds : nextIds;
    });
  }, [lineItems]);

  useEffect(() => {
    const existingLineIds = new Set(labourLineItems.map((line) => line.id));
    setSelectedLabourLineIds((currentIds) => {
      const nextIds = currentIds.filter((lineId) => existingLineIds.has(lineId));
      return nextIds.length === currentIds.length ? currentIds : nextIds;
    });
  }, [labourLineItems]);

  const totalRequestedQty = useMemo(
    () => lineItems.reduce((sum, line) => sum + parseDecimal(line.requestedQty), 0),
    [lineItems]
  );

  const totalOrderedQty = useMemo(
    () => lineItems.reduce((sum, line) => sum + parseDecimal(line.orderedQty), 0),
    [lineItems]
  );

  const totalCancelledQty = useMemo(
    () => lineItems.reduce((sum, line) => sum + parseDecimal(line.cancelledQty), 0),
    [lineItems]
  );

  const totalPendingQty = useMemo(
    () => lineItems.reduce((sum, line) => sum + Math.max(getPendingQty(line), 0), 0),
    [lineItems]
  );

  const totalVehicleInspectionAmount = useMemo(() => {
    const rawTotal =
      lineItems.reduce((sum, line) => sum + getLineTotalAmount(line), 0) +
      labourLineItems.reduce((sum, line) => sum + getLineTotalAmount(line), 0);
    return Math.round(rawTotal * 100) / 100;
  }, [lineItems, labourLineItems]);

  const lineAttentionCount = useMemo(
    () => Object.values(lineErrors).filter((errors) => Object.values(errors).some(Boolean)).length,
    [lineErrors]
  );

  const quantityBreakdownItems = useMemo(() => [
    { label: 'Total line count', value: formatCount(lineItems.length) },
    { label: 'Total requested qty', value: formatCount(totalRequestedQty) },
    { label: 'Total ordered qty', value: formatCount(totalOrderedQty) },
    { label: 'Total cancelled qty', value: formatCount(totalCancelledQty) },
    { label: 'Total pending qty', value: formatCount(totalPendingQty), tone: 'accent' as const },
    ...(lineAttentionCount > 0
      ? [{ label: 'Lines needing attention', value: formatCount(lineAttentionCount), tone: 'accent' as const }]
      : []),
  ], [lineItems.length, lineAttentionCount, totalCancelledQty, totalOrderedQty, totalPendingQty, totalRequestedQty]);

  const selectedLineIdsInOrder = useMemo(() => {
    const selectedIdSet = new Set(selectedLineIds);
    return lineItems.filter((line) => selectedIdSet.has(line.id)).map((line) => line.id);
  }, [lineItems, selectedLineIds]);

  const selectedLabourLineIdsInOrder = useMemo(() => {
    const selectedIdSet = new Set(selectedLabourLineIds);
    return labourLineItems.filter((line) => selectedIdSet.has(line.id)).map((line) => line.id);
  }, [labourLineItems, selectedLabourLineIds]);

  const countableLabourLineItems = useMemo(
    () => labourLineItems.filter((line) => !isBlankDraftLine(line)),
    [labourLineItems]
  );

  const createdOnLabel = useMemo(() => {
    const { dateLabel, timeLabel } = formatDateTime(requisition.createdOn);
    return `${dateLabel}, ${timeLabel}`;
  }, [requisition.createdOn]);
  const vehicleInspectionPreviewValues = useMemo(
    () => ({
      department: requisition.department || '-',
      supplier: requisition.supplier || '-',
      priority: requisition.priority || '-',
      requirementDate: requisition.neededByDate ? formatDate(requisition.neededByDate) : '-',
      validTillDate: requisition.validTillDate ? formatDate(requisition.validTillDate) : '-',
      referenceNumber: requisition.referenceNumber || '-',
      remarks: requisition.remarks || '-',
      attachments: 'Product_Specifications.pdf',
    }),
    [
      requisition.department,
      requisition.neededByDate,
      requisition.priority,
      requisition.referenceNumber,
      requisition.remarks,
      requisition.supplier,
      requisition.validTillDate,
    ]
  );

  const lineGridCopy: Record<LineGridKey, { idPrefix: string; lineLabel: string; lineLabelPlural: string }> = {
    part: {
      idPrefix: 'line',
      lineLabel: 'part line',
      lineLabelPlural: 'part lines',
    },
    labour: {
      idPrefix: 'labour-line',
      lineLabel: 'labour line',
      lineLabelPlural: 'labour lines',
    },
  };

  const getLineGridItems = (gridKey: LineGridKey) => (gridKey === 'labour' ? labourLineItems : lineItems);
  const getSelectedLineIdsInOrder = (gridKey: LineGridKey) =>
    gridKey === 'labour' ? selectedLabourLineIdsInOrder : selectedLineIdsInOrder;

  const setLineGridItems = (gridKey: LineGridKey, updater: (currentLines: LineItem[]) => LineItem[]) => {
    if (gridKey === 'labour') {
      setLabourLineItems(updater);
      return;
    }

    setLineItems(updater);
  };

  const setLineGridErrors = (
    gridKey: LineGridKey,
    updater: (currentErrors: Record<string, LineValidationErrors>) => Record<string, LineValidationErrors>
  ) => {
    if (gridKey === 'labour') {
      setLabourLineErrors(updater);
      return;
    }

    setLineErrors(updater);
  };

  const setLineGridSelectedIds = (gridKey: LineGridKey, updater: (currentIds: string[]) => string[]) => {
    if (gridKey === 'labour') {
      setSelectedLabourLineIds(updater);
      return;
    }

    setSelectedLineIds(updater);
  };

  const setScopedFieldRef =
    (gridKey: LineGridKey, lineId: string, fieldName: EditableLineFieldName) =>
    (element: EditableGridCellElement | null) => {
      const refs = gridKey === 'labour' ? labourFieldRefs : fieldRefs;
      refs.current[`${lineId}:${fieldName}`] = element;
    };

  const setFieldRef = (lineId: string, fieldName: EditableLineFieldName) => setScopedFieldRef('part', lineId, fieldName);
  const setLabourFieldRef = (lineId: string, fieldName: EditableLineFieldName) => setScopedFieldRef('labour', lineId, fieldName);

  const validateLine = (line: LineItem): LineValidationErrors => {
    const errors: LineValidationErrors = {};
    const requestedQty = parseDecimal(line.requestedQty);
    const orderedQty = parseDecimal(line.orderedQty);
    const cancelledQty = parseDecimal(line.cancelledQty);
    const pendingQty = getPendingQty(line);

    if (!line.productCode) {
      errors.productCode = 'Product code is required.';
    }

    if (!line.uom) {
      errors.uom = 'UOM is required.';
    }

    if (!line.requestedQty) {
      errors.requestedQty = 'Requested quantity is required.';
    } else if (!isValidDecimalInput(line.requestedQty)) {
      errors.requestedQty = 'Use up to 2 decimal places.';
    } else if (requestedQty <= 0) {
      errors.requestedQty = 'Requested quantity must be greater than 0.';
    }

    if (!line.cancelledQty) {
      errors.cancelledQty = 'Cancelled quantity is required.';
    } else if (!isValidDecimalInput(line.cancelledQty)) {
      errors.cancelledQty = 'Use up to 2 decimal places.';
    } else if (cancelledQty < 0) {
      errors.cancelledQty = 'Cancelled quantity cannot be negative.';
    } else if (cancelledQty > requestedQty - orderedQty) {
      errors.cancelledQty = 'Cancelled quantity cannot exceed the remaining quantity.';
    }

    if (pendingQty < 0) {
      errors.cancelledQty = 'Pending quantity cannot be negative.';
    }

    if (cancelledQty > 0 && !line.cancellationReason) {
      errors.cancellationReason = 'Cancellation reason is required.';
    }

    if (line.remarks.length > 500) {
      errors.remarks = 'Remarks cannot exceed 500 characters.';
    }

    if (line.labourStatus === 'Paused' && !line.pauseReason) {
      errors.pauseReason = 'Pause reason is required while a labour line is paused.';
    }

    return errors;
  };

  const validateLineGrid = (gridKey: LineGridKey, options: { ignoreBlankRows?: boolean } = {}) => {
    const nextErrors = getLineGridItems(gridKey).reduce<Record<string, LineValidationErrors>>((accumulator, line) => {
      if (options.ignoreBlankRows && isBlankDraftLine(line)) {
        return accumulator;
      }

      const errors = validateLine(line);
      if (Object.keys(errors).length > 0) {
        accumulator[line.id] = errors;
      }
      return accumulator;
    }, {});

    setLineGridErrors(gridKey, () => nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateAllLines = () => validateLineGrid('part');
  const validateStartedLabourLines = () => validateLineGrid('labour', { ignoreBlankRows: true });

  const updateScopedLine = (gridKey: LineGridKey, lineId: string, updater: (line: LineItem) => LineItem) => {
    setLineGridItems(gridKey, (currentLines) =>
      currentLines.map((line) => {
        if (line.id !== lineId) {
          return line;
        }
        return updater(line);
      })
    );
  };

  const handleScopedLineFieldChange = (
    gridKey: LineGridKey,
    lineId: string,
    fieldName: EditableLineFieldName,
    value: string
  ) => {
    if ((fieldName === 'requestedQty' || fieldName === 'discountPercent') && !isValidDecimalInput(value)) {
      return;
    }

    updateScopedLine(gridKey, lineId, (line) => {
      if (fieldName === 'productCode') {
        if (gridKey === 'labour') {
          const labour = getLabourOption(value);
          return {
            ...line,
            productCode: value,
            productName: labour?.name ?? '',
            description: '',
            uom: labour?.uoms[0] ?? '',
            requestedQty: '',
            cancelledQty: '0.00',
            cancellationReason: '',
            discountPercent: '',
            labourStatus: '',
            startedAt: '',
            endedAt: '',
            pauseReason: '',
            pauseRemarks: '',
            isAutofilled: false,
          };
        }

        const product = getProductOption(value);
        return {
          ...line,
          productCode: value,
          productName: product?.name ?? '',
          description: product?.description ?? '',
          uom: product?.uoms[0] ?? '',
          requestedQty: '',
          cancelledQty: '0.00',
          cancellationReason: '',
          discountPercent: '',
        };
      }

      if (fieldName === 'remarks' || fieldName === 'pauseRemarks') {
        return {
          ...line,
          [fieldName]: value.slice(0, 500),
        };
      }

      if (fieldName === 'discountPercent') {
        const clamped = value === '' ? '' : String(Math.min(100, Math.max(0, parseDecimal(value))));
        return {
          ...line,
          discountPercent: clamped,
        };
      }

      if (fieldName === 'labourStatus') {
        return applyLabourStatusTransition(
          line,
          value as NonNullable<LineItem['labourStatus']>,
          toDateTimeLocalString(new Date())
        );
      }

      return {
        ...line,
        [fieldName]: value,
      };
    });

    setLineGridErrors(gridKey, (currentErrors) => {
      if (!currentErrors[lineId]) {
        return currentErrors;
      }

      const nextErrors = { ...currentErrors };
      delete nextErrors[lineId];
      return nextErrors;
    });
  };

  const handleLineFieldChange = (lineId: string, fieldName: EditableLineFieldName, value: string) =>
    handleScopedLineFieldChange('part', lineId, fieldName, value);

  const handleLabourLineFieldChange = (lineId: string, fieldName: EditableLineFieldName, value: string) =>
    handleScopedLineFieldChange('labour', lineId, fieldName, value);

  const handleScopedNumericBlur = (gridKey: LineGridKey, lineId: string, fieldName: 'requestedQty') => {
    const currentLine = getLineGridItems(gridKey).find((line) => line.id === lineId);
    if (!currentLine) {
      return;
    }

    const currentValue = currentLine[fieldName];
    const normalizedValue = currentValue === '' ? '' : formatDecimal(parseDecimal(currentValue));

    updateScopedLine(gridKey, lineId, (line) => ({ ...line, [fieldName]: normalizedValue }));
    setLineGridErrors(gridKey, (currentErrors) => ({
      ...currentErrors,
      [lineId]: validateLine({ ...currentLine, [fieldName]: normalizedValue }),
    }));
  };

  const handleNumericBlur = (lineId: string, fieldName: 'requestedQty') => handleScopedNumericBlur('part', lineId, fieldName);
  const handleLabourNumericBlur = (lineId: string, fieldName: 'requestedQty') => handleScopedNumericBlur('labour', lineId, fieldName);

  const handleScopedLineBlur = (gridKey: LineGridKey, lineId: string) => {
    const currentLine = getLineGridItems(gridKey).find((line) => line.id === lineId);
    if (!currentLine) {
      return;
    }

    setLineGridErrors(gridKey, (currentErrors) => {
      if (gridKey === 'labour' && isBlankDraftLine(currentLine)) {
        const nextErrors = { ...currentErrors };
        delete nextErrors[lineId];
        return nextErrors;
      }

      return {
        ...currentErrors,
        [lineId]: validateLine(currentLine),
      };
    });
  };

  const handleLineBlur = (lineId: string) => handleScopedLineBlur('part', lineId);
  const handleLabourLineBlur = (lineId: string) => handleScopedLineBlur('labour', lineId);

  const handleScopedAddLine = (gridKey: LineGridKey, context?: EditableGridAddRowContext): string | undefined => {
    const gridCopy = lineGridCopy[gridKey];
    if (!validateLineGrid(gridKey)) {
      setFormMessage(`Complete the current ${gridCopy.lineLabel} details before adding another line.`);
      handleTabChange('product');
      return undefined;
    }

    const currentLines = getLineGridItems(gridKey);
    const nextLine = createEmptyLine(currentLines.length + 1, gridCopy.idPrefix);
    if (gridKey === 'labour') {
      focusLabourLineIdRef.current = nextLine.id;
      if (context?.source === 'mobile') {
        pendingMobileLabourLineIdRef.current = nextLine.id;
      }
    } else {
      focusLineIdRef.current = nextLine.id;
      if (context?.source === 'mobile') {
        pendingMobileLineIdRef.current = nextLine.id;
      }
    }

    setLineGridItems(gridKey, (currentLines) => [...currentLines, nextLine]);
    setFormMessage('');
    return nextLine.id;
  };

  const handleAddLine = (context?: EditableGridAddRowContext): string | undefined => handleScopedAddLine('part', context);
  const handleAddLabourLine = (context?: EditableGridAddRowContext): string | undefined => handleScopedAddLine('labour', context);

  const handleScopedMobileLineEditorClose = (gridKey: LineGridKey, lineId: string, line: LineItem) => {
    const pendingMobileLineIdRefForGrid = gridKey === 'labour' ? pendingMobileLabourLineIdRef : pendingMobileLineIdRef;
    const focusLineIdRefForGrid = gridKey === 'labour' ? focusLabourLineIdRef : focusLineIdRef;
    if (pendingMobileLineIdRefForGrid.current !== lineId) {
      return;
    }

    pendingMobileLineIdRefForGrid.current = null;
    if (focusLineIdRefForGrid.current === lineId) {
      focusLineIdRefForGrid.current = null;
    }

    if (!isBlankDraftLine(line)) {
      return;
    }

    setLineGridItems(gridKey, (currentLines) => currentLines.filter((currentLine) => currentLine.id !== lineId));
    setLineGridErrors(gridKey, (currentErrors) => {
      if (!currentErrors[lineId]) {
        return currentErrors;
      }

      const nextErrors = { ...currentErrors };
      delete nextErrors[lineId];
      return nextErrors;
    });
    setLineGridSelectedIds(gridKey, (currentIds) => currentIds.filter((selectedLineId) => selectedLineId !== lineId));
    setFormMessage('');
  };

  const handleMobileLineEditorClose = (lineId: string, line: LineItem) => handleScopedMobileLineEditorClose('part', lineId, line);
  const handleLabourMobileLineEditorClose = (lineId: string, line: LineItem) => handleScopedMobileLineEditorClose('labour', lineId, line);

  const handleScopedDuplicateLine = (gridKey: LineGridKey, lineId: string) => {
    const currentLines = getLineGridItems(gridKey);
    const sourceIndex = currentLines.findIndex((line) => line.id === lineId);
    const sourceLine = currentLines[sourceIndex];
    if (!sourceLine) {
      return;
    }

    const duplicatedLine: LineItem = {
      ...sourceLine,
      id: `${lineGridCopy[gridKey].idPrefix}-${Date.now()}-${currentLines.length + 1}`,
      recallCampaignReference: undefined,
      repeatVisitReference: undefined,
      labourStatus: '',
      startedAt: '',
      endedAt: '',
      pauseReason: '',
      pauseRemarks: '',
      isAutofilled: false,
    };

    const nextLines = [...currentLines];
    nextLines.splice(sourceIndex + 1, 0, duplicatedLine);
    setLineGridItems(gridKey, () => nextLines);
    setLineGridErrors(gridKey, (currentErrors) => {
      const nextErrors = { ...currentErrors };
      const duplicatedErrors = validateLine(duplicatedLine);
      if (Object.keys(duplicatedErrors).length > 0) {
        nextErrors[duplicatedLine.id] = duplicatedErrors;
      }
      return nextErrors;
    });
    setLineGridSelectedIds(gridKey, () => []);
    setFormMessage('Line duplicated. Review quantity and requirement date before submitting.');
  };

  const handleDuplicateLine = (lineId: string) => handleScopedDuplicateLine('part', lineId);
  const handleDuplicateLabourLine = (lineId: string) => handleScopedDuplicateLine('labour', lineId);

  const handleScopedDeleteLine = (gridKey: LineGridKey, lineId: string) => {
    const currentLines = getLineGridItems(gridKey);
    const lineNumber = currentLines.findIndex((line) => line.id === lineId) + 1;
    if (!window.confirm(`Delete ${lineGridCopy[gridKey].lineLabel} ${lineNumber}?`)) {
      return;
    }

    setLineGridItems(gridKey, (currentLines) => currentLines.filter((line) => line.id !== lineId));
    setLineGridErrors(gridKey, (currentErrors) => {
      const nextErrors = { ...currentErrors };
      delete nextErrors[lineId];
      return nextErrors;
    });
    setLineGridSelectedIds(gridKey, (currentIds) => currentIds.filter((selectedLineId) => selectedLineId !== lineId));
    setFormMessage('');
  };

  const handleDeleteLine = (lineId: string) => handleScopedDeleteLine('part', lineId);
  const handleDeleteLabourLine = (lineId: string) => handleScopedDeleteLine('labour', lineId);

  const handleOpenBulkEdit = (gridKey: LineGridKey) => {
    const selectedIds = getSelectedLineIdsInOrder(gridKey);
    if (selectedIds.length === 0) {
      setFormMessage(`Select one or more ${lineGridCopy[gridKey].lineLabelPlural} before using bulk edit.`);
      return;
    }

    setBulkEditTarget(gridKey);
    setBulkEditDraft(defaultBulkEditDraft);
    setIsBulkEditDialogOpen(true);
    handleTabChange('product');
  };

  const handleCloseBulkEdit = () => {
    setIsBulkEditDialogOpen(false);
  };

  const handleApplyBulkEdit = () => {
    const selectedIds = getSelectedLineIdsInOrder(bulkEditTarget);
    const selectedIdSet = new Set(selectedIds);
    const selectedCount = selectedIds.length;
    if (selectedCount === 0) {
      setIsBulkEditDialogOpen(false);
      setFormMessage(`No ${lineGridCopy[bulkEditTarget].lineLabelPlural} are selected.`);
      return;
    }

    const hasBulkEditChange = bulkEditDraft.priorityEnabled || bulkEditDraft.requirementDateEnabled || bulkEditDraft.remarksEnabled;
    if (!hasBulkEditChange) {
      setFormMessage('Choose at least one field to update for selected lines.');
      return;
    }

    const nextLines = getLineGridItems(bulkEditTarget).map((line) => {
      if (!selectedIdSet.has(line.id)) {
        return line;
      }

      return {
        ...line,
        ...(bulkEditDraft.priorityEnabled ? { priority: bulkEditDraft.priority } : {}),
        ...(bulkEditDraft.requirementDateEnabled ? { requirementDate: bulkEditDraft.requirementDate } : {}),
        ...(bulkEditDraft.remarksEnabled ? { remarks: bulkEditDraft.remarks.slice(0, 500) } : {}),
      };
    });
    const updatedLines = nextLines.filter((line) => selectedIdSet.has(line.id));

    setLineGridItems(bulkEditTarget, () => nextLines);
    setLineGridErrors(bulkEditTarget, (currentErrors) => {
      const nextErrors = { ...currentErrors };
      updatedLines.forEach((line) => {
        const errors = validateLine(line);
        if (Object.keys(errors).length > 0) {
          nextErrors[line.id] = errors;
        } else {
          delete nextErrors[line.id];
        }
      });
      return nextErrors;
    });
    setLineGridSelectedIds(bulkEditTarget, () => []);
    setIsBulkEditDialogOpen(false);
    setFormMessage(`Updated ${selectedCount} selected ${selectedCount === 1 ? lineGridCopy[bulkEditTarget].lineLabel : lineGridCopy[bulkEditTarget].lineLabelPlural}.`);
  };

  const handleBulkDuplicateLines = (gridKey: LineGridKey) => {
    const selectedIds = getSelectedLineIdsInOrder(gridKey);
    if (selectedIds.length === 0) {
      setFormMessage(`Select one or more ${lineGridCopy[gridKey].lineLabelPlural} to duplicate.`);
      return;
    }

    const selectedIdSet = new Set(selectedIds);
    const currentLines = getLineGridItems(gridKey);
    const selectedSourceLines = currentLines.filter((line) => selectedIdSet.has(line.id));
    const lastSelectedIndex = currentLines.reduce(
      (latestIndex, line, index) => selectedIdSet.has(line.id) ? index : latestIndex,
      -1
    );
    const timestamp = Date.now();
    const duplicatedLines = selectedSourceLines.map((line, index) => ({
      ...line,
      id: `${lineGridCopy[gridKey].idPrefix}-${timestamp}-bulk-${index + 1}`,
      recallCampaignReference: undefined,
      repeatVisitReference: undefined,
      labourStatus: '' as const,
      startedAt: '',
      endedAt: '',
      pauseReason: '',
      pauseRemarks: '',
      isAutofilled: false,
    }));

    if (lastSelectedIndex < 0 || duplicatedLines.length === 0) {
      setLineGridSelectedIds(gridKey, () => []);
      setFormMessage('Selected lines are no longer available.');
      return;
    }

    const nextLines = [...currentLines];
    nextLines.splice(lastSelectedIndex + 1, 0, ...duplicatedLines);
    setLineGridItems(gridKey, () => nextLines);
    setLineGridErrors(gridKey, (currentErrors) => {
      const nextErrors = { ...currentErrors };
      duplicatedLines.forEach((line) => {
        const errors = validateLine(line);
        if (Object.keys(errors).length > 0) {
          nextErrors[line.id] = errors;
        }
      });
      return nextErrors;
    });
    setLineGridSelectedIds(gridKey, () => []);
    setFormMessage(`Duplicated ${duplicatedLines.length} selected ${duplicatedLines.length === 1 ? lineGridCopy[gridKey].lineLabel : lineGridCopy[gridKey].lineLabelPlural}.`);
  };

  const handleBulkDeleteLines = (gridKey: LineGridKey) => {
    const selectedIds = getSelectedLineIdsInOrder(gridKey);
    const selectedCount = selectedIds.length;
    if (selectedCount === 0) {
      setFormMessage(`Select one or more ${lineGridCopy[gridKey].lineLabelPlural} to delete.`);
      return;
    }

    if (!window.confirm(`Delete ${selectedCount} selected ${selectedCount === 1 ? lineGridCopy[gridKey].lineLabel : lineGridCopy[gridKey].lineLabelPlural}?`)) {
      return;
    }

    const selectedIdSet = new Set(selectedIds);
    setLineGridItems(gridKey, (currentLines) => currentLines.filter((line) => !selectedIdSet.has(line.id)));
    setLineGridErrors(gridKey, (currentErrors) => {
      const nextErrors = { ...currentErrors };
      selectedIds.forEach((lineId) => delete nextErrors[lineId]);
      return nextErrors;
    });
    setLineGridSelectedIds(gridKey, () => []);
    setFormMessage(`Deleted ${selectedCount} selected ${selectedCount === 1 ? lineGridCopy[gridKey].lineLabel : lineGridCopy[gridKey].lineLabelPlural}.`);
  };

  const handleBulkLabourStatusChange = (lineIds: string[], nextStatus: NonNullable<LineItem['labourStatus']>) => {
    if (lineIds.length === 0) {
      return;
    }

    const nowLocal = toDateTimeLocalString(new Date());
    const selectedIdSet = new Set(lineIds);
    setLabourLineItems((currentLines) =>
      currentLines.map((line) =>
        selectedIdSet.has(line.id) ? applyLabourStatusTransition(line, nextStatus, nowLocal) : line
      )
    );
    setLabourLineErrors((currentErrors) => {
      const nextErrors = { ...currentErrors };
      lineIds.forEach((lineId) => {
        const updatedLine = labourLineItems.find((line) => line.id === lineId);
        if (updatedLine) {
          nextErrors[lineId] = validateLine(applyLabourStatusTransition(updatedLine, nextStatus, nowLocal));
        }
      });
      return nextErrors;
    });
  };

  const handleStartAllLabourLines = () => {
    const eligibleIds = countableLabourLineItems
      .filter((line) => getLabourFilterStatus(line) !== 'Completed')
      .map((line) => line.id);
    handleBulkLabourStatusChange(eligibleIds, 'Started');
  };

  const handleCompleteAllLabourLines = () => {
    const eligibleIds = countableLabourLineItems
      .filter((line) => line.labourStatus === 'Started' || line.labourStatus === 'Paused')
      .map((line) => line.id);
    handleBulkLabourStatusChange(eligibleIds, 'Completed');
  };

  const canStartAnyLabourLine = countableLabourLineItems.some((line) => getLabourFilterStatus(line) !== 'Completed');
  const canCompleteAnyLabourLine = countableLabourLineItems.some(
    (line) => line.labourStatus === 'Started' || line.labourStatus === 'Paused'
  );

  const getLabourAutofillSourceCodes = () => {
    const partDerivedCodes = Array.from(
      new Set(
        lineItems
          .map((line) => getProductOption(line.productCode)?.suggestedLabourCodes ?? [])
          .flat()
      )
    );

    return partDerivedCodes.length > 0
      ? partDerivedCodes
      : VEHICLE_INSPECTION_SERVICE_TYPE_LABOUR_MAP[requisition.serviceType || ''] ?? [];
  };

  const getLabourAutofillCandidateCodes = () => {
    const alreadyPresentCodes = new Set(
      labourLineItems.filter((line) => line.labourStatus !== 'Completed').map((line) => line.productCode)
    );

    return getLabourAutofillSourceCodes().filter(
      (code) => !alreadyPresentCodes.has(code) && Boolean(getLabourOption(code))
    );
  };

  const labourAutofillSuggestionCount = getLabourAutofillCandidateCodes().length;

  const handleAutofillLabourLines = () => {
    if (getLabourAutofillSourceCodes().length === 0) {
      setFormMessage('Add part lines or set a service type before using Autofill.');
      return;
    }

    const candidateCodes = getLabourAutofillCandidateCodes();

    if (candidateCodes.length === 0) {
      setFormMessage('All suggested labour operations are already on this Vehicle Inspection.');
      return;
    }

    const newLines: LineItem[] = candidateCodes.map((code, index): LineItem => {
      const labourOption = getLabourOption(code)!;

      return {
        ...createEmptyLine(labourLineItems.length + index + 1, 'labour-line'),
        productCode: labourOption.code,
        productName: labourOption.name,
        requestedQty: '1.00',
        uom: labourOption.uoms[0] ?? '',
        labourStatus: '' as const,
        isAutofilled: true,
        isOutsideLabour: OUTSIDE_LABOUR_CODES.has(labourOption.code),
      };
    });

    setLabourLineItems((currentLines) => [...currentLines, ...newLines]);
    setFormMessage('');
  };

  const getSubmittableLabourLines = () => labourLineItems.filter((line) => !isBlankDraftLine(line));

  const serializeLine = (line: LineItem, index: number) => ({
    lineNumber: index + 1,
    productCode: line.productCode,
    productName: line.productName,
    description: line.description,
    uom: line.uom,
    priority: line.priority || null,
    requirementDate: line.requirementDate || null,
    requestedQty: parseDecimal(line.requestedQty),
    orderedQty: parseDecimal(line.orderedQty),
    cancelledQty: parseDecimal(line.cancelledQty),
    pendingQty: Math.max(getPendingQty(line), 0),
    status: getLineStatus(line),
    cancellationReason: line.cancellationReason || null,
    remarks: line.remarks,
    serviceType: line.serviceType || null,
    technician: line.technician || null,
    hsnCode: getProductOption(line.productCode)?.hsnCode ?? null,
    sacCode: getLabourOption(line.productCode)?.sacCode ?? null,
    rate: getLineRate(line),
    discountPercent: parseDecimal(line.discountPercent ?? ''),
    discountAmount: getLineDiscountAmount(line),
    taxableAmount: getLineTaxableAmount(line),
    cgstPercent: getLineCgstPercent(line),
    cgstAmount: getLineCgstAmount(line),
    sgstPercent: getLineSgstPercent(line),
    sgstAmount: getLineSgstAmount(line),
    totalAmount: getLineTotalAmount(line),
    recallCampaignReference: line.recallCampaignReference || null,
    recallPartAction: line.recallPartAction ?? null,
    repeatVisitReference: line.repeatVisitReference || null,
    isAutofilled: line.isAutofilled ?? false,
    labourStatus: line.labourStatus || 'Awaiting',
    startedAt: line.startedAt || null,
    endedAt: line.endedAt || null,
    pauseReason: line.pauseReason || null,
    pauseRemarks: line.pauseRemarks || null,
  });
  const buildVehicleInspectionPayload = () => {
    const labourLines = getSubmittableLabourLines();

    return {
      vehicleInspection: {
        ...requisition,
        documentNumber: requisition.number,
        documentDate: requisition.documentDate,
        requester: requisition.requestor,
        requirementDate: requisition.neededByDate || null,
        referenceNumber: requisition.referenceNumber || null,
        remarks: requisition.remarks || null,
        createdBy: requisition.createdBy,
        createdOn: requisition.createdOn,
        lineCount: lineItems.length,
        labourLineCount: labourLines.length,
      },
      lines: lineItems.map(serializeLine),
      labourLines: labourLines.map(serializeLine),
    };
  };

  const handleSave = () => {
    if (!validateAllLines()) {
      handleTabChange('product');
      setFormMessage('Save is blocked until all mandatory line fields are complete.');
      return;
    }

    if (!validateStartedLabourLines()) {
      handleTabChange('product');
      setFormMessage('Save is blocked until started Labour Details rows are complete.');
      return;
    }

    const labourLineCount = getSubmittableLabourLines().length;
    setPreviewPayload(JSON.stringify(buildVehicleInspectionPayload(), null, 2));
    setFormMessage(
      labourLineCount > 0
        ? `Vehicle Inspection payload is ready with ${lineItems.length} part line(s) and ${labourLineCount} labour line(s).`
        : `Vehicle Inspection payload is ready with ${lineItems.length} line(s).`
    );
    setIsSaveSuccessDialogOpen(true);
  };
  const handleDiscardRequest = () => {
    setIsDiscardDialogOpen(true);
  };

  const handleDiscardClose = () => {
    setIsDiscardDialogOpen(false);
  };

  const handleDiscardConfirm = () => {
    setIsDiscardDialogOpen(false);
    onNavigateToList?.();
    if (!onNavigateToList) {
      onBack?.();
    }
  };

  const handleBackNavigation = () => {
    if (configurationMode) {
      onBack?.();
      return;
    }

    handleDiscardRequest();
  };

  const isIdentityOdometerBelowRecorded = Boolean(
    requisition.odometerReading != null &&
      requisition.lastRecordedOdometer != null &&
      requisition.odometerReading < requisition.lastRecordedOdometer
  );
  const hasSuspectIdentityOdometer = Boolean(
    !requisition.clusterUnreadable && requisition.odometerAnomalyResolution == null && isIdentityOdometerBelowRecorded
  );

  const handleIdentityOdometerChange = (value: string) => {
    const digits = value.replace(/\D/g, '');
    setRequisition({
      ...requisition,
      odometerReading: digits ? Number(digits) : undefined,
      odometerAnomalyResolution: undefined,
    });
  };

  const handleIdentityClusterUnreadableChange = (checked: boolean) => {
    setRequisition({
      ...requisition,
      clusterUnreadable: checked,
      odometerReading: checked ? undefined : requisition.lastRecordedOdometer,
      odometerAnomalyResolution: undefined,
    });
  };

  const handleIdentityOdometerMisread = () => {
    setRequisition({ ...requisition, odometerReading: undefined, odometerAnomalyResolution: undefined });
    window.setTimeout(() => identityOdometerInputRef.current?.focus(), 0);
  };

  const handleIdentityClusterReplaced = () => {
    setRequisition({
      ...requisition,
      odometerAnomalyResolution: 'replaced',
      odometerReadingBeforeChange: requisition.lastRecordedOdometer,
      odometerLifetimeDistance: (requisition.lastRecordedOdometer ?? 0) + (requisition.odometerReading ?? 0),
    });
  };

  const handleIdentityFlagForInspection = () => {
    setRequisition({ ...requisition, odometerAnomalyResolution: 'flagged' });
  };

  const handleIdentityUndoOdometerResolution = () => {
    setRequisition({ ...requisition, odometerAnomalyResolution: undefined });
  };

  useEffect(() => {
    if (!isQuickLinkMenuOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!quickLinkMenuRef.current?.contains(event.target as Node)) {
        setIsQuickLinkMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsQuickLinkMenuOpen(false);
      }
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEscape);

    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isQuickLinkMenuOpen]);

  useEffect(() => {
    if (!requisition.promisedAt) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setDueStatusTick((current) => current + 1);
    }, 60000);

    return () => window.clearInterval(intervalId);
  }, [requisition.promisedAt]);

  const handleSaveSuccessClose = () => {
    setIsSaveSuccessDialogOpen(false);
  };

  const handleSaveSuccessPrimaryAction = () => {
    setIsSaveSuccessDialogOpen(false);
    onNavigateToList?.();
    if (!onNavigateToList) {
      onBack?.();
    }
  };

  const buildVehicleInspectionPrintPreviewDocument = (): Record<string, unknown> => {
    const labourLines = getSubmittableLabourLines();
    const formatPrintLine = (line: LineItem) => ({
      productCode: line.productCode,
      productName: line.productName,
      description: line.description,
      uom: line.uom,
      priority: line.priority || 'Low',
      requirementDate: line.requirementDate || '',
      requestedQty: formatDecimal(parseDecimal(line.requestedQty)),
      orderedQty: formatDecimal(parseDecimal(line.orderedQty)),
      cancelledQty: formatDecimal(parseDecimal(line.cancelledQty)),
      pendingQty: formatDecimal(Math.max(getPendingQty(line), 0)),
      status: getLineStatus(line),
      cancellationReason: line.cancellationReason,
      remarks: line.remarks,
    });

    return {
      id: editingDocument?.id ?? `vehicle-inspection-preview-${requisition.number}`,
      number: requisition.number,
      title: requisition.title,
      documentDateTime: requisition.documentDate ? `${requisition.documentDate}T09:00:00.000Z` : '',
      supplierName: requisition.supplier,
      requesterName: requisition.requestor,
      department: requisition.department,
      branch: requisition.deliveryLocation,
      legalEntity: requisition.legalEntity,
      costCenter: requisition.costCenter,
      requirementDate: requisition.neededByDate,
      validTillDate: requisition.validTillDate,
      priority: requisition.priority,
      status: getHeaderStatusLabel(requisition.status),
      currency: requisition.currency,
      lineCount: lineItems.length,
      labourLineCount: labourLines.length,
      contractReference: requisition.contractReference,
      budgetCode: requisition.budgetCode,
      notes: requisition.remarks,
      productLines: lineItems.map(formatPrintLine),
      labourLines: labourLines.map(formatPrintLine),
    };
  };
  const handlePrintSummary = () => {
    printTools.openPrintPreview(buildVehicleInspectionPrintPreviewDocument(), () => window.print());
  };

  const handleShareSummary = async () => {
    const summaryText = [
      'Vehicle Inspection saved successfully',
      `Vehicle Inspection No: ${requisition.number}`,
      `Total line count: ${formatCount(lineItems.length)}`,
      `Valid till date: ${requisition.validTillDate ? formatDate(requisition.validTillDate) : '-'}`,
      `Priority: ${requisition.priority || '-'}`,
      `Total cancelled qty: ${formatCount(totalCancelledQty)}`,
      `Total pending qty: ${formatCount(totalPendingQty)}`,
      `Total requested qty: ${formatCount(totalRequestedQty)}`,
    ].join('\n');

    if (navigator.share) {
      await navigator.share({
        title: 'Vehicle Inspection summary',
        text: summaryText,
      });
      return;
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(summaryText);
    }
  };

  const visibleLayoutTabs = useMemo(() => {
    if (configurationMode) {
      return layoutConfig.tabs;
    }

    const seenTabIds = new Set<string>();
    const seenTabLabels = new Set<string>();
    return layoutConfig.tabs.filter((tab) => {
      const tabLabel = tab.label.trim().toLowerCase();
      if (seenTabIds.has(tab.id) || seenTabLabels.has(tabLabel)) {
        return false;
      }

      seenTabIds.add(tab.id);
      seenTabLabels.add(tabLabel);
      return true;
    });
  }, [configurationMode, layoutConfig.tabs]);

  const effectiveActiveTab = visibleLayoutTabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : visibleLayoutTabs[0]?.id ?? 'general';
  const isBottomFixedTabs = layoutConfig.tabPlacement === 'bottom-fixed';
  const isMobileSaveBarVisible = !configurationMode && isCompactCreateActionsViewport;
  const isCreatePrBottomBarVisible = isMobileSaveBarVisible;
  const mobileGridActionOffset = isBottomFixedTabs
    ? 'calc(var(--create-pr-summary-bar-height, 0px) + 52px)'
    : 'var(--create-pr-summary-bar-height, 0px)';
  const [bottomTabsStyle, setBottomTabsStyle] = useState<React.CSSProperties>({});

  useLayoutEffect(() => {
    if (!isCreatePrBottomBarVisible) {
      setQuantitySummaryBarHeight(0);
      return;
    }

    const updateQuantitySummaryBarHeight = () => {
      const nextHeight = quantitySummaryBarRef.current?.getBoundingClientRect().height ?? 0;
      setQuantitySummaryBarHeight((currentHeight) => (currentHeight === nextHeight ? currentHeight : nextHeight));
    };

    updateQuantitySummaryBarHeight();
    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updateQuantitySummaryBarHeight)
      : null;

    if (quantitySummaryBarRef.current && resizeObserver) {
      resizeObserver.observe(quantitySummaryBarRef.current);
    }

    window.addEventListener('resize', updateQuantitySummaryBarHeight);
    return () => {
      window.removeEventListener('resize', updateQuantitySummaryBarHeight);
      resizeObserver?.disconnect();
    };
  }, [isCreatePrBottomBarVisible, isCompactCreateActionsViewport]);

  useLayoutEffect(() => {
    if (!isBottomFixedTabs) {
      return;
    }

    const updateBottomTabsBounds = () => {
      const pageElement = createPageRef.current;
      if (!pageElement) {
        return;
      }

      const pageBounds = pageElement.getBoundingClientRect();
      setBottomTabsStyle({
        bottom: `${isCreatePrBottomBarVisible ? quantitySummaryBarHeight : 0}px`,
        left: `${Math.max(0, pageBounds.left)}px`,
        width: `${Math.max(0, pageBounds.width)}px`,
      });
    };

    updateBottomTabsBounds();
    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updateBottomTabsBounds)
      : null;

    if (createPageRef.current && resizeObserver) {
      resizeObserver.observe(createPageRef.current);
    }

    window.addEventListener('resize', updateBottomTabsBounds);
    return () => {
      window.removeEventListener('resize', updateBottomTabsBounds);
      resizeObserver?.disconnect();
    };
  }, [isBottomFixedTabs, isCreatePrBottomBarVisible, quantitySummaryBarHeight]);

  useLayoutEffect(() => {
    const updateStickyHeights = () => {
      setHeaderHeight(headerRef.current?.getBoundingClientRect().height ?? 0);
      setTabRowHeight(tabRowRef.current?.getBoundingClientRect().height ?? 0);
      setAlertRowHeight(alertRowRef.current?.getBoundingClientRect().height ?? 0);
    };

    updateStickyHeights();
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateStickyHeights) : null;

    if (resizeObserver) {
      if (headerRef.current) {
        resizeObserver.observe(headerRef.current);
      }
      if (tabRowRef.current) {
        resizeObserver.observe(tabRowRef.current);
      }
      if (alertRowRef.current) {
        resizeObserver.observe(alertRowRef.current);
      }
    }

    window.addEventListener('resize', updateStickyHeights);
    return () => {
      window.removeEventListener('resize', updateStickyHeights);
      resizeObserver?.disconnect();
    };
  }, [configurationMode, isBottomFixedTabs]);

  const readDropPayload = (event: React.DragEvent<HTMLElement>): LayoutDragPayload | null => {
    const rawPayload = event.dataTransfer.getData('application/json');
    if (!rawPayload) {
      return dragPayload;
    }

    try {
      return JSON.parse(rawPayload) as LayoutDragPayload;
    } catch {
      return dragPayload;
    }
  };

  const startLayoutDrag = (event: React.DragEvent<HTMLElement>, payload: LayoutDragPayload) => {
    setDragPayload(payload);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/json', JSON.stringify(payload));
    event.dataTransfer.setData('text/plain', `${payload.type}:${payload.id}`);
  };

  const handleCreateTab = () => {
    setLayoutDialog({ mode: 'create-tab', initialValue: 'New tab' });
    setIsLayoutEditing(true);
  };

  const handleCreateSection = (tabId: string) => {
    setLayoutDialog({ mode: 'create-section', tabId, initialValue: 'New section' });
  };

  const handleRenameTab = (tabId: string, currentLabel: string) => {
    setLayoutDialog({ mode: 'rename-tab', tabId, initialValue: currentLabel });
  };

  const handleRenameSection = (sectionId: string, currentLabel: string) => {
    setLayoutDialog({ mode: 'rename-section', sectionId, initialValue: currentLabel });
  };

  const handleLayoutDialogSave = (value: string) => {
    if (!layoutDialog) {
      return;
    }

    if (layoutDialog.mode === 'create-tab') {
      const tabId = `custom-tab-${Date.now()}`;
      const sectionId = `custom-section-${Date.now()}`;
      setLayoutConfig((currentConfig) => ({
        ...currentConfig,
        tabs: [...currentConfig.tabs, { id: tabId, label: value, sectionIds: [sectionId] }],
        sections: {
          ...currentConfig.sections,
          [sectionId]: { id: sectionId, label: 'New section', fieldsPerRow: 3, fieldIds: [] },
        },
      }));
      setActiveTab(tabId);
    }

    if (layoutDialog.mode === 'create-section') {
      const sectionId = `custom-section-${Date.now()}`;
      setLayoutConfig((currentConfig) => ({
        ...currentConfig,
        tabs: currentConfig.tabs.map((tab) =>
          tab.id === layoutDialog.tabId ? { ...tab, sectionIds: [...tab.sectionIds, sectionId] } : tab
        ),
        sections: {
          ...currentConfig.sections,
          [sectionId]: { id: sectionId, label: value, fieldsPerRow: 3, fieldIds: [] },
        },
      }));
    }

    if (layoutDialog.mode === 'rename-tab') {
      setLayoutConfig((currentConfig) => renameTab(currentConfig, layoutDialog.tabId, value));
    }

    if (layoutDialog.mode === 'rename-section') {
      setLayoutConfig((currentConfig) => renameSection(currentConfig, layoutDialog.sectionId, value));
    }

    setLayoutDialog(null);
  };

  const handleDropOnField = (
    event: React.DragEvent<HTMLElement>,
    targetSectionId: string,
    targetIndex: number
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const payload = readDropPayload(event);
    if (!payload) {
      return;
    }

    if (payload.type === 'field') {
      setLayoutConfig((currentConfig) => moveField(currentConfig, payload.id, targetSectionId, targetIndex));
    }
    setDragPayload(null);
  };

  const handleDropOnSection = (
    event: React.DragEvent<HTMLElement>,
    targetTabId: string,
    targetSectionId: string,
    targetIndex: number
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const payload = readDropPayload(event);
    if (!payload) {
      return;
    }

    if (payload.type === 'section') {
      setLayoutConfig((currentConfig) => moveSection(currentConfig, payload.id, targetTabId, targetIndex));
      setDragPayload(null);
      return;
    }

    if (payload.type === 'field') {
      const targetSection = layoutConfig.sections[targetSectionId];
      setLayoutConfig((currentConfig) =>
        moveField(currentConfig, payload.id, targetSectionId, targetSection?.fieldIds.length ?? 0)
      );
      setDragPayload(null);
    }
  };

  const handleDropOnTab = (
    event: React.DragEvent<HTMLElement>,
    targetTabId: string,
    targetIndex: number
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const payload = readDropPayload(event);
    if (!payload) {
      return;
    }

    if (payload.type === 'tab') {
      setLayoutConfig((currentConfig) => {
        const sourceIndex = currentConfig.tabs.findIndex((tab) => tab.id === payload.id);
        if (sourceIndex < 0) {
          return currentConfig;
        }
        return {
          ...currentConfig,
          tabs: moveArrayItem(currentConfig.tabs, sourceIndex, targetIndex),
        };
      });
      setDragPayload(null);
      return;
    }

    if (payload.type === 'section') {
      setLayoutConfig((currentConfig) => {
        const targetTab = currentConfig.tabs.find((tab) => tab.id === targetTabId);
        return moveSection(currentConfig, payload.id, targetTabId, targetTab?.sectionIds.length ?? 0);
      });
      setActiveTab(targetTabId);
      setDragPayload(null);
      return;
    }

    if (payload.type === 'field') {
      setLayoutConfig((currentConfig) => {
        const targetTab = currentConfig.tabs.find((tab) => tab.id === targetTabId);
        const firstSectionId = targetTab?.sectionIds[0];
        if (firstSectionId) {
          return moveField(currentConfig, payload.id, firstSectionId, currentConfig.sections[firstSectionId]?.fieldIds.length ?? 0);
        }

        const sectionId = `custom-section-${Date.now()}`;
        const configWithSection: FormLayoutConfig = {
          ...currentConfig,
          tabs: currentConfig.tabs.map((tab) =>
            tab.id === targetTabId ? { ...tab, sectionIds: [sectionId] } : tab
          ),
          sections: {
            ...currentConfig.sections,
            [sectionId]: { id: sectionId, label: 'New section', fieldsPerRow: 3, fieldIds: [] },
          },
        };
        return moveField(configWithSection, payload.id, sectionId, 0);
      });
      setActiveTab(targetTabId);
      setDragPayload(null);
    }
  };

  const handleSaveDraftLayout = () => {
    saveDraftFormLayoutConfig(layoutConfig);
    setFormMessage('Draft layout saved. It will not affect the live form until published.');
  };

  const handlePublishLayout = () => {
    const fieldIds = Object.values(layoutConfig.sections).flatMap((section) => section.fieldIds);
    const duplicateFieldId = fieldIds.find((fieldId, index) => fieldIds.indexOf(fieldId) !== index);
    const hasMissingSection = layoutConfig.tabs.some((tab) =>
      tab.sectionIds.some((sectionId) => !layoutConfig.sections[sectionId])
    );

    if (duplicateFieldId || hasMissingSection) {
      setFormMessage('Layout cannot be published yet. Please resolve duplicated fields or missing sections.');
      return false;
    }

    publishFormLayoutConfig(layoutConfig);
    setFormMessage('Layout published. The live Vehicle Inspection create form now uses this layout.');
    return true;
  };

  const renderFieldContent = (fieldId: string) => {
    switch (fieldId) {
      case 'documentNumber':
        return (
          <FormField label="Document Number" required>
            <Input value={requisition.number} readOnly disabled />
          </FormField>
        );
      case 'documentDate':
        return (
          <FormField label="Document Date" required>
            <Input value={formatDate(requisition.documentDate)} readOnly disabled />
          </FormField>
        );
      case 'requester':
        return (
          <FormField label="Requester" required>
            <Input value={requisition.requestor} readOnly disabled />
          </FormField>
        );
      case 'status':
        return (
          <FormField label="Status" required>
            <Input value={getHeaderStatusLabel(requisition.status)} readOnly disabled />
          </FormField>
        );
      case 'createdBy':
        return (
          <FormField label="Created By" required>
            <Input value={requisition.createdBy} readOnly disabled />
          </FormField>
        );
      case 'createdOn':
        return (
          <FormField label="Created On" required>
            <Input value={createdOnLabel} readOnly disabled />
          </FormField>
        );
      case 'odometerReading': {
        const odometerDisplayValue = requisition.odometerReading != null ? formatCount(requisition.odometerReading) : '';

        return (
          <div data-tour="vehicle-inspection-odometer-field">
            <FormField label="Odometer Reading (km)">
              <Input
                ref={identityOdometerInputRef}
                type="text"
                inputMode="numeric"
                value={odometerDisplayValue}
                disabled={requisition.clusterUnreadable}
                placeholder="Enter reading"
                onChange={(e) => handleIdentityOdometerChange(e.target.value)}
                error={hasSuspectIdentityOdometer ? 'Lower than last recorded reading' : undefined}
              />
            </FormField>
            <label className="vehicle-inspection-identity-cluster-toggle">
              <input
                type="checkbox"
                checked={requisition.clusterUnreadable ?? false}
                onChange={(e) => handleIdentityClusterUnreadableChange(e.target.checked)}
              />
              <span>Cluster unreadable</span>
            </label>

            {requisition.clusterUnreadable ? (
              requisition.lastRecordedOdometer != null && (
                <div className="vehicle-inspection-identity-note vehicle-inspection-identity-note--muted">
                  {`Cluster unreadable. The vehicle inspection will use the last recorded ${formatCount(requisition.lastRecordedOdometer)} km${requisition.lastRecordedDate ? ` from ${formatDate(requisition.lastRecordedDate)}` : ''}.`}
                </div>
              )
            ) : hasSuspectIdentityOdometer ? (
              <div className="vehicle-inspection-identity-alert" role="alert">
                <div className="vehicle-inspection-identity-alert-head">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <strong>Lower than the last recorded reading</strong>
                </div>
                <p className="vehicle-inspection-identity-alert-message">
                  {`${formatCount(requisition.lastRecordedOdometer ?? 0)} km${requisition.lastRecordedDate ? ` on ${formatDate(requisition.lastRecordedDate)}` : ''}. Which is it?`}
                </p>
                <div className="vehicle-inspection-identity-alert-actions">
                  <button type="button" className="btn btn--outline btn--sm" onClick={handleIdentityOdometerMisread}>
                    I mis-read it
                  </button>
                  <button type="button" className="btn btn--outline btn--sm" onClick={handleIdentityClusterReplaced}>
                    Cluster was replaced
                  </button>
                  <button type="button" className="btn btn--outline btn--sm" onClick={handleIdentityFlagForInspection}>
                    Flag for inspection
                  </button>
                </div>
              </div>
            ) : requisition.odometerAnomalyResolution === 'replaced' ? (
              <div className="vehicle-inspection-identity-capture">
                <p className="vehicle-inspection-identity-capture-summary">
                  Cluster replacement recorded. Lifetime distance is now tracked separately from the display, and
                  future readings are checked against it.
                </p>
                <div className="transaction-preview__field-grid">
                  <div className="transaction-preview__field">
                    <span className="transaction-preview__label">Reading before change</span>
                    <span className="transaction-preview__value">
                      {`${formatCount(requisition.odometerReadingBeforeChange ?? 0)} km`}
                    </span>
                  </div>
                  <div className="transaction-preview__field">
                    <span className="transaction-preview__label">Reading after change</span>
                    <span className="transaction-preview__value">{`${formatCount(requisition.odometerReading ?? 0)} km`}</span>
                  </div>
                  <div className="transaction-preview__field">
                    <span className="transaction-preview__label">Lifetime distance</span>
                    <span className="transaction-preview__value">
                      {`${formatCount(requisition.odometerLifetimeDistance ?? 0)} km`}
                    </span>
                  </div>
                </div>
                <p className="vehicle-inspection-identity-capture-note">
                  Warranty and service intervals run on lifetime distance, not the displayed reading. Flagged for
                  supervisor sign-off.
                </p>
                <button type="button" className="vehicle-inspection-identity-undo" onClick={handleIdentityUndoOdometerResolution}>
                  Not correct? Change
                </button>
              </div>
            ) : requisition.odometerAnomalyResolution === 'flagged' ? (
              <div className="vehicle-inspection-identity-flagged">
                <span>Flagged for inspection. A technician will re-verify this reading during service.</span>
                <button type="button" className="vehicle-inspection-identity-undo" onClick={handleIdentityUndoOdometerResolution}>
                  Not correct? Change
                </button>
              </div>
            ) : (
              requisition.lastRecordedOdometer != null && (
                <div className="vehicle-inspection-identity-note">
                  {`Last recorded ${formatCount(requisition.lastRecordedOdometer)} km${requisition.lastRecordedDate ? ` on ${formatDate(requisition.lastRecordedDate)}` : ''}.`}
                </div>
              )
            )}
          </div>
        );
      }
      case 'serviceType':
        return (
          <FormField label="Service Type">
            <Select
              value={requisition.serviceType || ''}
              onChange={(e) => setRequisition({ ...requisition, serviceType: e.target.value })}
              options={VEHICLE_INSPECTION_SERVICE_TYPE_OPTIONS}
            />
          </FormField>
        );
      case 'estimatedDeliveryAt':
        return (
          <FormField label="Estimated Delivery Date & Time">
            <Input
              type="datetime-local"
              value={requisition.estimatedDeliveryAt ?? ''}
              onChange={(e) => setRequisition({ ...requisition, estimatedDeliveryAt: e.target.value })}
            />
          </FormField>
        );
      case 'promisedDeliveryAt':
        return (
          <FormField label="Promised Delivery Date & Time">
            <Input
              type="datetime-local"
              value={requisition.promisedDeliveryAt ?? ''}
              onChange={(e) => setRequisition({ ...requisition, promisedDeliveryAt: e.target.value })}
            />
          </FormField>
        );
      case 'insuranceCompany':
        return (
          <FormField label="Insurance Company">
            <Input
              type="text"
              value={requisition.insuranceCompany || ''}
              placeholder="Enter insurance company"
              onChange={(e) => setRequisition({ ...requisition, insuranceCompany: e.target.value })}
            />
          </FormField>
        );
      case 'policyNumber':
        return (
          <FormField label="Policy Number">
            <Input
              type="text"
              value={requisition.policyNumber || ''}
              placeholder="Enter policy number"
              onChange={(e) => setRequisition({ ...requisition, policyNumber: e.target.value })}
            />
          </FormField>
        );
      case 'claimNumber':
        return (
          <FormField label="Claim Number">
            <Input
              type="text"
              value={requisition.claimNumber || ''}
              placeholder="Enter claim number"
              onChange={(e) => setRequisition({ ...requisition, claimNumber: e.target.value })}
            />
          </FormField>
        );
      case 'surveyorName':
        return (
          <FormField label="Surveyor Name">
            <Input
              type="text"
              value={requisition.surveyorName || ''}
              placeholder="Enter surveyor name"
              onChange={(e) => setRequisition({ ...requisition, surveyorName: e.target.value })}
            />
          </FormField>
        );
      case 'surveyorContactNumber':
        return (
          <FormField label="Surveyor Contact Number">
            <Input
              type="text"
              inputMode="tel"
              value={requisition.surveyorContactNumber || ''}
              placeholder="Enter surveyor contact number"
              onChange={(e) => setRequisition({ ...requisition, surveyorContactNumber: e.target.value })}
            />
          </FormField>
        );
      case 'claimApprovalStatus':
        return (
          <FormField label="Claim Approval Status">
            <Select
              value={requisition.claimApprovalStatus || ''}
              onChange={(e) =>
                setRequisition({
                  ...requisition,
                  claimApprovalStatus: (e.target.value || undefined) as VehicleInspectionData['claimApprovalStatus'],
                })
              }
              options={[
                { value: '', label: 'Select status' },
                { value: 'Pending', label: 'Pending' },
                { value: 'Approved', label: 'Approved' },
                { value: 'Rejected', label: 'Rejected' },
              ]}
            />
          </FormField>
        );
      case 'serviceAdvisorAssigned':
        return (
          <div data-tour="vehicle-inspection-work-allocation-field">
            <FormField label="Service Advisor">
              <Select
                value={requisition.serviceAdvisorAssigned || ''}
                onChange={(e) => setRequisition({ ...requisition, serviceAdvisorAssigned: e.target.value })}
                options={getVehicleInspectionServiceAdvisorOptions(requisition.serviceAdvisorAssigned)}
              />
            </FormField>
          </div>
        );
      case 'floorSupervisorAssigned': {
        const { options } = getVehicleInspectionStaffAssignment(VEHICLE_INSPECTION_FLOOR_SUPERVISOR_ROSTER, requisition.floorSupervisorAssigned);
        return (
          <FormField label="Floor Supervisor">
            <Select
              value={requisition.floorSupervisorAssigned || ''}
              onChange={(e) => setRequisition({ ...requisition, floorSupervisorAssigned: e.target.value })}
              options={options}
            />
          </FormField>
        );
      }
      case 'technicianAssigned': {
        const { options } = getVehicleInspectionStaffAssignment(VEHICLE_INSPECTION_TECHNICIAN_ROSTER, requisition.technicianAssigned);
        return (
          <FormField label="Technician">
            <Select
              value={requisition.technicianAssigned || ''}
              onChange={(e) => setRequisition({ ...requisition, technicianAssigned: e.target.value })}
              options={options}
            />
          </FormField>
        );
      }
      case 'finalInspectorAssigned': {
        const { options } = getVehicleInspectionStaffAssignment(VEHICLE_INSPECTION_FINAL_INSPECTOR_ROSTER, requisition.finalInspectorAssigned);
        return (
          <FormField label="Final Inspector">
            <Select
              value={requisition.finalInspectorAssigned || ''}
              onChange={(e) => setRequisition({ ...requisition, finalInspectorAssigned: e.target.value })}
              options={options}
            />
          </FormField>
        );
      }
      case 'tripType':
        return (
          <FormField label="Trip Type">
            <Select
              value={requisition.tripType || ''}
              onChange={(e) =>
                setRequisition({
                  ...requisition,
                  tripType: (e.target.value || undefined) as VehicleInspectionData['tripType'],
                })
              }
              options={[
                { value: '', label: 'Select trip type' },
                { value: 'Pickup', label: 'Pickup' },
                { value: 'Drop-off', label: 'Drop-off' },
                { value: 'Both', label: 'Both' },
              ]}
            />
          </FormField>
        );
      case 'estimatedTripDistanceKm':
        return (
          <FormField label="Estimated Distance (km)">
            <Input
              type="text"
              inputMode="decimal"
              value={requisition.estimatedTripDistanceKm != null ? String(requisition.estimatedTripDistanceKm) : ''}
              placeholder="Enter distance"
              onChange={(e) => {
                const digits = e.target.value.replace(/[^\d.]/g, '');
                setRequisition({ ...requisition, estimatedTripDistanceKm: digits ? Number(digits) : undefined });
              }}
            />
          </FormField>
        );
      case 'tripPrice': {
        const { amountLabel, helpText } = getVehicleInspectionTripPriceLabel(requisition.estimatedTripDistanceKm);
        return (
          <FormField label="Trip Price" help={helpText}>
            <Input value={amountLabel} readOnly disabled />
          </FormField>
        );
      }
      case 'fuelLevelAtIntake':
        return renderFuelLevelField();
      case 'customerBelongings':
        return renderCustomerBelongingsField();
      case 'maintenanceCheckPlaceholder':
        return <div className="form-layout-empty">Maintenance and check items are not configured yet.</div>;
      case 'additionalJobsPlaceholder':
        return <div className="form-layout-empty">Additional jobs capture is not configured yet.</div>;
      case 'approvalsPlaceholder':
        return <div className="form-layout-empty">Approvals workflow is coming soon.</div>;
      case 'productGrid':
        return (
          <div data-tour="vehicle-inspection-product-grid">
            <LineItemsSection
              variant="part"
              gridId="vehicle-inspection-product-grid"
              title="Part lines"
              lineLabel="Part line"
              lineLabelPlural="Part lines"
              emptyState="Add the first part line to start this Vehicle Inspection."
              selectionAriaLabel="Select part lines"
              productCodeDataTour="vehicle-inspection-product-code"
              requestedQtyDataTour="vehicle-inspection-requested-qty"
              mobileEditorTitle={(_line, index) => `Part line ${index + 1}`}
              items={lineItems}
              lineErrors={lineErrors}
              selectedLineIds={selectedLineIds}
              gridColumns={getVisibleGridColumns(layoutConfig, 'productGrid')}
              onAddLine={handleAddLine}
              onMobileLineEditorClose={handleMobileLineEditorClose}
              onDuplicateLine={handleDuplicateLine}
              onDeleteLine={handleDeleteLine}
              onSelectedLineIdsChange={setSelectedLineIds}
              onOpenBulkEdit={() => handleOpenBulkEdit('part')}
              onBulkDuplicateLines={() => handleBulkDuplicateLines('part')}
              onBulkDeleteLines={() => handleBulkDeleteLines('part')}
              onFieldChange={handleLineFieldChange}
              onNumericBlur={handleNumericBlur}
              onLineBlur={handleLineBlur}
              isLineComplete={(line) => Object.keys(validateLine(line)).length === 0}
              onIncompleteLine={(line) => {
                const nextErrors = validateLine(line);
                setLineErrors((currentErrors) => ({ ...currentErrors, [line.id]: nextErrors }));
                setFormMessage('Resolve the current row errors before adding another line.');
              }}
              setFieldRef={setFieldRef}
              getRowSelectable={(line) => line.recallPartAction !== 'mandatory-replacement'}
              isRowDeletable={(line) => line.recallPartAction !== 'mandatory-replacement'}
            />
          </div>
        );
      case 'labourGrid':
        return (
          <div data-tour="vehicle-inspection-labour-grid">
            <LineItemsSection
              variant="labour"
              gridId="vehicle-inspection-labour-grid"
              title="Labour lines"
              lineLabel="Labour line"
              lineLabelPlural="Labour lines"
              emptyState="Add the first labour line to start this Vehicle Inspection."
              selectionAriaLabel="Select labour lines"
              headerActions={
                <>
                  <button
                    type="button"
                    className="btn btn--outline btn--icon-left editable-transaction-grid__add-button"
                    onClick={handleAutofillLabourLines}
                    disabled={labourAutofillSuggestionCount === 0}
                    title={
                      labourAutofillSuggestionCount > 0
                        ? `Add ${labourAutofillSuggestionCount} suggested labour line${labourAutofillSuggestionCount === 1 ? '' : 's'}`
                        : 'No new labour suggestions available'
                    }
                  >
                    <Sparkles size={14} aria-hidden="true" />
                    Autofill
                  </button>
                  <button
                    type="button"
                    className="btn btn--outline btn--icon-left editable-transaction-grid__add-button"
                    onClick={handleStartAllLabourLines}
                    disabled={!canStartAnyLabourLine}
                  >
                    <Play size={14} aria-hidden="true" />
                    Start all
                  </button>
                  <button
                    type="button"
                    className="btn btn--outline btn--icon-left editable-transaction-grid__add-button"
                    onClick={handleCompleteAllLabourLines}
                    disabled={!canCompleteAnyLabourLine}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    Complete all
                  </button>
                </>
              }
              mobileEditorTitle={(_line, index) => `Labour line ${index + 1}`}
              items={labourLineItems}
              lineErrors={labourLineErrors}
              selectedLineIds={selectedLabourLineIds}
              gridColumns={getVisibleGridColumns(layoutConfig, 'labourGrid')}
              onAddLine={handleAddLabourLine}
              onMobileLineEditorClose={handleLabourMobileLineEditorClose}
              onDuplicateLine={handleDuplicateLabourLine}
              onDeleteLine={handleDeleteLabourLine}
              onSelectedLineIdsChange={setSelectedLabourLineIds}
              onOpenBulkEdit={() => handleOpenBulkEdit('labour')}
              onBulkDuplicateLines={() => handleBulkDuplicateLines('labour')}
              onBulkDeleteLines={() => handleBulkDeleteLines('labour')}
              onFieldChange={handleLabourLineFieldChange}
              onNumericBlur={handleLabourNumericBlur}
              onLineBlur={handleLabourLineBlur}
              isLineComplete={(line) => Object.keys(validateLine(line)).length === 0}
              onIncompleteLine={(line) => {
                const nextErrors = validateLine(line);
                setLabourLineErrors((currentErrors) => ({ ...currentErrors, [line.id]: nextErrors }));
                setFormMessage('Resolve the current labour row errors before adding another line.');
              }}
              setFieldRef={setLabourFieldRef}
            />
          </div>
        );
      case 'attachments':
        return <AttachmentsSection />;
      default:
        return (
          <div className="form-layout-empty">
            Field unavailable. Reset the layout if this continues.
          </div>
        );
    }
  };

  const renderFuelLevelField = () => {
    const notCheckable = Boolean(requisition.fuelLevelNotCheckable);
    const level = requisition.fuelLevelAtIntake;
    const tone = getFuelLevelTone(level);
    const fillPercent = Math.round((level ?? 0) * 100);

    const setLevel = (nextValue: number) => {
      setRequisition({ ...requisition, fuelLevelAtIntake: nextValue, fuelLevelNotCheckable: false });
    };

    return (
      <div className="vehicle-inspection-fuel">
        <div className="vehicle-inspection-fuel__header">
          <span className="vehicle-inspection-fuel__label">Fuel level at intake</span>
          <button
            type="button"
            className={cn(
              'vehicle-inspection-fuel__not-checkable',
              notCheckable && 'vehicle-inspection-fuel__not-checkable--active'
            )}
            aria-pressed={notCheckable}
            onClick={() =>
              setRequisition({
                ...requisition,
                fuelLevelNotCheckable: !notCheckable,
                fuelLevelAtIntake: notCheckable ? requisition.fuelLevelAtIntake : undefined,
              })
            }
          >
            Not checkable
          </button>
        </div>

        <div className={cn('vehicle-inspection-fuel__slider', notCheckable && 'vehicle-inspection-fuel__slider--disabled')}>
          <span className="vehicle-inspection-fuel__track" aria-hidden="true">
            <span
              className={cn('vehicle-inspection-fuel__fill', `vehicle-inspection-fuel__fill--${tone}`)}
              style={{ width: `${fillPercent}%` }}
            />
          </span>
          <input
            type="range"
            className={cn('vehicle-inspection-fuel__input', `vehicle-inspection-fuel__input--${tone}`)}
            min={0}
            max={FUEL_LEVEL_STOPS.length - 1}
            step={1}
            disabled={notCheckable}
            value={
              level == null
                ? 0
                : Math.max(
                    0,
                    FUEL_LEVEL_STOPS.findIndex((stop) => stop.value === level)
                  )
            }
            aria-label="Fuel level at intake"
            aria-valuetext={level == null ? 'Not recorded' : `${getFuelLevelStopLabel(level)} tank`}
            onChange={(event) => setLevel(FUEL_LEVEL_STOPS[Number(event.target.value)].value)}
          />
          <span className="vehicle-inspection-fuel__ticks" aria-hidden="true">
            {FUEL_LEVEL_STOPS.map((stop) => (
              <span
                key={stop.label}
                className={cn(
                  'vehicle-inspection-fuel__tick',
                  level === stop.value && 'vehicle-inspection-fuel__tick--active'
                )}
                style={{ left: `${stop.value * 100}%` }}
              >
                <span className="vehicle-inspection-fuel__tick-mark" />
                <span className="vehicle-inspection-fuel__tick-label">{stop.label}</span>
              </span>
            ))}
          </span>
        </div>

        <div className="vehicle-inspection-fuel__readout">
          <span className={cn('vehicle-inspection-fuel__readout-icon', `vehicle-inspection-fuel__readout-icon--${tone}`)}>
            <Fuel size={16} aria-hidden="true" />
          </span>
          <span className="vehicle-inspection-fuel__readout-copy">
            <span className="vehicle-inspection-fuel__readout-label">Recorded as</span>
            {notCheckable ? (
              <span className="vehicle-inspection-fuel__readout-value">Not checkable</span>
            ) : level == null ? (
              <span className="vehicle-inspection-fuel__readout-value vehicle-inspection-fuel__readout-value--empty">
                &mdash;
              </span>
            ) : (
              <span className={cn('vehicle-inspection-fuel__readout-value', `vehicle-inspection-fuel__readout-value--${tone}`)}>
                <strong>{getFuelLevelStopLabel(level)} tank</strong> ({fillPercent}%)
              </span>
            )}
          </span>
        </div>
      </div>
    );
  };

  const renderCustomerBelongingsField = () => {
    const selected = requisition.customerBelongings ?? [];

    // Functional update so rapid successive toggles each build on the previous
    // selection instead of overwriting it within a single React batch.
    const toggle = (option: string) => {
      setRequisition((previous) => {
        const current = previous.customerBelongings ?? [];

        // "None declared" is mutually exclusive with the actual items.
        if (option === CUSTOMER_BELONGINGS_NONE) {
          return {
            ...previous,
            customerBelongings: current.includes(option) ? [] : [CUSTOMER_BELONGINGS_NONE],
          };
        }

        const withoutNone = current.filter((item) => item !== CUSTOMER_BELONGINGS_NONE);
        return {
          ...previous,
          customerBelongings: withoutNone.includes(option)
            ? withoutNone.filter((item) => item !== option)
            : [...withoutNone, option],
        };
      });
    };

    return (
      <div className="vehicle-inspection-belongings">
        <span className="vehicle-inspection-belongings__label">Customer belongings in vehicle</span>
        <div className="vehicle-inspection-belongings__chips" role="group" aria-label="Customer belongings in vehicle">
          {CUSTOMER_BELONGINGS_OPTIONS.map((option) => {
            const isSelected = selected.includes(option);

            return (
              <button
                key={option}
                type="button"
                className={cn(
                  'vehicle-inspection-belongings__chip',
                  isSelected && 'vehicle-inspection-belongings__chip--selected'
                )}
                aria-pressed={isSelected}
                onClick={() => toggle(option)}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderConfiguredField = (fieldId: string, sectionId: string, fieldIndex: number) => {
    const label = prFieldLabels[fieldId] ?? fieldId;

    return (
      <React.Fragment key={fieldId}>
        <div
          onDragOver={(event) => isLayoutEditing && event.preventDefault()}
          onDrop={(event) => handleDropOnField(event, sectionId, fieldIndex)}
          className={cn(
            'form-layout-field',
            widePrFieldIds.has(fieldId) && 'form-layout-field--wide',
            isLayoutEditing && 'form-layout-field--editable',
            dragPayload?.type === 'field' && dragPayload.id !== fieldId && 'form-layout-field--drop-target'
          )}
        >
          {isLayoutEditing && (
            <button
              type="button"
              draggable
              className="form-layout-field__handle"
              aria-label={`Drag ${label}`}
              onDragStart={(event) => startLayoutDrag(event, { type: 'field', id: fieldId })}
              onDragEnd={() => setDragPayload(null)}
            >
              <GripVertical size={14} aria-hidden="true" />
              <span>{label}</span>
            </button>
          )}
          {renderFieldContent(fieldId)}
        </div>
      </React.Fragment>
    );
  };

  const getSectionSummaryItems = (section: FormLayoutSection): Array<React.ReactNode | null | undefined | false> => {
    if (section.fieldIds.includes('productGrid')) {
      const issueLineCount = Object.values(lineErrors).filter((errors) => Object.values(errors).some(Boolean)).length;
      return [
        `${lineItems.length} ${lineItems.length === 1 ? 'line' : 'lines'}`,
        totalRequestedQty > 0 && `Requested: ${formatCount(totalRequestedQty)}`,
        totalPendingQty > 0 && `Pending: ${formatCount(totalPendingQty)}`,
        totalCancelledQty > 0 && `Cancelled: ${formatCount(totalCancelledQty)}`,
        issueLineCount > 0 && `${issueLineCount} ${issueLineCount === 1 ? 'line' : 'lines'} need attention`,
      ];
    }

    if (section.fieldIds.includes('labourGrid')) {
      const startedLabourLines = getSubmittableLabourLines();
      const issueLineCount = Object.values(labourLineErrors).filter((errors) => Object.values(errors).some(Boolean)).length;
      const totalLabourRequestedQty = startedLabourLines.reduce((sum, line) => sum + parseDecimal(line.requestedQty), 0);
      const totalLabourPendingQty = startedLabourLines.reduce((sum, line) => sum + Math.max(getPendingQty(line), 0), 0);

      return [
        `${startedLabourLines.length} ${startedLabourLines.length === 1 ? 'line' : 'lines'}`,
        totalLabourRequestedQty > 0 && `Requested: ${formatCount(totalLabourRequestedQty)}`,
        totalLabourPendingQty > 0 && `Pending: ${formatCount(totalLabourPendingQty)}`,
        issueLineCount > 0 && `${issueLineCount} ${issueLineCount === 1 ? 'line' : 'lines'} need attention`,
      ];
    }

    if (section.fieldIds.includes('attachments')) {
      return ['Product_Specifications.pdf'];
    }

    if (section.fieldIds.includes('fuelLevelAtIntake')) {
      const belongings = requisition.customerBelongings ?? [];
      return [
        requisition.fuelLevelNotCheckable
          ? 'Fuel: not checkable'
          : requisition.fuelLevelAtIntake != null &&
            `Fuel: ${getFuelLevelStopLabel(requisition.fuelLevelAtIntake)} tank`,
        belongings.length > 0 && `Belongings: ${belongings.join(', ')}`,
      ];
    }

    if (
      section.fieldIds.includes('maintenanceCheckPlaceholder') ||
      section.fieldIds.includes('additionalJobsPlaceholder')
    ) {
      return [];
    }

    if (section.fieldIds.includes('approvalsPlaceholder')) {
      return [];
    }

    if (section.fieldIds.includes('claimNumber')) {
      return [
        requisition.claimNumber && `Claim: ${requisition.claimNumber}`,
        requisition.insuranceCompany && `Insurer: ${requisition.insuranceCompany}`,
        requisition.claimApprovalStatus,
      ];
    }

    const summaryByField: Record<string, React.ReactNode | null> = {
      odometerReading: requisition.clusterUnreadable
        ? 'Odometer unreadable'
        : requisition.odometerReading != null
          ? `Odometer: ${formatCount(requisition.odometerReading)} km`
          : null,
      serviceType: requisition.serviceType ? `Service: ${requisition.serviceType}` : null,
      estimatedDeliveryAt: requisition.estimatedDeliveryAt
        ? `Estimated: ${formatDateTime(requisition.estimatedDeliveryAt).dateLabel}`
        : null,
      promisedDeliveryAt: requisition.promisedDeliveryAt
        ? `Promised: ${formatDateTime(requisition.promisedDeliveryAt).dateLabel}`
        : null,
      serviceAdvisorAssigned: requisition.serviceAdvisorAssigned ? `Advisor: ${requisition.serviceAdvisorAssigned}` : null,
      floorSupervisorAssigned: requisition.floorSupervisorAssigned ? `Supervisor: ${requisition.floorSupervisorAssigned}` : null,
      technicianAssigned: requisition.technicianAssigned ? `Technician: ${requisition.technicianAssigned}` : 'Technician not assigned',
      finalInspectorAssigned: requisition.finalInspectorAssigned ? `Inspector: ${requisition.finalInspectorAssigned}` : null,
      tripType: requisition.tripType ? `Trip: ${requisition.tripType}` : null,
      estimatedTripDistanceKm:
        requisition.estimatedTripDistanceKm != null ? `${formatCount(requisition.estimatedTripDistanceKm)} km` : null,
      tripPrice:
        requisition.estimatedTripDistanceKm != null
          ? getVehicleInspectionTripPriceLabel(requisition.estimatedTripDistanceKm).amountLabel
          : null,
    };

    return section.fieldIds.map((fieldId) => summaryByField[fieldId]);
  };

  const getSectionState = (section: FormLayoutSection): MasterFormAccordionSectionState => {
    if (section.fieldIds.includes('productGrid')) {
      const hasLineError = Object.values(lineErrors).some((errors) => Object.values(errors).some(Boolean));
      if (hasLineError) {
        return 'error';
      }

      const hasStartedLine = lineItems.some((line) =>
        Boolean(line.productCode || line.uom || line.requestedQty || line.priority || line.requirementDate || line.remarks)
      );
      const allLinesComplete = lineItems.length > 0 && lineItems.every((line) => Object.keys(validateLine(line)).length === 0);

      if (allLinesComplete) {
        return 'complete';
      }

      return hasStartedLine ? 'partial' : 'default';
    }

    if (section.fieldIds.includes('labourGrid')) {
      const hasLineError = Object.values(labourLineErrors).some((errors) => Object.values(errors).some(Boolean));
      if (hasLineError) {
        return 'error';
      }

      const startedLabourLines = getSubmittableLabourLines();
      if (startedLabourLines.length === 0) {
        return 'default';
      }

      return startedLabourLines.every((line) => Object.keys(validateLine(line)).length === 0) ? 'complete' : 'partial';
    }

    if (section.fieldIds.includes('attachments')) {
      return 'complete';
    }

    if (section.fieldIds.includes('fuelLevelAtIntake')) {
      const fuelRecorded = requisition.fuelLevelNotCheckable || requisition.fuelLevelAtIntake != null;
      const belongingsRecorded = (requisition.customerBelongings ?? []).length > 0;
      if (fuelRecorded && belongingsRecorded) {
        return 'complete';
      }
      return fuelRecorded || belongingsRecorded ? 'partial' : 'default';
    }

    if (
      section.fieldIds.includes('maintenanceCheckPlaceholder') ||
      section.fieldIds.includes('additionalJobsPlaceholder')
    ) {
      return 'default';
    }

    if (section.fieldIds.includes('approvalsPlaceholder')) {
      return 'default';
    }

    if (section.fieldIds.includes('odometerReading')) {
      if (hasSuspectIdentityOdometer) {
        return 'error';
      }

      const isComplete = Boolean(requisition.clusterUnreadable || requisition.odometerReading != null) && Boolean(requisition.serviceType);
      if (isComplete) {
        return 'complete';
      }

      return requisition.odometerReading != null || requisition.serviceType || requisition.clusterUnreadable ? 'partial' : 'default';
    }

    if (section.fieldIds.includes('claimNumber')) {
      const coreFields = [
        requisition.insuranceCompany,
        requisition.policyNumber,
        requisition.claimNumber,
        requisition.claimApprovalStatus,
      ];
      const allComplete = coreFields.every(Boolean);
      const anyFilled = coreFields.some(Boolean) || Boolean(requisition.surveyorName || requisition.surveyorContactNumber);

      if (requisition.claimApprovalStatus === 'Rejected') {
        return 'error';
      }

      return allComplete ? 'complete' : anyFilled ? 'partial' : 'default';
    }

    if (section.fieldIds.includes('estimatedDeliveryAt')) {
      const hasBoth = Boolean(requisition.estimatedDeliveryAt && requisition.promisedDeliveryAt);
      const hasAny = Boolean(requisition.estimatedDeliveryAt || requisition.promisedDeliveryAt);
      return hasBoth ? 'complete' : hasAny ? 'partial' : 'default';
    }

    if (section.fieldIds.includes('serviceAdvisorAssigned')) {
      const assignments = [
        requisition.serviceAdvisorAssigned,
        requisition.floorSupervisorAssigned,
        requisition.technicianAssigned,
        requisition.finalInspectorAssigned,
      ];
      const allAssigned = assignments.every(Boolean);
      const anyAssigned = assignments.some(Boolean);
      return allAssigned ? 'complete' : anyAssigned ? 'partial' : 'default';
    }

    if (section.fieldIds.includes('tripType')) {
      const hasBoth = Boolean(requisition.tripType && requisition.estimatedTripDistanceKm != null);
      const hasAny = Boolean(requisition.tripType || requisition.estimatedTripDistanceKm != null);
      return hasBoth ? 'complete' : hasAny ? 'partial' : 'default';
    }

    return 'default';
  };

  const getSectionStateLabel = (section: FormLayoutSection) => {
    const state = getSectionState(section);
    if (state === 'complete') {
      return 'Complete';
    }
    if (state === 'error') {
      return 'Needs attention';
    }
    if (state === 'partial') {
      return 'In progress';
    }
    return undefined;
  };

  const getSectionTitle = (section: FormLayoutSection) => {
    if (section.fieldIds.includes('productGrid')) {
      return 'Part Details';
    }
    if (section.fieldIds.includes('labourGrid')) {
      return 'Labour Details';
    }

    return section.label;
  };
  const getSectionDescription = (section: FormLayoutSection) => {
    if (section.fieldIds.includes('productGrid') || section.fieldIds.includes('labourGrid')) {
      return undefined;
    }
    if (section.fieldIds.includes('attachments')) {
      return 'Keep supporting files and notes with this Vehicle Inspection.';
    }
    if (
      section.fieldIds.includes('odometerReading') ||
      section.fieldIds.includes('estimatedDeliveryAt') ||
      section.fieldIds.includes('serviceAdvisorAssigned') ||
      section.fieldIds.includes('tripType')
    ) {
      return undefined;
    }
    if (section.fieldIds.includes('approvalsPlaceholder')) {
      return 'Approval workflow details will appear here.';
    }
    return undefined;
  };
  const renderSectionBody = (sectionId: string, section: FormLayoutSection) => (
    <div
      className="form-layout-section__fields"
      style={{ '--form-layout-columns': section.fieldsPerRow ?? 3 } as React.CSSProperties}
    >
      {section.fieldIds.map((fieldId, fieldIndex) => renderConfiguredField(fieldId, sectionId, fieldIndex))}
      {isLayoutEditing && (
        <div
          className="form-layout-dropzone form-layout-dropzone--end"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => handleDropOnField(event, sectionId, section.fieldIds.length)}
        >
          Drop field here
        </div>
      )}
    </div>
  );

  const renderLayoutEditSection = (sectionId: string, section: FormLayoutSection, sectionIndex: number, currentTabId: string) => (
    <section
      onDragOver={(event) => isLayoutEditing && event.preventDefault()}
      onDrop={(event) => handleDropOnSection(event, currentTabId, sectionId, sectionIndex)}
      className={cn(
        'form-layout-section',
        isLayoutEditing && 'form-layout-section--editable',
        dragPayload?.type === 'section' && dragPayload.id !== sectionId && 'form-layout-section--drop-target'
      )}
    >
      <div className="form-layout-section__header">
        <div className="form-layout-section__title-wrap">
          <button
            type="button"
            draggable
            className="form-layout-section__handle"
            aria-label={`Drag ${section.label}`}
            onDragStart={(event) => startLayoutDrag(event, { type: 'section', id: sectionId })}
            onDragEnd={() => setDragPayload(null)}
          >
            <GripVertical size={15} aria-hidden="true" />
          </button>
          <h3 className="form-layout-section__title">{section.label}</h3>
          <span className="form-layout-section__count">{section.fieldIds.length} fields</span>
        </div>
        <div className="form-layout-section__actions">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => handleRenameSection(sectionId, section.label)}>
            Rename
          </button>
          <label className="form-layout-row-control">
            <span>Fields/row</span>
            <select
              className="form-layout-select"
              aria-label={`Fields per row for ${section.label}`}
              value={section.fieldsPerRow ?? 3}
              onChange={(event) => {
                setLayoutConfig((currentConfig) =>
                  updateSectionFieldsPerRow(currentConfig, sectionId, Number(event.target.value))
                );
              }}
            >
              {[1, 2, 3, 4].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <select
            className="form-layout-select"
            aria-label={`Merge ${section.label} into another section`}
            value=""
            onChange={(event) => {
              if (event.target.value) {
                setLayoutConfig((currentConfig) => mergeSections(currentConfig, sectionId, event.target.value));
              }
            }}
          >
            <option value="">Merge into...</option>
            {Object.values(layoutConfig.sections)
              .filter((availableSection) => availableSection.id !== sectionId)
              .map((availableSection) => (
                <option key={availableSection.id} value={availableSection.id}>
                  {availableSection.label}
                </option>
              ))}
          </select>
        </div>
      </div>
      {renderSectionBody(sectionId, section)}
    </section>
  );

  const renderConfiguredSections = () => {
    const currentTab = visibleLayoutTabs.find((tab) => tab.id === effectiveActiveTab) ?? visibleLayoutTabs[0];
    if (!currentTab) {
      return null;
    }

    return (
      <div className="form-layout-sections">
        {currentTab.sectionIds.map((sectionId, sectionIndex) => {
          const section = layoutConfig.sections[sectionId];
          if (!section) {
            return null;
          }

          if (
            !isLayoutEditing &&
            sectionId === 'vehicle-inspection-accident-insurance' &&
            !isAccidentInsuranceServiceType(requisition.serviceType)
          ) {
            return null;
          }

          return (
            <React.Fragment key={sectionId}>
              {isLayoutEditing && (
                <div
                  className="form-layout-dropzone form-layout-dropzone--section"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => handleDropOnSection(event, currentTab.id, sectionId, sectionIndex)}
                >
                  Drop section here
                </div>
              )}
              {isLayoutEditing ? (
                renderLayoutEditSection(sectionId, section, sectionIndex, currentTab.id)
              ) : (
                <div
                  className={cn(
                    'create-pr-master-section',
                    VEHICLE_INSPECTION_COMPACT_SECTION_IDS.includes(sectionId) && 'vehicle-inspection-compact-section'
                  )}
                >
                  {/* defaultOpen on every section: all sections start expanded and collapse
                      independently, so nothing is hidden on first load. */}
                  <MasterFormAccordionSection
                    title={getSectionTitle(section)}
                    description={getSectionDescription(section)}
                    defaultOpen
                    hideAccentBorder
                    state={getSectionState(section)}
                    stateLabel={getSectionStateLabel(section)}
                    statePresentation={VEHICLE_INSPECTION_COMPACT_SECTION_IDS.includes(sectionId) ? 'icon' : 'label'}
                    summary={<MasterFormSectionSummary items={getSectionSummaryItems(section)} />}
                  >
                    {renderSectionBody(sectionId, section)}
                  </MasterFormAccordionSection>
                </div>
              )}
            </React.Fragment>
          );
        })}
        {isLayoutEditing && currentTab.sectionIds.length > 0 && (
          <div
            className="form-layout-dropzone form-layout-dropzone--section"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => handleDropOnSection(event, currentTab.id, currentTab.sectionIds[currentTab.sectionIds.length - 1], currentTab.sectionIds.length)}
          >
            Drop section at end
          </div>
        )}
      </div>
    );
  };
  const layoutDialogCopy = (() => {
    if (!layoutDialog) {
      return null;
    }

    if (layoutDialog.mode === 'create-tab') {
      return {
        title: 'Create tab',
        description: 'Add a new tab and move sections or fields into it.',
        label: 'Tab name',
        placeholder: 'Enter tab name',
      };
    }

    if (layoutDialog.mode === 'create-section') {
      return {
        title: 'Create section',
        description: 'Add a new section in the current tab.',
        label: 'Section name',
        placeholder: 'Enter section name',
      };
    }

    if (layoutDialog.mode === 'rename-tab') {
      return {
        title: 'Rename tab',
        description: 'Update the display name for this tab.',
        label: 'Tab name',
        placeholder: 'Enter tab name',
      };
    }

    return {
      title: 'Rename section',
      description: 'Update the display name for this section.',
      label: 'Section name',
      placeholder: 'Enter section name',
    };
  })();

  const pageTitle = configurationMode
    ? 'Configure Vehicle Inspection Layout'
    : editingDocument
      ? 'Edit Vehicle Inspection'
      : 'New Vehicle Inspection';
  type QuickLinkItem = {
    id: string;
    label: string;
    icon: LucideIcon;
    enabled: boolean;
    disabledHint?: string;
  };

  const quickLinkGroups: Array<{ id: string; title: string; items: QuickLinkItem[] }> = [
    {
      id: 'enquiry',
      title: 'Enquiry',
      items: [{ id: 'workshop-enquiry', label: 'Workshop enquiry', icon: Search, enabled: true }],
    },
    {
      id: 'create',
      title: 'Create',
      items: [
        { id: 'spare-issue', label: 'Create Spare Issue', icon: Package, enabled: hasAvailableParts, disabledHint: 'no parts' },
        { id: 'wpo', label: 'Create WPO', icon: Send, enabled: hasOutsideLabour, disabledHint: 'no outside labour' },
        { id: 'wpi', label: 'Create WPI', icon: Receipt, enabled: hasOutsideLabour, disabledHint: 'no outside labour' },
        {
          id: 'vehicle-inspection-invoice',
          label: 'Create Jobcard Invoice',
          icon: FileCheck,
          enabled: isReadyForInvoice,
          disabledHint: 'mark RFI first',
        },
      ],
    },
  ];

  const priorityReasonLabel = requisition.priorityReason
    ? VEHICLE_INSPECTION_PRIORITY_REASON_OPTIONS.find((option) => option.value === requisition.priorityReason)?.label
    : undefined;

  const handleTogglePriorityFlag = () => {
    if (requisition.priorityFlaggedAt) {
      setRequisition({ ...requisition, priorityFlaggedAt: undefined });
    } else {
      // Starting a fresh priority episode always resets any stale delay reason from a previous SLA cycle;
      // priorityReason (the "why") deliberately persists across toggles so a rapid re-flag doesn't lose it.
      setRequisition({ ...requisition, priorityFlaggedAt: new Date().toISOString(), priorityDelayReason: undefined });
    }
  };

  const handleSelectPriorityReason = (reason: VehicleInspectionPriorityReason) => {
    setRequisition({ ...requisition, priorityReason: reason });
  };

  const handleClearPriorityReason = () => {
    setRequisition({ ...requisition, priorityReason: undefined });
  };

  const handleSelectPriorityDelayReason = (reason: VehicleInspectionPriorityDelayReason) => {
    setRequisition({ ...requisition, priorityDelayReason: reason });
  };

  const renderPriorityFlagControl = () => {
    const isFlagged = Boolean(requisition.priorityFlaggedAt);

    const flagButton = (
      <button
        type="button"
        onClick={handleTogglePriorityFlag}
        className={cn(
          'vehicle-inspection-quick-link__trigger',
          'vehicle-inspection-priority-flag__trigger',
          isFlagged && 'vehicle-inspection-priority-flag__trigger--active'
        )}
        aria-pressed={isFlagged}
        aria-label={isFlagged ? 'Remove priority flag' : 'Mark as priority'}
        title={isFlagged ? 'Remove priority flag' : 'Mark as priority'}
      >
        <Flag size={16} aria-hidden="true" />
      </button>
    );

    if (!isFlagged) {
      return <div className="vehicle-inspection-priority-flag">{flagButton}</div>;
    }

    return (
      <div className="vehicle-inspection-priority-flag vehicle-inspection-priority-flag--active">
        <PriorityReasonPopover
          reason={requisition.priorityReason}
          onSelect={handleSelectPriorityReason}
          onClear={handleClearPriorityReason}
        >
          <button type="button" className="vehicle-inspection-priority-flag__chip">
            {priorityReasonLabel ? `Priority · ${priorityReasonLabel}` : 'Priority'}
          </button>
        </PriorityReasonPopover>
        {flagButton}
      </div>
    );
  };

  const renderDocumentActions = () => (
    <div className="transaction-create-action-cluster">
      {renderPriorityFlagControl()}
      <div ref={quickLinkMenuRef} className="vehicle-inspection-quick-link">
        <button
          type="button"
          onClick={() => setIsQuickLinkMenuOpen((current) => !current)}
          className="vehicle-inspection-quick-link__trigger"
          aria-expanded={isQuickLinkMenuOpen}
          aria-label="Open quick links"
        >
          <Link2 size={16} aria-hidden="true" />
        </button>

        {isQuickLinkMenuOpen && (
          <div className="vehicle-inspection-quick-link__menu" role="menu" aria-label="Quick links">
            {quickLinkGroups.map((group, groupIndex) => (
              <div
                key={group.id}
                className={cn(
                  'vehicle-inspection-quick-link__section',
                  groupIndex > 0 && 'vehicle-inspection-quick-link__section--divided'
                )}
              >
                <span className="vehicle-inspection-quick-link__section-title">{group.title}</span>
                {group.items.map((item) => {
                  const ItemIcon = item.icon;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      className="vehicle-inspection-quick-link__item"
                      disabled={!item.enabled}
                      onClick={() => setIsQuickLinkMenuOpen(false)}
                    >
                      <ItemIcon size={15} className="vehicle-inspection-quick-link__item-icon" aria-hidden="true" />
                      <span className="vehicle-inspection-quick-link__item-label">{item.label}</span>
                      {item.enabled ? (
                        <ChevronRight
                          size={14}
                          className="vehicle-inspection-quick-link__item-chevron"
                          aria-hidden="true"
                        />
                      ) : (
                        item.disabledHint && (
                          <span className="vehicle-inspection-quick-link__item-hint">{item.disabledHint}</span>
                        )
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      <button type="button" onClick={handleSave} className="btn btn--primary" data-tour="vehicle-inspection-save-button">
        Save
      </button>

      <button
        type="button"
        className="vehicle-inspection-header-overflow__trigger"
        aria-disabled="true"
        aria-label="More actions (coming soon)"
        title="More actions coming soon"
      >
        <MoreVertical size={16} aria-hidden="true" />
      </button>
    </div>
  );

  const renderHeaderIdentity = () => {
    const vehicleTitle = [requisition.vehicleModel, requisition.vehicleColor].filter(Boolean).join(' · ');
    const customerLine = [requisition.customerName, requisition.serviceType].filter(Boolean).join(' · ');
    const lifecycleProgress = getVehicleInspectionLifecycleProgress(requisition.lifecycleTimeline);
    const headerStatusLabel = lifecycleProgress.hasAnyStage
      ? VEHICLE_INSPECTION_LIFECYCLE_STAGES[lifecycleProgress.currentStageIndex]
      : getHeaderStatusLabel(requisition.status);

    return (
      <div className="vehicle-inspection-create-header__identity-content">
        {requisition.vehicleRegistration && (
          <button
            type="button"
            className="vehicle-inspection-intake-plate vehicle-inspection-create-header__reg-trigger"
            onClick={() => setIsVehicleDetailsDrawerOpen(true)}
            aria-label="View customer 360 profile"
          >
            <span className="vehicle-inspection-intake-plate__slab">IND</span>
            <span className="vehicle-inspection-intake-plate__number">{requisition.vehicleRegistration}</span>
          </button>
        )}

        <div className="vehicle-inspection-create-header__vehicle-wrap">
          <div className="vehicle-inspection-create-header__vehicle-row">
            <h1 className="brand-page-title vehicle-inspection-create-header__vehicle-title">{vehicleTitle || pageTitle}</h1>
            <button
              type="button"
              className="vehicle-inspection-create-header__status vehicle-inspection-create-header__status-trigger"
              onClick={() => setIsStatusTimelineDrawerOpen(true)}
              aria-label="View status timeline"
            >
              {headerStatusLabel}
            </button>
          </div>

          {customerLine && <p className="vehicle-inspection-create-header__customer-line">{customerLine}</p>}
        </div>
      </div>
    );
  };

  const renderStatusTimelineSummary = () => {
    const { entryByStage } = getVehicleInspectionLifecycleProgress(requisition.lifecycleTimeline);
    const openTimestamp = entryByStage.get('Open')?.timestamp;

    if (!openTimestamp) {
      return null;
    }

    const deliveredTimestamp = entryByStage.get('Delivered')?.timestamp;

    return (
      <p className="vehicle-inspection-status-timeline__summary">
        Opened {formatDateTime(openTimestamp).dateLabel}, {formatDateTime(openTimestamp).timeLabel}
        {deliveredTimestamp ? (
          <>
            {' '}
            · Delivered {formatDateTime(deliveredTimestamp).dateLabel}, {formatDateTime(deliveredTimestamp).timeLabel} ·
            total cycle time{' '}
            <strong className="vehicle-inspection-status-timeline__summary-strong">
              {getElapsedSinceLabel(openTimestamp, new Date(deliveredTimestamp))}
            </strong>
          </>
        ) : (
          <>
            {' '}
            · in progress · elapsed{' '}
            <strong className="vehicle-inspection-status-timeline__summary-strong">{getElapsedSinceLabel(openTimestamp)}</strong>
          </>
        )}
      </p>
    );
  };

  const renderStatusTimeline = () => {
    const { entryByStage, currentStageIndex, hasAnyStage, isJourneyComplete } = getVehicleInspectionLifecycleProgress(
      requisition.lifecycleTimeline
    );
    const openTimestamp = entryByStage.get('Open')?.timestamp;

    if (!openTimestamp) {
      return (
        <div className="vehicle-inspection-status-timeline">
          <p className="vehicle-inspection-status-timeline__empty">Timeline not yet recorded for this vehicle inspection.</p>
        </div>
      );
    }

    const now = new Date();

    type StageDuration = { ms: number; kind: 'settled' | 'ongoing' };
    const durationByIndex = new Map<number, StageDuration>();

    VEHICLE_INSPECTION_LIFECYCLE_STAGES.forEach((stage, index) => {
      const entry = entryByStage.get(stage);
      if (!entry) {
        return;
      }

      if (index < currentStageIndex) {
        let nextEntry: VehicleInspectionLifecycleEntry | undefined;
        for (let cursor = index + 1; cursor <= currentStageIndex; cursor += 1) {
          const candidate = entryByStage.get(VEHICLE_INSPECTION_LIFECYCLE_STAGES[cursor]);
          if (candidate) {
            nextEntry = candidate;
            break;
          }
        }
        if (nextEntry) {
          const ms = Math.max(0, new Date(nextEntry.timestamp).getTime() - new Date(entry.timestamp).getTime());
          durationByIndex.set(index, { ms, kind: 'settled' });
        }
      } else if (index === currentStageIndex && !isJourneyComplete) {
        const ms = Math.max(0, now.getTime() - new Date(entry.timestamp).getTime());
        durationByIndex.set(index, { ms, kind: 'ongoing' });
      }
    });

    const maxSettled = Array.from(durationByIndex.values())
      .filter((duration) => duration.kind === 'settled')
      .reduce((max, duration) => (duration.ms > max ? duration.ms : max), 0);

    const getBarPercent = (duration: StageDuration | undefined): number => {
      if (!duration) {
        return 0;
      }
      if (duration.kind === 'ongoing') {
        return maxSettled > 0 ? Math.min(100, (duration.ms / maxSettled) * 100) : 100;
      }
      return maxSettled > 0 ? Math.max(4, (duration.ms / maxSettled) * 100) : 4;
    };

    return (
      <div className="vehicle-inspection-status-timeline">
        <div className="vehicle-inspection-status-timeline__stage-durations">
          <span className="vehicle-inspection-status-timeline__stage-durations-label">Time in each stage</span>
          {VEHICLE_INSPECTION_LIFECYCLE_STAGES.map((stage, index) => {
            const duration = durationByIndex.get(index);

            return (
              <div key={stage} className="vehicle-inspection-status-timeline__duration-row">
                <span className="vehicle-inspection-status-timeline__duration-label">{stage}</span>
                <span className="vehicle-inspection-status-timeline__duration-track">
                  {duration && (
                    <span
                      className={cn(
                        'vehicle-inspection-status-timeline__duration-bar',
                        duration.kind === 'ongoing' && 'vehicle-inspection-status-timeline__duration-bar--ongoing'
                      )}
                      style={{ width: `${getBarPercent(duration)}%` }}
                    />
                  )}
                </span>
                <span className="vehicle-inspection-status-timeline__duration-value">
                  {duration ? formatDurationShort(duration.ms) : '—'}
                </span>
              </div>
            );
          })}
        </div>

        <div className="vehicle-inspection-status-timeline__divider" />

        <div className="vehicle-inspection-status-timeline__list">
          {VEHICLE_INSPECTION_LIFECYCLE_STAGES.map((stage, index) => {
            const entry = entryByStage.get(stage);
            const stageState: 'complete' | 'current' | 'upcoming' = !hasAnyStage
              ? 'upcoming'
              : index < currentStageIndex
                ? 'complete'
                : index === currentStageIndex
                  ? isJourneyComplete
                    ? 'complete'
                    : 'current'
                  : 'upcoming';

            return (
              <div
                key={stage}
                className={cn('vehicle-inspection-status-timeline__item', `vehicle-inspection-status-timeline__item--${stageState}`)}
              >
                <div className="vehicle-inspection-status-timeline__marker">
                  <span className="vehicle-inspection-status-timeline__dot">
                    {stageState === 'complete' && <CheckCircle2 size={14} />}
                  </span>
                  {index < VEHICLE_INSPECTION_LIFECYCLE_STAGES.length - 1 && (
                    <span className="vehicle-inspection-status-timeline__connector" />
                  )}
                </div>
                <div className="vehicle-inspection-status-timeline__content">
                  <span className="vehicle-inspection-status-timeline__label">{stage}</span>
                  <span className="vehicle-inspection-status-timeline__timestamp">
                    {entry
                      ? `${formatDateTime(entry.timestamp).dateLabel}, ${formatDateTime(entry.timestamp).timeLabel}`
                      : 'Pending'}
                  </span>
                  {entry?.performedBy && (
                    <span className="vehicle-inspection-status-timeline__actor">{entry.performedBy}</span>
                  )}
                  {entry?.subEvents && entry.subEvents.length > 0 ? (
                    <ul className="vehicle-inspection-status-timeline__sub-events">
                      {entry.subEvents.map((subEvent) => (
                        <li key={`${stage}-${subEvent.timestamp}`} className="vehicle-inspection-status-timeline__sub-event">
                          <span className="vehicle-inspection-status-timeline__sub-event-time">
                            {formatDateTime(subEvent.timestamp).timeLabel}
                          </span>
                          <div className="vehicle-inspection-status-timeline__sub-event-body">
                            <span className="vehicle-inspection-status-timeline__sub-event-description">
                              {subEvent.description}
                            </span>
                            {subEvent.performedBy && (
                              <span className="vehicle-inspection-status-timeline__sub-event-actor">
                                {subEvent.performedBy}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <p className="vehicle-inspection-status-timeline__footnote">
          Absolute date and time is the record of fact. Relative durations shown alongside are for operational reading
          only — where the two disagree, the timestamp governs.
        </p>
      </div>
    );
  };

  const renderCustomerProfileIdentity = () => {
    const stats: string[] = [];
    if (customerProfile.customerSince) {
      stats.push(`Since ${customerProfile.customerSince}`);
    }
    if (customerProfile.totalVisitCount != null) {
      stats.push(`${customerProfile.totalVisitCount} visit${customerProfile.totalVisitCount === 1 ? '' : 's'}`);
    }
    stats.push(`${customerProfile.vehicles.length} vehicle${customerProfile.vehicles.length === 1 ? '' : 's'}`);
    if (requisition.vehicleRegistration) {
      stats.push(requisition.vehicleRegistration);
    }
    if (customerProfile.usualAdvisor) {
      stats.push(`usual advisor ${customerProfile.usualAdvisor}`);
    }

    return (
      <div className="vehicle-inspection-customer-profile__identity">
        {customerProfile.loyaltyTier && (
          <span
            className={cn(
              'vehicle-inspection-customer-profile__tier',
              `vehicle-inspection-customer-profile__tier--${customerProfile.loyaltyTier.toLowerCase()}`
            )}
          >
            {customerProfile.loyaltyTier}
          </span>
        )}
        {stats.map((stat) => (
          <span key={stat} className="vehicle-inspection-customer-profile__identity-stat">
            {stat}
          </span>
        ))}
      </div>
    );
  };

  const renderCustomerProfileEscalationSummary = () => {
    const escalation = customerProfile.escalation;
    if (!escalation) {
      return null;
    }

    return (
      <button
        type="button"
        className="vehicle-inspection-customer-profile__escalation-summary"
        aria-expanded={isEscalationExpanded}
        aria-controls="customer-profile-escalation-detail"
        onClick={() => setIsEscalationExpanded((current) => !current)}
      >
        <AlertTriangle size={14} aria-hidden="true" />
        <span className="vehicle-inspection-customer-profile__escalation-title">Open escalation · {escalation.stage}</span>
        <span className="vehicle-inspection-customer-profile__escalation-age">
          {getElapsedSinceLabel(escalation.raisedOn)} open
        </span>
        <span className="vehicle-inspection-customer-profile__escalation-chevron" aria-hidden="true">
          {isEscalationExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>
    );
  };

  const renderCustomerProfileEscalationDetail = () => {
    const escalation = customerProfile.escalation;
    if (!escalation) {
      return null;
    }

    return (
      <div id="customer-profile-escalation-detail" className="vehicle-inspection-customer-profile__escalation-detail">
        <div className="transaction-preview__field-grid">
          <div className="transaction-preview__field">
            <span className="transaction-preview__label">Raised</span>
            <span className="transaction-preview__value">{formatDate(escalation.raisedOn)}</span>
          </div>
          <div className="transaction-preview__field">
            <span className="transaction-preview__label">Assigned to</span>
            <span className="transaction-preview__value">{escalation.assignedTo}</span>
          </div>
          <div className="transaction-preview__field">
            <span className="transaction-preview__label">Stage</span>
            <span className="transaction-preview__value">{escalation.stage}</span>
          </div>
          <div className="transaction-preview__field">
            <span className="transaction-preview__label">Last contacted</span>
            <span className="transaction-preview__value">
              {escalation.lastContactedOn ? formatDate(escalation.lastContactedOn) : '—'}
            </span>
          </div>
          <div className="transaction-preview__field">
            <span className="transaction-preview__label">Amount in dispute</span>
            <span className="transaction-preview__value">
              {escalation.amountInDispute != null
                ? formatCustomerProfileAmount(escalation.amountInDispute, escalation.currency)
                : '—'}
            </span>
          </div>
        </div>
        <p className="vehicle-inspection-customer-profile__escalation-reason">{escalation.reason}</p>
      </div>
    );
  };

  const handleCustomerProfileTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const navigableKeys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!navigableKeys.includes(event.key)) {
      return;
    }

    event.preventDefault();
    const currentIndex = CUSTOMER_PROFILE_TABS.findIndex((tab) => tab.id === customerProfileTab);
    const lastIndex = CUSTOMER_PROFILE_TABS.length - 1;
    const nextIndex =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? lastIndex
          : event.key === 'ArrowLeft'
            ? currentIndex === 0 ? lastIndex : currentIndex - 1
            : currentIndex === lastIndex ? 0 : currentIndex + 1;

    setCustomerProfileTab(CUSTOMER_PROFILE_TABS[nextIndex].id);
    const tabButtons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabButtons?.[nextIndex]?.focus();
  };

  const renderCustomerProfileTabs = () => (
    <div className="vehicle-inspection-customer-profile__tabs" role="tablist" aria-label="Customer profile sections">
      {CUSTOMER_PROFILE_TABS.map((tab) => {
        const isActive = tab.id === customerProfileTab;
        const count =
          tab.id === 'vehicles'
            ? customerProfile.vehicles.length
            : tab.id === 'history'
              ? customerProfile.visits.length
              : null;
        const TabIcon = tab.icon;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`customer-profile-tab-${tab.id}`}
            aria-selected={isActive}
            aria-controls={`customer-profile-panel-${tab.id}`}
            tabIndex={isActive ? 0 : -1}
            className={cn('vehicle-inspection-customer-profile__tab', isActive && 'vehicle-inspection-customer-profile__tab--active')}
            onClick={() => setCustomerProfileTab(tab.id)}
            onKeyDown={handleCustomerProfileTabKeyDown}
          >
            <TabIcon size={14} aria-hidden="true" />
            {tab.label}
            {count != null && <span className="vehicle-inspection-customer-profile__tab-count">{count}</span>}
          </button>
        );
      })}
    </div>
  );

  const renderCustomerProfileOverview = () => {
    const health = customerProfile.health;
    const continuity = getAdvisorContinuity(customerProfile, requisition.serviceAdvisorAssigned);
    const opportunities = getUpsellOpportunities(customerProfile);

    return (
      <div className="vehicle-inspection-customer-profile__overview-grid">
        {opportunities.length > 0 && (
          <div className="vehicle-inspection-customer-profile__card vehicle-inspection-customer-profile__card--opportunity">
            <div className="vehicle-inspection-customer-profile__card-header">
              <span className="vehicle-inspection-customer-profile__card-icon vehicle-inspection-customer-profile__card-icon--opportunity">
                <Sparkles size={14} aria-hidden="true" />
              </span>
              <span className="vehicle-inspection-customer-profile__section-title">Opportunities</span>
            </div>
            <ul className="vehicle-inspection-customer-profile__opportunity-list">
              {opportunities.map((opportunity) => (
                <li
                  key={opportunity.id}
                  className={cn(
                    'vehicle-inspection-customer-profile__opportunity-item',
                    `vehicle-inspection-customer-profile__opportunity-item--${opportunity.tone}`
                  )}
                >
                  <span className="vehicle-inspection-customer-profile__opportunity-vehicle">{opportunity.vehicleReg}</span>{' '}
                  {opportunity.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="vehicle-inspection-customer-profile__card">
          <div className="vehicle-inspection-customer-profile__card-header">
            <span className="vehicle-inspection-customer-profile__card-icon vehicle-inspection-customer-profile__card-icon--health">
              <Activity size={14} aria-hidden="true" />
            </span>
            <span className="vehicle-inspection-customer-profile__section-title">Relationship health</span>
          </div>
          {health.state === 'no-surveys' ? (
            <p className="vehicle-inspection-customer-profile__empty">{health.note}</p>
          ) : (
            <div
              className={cn(
                'vehicle-inspection-customer-profile__health',
                `vehicle-inspection-customer-profile__health--${health.label.toLowerCase()}`
              )}
            >
              <div className="vehicle-inspection-customer-profile__health-score">
                <span className="vehicle-inspection-customer-profile__health-value">{health.score}</span>
                <span className="vehicle-inspection-customer-profile__health-scale">/10</span>
                <span className="vehicle-inspection-customer-profile__health-verdict">{health.label}</span>
              </div>
              <span
                className="vehicle-inspection-customer-profile__health-meter"
                role="img"
                aria-label={`Relationship health ${health.score} out of 10 — ${health.label}`}
              >
                <span
                  className="vehicle-inspection-customer-profile__health-meter-fill"
                  style={{ width: `${health.score * 10}%` }}
                />
              </span>
              {(health.caveat || health.lastSurvey) && (
                <p className="vehicle-inspection-customer-profile__health-note">
                  {health.caveat}
                  {health.lastSurvey && (
                    <>
                      {health.caveat ? ' ' : ''}
                      Last survey, {formatDate(health.lastSurvey.date)}: &ldquo;{health.lastSurvey.quote}&rdquo;
                    </>
                  )}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="vehicle-inspection-customer-profile__card">
          <div className="vehicle-inspection-customer-profile__card-header">
            <span className="vehicle-inspection-customer-profile__card-icon vehicle-inspection-customer-profile__card-icon--visit">
              <UserCheck size={14} aria-hidden="true" />
            </span>
            <span className="vehicle-inspection-customer-profile__section-title">This visit</span>
          </div>
          <p className="vehicle-inspection-customer-profile__visit-type">{requisition.serviceType || 'Not on file'}</p>
          {continuity ? (
            <p
              className={cn(
                'vehicle-inspection-customer-profile__note',
                continuity.isSameAdvisor
                  ? 'vehicle-inspection-customer-profile__note--positive'
                  : 'vehicle-inspection-customer-profile__note--caution'
              )}
            >
              {continuity.isSameAdvisor ? (
                <CheckCircle2 size={13} aria-hidden="true" />
              ) : (
                <AlertTriangle size={13} aria-hidden="true" />
              )}
              {continuity.isSameAdvisor
                ? `Today's advisor is ${continuity.todaysAdvisor} — also their usual advisor.`
                : `Today's advisor is ${continuity.todaysAdvisor} — usually served by ${continuity.usualAdvisor}.`}
            </p>
          ) : (
            <p className="vehicle-inspection-customer-profile__empty">Advisor history not on file yet.</p>
          )}
        </div>
      </div>
    );
  };

  const renderCustomerProfileContact = () => {
    const contact = customerProfile.contact;

    return (
      <div className="vehicle-inspection-customer-profile__contact-list">
        {contact.phones.map((phone) => (
          <div key={phone.label} className="vehicle-inspection-customer-profile__contact-row">
            <span className="vehicle-inspection-customer-profile__contact-icon">
              <Phone size={14} aria-hidden="true" />
            </span>
            <div className="vehicle-inspection-customer-profile__contact-body">
              <div className="vehicle-inspection-customer-profile__contact-head">
                <span className="vehicle-inspection-customer-profile__contact-label">{phone.label} mobile</span>
                <div className="vehicle-inspection-customer-profile__contact-actions">
                  <button
                    type="button"
                    className="vehicle-inspection-customer-profile__contact-action"
                    onClick={() => {
                      void navigator.clipboard?.writeText(phone.number);
                    }}
                  >
                    <Copy size={12} aria-hidden="true" /> Copy
                  </button>
                </div>
              </div>
              <div className="vehicle-inspection-customer-profile__contact-value-row">
                <span className="vehicle-inspection-customer-profile__contact-value">{phone.number}</span>
                {phone.verification.state === 'verified' && (
                  <span className="vehicle-inspection-customer-profile__flag vehicle-inspection-customer-profile__flag--ok">
                    <CheckCircle2 size={11} aria-hidden="true" /> OTP-verified ·{' '}
                    {formatDate(phone.verification.verifiedOn)}
                  </span>
                )}
              </div>
              {phone.consent === 'dnd-registered' && (
                <p className="vehicle-inspection-customer-profile__contact-advice vehicle-inspection-customer-profile__contact-advice--danger">
                  <ShieldAlert size={13} aria-hidden="true" />
                  {phone.consentGuidance ?? 'DND registered — avoid promotional SMS on this number.'}
                </p>
              )}
            </div>
          </div>
        ))}

        {contact.phones.length < 2 && (
          <div className="vehicle-inspection-customer-profile__contact-row">
            <span className="vehicle-inspection-customer-profile__contact-icon">
              <Phone size={14} aria-hidden="true" />
            </span>
            <div className="vehicle-inspection-customer-profile__contact-body">
              <div className="vehicle-inspection-customer-profile__contact-head">
                <span className="vehicle-inspection-customer-profile__contact-label">Alternate mobile</span>
                <div className="vehicle-inspection-customer-profile__contact-actions">
                  <button
                    type="button"
                    className="vehicle-inspection-customer-profile__contact-action"
                    aria-disabled="true"
                    title="Adding an alternate number is coming soon"
                  >
                    <Plus size={12} aria-hidden="true" /> Add
                  </button>
                </div>
              </div>
              <span className="vehicle-inspection-customer-profile__contact-value vehicle-inspection-customer-profile__contact-value--empty">
                Not on record
              </span>
            </div>
          </div>
        )}

        <div className="vehicle-inspection-customer-profile__contact-row">
          <span className="vehicle-inspection-customer-profile__contact-icon">
            <Mail size={14} aria-hidden="true" />
          </span>
          <div className="vehicle-inspection-customer-profile__contact-body">
            <div className="vehicle-inspection-customer-profile__contact-head">
              <span className="vehicle-inspection-customer-profile__contact-label">Email</span>
              {contact.email && contact.email.verification.state === 'failed' && (
                <div className="vehicle-inspection-customer-profile__contact-actions">
                  <button
                    type="button"
                    className="vehicle-inspection-customer-profile__contact-action"
                    aria-disabled="true"
                    title="Resending verification is coming soon"
                  >
                    Resend
                  </button>
                </div>
              )}
            </div>
            {contact.email ? (
              <>
                <span className="vehicle-inspection-customer-profile__contact-value">{contact.email.address}</span>
                {contact.email.verification.state === 'failed' && (
                  <p className="vehicle-inspection-customer-profile__contact-advice vehicle-inspection-customer-profile__contact-advice--warning">
                    <AlertTriangle size={13} aria-hidden="true" />
                    Not verified — {contact.email.verification.note.toLowerCase()},{' '}
                    {formatDate(contact.email.verification.failedOn)}
                  </p>
                )}
              </>
            ) : (
              <span className="vehicle-inspection-customer-profile__contact-value vehicle-inspection-customer-profile__contact-value--empty">
                Not on record
              </span>
            )}
          </div>
        </div>

        <div className="vehicle-inspection-customer-profile__contact-row">
          <span className="vehicle-inspection-customer-profile__contact-icon">
            <MapPin size={14} aria-hidden="true" />
          </span>
          <div className="vehicle-inspection-customer-profile__contact-body">
            <span className="vehicle-inspection-customer-profile__contact-label">Billing address</span>
            <span
              className={cn(
                'vehicle-inspection-customer-profile__contact-value',
                !contact.billingAddress && 'vehicle-inspection-customer-profile__contact-value--empty'
              )}
            >
              {contact.billingAddress ?? 'Not on record'}
            </span>
          </div>
        </div>

        <div className="vehicle-inspection-customer-profile__contact-row">
          <span className="vehicle-inspection-customer-profile__contact-icon" aria-hidden="true" />
          <div className="vehicle-inspection-customer-profile__contact-body">
            <span className="vehicle-inspection-customer-profile__contact-label">Preferred language</span>
            <span
              className={cn(
                'vehicle-inspection-customer-profile__contact-value',
                !contact.preferredLanguage && 'vehicle-inspection-customer-profile__contact-value--empty'
              )}
            >
              {contact.preferredLanguage ?? 'Not on record'}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderCustomerProfileVehicles = () => {
    const vehicles = [...customerProfile.vehicles].sort(
      (a, b) => Number(b.isCurrentVisit) - Number(a.isCurrentVisit)
    );

    if (vehicles.length === 0) {
      return <p className="vehicle-inspection-customer-profile__empty">No vehicles on file for this customer.</p>;
    }

    const coverageFlagClass: Record<string, string> = {
      active: 'vehicle-inspection-customer-profile__flag--ok',
      'expiring-soon': 'vehicle-inspection-customer-profile__flag--warn',
      expired: 'vehicle-inspection-customer-profile__flag--danger',
      'not-covered': 'vehicle-inspection-customer-profile__flag--neutral',
    };

    return (
      <div className="vehicle-inspection-customer-profile__vehicles">
        {vehicles.map((vehicle) => {
          const status = getVehicleStatusPresentation(vehicle);
          const modelLine = [vehicle.variant, vehicle.color].filter(Boolean).join(' · ');
          const coverage = customerProfile.isSeeded
            ? [
                { label: 'Warranty', state: getCoverageState(vehicle.warrantyExpiryDate) },
                { label: 'AMC', state: getCoverageState(vehicle.amcExpiryDate) },
                { label: 'Insurance', state: getCoverageState(vehicle.insuranceValidTill ?? null) },
              ]
            : [
                { label: 'Warranty', state: { tone: 'not-covered' as const, label: 'Not on file', expiryDate: null } },
                { label: 'AMC', state: { tone: 'not-covered' as const, label: 'Not on file', expiryDate: null } },
                { label: 'Insurance', state: { tone: 'not-covered' as const, label: 'Not on file', expiryDate: null } },
              ];

          return (
            <article
              key={vehicle.id}
              className={cn(
                'vehicle-inspection-customer-profile__vehicle',
                vehicle.isCurrentVisit && 'vehicle-inspection-customer-profile__vehicle--current'
              )}
            >
              <div className="vehicle-inspection-customer-profile__vehicle-head">
                <span className="vehicle-inspection-customer-profile__vehicle-reg">{vehicle.registrationNumber}</span>
                {vehicle.isCurrentVisit && (
                  <span className="vehicle-inspection-customer-profile__vehicle-tag">Current visit</span>
                )}
              </div>
              <p className="vehicle-inspection-customer-profile__vehicle-model">
                {vehicle.model}
                {modelLine ? ` · ${modelLine}` : ''}
              </p>
              <p
                className={cn(
                  'vehicle-inspection-customer-profile__vehicle-status',
                  `vehicle-inspection-customer-profile__vehicle-status--${status.tone}`
                )}
              >
                <Clock size={12} aria-hidden="true" />
                {status.line}
              </p>
              <div className="vehicle-inspection-customer-profile__coverage">
                {coverage.map((row) => (
                  <div key={row.label} className="vehicle-inspection-customer-profile__coverage-row">
                    <span className="vehicle-inspection-customer-profile__coverage-label">{row.label}</span>
                    <span className={cn('vehicle-inspection-customer-profile__flag', coverageFlagClass[row.state.tone])}>
                      {row.state.label}
                    </span>
                  </div>
                ))}
              </div>
              {vehicle.isCurrentVisit && (
                <div className="vehicle-inspection-customer-profile__vehicle-specs">
                  <div className="transaction-preview__field-grid">
                    <div className="transaction-preview__field">
                      <span className="transaction-preview__label">Model</span>
                      <span className="transaction-preview__value">
                        {requisition.vehicleModel || vehicle.model || '—'}
                      </span>
                    </div>
                    <div className="transaction-preview__field">
                      <span className="transaction-preview__label">Variant</span>
                      <span className="transaction-preview__value">
                        {requisition.vehicleVariant || vehicle.variant || '—'}
                      </span>
                    </div>
                    <div className="transaction-preview__field">
                      <span className="transaction-preview__label">Color</span>
                      <span className="transaction-preview__value">
                        {requisition.vehicleColor || vehicle.color || '—'}
                      </span>
                    </div>
                    <div className="transaction-preview__field">
                      <span className="transaction-preview__label">VIN</span>
                      <span className="transaction-preview__value">{requisition.vehicleVin || vehicle.vin || '—'}</span>
                    </div>
                    <div className="transaction-preview__field">
                      <span className="transaction-preview__label">Engine number</span>
                      <span className="transaction-preview__value">
                        {requisition.vehicleEngineNumber || vehicle.engineNumber || '—'}
                      </span>
                    </div>
                    <div className="transaction-preview__field">
                      <span className="transaction-preview__label">Odometer</span>
                      <span className="transaction-preview__value">
                        {`${formatCount(requisition.odometerReading ?? vehicle.odometer)} km`}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    );
  };

  const toggleCustomerProfileVisit = (vehicleInspectionNumber: string) => {
    setExpandedVisitIds((current) => {
      const next = new Set(current);
      if (next.has(vehicleInspectionNumber)) {
        next.delete(vehicleInspectionNumber);
      } else {
        next.add(vehicleInspectionNumber);
      }
      return next;
    });
  };

  const renderCustomerProfileHistory = () => {
    const visits = customerProfile.visits;

    if (visits.length === 0) {
      return <p className="vehicle-inspection-customer-profile__empty">No service history on file for this customer.</p>;
    }

    const allExpanded = expandedVisitIds.size === visits.length;

    return (
      <div className="vehicle-inspection-customer-profile__section">
        <div className="vehicle-inspection-customer-profile__history-toolbar">
          <span className="vehicle-inspection-customer-profile__section-title">
            Last {visits.length} visit{visits.length === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            className="vehicle-inspection-customer-profile__history-toggle-all"
            onClick={() =>
              setExpandedVisitIds(
                allExpanded ? new Set() : new Set(visits.map((visit) => visit.vehicleInspectionNumber))
              )
            }
          >
            {allExpanded ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
        <div className="vehicle-inspection-customer-profile__history-list">
          {visits.map((visit) => {
            const isExpanded = expandedVisitIds.has(visit.vehicleInspectionNumber);
            const isLinked =
              Boolean(requisition.repeatVisitVehicleInspectionNumber) &&
              visit.vehicleInspectionNumber === requisition.repeatVisitVehicleInspectionNumber;

            return (
              <MasterFormAccordionSection
                key={visit.vehicleInspectionNumber}
                title={visit.vehicleInspectionNumber}
                description={`${formatDate(visit.date)} · ${visit.serviceType}${visit.location ? ` · ${visit.location}` : ''}`}
                open={isExpanded}
                onToggle={() => toggleCustomerProfileVisit(visit.vehicleInspectionNumber)}
                actions={
                  <>
                    {isLinked && (
                      <span className="vehicle-inspection-customer-profile__history-repeat-tag">Linked</span>
                    )}
                    <span className="vehicle-inspection-customer-profile__history-total">
                      {visit.totalAmount != null
                        ? formatCustomerProfileAmount(visit.totalAmount, visit.currency)
                        : '—'}
                    </span>
                  </>
                }
              >
                <div className="vehicle-inspection-customer-profile__history-detail">
                  <div className="vehicle-inspection-customer-profile__history-detail-col">
                    <span className="vehicle-inspection-customer-profile__history-detail-label">Complaints</span>
                    {visit.complaints.length > 0 ? (
                      <ul className="vehicle-inspection-customer-profile__history-bullets">
                        {visit.complaints.map((complaint) => (
                          <li key={complaint} className="vehicle-inspection-customer-profile__history-bullet">
                            {complaint}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="vehicle-inspection-customer-profile__empty">None recorded.</p>
                    )}
                  </div>
                  <div className="vehicle-inspection-customer-profile__history-detail-col">
                    <span className="vehicle-inspection-customer-profile__history-detail-label">Work done</span>
                    {visit.workDone.length > 0 ? (
                      <ul className="vehicle-inspection-customer-profile__history-bullets">
                        {visit.workDone.map((item) => (
                          <li key={item} className="vehicle-inspection-customer-profile__history-bullet">
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="vehicle-inspection-customer-profile__empty">None recorded.</p>
                    )}
                  </div>
                  <div className="vehicle-inspection-customer-profile__history-detail-foot">
                    <span className="vehicle-inspection-customer-profile__history-advisor">
                      Advisor: {visit.advisor ?? '—'}
                    </span>
                  </div>
                </div>
              </MasterFormAccordionSection>
            );
          })}
        </div>
      </div>
    );
  };

  const renderVehicleRecallAccordion = (recall: VehicleRecall) => {
    const isOpen = openRecallId === recall.id;

    if (recall.state === 'unknown') {
      return (
        <MasterFormAccordionSection
          key={recall.id}
          title={recall.code}
          open={isOpen}
          onToggle={(open) => setOpenRecallId(open ? recall.id : null)}
        >
          <p className="vehicle-inspection-recall-drawer__unknown-note">Full recall details are not on file yet.</p>
        </MasterFormAccordionSection>
      );
    }

    const hasMandatoryPart = recall.parts.some((part) => part.action === 'mandatory-replacement');
    const declineReason = requisition.recallDeclineReasons?.[recall.id];
    const isDeclined = Boolean(declineReason);
    const isAccepted = !isDeclined && isRecallAccepted(recall);
    const selectedPartIds = getSelectedRecallPartIds(recall);

    return (
      <MasterFormAccordionSection
        key={recall.id}
        title={recall.name}
        description={`Recall code ${recall.code} · Issued ${formatDate(recall.issuedOn)}`}
        open={isOpen}
        onToggle={(open) => setOpenRecallId(open ? recall.id : null)}
      >
        <div className="vehicle-inspection-recall-drawer__body">
          <div className="vehicle-inspection-recall-drawer__section">
            <span className="vehicle-inspection-recall-drawer__section-title">Description</span>
            <p className="vehicle-inspection-recall-drawer__description">{recall.description}</p>
            <a
              className="vehicle-inspection-recall-drawer__sop-link"
              aria-disabled="true"
              title="SOP download coming soon"
            >
              <Download size={13} aria-hidden="true" /> Download SOP
            </a>
          </div>
          <div className="vehicle-inspection-recall-drawer__section">
            <span className="vehicle-inspection-recall-drawer__section-title">Parts required · {recall.parts.length}</span>
            <div className="vehicle-inspection-recall-drawer__item-list">
              {recall.parts.map((part) => {
                const isChecked = part.action === 'mandatory-replacement' || selectedPartIds.has(part.id);
                return (
                  <div key={part.id} className="vehicle-inspection-recall-drawer__item-row">
                    <div className="vehicle-inspection-recall-drawer__item-top">
                      <span className="vehicle-inspection-recall-drawer__item-top-start">
                        {recall.parts.length > 1 && (
                          <input
                            type="checkbox"
                            className="vehicle-inspection-recall-drawer__part-checkbox"
                            checked={isChecked}
                            disabled={part.action === 'mandatory-replacement' || isAccepted || isDeclined}
                            onChange={() => handleToggleRecallPart(recall, part.id, part.action)}
                            aria-label={`Include ${part.name}`}
                          />
                        )}
                        <span className="vehicle-inspection-recall-drawer__item-name">{part.name}</span>
                      </span>
                      <span className="vehicle-inspection-recall-drawer__item-value">× {part.qty}</span>
                    </div>
                    <span className="vehicle-inspection-recall-drawer__item-meta">#{part.partNumber}</span>
                    <span
                      className={cn(
                        'vehicle-inspection-recall-drawer__action-tag',
                        `vehicle-inspection-recall-drawer__action-tag--${RECALL_PART_ACTION_TONE[part.action]}`
                      )}
                    >
                      {RECALL_PART_ACTION_LABEL[part.action]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="vehicle-inspection-recall-drawer__section">
            <span className="vehicle-inspection-recall-drawer__section-title">Labour required · {recall.labour.length}</span>
            <div className="vehicle-inspection-recall-drawer__item-list">
              {recall.labour.map((labour) => (
                <div key={labour.id} className="vehicle-inspection-recall-drawer__item-row">
                  <div className="vehicle-inspection-recall-drawer__item-top">
                    <span className="vehicle-inspection-recall-drawer__item-name">{labour.name}</span>
                    <span className="vehicle-inspection-recall-drawer__item-value">{labour.hours} hrs</span>
                  </div>
                  <span className="vehicle-inspection-recall-drawer__item-meta">#{labour.code}</span>
                </div>
              ))}
            </div>
          </div>
          {isAccepted && (
            <span className="vehicle-inspection-recall-drawer__resolution vehicle-inspection-recall-drawer__resolution--accepted">
              <CheckCircle2 size={14} aria-hidden="true" /> Accepted — parts and labour added to this vehicle inspection.
            </span>
          )}

          {isDeclined && (
            <span className="vehicle-inspection-recall-drawer__resolution vehicle-inspection-recall-drawer__resolution--declined">
              Declined · {declineReason}
              <button
                type="button"
                className="vehicle-inspection-recall-drawer__resolution-change"
                onClick={() => handleClearRecallDecline(recall)}
              >
                Change
              </button>
            </span>
          )}

          {!isAccepted && !isDeclined && (
            <div className="vehicle-inspection-recall-drawer__actions">
              {hasMandatoryPart ? (
                <button
                  type="button"
                  className="vehicle-inspection-recall-drawer__decline-button"
                  aria-disabled="true"
                  title="This recall includes a mandatory part replacement and cannot be declined."
                >
                  Decline
                </button>
              ) : (
                <RecallDeclineReasonPopover onSelect={(reason) => handleDeclineRecall(recall, reason)}>
                  <button type="button" className="vehicle-inspection-recall-drawer__decline-button">
                    Decline
                  </button>
                </RecallDeclineReasonPopover>
              )}
              <button
                type="button"
                className="vehicle-inspection-recall-drawer__accept-button"
                disabled={!canAcceptRecall(recall)}
                onClick={() => handleAcceptRecall(recall)}
              >
                Accept
              </button>
            </div>
          )}
        </div>
      </MasterFormAccordionSection>
    );
  };

  const renderFutureAdviseAccordion = (item: FutureAdviseItem) => {
    const isOpen = openFutureAdviseId === item.id;

    return (
      <MasterFormAccordionSection
        key={item.id}
        title={item.title}
        titlePrefix={
          <span
            className={cn(
              'vehicle-inspection-future-advise-drawer__status-tag',
              `vehicle-inspection-future-advise-drawer__status-tag--${item.status}`
            )}
          >
            {item.status === 'overdue' ? 'Overdue' : 'Upcoming'}
          </span>
        }
        open={isOpen}
        onToggle={(open) => setOpenFutureAdviseId(open ? item.id : null)}
      >
        <div className="vehicle-inspection-future-advise-drawer__body">
          <div className="vehicle-inspection-future-advise-drawer__meta">
            <p className="vehicle-inspection-future-advise-drawer__due-criteria">{item.dueCriteria}</p>
            <p
              className={cn(
                'vehicle-inspection-future-advise-drawer__remaining',
                `vehicle-inspection-future-advise-drawer__remaining--${item.status}`
              )}
            >
              {item.remainingLabel}
            </p>
          </div>
          <div className="vehicle-inspection-recall-drawer__section">
            <span className="vehicle-inspection-recall-drawer__section-title">Reason</span>
            <p className="vehicle-inspection-recall-drawer__description">{item.reason}</p>
          </div>
          <div className="vehicle-inspection-future-advise-drawer__actions">
            <button
              type="button"
              className="vehicle-inspection-future-advise-drawer__add-button"
              aria-disabled="true"
              title="Adding to this vehicle inspection is coming soon"
            >
              Add to this vehicle inspection
            </button>
            <button
              type="button"
              className="vehicle-inspection-future-advise-drawer__decline-button"
              aria-disabled="true"
              title="Declining is coming soon"
            >
              Customer declined
            </button>
          </div>
        </div>
      </MasterFormAccordionSection>
    );
  };

  const renderAlertRow = () => {
    type AlertChip = {
      id: string;
      tone: 'warning' | 'danger' | 'success' | 'repeat' | 'future-advise' | 'vas';
      showIcon: boolean;
      icon?: LucideIcon;
      label: string;
      count?: number;
      hoverTitle?: string;
      drawerTitle: string;
      drawerBody: string;
    };

    const chips: AlertChip[] = [];

    if (requisition.recallCampaignReference) {
      chips.push({
        id: 'recall',
        tone: 'danger',
        showIcon: true,
        label: 'Recall',
        count: vehicleRecalls.length,
        drawerTitle: '',
        drawerBody: '',
      });
    }

    if (requisition.repeatVisitVehicleInspectionNumber) {
      chips.push({
        id: 'repeat',
        tone: 'repeat',
        showIcon: true,
        icon: Repeat,
        label: 'Repeat',
        drawerTitle: 'Repeat visit',
        drawerBody: `This vehicle recently visited on vehicle inspection ${requisition.repeatVisitVehicleInspectionNumber} for a related concern. Full history details are coming soon.`,
      });
    }

    if (requisition.hexUpdateInfo) {
      chips.push({
        id: 'hexUpdate',
        tone: 'success',
        showIcon: true,
        icon: Settings,
        label: 'Hex update',
        drawerTitle: '',
        drawerBody: '',
      });
    }

    if (requisition.futureAdvise && requisition.futureAdvise.length > 0) {
      chips.push({
        id: 'futureAdvise',
        tone: 'future-advise',
        showIcon: true,
        icon: CalendarClock,
        label: 'Future advise',
        count: requisition.futureAdvise.length,
        drawerTitle: '',
        drawerBody: '',
      });
    }

    const vasTotalCount =
      (requisition.vasRenewals?.length ?? 0) +
      (requisition.vasOffers?.length ?? 0) +
      (requisition.vasActiveContracts?.length ?? 0);
    if (vasTotalCount > 0) {
      chips.push({
        id: 'vas',
        tone: 'vas',
        showIcon: true,
        icon: ShieldCheck,
        label: 'VAS',
        count: vasTotalCount,
        hoverTitle: 'Value Added Services',
        drawerTitle: '',
        drawerBody: '',
      });
    }

    const dueStatus = requisition.promisedAt ? getPromiseDueStatus(requisition.promisedAt) : null;

    if (chips.length === 0 && !dueStatus && !prioritySlaStatus) {
      return null;
    }

    const activeChip = chips.find((chip) => chip.id === activeAlertChipId) ?? null;
    const recallDrawerTitle = vehicleRecalls.length > 1 ? `Active recalls · ${vehicleRecalls.length}` : 'Active recall';

    return (
      <>
        <div
          ref={alertRowRef}
          className="vehicle-inspection-create-alerts"
          style={{ top: `${headerHeight}px` }}
        >
          <div className="vehicle-inspection-create-alerts__chips">
            {chips.map((chip) => {
              const ChipIcon = chip.icon ?? AlertTriangle;
              const isPopoverChip =
                (chip.id === 'repeat' && repeatVisitInfo) ||
                (chip.id === 'hexUpdate' && requisition.hexUpdateInfo) ||
                (chip.id === 'vas' && vasTotalCount > 0);
              const chipButton = (
                <button
                  type="button"
                  className={cn('vehicle-inspection-create-alert-chip', `vehicle-inspection-create-alert-chip--${chip.tone}`)}
                  onClick={isPopoverChip ? undefined : () => setActiveAlertChipId(chip.id)}
                  title={chip.hoverTitle}
                >
                  {chip.showIcon && <ChipIcon size={13} aria-hidden="true" />}
                  {chip.label}
                  {chip.count != null && (
                    <span className="vehicle-inspection-create-alert-chip__count">{chip.count}</span>
                  )}
                </button>
              );

              if (chip.id === 'repeat' && repeatVisitInfo) {
                return <RepeatVisitPopover key={chip.id} info={repeatVisitInfo}>{chipButton}</RepeatVisitPopover>;
              }

              if (chip.id === 'hexUpdate' && requisition.hexUpdateInfo) {
                return (
                  <HexUpdatePopover key={chip.id} info={requisition.hexUpdateInfo}>
                    {chipButton}
                  </HexUpdatePopover>
                );
              }

              if (chip.id === 'vas' && vasTotalCount > 0) {
                return (
                  <ValueAddServicesPopover
                    key={chip.id}
                    renewals={visibleVasRenewals}
                    offers={visibleVasOffers}
                    activeContracts={requisition.vasActiveContracts ?? []}
                    jobTotal={totalVehicleInspectionAmount}
                    currency={requisition.currency}
                    onResolve={handleResolveVasItem}
                  >
                    {chipButton}
                  </ValueAddServicesPopover>
                );
              }

              return <React.Fragment key={chip.id}>{chipButton}</React.Fragment>;
            })}
          </div>

          {dueStatus && (
            <div
              className={cn(
                'vehicle-inspection-create-alerts__due',
                dueStatus.isOverdue
                  ? 'vehicle-inspection-create-alerts__due--overdue'
                  : 'vehicle-inspection-create-alerts__due--left'
              )}
            >
              <Clock size={14} aria-hidden="true" />
              <span>{dueStatus.timeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{dueStatus.deltaLabel}</span>
            </div>
          )}

          {prioritySlaStatus && !prioritySlaStatus.isOverdue && (
            <div className="vehicle-inspection-create-alerts__due vehicle-inspection-create-alerts__due--left">
              <Clock size={14} aria-hidden="true" />
              <span>Priority SLA</span>
              <span aria-hidden="true">·</span>
              <span>{prioritySlaStatus.deltaLabel}</span>
            </div>
          )}

          {prioritySlaStatus && prioritySlaStatus.isOverdue && (
            <PriorityDelayReasonPopover
              deltaLabel={prioritySlaStatus.deltaLabel}
              slaHours={PRIORITY_VEHICLE_INSPECTION_SLA_HOURS}
              delayReason={requisition.priorityDelayReason}
              onSelect={handleSelectPriorityDelayReason}
            >
              <button
                type="button"
                className="vehicle-inspection-create-alerts__due vehicle-inspection-create-alerts__due--overdue vehicle-inspection-create-alerts__due--clickable"
              >
                <Clock size={14} aria-hidden="true" />
                <span>Priority SLA</span>
                <span aria-hidden="true">·</span>
                <span>{prioritySlaStatus.deltaLabel}</span>
              </button>
            </PriorityDelayReasonPopover>
          )}
        </div>

        <SideDrawer
          isOpen={activeAlertChipId === 'approval'}
          onClose={() => setActiveAlertChipId(null)}
          title={activeChip?.drawerTitle ?? ''}
          panelClassName="side-drawer__panel--narrow"
        >
          <p className="vehicle-inspection-create-alerts__drawer-body">{activeChip?.drawerBody}</p>
        </SideDrawer>

        <SideDrawer
          isOpen={activeAlertChipId === 'recall'}
          onClose={() => setActiveAlertChipId(null)}
          title={recallDrawerTitle}
          subtitle={requisition.vehicleRegistration}
          panelClassName="side-drawer__panel--recall"
        >
          {activeAlertChipId === 'recall' && (
            <div className="vehicle-inspection-recall-drawer__list">
              {vehicleRecalls.map((recall) => renderVehicleRecallAccordion(recall))}
            </div>
          )}
        </SideDrawer>

        <SideDrawer
          isOpen={activeAlertChipId === 'futureAdvise'}
          onClose={() => setActiveAlertChipId(null)}
          title="Future advise"
          subtitle={requisition.vehicleRegistration}
          panelClassName="side-drawer__panel--future-advise"
        >
          {activeAlertChipId === 'futureAdvise' && requisition.futureAdvise && (
            <div className="vehicle-inspection-future-advise-drawer__list">
              <div className="vehicle-inspection-future-advise-drawer__header">
                <span className="vehicle-inspection-future-advise-drawer__header-label">
                  Future advise · {requisition.futureAdvise.length}
                </span>
                <button
                  type="button"
                  className="vehicle-inspection-future-advise-drawer__decline-all"
                  aria-disabled="true"
                  title="Declining all is coming soon"
                >
                  Decline all
                </button>
              </div>
              {requisition.futureAdvise.map((item) => renderFutureAdviseAccordion(item))}
            </div>
          )}
        </SideDrawer>
      </>
    );
  };

  const renderMobileSaveBar = () => (
    <div ref={quantitySummaryBarRef} className="create-pr-mobile-save-bar">
      <button
        type="button"
        onClick={handleSave}
        className="btn btn--primary create-pr-mobile-save-bar__button"
        data-tour="vehicle-inspection-save-button"
      >
        Save
      </button>
    </div>
  );
  const configuratorHeaderActions = configurationMode ? (
    <>
      <label className="form-layout-row-control">
        <span>Tab placement</span>
        <select
          className="form-layout-select"
          value={layoutConfig.tabPlacement ?? 'header'}
          onChange={(event) =>
            setLayoutConfig((currentConfig) => ({
              ...currentConfig,
              tabPlacement: event.target.value === 'bottom-fixed' ? 'bottom-fixed' : 'header',
            }))
          }
        >
          <option value="header">Header</option>
          <option value="bottom-fixed">Footer (Bottom fixed)</option>
        </select>
      </label>
      <button type="button" className="btn btn--outline btn--sm" onClick={handleCreateTab}>
        <Plus size={14} aria-hidden="true" />
        Tab
      </button>
      <button type="button" className="btn btn--outline btn--sm" onClick={() => handleCreateSection(effectiveActiveTab)}>
        <Plus size={14} aria-hidden="true" />
        Section
      </button>
      <button type="button" className="btn btn--outline btn--sm" onClick={handleSaveDraftLayout}>
        <Save size={14} aria-hidden="true" />
        Save draft
      </button>
      <button type="button" className="btn btn--outline btn--sm" onClick={() => setIsLayoutPreviewOpen(true)}>
        <Eye size={14} aria-hidden="true" />
        Preview
      </button>
      <button type="button" className="btn btn--primary btn--sm" onClick={handlePublishLayout}>
        <CheckCircle2 size={14} aria-hidden="true" />
        Publish
      </button>
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        onClick={() => {
          setLayoutConfig(resetFormLayoutConfig(VEHICLE_INSPECTION_LAYOUT));
          setActiveTab('general');
          setFormMessage('Draft layout reset to the default Vehicle Inspection layout.');
        }}
      >
        <RotateCcw size={14} aria-hidden="true" />
        Reset draft
      </button>
      <button
        type="button"
        className={cn('btn btn--sm', isLayoutEditing ? 'btn--primary' : 'btn--outline')}
        onClick={() => setIsLayoutEditing((currentValue) => !currentValue)}
      >
        {isLayoutEditing ? 'Done editing' : 'Edit layout'}
      </button>
    </>
  ) : undefined;

  const renderTabs = (tabsClassName?: string) => (
    <div
      className={cn('create-pr-tabs', tabsClassName)}
      style={tabsClassName === 'create-pr-tabs--bottom-fixed' ? bottomTabsStyle : undefined}
    >
      <div className="create-pr-tabs__list" role="tablist" aria-label="Vehicle Inspection sections">
        {visibleLayoutTabs.map((tab, tabIndex) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={effectiveActiveTab === tab.id}
            draggable={isLayoutEditing}
            onDragStart={(event) => startLayoutDrag(event, { type: 'tab', id: tab.id })}
            onDragOver={(event) => isLayoutEditing && event.preventDefault()}
            onDrop={(event) => handleDropOnTab(event, tab.id, tabIndex)}
            onDragEnd={() => setDragPayload(null)}
            onClick={() => handleTabChange(tab.id)}
            className={cn(
              'create-pr-tab',
              effectiveActiveTab === tab.id
                ? 'create-pr-tab--active'
                : 'create-pr-tab--inactive'
            )}
          >
            <span className="create-pr-tab__label">{tab.label}</span>
            {isLayoutEditing && (
              <span
                role="button"
                tabIndex={0}
                className="create-pr-tab__rename"
                onClick={(event) => {
                  event.stopPropagation();
                  handleRenameTab(tab.id, tab.label);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    event.stopPropagation();
                    handleRenameTab(tab.id, tab.label);
                  }
                }}
              >
                Rename
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <AppShell
      activeLeaf="vehicle-inspection"
      bottomBar={isMobileSaveBarVisible ? renderMobileSaveBar() : undefined}
      onVehicleInspectionClick={onNavigateToList}
      onPurchaseOrderClick={onNavigateToPurchaseOrderList}
      contentRef={contentScrollRef}
      contentClassName="create-pr-shell vehicle-inspection-content-shell"
    >
      <TransactionCreateHeader
        ref={headerRef}
        title={pageTitle}
        statusLabel={getHeaderStatusLabel(requisition.status)}
        meta={[
          { label: 'Doc No', value: requisition.number },
          {
            label: 'Doc Date',
            value: (
              <span className="transaction-create-header__meta-inline">
                <span>{formatDate(requisition.documentDate)}</span>
                <PencilLine size={12} className="transaction-create-header__meta-icon" aria-hidden="true" />
              </span>
            ),
          },
        ]}
        identityContent={configurationMode ? undefined : renderHeaderIdentity()}
        onBack={handleBackNavigation}
        backLabel="Back to Vehicle Inspection list"
        primaryActions={configurationMode ? configuratorHeaderActions : !isCompactCreateActionsViewport ? renderDocumentActions() : undefined}
        hideMeta={configurationMode}
        hideStatus={configurationMode}
      />
      {!configurationMode && renderAlertRow()}

      <div
        ref={createPageRef}
        className={cn(
          'create-pr-page create-pr-page--structured mx-auto w-full max-w-[1800px]',
          isCreatePrBottomBarVisible && 'create-pr-page--with-summary-bar',
          isBottomFixedTabs && 'create-pr-page--tabs-bottom'
        )}
        style={{
          '--create-pr-summary-bar-height': `${quantitySummaryBarHeight}px`,
          '--create-pr-mobile-grid-action-offset': mobileGridActionOffset,
          '--vehicle-inspection-header-height': `${headerHeight}px`,
          '--vehicle-inspection-alert-row-height': `${alertRowHeight}px`,
          '--vehicle-inspection-sticky-offset': `${headerHeight + alertRowHeight + (isBottomFixedTabs ? 0 : tabRowHeight)}px`,
        } as React.CSSProperties}
      >
        {!isBottomFixedTabs && (
          <div ref={tabRowRef} className="create-pr-tab-row vehicle-inspection-sticky-tab-row">
            {renderTabs()}
          </div>
        )}

        <div className="create-pr-body space-y-6">
          {formMessage && (
            <div className="brand-message px-4 py-3 text-sm">
              {formMessage}
            </div>
          )}

          {renderConfiguredSections()}

          {configurationMode && (
            <GridColumnConfigurator
              layoutConfig={layoutConfig}
              onChange={(updater) => setLayoutConfig((currentConfig) => updater(currentConfig))}
            />
          )}

          {previewPayload && (
            <div className="rounded border border-slate-200 bg-slate-950 p-4 text-sm text-slate-100 shadow-sm">
              <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Payload Preview</div>
              <pre className="overflow-x-auto whitespace-pre-wrap break-words">{previewPayload}</pre>
            </div>
          )}
        </div>

        {isBottomFixedTabs && renderTabs('create-pr-tabs--bottom-fixed')}
      </div>
      {isBulkEditDialogOpen && (
        <div className="create-pr-bulk-edit" role="presentation">
          <div
            className="create-pr-bulk-edit__panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-pr-bulk-edit-title"
          >
            <div className="create-pr-bulk-edit__header">
              <div>
                <h3 id="create-pr-bulk-edit-title">Bulk edit {lineGridCopy[bulkEditTarget].lineLabelPlural}</h3>
                <p>{getSelectedLineIdsInOrder(bulkEditTarget).length} selected</p>
              </div>
              <button
                type="button"
                className="create-pr-bulk-edit__close"
                onClick={handleCloseBulkEdit}
                aria-label="Close bulk edit"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="create-pr-bulk-edit__body">
              <label className="create-pr-bulk-edit__field">
                <span className="create-pr-bulk-edit__field-toggle">
                  <input
                    type="checkbox"
                    checked={bulkEditDraft.priorityEnabled}
                    onChange={(event) => setBulkEditDraft((draft) => ({ ...draft, priorityEnabled: event.target.checked }))}
                  />
                  Priority
                </span>
                <Select
                  value={bulkEditDraft.priority}
                  disabled={!bulkEditDraft.priorityEnabled}
                  options={linePriorityOptions}
                  onChange={(event) => setBulkEditDraft((draft) => ({ ...draft, priority: event.target.value as LineItem['priority'] }))}
                />
              </label>

              <label className="create-pr-bulk-edit__field">
                <span className="create-pr-bulk-edit__field-toggle">
                  <input
                    type="checkbox"
                    checked={bulkEditDraft.requirementDateEnabled}
                    onChange={(event) => setBulkEditDraft((draft) => ({ ...draft, requirementDateEnabled: event.target.checked }))}
                  />
                  Requirement Date
                </span>
                <Input
                  type="date"
                  value={bulkEditDraft.requirementDate}
                  disabled={!bulkEditDraft.requirementDateEnabled}
                  onChange={(event) => setBulkEditDraft((draft) => ({ ...draft, requirementDate: event.target.value }))}
                />
              </label>

              <label className="create-pr-bulk-edit__field create-pr-bulk-edit__field--wide">
                <span className="create-pr-bulk-edit__field-toggle">
                  <input
                    type="checkbox"
                    checked={bulkEditDraft.remarksEnabled}
                    onChange={(event) => setBulkEditDraft((draft) => ({ ...draft, remarksEnabled: event.target.checked }))}
                  />
                  Remarks
                </span>
                <Textarea
                  rows={3}
                  maxLength={500}
                  value={bulkEditDraft.remarks}
                  placeholder="Add remarks... (max 500 characters)"
                  disabled={!bulkEditDraft.remarksEnabled}
                  onChange={(event) => setBulkEditDraft((draft) => ({ ...draft, remarks: event.target.value.slice(0, 500) }))}
                />
              </label>
            </div>

            <div className="create-pr-bulk-edit__footer">
              <button type="button" className="btn btn--outline" onClick={handleCloseBulkEdit}>
                Discard
              </button>
              <button type="button" className="btn btn--primary" onClick={handleApplyBulkEdit}>
                Apply to {getSelectedLineIdsInOrder(bulkEditTarget).length}
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmationDialog
        isOpen={isDiscardDialogOpen}
        title="Discard changes?"
        description="Are you sure you want to discard? All your entered information will be cleared."
        confirmLabel="Yes"
        cancelLabel="No"
        onConfirm={handleDiscardConfirm}
        onClose={handleDiscardClose}
        compactPresentation="bottom-sheet"
      />
      <SideDrawer
        isOpen={isVehicleDetailsDrawerOpen}
        onClose={() => setIsVehicleDetailsDrawerOpen(false)}
        title="Customer 360"
        subtitle={customerProfile.customerName}
        headerMeta={
          isVehicleDetailsDrawerOpen ? (
            <>
              {renderCustomerProfileIdentity()}
              {customerProfile.escalation && renderCustomerProfileEscalationSummary()}
            </>
          ) : undefined
        }
        panelClassName="side-drawer__panel--narrow vehicle-inspection-customer-profile__panel"
        contentClassName="vehicle-inspection-customer-profile__content"
      >
        {isVehicleDetailsDrawerOpen && (
          <>
            {customerProfile.escalation && isEscalationExpanded && renderCustomerProfileEscalationDetail()}
            {renderCustomerProfileTabs()}
            <div
              key={customerProfileTab}
              role="tabpanel"
              id={`customer-profile-panel-${customerProfileTab}`}
              aria-labelledby={`customer-profile-tab-${customerProfileTab}`}
              tabIndex={0}
              className={cn('vehicle-inspection-customer-profile__panel-body', 'vehicle-inspection-customer-profile__tabpanel')}
            >
              {customerProfileTab === 'overview' && renderCustomerProfileOverview()}
              {customerProfileTab === 'contact' && renderCustomerProfileContact()}
              {customerProfileTab === 'vehicles' && renderCustomerProfileVehicles()}
              {customerProfileTab === 'history' && renderCustomerProfileHistory()}
            </div>
          </>
        )}
      </SideDrawer>
      <SideDrawer
        isOpen={isStatusTimelineDrawerOpen}
        onClose={() => setIsStatusTimelineDrawerOpen(false)}
        title="Timeline"
        headerMeta={isStatusTimelineDrawerOpen ? renderStatusTimelineSummary() : undefined}
        panelClassName="side-drawer__panel--narrow"
      >
        {isStatusTimelineDrawerOpen && renderStatusTimeline()}
      </SideDrawer>
      {layoutDialogCopy && (
        <CompactFormDialog
          isOpen={Boolean(layoutDialog)}
          title={layoutDialogCopy.title}
          description={layoutDialogCopy.description}
          label={layoutDialogCopy.label}
          initialValue={layoutDialog?.initialValue ?? ''}
          placeholder={layoutDialogCopy.placeholder}
          saveLabel="Save"
          discardLabel="Discard"
          onSave={handleLayoutDialogSave}
          onClose={() => setLayoutDialog(null)}
        />
      )}
      <SuccessSummaryDialog
        isOpen={isSaveSuccessDialogOpen}
        title="Saved successfully!"
        documentLabel="Vehicle Inspection No"
        documentNumber={requisition.number}
        sectionTitle="Vehicle Inspection Summary"
        items={[
          { label: 'Total line count', value: formatCount(lineItems.length) },
          { label: 'Valid till date', value: requisition.validTillDate ? formatDate(requisition.validTillDate) : '-' },
          { label: 'Priority', value: requisition.priority || '-' },
          { label: 'Total cancelled qty', value: formatCount(totalCancelledQty) },
          { label: 'Total pending qty', value: formatCount(totalPendingQty) },
        ]}
        totalLabel="Total requested qty"
        totalValue={formatCount(totalRequestedQty)}
        primaryActionLabel="Go to homepage"
        onPrimaryAction={handleSaveSuccessPrimaryAction}
        onPrint={handlePrintSummary}
        onShare={handleShareSummary}
        onClose={handleSaveSuccessClose}
      />
      <AmountBreakdownDrawer
        isOpen={isQuantityDrawerOpen}
        title="Vehicle Inspection quantity details"
        subtitle="Review the quantity summary for this Vehicle Inspection."
        mainSectionTitle="Quantity breakdown"
        items={quantityBreakdownItems}
        totalLabel="Total requested qty"
        totalValue={formatCount(totalRequestedQty)}
        note={`This summary is calculated from ${lineItems.length} part line${lineItems.length === 1 ? '' : 's'} in the Part Details grid.`}
        onClose={() => setIsQuantityDrawerOpen(false)}
      />
      <GuidedTour
        isOpen={isCreateTourActive}
        steps={vehicleInspectionCreateTourSteps}
        currentStepIndex={createTourStepIndex}
        onNext={handleCreateTourNext}
        onBack={handleCreateTourBack}
        onSkip={() => setIsCreateTourActive(false)}
      />
      <FormLayoutPreviewOverlay
        isOpen={isLayoutPreviewOpen}
        config={layoutConfig}
        formName="Vehicle Inspection Create"
        fieldLabels={vehicleInspectionFieldLabels}
        fieldValues={vehicleInspectionPreviewValues}
        onClose={() => setIsLayoutPreviewOpen(false)}
        onPublish={handlePublishLayout}
      />
      {printTools.printPreviewOverlay}
    </AppShell>
  );
};

export default CreateVehicleInspection;
