/**
 * Appointment lifecycle:
 * - Scheduled: booked, vehicle not yet in
 * - No show: slot passed without the customer arriving
 * - Inward: a job card has been created for the visit
 * - Closed: the job card has been invoiced
 * - Cancelled: called off before service
 */
export type AppointmentStatus = 'Scheduled' | 'No show' | 'Inward' | 'Closed' | 'Cancelled';
export type AppointmentHandoverMode = 'self-dropoff' | 'pickup-drop';
export type AppointmentTripType = 'pickup-only' | 'dropoff-only' | 'both';

export interface AppointmentCustomerVoiceItem {
  id: string;
  groupLabel: string;
  name: string;
  helper: string;
  remark?: string;
}

export interface AppointmentDocument {
  id: string;
  number: string;
  customerName: string;
  mobileNumber: string;
  customerCode: string;
  vehicleRegistration: string;
  vehicleModel: string;
  vehicleVariant?: string;
  vehicleColor?: string;
  vehicleYear?: string;
  vehicleFuel?: string;
  engineNumber?: string;
  vin?: string;
  odometer?: number;
  scheduledAt: string;
  serviceType: string;
  serviceBay?: string;
  serviceAdvisor?: string;
  status: AppointmentStatus;
  concern?: string;
  customerVoiceItems?: AppointmentCustomerVoiceItem[];
  customerVoiceText?: string;
  handoverMode?: AppointmentHandoverMode;
  tripType?: AppointmentTripType;
  pickupAddress?: string;
  pickupTime?: string;
  dropoffAddress?: string;
  driverContactNumber?: string;
  driverNotes?: string;
  tripFeeAmount?: number;
  /** Open recall campaigns on the vehicle, surfaced as a row alert in the timeline. */
  recallCount?: number;
  /** Outstanding future-advise items declined or deferred on earlier visits. */
  advisoryCount?: number;
  /** Captured when an appointment is cancelled from the list. */
  cancellationReason?: string;
  cancellationRemark?: string;
  createdAt: string;
}

export const appointmentDocuments: AppointmentDocument[] = [
  {
    id: 'apt-1001',
    number: 'APT-2026-00847',
    customerName: 'Rajesh Kumar',
    mobileNumber: '9876543210',
    customerCode: '9876543210',
    vehicleRegistration: 'MH 14 CD 5678',
    vehicleModel: 'Harrier XZ+',
    vehicleVariant: 'oberon black',
    vehicleColor: 'black',
    vehicleYear: '2023',
    vehicleFuel: 'diesel',
    engineNumber: 'KRYOTEC5678',
    vin: 'MAT6310124RCD5678',
    odometer: 61240,
    scheduledAt: '2026-08-05T10:15:00',
    serviceType: 'Running repair',
    serviceBay: 'Bay 3',
    serviceAdvisor: 'M. Pawar',
    status: 'Scheduled',
    concern: 'Brake noise when braking',
    createdAt: '2026-08-04T09:30:00',
  },
  {
    id: 'apt-1002',
    number: 'APT-2026-00821',
    customerName: 'Neha Sharma',
    mobileNumber: '9820011223',
    customerCode: '9820011223',
    vehicleRegistration: 'MH 12 KT 9081',
    vehicleModel: 'Nexon EV Max',
    vehicleVariant: 'pristine white',
    vehicleColor: 'white',
    vehicleYear: '2023',
    vehicleFuel: 'electric',
    engineNumber: 'EVMTR9081',
    vin: 'MAT53321CNH009081',
    odometer: 24580,
    scheduledAt: '2026-08-05T14:40:00',
    serviceType: 'Scheduled service',
    serviceBay: 'Bay 1',
    serviceAdvisor: 'S. Kulkarni',
    status: 'Inward',
    concern: 'Periodic maintenance due',
    createdAt: '2026-08-03T14:40:00',
  },
  {
    id: 'apt-1003',
    number: 'APT-2026-00798',
    customerName: 'Rohit Menon',
    mobileNumber: '9845098450',
    customerCode: '9845098450',
    vehicleRegistration: 'KA 05 MQ 7742',
    vehicleModel: 'Safari Adventure',
    vehicleVariant: 'orcus white',
    vehicleColor: 'white',
    vehicleYear: '2022',
    vehicleFuel: 'diesel',
    engineNumber: 'SAF7742DSL',
    vin: 'MAT6310090MQ7742',
    odometer: 88420,
    scheduledAt: '2026-08-04T09:05:00',
    serviceType: 'Diagnosis',
    serviceBay: 'Bay 5',
    serviceAdvisor: 'A. Singh',
    status: 'Closed',
    concern: 'Engine overheating',
    createdAt: '2026-08-01T09:05:00',
  },
  {
    id: 'apt-1004',
    number: 'APT-2026-00774',
    customerName: 'Priya Nair',
    mobileNumber: '9812398123',
    customerCode: '9812398123',
    vehicleRegistration: 'GJ 01 RL 3099',
    vehicleModel: 'Punch Accomplished',
    vehicleVariant: 'tropical mist',
    vehicleColor: 'grey',
    vehicleYear: '2024',
    vehicleFuel: 'petrol',
    engineNumber: 'PNCH3099PT',
    vin: 'MAT530012ORL3099',
    odometer: 31200,
    scheduledAt: '2026-08-02T16:20:00',
    serviceType: 'Body repair',
    serviceBay: 'Bay 2',
    serviceAdvisor: 'P. Mehta',
    status: 'Cancelled',
    concern: 'Door rattle',
    createdAt: '2026-07-30T16:20:00',
  },
  {
    id: 'apt-1005',
    number: 'APT-2026-00742',
    customerName: 'Arjun Patel',
    mobileNumber: '9887098870',
    customerCode: '9887098870',
    vehicleRegistration: 'DL 8C AX 2210',
    vehicleModel: 'Altroz XZ+',
    vehicleVariant: 'atomic orange',
    vehicleColor: 'orange',
    vehicleYear: '2024',
    vehicleFuel: 'petrol',
    engineNumber: 'ALTZ2210PT',
    vin: 'MAT530014ax2210',
    odometer: 15860,
    scheduledAt: '2026-08-06T11:50:00',
    serviceType: 'Breakdown repair',
    serviceBay: 'Bay 4',
    serviceAdvisor: 'D. Rao',
    status: 'Scheduled',
    concern: 'Vehicle pulls left or right',
    createdAt: '2026-08-04T11:50:00',
  },
];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Shifts a local wall-clock timestamp by whole days, keeping the time-of-day intact.
 * Formatting from local parts (rather than `toISOString`) matters here: `toISOString`
 * converts to UTC and would slide every generated appointment by the timezone offset,
 * producing out-of-hours times like 04:45 for a 10:15 template.
 */
function shiftIsoDateTime(source: string, offsetDays: number): string {
  const date = new Date(source);
  date.setDate(date.getDate() + offsetDays);

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

const generatedVehicleProfiles = [
  { registration: 'MH 14 CD 5678', model: 'Harrier XZ+', customer: 'Rajesh Kumar', mobile: '9876543210' },
  { registration: 'MH 12 KT 9081', model: 'Nexon EV Max', customer: 'Neha Sharma', mobile: '9820011223' },
  { registration: 'KA 05 MQ 7742', model: 'Safari Adventure', customer: 'Rohit Menon', mobile: '9845098450' },
  { registration: 'GJ 01 RL 3099', model: 'Punch Accomplished', customer: 'Priya Nair', mobile: '9812398123' },
  { registration: 'DL 8C AX 2210', model: 'Altroz XZ+', customer: 'Arjun Patel', mobile: '9887098870' },
  { registration: 'TN 09 BR 4451', model: 'Tiago NRG', customer: 'Karthik Raman', mobile: '9840012234' },
  { registration: 'RJ 14 PX 7788', model: 'Tigor XZ+', customer: 'Meera Bansal', mobile: '9812345098' },
  { registration: 'UP 16 CQ 9024', model: 'Nexon XZA+', customer: 'Amit Verma', mobile: '9898012345' },
];

const generatedServiceTypes = ['General service', 'Free service', 'Running repair', 'Accident / insurance', 'Recall campaign', 'Pre-delivery inspection'];
const generatedServiceBays = ['Bay 1', 'Bay 2', 'Bay 3', 'Bay 4', 'Bay 5', 'Express Bay'];
const generatedServiceAdvisors = ['M. Pawar', 'S. Kulkarni', 'A. Singh', 'P. Mehta', 'D. Rao', 'R. Iyer'];
const generatedStatusRotation: AppointmentStatus[] = ['Scheduled', 'No show', 'Inward', 'Closed', 'Cancelled'];

export const extendedAppointmentDocuments: AppointmentDocument[] = [
  ...appointmentDocuments,
  ...Array.from({ length: 100 }, (_, index) => {
    const template = appointmentDocuments[index % appointmentDocuments.length];
    const sequence = index + 1;
    const suffix = String(9000 + sequence).padStart(5, '0');
    const status = generatedStatusRotation[index % generatedStatusRotation.length];
    const vehicleProfile = generatedVehicleProfiles[index % generatedVehicleProfiles.length];

    return {
      ...template,
      id: `generated-apt-${sequence}`,
      number: `APT-2026-${suffix}`,
      customerName: vehicleProfile.customer,
      mobileNumber: vehicleProfile.mobile,
      customerCode: vehicleProfile.mobile,
      vehicleRegistration: vehicleProfile.registration,
      vehicleModel: vehicleProfile.model,
      scheduledAt: shiftIsoDateTime(template.scheduledAt, sequence),
      createdAt: shiftIsoDateTime(template.createdAt, sequence),
      serviceType: generatedServiceTypes[index % generatedServiceTypes.length],
      serviceBay: generatedServiceBays[index % generatedServiceBays.length],
      serviceAdvisor: generatedServiceAdvisors[index % generatedServiceAdvisors.length],
      status,
      // Deterministic so a given row always shows the same alerts across renders.
      recallCount: index % 4 === 0 ? (index % 3) + 1 : undefined,
      advisoryCount: index % 3 === 0 ? (index % 2) + 1 : undefined,
    };
  }),
];

export function getAppointmentById(id: string | null | undefined): AppointmentDocument | null {
  if (!id) {
    return null;
  }

  return extendedAppointmentDocuments.find((document) => document.id === id) ?? null;
}
