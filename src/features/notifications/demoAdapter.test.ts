import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDemoAdapter, scopeKey, STORAGE_PREFIX } from './demoAdapter';
import { isUnread, latestSequence } from './domain';
import { initialQuery, type InboxOperation, type NotificationScope } from './types';

const scope: NotificationScope = { userId: 'demo', workspaceId: 'branch-a', role: 'manager' };
const now = Date.parse('2026-11-20T10:00:00Z');
function setup() {
  const values = new Map<string, string>([['documents:so:v1', 'existing-orders'], ['app-theme', 'existing-theme']]);
  const setItem = vi.fn((key: string, value: string) => { values.set(key, value); });
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem };
  return { values, setItem, storage, adapter: createDemoAdapter(() => storage, () => now) };
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('isolated demo inbox persistence', () => {
  it('seeds once, survives reload, and never writes transaction/theme keys', async () => {
    const { values, storage, adapter, setItem } = setup();
    const item = await adapter.getDetails(scope, 'procurement');
    await adapter.mutate(scope, [{ id: item.id, expectedRevision: item.revision, operation: { type: 'archive' } }]);
    const reloaded = createDemoAdapter(() => storage, () => now);
    expect((await reloaded.list(scope, { ...initialQuery, view: 'archived' })).items.some((entry) => entry.id === item.id)).toBe(true);
    expect((await reloaded.getDetails(scope, item.id)).archivedAt).toBeDefined();
    expect(values.get('documents:so:v1')).toBe('existing-orders'); expect(values.get('app-theme')).toBe('existing-theme');
    expect(setItem.mock.calls.every(([key]) => key.startsWith(STORAGE_PREFIX))).toBe(true);
  });
  it('isolates roles and workspaces and rejects reading another scope record', async () => {
    const { adapter, values } = setup();
    const buyer = { ...scope, role: 'procurement' as const };
    await adapter.getDetails(buyer, 'procurement'); await adapter.getDetails(scope, 'procurement');
    expect(scopeKey(buyer)).not.toBe(scopeKey(scope));
    expect(scopeKey({ ...scope, workspaceId: 'branch-b' })).not.toBe(scopeKey(scope));
    expect(scopeKey({ ...scope, userId: 'other-user' })).not.toBe(scopeKey(scope));
    values.set(scopeKey(buyer), values.get(scopeKey(scope))!);
    await expect(adapter.list(buyer, initialQuery)).rejects.toThrow('invalidStorage');
  });
  it('persists every inbox action through fresh adapter instances without changing source data', async () => {
    const { adapter, storage, values } = setup();
    const original = await adapter.getDetails(scope, 'procurement');
    const until = new Date(now + 3_600_000).toISOString();
    const act = async (operation: InboxOperation) => {
      const writer = createDemoAdapter(() => storage, () => now);
      const current = await writer.getDetails(scope, original.id);
      const [committed] = await writer.mutate(scope, [{ id: current.id, expectedRevision: current.revision, operation }]);
      const reloaded = createDemoAdapter(() => storage, () => now);
      const persisted = await reloaded.getDetails(scope, original.id);
      expect(persisted).toEqual(committed);
      expect(persisted.updates).toEqual(original.updates);
      expect(persisted.status).toBe(original.status);
      expect(persisted.facts).toEqual(original.facts);
      return { persisted, reloaded };
    };
    expect(isUnread((await act({ type: 'read', sequence: latestSequence(original) })).persisted)).toBe(false);
    expect(isUnread((await act({ type: 'unread' })).persisted)).toBe(true);
    expect((await act({ type: 'save', value: true })).persisted.savedAt).toBeDefined();
    const snoozed = await act({ type: 'snooze', until });
    expect((await snoozed.reloaded.list(scope, { ...initialQuery, view: 'snoozed' })).items.map((item) => item.id)).toContain(original.id);
    const archived = await act({ type: 'archive' });
    expect(archived.persisted.snoozedUntil).toBeUndefined();
    expect((await archived.reloaded.list(scope, { ...initialQuery, view: 'saved' })).items.map((item) => item.id)).toContain(original.id);
    const undone = await act({ type: 'restore', snoozedUntil: until });
    expect(undone.persisted.archivedAt).toBeUndefined(); expect(undone.persisted.snoozedUntil).toBe(until);
    expect((await act({ type: 'wake' })).persisted.snoozedUntil).toBeUndefined();
    await act({ type: 'archive' });
    expect((await act({ type: 'restore' })).persisted.archivedAt).toBeUndefined();
    expect((await act({ type: 'save', value: false })).persisted.savedAt).toBeUndefined();
    expect(values.get('documents:so:v1')).toBe('existing-orders');
    expect(values.get('app-theme')).toBe('existing-theme');
  });
  it('persists preferences, rejects outdated saves, and permits a retry with a fresh revision', async () => {
    const { adapter, storage } = setup();
    const draft = await adapter.getPreferences(scope);
    const preferences = { ...draft.preferences, procurement: 'action' as const, updates: 'muted' as const };
    await adapter.setPreferences(scope, preferences, draft.revision);
    const reloaded = createDemoAdapter(() => storage, () => now);
    expect((await reloaded.getPreferences(scope)).preferences).toEqual(preferences);
    await expect(reloaded.setPreferences(scope, draft.preferences, draft.revision)).rejects.toThrow('stale');
    expect((await reloaded.getPreferences(scope)).preferences).toEqual(preferences);
    const fresh = await reloaded.getPreferences(scope);
    await reloaded.setPreferences(scope, draft.preferences, fresh.revision);
    expect((await adapter.getPreferences(scope)).preferences).toEqual(draft.preferences);
  });
  it('retains newer unread events when a displayed read watermark is committed after an update', async () => {
    const { adapter, storage } = setup();
    const displayed = await adapter.getDetails(scope, 'procurement');
    const sequence = latestSequence(displayed);
    await adapter.receiveDemoUpdate(scope, { ...displayed, updates: [...displayed.updates, { id: 'newer', sequence: sequence + 1, at: new Date(now).toISOString(), text: 'New follow-up' }] });
    await expect(adapter.mutate(scope, [{ id: displayed.id, expectedRevision: displayed.revision, operation: { type: 'read', sequence } }])).rejects.toThrow('stale');
    const fresh = await adapter.getDetails(scope, displayed.id);
    await adapter.mutate(scope, [{ id: fresh.id, expectedRevision: fresh.revision, operation: { type: 'read', sequence } }]);
    const persisted = await createDemoAdapter(() => storage, () => now).getDetails(scope, displayed.id);
    expect(persisted.readSequence).toBe(sequence); expect(isUnread(persisted)).toBe(true);
  });
  it('preserves incompatible and corrupt data until explicit demo-only reset', async () => {
    const { adapter, values } = setup(); values.set(scopeKey(scope), '{"schemaVersion":999,"important":"keep"}');
    await expect(adapter.list(scope, initialQuery)).rejects.toThrow('invalidStorage');
    expect(values.get(scopeKey(scope))).toContain('keep');
    await adapter.resetDemo(scope);
    expect((await adapter.list(scope, initialQuery)).items.length).toBeGreaterThan(0);
    expect(values.get('documents:so:v1')).toBe('existing-orders');
  });
  it('rejects duplicate group identities and malformed event watermarks without overwriting stored data', async () => {
    const { adapter, values } = setup(); await adapter.list(scope, initialQuery);
    const raw = values.get(scopeKey(scope))!;
    const invalid = JSON.parse(raw);
    invalid.items[1].groupKey = invalid.items[0].groupKey;
    values.set(scopeKey(scope), JSON.stringify(invalid));
    await expect(adapter.list(scope, initialQuery)).rejects.toThrow('invalidStorage');
    expect(values.get(scopeKey(scope))).toBe(JSON.stringify(invalid));
    const badSequence = JSON.parse(raw); badSequence.items[0].readSequence = 100;
    values.set(scopeKey(scope), JSON.stringify(badSequence));
    await expect(adapter.list(scope, initialQuery)).rejects.toThrow('invalidStorage');
  });
  it('rejects admission of a second identity for an existing task group', async () => {
    const { adapter } = setup(); const item = await adapter.getDetails(scope, 'procurement');
    await expect(adapter.receiveDemoUpdate(scope, { ...item, id: 'different-id' })).rejects.toThrow('unavailable');
    expect((await adapter.getDetails(scope, item.id)).revision).toBe(item.revision);
  });
  it('invalidates other-tab item and preference snapshots after demo reset', async () => {
    const { adapter, storage } = setup(); const other = createDemoAdapter(() => storage, () => now);
    const item = await other.getDetails(scope, 'procurement'); const prefs = await other.getPreferences(scope);
    await adapter.resetDemo(scope);
    await expect(other.mutate(scope, [{ id: item.id, expectedRevision: item.revision, operation: { type: 'archive' } }])).rejects.toThrow('stale');
    await expect(other.setPreferences(scope, prefs.preferences, prefs.revision)).rejects.toThrow('stale');
    const after = await adapter.getDetails(scope, item.id); await adapter.resetDemo(scope);
    expect((await adapter.getDetails(scope, item.id)).revision).toBeGreaterThan(after.revision);
  });
  it('rejects an invalid read mutation without any storage write', async () => {
    const { adapter, values, setItem } = setup(); const item = await adapter.getDetails(scope, 'procurement');
    const before = values.get(scopeKey(scope)); setItem.mockClear();
    await expect(adapter.mutate(scope, [{ id: item.id, expectedRevision: item.revision, operation: { type: 'read', sequence: NaN } }])).rejects.toThrow('unavailable');
    expect(values.get(scopeKey(scope))).toBe(before); expect(setItem).not.toHaveBeenCalled();
  });
  it('reports storage failure without applying or falsely returning a successful mutation', async () => {
    const { adapter, values, setItem } = setup(); const item = await adapter.getDetails(scope, 'procurement'); const before = values.get(scopeKey(scope));
    setItem.mockImplementation(() => { throw new Error('quota'); });
    await expect(adapter.mutate(scope, [{ id: item.id, expectedRevision: 1, operation: { type: 'archive' } }])).rejects.toThrow('storageError');
    expect(values.get(scopeKey(scope))).toBe(before);
  });
  it('rejects stale revisions from another adapter instance', async () => {
    const { adapter, storage } = setup(); const other = createDemoAdapter(() => storage, () => now);
    const item = await adapter.getDetails(scope, 'procurement');
    await other.mutate(scope, [{ id: item.id, expectedRevision: item.revision, operation: { type: 'save', value: true } }]);
    await expect(adapter.mutate(scope, [{ id: item.id, expectedRevision: item.revision, operation: { type: 'archive' } }])).rejects.toThrow('stale');
    expect((await adapter.getDetails(scope, item.id)).savedAt).toBeDefined();
  });
  it('recovers from blocked reads without seeding over existing inbox data', async () => {
    const { adapter, storage, values, setItem } = setup();
    const original = await adapter.getPreferences(scope);
    const raw = values.get(scopeKey(scope)); setItem.mockClear();
    let blocked = true;
    const reader = createDemoAdapter(() => ({ ...storage, getItem: (key) => {
      if (blocked) throw new Error('blocked');
      return storage.getItem(key);
    } }), () => now);
    await expect(reader.list(scope, initialQuery)).rejects.toThrow('storageError');
    await expect(reader.getPreferences(scope)).rejects.toThrow('storageError');
    await expect(reader.resetDemo(scope)).rejects.toThrow('storageError');
    expect(setItem).not.toHaveBeenCalled(); expect(values.get(scopeKey(scope))).toBe(raw);
    blocked = false;
    expect(await reader.getPreferences(scope)).toEqual(original);
    expect((await reader.list(scope, initialQuery)).items.length).toBeGreaterThan(0);
    expect(setItem).not.toHaveBeenCalled();
  });
  it('preserves preferences after a failed write and accepts retry without resetting the inbox', async () => {
    const { adapter, storage, values, setItem } = setup();
    const snapshot = await adapter.getPreferences(scope);
    const preferences = { ...snapshot.preferences, updates: 'muted' as const };
    const before = values.get(scopeKey(scope));
    setItem.mockImplementationOnce(() => { throw new Error('quota'); });
    await expect(adapter.setPreferences(scope, preferences, snapshot.revision)).rejects.toThrow('storageError');
    expect(values.get(scopeKey(scope))).toBe(before);
    expect(await adapter.getPreferences(scope)).toEqual(snapshot);
    await adapter.setPreferences(scope, preferences, snapshot.revision);
    expect((await createDemoAdapter(() => storage, () => now).getPreferences(scope)).preferences).toEqual(preferences);
    expect(values.get('documents:so:v1')).toBe('existing-orders');
  });
  it('does not let a rejected queued action block the next valid action', async () => {
    const { adapter } = setup(); const item = await adapter.getDetails(scope, 'procurement');
    const invalid = adapter.mutate(scope, [{ id: item.id, expectedRevision: item.revision - 1, operation: { type: 'archive' } }]);
    const valid = adapter.mutate(scope, [{ id: item.id, expectedRevision: item.revision, operation: { type: 'save', value: true } }]);
    await expect(invalid).rejects.toThrow('stale');
    await expect(valid).resolves.toMatchObject([{ id: item.id, savedAt: new Date(now).toISOString() }]);
    expect((await adapter.getDetails(scope, item.id)).archivedAt).toBeUndefined();
  });
  it('validates an entire bulk snapshot before writing anything', async () => {
    const { adapter, values } = setup(); const before = await adapter.list(scope, initialQuery); const raw = values.get(scopeKey(scope));
    await expect(adapter.mutate(scope, [
      { id: 'procurement', expectedRevision: 1, operation: { type: 'archive' } },
      { id: 'system', expectedRevision: 1, operation: { type: 'archive' } },
    ])).rejects.toThrow('criticalProtected');
    expect(values.get(scopeKey(scope))).toBe(raw); expect((await adapter.list(scope, initialQuery)).counts).toEqual(before.counts);
  });
  it('does not undo an archive over a newer critical escalation', async () => {
    const { adapter } = setup(); const item = await adapter.getDetails(scope, 'procurement');
    const [archived] = await adapter.mutate(scope, [{ id: item.id, expectedRevision: 1, operation: { type: 'archive' } }]);
    await adapter.receiveDemoUpdate(scope, { ...archived, priority: 'critical', updates: [...archived.updates, { id: 'escalated', sequence: 3, at: new Date(now).toISOString(), text: 'Critical' }] });
    await expect(adapter.mutate(scope, [{ id: item.id, expectedRevision: archived.revision, operation: { type: 'restore' } }])).rejects.toThrow('stale');
    expect((await adapter.getDetails(scope, item.id)).archivedAt).toBeUndefined();
  });
  it('allows the same Undo snapshot to retry after a failed storage write', async () => {
    const { adapter, storage, setItem } = setup();
    const item = await adapter.getDetails(scope, 'procurement');
    const [archived] = await adapter.mutate(scope, [{ id: item.id, expectedRevision: item.revision, operation: { type: 'archive' } }]);
    const undo = [{ id: item.id, expectedRevision: archived.revision, operation: { type: 'restore' as const } }];
    setItem.mockImplementationOnce(() => { throw new Error('quota'); });
    await expect(adapter.mutate(scope, undo)).rejects.toThrow('storageError');
    expect(await adapter.getDetails(scope, item.id)).toEqual(archived);
    const [restored] = await adapter.mutate(scope, undo);
    expect(restored.archivedAt).toBeUndefined();
    expect(await createDemoAdapter(() => storage, () => now).getDetails(scope, item.id)).toEqual(restored);
  });
  it('returns persisted bulk read snapshots that support the next inline action', async () => {
    const { adapter } = setup();
    const page = await adapter.list(scope, { ...initialQuery, view: 'all', unread: true });
    expect(page.items.length).toBeGreaterThan(1);
    const changed = await adapter.mutate(scope, page.items.map((item) => ({ id: item.id, expectedRevision: item.revision, operation: { type: 'read' as const, sequence: latestSequence(item) } })));
    for (const item of changed) {
      expect(isUnread(item)).toBe(false);
      expect(await adapter.getDetails(scope, item.id)).toEqual(item);
    }
    const expanded = changed[0];
    const [unread] = await adapter.mutate(scope, [{ id: expanded.id, expectedRevision: expanded.revision, operation: { type: 'unread' } }]);
    expect(isUnread(unread)).toBe(true);
    expect(unread.status).toBe(expanded.status);
    expect(unread.updates).toEqual(expanded.updates);
  });
  it('applies preferences to future delivery while retaining historical items and critical alerts', async () => {
    const { adapter } = setup(); const item = await adapter.getDetails(scope, 'procurement'); const prefs = await adapter.getPreferences(scope);
    await adapter.setPreferences(scope, { ...prefs.preferences, procurement: 'muted' }, prefs.revision);
    const incoming = { ...item, id: 'new-normal', groupKey: 'new-normal', updates: [{ id: 'normal', sequence: 1, at: new Date(now).toISOString(), text: 'New' }] };
    await adapter.receiveDemoUpdate(scope, incoming);
    await expect(adapter.getDetails(scope, 'new-normal')).rejects.toThrow('unavailable');
    await adapter.receiveDemoUpdate(scope, { ...incoming, id: 'new-critical', groupKey: 'new-critical', priority: 'critical' });
    expect((await adapter.getDetails(scope, 'new-critical')).delivered).toBe(true);
    expect((await adapter.getDetails(scope, item.id)).delivered).toBe(true);
  });
  it('deduplicates incoming events without advancing revision or unread count', async () => {
    const { adapter } = setup(); const item = await adapter.getDetails(scope, 'procurement'); const before = await adapter.list(scope, initialQuery);
    await adapter.receiveDemoUpdate(scope, item);
    const after = await adapter.list(scope, initialQuery); expect(after.revision).toBe(before.revision); expect(after.counts).toEqual(before.counts);
  });
  it('supports cursor batches without duplicate groups', async () => {
    const { adapter } = setup(); const query = { ...initialQuery, view: 'all' as const, limit: 3 };
    const first = await adapter.list(scope, query); const second = await adapter.list(scope, query, first.nextCursor!);
    expect(first.items).toHaveLength(3); expect(second.items).toHaveLength(3);
    expect(new Set([...first.items, ...second.items].map((item) => item.id)).size).toBe(6);
  });
  it('notifies another mounted adapter on the same page, ignores unrelated storage events, and unsubscribes', async () => {
    vi.useFakeTimers(); const target = new EventTarget(); vi.stubGlobal('window', target);
    const { adapter, storage } = setup(); const other = createDemoAdapter(() => storage, () => now); const listener = vi.fn();
    const unsubscribe = other.subscribe(scope, listener);
    const item = await adapter.getDetails(scope, 'procurement');
    target.dispatchEvent(Object.assign(new Event('storage'), { key: 'app-theme' })); expect(listener).not.toHaveBeenCalled();
    await adapter.mutate(scope, [{ id: item.id, expectedRevision: 1, operation: { type: 'unread' } }]); expect(listener).toHaveBeenCalledTimes(1);
    target.dispatchEvent(Object.assign(new Event('storage'), { key: scopeKey(scope) })); expect(listener).toHaveBeenCalledTimes(2);
    target.dispatchEvent(Object.assign(new Event('storage'), { key: null })); expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe(); target.dispatchEvent(Object.assign(new Event('storage'), { key: scopeKey(scope) })); expect(listener).toHaveBeenCalledTimes(3);
  });
  it('notifies at the actual snooze wake time without a storage mutation', async () => {
    vi.useFakeTimers(); vi.setSystemTime(now); vi.stubGlobal('window', new EventTarget());
    const { storage, setItem } = setup(); const adapter = createDemoAdapter(() => storage, () => Date.now());
    const item = await adapter.getDetails(scope, 'procurement');
    await adapter.mutate(scope, [{ id: item.id, expectedRevision: 1, operation: { type: 'snooze', until: new Date(now + 1000).toISOString() } }]);
    const listener = vi.fn(); const stop = adapter.subscribe(scope, listener); setItem.mockClear();
    vi.advanceTimersByTime(1001); expect(listener).toHaveBeenCalledTimes(1); expect(setItem).not.toHaveBeenCalled(); stop();
  });
});
