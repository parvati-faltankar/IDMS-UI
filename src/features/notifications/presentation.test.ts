import { describe, expect, it } from 'vitest';
import { applyOperation } from './domain';
import { createDemoItems } from './fixtures';
import { notificationMessageTemplate, retainExpandedItem } from './presentation';
import { initialQuery } from './types';
import { notificationTranslations } from './translations';

const now = Date.parse('2026-11-20T10:00:00Z');
const query = { ...initialQuery, unread: true };
const original = createDemoItems({ userId: 'user', workspaceId: 'demo', role: 'manager' }, now).find((item) => item.id === 'procurement')!;
const read = applyOperation(original, { type: 'read', sequence: 2 }, now);
const origin = { query, index: 1 };

describe('inline notification context', () => {
  it('keeps newly read context at its original position without mutating the feed', () => {
    const items = [{ ...original, id: 'before' }, { ...original, id: 'after' }];
    expect(retainExpandedItem(items, read, origin, query, now).map((item) => item.id)).toEqual(['before', 'procurement', 'after']);
    expect(items).toHaveLength(2);
  });
  it('does not retain context after collapse or when it already appears in results', () => {
    const items = [read];
    expect(retainExpandedItem(items, read, origin, query, now)).toBe(items);
    expect(retainExpandedItem([], null, origin, query, now)).toEqual([]);
  });
  it('does not carry an old selection into a changed filter or view', () => {
    for (const changed of [{ search: 'another' }, { view: 'saved' as const }, { category: 'sales' as const }, { unread: false }]) {
      expect(retainExpandedItem([], read, origin, { ...query, ...changed }, now)).toEqual([]);
    }
  });
  it('allows pagination changes while retaining the selected context', () => {
    expect(retainExpandedItem([], read, origin, { ...query, limit: 100 }, now)).toEqual([read]);
  });
  it('does not retain work intentionally archived or snoozed out of the active view', () => {
    for (const operation of [{ type: 'archive' as const }, { type: 'snooze' as const, until: new Date(now + 1000).toISOString() }]) {
      expect(retainExpandedItem([], applyOperation(read, operation, now), origin, query, now)).toEqual([]);
    }
  });
  it('does not resurrect resolved work in attention or an unsaved item in Saved', () => {
    expect(retainExpandedItem([], { ...read, status: 'resolved' }, origin, query, now)).toEqual([]);
    const savedQuery = { ...query, view: 'saved' as const };
    expect(retainExpandedItem([], read, { ...origin, query: savedQuery }, savedQuery, now)).toEqual([]);
  });
});

describe('event-first demo presentation', () => {
  it('converts only recognized persisted demo examples, without changing the stored item', () => {
    const before = structuredClone(original);
    expect(notificationMessageTemplate(original)).toBe('event.procurement');
    expect(original).toEqual(before);
  });
  it('preserves a real or newly changed source title instead of replacing it with generic demo text', () => {
    expect(notificationMessageTemplate({ ...original, title: 'Supplier confirmed a revised date' })).toBeNull();
    expect(notificationMessageTemplate({ ...original, id: 'live-task-1' })).toBeNull();
    expect(notificationMessageTemplate({ ...original, groupKey: 'different-task' })).toBeNull();
  });
  it('presents resolved demo events as resolved rather than requesting action again', () => {
    const resolved = createDemoItems(original.scope, now).find((item) => item.id === 'procurement-resolved')!;
    expect(notificationMessageTemplate(resolved)).toBe('event.resolved');
  });
  it('has localized event sentences with entity placeholders only where needed', () => {
    for (const item of createDemoItems(original.scope, now)) {
      const key = notificationMessageTemplate(item);
      expect(key).not.toBeNull();
      for (const language of ['en', 'hi', 'ar', 'ta', 'mr']) {
        const template = notificationTranslations[`notifications.${key}`][language];
        expect(template.trim()).not.toBe('');
        expect(template.split('{reference}')).toHaveLength(key === 'event.updates' ? 1 : 2);
      }
    }
  });
});
