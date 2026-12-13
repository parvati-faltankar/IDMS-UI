import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createDemoAdapter, scopeKey } from './demoAdapter';
import { sameQueryFilters } from './domain';
import { NotificationsContext } from './context';
import NotificationDrawer from './NotificationDrawer';
import { initialQuery, type InboxQuery, type InboxCounts, type InboxMutation, type InboxPage, type NotificationAdapter, type NotificationRole, type NotificationScope, type PreferencesSnapshot } from './types';

const demoAdapter = createDemoAdapter();
const failureCode = (error: unknown) => error instanceof Error && ['storageError', 'invalidStorage', 'stale', 'unavailable', 'criticalProtected', 'futureTime'].includes(error.message) ? error.message : 'error';

export function NotificationProvider({ children, adapter = demoAdapter, initialRole = 'procurement', initiallyOpen = false }: {
  children: ReactNode; adapter?: NotificationAdapter; initialRole?: NotificationRole; initiallyOpen?: boolean;
}) {
  const [role, setRoleState] = useState<NotificationRole>(initialRole);
  const scope = useMemo<NotificationScope>(() => ({ userId: 'demo-user', workspaceId: 'idms-demo', role }), [role]);
  const key = scopeKey(scope);
  const [open, setOpen] = useState(initiallyOpen);
  const [restoreFocus, setRestoreFocus] = useState(true);
  const [query, setQuery] = useState<InboxQuery>({ ...initialQuery, view: 'all' });
  const [result, setResult] = useState<{ key: string; query: typeof initialQuery; page: InboxPage } | null>(null);
  const [countResult, setCountResult] = useState<{ key: string; counts: InboxCounts } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const request = useRef(0);
  const sourceVersion = useRef(0);
  const mutationActive = useRef(false);
  const page = result?.key === key && sameQueryFilters(result.query, query) ? result.page : null;
  const counts = countResult?.key === key ? countResult.counts : null;

  const refresh = useCallback(async (discardStaleOnFailure = false) => {
    const current = ++request.current;
    const version = sourceVersion.current;
    setLoading(true); setError('');
    try {
      const next = await adapter.list(scope, query);
      if (request.current !== current) return;
      setResult({ key, query, page: next }); setCountResult({ key, counts: next.counts }); setPending(version !== sourceVersion.current);
    } catch (failure) { if (request.current === current) {
      // A committed write has advanced revisions. Never offer actions against the previous snapshot.
      if (discardStaleOnFailure) { setResult(null); setCountResult(null); }
      setError(failureCode(failure));
    } }
    finally { if (request.current === current) setLoading(false); }
  }, [adapter, scope, query, key]);

  const latestRefresh = useRef(refresh);
  useLayoutEffect(() => { latestRefresh.current = refresh; }, [refresh]);
  const invalidateRequest = useCallback(() => { request.current++; }, []);
  useEffect(() => { void refresh(); return invalidateRequest; }, [refresh, invalidateRequest]);
  useEffect(() => {
    let active = true;
    let countRequest = 0;
    const updates = async (event = false) => {
      if (mutationActive.current) return;
      if (!open) { await refresh(); return; }
      const current = ++countRequest;
      const listRequest = request.current;
      try { const next = await adapter.getCounts(scope); if (active && current === countRequest && listRequest === request.current && !mutationActive.current) {
        if (event || !counts || JSON.stringify(counts) !== JSON.stringify(next)) setPending(true);
        setCountResult({ key, counts: next });
      } }
      catch (failure) { if (active && current === countRequest && listRequest === request.current && !mutationActive.current) setError(failureCode(failure)); }
    };
    const unsubscribe = adapter.subscribe(scope, () => { sourceVersion.current++; void updates(true); });
    // Reconcile timed snoozes on focus and every minute, even after the computer sleeps.
    const timer = window.setInterval(() => { void updates(); }, 60_000);
    const focus = () => { void updates(); };
    window.addEventListener('focus', focus);
    return () => { active = false; unsubscribe(); window.clearInterval(timer); window.removeEventListener('focus', focus); };
  }, [adapter, scope, key, open, refresh, counts]);

  const mutate = useCallback(async (changes: InboxMutation[]) => {
    if (mutationActive.current) throw new Error('stale');
    mutationActive.current = true; setBusy(true); setError('');
    try { const changed = await adapter.mutate(scope, changes); await latestRefresh.current(true); return changed; }
    catch (failure) { setError(failureCode(failure)); throw failure; }
    finally { mutationActive.current = false; setBusy(false); }
  }, [adapter, scope]);
  const getPreferences = useCallback(async () => {
    const current = request.current;
    try {
      const snapshot = await adapter.getPreferences(scope);
      if (request.current === current) {
        // Recover an unavailable inbox as well; a preference read alone cannot repair its list.
        if (!page) await latestRefresh.current();
        else setError('');
      }
      return snapshot;
    } catch (failure) {
      if (request.current === current) setError(failureCode(failure));
      throw failure;
    }
  }, [adapter, scope, page]);
  const savePreferences = useCallback(async (snapshot: PreferencesSnapshot) => {
    if (mutationActive.current) throw new Error('stale');
    mutationActive.current = true; setBusy(true);
    try { await adapter.setPreferences(scope, snapshot.preferences, snapshot.revision); await latestRefresh.current(true); }
    catch (failure) { setError(failureCode(failure)); throw failure; }
    finally { mutationActive.current = false; setBusy(false); }
  }, [adapter, scope]);
  const reset = useCallback(async () => {
    if (mutationActive.current) return;
    mutationActive.current = true; setBusy(true);
    try { await adapter.resetDemo(scope); await latestRefresh.current(true); }
    catch (failure) { setError(failureCode(failure)); }
    finally { mutationActive.current = false; setBusy(false); }
  }, [adapter, scope]);

  const setRole = (next: NotificationRole) => {
    if (mutationActive.current) return;
    request.current++; setResult(null); setCountResult(null); setError(''); setPending(false);
    setQuery({ ...initialQuery, view: 'all' }); setRoleState(next);
  };
  return <NotificationsContext.Provider value={{ adapter, scope, open, restoreFocus,
    show: () => { setRestoreFocus(true); setOpen(true); }, close: (restore = true) => { setRestoreFocus(restore); setOpen(false); },
    setRole, query, setQuery, page, counts, loading, busy, error, pending, refresh,
    loadMore: () => setQuery((current) => ({ ...current, limit: current.limit + 50 })), mutate,
    getPreferences, savePreferences, reset,
  }}>
    {children}
    <NotificationDrawer key={key} />
  </NotificationsContext.Provider>;
}
