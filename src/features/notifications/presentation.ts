import { isUnread, queryItems, sameQueryFilters } from './domain';
import type { InboxQuery, NotificationItem } from './types';

export interface ExpandedOrigin { query: InboxQuery; index: number }

const demoTitles = {
  approvals: 'A request needs your review', procurement: 'Demand is awaiting procurement',
  sales: 'Review a fulfilment commitment', service: 'A service promise needs attention',
  inventory: 'Quality hold requires investigation', finance: 'Invoice evidence needs reconciliation',
  system: 'A posting interruption needs investigation', updates: 'Workspace guidance has been updated',
};

/** Present legacy demo examples as short events without rewriting stored data or real source titles. */
export function notificationMessageTemplate(item: NotificationItem): string | null {
  const suffix = ['', '-resolved', '-later', '-archived'].find((value) => item.id === `${item.category}${value}`);
  if (suffix === undefined || item.groupKey !== `${item.category}:${item.reference}${suffix}`) return null;
  if (item.status === 'resolved' && item.title === 'Earlier example resolved') return 'event.resolved';
  return item.title === demoTitles[item.category] ? `event.${item.category}` : null;
}

/** Reading inline must not remove the context the user just opened in an unread view. */
export function retainExpandedItem(items: NotificationItem[], selected: NotificationItem | null, origin: ExpandedOrigin | null, query: InboxQuery, now: number): NotificationItem[] {
  if (!selected || !origin || !query.unread || isUnread(selected) || !sameQueryFilters(origin.query, query)
    || items.some((item) => item.id === selected.id) || !queryItems([selected], { ...query, unread: false }, now).length) return items;
  const result = [...items];
  result.splice(Math.max(0, Math.min(origin.index, result.length)), 0, selected);
  return result;
}
