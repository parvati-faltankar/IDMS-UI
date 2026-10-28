import type { AppointmentDocument } from './appointmentCatalogueData';

export type AppointmentDateRangeId = 'today' | 'tomorrow' | 'this-week' | 'next-15-days' | 'this-month';

export interface AppointmentDateRangeOption {
  id: AppointmentDateRangeId;
  label: string;
}

export const appointmentDateRangeOptions: AppointmentDateRangeOption[] = [
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'this-week', label: 'This week' },
  { id: 'next-15-days', label: '15 days' },
  { id: 'this-month', label: 'This month' },
];

/**
 * Dealer slot configuration: how many bays the branch opens per hour.
 * Placeholder config until a real slot-configuration service exists — the booked
 * side of the ratio is always derived from actual appointments, never mocked.
 */
const appointmentHourlyCapacity: Record<number, number> = {
  8: 6,
  9: 6,
  10: 6,
  11: 6,
  12: 4,
  13: 4,
  14: 6,
  15: 6,
  16: 6,
  17: 4,
  18: 2,
};

export const appointmentSlotHours: number[] = Object.keys(appointmentHourlyCapacity)
  .map((hour) => Number(hour))
  .sort((left, right) => left - right);

export type AppointmentSlotLoadTone = 'open' | 'filling' | 'full';

export interface AppointmentSlotUtilisation {
  hour: number;
  label: string;
  booked: number;
  capacity: number;
  tone: AppointmentSlotLoadTone;
  isCurrentHour: boolean;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Monday-based start of the week containing `date`. */
function startOfWeek(date: Date): Date {
  const start = startOfDay(date);
  const weekday = start.getDay();
  const daysSinceMonday = (weekday + 6) % 7;
  return addDays(start, -daysSinceMonday);
}

function getRangeBounds(range: AppointmentDateRangeId, now: Date): { from: Date; to: Date } {
  if (range === 'today') {
    const from = startOfDay(now);
    return { from, to: addDays(from, 1) };
  }

  if (range === 'tomorrow') {
    const from = addDays(startOfDay(now), 1);
    return { from, to: addDays(from, 1) };
  }

  if (range === 'this-week') {
    const from = startOfWeek(now);
    return { from, to: addDays(from, 7) };
  }

  // No calendar equivalent for "15 days", so it reads forward from today.
  if (range === 'next-15-days') {
    const from = startOfDay(now);
    return { from, to: addDays(from, 15) };
  }

  const monthStart = startOfDay(now);
  monthStart.setDate(1);
  const monthEnd = new Date(monthStart);
  monthEnd.setMonth(monthEnd.getMonth() + 1);
  return { from: monthStart, to: monthEnd };
}

export function isAppointmentWithinRange(
  scheduledAt: string,
  range: AppointmentDateRangeId,
  now: Date = new Date()
): boolean {
  const scheduled = new Date(scheduledAt);

  if (Number.isNaN(scheduled.getTime())) {
    return false;
  }

  const { from, to } = getRangeBounds(range, now);
  const scheduledTime = scheduled.getTime();

  return scheduledTime >= from.getTime() && scheduledTime < to.getTime();
}

export function getAppointmentRangeCounts(
  documents: AppointmentDocument[],
  now: Date = new Date()
): Record<AppointmentDateRangeId, number> {
  return appointmentDateRangeOptions.reduce(
    (counts, option) => {
      counts[option.id] = documents.filter((document) => isAppointmentWithinRange(document.scheduledAt, option.id, now)).length;
      return counts;
    },
    { today: 0, tomorrow: 0, 'this-week': 0, 'next-15-days': 0, 'this-month': 0 } as Record<
      AppointmentDateRangeId,
      number
    >
  );
}

function getSlotLoadTone(booked: number, capacity: number): AppointmentSlotLoadTone {
  if (capacity <= 0 || booked >= capacity) {
    return 'full';
  }

  return booked / capacity > 0.5 ? 'filling' : 'open';
}

/** 24-hour hour marker, matching the timeline's clock format. */
export function formatAppointmentSlotHour(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

/**
 * Booked-vs-available per opening hour for a single day. `booked` counts real
 * appointments (cancelled ones excluded — a cancelled slot is available again).
 */
export function getAppointmentSlotUtilisation(
  documents: AppointmentDocument[],
  targetDate: Date,
  now: Date = new Date()
): AppointmentSlotUtilisation[] {
  const dayStart = startOfDay(targetDate);
  const dayEnd = addDays(dayStart, 1);
  const isToday = startOfDay(now).getTime() === dayStart.getTime();

  const bookedByHour = new Map<number, number>();

  documents.forEach((document) => {
    if (document.status === 'Cancelled') {
      return;
    }

    const scheduled = new Date(document.scheduledAt);

    if (Number.isNaN(scheduled.getTime())) {
      return;
    }

    const scheduledTime = scheduled.getTime();

    if (scheduledTime < dayStart.getTime() || scheduledTime >= dayEnd.getTime()) {
      return;
    }

    const hour = scheduled.getHours();
    bookedByHour.set(hour, (bookedByHour.get(hour) ?? 0) + 1);
  });

  return appointmentSlotHours.map((hour) => {
    const capacity = appointmentHourlyCapacity[hour] ?? 0;
    const booked = Math.min(bookedByHour.get(hour) ?? 0, capacity);

    return {
      hour,
      label: formatAppointmentSlotHour(hour),
      booked,
      capacity,
      tone: getSlotLoadTone(booked, capacity),
      isCurrentHour: isToday && now.getHours() === hour,
    };
  });
}
