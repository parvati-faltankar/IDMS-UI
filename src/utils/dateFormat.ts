import { getLocaleForLanguage, loadLanguages, resolveActiveLanguage } from '../localization/languageService';
import { loadSelectedLanguageCode } from '../localization/localizationStorage';

function getActiveLocale() {
  const languages = loadLanguages();
  const activeLanguage = resolveActiveLanguage(languages, loadSelectedLanguageCode());
  return getLocaleForLanguage(activeLanguage.code);
}

export function formatDate(date: Date | string): string {
  const parsedDate = typeof date === 'string' ? new Date(date) : date;

  return new Intl.DateTimeFormat(getActiveLocale(), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsedDate);
}

export function formatDateTime(date: string): { dateLabel: string; timeLabel: string } {
  const parsedDate = new Date(date);

  return {
    dateLabel: formatDate(parsedDate),
    timeLabel: new Intl.DateTimeFormat(getActiveLocale(), {
      hour: 'numeric',
      minute: '2-digit',
    }).format(parsedDate),
  };
}

export function formatDayMonth(date: Date | string): string {
  const parsedDate = typeof date === 'string' ? new Date(date) : date;

  return new Intl.DateTimeFormat(getActiveLocale(), {
    day: 'numeric',
    month: 'short',
  }).format(parsedDate);
}

/** Weekday + day + month, e.g. "Wed 05 Aug" — for compact date rails. */
export function formatWeekdayDayMonth(date: Date | string): string {
  const parsedDate = typeof date === 'string' ? new Date(date) : date;

  return new Intl.DateTimeFormat(getActiveLocale(), {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(parsedDate);
}

export function formatDurationShort(ms: number): string {
  const totalMinutes = Math.max(0, Math.round(Math.abs(ms) / 60000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  }

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }

  return `${minutes}m`;
}

export function getElapsedSinceLabel(fromIso: string, now: Date = new Date()): string {
  return formatDurationShort(now.getTime() - new Date(fromIso).getTime());
}

export function getPromiseDueStatus(
  promisedAtIso: string,
  now: Date = new Date()
): { timeLabel: string; deltaLabel: string; isOverdue: boolean } {
  const promisedAt = new Date(promisedAtIso);
  const diffMs = now.getTime() - promisedAt.getTime();
  const isOverdue = diffMs > 0;

  return {
    timeLabel: `due ${formatDayMonth(promisedAtIso)}, ${formatDateTime(promisedAtIso).timeLabel.toLowerCase()}`,
    deltaLabel: `${formatDurationShort(diffMs)} ${isOverdue ? 'overdue' : 'left'}`,
    isOverdue,
  };
}
