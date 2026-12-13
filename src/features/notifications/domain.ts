import { categories, type InboxCounts, type InboxOperation, type InboxQuery, type NotificationItem, type NotificationPreferences, type NotificationScope } from './types';

export const defaultPreferences = (): NotificationPreferences => Object.fromEntries(categories.map((key) => [key, 'all'])) as NotificationPreferences;
export const sameScope = (a: NotificationScope, b: NotificationScope) => a.userId === b.userId && a.workspaceId === b.workspaceId && a.role === b.role;
export const latestSequence = (item: NotificationItem) => Math.max(0, ...item.updates.map((event) => event.sequence));
export const latestAt = (item: NotificationItem) => item.updates.at(-1)?.at ?? '';
export const isUnread = (item: NotificationItem) => item.readSequence < latestSequence(item);
export const isProtected = (item: NotificationItem) => item.priority === 'critical' && item.status === 'open';
export const isSnoozed = (item: NotificationItem, now: number) => Boolean(item.snoozedUntil && Date.parse(item.snoozedUntil) > now) && !isProtected(item);
export const isActive = (item: NotificationItem, now: number) => item.delivered && (isProtected(item) || !item.archivedAt && !isSnoozed(item, now));
export const needsAttention = (item: NotificationItem, now: number) => isActive(item, now) && item.status === 'open' && (item.actionable || item.exception || isProtected(item));
export function countItems(items: NotificationItem[], now: number): InboxCounts {
  return { unread: items.filter((item) => isActive(item, now) && isUnread(item)).length,
    attention: items.filter((item) => needsAttention(item, now)).length,
    critical: items.filter((item) => item.delivered && isProtected(item)).length };
}
/** Pagination changes can retain visible results; changed filters must never reuse stale rows. */
export function sameQueryFilters(a: InboxQuery, b: InboxQuery): boolean {
  return a.view === b.view && a.search === b.search && a.category === b.category && a.priority === b.priority
    && a.unread === b.unread && a.from === b.from && a.to === b.to;
}
export function queryItems(items: NotificationItem[], query: InboxQuery, now: number): NotificationItem[] {
  const search = query.search.trim().toLocaleLowerCase();
  return items.filter((item) => {
    if (!item.delivered) return false;
    const visible = query.view === 'attention' ? needsAttention(item, now) : query.view === 'saved' ? Boolean(item.savedAt)
      : query.view === 'snoozed' ? isSnoozed(item, now) : query.view === 'archived' ? Boolean(item.archivedAt) && !isProtected(item) : isActive(item, now);
    const date = new Date(latestAt(item));
    const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return visible && (!query.category || item.category === query.category) && (!query.priority || item.priority === query.priority)
      && (!query.unread || isUnread(item)) && (!query.from || day >= query.from) && (!query.to || day <= query.to)
      && (!search || [item.title, item.explanation, item.reference, item.module, ...item.facts.map((fact) => fact.value)].join(' ').toLocaleLowerCase().includes(search));
  }).sort((a, b) => {
    if (query.view === 'saved') return (b.savedAt ?? '').localeCompare(a.savedAt ?? '') || a.id.localeCompare(b.id);
    if (query.view === 'attention') {
      const critical = Number(isProtected(b)) - Number(isProtected(a));
      const overdue = (item: NotificationItem) => item.actionable && Boolean(item.deadline && Date.parse(item.deadline) < now);
      const difference = critical || Number(overdue(b)) - Number(overdue(a)) || Number(b.priority === 'high') - Number(a.priority === 'high')
        || (a.deadline ? Date.parse(a.deadline) : Infinity) - (b.deadline ? Date.parse(b.deadline) : Infinity);
      if (difference && !Number.isNaN(difference)) return difference;
    }
    return latestAt(b).localeCompare(latestAt(a)) || a.id.localeCompare(b.id);
  });
}
export function applyOperation(item: NotificationItem, operation: InboxOperation, now: number): NotificationItem {
  if (isProtected(item) && (operation.type === 'archive' || operation.type === 'snooze')) throw new Error('criticalProtected');
  const next = { ...item, revision: item.revision + 1 };
  switch (operation.type) {
    case 'read':
      if (!Number.isSafeInteger(operation.sequence) || operation.sequence < 0) throw new Error('invalidOperation');
      next.readSequence = Math.max(item.readSequence, Math.min(operation.sequence, latestSequence(item))); break;
    case 'unread': next.readSequence = 0; break;
    case 'save': next.savedAt = operation.value ? new Date(now).toISOString() : undefined; break;
    case 'archive': next.archivedAt = new Date(now).toISOString(); next.snoozedUntil = undefined; break;
    case 'restore':
      if (operation.snoozedUntil && !Number.isFinite(Date.parse(operation.snoozedUntil))) throw new Error('invalidOperation');
      next.archivedAt = undefined;
      next.snoozedUntil = !isProtected(item) && operation.snoozedUntil && Date.parse(operation.snoozedUntil) > now ? operation.snoozedUntil : undefined;
      break;
    case 'snooze':
      if (!Number.isFinite(Date.parse(operation.until)) || Date.parse(operation.until) <= now) throw new Error('futureTime');
      next.snoozedUntil = operation.until; next.archivedAt = undefined; break;
    case 'wake': next.snoozedUntil = undefined; break;
    default: throw new Error('invalidOperation');
  }
  return next;
}
/** Called by event adapters, never by inbox actions. Independent tasks must have distinct group keys. */
export function mergeSourceUpdate(previous: NotificationItem, incoming: NotificationItem, preferences: NotificationPreferences): NotificationItem {
  if (!sameScope(previous.scope, incoming.scope) || previous.groupKey !== incoming.groupKey || previous.id !== incoming.id) throw new Error('scopeMismatch');
  const ids = new Set(previous.updates.map((event) => event.id));
  const added = incoming.updates.filter((event) => !ids.has(event.id) && event.sequence > latestSequence(previous));
  if (!added.length) return previous;
  const updates = [...previous.updates, ...added].sort((a, b) => a.sequence - b.sequence);
  const critical = isProtected(incoming);
  const delivered = previous.delivered || critical || preferences[incoming.category] === 'all' || preferences[incoming.category] === 'action' && (incoming.actionable || incoming.exception);
  return { ...incoming, updates, revision: previous.revision + 1, readSequence: previous.readSequence, savedAt: previous.savedAt,
    delivered, archivedAt: incoming.status === 'resolved' ? previous.archivedAt : undefined,
    snoozedUntil: critical ? undefined : previous.snoozedUntil };
}
export function snoozeTime(preset: 'hour' | 'tomorrow' | 'monday', now: Date): string {
  const next = new Date(now);
  if (preset === 'hour') next.setTime(next.getTime() + 3_600_000);
  else { next.setDate(next.getDate() + (preset === 'tomorrow' ? 1 : ((8 - next.getDay()) % 7 || 7))); next.setHours(9, 0, 0, 0); }
  return next.toISOString();
}
