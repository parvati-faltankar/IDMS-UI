import { applyOperation, countItems, defaultPreferences, isProtected, mergeSourceUpdate, queryItems, sameScope } from './domain';
import { createDemoItems } from './fixtures';
import { categories, type InboxMutation, type NotificationAdapter, type NotificationItem, type NotificationPreferences, type NotificationScope } from './types';

export const STORAGE_PREFIX = 'notifications:demo:v1:';
const UPDATED = 'notifications:demo:updated';
interface StoredInbox { schemaVersion: 1; revision: number; items: NotificationItem[]; preferences: NotificationPreferences }
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
export const scopeKey = (scope: NotificationScope) => STORAGE_PREFIX + [scope.userId, scope.workspaceId, scope.role].map(encodeURIComponent).join(':');
export class InboxError extends Error {
  code: 'storageError' | 'invalidStorage' | 'stale' | 'unavailable' | 'criticalProtected' | 'futureTime';
  constructor(code: InboxError['code']) { super(code); this.code = code; }
}
function validPreferences(value: unknown): value is NotificationPreferences {
  return Boolean(value && typeof value === 'object' && categories.every((key) => ['all', 'action', 'muted'].includes((value as NotificationPreferences)[key])));
}
function validItem(value: unknown, scope: NotificationScope): value is NotificationItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as NotificationItem;
  return Boolean(item.scope && sameScope(item.scope, scope) && typeof item.id === 'string' && typeof item.groupKey === 'string'
    && categories.includes(item.category) && ['critical', 'high', 'normal'].includes(item.priority) && ['open', 'resolved'].includes(item.status)
    && ['title', 'explanation', 'reference', 'module', 'relevance'].every((key) => typeof item[key as keyof NotificationItem] === 'string')
    && typeof item.delivered === 'boolean' && typeof item.actionable === 'boolean' && typeof item.exception === 'boolean'
    && Number.isSafeInteger(item.revision) && item.revision > 0 && Number.isSafeInteger(item.readSequence) && item.readSequence >= 0
    && Array.isArray(item.facts) && item.facts.every((fact) => fact && typeof fact.label === 'string' && typeof fact.value === 'string')
    && Array.isArray(item.updates) && item.updates.length > 0
    && new Set(item.updates.map((event) => event?.id)).size === item.updates.length
    && item.updates.every((event, index) => index === 0 || event?.sequence > item.updates[index - 1]?.sequence)
    && item.readSequence <= item.updates[item.updates.length - 1]?.sequence && item.updates.every((event) => event && typeof event.id === 'string' && Number.isSafeInteger(event.sequence) && event.sequence > 0 && typeof event.text === 'string' && Number.isFinite(Date.parse(event.at)))
    && ['deadline', 'savedAt', 'snoozedUntil', 'archivedAt'].every((key) => item[key as keyof NotificationItem] === undefined || typeof item[key as keyof NotificationItem] === 'string' && Number.isFinite(Date.parse(item[key as keyof NotificationItem] as string)))
    && (!item.destination || typeof item.destination.href === 'string' && typeof item.destination.label === 'string'));
}
/** Storage is confined to this feature. Unknown schemas are never overwritten automatically. */
export function createDemoAdapter(storage: () => StorageLike = () => window.localStorage, clock = () => Date.now()): NotificationAdapter & { receiveDemoUpdate(scope: NotificationScope, incoming: NotificationItem): Promise<void> } {
  const listeners = new Map<string, Set<() => void>>();
  const queues = new Map<string, Promise<unknown>>();
  const write = (key: string, inbox: StoredInbox) => {
    try { storage().setItem(key, JSON.stringify(inbox)); } catch { throw new InboxError('storageError'); }
  };
  const read = (scope: NotificationScope): StoredInbox => {
    let raw: string | null;
    try { raw = storage().getItem(scopeKey(scope)); } catch { throw new InboxError('storageError'); }
    if (raw === null) {
      const initial: StoredInbox = { schemaVersion: 1, revision: 1, items: createDemoItems(scope, clock()), preferences: defaultPreferences() };
      write(scopeKey(scope), initial);
      return initial;
    }
    try {
      const parsed = JSON.parse(raw) as StoredInbox;
      if (parsed.schemaVersion !== 1 || !Number.isSafeInteger(parsed.revision) || parsed.revision < 1 || !validPreferences(parsed.preferences)
        || !Array.isArray(parsed.items) || !parsed.items.every((item) => validItem(item, scope)) || new Set(parsed.items.map((item) => item.id)).size !== parsed.items.length || new Set(parsed.items.map((item) => item.groupKey)).size !== parsed.items.length) throw new Error();
      return parsed;
    } catch { throw new InboxError('invalidStorage'); }
  };
  const notify = (key: string) => {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(UPDATED, { detail: key }));
    else listeners.get(key)?.forEach((listener) => listener());
  };
  const exclusive = async <T,>(key: string, operation: () => T): Promise<T> => {
    const perform = () => typeof navigator !== 'undefined' && navigator.locks ? navigator.locks.request(key, operation) : Promise.resolve().then(operation);
    const pending = (queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(perform);
    queues.set(key, pending);
    try { return await pending; } finally { if (queues.get(key) === pending) queues.delete(key); }
  };
  return {
    async list(scope, query, cursor) {
      const inbox = read(scope); const now = clock(); const filtered = queryItems(inbox.items, query, now);
      const offset = cursor && /^\d+$/.test(cursor) ? Number(cursor) : 0; const limit = Number.isSafeInteger(query.limit) ? Math.max(1, query.limit) : 50;
      return { items: filtered.slice(offset, offset + limit), total: filtered.length, nextCursor: offset + limit < filtered.length ? String(offset + limit) : null,
        counts: countItems(inbox.items, now), preferences: inbox.preferences, revision: inbox.revision, refreshedAt: new Date(now).toISOString() };
    },
    async getDetails(scope, id) {
      const item = read(scope).items.find((entry) => entry.id === id && entry.delivered);
      if (!item) throw new InboxError('unavailable');
      return item;
    },
    async mutate(scope, changes: InboxMutation[]) {
      const key = scopeKey(scope);
      const result = await exclusive(key, () => {
        const inbox = read(scope); const unique = new Set<string>();
        const replacements = changes.map((change) => {
          if (unique.has(change.id)) throw new InboxError('stale'); unique.add(change.id);
          const item = inbox.items.find((entry) => entry.id === change.id && entry.delivered);
          if (!item) throw new InboxError('unavailable');
          if (item.revision !== change.expectedRevision) throw new InboxError('stale');
          try { return applyOperation(item, change.operation, clock()); }
          catch (error) { throw new InboxError(error instanceof Error && error.message === 'criticalProtected' ? 'criticalProtected' : error instanceof Error && error.message === 'futureTime' ? 'futureTime' : 'unavailable'); }
        });
        if (replacements.length) write(key, { ...inbox, revision: inbox.revision + 1, items: inbox.items.map((item) => replacements.find((replacement) => replacement.id === item.id) ?? item) });
        return replacements;
      });
      if (result.length) notify(key);
      return result;
    },
    async getCounts(scope) { return countItems(read(scope).items, clock()); },
    async getPreferences(scope) { const inbox = read(scope); return { preferences: inbox.preferences, revision: inbox.revision }; },
    async setPreferences(scope, preferences, expectedRevision) {
      if (!validPreferences(preferences)) throw new InboxError('invalidStorage');
      const key = scopeKey(scope);
      await exclusive(key, () => {
        const inbox = read(scope); if (inbox.revision !== expectedRevision) throw new InboxError('stale');
        write(key, { ...inbox, revision: inbox.revision + 1, preferences });
      });
      notify(key);
    },
    subscribe(scope, listener) {
      const key = scopeKey(scope); const set = listeners.get(key) ?? new Set(); set.add(listener); listeners.set(key, set);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const schedule = () => {
        if (timer !== undefined) clearTimeout(timer);
        try {
          const now = clock();
          const future = read(scope).items.flatMap((item) => item.snoozedUntil && Date.parse(item.snoozedUntil) > now ? [Date.parse(item.snoozedUntil)] : []);
          if (future.length) timer = setTimeout(() => { listener(); schedule(); }, Math.min(2_147_483_647, Math.max(1, Math.min(...future) - now)));
        } catch { /* Loading/Retry presents storage failures; subscriptions must not break the app. */ }
      };
      const changed = () => { listener(); schedule(); };
      const onStorage = (event: StorageEvent) => { if (event.key === key || event.key === null) changed(); };
      // Local listeners above cover this adapter; this event also supports another adapter instance in the same document.
      const onCustom = (event: Event) => { if ((event as CustomEvent<string>).detail === key) changed(); };
      if (typeof window !== 'undefined') { window.addEventListener('storage', onStorage); window.addEventListener(UPDATED, onCustom); }
      if (typeof window !== 'undefined') schedule();
      return () => { if (timer !== undefined) clearTimeout(timer); set.delete(listener); if (!set.size) listeners.delete(key); if (typeof window !== 'undefined') { window.removeEventListener('storage', onStorage); window.removeEventListener(UPDATED, onCustom); } };
    },
    async resetDemo(scope) {
      const key = scopeKey(scope);
      await exclusive(key, () => {
        let revision = Math.max(1, clock());
        try { const previous = read(scope); revision = Math.max(revision, previous.revision + 1, ...previous.items.map((item) => item.revision + 1)); }
        catch (error) { if (!(error instanceof InboxError) || error.code !== 'invalidStorage') throw error; }
        write(key, { schemaVersion: 1, revision, items: createDemoItems(scope, clock()).map((item) => ({ ...item, revision })), preferences: defaultPreferences() });
      }); notify(key);
    },
    async receiveDemoUpdate(scope, incoming) {
      if (!validItem(incoming, scope)) throw new InboxError('unavailable');
      const key = scopeKey(scope); let changed = false;
      await exclusive(key, () => {
        const inbox = read(scope); const previous = inbox.items.find((item) => item.id === incoming.id);
        if (inbox.items.some((item) => item.groupKey === incoming.groupKey && item.id !== incoming.id)) throw new InboxError('unavailable');
        const delivery = inbox.preferences[incoming.category];
        const next = previous ? mergeSourceUpdate(previous, incoming, inbox.preferences) : { ...incoming,
          delivered: isProtected(incoming) || delivery === 'all' || delivery === 'action' && (incoming.actionable || incoming.exception),
          readSequence: 0, savedAt: undefined, snoozedUntil: undefined, archivedAt: undefined };
        if (next === previous) return;
        write(key, { ...inbox, revision: inbox.revision + 1, items: [...inbox.items.filter((item) => item.id !== incoming.id), next] }); changed = true;
      });
      if (changed) notify(key);
    },
  };
}
