import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CalendarDays, Check, ChevronDown, MessageSquare, RefreshCw, Search, ShieldCheck, Truck, User, X } from 'lucide-react';
import { Input, Textarea } from '../../components/common/FormControls';
import VehicleAlertChip from '../../components/common/VehicleAlertChip';
import {
  APPOINTMENT_TIME_SLOTS,
  combineDateWithTime,
  formatDateValue,
  generateAppointmentDateOptions,
  getSlotCapacityStatus,
  hashAppointmentSlotKey,
} from './appointmentSchedulePicker';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import { cn } from '../../utils/classNames';
import { formatDate, formatDateTime } from '../../utils/dateFormat';
import {
  appointmentAdvisorRoster,
  appointmentComplaintGroups,
  appointmentComplaintItems,
  appointmentIntakeVehicles,
  type AppointmentAdvisorOption,
  type AppointmentComplaintGroupId,
  type AppointmentComplaintItem,
  type AppointmentCustomerVoiceItem,
  type AppointmentIntakeServiceHistory,
  type AppointmentIntakeVehicle,
} from './appointmentIntakeData';
import type { AppointmentDocument, AppointmentHandoverMode, AppointmentTripType } from './appointmentCatalogueData';

interface AppointmentNewIntakeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (appointment: AppointmentDocument) => void;
}

type IntakeStep = 1 | 2 | 3 | 4 | 5;
type SearchMatchKind = 'registration' | 'mobile';
type ServiceReadingPolicy = 'required' | 'optional' | 'not-applicable';
type AdvisorWorkloadTier = 'low' | 'medium' | 'high';

const stepDefinitions: Array<{ id: IntakeStep; label: string }> = [
  { id: 1, label: 'Identify' },
  { id: 2, label: 'Schedule' },
  { id: 3, label: 'Concerns' },
  { id: 4, label: 'Handover' },
  { id: 5, label: 'Review' },
];

interface ServiceTypeOption {
  value: string;
  title: string;
  helper: string;
  readingPolicy: ServiceReadingPolicy;
  disabledReason?: string;
  isSuggested?: (vehicle: AppointmentIntakeVehicle) => boolean;
  isDisabled?: (vehicle: AppointmentIntakeVehicle) => boolean;
}

const serviceTypeOptions: ServiceTypeOption[] = [
  {
    value: 'General service',
    title: 'General service',
    helper: '15,000 km / 12 months',
    readingPolicy: 'required',
  },
  {
    value: 'Free service',
    title: 'Free service',
    helper: 'Coupon valid to 30,000 km or Mar 2027',
    readingPolicy: 'required',
    isSuggested: (vehicle) => Boolean(vehicle.appointmentTime),
  },
  {
    value: 'Running repair',
    title: 'Running repair',
    helper: 'Diagnosis before estimate',
    readingPolicy: 'required',
  },
  {
    value: 'Accident / insurance',
    title: 'Accident / insurance',
    helper: 'Surveyor / claim approval',
    readingPolicy: 'optional',
  },
  {
    value: 'Recall campaign',
    title: 'Recall campaign',
    helper: 'No open campaign on this VIN',
    readingPolicy: 'optional',
  },
  {
    value: 'Pre-delivery inspection',
    title: 'Pre-delivery inspection',
    helper: 'Vehicle already has service history',
    readingPolicy: 'not-applicable',
    disabledReason: 'Vehicle already has service history.',
    isDisabled: (vehicle) => vehicle.history.length > 0,
  },
];

const readingPolicyLabels: Record<ServiceReadingPolicy, string> = {
  required: 'Reading required',
  optional: 'Reading optional',
  'not-applicable': 'Reading not applicable',
};

interface HandoverOption {
  value: AppointmentHandoverMode;
  title: string;
  helper: string;
}

const handoverOptions: HandoverOption[] = [
  {
    value: 'self-dropoff',
    title: 'Self drop-off at center',
    helper: 'Customer brings the vehicle in and collects it after service',
  },
  {
    value: 'pickup-drop',
    title: 'Pickup and drop needed',
    helper: 'We arrange to collect the vehicle, return it, or both',
  },
];

interface TripTypeOption {
  value: AppointmentTripType;
  title: string;
  helper: string;
}

const tripTypeOptions: TripTypeOption[] = [
  { value: 'pickup-only', title: 'Pickup only', helper: 'We collect the vehicle before the appointment' },
  { value: 'dropoff-only', title: 'Drop-off only', helper: 'We return the vehicle after service' },
  { value: 'both', title: 'Both', helper: 'We collect and return the vehicle' },
];

const APPOINTMENT_TRIP_FEES: Record<AppointmentTripType, number> = {
  'pickup-only': 99,
  'dropoff-only': 99,
  both: 149,
};

const odometerFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const feeFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
  style: 'currency',
  currency: 'INR',
});

function formatOdometerInput(value: string): string {
  const digits = value.replace(/\D/g, '');

  if (!digits) {
    return '';
  }

  return odometerFormatter.format(Number(digits));
}

function parseOdometerInput(value: string): number | null {
  const digits = value.replace(/\D/g, '');

  if (!digits) {
    return null;
  }

  const parsed = Number(digits);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function getLatestRecordedReading(vehicle: AppointmentIntakeVehicle): { odometer: number; date: string } {
  const latestHistoryItem = vehicle.history.reduce<AppointmentIntakeServiceHistory | null>((latest, item) => {
    if (!latest || item.date > latest.date) {
      return item;
    }

    return latest;
  }, null);

  return latestHistoryItem
    ? { odometer: latestHistoryItem.odometer, date: latestHistoryItem.date }
    : { odometer: vehicle.odometer, date: vehicle.lastServiceDate };
}

function normalizeSearchValue(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Results stay hidden until this many characters are typed. Below it, a one- or
 * two-character query matches most of the branch, which is noise rather than help.
 */
const MIN_VEHICLE_SEARCH_LENGTH = 3;

/** Normalised length, so spacing and dashes in a plate do not count towards the gate. */
function getVehicleSearchLength(query: string): number {
  return normalizeSearchValue(query).length;
}

/**
 * Registration and mobile only. VIN and engine number were searched here too, but a
 * CRE taking a booking has the plate or the caller's number — never a VIN — and
 * including them widened partial matches for no gain. Both fields are still stored
 * and still shown on the vehicle row.
 */
function getSearchMatchKind(vehicle: AppointmentIntakeVehicle, query: string): SearchMatchKind | null {
  const normalizedQuery = normalizeSearchValue(query);

  if (normalizedQuery.length < MIN_VEHICLE_SEARCH_LENGTH) {
    return null;
  }

  const searchableFields: Array<[SearchMatchKind, string]> = [
    ['registration', vehicle.registrationNumber],
    ['mobile', vehicle.mobileNumber],
  ];

  return searchableFields.find(([, value]) => normalizeSearchValue(value).includes(normalizedQuery))?.[0] ?? null;
}

function getVehicleSummary(vehicle: AppointmentIntakeVehicle): string {
  return [
    vehicle.model,
    vehicle.variant,
    vehicle.year,
    vehicle.fuel,
    `Last service ${formatDate(vehicle.lastServiceDate)}`,
    `${odometerFormatter.format(vehicle.odometer)} km`,
  ].join(' - ');
}

function getGroupedVehicles(vehicles: AppointmentIntakeVehicle[]) {
  return vehicles.reduce<Array<{ customerName: string; vehicles: AppointmentIntakeVehicle[] }>>((groups, vehicle) => {
    const group = groups.find((item) => item.customerName === vehicle.customerName);

    if (group) {
      group.vehicles.push(vehicle);
      return groups;
    }

    groups.push({ customerName: vehicle.customerName, vehicles: [vehicle] });
    return groups;
  }, []);
}

function getComplaintSearchValue(complaint: AppointmentComplaintItem, groupLabel: string): string {
  return normalizeSearchValue(`${complaint.name} ${complaint.helper} ${groupLabel} ${(complaint.tags ?? []).join(' ')}`);
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

interface AppointmentSlotCapacityDetail {
  bookedBays: number;
  totalBays: number;
  loadLabel: string;
}

function getSlotCapacityDetail(dateValue: string, time: string, now: Date): AppointmentSlotCapacityDetail {
  const totalBays = 10;
  const status = getSlotCapacityStatus(dateValue, time, now);
  const bucket = hashAppointmentSlotKey(`${dateValue}T${time}`) % 10;

  const bookedBays =
    status === 'full' ? totalBays : status === 'filling' ? 7 + (bucket % 3) : 2 + (bucket % 4);

  const loadLabel =
    bookedBays >= totalBays
      ? 'fully booked - consider another slot'
      : bookedBays / totalBays <= 0.5
        ? 'light load, good slot choice'
        : 'moderate load';

  return { bookedBays, totalBays, loadLabel };
}

function isPickupTimeValid(
  pickupTime: string,
  dateValue: string | null,
  timeSlot: string | null,
  now: Date
): boolean {
  if (!dateValue || !timeSlot || !pickupTime) {
    return false;
  }

  const pickupInstant = new Date(combineDateWithTime(dateValue, pickupTime));
  const appointmentInstant = new Date(combineDateWithTime(dateValue, timeSlot));

  if (pickupInstant.getTime() > appointmentInstant.getTime()) {
    return false;
  }

  if (dateValue === formatDateValue(now) && pickupInstant.getTime() <= now.getTime()) {
    return false;
  }

  return true;
}

function getAppointmentAdvisorAssignment(roster: AppointmentAdvisorOption[]): {
  sortedRoster: AppointmentAdvisorOption[];
  recommendedId: string | null;
  maxJobsToday: number;
} {
  const sortedRoster = [...roster].sort((a, b) => a.jobsToday - b.jobsToday);
  const maxJobsToday = Math.max(...roster.map((advisor) => advisor.jobsToday), 1);
  return { sortedRoster, recommendedId: sortedRoster[0]?.id ?? null, maxJobsToday };
}

function getAdvisorWorkloadTier(jobsToday: number, maxJobsToday: number): AdvisorWorkloadTier {
  const ratio = maxJobsToday > 0 ? jobsToday / maxJobsToday : 0;

  if (ratio <= 0.34) {
    return 'low';
  }

  if (ratio <= 0.67) {
    return 'medium';
  }

  return 'high';
}

function generateAppointmentNumber(): string {
  const year = new Date().getFullYear();
  const sequence = Math.floor(Math.random() * 90000 + 10000);
  return `APT-${year}-${sequence}`;
}

const AppointmentNewIntakeDialog: React.FC<AppointmentNewIntakeDialogProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const [activeStep, setActiveStep] = useState<IntakeStep>(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [expandedVehicleId, setExpandedVehicleId] = useState<string | null>(null);
  const [mobileVerifiedOverride, setMobileVerifiedOverride] = useState<boolean | null>(null);
  const [isOtpPanelOpen, setIsOtpPanelOpen] = useState(false);
  const [otpValue, setOtpValue] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [otpError, setOtpError] = useState('');
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [odometer, setOdometer] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [clusterUnreadable, setClusterUnreadable] = useState(false);
  const [odometerAnomalyResolution, setOdometerAnomalyResolution] = useState<'replaced' | 'flagged' | null>(null);
  const [selectedDateValue, setSelectedDateValue] = useState<string | null>(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);
  const [handoverMode, setHandoverMode] = useState<AppointmentHandoverMode>('self-dropoff');
  const [tripType, setTripType] = useState<AppointmentTripType | null>(null);
  const [pickupAddress, setPickupAddress] = useState('');
  const [useAddressOnFileForPickup, setUseAddressOnFileForPickup] = useState(false);
  const [dropoffSameAsPickup, setDropoffSameAsPickup] = useState(true);
  const [dropoffAddress, setDropoffAddress] = useState('');
  const [useAddressOnFileForDropoff, setUseAddressOnFileForDropoff] = useState(false);
  const [pickupTime, setPickupTime] = useState('');
  const [driverContactNumber, setDriverContactNumber] = useState('');
  const [driverNotes, setDriverNotes] = useState('');
  const [selectedAdvisorId, setSelectedAdvisorId] = useState<string | null>(null);
  const [complaintSearchTerm, setComplaintSearchTerm] = useState('');
  const [activeComplaintGroupId, setActiveComplaintGroupId] = useState<AppointmentComplaintGroupId>('suggested');
  const [selectedComplaintIds, setSelectedComplaintIds] = useState<string[]>([]);
  const [complaintRemarks, setComplaintRemarks] = useState<Record<string, string>>({});
  const [editingComplaintId, setEditingComplaintId] = useState<string | null>(null);
  const [customerVoiceText, setCustomerVoiceText] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const odometerInputRef = useRef<HTMLInputElement | null>(null);
  const titleId = 'appointment-intake-title';

  const selectedVehicle = useMemo(
    () => appointmentIntakeVehicles.find((vehicle) => vehicle.id === selectedVehicleId) ?? null,
    [selectedVehicleId]
  );
  const visibleVehicles = useMemo(() => {
    if (!searchTerm.trim()) {
      return [];
    }

    return appointmentIntakeVehicles.filter((vehicle) => Boolean(getSearchMatchKind(vehicle, searchTerm)));
  }, [searchTerm]);
  const searchLength = getVehicleSearchLength(searchTerm);
  const groupedVehicles = useMemo(() => getGroupedVehicles(visibleVehicles), [visibleVehicles]);
  const parsedOdometer = useMemo(() => parseOdometerInput(odometer), [odometer]);
  const lastRecordedReading = useMemo(
    () => (selectedVehicle ? getLatestRecordedReading(selectedVehicle) : null),
    [selectedVehicle]
  );
  const selectedServiceType = useMemo(
    () => serviceTypeOptions.find((option) => option.value === serviceType) ?? null,
    [serviceType]
  );
  const selectedServiceTypeDisabled = Boolean(
    selectedVehicle && selectedServiceType?.isDisabled?.(selectedVehicle)
  );
  const isOdometerBelowRecordedReading = Boolean(
    parsedOdometer !== null && lastRecordedReading && parsedOdometer < lastRecordedReading.odometer
  );
  const hasSuspectOdometer = Boolean(
    !clusterUnreadable && odometerAnomalyResolution === null && isOdometerBelowRecordedReading
  );
  const canContinueFromVehicle = Boolean(selectedVehicle);
  const canContinueFromSchedule = Boolean(
    selectedDateValue &&
      selectedTimeSlot &&
      selectedServiceType &&
      !selectedServiceTypeDisabled &&
      !hasSuspectOdometer
  );
  const scheduleFooterHint = !selectedDateValue || !selectedTimeSlot
    ? 'Choose a date and time slot to continue.'
    : !selectedServiceType
      ? 'Choose an appointment type to continue.'
      : selectedServiceTypeDisabled
        ? selectedServiceType.disabledReason ?? 'This appointment type is not available for the selected vehicle.'
        : hasSuspectOdometer
          ? 'Reading is lower than the last recorded value.'
          : 'Continue to concerns.';

  const advisorAssignment = useMemo(() => getAppointmentAdvisorAssignment(appointmentAdvisorRoster), []);
  const isMobileVerified = mobileVerifiedOverride ?? Boolean(selectedVehicle?.mobileVerified);
  const tripFeeAmount = tripType ? APPOINTMENT_TRIP_FEES[tripType] : null;
  const isPickupLegNeeded = handoverMode === 'pickup-drop' && (tripType === 'pickup-only' || tripType === 'both');
  const isDropoffLegNeeded =
    handoverMode === 'pickup-drop' && (tripType === 'dropoff-only' || (tripType === 'both' && !dropoffSameAsPickup));
  const isPickupLegValid = !isPickupLegNeeded
    ? true
    : Boolean(
        (useAddressOnFileForPickup ? selectedVehicle?.addressOnFile : pickupAddress.trim()) &&
          pickupTime &&
          isPickupTimeValid(pickupTime, selectedDateValue, selectedTimeSlot, new Date())
      );
  const isDropoffLegValid = !isDropoffLegNeeded
    ? true
    : Boolean(useAddressOnFileForDropoff ? selectedVehicle?.addressOnFile : dropoffAddress.trim());
  const isHandoverBranchValid =
    handoverMode === 'self-dropoff'
      ? true
      : Boolean(tripType) && isPickupLegValid && isDropoffLegValid && driverContactNumber.trim().length > 0;
  const canContinueFromHandover = Boolean(selectedAdvisorId) && isHandoverBranchValid;
  const handoverFooterHint =
    handoverMode === 'pickup-drop' && !tripType
      ? 'Choose a trip type to continue.'
      : handoverMode === 'pickup-drop' && !isPickupLegValid && isPickupLegNeeded
        ? 'Enter a pickup address and a valid pickup time.'
        : handoverMode === 'pickup-drop' && !isDropoffLegValid && isDropoffLegNeeded
          ? 'Enter a drop-off address.'
          : handoverMode === 'pickup-drop' && !driverContactNumber.trim()
            ? 'Add a contact number for the driver.'
            : !selectedAdvisorId
              ? 'Choose a service advisor to continue.'
              : 'Continue to review.';

  const complaintGroupLabelById = useMemo(
    () =>
      appointmentComplaintGroups.reduce((labels, group) => {
        labels[group.id] = group.label;
        return labels;
      }, {} as Record<AppointmentComplaintGroupId, string>),
    []
  );
  const selectedComplaintGroupCounts = useMemo(
    () =>
      appointmentComplaintGroups.reduce((counts, group) => {
        counts[group.id] = appointmentComplaintItems.filter(
          (complaint) => complaint.groupId === group.id && selectedComplaintIds.includes(complaint.id)
        ).length;
        return counts;
      }, {} as Record<AppointmentComplaintGroupId, number>),
    [selectedComplaintIds]
  );
  const activeComplaintGroup = useMemo(
    () => appointmentComplaintGroups.find((group) => group.id === activeComplaintGroupId) ?? appointmentComplaintGroups[0],
    [activeComplaintGroupId]
  );
  const selectedComplaintSet = useMemo(() => new Set(selectedComplaintIds), [selectedComplaintIds]);
  const selectedComplaints = useMemo(
    () =>
      selectedComplaintIds
        .map((complaintId) => appointmentComplaintItems.find((complaint) => complaint.id === complaintId))
        .filter((complaint): complaint is AppointmentComplaintItem => Boolean(complaint)),
    [selectedComplaintIds]
  );
  const filteredComplaintItems = useMemo(() => {
    const normalizedQuery = normalizeSearchValue(complaintSearchTerm);

    if (normalizedQuery) {
      return appointmentComplaintItems.filter((complaint) =>
        getComplaintSearchValue(complaint, complaintGroupLabelById[complaint.groupId]).includes(normalizedQuery)
      );
    }

    return appointmentComplaintItems.filter((complaint) => complaint.groupId === activeComplaintGroupId);
  }, [activeComplaintGroupId, complaintGroupLabelById, complaintSearchTerm]);
  const customerVoiceItems = useMemo<AppointmentCustomerVoiceItem[]>(
    () =>
      selectedComplaints.map((complaint) => {
        const remark = complaintRemarks[complaint.id]?.trim();

        return {
          id: complaint.id,
          groupLabel: complaintGroupLabelById[complaint.groupId],
          name: complaint.name,
          helper: complaint.helper,
          remark: remark || undefined,
        };
      }),
    [complaintGroupLabelById, complaintRemarks, selectedComplaints]
  );
  const customerVoiceConcern = useMemo(() => {
    const complaintLines = customerVoiceItems.map((item) => (item.remark ? `${item.name} - ${item.remark}` : item.name));
    const ownWords = customerVoiceText.trim();

    if (ownWords) {
      complaintLines.push(`Customer words: ${ownWords}`);
    }

    return complaintLines.join('\n');
  }, [customerVoiceItems, customerVoiceText]);

  const resetCustomerVoiceCapture = useCallback(() => {
    setComplaintSearchTerm('');
    setActiveComplaintGroupId('suggested');
    setSelectedComplaintIds([]);
    setComplaintRemarks({});
    setEditingComplaintId(null);
    setCustomerVoiceText('');
  }, []);

  const resetMobileVerificationCapture = useCallback(() => {
    setMobileVerifiedOverride(null);
    setIsOtpPanelOpen(false);
    setOtpValue('');
    setOtpSent(false);
    setOtpCountdown(0);
    setOtpError('');
  }, []);

  const resetScheduleAndHandoverCapture = useCallback(() => {
    setSelectedDateValue(null);
    setSelectedTimeSlot(null);
    setHandoverMode('self-dropoff');
    setTripType(null);
    setPickupAddress('');
    setUseAddressOnFileForPickup(false);
    setDropoffSameAsPickup(true);
    setDropoffAddress('');
    setUseAddressOnFileForDropoff(false);
    setPickupTime('');
    setDriverContactNumber('');
    setDriverNotes('');
    setSelectedAdvisorId(advisorAssignment.recommendedId);
  }, [advisorAssignment.recommendedId]);

  const resetDialog = useCallback(() => {
    setActiveStep(1);
    setSearchTerm('');
    setSelectedVehicleId(null);
    setExpandedVehicleId(null);
    setOdometer('');
    setServiceType('');
    setClusterUnreadable(false);
    setOdometerAnomalyResolution(null);
    resetScheduleAndHandoverCapture();
    resetCustomerVoiceCapture();
    resetMobileVerificationCapture();
  }, [resetCustomerVoiceCapture, resetMobileVerificationCapture, resetScheduleAndHandoverCapture]);

  const handleClose = useCallback(() => {
    resetDialog();
    onClose();
  }, [resetDialog, onClose]);

  const { containerRef, handleKeyDown } = useDialogFocusTrap<HTMLDivElement>({
    isOpen,
    onClose: handleClose,
    initialFocusRef: searchInputRef,
    fallbackFocusRef: closeButtonRef,
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    resetDialog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!selectedVehicle) {
      return;
    }

    const latestReading = getLatestRecordedReading(selectedVehicle);
    setOdometer(formatOdometerInput(String(latestReading.odometer)));
    setClusterUnreadable(false);
    setOdometerAnomalyResolution(null);
    setServiceType(selectedVehicle.appointmentTime ? 'Free service' : '');
    resetScheduleAndHandoverCapture();
    resetMobileVerificationCapture();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVehicle]);

  useEffect(() => {
    if (otpCountdown <= 0) {
      return;
    }

    const timer = window.setTimeout(() => setOtpCountdown((current) => Math.max(current - 1, 0)), 1000);
    return () => window.clearTimeout(timer);
  }, [otpCountdown]);

  useEffect(() => {
    if (!otpSent) {
      return;
    }

    window.setTimeout(() => otpInputRefs.current[0]?.focus(), 0);
  }, [otpSent]);

  const handleChangeVehicle = () => {
    setActiveStep(1);
  };

  const handleOdometerChange = (value: string) => {
    setOdometer(formatOdometerInput(value));
    setOdometerAnomalyResolution(null);
  };

  const handleClusterUnreadableChange = (checked: boolean) => {
    setClusterUnreadable(checked);

    if (checked) {
      setOdometer('');
      return;
    }

    if (lastRecordedReading) {
      setOdometer(formatOdometerInput(String(lastRecordedReading.odometer)));
    }
  };

  const handleOdometerMisread = () => {
    setOdometerAnomalyResolution(null);
    setOdometer('');
    window.setTimeout(() => odometerInputRef.current?.focus(), 0);
  };

  const handleClusterReplaced = () => {
    setOdometerAnomalyResolution('replaced');
  };

  const handleFlagForInspection = () => {
    setOdometerAnomalyResolution('flagged');
  };

  const handleUndoOdometerResolution = () => {
    setOdometerAnomalyResolution(null);
  };

  const handleSelectVehicle = (vehicle: AppointmentIntakeVehicle) => {
    setSelectedVehicleId(vehicle.id);
    resetCustomerVoiceCapture();
    setActiveStep(2);
  };

  const handleToggleComplaint = (complaintId: string) => {
    const isCurrentlySelected = selectedComplaintSet.has(complaintId);

    if (isCurrentlySelected) {
      setComplaintRemarks((currentRemarks) => {
        const nextRemarks = { ...currentRemarks };
        delete nextRemarks[complaintId];
        return nextRemarks;
      });
      setEditingComplaintId((currentId) => (currentId === complaintId ? null : currentId));
    }

    setSelectedComplaintIds((currentIds) =>
      isCurrentlySelected ? currentIds.filter((id) => id !== complaintId) : [...currentIds, complaintId]
    );
  };

  const handleComplaintRemarkChange = (complaintId: string, value: string) => {
    setComplaintRemarks((currentRemarks) => ({
      ...currentRemarks,
      [complaintId]: value.slice(0, 240),
    }));
  };

  const handleToggleVehicleDetails = (vehicleId: string) => {
    setExpandedVehicleId((currentId) => (currentId === vehicleId ? null : vehicleId));
  };

  const handleToggleOtpPanel = () => {
    setIsOtpPanelOpen((isOpen) => {
      const nextOpen = !isOpen;

      if (nextOpen) {
        setOtpValue('');
        setOtpSent(false);
        setOtpCountdown(0);
        setOtpError('');
      }

      return nextOpen;
    });
  };

  const handleVerifyOtp = (code: string) => {
    if (code.length !== 4) {
      setOtpError('Enter all 4 digits.');
      return;
    }

    setMobileVerifiedOverride(true);
    setIsOtpPanelOpen(false);
  };

  const handleSendOtp = () => {
    setOtpSent(true);
    setOtpCountdown(30);
    setOtpValue('');
    setOtpError('');
  };

  const handleOtpDigitChange = (index: number, rawValue: string) => {
    const digit = rawValue.replace(/\D/g, '').slice(-1);
    const digits = otpValue.padEnd(4, ' ').split('');
    digits[index] = digit || ' ';
    const nextValue = digits.join('').replace(/ +$/, '');
    setOtpValue(nextValue);
    setOtpError('');

    if (digit && index < 3) {
      otpInputRefs.current[index + 1]?.focus();
    }

    if (nextValue.replace(/ /g, '').length === 4 && !nextValue.includes(' ')) {
      handleVerifyOtp(nextValue);
    }
  };

  const handleOtpKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !otpValue[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleSelectHandoverMode = (mode: AppointmentHandoverMode) => {
    setHandoverMode(mode);

    if (mode === 'self-dropoff') {
      setTripType(null);
      setPickupAddress('');
      setUseAddressOnFileForPickup(false);
      setDropoffSameAsPickup(true);
      setDropoffAddress('');
      setUseAddressOnFileForDropoff(false);
      setPickupTime('');
      setDriverContactNumber('');
      setDriverNotes('');
    }
  };

  const handleSelectTripType = (nextTripType: AppointmentTripType) => {
    setTripType(nextTripType);

    if (nextTripType !== 'pickup-only' && nextTripType !== 'both') {
      setPickupAddress('');
      setUseAddressOnFileForPickup(false);
      setPickupTime('');
    }

    if (nextTripType !== 'dropoff-only') {
      setDropoffSameAsPickup(true);
      setDropoffAddress('');
      setUseAddressOnFileForDropoff(false);
    }
  };

  const handleUseAddressOnFileForPickupChange = (checked: boolean) => {
    setUseAddressOnFileForPickup(checked);

    if (checked && selectedVehicle?.addressOnFile) {
      setPickupAddress(selectedVehicle.addressOnFile);
    }
  };

  const handleUseAddressOnFileForDropoffChange = (checked: boolean) => {
    setUseAddressOnFileForDropoff(checked);

    if (checked && selectedVehicle?.addressOnFile) {
      setDropoffAddress(selectedVehicle.addressOnFile);
    }
  };

  const handleCreateAppointment = () => {
    if (!selectedVehicle || !canContinueFromSchedule || !canContinueFromHandover) {
      return;
    }

    const draftOdometer = parsedOdometer ?? lastRecordedReading?.odometer ?? selectedVehicle.odometer;
    const scheduledAt =
      selectedDateValue && selectedTimeSlot
        ? combineDateWithTime(selectedDateValue, selectedTimeSlot)
        : new Date().toISOString();
    const selectedAdvisor = appointmentAdvisorRoster.find((advisor) => advisor.id === selectedAdvisorId);
    const isPickupDrop = handoverMode === 'pickup-drop';

    const resolvedPickupAddress = isPickupDrop && isPickupLegNeeded
      ? (useAddressOnFileForPickup ? selectedVehicle.addressOnFile : pickupAddress.trim()) || undefined
      : undefined;
    const resolvedPickupTime = isPickupDrop && isPickupLegNeeded ? pickupTime || undefined : undefined;
    const resolvedDropoffAddress = isPickupDrop && isDropoffLegNeeded
      ? (useAddressOnFileForDropoff ? selectedVehicle.addressOnFile : dropoffAddress.trim()) || undefined
      : isPickupDrop && tripType === 'both' && dropoffSameAsPickup
        ? resolvedPickupAddress
        : undefined;

    const appointment: AppointmentDocument = {
      id: `apt-${Date.now()}`,
      number: generateAppointmentNumber(),
      customerName: selectedVehicle.customerName,
      mobileNumber: selectedVehicle.mobileNumber,
      customerCode: selectedVehicle.customerCode,
      vehicleRegistration: selectedVehicle.registrationNumber,
      vehicleModel: selectedVehicle.model,
      vehicleVariant: selectedVehicle.variant,
      vehicleColor: selectedVehicle.color,
      vehicleYear: selectedVehicle.year,
      vehicleFuel: selectedVehicle.fuel,
      engineNumber: selectedVehicle.engineNumber,
      vin: selectedVehicle.vin,
      odometer: draftOdometer,
      scheduledAt,
      serviceType,
      serviceBay: selectedVehicle.serviceBay,
      serviceAdvisor: selectedAdvisor?.name ?? selectedVehicle.serviceAdvisor,
      status: 'Scheduled',
      concern: customerVoiceConcern || undefined,
      customerVoiceItems: customerVoiceItems.length > 0 ? customerVoiceItems : undefined,
      customerVoiceText: customerVoiceText.trim() || undefined,
      handoverMode,
      tripType: isPickupDrop ? tripType ?? undefined : undefined,
      pickupAddress: resolvedPickupAddress,
      pickupTime: resolvedPickupTime,
      dropoffAddress: resolvedDropoffAddress,
      driverContactNumber: isPickupDrop ? driverContactNumber.trim() || undefined : undefined,
      driverNotes: isPickupDrop ? driverNotes.trim() || undefined : undefined,
      tripFeeAmount: isPickupDrop && tripType ? APPOINTMENT_TRIP_FEES[tripType] : undefined,
      createdAt: new Date().toISOString(),
    };

    handleClose();
    onCreated(appointment);
  };

  const renderStepHeader = () => (
    <div className="appointment-intake-dialog__steps" aria-label="Appointment creation steps">
      {stepDefinitions.map((step, index) => (
        <React.Fragment key={step.id}>
          <div
            className={cn(
              'appointment-intake-dialog__step',
              activeStep === step.id && 'appointment-intake-dialog__step--active',
              activeStep > step.id && 'appointment-intake-dialog__step--done'
            )}
          >
            <span className="appointment-intake-dialog__step-index">
              {activeStep > step.id ? <Check size={11} /> : step.id}
            </span>
            <span>{step.label}</span>
          </div>
          {index < stepDefinitions.length - 1 && <span className="appointment-intake-dialog__step-line" aria-hidden="true" />}
        </React.Fragment>
      ))}
    </div>
  );

  const renderVehicleBadges = (vehicle: AppointmentIntakeVehicle) => {
    const adviseCount = vehicle.futureAdvise?.length ?? 0;

    return (
      <div className="appointment-intake-result__badges">
        {vehicle.appointmentTime && (
          <span className="appointment-intake-badge appointment-intake-badge--success">Appointment {vehicle.appointmentTime}</span>
        )}
        {vehicle.recallCampaignReference && (
          <VehicleAlertChip kind="recall" count={1} title={`Recall campaign ${vehicle.recallCampaignReference}`} />
        )}
        {vehicle.repeatVisitReference && (
          <VehicleAlertChip kind="repeat" title={`Repeat visit ${vehicle.repeatVisitReference}`} />
        )}
        {vehicle.hexUpdateInfo && (
          <VehicleAlertChip kind="hex-update" title={`ECU update ${vehicle.hexUpdateInfo.currentVersion} to ${vehicle.hexUpdateInfo.nextVersion}`} />
        )}
        {adviseCount > 0 && <VehicleAlertChip kind="future-advise" count={adviseCount} />}
      </div>
    );
  };

  const renderVehicleRow = (vehicle: AppointmentIntakeVehicle, rowIndex: number) => {
    const isSelected = selectedVehicleId === vehicle.id;
    const isExpanded = expandedVehicleId === vehicle.id;
    const panelId = `appointment-intake-history-${vehicle.id}`;

    return (
      <article
        key={vehicle.id}
        className={cn('appointment-intake-result', isSelected && 'appointment-intake-result--selected')}
      >
        <div className="appointment-intake-result__summary">
          <button
            type="button"
            className="appointment-intake-result__select-surface"
            onClick={() => handleSelectVehicle(vehicle)}
            aria-pressed={isSelected}
            aria-label={`Select vehicle ${vehicle.registrationNumber}`}
          >
            <span className="appointment-intake-result__index">{rowIndex}</span>
            <span className="appointment-intake-result__content">
              <span className="appointment-intake-plate">
                <span className="appointment-intake-plate__slab">IND</span>
                <span className="appointment-intake-plate__number">{vehicle.registrationNumber}</span>
              </span>
              <span className="appointment-intake-result__vehicle">{getVehicleSummary(vehicle)}</span>
              {renderVehicleBadges(vehicle)}
            </span>
          </button>
          <button
            type="button"
            className="appointment-intake-result__chevron-button"
            onClick={() => handleToggleVehicleDetails(vehicle.id)}
            aria-expanded={isExpanded}
            aria-controls={panelId}
            aria-label={`${isExpanded ? 'Hide' : 'Show'} service history for ${vehicle.registrationNumber}`}
          >
            <ChevronDown size={16} className={cn('appointment-intake-result__chevron', isExpanded && 'appointment-intake-result__chevron--open')} />
          </button>
        </div>

        {isExpanded && (
          <div id={panelId} className="appointment-intake-result__details">
            <div className="appointment-intake-history" role="table" aria-label={`Service history for ${vehicle.registrationNumber}`}>
              <div className="appointment-intake-history__row appointment-intake-history__row--header" role="row">
                <span role="columnheader">Date</span>
                <span role="columnheader">Odometer</span>
                <span role="columnheader">Reason</span>
                <span role="columnheader">Status</span>
              </div>
              {vehicle.history.map((historyItem) => (
                <div key={`${vehicle.id}-${historyItem.date}`} className="appointment-intake-history__row" role="row">
                  <span role="cell">{formatDate(historyItem.date)}</span>
                  <span role="cell">{odometerFormatter.format(historyItem.odometer)} km</span>
                  <span role="cell">{historyItem.reason}</span>
                  <span role="cell">{historyItem.status}</span>
                </div>
              ))}
            </div>
            <div className="appointment-intake-result__meta">
              Warranty {vehicle.warrantyStatus} - VIN {vehicle.vin} - engine {vehicle.engineNumber}
              {vehicle.insuranceValidTill ? ` - insurance to ${formatDate(vehicle.insuranceValidTill)}` : ''}
            </div>
            {vehicle.hexUpdateInfo && (
              <div className="appointment-intake-result__meta">
                ECU update available - {vehicle.hexUpdateInfo.ecuType} {vehicle.hexUpdateInfo.currentVersion} to {vehicle.hexUpdateInfo.nextVersion}. {vehicle.hexUpdateInfo.description}
              </div>
            )}
            {vehicle.futureAdvise && vehicle.futureAdvise.length > 0 && (
              <div className="appointment-intake-future-advise" aria-label={`Future advise for ${vehicle.registrationNumber}`}>
                <span className="appointment-intake-future-advise__heading">Future advise</span>
                {vehicle.futureAdvise.map((adviseItem) => (
                  <div key={adviseItem.id} className="appointment-intake-future-advise__item">
                    <span
                      className={cn(
                        'appointment-intake-future-advise__status-tag',
                        adviseItem.status === 'overdue'
                          ? 'appointment-intake-future-advise__status-tag--overdue'
                          : 'appointment-intake-future-advise__status-tag--upcoming'
                      )}
                    >
                      {adviseItem.status === 'overdue' ? 'Overdue' : 'Upcoming'}
                    </span>
                    <span className="appointment-intake-future-advise__body">
                      <span className="appointment-intake-future-advise__title">{adviseItem.title}</span>
                      <span className="appointment-intake-future-advise__due-criteria">{adviseItem.dueCriteria}</span>
                      <span
                        className={cn(
                          'appointment-intake-future-advise__remaining',
                          adviseItem.status === 'overdue'
                            ? 'appointment-intake-future-advise__remaining--overdue'
                            : 'appointment-intake-future-advise__remaining--upcoming'
                        )}
                      >
                        {adviseItem.remainingLabel}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </article>
    );
  };

  const renderIdentifyStep = () => (
    <>
      <label className="appointment-intake-search">
        <Search size={18} className="appointment-intake-search__icon" aria-hidden="true" />
        <input
          ref={searchInputRef}
          type="text"
          value={searchTerm}
          onChange={(event) => {
            setSearchTerm(event.target.value);
            setSelectedVehicleId(null);
            setExpandedVehicleId(null);
          }}
          placeholder="Registration number or mobile number"
          className="appointment-intake-search__input"
          inputMode="text"
          autoComplete="off"
          aria-describedby="appointment-intake-search-hint"
        />
        {searchTerm && (
          <button
            type="button"
            className="appointment-intake-search__clear"
            onClick={() => {
              setSearchTerm('');
              setSelectedVehicleId(null);
              setExpandedVehicleId(null);
              searchInputRef.current?.focus();
            }}
            aria-label="Clear vehicle search"
          >
            <X size={16} />
          </button>
        )}
      </label>

      {/* Below the minimum, nothing is rendered at all — the placeholder already says
          what is searchable, so a panel repeating it was noise. Deliberately not falling
          through to "No vehicle found" either: that would read as a failed search rather
          than an unfinished one. The rule itself stays available to screen readers. */}
      <span className="sr-only" id="appointment-intake-search-hint">
        Search by registration number or mobile number. Enter at least {MIN_VEHICLE_SEARCH_LENGTH} characters to see
        matches.
      </span>

      {visibleVehicles.length > 0 && (
        <div className="appointment-intake-dialog__results">
          {groupedVehicles.map((group) => (
            <section key={group.customerName} className="appointment-intake-group">
              <div className="appointment-intake-group__header">
                <div className="appointment-intake-group__avatar" aria-hidden="true">
                  {group.customerName.slice(0, 2).toUpperCase()}
                </div>
                <div className="appointment-intake-group__copy">
                  <strong>{group.customerName}</strong>
                  <span>
                    {group.vehicles[0].customerCode} - {group.vehicles[0].customerType}
                  </span>
                </div>
              </div>
              <div className="appointment-intake-group__vehicles">
                {group.vehicles.map((vehicle, index) => renderVehicleRow(vehicle, index + 1))}
              </div>
            </section>
          ))}
        </div>
      )}

      {searchLength >= MIN_VEHICLE_SEARCH_LENGTH && visibleVehicles.length === 0 && (
        <div className="appointment-intake-dialog__empty-help" aria-live="polite">
          <strong>No vehicle found</strong>
          <span>Check the registration number or mobile number, or book this vehicle in as a new customer.</span>
        </div>
      )}
    </>
  );

  const renderOtpPanel = () => {
    if (!selectedVehicle) {
      return null;
    }

    return (
      <div className="appointment-intake-otp-panel" role="dialog" aria-label="Verify mobile number">
        <div className="appointment-intake-otp-panel__header">
          <span>Verify {selectedVehicle.mobileNumber}</span>
          <button
            type="button"
            className="appointment-intake-otp-panel__close"
            onClick={() => setIsOtpPanelOpen(false)}
            aria-label="Close verification"
          >
            <X size={13} />
          </button>
        </div>

        {!otpSent ? (
          <>
            <p className="appointment-intake-otp-panel__hint">
              Send a 4-digit code to the customer to verify this number.
            </p>
            <button type="button" className="btn btn--primary btn--sm" onClick={handleSendOtp}>
              Send OTP
            </button>
          </>
        ) : (
          <>
            <p className="appointment-intake-otp-panel__hint">
              Enter the 4-digit code sent to {selectedVehicle.mobileNumber}.
            </p>
            <div className="appointment-intake-otp-panel__inputs">
              {[0, 1, 2, 3].map((index) => (
                <input
                  key={index}
                  ref={(element) => {
                    otpInputRefs.current[index] = element;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={otpValue[index]?.trim() ?? ''}
                  onChange={(event) => handleOtpDigitChange(index, event.target.value)}
                  onKeyDown={(event) => handleOtpKeyDown(index, event)}
                  className="appointment-intake-otp-panel__digit"
                  aria-label={`OTP digit ${index + 1}`}
                />
              ))}
            </div>
            {otpError && (
              <p className="appointment-intake-otp-panel__error" role="alert">
                {otpError}
              </p>
            )}
            <div className="appointment-intake-otp-panel__footer">
              {otpCountdown > 0 ? (
                <span className="appointment-intake-otp-panel__countdown">Resend in {otpCountdown}s</span>
              ) : (
                <button type="button" className="appointment-intake-otp-panel__resend" onClick={handleSendOtp}>
                  Resend OTP
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  const renderVehicleSummaryBar = () => {
    if (!selectedVehicle) {
      return null;
    }

    return (
      <div className="appointment-intake-reading__vehicle">
        <span className="appointment-intake-plate">
          <span className="appointment-intake-plate__slab">IND</span>
          <span className="appointment-intake-plate__number">{selectedVehicle.registrationNumber}</span>
        </span>
        <div className="appointment-intake-reading__vehicle-copy">
          <strong>{`${selectedVehicle.model} ${selectedVehicle.variant} - ${selectedVehicle.color}`}</strong>
          <span className="appointment-intake-reading__vehicle-subline">
            {`${selectedVehicle.customerName} - ${selectedVehicle.mobileNumber}`}
            <span className="appointment-intake-mobile-verify">
              {isMobileVerified ? (
                <span className="appointment-intake-mobile-badge appointment-intake-mobile-badge--verified">
                  <ShieldCheck size={11} aria-hidden="true" /> Verified
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    className="appointment-intake-mobile-badge appointment-intake-mobile-badge--unverified"
                    onClick={handleToggleOtpPanel}
                    aria-expanded={isOtpPanelOpen}
                  >
                    <RefreshCw size={11} aria-hidden="true" /> Unverified - tap to verify
                  </button>
                  {isOtpPanelOpen && renderOtpPanel()}
                </>
              )}
            </span>
          </span>
        </div>
        <button type="button" className="appointment-intake-reading__change" onClick={handleChangeVehicle}>
          Change
        </button>
      </div>
    );
  };

  const renderScheduleStep = () => {
    if (!selectedVehicle || !lastRecordedReading) {
      return null;
    }

    const dateOptions = generateAppointmentDateOptions(new Date());

    return (
      <>
        {renderVehicleSummaryBar()}
        <div className="appointment-intake-form appointment-intake-reading">
        <section className="appointment-intake-schedule" aria-label="Date and time">
          <span className="appointment-intake-schedule__label">Date</span>
          <div className="appointment-intake-chip-row" role="radiogroup" aria-label="Appointment date">
            {dateOptions.map((dateOption) => {
              const isSelected = selectedDateValue === dateOption.value;

              return (
                <button
                  key={dateOption.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={cn('appointment-intake-chip', isSelected && 'appointment-intake-chip--selected')}
                  onClick={() => {
                    setSelectedDateValue(dateOption.value);
                    setSelectedTimeSlot(null);
                  }}
                >
                  {dateOption.label}
                </button>
              );
            })}
          </div>

          {selectedDateValue && (
            <>
              <span className="appointment-intake-schedule__label">Time slot</span>
              <div className="appointment-intake-chip-row" role="radiogroup" aria-label="Appointment time slot">
                {APPOINTMENT_TIME_SLOTS.map((time) => {
                  const capacityStatus = getSlotCapacityStatus(selectedDateValue, time, new Date());
                  const isSelected = selectedTimeSlot === time;
                  const isFull = capacityStatus === 'full';

                  return (
                    <button
                      key={time}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={isFull}
                      aria-label={`${time}, ${capacityStatus === 'open' ? 'open' : capacityStatus === 'filling' ? 'filling up' : 'full'}`}
                      className={cn(
                        'appointment-intake-chip',
                        `appointment-intake-chip--${capacityStatus}`,
                        isSelected && 'appointment-intake-chip--selected'
                      )}
                      onClick={() => setSelectedTimeSlot(time)}
                    >
                      {time}
                    </button>
                  );
                })}
              </div>
              <div className="appointment-intake-schedule__legend" aria-hidden="true">
                <span className="appointment-intake-schedule__legend-item">
                  <span className="appointment-intake-schedule__legend-dot appointment-intake-schedule__legend-dot--open" />
                  Open
                </span>
                <span className="appointment-intake-schedule__legend-item">
                  <span className="appointment-intake-schedule__legend-dot appointment-intake-schedule__legend-dot--filling" />
                  Filling up
                </span>
                <span className="appointment-intake-schedule__legend-item">
                  <span className="appointment-intake-schedule__legend-dot appointment-intake-schedule__legend-dot--full" />
                  Full
                </span>
              </div>
            </>
          )}
        </section>

        <div className="appointment-intake-reading__odometer-row">
          <label className="appointment-intake-field appointment-intake-reading__odometer-field">
            <span>Odometer (km, optional)</span>
            <Input
              ref={odometerInputRef}
              type="text"
              inputMode="numeric"
              value={odometer}
              disabled={clusterUnreadable}
              onChange={(event) => handleOdometerChange(event.target.value)}
              placeholder="Enter reading"
              error={hasSuspectOdometer ? 'Lower than last recorded reading' : undefined}
            />
          </label>
          <label className="appointment-intake-reading__cluster">
            <input
              type="checkbox"
              checked={clusterUnreadable}
              onChange={(event) => handleClusterUnreadableChange(event.target.checked)}
            />
            <span>Cluster unreadable</span>
          </label>
        </div>

        {clusterUnreadable ? (
          <div className="appointment-intake-reading__record appointment-intake-reading__record--muted">
            {`Cluster unreadable. The appointment will use the last recorded ${odometerFormatter.format(lastRecordedReading.odometer)} km from ${formatDate(lastRecordedReading.date)}.`}
          </div>
        ) : isOdometerBelowRecordedReading && odometerAnomalyResolution === null ? (
          <div className="appointment-intake-reading__alert" role="alert">
            <div className="appointment-intake-reading__alert-head">
              <AlertTriangle size={16} aria-hidden="true" />
              <strong>Lower than the last recorded reading</strong>
            </div>
            <p className="appointment-intake-reading__alert-message">
              {`${odometerFormatter.format(lastRecordedReading.odometer)} km on ${formatDate(lastRecordedReading.date)}. Which is it?`}
            </p>
            <div className="appointment-intake-reading__alert-actions">
              <button type="button" className="btn btn--outline btn--sm" onClick={handleOdometerMisread}>
                I mis-read it
              </button>
              <button type="button" className="btn btn--outline btn--sm" onClick={handleClusterReplaced}>
                Cluster was replaced
              </button>
              <button type="button" className="btn btn--outline btn--sm" onClick={handleFlagForInspection}>
                Flag for inspection
              </button>
            </div>
          </div>
        ) : isOdometerBelowRecordedReading && odometerAnomalyResolution === 'replaced' ? (
          <div className="appointment-intake-reading__capture">
            <p className="appointment-intake-reading__capture-summary">
              Cluster replacement recorded. Lifetime distance is now tracked separately from the display, and future
              readings are checked against it.
            </p>
            <div className="transaction-preview__field-grid">
              <div className="transaction-preview__field">
                <span className="transaction-preview__label">Reading before change</span>
                <span className="transaction-preview__value">{`${odometerFormatter.format(lastRecordedReading.odometer)} km`}</span>
              </div>
              <div className="transaction-preview__field">
                <span className="transaction-preview__label">Reading after change</span>
                <span className="transaction-preview__value">{`${odometerFormatter.format(parsedOdometer ?? 0)} km`}</span>
              </div>
              <div className="transaction-preview__field">
                <span className="transaction-preview__label">Lifetime distance</span>
                <span className="transaction-preview__value">
                  {`${odometerFormatter.format(lastRecordedReading.odometer + (parsedOdometer ?? 0))} km`}
                </span>
              </div>
            </div>
            <p className="appointment-intake-reading__capture-note">
              Warranty and service intervals run on lifetime distance, not the displayed reading. Flagged for
              supervisor sign-off.
            </p>
            <button type="button" className="appointment-intake-reading__undo" onClick={handleUndoOdometerResolution}>
              Not correct? Change
            </button>
          </div>
        ) : isOdometerBelowRecordedReading && odometerAnomalyResolution === 'flagged' ? (
          <div className="appointment-intake-reading__flagged">
            <span>Flagged for inspection. A technician will re-verify this reading during service.</span>
            <button type="button" className="appointment-intake-reading__undo" onClick={handleUndoOdometerResolution}>
              Not correct? Change
            </button>
          </div>
        ) : parsedOdometer !== null ? (
          <div className="appointment-intake-reading__record">
            {`Last recorded ${odometerFormatter.format(lastRecordedReading.odometer)} km on ${formatDate(lastRecordedReading.date)}. Checked against history as you type, so you can re-read the cluster before you walk away.`}
          </div>
        ) : null}

        <section className="appointment-intake-service-picker">
          <div className="appointment-intake-service-picker__grid" role="radiogroup" aria-label="Appointment type">
            {serviceTypeOptions.map((option) => {
              const isSelected = serviceType === option.value;
              const isDisabled = Boolean(option.isDisabled?.(selectedVehicle));
              const isSuggested = Boolean(option.isSuggested?.(selectedVehicle));

              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isDisabled}
                  className={cn(
                    'appointment-intake-service-card',
                    isSelected && 'appointment-intake-service-card--selected',
                    isDisabled && 'appointment-intake-service-card--disabled'
                  )}
                  onClick={() => setServiceType(option.value)}
                >
                  <span className="appointment-intake-service-card__body">
                    <span className="appointment-intake-service-card__head">
                      <strong>{option.title}</strong>
                      <span className="appointment-intake-service-card__badges">
                        <span
                          className={cn(
                            'appointment-intake-service-card__badge',
                            `appointment-intake-service-card__badge--${option.readingPolicy}`
                          )}
                        >
                          {readingPolicyLabels[option.readingPolicy]}
                        </span>
                        {isSuggested && <span className="appointment-intake-service-card__badge appointment-intake-service-card__badge--suggested">Suggested</span>}
                      </span>
                    </span>
                    <span className="appointment-intake-service-card__helper">{isDisabled ? option.disabledReason ?? option.helper : option.helper}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        </div>
      </>
    );
  };

  const renderHandoverStep = () => {
    if (!selectedVehicle) {
      return null;
    }

    return (
      <>
        {renderVehicleSummaryBar()}
        <div className="appointment-intake-form appointment-intake-handover">
        <section aria-label="Vehicle handover">
          <span className="appointment-intake-schedule__label">Vehicle handover</span>
          <div className="appointment-intake-service-picker__grid" role="radiogroup" aria-label="Vehicle handover">
            {handoverOptions.map((option) => {
              const isSelected = handoverMode === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={cn('appointment-intake-service-card', isSelected && 'appointment-intake-service-card--selected')}
                  onClick={() => handleSelectHandoverMode(option.value)}
                >
                  <span className="appointment-intake-service-card__body">
                    <span className="appointment-intake-service-card__head">
                      <strong>{option.title}</strong>
                    </span>
                    <span className="appointment-intake-service-card__helper">{option.helper}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {handoverMode === 'pickup-drop' && (
          <>
            <section aria-label="Trip type">
              <span className="appointment-intake-schedule__label">Trip type</span>
              <div className="appointment-intake-service-picker__grid" role="radiogroup" aria-label="Trip type">
                {tripTypeOptions.map((option) => {
                  const isSelected = tripType === option.value;

                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      className={cn('appointment-intake-service-card', isSelected && 'appointment-intake-service-card--selected')}
                      onClick={() => handleSelectTripType(option.value)}
                    >
                      <span className="appointment-intake-service-card__body">
                        <span className="appointment-intake-service-card__head">
                          <strong>{option.title}</strong>
                        </span>
                        <span className="appointment-intake-service-card__helper">{option.helper}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {isPickupLegNeeded && (
              <section className="appointment-intake-logistics" aria-label="Pickup details">
                <label className="appointment-intake-field">
                  <span>Pickup address</span>
                  <Input
                    type="text"
                    value={pickupAddress}
                    disabled={useAddressOnFileForPickup}
                    onChange={(event) => setPickupAddress(event.target.value)}
                    placeholder="Enter the pickup address"
                  />
                </label>
                <label className="appointment-intake-logistics__checkbox">
                  <input
                    type="checkbox"
                    checked={useAddressOnFileForPickup}
                    disabled={!selectedVehicle.addressOnFile}
                    onChange={(event) => handleUseAddressOnFileForPickupChange(event.target.checked)}
                  />
                  <span>Use address on file{!selectedVehicle.addressOnFile ? ' (none on file)' : ''}</span>
                </label>
                <label className="appointment-intake-field">
                  <span>Pickup time</span>
                  <Input
                    type="time"
                    value={pickupTime}
                    onChange={(event) => setPickupTime(event.target.value)}
                    error={
                      pickupTime && !isPickupTimeValid(pickupTime, selectedDateValue, selectedTimeSlot, new Date())
                        ? 'Must be on/before the appointment time, and after the current time for today'
                        : undefined
                    }
                  />
                </label>
              </section>
            )}

            {tripType === 'both' && (
              <label className="appointment-intake-logistics__checkbox">
                <input
                  type="checkbox"
                  checked={dropoffSameAsPickup}
                  onChange={(event) => setDropoffSameAsPickup(event.target.checked)}
                />
                <span>Drop off at the same address</span>
              </label>
            )}

            {isDropoffLegNeeded && (
              <section className="appointment-intake-logistics" aria-label="Drop-off details">
                <label className="appointment-intake-field">
                  <span>Drop-off address</span>
                  <Input
                    type="text"
                    value={dropoffAddress}
                    disabled={useAddressOnFileForDropoff}
                    onChange={(event) => setDropoffAddress(event.target.value)}
                    placeholder="Enter the drop-off address"
                  />
                </label>
                <label className="appointment-intake-logistics__checkbox">
                  <input
                    type="checkbox"
                    checked={useAddressOnFileForDropoff}
                    disabled={!selectedVehicle.addressOnFile}
                    onChange={(event) => handleUseAddressOnFileForDropoffChange(event.target.checked)}
                  />
                  <span>Use address on file{!selectedVehicle.addressOnFile ? ' (none on file)' : ''}</span>
                </label>
              </section>
            )}

            {tripType && (
              <section className="appointment-intake-logistics" aria-label="Driver details">
                <label className="appointment-intake-field">
                  <span>Contact number for driver</span>
                  <Input
                    type="tel"
                    value={driverContactNumber}
                    onChange={(event) => setDriverContactNumber(event.target.value)}
                    placeholder="Mobile number"
                  />
                </label>
                <label className="appointment-intake-field">
                  <span>Notes for the driver (optional)</span>
                  <Textarea
                    rows={2}
                    maxLength={240}
                    value={driverNotes}
                    onChange={(event) => setDriverNotes(event.target.value.slice(0, 240))}
                    placeholder="Gate code, landmark, contact person, or other handover notes"
                  />
                </label>
                {tripFeeAmount !== null && (
                  <div className="appointment-intake-logistics__fee">
                    Pickup &amp; drop service: <strong>{feeFormatter.format(tripFeeAmount)}</strong>
                  </div>
                )}
              </section>
            )}
          </>
        )}

        <section aria-label="Service advisor">
          <span className="appointment-intake-schedule__label">Service advisor</span>
          <div className="appointment-intake-advisor-grid" role="radiogroup" aria-label="Service advisor">
            {advisorAssignment.sortedRoster.map((advisor) => {
              const isSelected = selectedAdvisorId === advisor.id;
              const isRecommended = advisor.id === advisorAssignment.recommendedId;
              const workloadTier = getAdvisorWorkloadTier(advisor.jobsToday, advisorAssignment.maxJobsToday);

              return (
                <button
                  key={advisor.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`${advisor.name}${isRecommended ? ', recommended' : ''}, ${advisor.jobsToday} ${advisor.jobsToday === 1 ? 'job' : 'jobs'} today`}
                  className={cn('appointment-intake-advisor-card', isSelected && 'appointment-intake-advisor-card--selected')}
                  onClick={() => setSelectedAdvisorId(advisor.id)}
                >
                  {isSelected && (
                    <span className="appointment-intake-advisor-card__check" aria-hidden="true">
                      <Check size={12} />
                    </span>
                  )}
                  <span className="appointment-intake-advisor-card__header">
                    <span className="appointment-intake-advisor-card__name">{advisor.name}</span>
                    {isRecommended && <span className="appointment-intake-advisor-card__badge">Recommended</span>}
                  </span>
                  <span className="appointment-intake-advisor-card__meta">
                    <span
                      className={cn(
                        'appointment-intake-advisor-card__status-dot',
                        `appointment-intake-advisor-card__status-dot--${workloadTier}`
                      )}
                      aria-hidden="true"
                    />
                    <span className="appointment-intake-advisor-card__meta-label">
                      {advisor.jobsToday} {advisor.jobsToday === 1 ? 'job' : 'jobs'} today
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        </div>
      </>
    );
  };

  const renderCustomerVoiceStep = () => {
    if (!selectedVehicle) {
      return null;
    }

    return (
      <>
        {renderVehicleSummaryBar()}
        <div className="appointment-intake-form appointment-intake-customer-voice">
        <section className="appointment-intake-customer-voice__panel" aria-label="Customer complaints">
          <label className="appointment-intake-customer-voice__own-words">
            <span>Write complaint in customer&apos;s words</span>
            <Textarea
              rows={3}
              maxLength={500}
              value={customerVoiceText}
              onChange={(event) => setCustomerVoiceText(event.target.value.slice(0, 500))}
              placeholder="Optional. Type anything that is not available in the complaint list."
            />
          </label>

          <header className="appointment-intake-customer-voice__header">
            <div className="appointment-intake-customer-voice__title">
              <span>Customer complaints</span>
              <strong>{selectedComplaintIds.length === 1 ? '1 selected' : `${selectedComplaintIds.length} selected`}</strong>
            </div>
            <label className="appointment-intake-customer-voice__search">
              <Search size={15} aria-hidden="true" />
              <input
                type="text"
                value={complaintSearchTerm}
                onChange={(event) => setComplaintSearchTerm(event.target.value)}
                placeholder={`Search all ${appointmentComplaintItems.length} items`}
                aria-label="Search customer complaints"
              />
              {complaintSearchTerm && (
                <button
                  type="button"
                  className="appointment-intake-customer-voice__clear"
                  onClick={() => setComplaintSearchTerm('')}
                  aria-label="Clear complaint search"
                >
                  <X size={14} />
                </button>
              )}
            </label>
          </header>

          <div className="appointment-intake-customer-voice__body">
            <nav className="appointment-intake-customer-voice__groups" aria-label="Complaint groups">
              {appointmentComplaintGroups.map((group) => {
                const isActive = !complaintSearchTerm && activeComplaintGroupId === group.id;
                const selectedCount = selectedComplaintGroupCounts[group.id];

                return (
                  <button
                    key={group.id}
                    type="button"
                    className={cn('appointment-intake-customer-voice__group', isActive && 'appointment-intake-customer-voice__group--active')}
                    onClick={() => {
                      setActiveComplaintGroupId(group.id);
                      setComplaintSearchTerm('');
                    }}
                    aria-pressed={isActive}
                  >
                    <span>{group.label}</span>
                    {selectedCount > 0 && <strong>{selectedCount}</strong>}
                  </button>
                );
              })}
            </nav>

            <div className="appointment-intake-customer-voice__list" aria-live="polite">
              {complaintSearchTerm ? (
                <div className="appointment-intake-customer-voice__list-context">Matches across all complaint groups</div>
              ) : activeComplaintGroup?.helper ? (
                <div className="appointment-intake-customer-voice__list-context">{activeComplaintGroup.helper}</div>
              ) : null}
              {filteredComplaintItems.length === 0 ? (
                <div className="appointment-intake-customer-voice__empty">
                  Nothing here matches. Search another phrase or write it in the customer&apos;s words.
                </div>
              ) : (
                filteredComplaintItems.map((complaint) => {
                  const isSelected = selectedComplaintSet.has(complaint.id);
                  const isEditing = editingComplaintId === complaint.id;
                  const remark = complaintRemarks[complaint.id]?.trim();

                  return (
                    <article
                      key={complaint.id}
                      className={cn(
                        'appointment-intake-customer-voice__complaint',
                        isSelected && 'appointment-intake-customer-voice__complaint--selected'
                      )}
                    >
                      <div className="appointment-intake-customer-voice__complaint-row">
                        <label className="appointment-intake-customer-voice__complaint-main">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleComplaint(complaint.id)}
                          />
                          <span className="appointment-intake-customer-voice__complaint-copy">
                            <strong>{complaint.name}</strong>
                            <span>{complaint.helper}</span>
                            {complaint.tags && complaint.tags.length > 0 && (
                              <span className="appointment-intake-customer-voice__tags">
                                {complaint.tags.map((tag) => (
                                  <span key={tag} className="appointment-intake-customer-voice__tag">
                                    {tag}
                                  </span>
                                ))}
                              </span>
                            )}
                          </span>
                        </label>
                        {isSelected && (
                          <button
                            type="button"
                            className="appointment-intake-customer-voice__remark-toggle"
                            onClick={() => setEditingComplaintId(isEditing ? null : complaint.id)}
                          >
                            {isEditing ? 'Done' : remark ? 'Edit remarks' : 'Add remarks'}
                          </button>
                        )}
                      </div>
                      {isSelected && isEditing && (
                        <label className="appointment-intake-customer-voice__remark-field">
                          <span>Remarks for {complaint.name}</span>
                          <Textarea
                            rows={2}
                            maxLength={240}
                            value={complaintRemarks[complaint.id] ?? ''}
                            onChange={(event) => handleComplaintRemarkChange(complaint.id, event.target.value)}
                            placeholder="Add exact customer words, noise timing, side, speed, or condition"
                          />
                        </label>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </section>
        </div>
      </>
    );
  };

  const renderReviewStep = () => {
    if (!selectedVehicle) {
      return null;
    }

    const selectedAdvisor = advisorAssignment.sortedRoster.find((advisor) => advisor.id === selectedAdvisorId);
    const scheduledAt =
      selectedDateValue && selectedTimeSlot ? combineDateWithTime(selectedDateValue, selectedTimeSlot) : null;
    const dropoffSummaryAddress = isDropoffLegNeeded
      ? (useAddressOnFileForDropoff ? selectedVehicle.addressOnFile : dropoffAddress) || '-'
      : tripType === 'both' && dropoffSameAsPickup
        ? `${(useAddressOnFileForPickup ? selectedVehicle.addressOnFile : pickupAddress) || '-'} (same as pickup)`
        : null;

    const handoverSummaryLabel =
      handoverMode === 'self-dropoff'
        ? 'Self drop-off at center'
        : tripTypeOptions.find((option) => option.value === tripType)?.title ?? 'Pickup and drop needed';

    const handoverPreviewLine =
      handoverMode === 'self-dropoff'
        ? 'Customer will drive in'
        : tripType === 'dropoff-only'
          ? 'Drop-off arranged after service'
          : pickupTime
            ? `Pickup at ${pickupTime}${tripType === 'both' ? ' · drop-off included' : ''}`
            : 'Pickup arranged';

    const scheduledDateHeadline = scheduledAt
      ? new Intl.DateTimeFormat(undefined, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(
          new Date(scheduledAt)
        )
      : null;
    const scheduledTimeHeadline = scheduledAt ? formatDateTime(scheduledAt).timeLabel : null;

    const latestHistoryEntry = selectedVehicle.history[0];
    const repeatVisitDaysAgo = latestHistoryEntry
      ? Math.max(0, Math.round((startOfDay(new Date()).getTime() - startOfDay(new Date(latestHistoryEntry.date)).getTime()) / 86_400_000))
      : null;
    const repeatVisitReason = latestHistoryEntry
      ? latestHistoryEntry.reason.charAt(0).toLowerCase() + latestHistoryEntry.reason.slice(1)
      : null;

    const overdueAdviseCount = selectedVehicle.futureAdvise?.filter((item) => item.status === 'overdue').length ?? 0;
    const upcomingAdviseCount = (selectedVehicle.futureAdvise?.length ?? 0) - overdueAdviseCount;
    const hasOpenAlerts = Boolean(
      selectedVehicle.recallCampaignReference || overdueAdviseCount || upcomingAdviseCount || selectedVehicle.hexUpdateInfo
    );

    const slotCapacity =
      selectedDateValue && selectedTimeSlot ? getSlotCapacityDetail(selectedDateValue, selectedTimeSlot, new Date()) : null;
    const slotCapacityHeadline = scheduledAt
      ? `${new Intl.DateTimeFormat(undefined, { weekday: 'short', day: '2-digit', month: 'short' }).format(new Date(scheduledAt))}, ${scheduledTimeHeadline}`
      : null;

    return (
      <div className="appointment-intake-form appointment-intake-review">
        <div className="appointment-intake-review-heading">
          <h3>Review before creating</h3>
          <p>Verify everything below — once created, the appointment reference will be generated and the customer can be notified.</p>
        </div>

        <div className="appointment-intake-review-cards">
        <div className="appointment-intake-review-cards__main">
          <div className="appointment-intake-review-card">
            <header className="appointment-intake-review-card__header">
              <span className="appointment-intake-review-card__icon" aria-hidden="true">
                <User size={14} />
              </span>
              <span className="appointment-intake-review-card__title">Customer &amp; vehicle</span>
              <button type="button" className="appointment-intake-review-card__edit" onClick={() => setActiveStep(1)}>
                Edit
              </button>
            </header>
            <div className="appointment-intake-review-card__field-grid">
              <div className="appointment-intake-review-field">
                <span className="appointment-intake-review-field__label">Customer</span>
                <span className="appointment-intake-review-field__value">{selectedVehicle.customerName}</span>
              </div>
              <div className="appointment-intake-review-field">
                <span className="appointment-intake-review-field__label">Contact</span>
                <span className="appointment-intake-review-field__value">
                  {selectedVehicle.mobileNumber}
                  <span
                    className={cn(
                      'appointment-intake-review-field__verify',
                      isMobileVerified
                        ? 'appointment-intake-review-field__verify--verified'
                        : 'appointment-intake-review-field__verify--unverified'
                    )}
                  >
                    {isMobileVerified ? <ShieldCheck size={11} aria-hidden="true" /> : <AlertTriangle size={11} aria-hidden="true" />}
                    {isMobileVerified ? 'Verified' : 'Unverified'}
                  </span>
                </span>
              </div>
              <div className="appointment-intake-review-field appointment-intake-review-field--wide">
                <span className="appointment-intake-review-field__label">Vehicle</span>
                <span className="appointment-intake-review-field__value appointment-intake-review-field__value--vehicle">
                  <span className="appointment-intake-plate">
                    <span className="appointment-intake-plate__slab">IND</span>
                    <span className="appointment-intake-plate__number">{selectedVehicle.registrationNumber}</span>
                  </span>
                  {`${selectedVehicle.model} ${selectedVehicle.variant} · ${selectedVehicle.color}`}
                </span>
              </div>
              <div className="appointment-intake-review-field">
                <span className="appointment-intake-review-field__label">Current odometer</span>
                <span className="appointment-intake-review-field__value">
                  {parsedOdometer !== null ? (
                    `${odometerFormatter.format(parsedOdometer)} km`
                  ) : (
                    <>
                      {odometerFormatter.format(selectedVehicle.odometer)} km{' '}
                      <span className="appointment-intake-review-field__muted">(last recorded)</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="appointment-intake-review-card">
            <header className="appointment-intake-review-card__header">
              <span className="appointment-intake-review-card__icon" aria-hidden="true">
                <CalendarDays size={14} />
              </span>
              <span className="appointment-intake-review-card__title">Schedule &amp; service</span>
              <button type="button" className="appointment-intake-review-card__edit" onClick={() => setActiveStep(2)}>
                Edit
              </button>
            </header>
            <div className="appointment-intake-review-card__field-grid">
              <div className="appointment-intake-review-field">
                <span className="appointment-intake-review-field__label">Date &amp; time</span>
                <span className="appointment-intake-review-field__value">
                  {scheduledDateHeadline ? `${scheduledDateHeadline} · ${scheduledTimeHeadline}` : 'No date selected'}
                </span>
              </div>
              <div className="appointment-intake-review-field">
                <span className="appointment-intake-review-field__label">Branch</span>
                <span className="appointment-intake-review-field__value">
                  {selectedVehicle.serviceBranch ?? 'Main Service Center'}
                </span>
              </div>
              <div className="appointment-intake-review-field">
                <span className="appointment-intake-review-field__label">Service type</span>
                <span className="appointment-intake-review-field__value">
                  {serviceType ? <span className="appointment-intake-review-field__chip">{serviceType}</span> : '-'}
                </span>
              </div>
              <div className="appointment-intake-review-field">
                <span className="appointment-intake-review-field__label">Pickup / drop-off</span>
                <span className="appointment-intake-review-field__value">{handoverPreviewLine}</span>
              </div>
            </div>
          </div>

          <div className="appointment-intake-review-card">
            <header className="appointment-intake-review-card__header">
              <span className="appointment-intake-review-card__icon" aria-hidden="true">
                <Truck size={14} />
              </span>
              <span className="appointment-intake-review-card__title">Handover &amp; advisor</span>
              <button type="button" className="appointment-intake-review-card__edit" onClick={() => setActiveStep(4)}>
                Edit
              </button>
            </header>
            <div className="appointment-intake-review-card__field-grid">
              <div className="appointment-intake-review-field">
                <span className="appointment-intake-review-field__label">Handover</span>
                <span className="appointment-intake-review-field__value">{handoverSummaryLabel}</span>
              </div>
              {handoverMode === 'pickup-drop' && isPickupLegNeeded && (
                <div className="appointment-intake-review-field">
                  <span className="appointment-intake-review-field__label">Pickup</span>
                  <span className="appointment-intake-review-field__value">
                    {(useAddressOnFileForPickup ? selectedVehicle.addressOnFile : pickupAddress) || '-'}
                    {pickupTime ? ` · ${pickupTime}` : ''}
                  </span>
                </div>
              )}
              {handoverMode === 'pickup-drop' && dropoffSummaryAddress && (
                <div className="appointment-intake-review-field">
                  <span className="appointment-intake-review-field__label">Drop-off</span>
                  <span className="appointment-intake-review-field__value">{dropoffSummaryAddress}</span>
                </div>
              )}
              {handoverMode === 'pickup-drop' && (
                <div className="appointment-intake-review-field">
                  <span className="appointment-intake-review-field__label">Driver contact</span>
                  <span className="appointment-intake-review-field__value">{driverContactNumber || '-'}</span>
                </div>
              )}
              {handoverMode === 'pickup-drop' && tripFeeAmount !== null && (
                <div className="appointment-intake-review-field">
                  <span className="appointment-intake-review-field__label">Pickup &amp; drop fee</span>
                  <span className="appointment-intake-review-field__value">
                    <span className="appointment-intake-review-field__fee-pill">{feeFormatter.format(tripFeeAmount)}</span>
                  </span>
                </div>
              )}
              {handoverMode === 'pickup-drop' && driverNotes && (
                <div className="appointment-intake-review-field appointment-intake-review-field--wide">
                  <span className="appointment-intake-review-field__label">Driver notes</span>
                  <span className="appointment-intake-review-field__value">{driverNotes}</span>
                </div>
              )}
              <div className="appointment-intake-review-field">
                <span className="appointment-intake-review-field__label">Service advisor</span>
                <span className="appointment-intake-review-field__value">{selectedAdvisor ? selectedAdvisor.name : '-'}</span>
              </div>
            </div>
          </div>

          <div className="appointment-intake-review-card">
            <header className="appointment-intake-review-card__header">
              <span className="appointment-intake-review-card__icon" aria-hidden="true">
                <MessageSquare size={14} />
              </span>
              <span className="appointment-intake-review-card__title">Concerns</span>
              <button type="button" className="appointment-intake-review-card__edit" onClick={() => setActiveStep(3)}>
                Edit
              </button>
            </header>
            {customerVoiceItems.length === 0 && !customerVoiceText.trim() ? (
              <p className="appointment-intake-review-card__empty">No concerns noted for this visit.</p>
            ) : (
              <>
                {customerVoiceItems.length > 0 && (
                  <div className="appointment-intake-review-card__tags">
                    {customerVoiceItems.map((item) => (
                      <span key={item.id} className="appointment-intake-review-card__tag" title={item.remark}>
                        {item.name}
                      </span>
                    ))}
                  </div>
                )}
                {customerVoiceText.trim() && (
                  <p className="appointment-intake-review-card__quote">&ldquo;{customerVoiceText.trim()}&rdquo;</p>
                )}
              </>
            )}
          </div>
        </div>

        <div className="appointment-intake-review-cards__aside">
          {selectedVehicle.repeatVisitReference && repeatVisitDaysAgo !== null && (
            <div className="appointment-intake-review-card appointment-intake-review-card--danger">
              <header className="appointment-intake-review-card__header">
                <span className="appointment-intake-review-card__icon" aria-hidden="true">
                  <AlertTriangle size={14} />
                </span>
                <span className="appointment-intake-review-card__title">Possible repeat visit</span>
              </header>
              <p className="appointment-intake-review-card__notice">
                This vehicle was serviced {repeatVisitDaysAgo} {repeatVisitDaysAgo === 1 ? 'day' : 'days'} ago for{' '}
                {repeatVisitReason}. If confirmed as a comeback, cross-check against appointment{' '}
                {selectedVehicle.repeatVisitReference}.
              </p>
            </div>
          )}

          {hasOpenAlerts && (
            <div className="appointment-intake-review-card appointment-intake-review-card--warning">
              <header className="appointment-intake-review-card__header">
                <span className="appointment-intake-review-card__icon" aria-hidden="true">
                  <AlertTriangle size={14} />
                </span>
                <span className="appointment-intake-review-card__title">Open alerts on this vehicle</span>
              </header>
              <p className="appointment-intake-review-card__notice">Plan for these during the visit:</p>
              <div className="appointment-intake-review-card__tags">
                {selectedVehicle.recallCampaignReference && (
                  <VehicleAlertChip
                    kind="recall"
                    count={1}
                    title={`Recall campaign ${selectedVehicle.recallCampaignReference}`}
                  />
                )}
                {selectedVehicle.repeatVisitReference && (
                  <VehicleAlertChip
                    kind="repeat"
                    title={`Repeat visit ${selectedVehicle.repeatVisitReference}`}
                  />
                )}
                {selectedVehicle.hexUpdateInfo && <VehicleAlertChip kind="hex-update" />}
                {overdueAdviseCount + upcomingAdviseCount > 0 && (
                  <VehicleAlertChip
                    kind="future-advise"
                    count={overdueAdviseCount + upcomingAdviseCount}
                    title={
                      overdueAdviseCount > 0
                        ? `${overdueAdviseCount} overdue, ${upcomingAdviseCount} upcoming`
                        : `${upcomingAdviseCount} upcoming`
                    }
                  />
                )}
              </div>
            </div>
          )}

          {slotCapacity && (
            <div className="appointment-intake-review-card appointment-intake-review-card--capacity">
              <header className="appointment-intake-review-card__header">
                <span className="appointment-intake-review-card__title appointment-intake-review-card__title--muted">
                  Slot capacity · {slotCapacityHeadline}
                </span>
              </header>
              <div className="appointment-intake-review-card__capacity-bar">
                <span
                  className="appointment-intake-review-card__capacity-fill"
                  style={{ width: `${(slotCapacity.bookedBays / slotCapacity.totalBays) * 100}%` }}
                />
              </div>
              <p className="appointment-intake-review-card__notice">
                {slotCapacity.bookedBays} of {slotCapacity.totalBays} bays booked — {slotCapacity.loadLabel}
              </p>
            </div>
          )}
        </div>
        </div>
      </div>
    );
  };

  const stepValidity: Record<IntakeStep, boolean> = {
    1: canContinueFromVehicle,
    2: canContinueFromSchedule,
    3: true,
    4: canContinueFromHandover,
    5: true,
  };

  const stepHints: Record<IntakeStep, string> = {
    1: 'Select a vehicle to continue.',
    2: scheduleFooterHint,
    3: 'Concerns are optional. Continue when ready.',
    4: handoverFooterHint,
    5: 'Review the details, then create the appointment.',
  };

  return (
    <div
      className={cn('confirmation-dialog appointment-intake-dialog', isOpen && 'confirmation-dialog--open appointment-intake-dialog--open')}
      aria-hidden={!isOpen}
    >
      <button
        type="button"
        className="confirmation-dialog__backdrop"
        onClick={handleClose}
        tabIndex={isOpen ? 0 : -1}
        aria-label="Close new appointment intake"
      />
      <div
        ref={containerRef}
        className="confirmation-dialog__panel appointment-intake-dialog__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
      >
        <header className="appointment-intake-dialog__header">
          <div>
            <h2 id={titleId}>New appointment</h2>
            {renderStepHeader()}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="appointment-intake-dialog__close"
            onClick={handleClose}
            aria-label="Close new appointment intake"
          >
            <X size={18} />
          </button>
        </header>

        <div className="appointment-intake-dialog__body">
          {activeStep === 1 && renderIdentifyStep()}
          {activeStep === 2 && renderScheduleStep()}
          {activeStep === 3 && renderCustomerVoiceStep()}
          {activeStep === 4 && renderHandoverStep()}
          {activeStep === 5 && renderReviewStep()}
        </div>

        <footer className="appointment-intake-dialog__footer">
          <div className="appointment-intake-dialog__footer-hint">{stepHints[activeStep]}</div>
          <div className="appointment-intake-dialog__actions">
            <button
              type="button"
              className="btn btn--outline"
              onClick={activeStep === 1 ? handleClose : () => setActiveStep((current) => (Math.max(current - 1, 1) as IntakeStep))}
            >
              {activeStep === 1 ? 'Cancel' : 'Back'}
            </button>
            {activeStep < 5 ? (
              <button
                type="button"
                className="btn btn--primary"
                disabled={!stepValidity[activeStep]}
                onClick={() => setActiveStep((current) => (Math.min(current + 1, 5) as IntakeStep))}
              >
                Next
              </button>
            ) : (
              <button type="button" className="btn btn--primary" onClick={handleCreateAppointment}>
                Create Appointment
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};

export default AppointmentNewIntakeDialog;
