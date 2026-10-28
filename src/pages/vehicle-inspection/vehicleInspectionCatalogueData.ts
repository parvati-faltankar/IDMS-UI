export type VehicleInspectionStatus = 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Cancelled';
export type VehicleInspectionPriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type VehicleInspectionWorkshopStatus = 'Open' | 'In progress' | 'Waiting parts' | 'Ready' | 'Delivered' | 'Cancelled';

export type VehicleInspectionLifecycleStage =
  | 'Open'
  | 'Inward'
  | 'Work in Process'
  | 'Ready for Invoice'
  | 'Invoiced'
  | 'Delivered';

export const VEHICLE_INSPECTION_LIFECYCLE_STAGES: VehicleInspectionLifecycleStage[] = [
  'Open',
  'Inward',
  'Work in Process',
  'Ready for Invoice',
  'Invoiced',
  'Delivered',
];

export interface VehicleInspectionLifecycleSubEvent {
  timestamp: string;
  description: string;
  performedBy?: string;
}

export interface VehicleInspectionLifecycleEntry {
  stage: VehicleInspectionLifecycleStage;
  timestamp: string;
  performedBy?: string;
  subEvents?: VehicleInspectionLifecycleSubEvent[];
}

export interface HexUpdateInfo {
  ecuType: string;
  currentVersion: string;
  nextVersion: string;
  description: string;
}

export type FutureAdviseStatus = 'overdue' | 'upcoming';

export interface FutureAdviseItem {
  id: string;
  status: FutureAdviseStatus;
  title: string;
  dueCriteria: string;
  remainingLabel: string;
  reason: string;
}

export type VehicleInspectionPriorityReason =
  | 'customerWaiting'
  | 'vehicleDown'
  | 'fleetEscalation'
  | 'vipAccount'
  | 'promisedTimeAtRisk'
  | 'comebackRework';

export const VEHICLE_INSPECTION_PRIORITY_REASON_OPTIONS: Array<{ value: VehicleInspectionPriorityReason; label: string }> = [
  { value: 'customerWaiting', label: 'Customer waiting' },
  { value: 'vehicleDown', label: 'Vehicle down' },
  { value: 'fleetEscalation', label: 'Fleet escalation' },
  { value: 'vipAccount', label: 'VIP account' },
  { value: 'promisedTimeAtRisk', label: 'Promised time at risk' },
  { value: 'comebackRework', label: 'Comeback / rework' },
];

export type VehicleInspectionPriorityDelayReason =
  | 'awaitingParts'
  | 'awaitingCustomerApproval'
  | 'awaitingOutsideVendor'
  | 'technicianUnavailable'
  | 'additionalDiagnosisRequired'
  | 'other';

export const VEHICLE_INSPECTION_PRIORITY_DELAY_REASON_OPTIONS: Array<{ value: VehicleInspectionPriorityDelayReason; label: string }> = [
  { value: 'awaitingParts', label: 'Awaiting parts' },
  { value: 'awaitingCustomerApproval', label: 'Awaiting customer approval' },
  { value: 'awaitingOutsideVendor', label: 'Awaiting outside vendor / labour' },
  { value: 'technicianUnavailable', label: 'Technician unavailable' },
  { value: 'additionalDiagnosisRequired', label: 'Additional diagnosis required' },
  { value: 'other', label: 'Other' },
];

export type VasIconKey = 'shield' | 'truck' | 'wrench';

export interface VasRenewalItem {
  id: string;
  icon: VasIconKey;
  name: string;
  description: string;
  price: string;
  expiryDate: string;
}

export interface VasOfferItem {
  id: string;
  icon: VasIconKey;
  name: string;
  description: string;
  coveragePercent: number;
  startingPrice: string;
}

export interface VasActiveContractItem {
  id: string;
  icon: VasIconKey;
  name: string;
  description: string;
  validity: string;
  price: string;
}

export interface VehicleInspectionLinePreview {
  productCode: string;
  productName: string;
  description: string;
  uom: string;
  priority: VehicleInspectionPriority;
  requirementDate: string;
  requestedQty: string;
  orderedQty: string;
  cancelledQty: string;
  pendingQty: string;
  status: 'Open' | 'Partially Cancelled' | 'Partially Ordered' | 'Fully Ordered' | 'Cancelled';
  cancellationReason: string;
  remarks: string;
}

export interface VehicleInspectionDocument {
  id: string;
  number: string;
  title: string;
  documentDateTime: string;
  supplierName: string;
  supplierContact: string;
  supplierGstin?: string;
  requesterName: string;
  requesterEmail: string;
  department: string;
  branch: string;
  legalEntity: string;
  costCenter: string;
  requirementDate: string;
  validTillDate: string;
  priority: VehicleInspectionPriority;
  status: VehicleInspectionStatus;
  currency: string;
  totalAmount?: string;
  lineCount: number;
  spendCategory: string;
  contractReference: string;
  budgetCode: string;
  notes: string;
  vehicleRegistration?: string;
  vehicleModel?: string;
  customerName?: string;
  jobType?: string;
  odometerReading?: number;
  serviceBay?: string;
  serviceAdvisor?: string;
  openedAt?: string;
  workshopStatus?: VehicleInspectionWorkshopStatus;
  approvalRequestedAt?: string;
  recallCampaignReference?: string;
  repeatVisitVehicleInspectionNumber?: string;
  hexUpdateInfo?: HexUpdateInfo;
  futureAdvise?: FutureAdviseItem[];
  promisedAt?: string;
  lifecycleTimeline?: VehicleInspectionLifecycleEntry[];
  priorityFlaggedAt?: string;
  priorityReason?: VehicleInspectionPriorityReason;
  priorityDelayReason?: VehicleInspectionPriorityDelayReason;
  vasRenewals?: VasRenewalItem[];
  vasOffers?: VasOfferItem[];
  vasActiveContracts?: VasActiveContractItem[];
  recallDeclineReasons?: Record<string, string>;
  productLines: VehicleInspectionLinePreview[];
}

export const vehicleInspectionDocuments: VehicleInspectionDocument[] = [
  {
    id: 'jc-1001',
    number: 'VI-2025-00847',
    title: 'Industrial Components & Hardware - Q1 2025',
    documentDateTime: '2025-02-06T10:15:00',
    supplierName: 'Techsupply Corp',
    supplierContact: 'john.smith@techsupply.com',
    supplierGstin: '27AAACT1111A1Z1',
    requesterName: 'Alex Kumar',
    requesterEmail: 'alex.kumar@excellonsoft.com',
    department: 'Manufacturing',
    branch: 'Head Office',
    legalEntity: 'Global Operations Inc.',
    costCenter: 'CC-2025-001',
    requirementDate: '2025-03-15',
    validTillDate: '2025-03-31',
    priority: 'High',
    status: 'Draft',
    currency: 'USD',
    totalAmount: '5150.00',
    lineCount: 2,
    spendCategory: 'Direct Materials',
    contractReference: 'CONTR-2024-001',
    budgetCode: 'BUDGET-MFG-Q1',
    notes: 'Bulk procurement for planned manufacturing output ramp-up.',
    vehicleRegistration: 'MH 14 CD 5678',
    vehicleModel: 'Harrier XZ+',
    customerName: 'Rajesh Kumar',
    jobType: 'Running repair',
    odometerReading: 61240,
    serviceBay: 'Bay 3',
    serviceAdvisor: 'M. Pawar',
    openedAt: '2025-02-06T10:15:00',
    workshopStatus: 'Delivered',
    repeatVisitVehicleInspectionNumber: 'VI-26-03918',
    lifecycleTimeline: [
      { stage: 'Open', timestamp: new Date(Date.now() - 1968 * 60 * 1000).toISOString() },
      {
        stage: 'Inward',
        timestamp: new Date(Date.now() - 1962 * 60 * 1000).toISOString(),
        performedBy: 'M. Pawar',
        subEvents: [
          {
            timestamp: new Date(Date.now() - 1960 * 60 * 1000).toISOString(),
            description: 'Technician assigned — Technician: R. Naik',
            performedBy: 'M. Pawar',
          },
          {
            timestamp: new Date(Date.now() - 1941 * 60 * 1000).toISOString(),
            description: 'Estimate approved — SMS reply from 98211 45678',
            performedBy: 'Rajesh Kumar',
          },
        ],
      },
      {
        stage: 'Work in Process',
        timestamp: new Date(Date.now() - 1940 * 60 * 1000).toISOString(),
        performedBy: 'M. Pawar',
        subEvents: [
          {
            timestamp: new Date(Date.now() - 1920 * 60 * 1000).toISOString(),
            description: 'Final inspector assigned — Final inspector: M. Pawar',
            performedBy: 'M. Pawar',
          },
          {
            timestamp: new Date(Date.now() - 435 * 60 * 1000).toISOString(),
            description: 'Final inspection passed',
            performedBy: 'M. Pawar',
          },
        ],
      },
      {
        stage: 'Ready for Invoice',
        timestamp: new Date(Date.now() - 390 * 60 * 1000).toISOString(),
        performedBy: 'M. Pawar',
        subEvents: [
          {
            timestamp: new Date(Date.now() - 376 * 60 * 1000).toISOString(),
            description: 'Invoice generated — Invoice INV-26-03298 generated',
            performedBy: 'M. Pawar',
          },
        ],
      },
      {
        stage: 'Invoiced',
        timestamp: new Date(Date.now() - 375 * 60 * 1000).toISOString(),
        performedBy: 'M. Pawar',
        subEvents: [
          {
            timestamp: new Date(Date.now() - 121 * 60 * 1000).toISOString(),
            description: 'Delivered — Handed over to Rajesh Kumar',
            performedBy: 'M. Pawar',
          },
        ],
      },
      {
        stage: 'Delivered',
        timestamp: new Date(Date.now() - 120 * 60 * 1000).toISOString(),
        performedBy: 'M. Pawar',
      },
    ],
    productLines: [
      {
        productCode: 'P-1001',
        productName: 'Industrial Bearing Assembly',
        description: 'Precision grade bearing assembly for conveyor equipment',
        uom: 'Unit',
        priority: 'High',
        requirementDate: '2025-03-15',
        requestedQty: '150.00',
        orderedQty: '0.00',
        cancelledQty: '0.00',
        pendingQty: '150.00',
        status: 'Open',
        cancellationReason: '',
        remarks: 'Premium quality, OEM certified',
      },
      {
        productCode: 'P-1002',
        productName: 'Stainless Steel Fasteners Kit',
        description: 'Fasteners kit covering M10 to M20 sizes',
        uom: 'Box',
        priority: 'Medium',
        requirementDate: '2025-03-10',
        requestedQty: '5000.00',
        orderedQty: '0.00',
        cancelledQty: '250.00',
        pendingQty: '4750.00',
        status: 'Partially Cancelled',
        cancellationReason: 'Demand Reduced',
        remarks: 'ISO 16130:2 certified',
      },
    ],
  },
  {
    id: 'jc-1002',
    number: 'VI-2025-00821',
    title: 'Hydraulic Seal Kits for Shutdown Window',
    documentDateTime: '2025-02-04T14:40:00',
    supplierName: 'Apex Industries',
    supplierContact: 'sales@apexindustries.com',
    supplierGstin: '27AAAAP2222A1Z2',
    requesterName: 'Neha Sharma',
    requesterEmail: 'neha.sharma@excellonsoft.com',
    department: 'Operations',
    branch: 'North Hub',
    legalEntity: 'North Industrial Services',
    costCenter: 'CC-OPS-118',
    requirementDate: '2025-03-10',
    validTillDate: '2025-03-24',
    priority: 'Critical',
    status: 'Pending Approval',
    currency: 'USD',
    totalAmount: '42800.00',
    lineCount: 12,
    spendCategory: 'Shutdown Maintenance',
    contractReference: 'CONTR-2024-114',
    budgetCode: 'BUDGET-OPS-SHUT',
    notes: 'Required before the planned shutdown maintenance begins.',
    vehicleRegistration: 'MH 12 KT 9081',
    vehicleModel: 'Nexon EV Max',
    customerName: 'Neha Sharma',
    jobType: 'Scheduled service',
    odometerReading: 24580,
    serviceBay: 'Bay 1',
    serviceAdvisor: 'S. Kulkarni',
    openedAt: '2025-02-04T14:40:00',
    workshopStatus: 'Waiting parts',
    approvalRequestedAt: new Date(Date.now() - (3 * 60 + 20) * 60 * 1000).toISOString(),
    recallCampaignReference: 'R-2026-014',
    repeatVisitVehicleInspectionNumber: 'VI-26-03918',
    hexUpdateInfo: {
      ecuType: 'EMS (Engine Management System)',
      currentVersion: 'v2.14',
      nextVersion: 'v2.18',
      description:
        'This firmware update corrects an emissions calibration fault in EMS output logging. Flash the ECU using the procedure below before returning the vehicle.',
    },
    vasRenewals: [
      {
        id: 'vas-insurance',
        icon: 'shield',
        name: 'Insurance',
        description: 'Customer pays full repair cost out-of-pocket on the next claim.',
        price: '₹6,499/yr',
        expiryDate: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
      },
      {
        id: 'vas-roadside-assistance',
        icon: 'truck',
        name: 'Roadside assistance',
        description: 'No breakdown or towing cover after expiry.',
        price: '₹999/yr',
        expiryDate: new Date(Date.now() + 18 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ],
    vasOffers: [
      {
        id: 'vas-extended-warranty-amc',
        icon: 'wrench',
        name: 'Extended warranty / AMC',
        description: 'Covers labour and OEM parts for 2 years after standard warranty ends.',
        coveragePercent: 0.82,
        startingPrice: '₹4,999/yr',
      },
    ],
    vasActiveContracts: [
      {
        id: 'vas-battery-motor-warranty',
        icon: 'shield',
        name: 'Battery & Motor Warranty',
        description: 'Covers battery pack and motor against capacity loss and manufacturing defects.',
        validity: 'Valid till 4 Feb 2033 or 1,60,000 km',
        price: 'Included with vehicle purchase',
      },
    ],
    futureAdvise: [
      {
        id: 'advise-brake-fluid',
        status: 'overdue',
        title: 'Brake fluid change',
        dueCriteria: 'Due at 24,000 km or by 15 Jul 2026, whichever comes first',
        remainingLabel: '580 km overdue · 19 days overdue',
        reason: 'Moisture content in brake fluid measured above safe threshold at last inspection.',
      },
      {
        id: 'advise-tyre-rotation',
        status: 'upcoming',
        title: 'Tyre rotation',
        dueCriteria: 'Due at 26,000 km or by 20 Sep 2026, whichever comes first',
        remainingLabel: '1,420 km remaining · 48 days remaining',
        reason: 'Even wear check recommended per periodic maintenance schedule.',
      },
      {
        id: 'advise-cabin-air-filter',
        status: 'upcoming',
        title: 'Cabin air filter replacement',
        dueCriteria: 'Due at 28,000 km or by 10 Nov 2026, whichever comes first',
        remainingLabel: '3,420 km remaining · 99 days remaining',
        reason: 'Reduced airflow noticed at last service, filter nearing end of service life.',
      },
      {
        id: 'advise-12v-battery',
        status: 'upcoming',
        title: '12V battery health check',
        dueCriteria: 'Due at 30,000 km or by 15 Dec 2026, whichever comes first',
        remainingLabel: '5,420 km remaining · 134 days remaining',
        reason: 'Auxiliary battery approaching manufacturer-recommended health check interval.',
      },
    ],
    promisedAt: new Date(Date.now() - 28 * 60 * 1000).toISOString(),
    lifecycleTimeline: [
      { stage: 'Open', timestamp: new Date(Date.now() - 1740 * 60 * 1000).toISOString() },
      {
        stage: 'Inward',
        timestamp: new Date(Date.now() - 1680 * 60 * 1000).toISOString(),
        performedBy: 'S. Kulkarni',
        subEvents: [
          {
            timestamp: new Date(Date.now() - 1600 * 60 * 1000).toISOString(),
            description: 'Estimate shared with customer',
            performedBy: 'S. Kulkarni',
          },
          {
            timestamp: new Date(Date.now() - 1550 * 60 * 1000).toISOString(),
            description: 'Estimate approved — SMS reply from customer',
            performedBy: 'Neha Sharma',
          },
        ],
      },
      {
        stage: 'Work in Process',
        timestamp: new Date(Date.now() - 1440 * 60 * 1000).toISOString(),
        performedBy: 'S. Kulkarni',
        subEvents: [
          {
            timestamp: new Date(Date.now() - 1200 * 60 * 1000).toISOString(),
            description: 'Parts backorder flagged — awaiting supplier stock',
            performedBy: 'S. Kulkarni',
          },
        ],
      },
    ],
    productLines: [
      {
        productCode: 'P-1003',
        productName: 'Hydraulic Seal Pack',
        description: 'High-pressure seal pack for maintenance shutdowns',
        uom: 'Pack',
        priority: 'Critical',
        requirementDate: '2025-03-10',
        requestedQty: '36.00',
        orderedQty: '12.00',
        cancelledQty: '0.00',
        pendingQty: '24.00',
        status: 'Partially Ordered',
        cancellationReason: '',
        remarks: 'For shutdown maintenance window',
      },
      {
        productCode: 'P-1002',
        productName: 'Stainless Steel Fasteners Kit',
        description: 'Fasteners kit covering M10 to M20 sizes',
        uom: 'Box',
        priority: 'High',
        requirementDate: '2025-03-10',
        requestedQty: '18.00',
        orderedQty: '0.00',
        cancelledQty: '0.00',
        pendingQty: '18.00',
        status: 'Open',
        cancellationReason: '',
        remarks: 'Backup kit for shutdown scope',
      },
    ],
  },
  {
    id: 'jc-1003',
    number: 'VI-2025-00798',
    title: 'Fastener Restock for Plant Maintenance',
    documentDateTime: '2025-01-30T09:05:00',
    supplierName: 'Global Supplies Ltd',
    supplierContact: 'service@globalsupplies.com',
    supplierGstin: '27AAAAG3333A1Z3',
    requesterName: 'Rohit Menon',
    requesterEmail: 'rohit.menon@excellonsoft.com',
    department: 'Engineering',
    branch: 'South Hub',
    legalEntity: 'South Engineering Services',
    costCenter: 'CC-ENG-032',
    requirementDate: '2025-02-28',
    validTillDate: '2025-03-08',
    priority: 'Medium',
    status: 'Approved',
    currency: 'USD',
    totalAmount: '9600.00',
    lineCount: 8,
    spendCategory: 'Indirect Materials',
    contractReference: 'CONTR-2023-992',
    budgetCode: 'BUDGET-ENG-MRO',
    notes: 'Routine replenishment for ongoing plant maintenance activities.',
    vehicleRegistration: 'KA 05 MQ 7742',
    vehicleModel: 'Safari Adventure',
    customerName: 'Rohit Menon',
    jobType: 'Diagnosis',
    odometerReading: 88420,
    serviceBay: 'Bay 5',
    serviceAdvisor: 'A. Singh',
    openedAt: '2025-01-30T09:05:00',
    workshopStatus: 'Ready',
    lifecycleTimeline: [
      { stage: 'Open', timestamp: new Date(Date.now() - 4560 * 60 * 1000).toISOString() },
      {
        stage: 'Inward',
        timestamp: new Date(Date.now() - 4500 * 60 * 1000).toISOString(),
        performedBy: 'A. Singh',
        subEvents: [
          {
            timestamp: new Date(Date.now() - 4440 * 60 * 1000).toISOString(),
            description: 'Technician assigned — Technician: K. Bhosale',
            performedBy: 'A. Singh',
          },
        ],
      },
      {
        stage: 'Work in Process',
        timestamp: new Date(Date.now() - 4320 * 60 * 1000).toISOString(),
        performedBy: 'A. Singh',
        subEvents: [
          {
            timestamp: new Date(Date.now() - 2880 * 60 * 1000).toISOString(),
            description: 'Final inspector assigned — Final inspector: A. Singh',
            performedBy: 'A. Singh',
          },
        ],
      },
      {
        stage: 'Ready for Invoice',
        timestamp: new Date(Date.now() - 360 * 60 * 1000).toISOString(),
        performedBy: 'A. Singh',
      },
    ],
    productLines: [
      {
        productCode: 'P-1002',
        productName: 'Stainless Steel Fasteners Kit',
        description: 'Fasteners kit covering M10 to M20 sizes',
        uom: 'Box',
        priority: 'Medium',
        requirementDate: '2025-02-28',
        requestedQty: '40.00',
        orderedQty: '40.00',
        cancelledQty: '0.00',
        pendingQty: '0.00',
        status: 'Fully Ordered',
        cancellationReason: '',
        remarks: 'Approved for planned maintenance cycle',
      },
    ],
  },
  {
    id: 'jc-1004',
    number: 'VI-2025-00774',
    title: 'Safety Consumables and PPE Replenishment',
    documentDateTime: '2025-01-24T16:20:00',
    supplierName: 'SafeWorks Trading',
    supplierContact: 'support@safeworks.com',
    supplierGstin: '27AAACS4444A1Z4',
    requesterName: 'Priya Nair',
    requesterEmail: 'priya.nair@excellonsoft.com',
    department: 'Operations',
    branch: 'East Depot',
    legalEntity: 'East Warehouse Operations',
    costCenter: 'CC-EHS-204',
    requirementDate: '2025-02-21',
    validTillDate: '2025-02-27',
    priority: 'Low',
    status: 'Rejected',
    currency: 'USD',
    totalAmount: '1250.00',
    lineCount: 5,
    spendCategory: 'Safety & Compliance',
    contractReference: 'CONTR-2024-217',
    budgetCode: 'BUDGET-EHS-Q1',
    notes: 'Restock request for safety consumables across the depot.',
    vehicleRegistration: 'GJ 01 RL 3099',
    vehicleModel: 'Punch Accomplished',
    customerName: 'Priya Nair',
    jobType: 'Body repair',
    odometerReading: 31200,
    serviceBay: 'Bay 2',
    serviceAdvisor: 'P. Mehta',
    openedAt: '2025-01-24T16:20:00',
    workshopStatus: 'Cancelled',
    priorityFlaggedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    priorityReason: 'vipAccount',
    productLines: [
      {
        productCode: 'P-1002',
        productName: 'Stainless Steel Fasteners Kit',
        description: 'Fasteners kit covering M10 to M20 sizes',
        uom: 'Unit',
        priority: 'Low',
        requirementDate: '2025-02-21',
        requestedQty: '10.00',
        orderedQty: '0.00',
        cancelledQty: '10.00',
        pendingQty: '0.00',
        status: 'Cancelled',
        cancellationReason: 'Requirement Withdrawn',
        remarks: 'Replaced by alternate sourcing plan',
      },
    ],
  },
  {
    id: 'jc-1005',
    number: 'VI-2025-00742',
    title: 'Conveyor Belt Spare Assemblies',
    documentDateTime: '2025-01-18T11:50:00',
    supplierName: 'MotionCore Systems',
    supplierContact: 'orders@motioncore.com',
    supplierGstin: '27AAACM5555A1Z5',
    requesterName: 'Arjun Patel',
    requesterEmail: 'arjun.patel@excellonsoft.com',
    department: 'Manufacturing',
    branch: 'Head Office',
    legalEntity: 'Global Operations Inc.',
    costCenter: 'CC-MFG-402',
    requirementDate: '2025-02-18',
    validTillDate: '2025-02-26',
    priority: 'High',
    status: 'Pending Approval',
    currency: 'USD',
    totalAmount: '31200.00',
    lineCount: 21,
    spendCategory: 'Direct Materials',
    contractReference: 'CONTR-2024-145',
    budgetCode: 'BUDGET-MFG-SPARES',
    notes: 'Urgent replenishment to protect assembly line uptime.',
    vehicleRegistration: 'DL 8C AX 2210',
    vehicleModel: 'Altroz XZ+',
    customerName: 'Arjun Patel',
    jobType: 'Breakdown repair',
    odometerReading: 105860,
    serviceBay: 'Bay 4',
    serviceAdvisor: 'D. Rao',
    openedAt: '2025-01-18T11:50:00',
    workshopStatus: 'Open',
    approvalRequestedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    promisedAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    lifecycleTimeline: [
      { stage: 'Open', timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(), performedBy: 'D. Rao' },
    ],
    priorityFlaggedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    priorityReason: 'vehicleDown',
    productLines: [
      {
        productCode: 'P-1001',
        productName: 'Industrial Bearing Assembly',
        description: 'Precision grade bearing assembly for conveyor equipment',
        uom: 'Set',
        priority: 'High',
        requirementDate: '2025-02-18',
        requestedQty: '24.00',
        orderedQty: '8.00',
        cancelledQty: '0.00',
        pendingQty: '16.00',
        status: 'Partially Ordered',
        cancellationReason: '',
        remarks: 'Critical spare for main line conveyor',
      },
      {
        productCode: 'P-1003',
        productName: 'Hydraulic Seal Pack',
        description: 'High-pressure seal pack for maintenance shutdowns',
        uom: 'Unit',
        priority: 'High',
        requirementDate: '2025-02-18',
        requestedQty: '12.00',
        orderedQty: '0.00',
        cancelledQty: '0.00',
        pendingQty: '12.00',
        status: 'Open',
        cancellationReason: '',
        remarks: 'Needed to support spare assembly installation',
      },
    ],
  },
];

function shiftIsoDateTime(source: string, offsetDays: number): string {
  const date = new Date(source);
  date.setDate(date.getDate() - offsetDays);
  return date.toISOString().slice(0, 19);
}

function shiftIsoDate(source: string, offsetDays: number): string {
  const date = new Date(source);
  date.setDate(date.getDate() - offsetDays);
  return date.toISOString().slice(0, 10);
}

const generatedVehicleProfiles = [
  { registration: 'MH 14 CD 5678', model: 'Harrier XZ+', customer: 'Rajesh Kumar' },
  { registration: 'MH 12 KT 9081', model: 'Nexon EV Max', customer: 'Neha Sharma' },
  { registration: 'KA 05 MQ 7742', model: 'Safari Adventure', customer: 'Rohit Menon' },
  { registration: 'GJ 01 RL 3099', model: 'Punch Accomplished', customer: 'Priya Nair' },
  { registration: 'DL 8C AX 2210', model: 'Altroz XZ+', customer: 'Arjun Patel' },
  { registration: 'TN 09 BR 4451', model: 'Tiago NRG', customer: 'Karthik Raman' },
  { registration: 'RJ 14 PX 7788', model: 'Tigor XZ+', customer: 'Meera Bansal' },
  { registration: 'UP 16 CQ 9024', model: 'Nexon XZA+', customer: 'Amit Verma' },
];

const generatedJobTypes = ['Running repair', 'Scheduled service', 'Diagnosis', 'Body repair', 'Breakdown repair'];
const generatedServiceBays = ['Bay 1', 'Bay 2', 'Bay 3', 'Bay 4', 'Bay 5', 'Express Bay'];
const generatedServiceAdvisors = ['M. Pawar', 'S. Kulkarni', 'A. Singh', 'P. Mehta', 'D. Rao', 'R. Iyer'];
const generatedWorkshopStatuses: VehicleInspectionWorkshopStatus[] = ['Open', 'In progress', 'Waiting parts', 'Ready', 'Delivered', 'Cancelled'];
export const extendedVehicleInspectionDocuments: VehicleInspectionDocument[] = [
  ...vehicleInspectionDocuments,
  ...Array.from({ length: 100 }, (_, index) => {
    const template = vehicleInspectionDocuments[index % vehicleInspectionDocuments.length];
    const sequence = index + 1;
    const suffix = String(9000 + sequence).padStart(5, '0');
    const statusRotation: VehicleInspectionStatus[] = ['Draft', 'Pending Approval', 'Approved', 'Rejected', 'Cancelled'];
    const priorityRotation: VehicleInspectionPriority[] = ['Low', 'Medium', 'High', 'Critical'];
    const status = statusRotation[index % statusRotation.length];
    const priority = priorityRotation[index % priorityRotation.length];
    const vehicleProfile = generatedVehicleProfiles[index % generatedVehicleProfiles.length];

    return {
      ...template,
      id: `generated-jc-${sequence}`,
      number: `VI-2025-${suffix}`,
      title: `${template.title} Batch ${sequence}`,
      documentDateTime: shiftIsoDateTime(template.documentDateTime, sequence),
      requirementDate: shiftIsoDate(template.requirementDate, sequence),
      validTillDate: shiftIsoDate(template.validTillDate, Math.max(sequence - 3, 0)),
      status,
      priority,
      vehicleRegistration: vehicleProfile.registration,
      vehicleModel: vehicleProfile.model,
      customerName: vehicleProfile.customer,
      jobType: generatedJobTypes[index % generatedJobTypes.length],
      odometerReading: (template.odometerReading ?? 18000) + sequence * 175,
      serviceBay: generatedServiceBays[index % generatedServiceBays.length],
      serviceAdvisor: generatedServiceAdvisors[index % generatedServiceAdvisors.length],
      openedAt: shiftIsoDateTime(template.openedAt ?? template.documentDateTime, sequence),
      workshopStatus: status === 'Cancelled'
        ? 'Cancelled'
        : generatedWorkshopStatuses[index % (generatedWorkshopStatuses.length - 1)],
      notes: `${template.notes} Auto-generated catalogue record ${sequence}.`,
      productLines: template.productLines.map((line, lineIndex) => ({
        ...line,
        priority,
        requirementDate: shiftIsoDate(line.requirementDate, sequence + lineIndex),
      })),
      lineCount: template.productLines.length,
    };
  }),
];

export function getVehicleInspectionById(id: string | null | undefined): VehicleInspectionDocument | null {
  if (!id) {
    return null;
  }

  return extendedVehicleInspectionDocuments.find((document) => document.id === id) ?? null;
}
