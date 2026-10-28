import type { AppointmentCustomerVoiceItem } from './appointmentCatalogueData';

export type AppointmentIntakeSource = 'search' | 'today-slot';

export interface AppointmentIntakeServiceHistory {
  date: string;
  odometer: number;
  reason: string;
  status: 'Closed' | 'Open';
}

export type AppointmentComplaintGroupId =
  | 'suggested'
  | 'air-conditioning'
  | 'brakes'
  | 'engine-cooling'
  | 'electrical'
  | 'steering-suspension'
  | 'body-interior'
  | 'noise-vibration';

export interface AppointmentComplaintGroup {
  id: AppointmentComplaintGroupId;
  label: string;
  helper?: string;
}

export interface AppointmentComplaintItem {
  id: string;
  groupId: AppointmentComplaintGroupId;
  name: string;
  helper: string;
  tags?: string[];
}

export type AppointmentFutureAdviseStatus = 'overdue' | 'upcoming';

export interface AppointmentFutureAdviseItem {
  id: string;
  status: AppointmentFutureAdviseStatus;
  title: string;
  dueCriteria: string;
  remainingLabel: string;
  reason: string;
}

export interface AppointmentHexUpdateInfo {
  ecuType: string;
  currentVersion: string;
  nextVersion: string;
  description: string;
}

export interface AppointmentIntakeVehicle {
  id: string;
  registrationNumber: string;
  engineNumber: string;
  vin: string;
  mobileNumber: string;
  mobileVerified?: boolean;
  customerName: string;
  customerCode: string;
  customerType: string;
  fleetSize: number;
  model: string;
  variant: string;
  color: string;
  year: string;
  fuel: string;
  odometer: number;
  serviceBay?: string;
  serviceBranch?: string;
  serviceAdvisor?: string;
  lastServiceDate: string;
  appointmentTime?: string;
  warrantyStatus: string;
  amcStatus?: string;
  creditStatus?: string;
  insuranceValidTill?: string;
  recallCampaignReference?: string;
  repeatVisitReference?: string;
  hexUpdateInfo?: AppointmentHexUpdateInfo;
  futureAdvise?: AppointmentFutureAdviseItem[];
  addressOnFile?: string;
  history: AppointmentIntakeServiceHistory[];
}

export const appointmentIntakeVehicles: AppointmentIntakeVehicle[] = [
  {
    id: 'appointment-vehicle-tigor-7788',
    registrationNumber: 'MH 12 KL 7788',
    engineNumber: 'ENG7788PET',
    vin: 'MAT9100274TGR7788',
    mobileNumber: '9876501001',
    mobileVerified: true,
    customerName: 'Amit Patil',
    customerCode: '9876501001',
    customerType: 'Retail',
    fleetSize: 1,
    model: 'Tigor XZ',
    variant: 'white',
    color: 'white',
    year: '2022',
    fuel: 'petrol',
    odometer: 38420,
    serviceBay: 'Bay 1',
    serviceBranch: 'Kothrud Service Center',
    serviceAdvisor: 'R. Naik',
    lastServiceDate: '2026-03-18',
    warrantyStatus: 'Warranty active',
    insuranceValidTill: '2027-02-14',
    recallCampaignReference: 'R-2026-014',
    addressOnFile: '14, Prabhat Society, Kothrud, Pune 411038',
    history: [
      { date: '2026-03-18', odometer: 38420, reason: 'Periodic maintenance', status: 'Closed' },
      { date: '2025-09-02', odometer: 30110, reason: 'Running repair - AC cooling', status: 'Closed' },
    ],
  },
  {
    id: 'appointment-vehicle-nexon-1234',
    registrationNumber: 'MH 12 AB 1234',
    engineNumber: 'ENGNEXON1234',
    vin: 'MAT53321CNH001234',
    mobileNumber: '9876543221',
    mobileVerified: false,
    customerName: 'Rajesh Kumar',
    customerCode: '9876543221',
    customerType: 'Retail',
    fleetSize: 1,
    model: 'Nexon EV Max XZ+ Lux',
    variant: 'pristine white',
    color: 'white',
    year: '2023',
    fuel: 'electric',
    odometer: 24150,
    serviceBay: 'Bay 5',
    serviceBranch: 'Baner Service Center',
    serviceAdvisor: 'R. Naik',
    lastServiceDate: '2026-03-12',
    amcStatus: 'AMC active',
    warrantyStatus: 'Warranty active',
    insuranceValidTill: '2027-01-30',
    addressOnFile: 'B-204, Sunrise Heights, Baner Road, Pune 411045',
    hexUpdateInfo: {
      ecuType: 'EMS (Engine Management System)',
      currentVersion: 'v2.14',
      nextVersion: 'v2.18',
      description: 'Corrects an emissions calibration fault in EMS output logging. Flash the ECU before returning the vehicle.',
    },
    futureAdvise: [
      {
        id: 'appointment-advise-tyre-rotation',
        status: 'upcoming',
        title: 'Tyre rotation',
        dueCriteria: 'Due at 26,000 km or by 20 Sep 2026, whichever comes first',
        remainingLabel: '1,850 km remaining · 46 days remaining',
        reason: 'Even wear check recommended per periodic maintenance schedule.',
      },
    ],
    history: [
      { date: '2026-03-12', odometer: 24150, reason: 'Free service', status: 'Closed' },
    ],
  },
  {
    id: 'appointment-vehicle-harrier-5678',
    registrationNumber: 'MH 14 CD 5678',
    engineNumber: 'KRYOTEC5678',
    vin: 'MAT6310124RCD5678',
    mobileNumber: '9876543210',
    mobileVerified: true,
    customerName: 'Rajesh Kumar',
    customerCode: '9876543210',
    customerType: 'Retail',
    fleetSize: 1,
    model: 'Harrier XZ+',
    variant: 'oberon black',
    color: 'black',
    year: '2023',
    fuel: 'diesel',
    odometer: 61240,
    serviceBay: 'Bay 3',
    serviceBranch: 'Aundh Service Center',
    serviceAdvisor: 'M. Pawar',
    lastServiceDate: '2026-07-30',
    warrantyStatus: 'Warranty active',
    amcStatus: 'AMC active',
    insuranceValidTill: '2027-08-19',
    repeatVisitReference: 'APT-2026-00742',
    addressOnFile: '22, Sahyadri Bungalows, Aundh, Pune 411007',
    futureAdvise: [
      {
        id: 'appointment-advise-brake-pad',
        status: 'overdue',
        title: 'Front brake pad replacement',
        dueCriteria: 'Due at 60,000 km or by 20 Jul 2026, whichever comes first',
        remainingLabel: '1,240 km overdue · 16 days overdue',
        reason: 'Pad thickness measured below recommended margin at last inspection.',
      },
      {
        id: 'appointment-advise-oil-filter',
        status: 'upcoming',
        title: 'Engine oil & filter service',
        dueCriteria: 'Due at 64,000 km or by 15 Oct 2026, whichever comes first',
        remainingLabel: '2,760 km remaining · 71 days remaining',
        reason: "Due per manufacturer's periodic maintenance interval.",
      },
    ],
    history: [
      { date: '2026-07-30', odometer: 61240, reason: 'Running repair', status: 'Closed' },
      { date: '2026-01-04', odometer: 52600, reason: 'Periodic maintenance', status: 'Closed' },
    ],
  },
  {
    id: 'appointment-vehicle-punch-3456',
    registrationNumber: 'MH 01 ZZ 3456',
    engineNumber: 'ENGPUNCH3456',
    vin: 'MAT530012zz3456',
    mobileNumber: '9876501003',
    mobileVerified: false,
    customerName: 'Neha Shah',
    customerCode: '9876501003',
    customerType: 'Retail',
    fleetSize: 1,
    model: 'Punch',
    variant: 'blue',
    color: 'blue',
    year: '2024',
    fuel: 'petrol',
    odometer: 9800,
    serviceBay: 'Bay 2',
    serviceBranch: 'Kothrud Service Center',
    serviceAdvisor: 'R. Naik',
    lastServiceDate: '2026-01-28',
    warrantyStatus: 'Warranty active',
    insuranceValidTill: '2027-01-05',
    recallCampaignReference: 'R-2026-021',
    history: [
      { date: '2026-01-28', odometer: 9800, reason: 'Free service', status: 'Closed' },
    ],
  },
];

export type AppointmentSlotGroup = 'overdue' | 'next-hour' | 'later-today';
export type AppointmentSlotArrivalStatus = 'not-arrived' | 'waiting' | 'arrived';
export type AppointmentSlotCueTone = 'danger' | 'warning' | 'info' | 'success' | 'muted';

export interface AppointmentTodaySlot {
  id: string;
  group: AppointmentSlotGroup;
  time: string;
  vehicle: AppointmentIntakeVehicle;
  serviceType: string;
  cueLabel: string;
  cueTone?: AppointmentSlotCueTone;
  arrivalStatus: AppointmentSlotArrivalStatus;
  isMine?: boolean;
}

export const appointmentTodaySlots: AppointmentTodaySlot[] = [
  {
    id: 'apt-slot-tigor-7788',
    group: 'overdue',
    time: '08:30',
    serviceType: 'General service',
    cueLabel: '+3h 15m',
    cueTone: 'danger',
    arrivalStatus: 'not-arrived',
    isMine: true,
    vehicle: appointmentIntakeVehicles[0],
  },
  {
    id: 'apt-slot-harrier-5678',
    group: 'overdue',
    time: '09:00',
    serviceType: 'Running repair',
    cueLabel: 'waiting 22m',
    cueTone: 'warning',
    arrivalStatus: 'waiting',
    vehicle: appointmentIntakeVehicles[2],
  },
  {
    id: 'apt-slot-nexon-1234',
    group: 'overdue',
    time: '10:30',
    serviceType: 'Free service',
    cueLabel: '+1h 15m',
    cueTone: 'danger',
    arrivalStatus: 'not-arrived',
    isMine: true,
    vehicle: appointmentIntakeVehicles[1],
  },
  {
    id: 'apt-slot-punch-3456',
    group: 'next-hour',
    time: '12:30',
    serviceType: 'Recall campaign',
    cueLabel: 'recall',
    cueTone: 'info',
    arrivalStatus: 'not-arrived',
    isMine: true,
    vehicle: appointmentIntakeVehicles[3],
  },
  {
    id: 'apt-slot-harrier-5678-later',
    group: 'later-today',
    time: '15:20',
    serviceType: 'General service',
    cueLabel: 'general service',
    cueTone: 'muted',
    arrivalStatus: 'not-arrived',
    vehicle: appointmentIntakeVehicles[2],
  },
];

export const appointmentComplaintGroups: AppointmentComplaintGroup[] = [
  { id: 'suggested', label: 'Suggested', helper: 'Most likely for this vehicle today' },
  { id: 'air-conditioning', label: 'Air conditioning' },
  { id: 'brakes', label: 'Brakes' },
  { id: 'engine-cooling', label: 'Engine and cooling' },
  { id: 'electrical', label: 'Electrical' },
  { id: 'steering-suspension', label: 'Steering and suspension' },
  { id: 'body-interior', label: 'Body and interior' },
  { id: 'noise-vibration', label: 'Noise and vibration' },
];

export const appointmentComplaintItems: AppointmentComplaintItem[] = [
  {
    id: 'suggested-periodic-maintenance',
    groupId: 'suggested',
    name: 'Periodic maintenance due',
    helper: 'PMS due soon based on last recorded odometer',
    tags: ['Due'],
  },
  { id: 'ac-not-cooling', groupId: 'air-conditioning', name: 'AC not cooling', helper: 'Air is warm or cooling is weak' },
  { id: 'ac-cools-stops', groupId: 'air-conditioning', name: 'AC cools, then stops', helper: 'Cooling drops after driving for some time' },
  { id: 'ac-blower-noise', groupId: 'air-conditioning', name: 'Blower noise', helper: 'Noise from vents or blower motor' },
  { id: 'brake-noise', groupId: 'brakes', name: 'Noise when braking', helper: 'Squeal, grinding, or rubbing noise' },
  { id: 'brake-pedal-hard', groupId: 'brakes', name: 'Brake pedal hard', helper: 'Pedal effort is high or response is delayed' },
  { id: 'brake-pull', groupId: 'brakes', name: 'Vehicle pulls while braking', helper: 'Vehicle moves left or right during braking' },
  { id: 'engine-overheating', groupId: 'engine-cooling', name: 'Engine overheating', helper: 'Temperature warning or steam observed' },
  { id: 'coolant-leakage', groupId: 'engine-cooling', name: 'Coolant leakage', helper: 'Coolant level drops or leak marks seen' },
  { id: 'engine-misfire', groupId: 'engine-cooling', name: 'Engine misfire', helper: 'Rough running, jerks, or unstable idle' },
  { id: 'battery-drain', groupId: 'electrical', name: 'Battery drains overnight', helper: 'Vehicle does not start after standing' },
  { id: 'headlamp-not-working', groupId: 'electrical', name: 'Headlamp not working', helper: 'One or more lamps are inoperative' },
  { id: 'cluster-warning-lamp', groupId: 'electrical', name: 'Warning lamp on cluster', helper: 'Customer reports warning light on dashboard' },
  { id: 'steering-vibration', groupId: 'steering-suspension', name: 'Steering vibration', helper: 'Vibration felt through steering wheel' },
  { id: 'vehicle-pulls', groupId: 'steering-suspension', name: 'Vehicle pulls left or right', helper: 'Needs correction to keep straight line' },
  { id: 'suspension-noise', groupId: 'steering-suspension', name: 'Suspension noise on bumps', helper: 'Knock, thud, or rattle over bad roads' },
  { id: 'door-rattle', groupId: 'body-interior', name: 'Door rattle', helper: 'Noise from door pad or latch area' },
  { id: 'water-leakage', groupId: 'body-interior', name: 'Water leakage', helper: 'Water entering cabin or boot' },
  { id: 'idle-vibration', groupId: 'noise-vibration', name: 'Cabin vibration at idle', helper: 'Vibration felt when vehicle is stationary' },
  { id: 'humming-at-speed', groupId: 'noise-vibration', name: 'Humming noise at speed', helper: 'Noise increases with vehicle speed' },
];

export interface AppointmentAdvisorOption {
  id: string;
  name: string;
  jobsToday: number;
}

export const appointmentAdvisorRoster: AppointmentAdvisorOption[] = [
  { id: 'advisor-aditya-k', name: 'Aditya K', jobsToday: 2 },
  { id: 'advisor-priya-s', name: 'Priya S', jobsToday: 5 },
  { id: 'advisor-karan-v', name: 'Karan V', jobsToday: 6 },
];

export type { AppointmentCustomerVoiceItem };
