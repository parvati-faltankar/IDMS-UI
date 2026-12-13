import { describe, expect, it } from 'vitest';
import { applyOperation, countItems, defaultPreferences, isUnread, mergeSourceUpdate, queryItems, sameQueryFilters, snoozeTime } from './domain';
import { createDemoItems } from './fixtures';
import { initialQuery, type NotificationItem, type NotificationScope } from './types';

const now = new Date('2026-11-20T10:00:00Z').getTime();
const scope: NotificationScope = { userId: 'user', workspaceId: 'branch', role: 'manager' };
const sample = () => createDemoItems(scope, now).find((item) => item.id === 'procurement')!;
const update = (item: NotificationItem, overrides: Partial<NotificationItem> = {}): NotificationItem => ({ ...item, ...overrides, updates: [...item.updates, { id: 'new-event', sequence: 3, at: new Date(now).toISOString(), text: 'New source update' }] });

describe('notification business and inbox boundaries', () => {
  it('keeps read work actionable without changing its source status', () => {
    const item = applyOperation(sample(), { type: 'read', sequence: 2 }, now);
    expect(isUnread(item)).toBe(false);
    expect(queryItems([item], initialQuery, now)).toHaveLength(1);
    expect(item.status).toBe('open');
  });
  it('can have an empty attention view while the bell still has an unread announcement', () => {
    const item = createDemoItems(scope, now).find((entry) => entry.id === 'updates')!;
    expect(queryItems([item], initialQuery, now)).toHaveLength(0);
    expect(countItems([item], now)).toEqual({ attention: 0, critical: 0, unread: 1 });
  });
  it('counts grouped updates once and does not read an arrival newer than the displayed sequence', () => {
    const item = update(sample());
    const read = applyOperation(item, { type: 'read', sequence: 2 }, now);
    expect(isUnread(read)).toBe(true);
    expect(countItems([read], now).unread).toBe(1);
  });
  it('protects unresolved critical items regardless of read state', () => {
    const critical = { ...sample(), priority: 'critical' as const, readSequence: 2 };
    expect(() => applyOperation(critical, { type: 'archive' }, now)).toThrow('criticalProtected');
    expect(() => applyOperation(critical, { type: 'snooze', until: new Date(now + 1000).toISOString() }, now)).toThrow('criticalProtected');
    expect(queryItems([critical], initialQuery, now)).toHaveLength(1);
    expect(applyOperation({ ...critical, status: 'resolved' }, { type: 'archive' }, now).archivedAt).toBeDefined();
  });
  it('keeps bookmarks independently visible after archiving', () => {
    let item = applyOperation(sample(), { type: 'save', value: true }, now);
    item = applyOperation(item, { type: 'archive' }, now);
    expect(queryItems([item], { ...initialQuery, view: 'all' }, now)).toHaveLength(0);
    expect(queryItems([item], { ...initialQuery, view: 'saved' }, now)).toHaveLength(1);
    expect(queryItems([item], { ...initialQuery, view: 'archived' }, now)).toHaveLength(1);
  });
  it('wakes snoozes without manufacturing an unread state', () => {
    const item = applyOperation({ ...sample(), readSequence: 2 }, { type: 'snooze', until: new Date(now + 1000).toISOString() }, now);
    expect(countItems([item], now).attention).toBe(0);
    expect(countItems([item], now + 1001)).toEqual({ attention: 1, critical: 0, unread: 0 });
    expect(() => applyOperation(item, { type: 'snooze', until: 'invalid' }, now)).toThrow('futureTime');
  });
  it('ranks critical, overdue action, priority and earliest deadline deterministically', () => {
    const base = sample();
    const items = [
      { ...base, id: 'later', deadline: new Date(now + 5000).toISOString() },
      { ...base, id: 'soon', deadline: new Date(now + 1000).toISOString() },
      { ...base, id: 'overdue', priority: 'normal' as const, deadline: new Date(now - 1000).toISOString() },
      { ...base, id: 'critical', priority: 'critical' as const, deadline: undefined },
    ];
    expect(queryItems(items, initialQuery, now).map((item) => item.id)).toEqual(['critical', 'overdue', 'soon', 'later']);
  });
  it('filters search/context, category, priority and unread independently', () => {
    const items = createDemoItems(scope, now);
    const matches = queryItems(items, { ...initialQuery, view: 'all', search: 'PR-2025', category: 'procurement', priority: 'high', unread: true }, now);
    expect(matches.map((item) => item.id)).toEqual(['procurement']);
  });
  it('deduplicates repeated source events and rejects unrelated grouping identities', () => {
    const item = sample(); expect(mergeSourceUpdate(item, structuredClone(item), defaultPreferences())).toBe(item);
    expect(() => mergeSourceUpdate(item, update(item, { groupKey: 'another-task' }), defaultPreferences())).toThrow('scopeMismatch');
  });
  it('reopens archived ordinary arrivals, respects snooze and clears both on critical escalation', () => {
    const item = { ...sample(), archivedAt: new Date(now - 1000).toISOString(), snoozedUntil: new Date(now + 5000).toISOString() };
    const next = mergeSourceUpdate(item, update(item), defaultPreferences());
    expect(next.archivedAt).toBeUndefined(); expect(next.snoozedUntil).toBe(item.snoozedUntil);
    const critical = mergeSourceUpdate(item, update(item, { priority: 'critical' }), defaultPreferences());
    expect(critical.archivedAt).toBeUndefined(); expect(critical.snoozedUntil).toBeUndefined();
  });
  it('does not reopen archived work for a resolution event', () => {
    const item = { ...sample(), archivedAt: new Date(now - 1000).toISOString() };
    const next = mergeSourceUpdate(item, update(item, { status: 'resolved' }), defaultPreferences());
    expect(next.archivedAt).toBe(item.archivedAt);
    expect(queryItems([next], initialQuery, now)).toEqual([]);
  });
  it('keeps visible rows during pagination but never reuses them across different filters', () => {
    expect(sameQueryFilters(initialQuery, { ...initialQuery, limit: 100 })).toBe(true);
    for (const changed of [{ view: 'saved' as const }, { search: 'PR' }, { category: 'sales' as const }, { priority: 'high' as const }, { unread: true }, { from: '2026-11-01' }, { to: '2026-11-30' }]) {
      expect(sameQueryFilters(initialQuery, { ...initialQuery, ...changed })).toBe(false);
    }
  });
  it('restores the original snooze when undoing an archive, without reviving an expired snooze', () => {
    const until = new Date(now + 5000).toISOString();
    const original = applyOperation(sample(), { type: 'snooze', until }, now);
    const archived = applyOperation(original, { type: 'archive' }, now);
    const restored = applyOperation(archived, { type: 'restore', snoozedUntil: original.snoozedUntil }, now);
    expect(restored.snoozedUntil).toBe(until);
    expect(queryItems([restored], { ...initialQuery, view: 'snoozed' }, now)).toHaveLength(1);
    expect(applyOperation(archived, { type: 'restore', snoozedUntil: until }, now + 6000).snoozedUntil).toBeUndefined();
  });
  it('rejects invalid read watermarks instead of corrupting persisted state', () => {
    for (const sequence of [NaN, Infinity, -1, 1.5]) expect(() => applyOperation(sample(), { type: 'read', sequence }, now)).toThrow('invalidOperation');
  });
  it('calculates local-calendar snooze presets including next Monday when already Monday', () => {
    const friday = new Date(2026, 10, 20, 22, 30);
    const tomorrow = new Date(snoozeTime('tomorrow', friday));
    expect([tomorrow.getDate(), tomorrow.getHours(), tomorrow.getMinutes()]).toEqual([21, 9, 0]);
    const monday = new Date(2026, 10, 23, 8);
    expect(new Date(snoozeTime('monday', monday)).getDate()).toBe(30);
    expect(Date.parse(snoozeTime('hour', friday)) - friday.getTime()).toBe(3_600_000);
  });
});
