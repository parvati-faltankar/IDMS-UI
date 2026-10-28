import { formatDate, formatWeekdayDayMonth } from '../../utils/dateFormat';
import type { AppointmentDocument } from './appointmentCatalogueData';
import type { AppointmentDateRangeId } from './appointmentSlotCapacity';

export interface AppointmentRowActions {
  canConvert: boolean;
  canReschedule: boolean;
  canCancel: boolean;
}

/**
 * Which row actions apply to a status:
 * - Scheduled: everything is still possible
 * - No show: the visit can only be re-booked or called off
 * - Inward / Closed / Cancelled: the appointment is settled, nothing to act on
 */
export function getAppointmentRowActions(status: AppointmentDocument['status']): AppointmentRowActions {
  if (status === 'Scheduled') {
    return { canConvert: true, canReschedule: true, canCancel: true };
  }

  if (status === 'No show') {
    return { canConvert: false, canReschedule: true, canCancel: true };
  }

  return { canConvert: false, canReschedule: false, canCancel: false };
}

export function hasAppointmentRowActions(status: AppointmentDocument['status']): boolean {
  const actions = getAppointmentRowActions(status);
  return actions.canConvert || actions.canReschedule || actions.canCancel;
}

/** 24-hour wall clock, zero-padded — no meridiem. */
export function formatAppointmentClock(scheduledAt: string): string {
  const parsed = new Date(scheduledAt);

  if (Number.isNaN(parsed.getTime())) {
    return '--:--';
  }

  return `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
}

/**
 * Standard operation times per service type. Placeholder config until real labour
 * times exist — used only to show an expected slot length on board cards.
 */
const serviceDurationMinutes: Record<string, number> = {
  Diagnosis: 30,
  'Recall campaign': 30,
  'Running repair': 45,
  'Pre-delivery inspection': 45,
  'Free service': 60,
  'General service': 90,
  'Scheduled service': 90,
  'Breakdown repair': 120,
  'Accident / insurance': 180,
  'Body repair': 240,
};

export function getAppointmentDurationLabel(serviceType: string): string {
  const minutes = serviceDurationMinutes[serviceType] ?? 60;

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;

  return remainder === 0 ? `${hours} hr` : `${hours} hr ${remainder} min`;
}

/**
 * Shared separator for row detail lines. Exported so the board stops hand-rolling
 * its own joins — the two views used different separators before this.
 */
export function joinDetailParts(parts: (string | number | undefined)[]): string {
  return parts
    .filter((part) => Boolean(part) && String(part).trim().length > 0)
    .join(' - ');
}

/** Statuses with nothing left to act on. */
const settledStatuses = new Set<AppointmentDocument['status']>(['Inward', 'Closed', 'Cancelled']);

export function isSettledAppointmentStatus(status: AppointmentDocument['status']): boolean {
  return settledStatuses.has(status);
}

/**
 * India is the only market today, so a bare 10-digit number is assumed local.
 * `tel:` without a country code is unreliable outside Android, hence the prefix.
 * Change this one constant if the deployment market changes.
 */
const DEFAULT_DIALLING_CODE = '+91';

/** Dialable href — digits only, country-code prefixed. */
export function formatAppointmentTelHref(mobileNumber: string): string {
  const digits = mobileNumber.replace(/\D/g, '');

  if (digits.length === 0) {
    return '';
  }

  if (digits.length === 10) {
    return `${DEFAULT_DIALLING_CODE}${digits}`;
  }

  return `+${digits}`;
}

/** Human-readable number — grouped for scanning, never used as the href. */
export function formatMobileDisplay(mobileNumber: string): string {
  const digits = mobileNumber.replace(/\D/g, '');

  return digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : mobileNumber;
}

export interface AppointmentContactParts {
  name: string;
  mobileDisplay: string;
  telHref: string;
}

/**
 * Returns the contact fields separately rather than as one joined string — the
 * mobile has to be wrapped in its own anchor, which a joined string prevents.
 */
export function getAppointmentContactParts(item: AppointmentDocument): AppointmentContactParts {
  return {
    name: item.customerName,
    mobileDisplay: formatMobileDisplay(item.mobileNumber),
    telHref: formatAppointmentTelHref(item.mobileNumber),
  };
}

/**
 * Secondary line: what the vehicle is and what work is booked. Service type sits
 * before the advisor because truncation eats the tail, and the booked work matters
 * more to a caller than who owns the job internally.
 */
export function getAppointmentVehicleLine(item: AppointmentDocument): string {
  return joinDetailParts([item.vehicleModel, item.serviceType, item.serviceAdvisor || 'Unassigned']);
}

/** Tertiary line: the reference a CRE quotes, and how stale the booking is. */
export function getAppointmentAuditLine(item: AppointmentDocument): string {
  return `${item.number} · booked ${formatDate(item.createdAt)}`;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function differenceInCalendarDays(left: Date, right: Date): number {
  return Math.round((startOfDay(left).getTime() - startOfDay(right).getTime()) / 86400000);
}

/**
 * Date shown in the row's leading rail.
 *
 * Derived from the range, never from the row, so every row in one render either
 * has the line or none do — the rail then never changes height row to row.
 * Single-day ranges return null: the active range chip already states the day, so
 * repeating it on every row is noise. Wider ranges always show it, because
 * `this-week` starts Monday and `this-month` starts the 1st, so both can contain
 * past dates, and a stale no-show sorts to the top of the list.
 */
export function formatAppointmentRailDate(
  scheduledAt: string,
  range: AppointmentDateRangeId,
  now: Date = new Date()
): string | null {
  if (range === 'today' || range === 'tomorrow') {
    return null;
  }

  const parsed = new Date(scheduledAt);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const dayDifference = differenceInCalendarDays(parsed, now);

  if (dayDifference === 0) {
    return 'Today';
  }

  if (dayDifference === 1) {
    return 'Tomorrow';
  }

  if (dayDifference === -1) {
    return 'Yesterday';
  }

  return formatWeekdayDayMonth(parsed);
}

