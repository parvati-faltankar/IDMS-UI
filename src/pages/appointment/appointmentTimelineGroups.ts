import { formatWeekdayDayMonth } from '../../utils/dateFormat';
import type { AppointmentDocument } from './appointmentCatalogueData';
import { isSettledAppointmentStatus } from './appointmentRowDetails';
import type { AppointmentDateRangeId } from './appointmentSlotCapacity';

export type AppointmentTimelineGroupTone = 'needs-action' | 'overdue' | 'now' | 'upcoming' | 'closed';

export interface AppointmentTimelineGroup {
  id: string;
  title: string;
  /** Secondary label appended after the title, e.g. the next-hour window. */
  detail?: string;
  tone: AppointmentTimelineGroupTone;
  /** Renders the dark "Now" pill ahead of the title. */
  isNow?: boolean;
  items: AppointmentDocument[];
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

/** 24-hour wall clock, matching the timeline rows. */
function formatClockLabel(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function byScheduledAtAscending(left: AppointmentDocument, right: AppointmentDocument): number {
  return new Date(left.scheduledAt).getTime() - new Date(right.scheduledAt).getTime();
}

/**
 * Splits appointments into the timeline sections shown in the list view.
 *
 * "Today" gets clock-relative groups (overdue / needs action / next hour / later today);
 * wider ranges get one group per calendar day, since "next hour" is meaningless there.
 * Every input row lands in exactly one group — nothing is silently dropped.
 */
export function getAppointmentTimelineGroups(
  documents: AppointmentDocument[],
  range: AppointmentDateRangeId,
  now: Date = new Date()
): AppointmentTimelineGroup[] {
  const nowTime = now.getTime();
  const needsAction: AppointmentDocument[] = [];
  const closed: AppointmentDocument[] = [];
  const open: AppointmentDocument[] = [];

  documents.forEach((document) => {
    if (isSettledAppointmentStatus(document.status)) {
      closed.push(document);
      return;
    }

    // A no-show always needs a human to reschedule or cancel it, whatever the range.
    if (document.status === 'No show') {
      needsAction.push(document);
      return;
    }

    open.push(document);
  });

  const groups: AppointmentTimelineGroup[] = [];

  if (range === 'today') {
    const nextHourEnd = new Date(nowTime + 60 * 60 * 1000);
    const overdue: AppointmentDocument[] = [];
    const nextHour: AppointmentDocument[] = [];
    const later: AppointmentDocument[] = [];

    open.forEach((document) => {
      const scheduledTime = new Date(document.scheduledAt).getTime();

      if (scheduledTime < nowTime) {
        overdue.push(document);
        return;
      }

      if (scheduledTime <= nextHourEnd.getTime()) {
        nextHour.push(document);
        return;
      }

      later.push(document);
    });

    if (overdue.length > 0) {
      groups.push({
        id: 'overdue',
        title: 'Overdue',
        tone: 'overdue',
        items: overdue.sort(byScheduledAtAscending),
      });
    }

    if (needsAction.length > 0) {
      groups.push({
        id: 'needs-action',
        title: 'Needs action',
        tone: 'needs-action',
        items: needsAction.sort(byScheduledAtAscending),
      });
    }

    if (nextHour.length > 0) {
      groups.push({
        id: 'next-hour',
        title: 'Next hour',
        detail: `${formatClockLabel(now)} – ${formatClockLabel(nextHourEnd)}`,
        tone: 'now',
        isNow: true,
        items: nextHour.sort(byScheduledAtAscending),
      });
    }

    if (later.length > 0) {
      groups.push({
        id: 'later-today',
        title: 'Later today',
        tone: 'upcoming',
        items: later.sort(byScheduledAtAscending),
      });
    }
  } else {
    if (needsAction.length > 0) {
      groups.push({
        id: 'needs-action',
        title: 'Needs action',
        tone: 'needs-action',
        items: needsAction.sort(byScheduledAtAscending),
      });
    }

    const byDay = new Map<string, AppointmentDocument[]>();

    open.sort(byScheduledAtAscending).forEach((document) => {
      const dayKey = startOfDay(new Date(document.scheduledAt)).toDateString();
      const bucket = byDay.get(dayKey);

      if (bucket) {
        bucket.push(document);
        return;
      }

      byDay.set(dayKey, [document]);
    });

    const today = startOfDay(now).toDateString();
    const tomorrow = startOfDay(addDays(now, 1)).toDateString();

    byDay.forEach((items, dayKey) => {
      const dayDate = new Date(dayKey);
      const prefix = dayKey === today ? 'Today · ' : dayKey === tomorrow ? 'Tomorrow · ' : '';

      groups.push({
        id: `day-${dayKey}`,
        title: `${prefix}${formatWeekdayDayMonth(dayDate)}`,
        tone: 'upcoming',
        items,
      });
    });
  }

  if (closed.length > 0) {
    groups.push({
      id: 'closed',
      title: 'Closed',
      tone: 'closed',
      items: closed.sort(byScheduledAtAscending),
    });
  }

  return groups;
}
