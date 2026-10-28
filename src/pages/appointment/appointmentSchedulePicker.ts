export type SlotCapacityStatus = 'open' | 'filling' | 'full';

export interface ScheduleDateOption {
  value: string;
  label: string;
}

/** Bookable slots: 09:00–18:00 at 30-minute intervals. */
export const APPOINTMENT_TIME_SLOTS: string[] = (() => {
  const slots: string[] = [];
  for (let hour = 9; hour <= 18; hour += 1) {
    slots.push(`${String(hour).padStart(2, '0')}:00`);
    if (hour < 18) {
      slots.push(`${String(hour).padStart(2, '0')}:30`);
    }
  }
  return slots;
})();

export function formatDateValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Today, Tomorrow, then the next three calendar dates. */
export function generateAppointmentDateOptions(referenceDate: Date): ScheduleDateOption[] {
  const options: ScheduleDateOption[] = [];

  for (let offset = 0; offset < 5; offset += 1) {
    const date = new Date(referenceDate);
    date.setDate(date.getDate() + offset);
    const value = formatDateValue(date);
    const label =
      offset === 0
        ? 'Today'
        : offset === 1
          ? 'Tomorrow'
          : date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

    options.push({ value, label });
  }

  return options;
}

export function combineDateWithTime(dateValue: string, time: string): string {
  const [hoursPart, minutesPart] = time.split(':');
  const combined = new Date(`${dateValue}T00:00:00`);
  const hours = Number(hoursPart);
  const minutes = Number(minutesPart);

  if (Number.isFinite(hours) && Number.isFinite(minutes)) {
    combined.setHours(hours, minutes, 0, 0);
  }

  return combined.toISOString();
}

export function hashAppointmentSlotKey(key: string): number {
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }
  return hash;
}

/**
 * Decorative slot load, derived from a stable hash so a given slot always renders
 * the same tone. Past slots are treated as unavailable.
 */
export function getSlotCapacityStatus(dateValue: string, time: string, now: Date): SlotCapacityStatus {
  const slotInstant = new Date(combineDateWithTime(dateValue, time));

  if (slotInstant.getTime() <= now.getTime()) {
    return 'full';
  }

  const bucket = hashAppointmentSlotKey(`${dateValue}T${time}`) % 10;

  if (bucket < 6) {
    return 'open';
  }

  if (bucket < 9) {
    return 'filling';
  }

  return 'full';
}
