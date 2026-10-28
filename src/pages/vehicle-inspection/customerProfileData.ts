import type { VehicleInspectionIntakeVehicle } from './vehicleInspectionIntakeData';
import { formatDate } from '../../utils/dateFormat';

// ============================================================================
// TYPES
// ============================================================================

export type CustomerLoyaltyTier = 'Silver' | 'Gold' | 'Platinum';
export type CustomerNumberConsent = 'allowed' | 'dnd-registered' | 'unknown';

export type CustomerVerificationState =
  | { state: 'verified'; verifiedOn: string }
  | { state: 'unverified' }
  | { state: 'failed'; note: string; failedOn: string };

export type RelationshipHealthLabel = 'Detractor' | 'Passive' | 'Promoter';

export interface CustomerPhone {
  number: string;
  label: 'Primary' | 'Alternate';
  verification: CustomerVerificationState;
  consent: CustomerNumberConsent;
  consentGuidance?: string;
}

export interface CustomerEmail {
  address: string;
  verification: CustomerVerificationState;
}

export interface CustomerProfileContact {
  phones: CustomerPhone[];
  email: CustomerEmail | null;
  billingAddress: string | null;
  preferredLanguage: string | null;
}

export interface CustomerEscalation {
  id: string;
  subject: string;
  reason: string;
  raisedOn: string;
  lastContactedOn: string | null;
  assignedTo: string;
  stage: string;
  amountInDispute: number | null;
  currency: string;
}

export interface CustomerSurveyResponse {
  date: string;
  score: number;
  quote: string;
}

export type CustomerRelationshipHealth =
  | { state: 'no-surveys'; note: string }
  | {
      state: 'low-confidence' | 'established';
      score: number;
      label: RelationshipHealthLabel;
      sampleSize: number;
      caveat?: string;
      lastSurvey: CustomerSurveyResponse | null;
    };

export interface CustomerVehicleServiceDue {
  label: string;
  dueOdometer: number;
  estimateLabel: string | null;
}

export type CoverageTone = 'active' | 'expiring-soon' | 'expired' | 'not-covered';

export interface CoverageState {
  tone: CoverageTone;
  label: string;
  expiryDate: string | null;
}

export interface CustomerProfileVehicle
  extends Pick<
      VehicleInspectionIntakeVehicle,
      'id' | 'registrationNumber' | 'model' | 'odometer' | 'lastServiceDate' | 'warrantyStatus' | 'vin' | 'engineNumber'
    >,
    Partial<Pick<VehicleInspectionIntakeVehicle, 'variant' | 'color' | 'year' | 'fuel' | 'amcStatus' | 'insuranceValidTill'>> {
  isCurrentVisit: boolean;
  serviceDue: CustomerVehicleServiceDue | null;
  overdueAmount: number | null;
  warrantyExpiryDate: string | null;
  amcExpiryDate: string | null;
}

export interface UpsellOpportunity {
  id: string;
  vehicleReg: string;
  tone: 'warn' | 'danger';
  message: string;
}

export interface RepeatVisitMatch {
  matchedComplaint: {
    description: string;
    code: string | null;
    matchedOn: 'code' | 'description';
  };
  previousVehicleInspectionNumber: string;
  previousVisitDate: string;
  dealerName: string;
  dealerCode: string;
  isSameDealer: boolean;
  advisorName: string;
  advisorPhone: string;
  odometerThen: number;
}

export type RepeatVisitInfo =
  | { state: 'matched'; match: RepeatVisitMatch }
  | { state: 'unmatched'; previousVehicleInspectionNumber: string };

export type RecallSeverity = 'safety-critical' | 'compliance';
export type RecallPartAction = 'mandatory-replacement' | 'check-correct-with-replacement' | 'check-correct-no-replacement';

export interface RecallPart {
  id: string;
  name: string;
  partNumber: string;
  qty: number;
  action: RecallPartAction;
}

export interface RecallLabourItem {
  id: string;
  name: string;
  code: string;
  hours: number;
}

export type VehicleRecall =
  | {
      state: 'known';
      id: string;
      code: string;
      name: string;
      severity: RecallSeverity;
      issuedOn: string;
      description: string;
      parts: RecallPart[];
      labour: RecallLabourItem[];
    }
  | { state: 'unknown'; id: string; code: string };

export interface CustomerVisit {
  vehicleInspectionNumber: string;
  vehicleId: string;
  date: string;
  serviceType: string;
  location: string;
  odometer: number | null;
  complaints: string[];
  workDone: string[];
  advisor: string | null;
  totalAmount: number | null;
  currency: string;
  isCurrentVisit?: boolean;
}

export interface CustomerProfile {
  id: string;
  customerName: string;
  loyaltyTier?: CustomerLoyaltyTier;
  customerSince: string | null;
  totalVisitCount: number | null;
  usualAdvisor: string | null;
  escalation: CustomerEscalation | null;
  health: CustomerRelationshipHealth;
  contact: CustomerProfileContact;
  vehicles: CustomerProfileVehicle[];
  visits: CustomerVisit[];
  isSeeded: boolean;
}

export interface AdvisorContinuity {
  todaysAdvisor: string;
  usualAdvisor: string;
  isSameAdvisor: boolean;
}

export interface VehicleStatusPresentation {
  line: string;
  tone: 'ok' | 'due' | 'overdue';
}

/** Structural input — VehicleInspectionData (local to CreateVehicleInspection.tsx) satisfies this without needing to be exported. */
export interface CustomerProfileSourceVehicleInspection {
  number?: string;
  documentDate?: string;
  customerName?: string;
  vehicleRegistration?: string;
  vehicleModel?: string;
  vehicleMobileNumber?: string;
  odometerReading?: number;
  serviceType?: string;
  serviceAdvisorAssigned?: string;
  repeatVisitVehicleInspectionNumber?: string;
  recallCampaignReference?: string;
}

// ============================================================================
// HELPERS
// ============================================================================

export function normaliseRegistration(registration: string | null | undefined): string {
  return (registration ?? '').trim().toUpperCase().replace(/\s+/g, ' ');
}

export function getRelationshipHealthLabel(score: number): RelationshipHealthLabel {
  if (score <= 4) {
    return 'Detractor';
  }
  if (score <= 7) {
    return 'Passive';
  }
  return 'Promoter';
}

export function getAdvisorContinuity(
  profile: CustomerProfile,
  todaysAdvisor: string | undefined
): AdvisorContinuity | null {
  if (!profile.usualAdvisor || !todaysAdvisor) {
    return null;
  }

  return {
    todaysAdvisor,
    usualAdvisor: profile.usualAdvisor,
    isSameAdvisor: todaysAdvisor.trim().toLowerCase() === profile.usualAdvisor.trim().toLowerCase(),
  };
}

export function formatCustomerProfileAmount(amount: number, currency: string): string {
  const formatted = amount.toLocaleString('en-IN');
  return currency === 'INR' ? `₹${formatted}` : `${currency} ${formatted}`;
}

export function getVehicleStatusPresentation(vehicle: CustomerProfileVehicle): VehicleStatusPresentation {
  if (vehicle.overdueAmount != null && vehicle.overdueAmount > 0) {
    return {
      line: `Overdue balance — ${formatCustomerProfileAmount(vehicle.overdueAmount, 'INR')}`,
      tone: 'overdue',
    };
  }

  if (vehicle.serviceDue) {
    const remainingKm = vehicle.serviceDue.dueOdometer - vehicle.odometer;
    if (remainingKm <= 0) {
      return {
        line: `${vehicle.serviceDue.label} — ${Math.abs(remainingKm).toLocaleString('en-IN')} km overdue`,
        tone: 'overdue',
      };
    }

    const estimate = vehicle.serviceDue.estimateLabel ? `, ${vehicle.serviceDue.estimateLabel}` : '';
    return {
      line: `Due — ${vehicle.serviceDue.label} (${remainingKm.toLocaleString('en-IN')} km${estimate})`,
      tone: 'due',
    };
  }

  return { line: 'No service due', tone: 'ok' };
}

const COVERAGE_EXPIRING_SOON_WINDOW_DAYS = 45;

export function getCoverageState(expiryDateIso: string | null | undefined, now: Date = new Date()): CoverageState {
  if (!expiryDateIso) {
    return { tone: 'not-covered', label: 'Not covered', expiryDate: null };
  }

  const expiry = new Date(expiryDateIso);
  const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
  const formattedDate = formatDate(expiryDateIso);

  if (diffDays < 0) {
    return { tone: 'expired', label: `Expired ${formattedDate}`, expiryDate: expiryDateIso };
  }

  if (diffDays <= COVERAGE_EXPIRING_SOON_WINDOW_DAYS) {
    return {
      tone: 'expiring-soon',
      label: `Expires in ${diffDays} day${diffDays === 1 ? '' : 's'} (${formattedDate})`,
      expiryDate: expiryDateIso,
    };
  }

  return { tone: 'active', label: `Active till ${formattedDate}`, expiryDate: expiryDateIso };
}

export function getUpsellOpportunities(profile: CustomerProfile): UpsellOpportunity[] {
  if (!profile.isSeeded) {
    return [];
  }

  const opportunities: UpsellOpportunity[] = [];

  profile.vehicles.forEach((vehicle) => {
    const warranty = getCoverageState(vehicle.warrantyExpiryDate);
    const amc = getCoverageState(vehicle.amcExpiryDate);
    const insurance = getCoverageState(vehicle.insuranceValidTill ?? null);

    if (amc.tone === 'not-covered') {
      opportunities.push({
        id: `${vehicle.id}-amc-none`,
        vehicleReg: vehicle.registrationNumber,
        tone: 'warn',
        message: 'has no active AMC — pitch a new AMC plan.',
      });
    } else if (amc.tone === 'expiring-soon') {
      opportunities.push({
        id: `${vehicle.id}-amc-soon`,
        vehicleReg: vehicle.registrationNumber,
        tone: 'warn',
        message: `AMC ${amc.label.toLowerCase()} — offer renewal before it lapses.`,
      });
    } else if (amc.tone === 'expired') {
      opportunities.push({
        id: `${vehicle.id}-amc-expired`,
        vehicleReg: vehicle.registrationNumber,
        tone: 'danger',
        message: `AMC ${amc.label.toLowerCase()} — pitch a fresh AMC plan.`,
      });
    }

    if (insurance.tone === 'not-covered') {
      opportunities.push({
        id: `${vehicle.id}-insurance-none`,
        vehicleReg: vehicle.registrationNumber,
        tone: 'warn',
        message: 'has no insurance on file — confirm renewal status with the customer.',
      });
    } else if (insurance.tone === 'expiring-soon') {
      opportunities.push({
        id: `${vehicle.id}-insurance-soon`,
        vehicleReg: vehicle.registrationNumber,
        tone: 'warn',
        message: `Insurance ${insurance.label.toLowerCase()} — offer renewal assistance.`,
      });
    } else if (insurance.tone === 'expired') {
      opportunities.push({
        id: `${vehicle.id}-insurance-expired`,
        vehicleReg: vehicle.registrationNumber,
        tone: 'danger',
        message: `Insurance ${insurance.label.toLowerCase()} — customer is driving uninsured.`,
      });
    }

    if (warranty.tone === 'expired') {
      opportunities.push({
        id: `${vehicle.id}-warranty-expired`,
        vehicleReg: vehicle.registrationNumber,
        tone: 'warn',
        message: `Out of warranty — discuss an extended warranty or paid service plan.`,
      });
    }
  });

  return opportunities;
}

export function getVisitsByVehicle(
  profile: CustomerProfile
): Array<{ vehicle: CustomerProfileVehicle; visits: CustomerVisit[] }> {
  return profile.vehicles.map((vehicle) => ({
    vehicle,
    visits: profile.visits.filter((visit) => visit.vehicleId === vehicle.id),
  }));
}

function daysAgoIso(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

function daysFromNowIso(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

// ============================================================================
// SEED — anchored to vehicle inspection VI-2025-00847 (customer "Rajesh Kumar")
// ============================================================================

const RAJESH_KUMAR_PROFILE: CustomerProfile = {
  id: 'customer-rajesh-kumar',
  customerName: 'Rajesh Kumar',
  loyaltyTier: 'Gold',
  customerSince: '2019',
  totalVisitCount: 18,
  usualAdvisor: 'M. Pawar',

  escalation: {
    id: 'esc-rk-001',
    subject: 'Invoice dispute',
    reason:
      'Customer disputes labour hours billed on a recent visit — claims two hours of diagnostics were '
      + 'quoted as goodwill at handover.',
    raisedOn: daysAgoIso(34),
    lastContactedOn: daysAgoIso(11),
    assignedTo: 'S. Kulkarni',
    stage: 'With branch manager',
    amountInDispute: 4200,
    currency: 'INR',
  },

  health: {
    state: 'low-confidence',
    score: 6,
    label: 'Passive',
    sampleSize: 2,
    caveat: 'Only two scores on file — not enough to call this a trend yet.',
    lastSurvey: {
      date: daysAgoIso(11),
      score: 6,
      quote: 'Repair took longer than promised.',
    },
  },

  contact: {
    phones: [
      {
        number: '9876543210',
        label: 'Primary',
        verification: { state: 'verified', verifiedOn: '2026-06-12' },
        consent: 'dnd-registered',
        consentGuidance: 'Outbound SMS approval links cannot be sent to this number. Use call or WhatsApp instead.',
      },
    ],
    email: {
      address: 'rajesh.kumar@gmail.com',
      verification: { state: 'failed', note: 'Bounced once', failedOn: '2026-06-30' },
    },
    billingAddress: 'Flat 402, Sai Residency, Marol Naka, Andheri East, Mumbai 400059',
    preferredLanguage: 'Marathi',
  },

  vehicles: [
    {
      id: 'vehicle-harrier-5678',
      registrationNumber: 'MH 14 CD 5678',
      model: 'Harrier XZ+',
      variant: 'Oberon Black',
      color: 'Black',
      year: '2023',
      fuel: 'diesel',
      odometer: 61240,
      lastServiceDate: '2026-07-30',
      warrantyStatus: 'Warranty active',
      amcStatus: 'AMC active',
      insuranceValidTill: '2027-08-19',
      vin: 'MAT6310124RCD5678',
      engineNumber: 'KRYOTEC5678',
      isCurrentVisit: false,
      serviceDue: null,
      overdueAmount: null,
      warrantyExpiryDate: '2028-01-15',
      amcExpiryDate: daysFromNowIso(39),
    },
    {
      id: 'vehicle-nexon-1234',
      registrationNumber: 'MH 12 AB 1234',
      model: 'Nexon EV Max XZ+ Lux',
      variant: 'XZ+ Lux',
      color: 'Pristine White',
      year: '2023',
      fuel: 'electric',
      odometer: 24150,
      lastServiceDate: '2026-03-12',
      warrantyStatus: 'In warranty till 12 Mar 2028',
      amcStatus: 'AMC active',
      vin: 'MAT6310224ENX1234',
      engineNumber: 'ELECTRIC-1234',
      isCurrentVisit: false,
      serviceDue: {
        label: '30,000 km service',
        dueOdometer: 30000,
        estimateLabel: '~3 weeks away',
      },
      overdueAmount: null,
      warrantyExpiryDate: '2028-03-12',
      amcExpiryDate: '2027-01-01',
    },
    {
      id: 'vehicle-tiago-9903',
      registrationNumber: 'MH 14 AZ 9903',
      model: 'Tiago NRG',
      year: '2018',
      fuel: 'petrol',
      odometer: 94210,
      lastServiceDate: '2025-11-02',
      warrantyStatus: 'Out of warranty as of 02 Nov 2021',
      vin: 'MAT6310118RTG9903',
      engineNumber: 'REVOTRON9903',
      isCurrentVisit: false,
      serviceDue: null,
      overdueAmount: 2150,
      warrantyExpiryDate: '2021-11-02',
      amcExpiryDate: null,
    },
  ],

  visits: [
    {
      vehicleInspectionNumber: 'VI-26-03918',
      vehicleId: 'vehicle-harrier-5678',
      date: '2026-06-20',
      serviceType: 'Running repair',
      location: 'Andheri East',
      odometer: 60110,
      complaints: ['AC not cooling below 24 degrees', 'Rattle from front left suspension'],
      workDone: [
        'Condenser fins cleaned, gas topped up to 520 g',
        'Front left stabiliser link bush replaced',
        'Road test 12 km — rattle not reproducible',
      ],
      advisor: 'M. Pawar',
      totalAmount: 18450,
      currency: 'INR',
    },
    {
      vehicleInspectionNumber: 'VI-26-02640',
      vehicleId: 'vehicle-harrier-5678',
      date: '2026-06-02',
      serviceType: 'Free service',
      location: 'Andheri East',
      odometer: 55200,
      complaints: [],
      workDone: ['Engine oil and filter replaced', 'Multi-point inspection completed'],
      advisor: 'M. Pawar',
      totalAmount: 0,
      currency: 'INR',
    },
    {
      vehicleInspectionNumber: 'VI-26-02510',
      vehicleId: 'vehicle-tiago-9903',
      date: '2026-05-14',
      serviceType: 'Running repair',
      location: 'Bhosari',
      odometer: 93800,
      complaints: ['Clutch slipping under load'],
      workDone: ['Clutch plate and pressure plate replaced', 'Test driven 8 km'],
      advisor: 'S. Kale',
      totalAmount: 12300,
      currency: 'INR',
    },
    {
      vehicleInspectionNumber: 'VI-26-01820',
      vehicleId: 'vehicle-nexon-1234',
      date: '2026-03-12',
      serviceType: 'General service',
      location: 'Andheri East',
      odometer: 24150,
      complaints: [],
      workDone: ['Battery health check — 96% SOH', 'Software update applied', 'Brake pads inspected'],
      advisor: 'R. Naik',
      totalAmount: 3200,
      currency: 'INR',
    },
    {
      vehicleInspectionNumber: 'VI-25-09210',
      vehicleId: 'vehicle-harrier-5678',
      date: '2025-11-02',
      serviceType: 'Periodic maintenance',
      location: 'Andheri East',
      odometer: 48900,
      complaints: [],
      workDone: ['Periodic maintenance service completed'],
      advisor: 'M. Pawar',
      totalAmount: 8750,
      currency: 'INR',
    },
  ],

  isSeeded: true,
};

const SEEDED_PROFILE_VEHICLE_INSPECTION_NUMBER = 'VI-2025-00847';

// ============================================================================
// LOOKUP
// ============================================================================

function reconcileSeededProfile(
  seed: CustomerProfile,
  vehicleInspection: CustomerProfileSourceVehicleInspection
): CustomerProfile {
  const currentRegistration = normaliseRegistration(vehicleInspection.vehicleRegistration);

  const vehicles = seed.vehicles.map((vehicle) => {
    const isCurrentVisit = normaliseRegistration(vehicle.registrationNumber) === currentRegistration;
    return {
      ...vehicle,
      isCurrentVisit,
      odometer: isCurrentVisit ? vehicleInspection.odometerReading ?? vehicle.odometer : vehicle.odometer,
    };
  });

  const visits = seed.visits
    .filter((visit) => visit.vehicleInspectionNumber !== vehicleInspection.number)
    .map((visit) => ({ ...visit, isCurrentVisit: false }));

  return { ...seed, vehicles, visits };
}

export function buildSparseCustomerProfile(vehicleInspection: CustomerProfileSourceVehicleInspection): CustomerProfile {
  const registration = vehicleInspection.vehicleRegistration;
  const vehicleId = registration
    ? `vehicle-${normaliseRegistration(registration).replace(/\s+/g, '-').toLowerCase()}`
    : 'vehicle-unknown';

  const vehicles: CustomerProfileVehicle[] = registration
    ? [
        {
          id: vehicleId,
          registrationNumber: registration,
          model: vehicleInspection.vehicleModel || 'Not on file',
          odometer: vehicleInspection.odometerReading ?? 0,
          lastServiceDate: '',
          warrantyStatus: 'Not on file',
          vin: '',
          engineNumber: '',
          isCurrentVisit: true,
          serviceDue: null,
          overdueAmount: null,
          warrantyExpiryDate: null,
          amcExpiryDate: null,
        },
      ]
    : [];

  const visits: CustomerVisit[] = vehicleInspection.number
    ? [
        {
          vehicleInspectionNumber: vehicleInspection.number,
          vehicleId,
          date: vehicleInspection.documentDate || daysAgoIso(0),
          serviceType: vehicleInspection.serviceType || 'Not on file',
          location: '',
          odometer: vehicleInspection.odometerReading ?? null,
          complaints: [],
          workDone: [],
          advisor: vehicleInspection.serviceAdvisorAssigned ?? null,
          totalAmount: null,
          currency: 'INR',
          isCurrentVisit: true,
        },
      ]
    : [];

  return {
    id: `customer-${normaliseRegistration(vehicleInspection.customerName).toLowerCase().replace(/\s+/g, '-') || 'unknown'}`,
    customerName: vehicleInspection.customerName || 'Customer not identified',
    customerSince: vehicleInspection.documentDate ? vehicleInspection.documentDate.slice(0, 4) : null,
    totalVisitCount: visits.length > 0 ? 1 : null,
    usualAdvisor: null,
    escalation: null,
    health: { state: 'no-surveys', note: 'No feedback on file for this customer yet.' },
    contact: {
      phones: vehicleInspection.vehicleMobileNumber
        ? [
            {
              number: vehicleInspection.vehicleMobileNumber,
              label: 'Primary',
              verification: { state: 'unverified' },
              consent: 'unknown',
            },
          ]
        : [],
      email: null,
      billingAddress: null,
      preferredLanguage: null,
    },
    vehicles,
    visits,
    isSeeded: false,
  };
}

export function getCustomerProfileForVehicleInspection(vehicleInspection: CustomerProfileSourceVehicleInspection): CustomerProfile {
  if (vehicleInspection.number === SEEDED_PROFILE_VEHICLE_INSPECTION_NUMBER) {
    return reconcileSeededProfile(RAJESH_KUMAR_PROFILE, vehicleInspection);
  }

  return buildSparseCustomerProfile(vehicleInspection);
}

// ============================================================================
// REPEAT VISIT MATCH — hand-authored demo data, anchored to VI-2025-00847 only
// ============================================================================

const HARRIER_REPEAT_VISIT_MATCH: RepeatVisitMatch = {
  matchedComplaint: {
    description: 'AC not cooling after 20 minutes',
    code: 'AC-014',
    matchedOn: 'code',
  },
  previousVehicleInspectionNumber: 'RJC202500131',
  previousVisitDate: '2026-02-11',
  dealerName: 'Shourya Bajaj Bhosari',
  dealerCode: 'SBB-BHO',
  isSameDealer: true,
  advisorName: 'Avdhut Shinde',
  advisorPhone: '8888658282',
  odometerThen: 160004,
};

const NEXON_REPEAT_VISIT_MATCH: RepeatVisitMatch = {
  matchedComplaint: {
    description: 'Intermittent charging port fault',
    code: 'EV-208',
    matchedOn: 'code',
  },
  previousVehicleInspectionNumber: 'VI-26-03918',
  previousVisitDate: '2026-05-02',
  dealerName: 'Tata Motors North Hub',
  dealerCode: 'TM-NH-04',
  isSameDealer: false,
  advisorName: 'R. Deshmukh',
  advisorPhone: '9820045511',
  odometerThen: 22150,
};

const YODHA_REPEAT_VISIT_MATCH: RepeatVisitMatch = {
  matchedComplaint: {
    description: 'Clutch slippage under load',
    code: 'CL-112',
    matchedOn: 'code',
  },
  previousVehicleInspectionNumber: 'VI-26-03918',
  previousVisitDate: '2026-06-18',
  dealerName: 'Tata Motors Fleet Service Center',
  dealerCode: 'TM-FLT-09',
  isSameDealer: true,
  advisorName: 'R. Naik',
  advisorPhone: '9820099441',
  odometerThen: 41200,
};

// Keyed on vehicle registration rather than vehicle inspection number — every brand-new (unsaved)
// vehicle inspection created via the intake wizard shares the same placeholder document number
// (see defaultVehicleInspection in CreateVehicleInspection.tsx), so the number alone can't distinguish vehicles
// for records that haven't been saved to the catalogue yet. Registration is unique and stable
// across both the intake-draft path and the existing-catalogue-record (editingDocument) path.
export function getRepeatVisitMatch(vehicleInspection: CustomerProfileSourceVehicleInspection): RepeatVisitMatch | null {
  if (vehicleInspection.vehicleRegistration === 'MH 14 CD 5678') {
    return HARRIER_REPEAT_VISIT_MATCH;
  }

  if (vehicleInspection.vehicleRegistration === 'MH 12 KT 9081') {
    return NEXON_REPEAT_VISIT_MATCH;
  }

  if (vehicleInspection.vehicleRegistration === 'MH 04 CG 1014') {
    return YODHA_REPEAT_VISIT_MATCH;
  }

  return null;
}

// ============================================================================
// VEHICLE RECALLS — hand-authored demo data, anchored to VI-2025-00821 only
// ============================================================================

const NEXON_RECALLS: VehicleRecall[] = [
  {
    state: 'known',
    id: 'recall-airbag-inflator',
    code: 'R-2026-014',
    name: 'Airbag inflator moisture inspection',
    severity: 'safety-critical',
    issuedOn: '2026-07-12',
    description:
      'Inspect the driver-side airbag inflator for moisture ingress. If moisture is detected, the inflator must '
      + 'be replaced — no in-place correction is permitted for this recall.',
    parts: [
      {
        id: 'part-airbag-inflator',
        name: 'Airbag inflator, driver side',
        partNumber: 'AB-44210',
        qty: 1,
        action: 'mandatory-replacement',
      },
    ],
    labour: [
      {
        id: 'labour-airbag-inflator',
        name: 'Airbag inflator inspection and replacement',
        code: 'L-4471',
        hours: 0.8,
      },
    ],
  },
  {
    state: 'known',
    id: 'recall-hose-clamp',
    code: 'R-2026-015',
    name: 'Hydraulic hose clamp recheck',
    severity: 'compliance',
    issuedOn: '2026-06-28',
    description:
      'Recheck the hydraulic brake hose clamp torque at the front subframe mount. Correct to spec if under-torqued '
      + '— the clamp itself only needs replacement if it shows visible deformation or corrosion.',
    parts: [
      {
        id: 'part-hose-clamp',
        name: 'Hydraulic hose clamp, front subframe',
        partNumber: 'HC-2210',
        qty: 1,
        action: 'check-correct-no-replacement',
      },
      {
        id: 'part-hose-clamp-rear',
        name: 'Hydraulic hose clamp, rear subframe',
        partNumber: 'HC-2211',
        qty: 1,
        action: 'check-correct-no-replacement',
      },
    ],
    labour: [
      {
        id: 'labour-hose-clamp',
        name: 'Hose clamp torque recheck',
        code: 'L-4488',
        hours: 0.3,
      },
    ],
  },
  {
    state: 'known',
    id: 'recall-fuel-cap',
    code: 'R-2026-016',
    name: 'Fuel filler cap seal replacement',
    severity: 'compliance',
    issuedOn: '2026-05-14',
    description:
      'Inspect the fuel filler cap seal for cracking. Replace the seal if any cracking or hardening is present to '
      + 'prevent vapour leakage past the cap.',
    parts: [
      {
        id: 'part-fuel-cap-seal',
        name: 'Fuel filler cap seal',
        partNumber: 'FC-7790',
        qty: 1,
        action: 'check-correct-with-replacement',
      },
    ],
    labour: [
      {
        id: 'labour-fuel-cap-seal',
        name: 'Fuel filler cap seal inspection and replacement',
        code: 'L-4502',
        hours: 0.2,
      },
    ],
  },
];

export function getVehicleRecalls(vehicleInspection: CustomerProfileSourceVehicleInspection): VehicleRecall[] {
  if (!vehicleInspection.recallCampaignReference) {
    return [];
  }

  // Keyed on the recall campaign code, not the vehicle inspection — a recall applies to every vehicle it
  // was issued against, not to one specific visit, so any vehicle inspection referencing this exact
  // campaign gets the same rich detail (matches how the underlying mock data already reuses
  // this code across more than one vehicle record).
  if (vehicleInspection.recallCampaignReference === 'R-2026-014') {
    return NEXON_RECALLS;
  }

  return [{ state: 'unknown', id: vehicleInspection.recallCampaignReference, code: vehicleInspection.recallCampaignReference }];
}
