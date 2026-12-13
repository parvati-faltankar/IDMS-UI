import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, ArrowRight, Bookmark, Check, CheckCheck, ChevronDown, ClipboardCheck, Clock3, Filter, Info, LoaderCircle, Layers,  Package, ReceiptText, RefreshCw, Search, Settings, Settings2, ShieldAlert, ShoppingCart, Truck, Wrench, X } from 'lucide-react';
import AppDrawer from '../../components/app/AppDrawer';
import { FormField, Input, Select } from '../../components/common/FormControls';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import { EmptyStateGuide } from '../../experience/components/EmptyStateGuide';
import { useLocalization } from '../../localization';
import { useNotifications } from './context';
import { notificationMessageTemplate, retainExpandedItem, type ExpandedOrigin } from './presentation';
import { isProtected, isSnoozed, isUnread, latestAt, latestSequence, sameQueryFilters, snoozeTime } from './domain';
import { openNotificationDestination, validNotificationDestination } from './navigation';
import { categories, initialQuery, roles, type InboxMutation, type InboxOperation, type InboxQuery, type InboxView, type Category, type NotificationItem, type PreferencesSnapshot } from './types';
import './notifications.css';

const primaryViews = [
  { key: 'all', view: 'all', unread: false, label: 'all' },
  { key: 'unread', view: 'all', unread: true, label: 'unreadStatus' },
  { key: 'priority', view: 'attention', unread: false, label: 'priorityInbox' },
] as const;
const moreViews: InboxView[] = ['saved', 'snoozed', 'archived'];
const categoryIcons = { approvals: ClipboardCheck, procurement: ShoppingCart, sales: Truck, service: Wrench, inventory: Package, finance: ReceiptText, system: ShieldAlert, updates: Layers };
function CategoryIcon({ category, size = 18 }: { category: Category; size?: number }) {
  const Icon = categoryIcons[category];
  return <Icon size={size} aria-hidden="true" />;
}

/** Keep calendar Escape local without changing the shared date picker or page listeners. */
function InboxDateInput(props: Omit<ComponentProps<typeof Input>, 'type' | 'ref'>) {
  const [calendarVersion, setCalendarVersion] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const restoreInputFocus = useRef(false);
  useLayoutEffect(() => {
    if (restoreInputFocus.current) {
      restoreInputFocus.current = false;
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [calendarVersion]);
  return <div onKeyDown={(event) => {
    if (event.key !== 'Escape' || inputRef.current?.getAttribute('aria-expanded') !== 'true') return;
    event.preventDefault(); event.stopPropagation();
    // A local remount dismisses only this calendar and retains its controlled date value.
    restoreInputFocus.current = true; setCalendarVersion((version) => version + 1);
  }}><Input {...props} ref={inputRef} key={calendarVersion} type="date" /></div>;
}

type Surface = 'list' | 'filters' | 'preferences';
type FilterChip = { key: 'category' | 'priority' | 'unread' | 'from' | 'to'; label: string; value: string | boolean };

export default function NotificationDrawer() {
  const inbox = useNotifications();
  const { t, locale, direction } = useLocalization();
  const tr = (key: string, values?: Record<string, string | number>) => t(`notifications.${key}`, values);
  const [surface, setSurface] = useState<Surface>('list');
  const [expandedOrigin, setExpandedOrigin] = useState<ExpandedOrigin | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [detail, setDetail] = useState<NotificationItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(false);
  const [draftFilters, setDraftFilters] = useState<InboxQuery>({ ...initialQuery });
  const [preferences, setPreferences] = useState<PreferencesSnapshot | null>(null);
  const [originalPreferences, setOriginalPreferences] = useState<PreferencesSnapshot | null>(null);
  const [preferencesError, setPreferencesError] = useState(false);
  const [customTime, setCustomTime] = useState('');
  const [snoozeError, setSnoozeError] = useState(false);
  const [notice, setNotice] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [undo, setUndo] = useState<{ changes: InboxMutation[]; expires: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const listScroll = useRef<HTMLDivElement>(null);
  const scrollPosition = useRef(0);
  const rememberScroll = () => { scrollPosition.current = listScroll.current?.scrollTop ?? scrollPosition.current; };
  const detailRequest = useRef(0);
  const lastQuery = useRef<InboxQuery | null>(null);
  const currentQuery = inbox?.query;
  const noticeRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const menuSummaryRef = useRef<HTMLElement>(null);
  const bulkRef = useRef<HTMLDetailsElement>(null);
  const returnControl = useRef<'filters' | 'preferences' | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const returnRow = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (currentQuery && lastQuery.current && !sameQueryFilters(lastQuery.current, currentQuery)) scrollPosition.current = 0;
    lastQuery.current = currentQuery ?? null;
    if (surface === 'list' && listScroll.current) listScroll.current.scrollTop = scrollPosition.current;
  }, [surface, inbox?.open, currentQuery]);
  useEffect(() => () => { detailRequest.current++; }, []);
  useEffect(() => {
    if (!inbox?.open) return;
    const immediate = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => { window.clearTimeout(immediate); window.clearInterval(timer); };
  }, [inbox?.open]);
  useEffect(() => {
    if (!inbox?.open) return;
    const dismissBulk = (event: PointerEvent) => {
      if (bulkRef.current && event.target instanceof Node && !bulkRef.current.contains(event.target)) bulkRef.current.open = false;
    };
    window.addEventListener('pointerdown', dismissBulk);
    return () => window.removeEventListener('pointerdown', dismissBulk);
  }, [inbox?.open]);
  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => {
      if (noticeRef.current?.contains(document.activeElement)) headingRef.current?.focus({ preventScroll: true });
      setUndo(null); setNotice('');
    }, Math.max(0, undo.expires - Date.now()));
    return () => window.clearTimeout(timer);
  }, [undo]);
  useEffect(() => {
    if (!notice || undo) return;
    const timer = window.setTimeout(() => setNotice(''), 6000);
    return () => window.clearTimeout(timer);
  }, [notice, undo]);
  useEffect(() => {
    if (!inbox?.open) return;
    const timer = window.setTimeout(() => {
      if (surface !== 'list') backRef.current?.focus();
      else if (returnControl.current) {
        menuSummaryRef.current?.focus({ preventScroll: true });
        returnControl.current = null;
      } else if (returnRow.current) { (rowRefs.current.get(returnRow.current) ?? headingRef.current)?.focus({ preventScroll: true }); returnRow.current = null; }
      else headingRef.current?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [surface, inbox?.open]);

  if (!inbox) return null;
  const { page, query, counts, busy, loading, open } = inbox;
  const closeDrawer = (restore = true) => { rememberScroll(); detailRequest.current++; setSurface('list'); setExpandedId(null); setDetail(null); setDetailLoading(false); setDetailError(false); setResetOpen(false); setUndo(null); setNotice(''); inbox.close(restore); };
  const absolute = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  const relative = (value: string) => {
    const minutes = Math.round((Date.parse(value) - now) / 60_000);
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'narrow' }).format(Math.abs(minutes) < 60 ? minutes : Math.abs(minutes) < 1440 ? Math.round(minutes / 60) : Math.round(minutes / 1440), Math.abs(minutes) < 60 ? 'minute' : Math.abs(minutes) < 1440 ? 'hour' : 'day');
  };
  const setView = (view: InboxView, unread = false) => { scrollPosition.current = 0; if (listScroll.current) listScroll.current.scrollTop = 0; detailRequest.current++; setExpandedId(null); setDetail(null); setSurface('list'); setUndo(null); setNotice(''); inbox.setQuery({ ...query, view, unread, limit: 50 }); };
  const back = () => { detailRequest.current++; setSurface('list'); setSnoozeError(false); };
  const openDetail = async (id: string, force = false) => {
    if (busy) return;
    if (expandedId === id && !force) { detailRequest.current++; setExpandedId(null); setDetail(null); setDetailError(false); return; }
    rememberScroll();
    if (!force) setExpandedOrigin({ query, index: Math.max(0, page?.items.findIndex((item) => item.id === id) ?? 0) });
    const request = ++detailRequest.current; returnControl.current = null; returnRow.current = id;
    setExpandedId(id); setCustomTime(''); setSnoozeError(false); setDetail(null); setDetailError(false); setDetailLoading(true); setUndo(null); setNotice('');
    try {
      // Retry reconciles the list too, even when the fresh detail is already read.
      if (force) await inbox.refresh();
      if (request !== detailRequest.current) return;
      const item = await inbox.adapter.getDetails(inbox.scope, id);
      if (request !== detailRequest.current) return;
      setDetail(item);
      if (isUnread(item)) {
        const changed = await inbox.mutate([{ id: item.id, expectedRevision: item.revision, operation: { type: 'read', sequence: latestSequence(item) } }]);
        if (request === detailRequest.current && changed[0]) setDetail(changed[0]);
      }
    } catch { if (request === detailRequest.current) setDetailError(true); }
    finally { if (request === detailRequest.current) setDetailLoading(false); }
  };
  const perform = async (items: NotificationItem[], operation: InboxOperation) => {
    if (!items.length || busy) return;
    const request = detailRequest.current;
    const focusedId = document.activeElement instanceof Element ? document.activeElement.closest('[data-notification-id]')?.getAttribute('data-notification-id') : null;
    const currentItems = page?.items ?? [];
    const focusedIndex = currentItems.findIndex((item) => item.id === focusedId);
    const focusCandidates = [...currentItems.slice(focusedIndex + 1), ...currentItems.slice(0, Math.max(0, focusedIndex)).reverse()];
    try {
      const changed = await inbox.mutate(items.map((item) => ({ id: item.id, expectedRevision: item.revision, operation })));
      if (request !== detailRequest.current) return;
      if (focusedId) window.setTimeout(() => {
        if (request !== detailRequest.current || rowRefs.current.has(focusedId)) return;
        const next = focusCandidates.map((item) => rowRefs.current.get(item.id)).find(Boolean);
        (next ?? headingRef.current)?.focus({ preventScroll: true });
      }, 0);
      if (detail) { const updated = changed.find((item) => item.id === detail.id); if (updated) setDetail(updated); }
      if (operation.type === 'archive' && changed.length) {
        setUndo({ changes: changed.map((item) => ({ id: item.id, expectedRevision: item.revision, operation: { type: 'restore', snoozedUntil: items.find((previous) => previous.id === item.id)?.snoozedUntil } })), expires: Date.now() + 10_000 }); setNotice(tr('archiveDone', { count: changed.length }));
      } else {
        setUndo(null);
        const messages = { read: 'markedRead', unread: 'markedUnread', save: operation.type === 'save' && operation.value ? 'savedDone' : 'unsavedDone', snooze: 'snoozedDone', wake: 'wakeDone', restore: 'restoredDone' };
        if (operation.type !== 'archive') setNotice(tr(messages[operation.type]));
      }
    } catch { /* The provider retains the previous state and exposes a retryable error. */ }
  };
  const editPreferences = async () => {
    rememberScroll();
    const request = ++detailRequest.current; returnControl.current = 'preferences';
    setUndo(null); setNotice(''); setSurface('preferences'); setPreferences(null); setOriginalPreferences(null); setPreferencesError(false);
    try { const next = await inbox.getPreferences(); if (request === detailRequest.current) { setPreferences(next); setOriginalPreferences(next); } }
    catch { if (request === detailRequest.current) setPreferencesError(true); }
  };
  const savePreferences = async () => {
    if (!preferences || busy) return;
    const request = detailRequest.current;
    try { await inbox.savePreferences(preferences); if (request !== detailRequest.current) return; setUndo(null); setNotice(tr('preferencesSaved')); setSurface('list'); } catch { /* Keep editable preferences. */ }
  };
  const retryError = () => {
    if (surface === 'preferences') {
      // A temporary save/read failure must not discard editable delivery choices.
      if (!preferences || inbox.error === 'stale' || inbox.error === 'invalidStorage') void editPreferences();
      else void inbox.refresh();
    } else if (expandedId && page) void openDetail(expandedId, true);
    else void inbox.refresh();
  };
  const chooseSnooze = (until: string) => {
    if (!Number.isFinite(Date.parse(until)) || Date.parse(until) <= Date.now()) { setSnoozeError(true); return; }
    if (detail) void perform([detail], { type: 'snooze', until });
  };
  const feedItems = retainExpandedItem(page?.items ?? [], expandedId && detail?.id === expandedId ? detail : null, expandedOrigin, query, now);
  const archivable = page?.items.filter((item) => !isProtected(item) && !item.archivedAt) ?? [];
  const shownUnread = page?.items.filter(isUnread) ?? [];
  const primaryUnread = query.view === 'all' && query.unread;
  const filterCount = [query.category, query.priority, query.unread && !primaryUnread, query.from, query.to].filter(Boolean).length;
  const filtered = Boolean(query.search || filterCount);
  const field = <K extends keyof InboxQuery,>(key: K, value: InboxQuery[K]) => setDraftFilters((current) => ({ ...current, [key]: value }));
  const dateError = draftFilters.from && draftFilters.to && draftFilters.from > draftFilters.to;

  const preferencesDirty = Boolean(preferences && originalPreferences && categories.some((category) => preferences.preferences[category] !== originalPreferences.preferences[category]));
  const clearFilters = () => { inbox.setQuery({ ...initialQuery, view: query.view, unread: primaryUnread, search: query.search }); menuSummaryRef.current?.focus({ preventScroll: true }); };
  const clearResults = () => { inbox.setQuery({ ...initialQuery, view: query.view, unread: primaryUnread }); searchRef.current?.focus(); };
  const filterChips: FilterChip[] = [
    { key: 'category', label: query.category ? tr(query.category) : '', value: query.category },
    { key: 'priority', label: query.priority ? tr(query.priority) : '', value: query.priority },
    { key: 'unread', label: tr('unreadOnly'), value: query.unread && !primaryUnread },
    { key: 'from', label: `${tr('from')}: ${query.from}`, value: query.from },
    { key: 'to', label: `${tr('to')}: ${query.to}`, value: query.to },
  ];
  const chips = filterChips.filter((chip) => Boolean(chip.value));
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dateGroup = (item: NotificationItem) => {
    const date = new Date(latestAt(item)).toDateString();
    const today = new Date(now);
    const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
    return date === today.toDateString() ? 'today' : date === yesterday.toDateString() ? 'yesterday' : 'earlier';
  };
  const openSource = (item: NotificationItem) => {
    if (busy || !item.destination) return;
    const sameDestination = window.location.hash === item.destination.href;
    if (!openNotificationDestination(item.destination.href, () => window.confirm(tr('leaveForm')))) return;
    // Read follows accepted navigation; cancelling a transaction leave never changes inbox state.
    if (isUnread(item)) void inbox.mutate([{ id: item.id, expectedRevision: item.revision, operation: { type: 'read', sequence: latestSequence(item) } }]).catch(() => undefined);
    closeDrawer(sameDestination);
  };
  const markShownRead = () => {
    if (bulkRef.current) bulkRef.current.open = false;
    const request = detailRequest.current;
    void inbox.mutate(shownUnread.map((item) => ({ id: item.id, expectedRevision: item.revision, operation: { type: 'read', sequence: latestSequence(item) } })))
      .then((changed) => { if (request === detailRequest.current) {
        setDetail((current) => changed.find((item) => item.id === current?.id) ?? current);
        setUndo(null); setNotice(tr('markedRead'));
      } }).catch(() => undefined);
  };
  const closeMenu = () => { if (bulkRef.current) bulkRef.current.open = false; };


  return <AppDrawer open={open} onClose={() => closeDrawer()} width={480}
    anchor={direction === 'rtl' ? 'left' : 'right'} restoreFocus={inbox.restoreFocus}
    backdropColor="" paperSx={{ width: 'min(480px, 100vw)', '@media (max-width: 640px)': { width: '100vw' } }}>
    <section className="notification-inbox" dir={direction} role="dialog" aria-modal="true"
      aria-labelledby="notification-inbox-title" onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation(); }}>
      <header className="notification-inbox__header">
        {surface !== 'list' && <button type="button" ref={backRef} className="notification-inbox__icon-button notification-inbox__back" aria-label={tr('back')} onClick={back}><ArrowLeft size={19} aria-hidden="true" /></button>}
        <div className="notification-inbox__header-copy">
          <h2 id="notification-inbox-title" ref={headingRef} tabIndex={-1}>{tr(surface === 'list' ? 'title' : surface)}</h2>
          {surface === 'list' && counts && <span className="notification-inbox__count">{tr('unreadCount', { count: counts.unread })}</span>}
        </div>
        {surface === 'list' && <>
          <button type="button" className="notification-inbox__icon-button" aria-label={tr('search')} aria-expanded={showSearch || Boolean(query.search)} onClick={() => { setShowSearch(true); window.setTimeout(() => searchRef.current?.focus(), 0); }}><Search size={17} aria-hidden="true" /></button>
          <details ref={bulkRef} className="notification-inbox__menu" onKeyDown={(event) => { if (event.key === 'Escape' && event.currentTarget.open) { event.preventDefault(); event.stopPropagation(); event.currentTarget.open = false; menuSummaryRef.current?.focus(); } }}>
            <summary ref={menuSummaryRef} aria-label={tr('moreOptions')}><Settings size={18} aria-hidden="true" />{filterCount > 0 && <span className="notification-inbox__menu-dot" />}</summary>
            <div className="notification-inbox__menu-panel">
              {moreViews.map((view) => <button type="button" key={view} aria-pressed={query.view === view} onClick={() => { closeMenu(); setView(view); menuSummaryRef.current?.focus(); }}>{view === 'saved' ? <Bookmark size={16} /> : view === 'snoozed' ? <Clock3 size={16} /> : <Archive size={16} />}{tr(view)}{query.view === view && <Check size={14} />}</button>)}
              <hr />
              <button type="button" onClick={() => { closeMenu(); rememberScroll(); returnControl.current = 'filters'; setDraftFilters({ ...query }); setSurface('filters'); }}><Filter size={16} />{tr('filters')}{filterCount > 0 && <span>{filterCount}</span>}</button>
              <button type="button" onClick={() => { closeMenu(); void editPreferences(); }}><Settings2 size={16} />{tr('preferences')}</button>
              <hr />
              <button type="button" disabled={busy || !shownUnread.length} onClick={() => { menuSummaryRef.current?.focus(); markShownRead(); }}><CheckCheck size={16} />{tr('shownRead', { count: shownUnread.length })}</button>
              <button type="button" disabled={busy || !archivable.length} onClick={() => { closeMenu(); menuSummaryRef.current?.focus(); void perform(archivable, { type: 'archive' }); }}><Archive size={16} />{tr('shownArchive', { count: archivable.length })}</button>
              <button type="button" disabled={busy || loading} onClick={() => { closeMenu(); menuSummaryRef.current?.focus(); void inbox.refresh(); }}><RefreshCw size={16} />{tr('refresh')}</button>
            </div>
          </details>
        </>}
        <button type="button" className="notification-inbox__icon-button" aria-label={tr('close')} onClick={() => closeDrawer()}><X size={20} aria-hidden="true" /></button>
      </header>
      {inbox.error && <div className="notification-inbox__error" role="alert"><Info size={16} aria-hidden="true" /><div><p>{tr(inbox.error)}</p>
        <button type="button" className="notification-inbox__text-button" disabled={loading || busy} onClick={retryError}>{tr('retry')}</button>
        {inbox.error === 'invalidStorage' && <button type="button" className="notification-inbox__text-button" disabled={busy} onClick={() => setResetOpen(true)}>{tr('resetDemo')}</button>}
      </div></div>}
      {notice && <div className="notification-inbox__notice" ref={noticeRef} role="status"><span>{notice}</span>
        {undo && <button type="button" disabled={busy} onClick={() => {
          const previous = undo; const request = detailRequest.current;
          if (Date.now() >= previous.expires) { setUndo(null); setNotice(''); return; }
          void inbox.mutate(previous.changes).then((changed) => { if (request === detailRequest.current) {
            headingRef.current?.focus({ preventScroll: true }); setUndo(null); setNotice('');
            setDetail((current) => changed.find((item) => item.id === current?.id) ?? current);
          } }).catch(() => undefined);
        }}>{tr('undo')}</button>}
      </div>}
      <span className="notification-inbox__sr-only" role="status" aria-live="polite">{busy ? tr('updating') : counts ? tr('unreadCount', { count: counts.unread }) : tr('unknownCount')}</span>

      {surface === 'list' && <>
        <div className="notification-inbox__toolbar">
          <nav className="notification-inbox__tabs" aria-label={tr('views')}>
            {primaryViews.map((tab) => <button type="button" key={tab.key} aria-pressed={query.view === tab.view && (tab.view === 'attention' || query.unread === tab.unread)} className={query.view === tab.view && (tab.view === 'attention' || query.unread === tab.unread) ? 'is-active' : ''} onClick={() => setView(tab.view, tab.unread)}>{tr(tab.label)}</button>)}
            {moreViews.includes(query.view) && <span className="notification-inbox__current-view">{tr(query.view)}</span>}
          </nav>
          <button type="button" className="notification-inbox__mark-read" disabled={busy || !shownUnread.length} aria-label={tr('shownRead', { count: shownUnread.length })} title={tr('shownRead', { count: shownUnread.length })} onClick={markShownRead}>{tr('markShownRead')}</button>


        </div>
        {(showSearch || query.search) && <div className="notification-inbox__tools"><div className="notification-inbox__search"><Search size={16} aria-hidden="true" />
          <input ref={searchRef} type="search" aria-label={tr('search')} placeholder={tr('search')} value={query.search} onChange={(event) => inbox.setQuery({ ...query, search: event.target.value, limit: 50 })} />
          <button type="button" className="notification-inbox__icon-button" aria-label={tr('clearSearch')} onClick={() => { inbox.setQuery({ ...query, search: '', limit: 50 }); setShowSearch(false); headingRef.current?.focus(); }}><X size={15} aria-hidden="true" /></button>
        </div></div>}
        {chips.length > 0 && <div className="notification-inbox__filters" role="group" aria-label={tr('filters')}>
          {chips.map((chip) => <button type="button" className="notification-inbox__filter-chip" key={chip.key} aria-label={tr('removeFilter', { filter: chip.label })}
            onClick={() => { inbox.setQuery({ ...query, [chip.key]: chip.key === 'unread' ? false : '', limit: 50 }); menuSummaryRef.current?.focus({ preventScroll: true }); }}>{chip.label}<X size={12} aria-hidden="true" /></button>)}
          <button type="button" className="notification-inbox__text-button" onClick={clearFilters}>{tr('reset')}</button>
        </div>}
        {inbox.pending && <button type="button" className="notification-inbox__incoming" disabled={loading || busy} onClick={() => void inbox.refresh()}><RefreshCw size={14} aria-hidden="true" />{tr('newUpdates')}</button>}
        <div className="notification-inbox__content notification-inbox__stream" ref={listScroll} aria-busy={loading} onScroll={(event) => { scrollPosition.current = event.currentTarget.scrollTop; }}>
          {loading && !page ? <div role="status" aria-label={tr('loading')}>{[1, 2, 3].map((id) => <div className="notification-inbox__skeleton" key={id} aria-hidden="true" />)}</div>
            : page && feedItems.length ? <ul className="notification-inbox__feed">{feedItems.map((item, index) => {
              const expanded = expandedId === item.id;
              const canOpen = item.destination && validNotificationDestination(item.destination.href);
              const messageKey = notificationMessageTemplate(item);
              const message = messageKey ? tr(messageKey, { reference: item.reference }) : item.title;
              const messageParts = messageKey ? tr(messageKey).split('{reference}') : [item.title];
              const showRecordAction = canOpen && (expanded || item.category === 'approvals' && item.status === 'open');
              const recordLabel = item.category === 'approvals' && item.status === 'open' ? 'reviewRequisition' : item.destination?.label ?? 'openRecord';
              const contextId = `notification-context-${encodeURIComponent(item.id)}`;
              const group = dateGroup(item);
              const showGroup = query.view === 'all' && (index === 0 || dateGroup(feedItems[index - 1]) !== group);
              return <li key={item.id} data-notification-id={item.id} className={`notification-inbox__item ${isUnread(item) ? 'is-unread' : ''} ${expanded ? 'is-expanded' : ''} ${isProtected(item) ? 'is-critical' : ''}`}>
                {showGroup && <h3 className="notification-inbox__date-heading">{tr(group)}</h3>}
                <article className={showRecordAction ? 'has-record-action' : undefined} aria-label={message}>
                  <div className="notification-inbox__row">
                    <span className={`notification-inbox__category-icon ${isProtected(item) ? 'is-critical' : ''}`} aria-hidden="true"><CategoryIcon category={item.category} size={20} /></span>
                    <div className="notification-inbox__row-body">
                      {canOpen && messageParts.length > 1 ? (
                        <div className="notification-inbox__message-row">
                          <p className="notification-inbox__message">
                            {messageParts[0]}
                            <button type="button" className="notification-inbox__record-reference" disabled={busy}
                              aria-label={`${tr(recordLabel)}: ${item.reference}`} title={tr(recordLabel)} onClick={() => openSource(item)}>
                              <bdi>{item.reference}</bdi>
                            </button>
                            {messageParts.slice(1).join('{reference}')}
                          </p>
                          <button type="button" className="notification-inbox__disclosure" disabled={busy}
                            ref={(node) => { if (node) rowRefs.current.set(item.id, node); else rowRefs.current.delete(item.id); }}
                            aria-label={`${tr(expanded ? 'hideDetails' : 'viewDetails')}: ${message}`}
                            aria-expanded={expanded} aria-controls={expanded ? contextId : undefined} onClick={() => void openDetail(item.id)}>
                            <ChevronDown size={13} className={expanded ? 'is-open' : ''} aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <button type="button" className="notification-inbox__title-button" disabled={busy}
                          aria-label={isUnread(item) ? `${message}, ${tr('unreadStatus')}` : message}
                          ref={(node) => { if (node) rowRefs.current.set(item.id, node); else rowRefs.current.delete(item.id); }}
                          aria-expanded={expanded} aria-controls={expanded ? contextId : undefined} onClick={() => void openDetail(item.id)}>
                          <span>{messageParts[0]}{messageParts.length > 1 && <><strong>{item.reference}</strong>{messageParts.slice(1).join('{reference}')}</>}</span>
                          <ChevronDown size={13} className={expanded ? 'is-open' : ''} aria-hidden="true" />
                        </button>
                      )}
                      <div className="notification-inbox__metadata">
                        <span>{item.module}</span><span aria-hidden="true">·</span>
                        <time dateTime={latestAt(item)} title={absolute(latestAt(item))}>{relative(latestAt(item))}</time>
                        {canOpen && messageParts.length === 1 && <><span aria-hidden="true">·</span><button type="button" className="notification-inbox__record-reference" disabled={busy} aria-label={`${tr(recordLabel)}: ${item.reference}`} onClick={() => openSource(item)}><bdi>{item.reference}</bdi></button></>}
                        {item.updates.length > 1 && <><span aria-hidden="true">·</span><span>{tr('updatesCount', { count: item.updates.length })}</span></>}
                        {isProtected(item) ? <span className="notification-inbox__critical-label">{tr('critical')}</span> : item.deadline && item.status === 'open' && Date.parse(item.deadline) < now ? <><span aria-hidden="true">·</span><span className="notification-inbox__overdue-label">{tr('overdue')}</span></> : null}
                      </div>
                    </div>
                    {isUnread(item) && <span className="notification-inbox__unread-marker" aria-hidden="true" />}
                  </div>
                  <div className="notification-inbox__quick-actions">
                    {showRecordAction && <button type="button" className="notification-inbox__record-action" disabled={busy} aria-label={tr(recordLabel)} onClick={() => openSource(item)}>{tr(recordLabel)}<ArrowRight size={15} aria-hidden="true" /></button>}
                    <div className="notification-inbox__quick-tools">
                      <button type="button" className="notification-inbox__icon-button" disabled={busy} aria-pressed={Boolean(item.savedAt)} aria-label={tr(item.savedAt ? 'unsave' : 'save')} title={tr(item.savedAt ? 'unsave' : 'save')} onClick={() => void perform([item], { type: 'save', value: !item.savedAt })}><Bookmark size={16} fill={item.savedAt ? 'currentColor' : 'none'} aria-hidden="true" /></button>
                      {!isProtected(item) && <button type="button" className="notification-inbox__icon-button" disabled={busy} aria-label={tr(isSnoozed(item, now) ? 'wake' : 'snoozeHour')} title={tr(isSnoozed(item, now) ? 'wake' : 'snoozeHour')} onClick={() => void perform([item], isSnoozed(item, now) ? { type: 'wake' } : { type: 'snooze', until: snoozeTime('hour', new Date()) })}><Clock3 size={16} aria-hidden="true" /></button>}
                      {!isProtected(item) && <button type="button" className="notification-inbox__icon-button" disabled={busy} aria-label={tr(item.archivedAt ? 'restore' : 'archive')} title={tr(item.archivedAt ? 'restore' : 'archive')} onClick={() => void perform([item], { type: item.archivedAt ? 'restore' : 'archive' })}>{item.archivedAt ? <ArchiveRestore size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}</button>}
                    </div>
                  </div>
                  {expanded && <div id={`notification-context-${encodeURIComponent(item.id)}`} className="notification-inbox__inline" aria-busy={detailLoading}>
                    {detailLoading && <p role="status">{tr('loading')}</p>}
                    {detailError && <div className="notification-inbox__inline-error" role="alert"><p>{tr('stale')}</p><button type="button" className="notification-inbox__text-button" disabled={busy} onClick={() => void openDetail(item.id, true)}>{tr('retry')}</button></div>}
                    {detail?.id === item.id && <>
                      <p>{detail.explanation}</p>
                      <div className="notification-inbox__inline-status"><span>{tr('sourceStatus')}: {tr(detail.status)}</span><button type="button" className="notification-inbox__text-button" disabled={busy} onClick={() => void perform([detail], isUnread(detail) ? { type: 'read', sequence: latestSequence(detail) } : { type: 'unread' })}>{tr(isUnread(detail) ? 'read' : 'unread')}</button></div>
                      {detail.deadline && <p className="notification-inbox__relevance">{tr('deadline')}: {absolute(detail.deadline)}</p>}
                      {isProtected(detail) && <p className="notification-inbox__protection"><ShieldAlert size={15} aria-hidden="true" />{tr('criticalProtected')}</p>}
                      {!canOpen && <p className="notification-inbox__relevance">{tr('destinationUnavailable')}</p>}
                      {isSnoozed(detail, now) && <p className="notification-inbox__relevance">{tr('snoozedUntil')}: {absolute(detail.snoozedUntil!)}</p>}
                      {!isProtected(detail) && <details className="notification-inbox__inline-options"><summary>{tr('snoozeOptions')}<ChevronDown size={13} aria-hidden="true" /></summary>
                        <div className="notification-inbox__actions">{(['tomorrow', 'monday'] as const).map((preset) => <button type="button" disabled={busy} key={preset} onClick={() => chooseSnooze(snoozeTime(preset, new Date()))}>{tr(preset)}</button>)}</div>
                        <FormField label={tr('custom')}><Input type="datetime-local" value={customTime} onChange={(event) => { setCustomTime(event.target.value); setSnoozeError(false); }} aria-label={tr('custom')} aria-describedby={snoozeError ? 'notification-snooze-error' : undefined} error={snoozeError ? tr('futureTime') : undefined} /></FormField>
                        {snoozeError && <p id="notification-snooze-error" role="alert" className="notification-inbox__validation">{tr('futureTime')}</p>}
                        <p className="notification-inbox__relevance">{tr('localTime', { zone: timeZone })}</p>
                        <button type="button" className="notification-inbox__text-button" disabled={busy || !customTime} onClick={() => chooseSnooze(Number.isFinite(new Date(customTime).getTime()) ? new Date(customTime).toISOString() : '')}>{tr('snooze')}</button>
                      </details>}
                      <details className="notification-inbox__inline-options"><summary>{tr('history')}<ChevronDown size={13} aria-hidden="true" /></summary><ol className="notification-inbox__history">{[...detail.updates].reverse().map((update) => <li key={update.id}><time dateTime={update.at}>{absolute(update.at)}</time><p>{update.text}</p></li>)}</ol></details>
                      <details className="notification-inbox__inline-options"><summary>{tr('moreContext')}<ChevronDown size={13} aria-hidden="true" /></summary><p className="notification-inbox__relevance">{tr(detail.relevance)}</p><dl className="notification-inbox__facts">{detail.facts.map((fact) => <div key={fact.label}><dt>{tr(fact.label)}</dt><dd>{fact.value === 'demoEvidence' ? tr(fact.value) : fact.value}</dd></div>)}</dl></details>
                    </>}
                  </div>}
                </article>
              </li>;
            })}</ul> : page ? <div className="notification-inbox__empty"><EmptyStateGuide compact title={tr(filtered ? 'noMatches' : query.view === 'attention' ? 'noAttention' : primaryUnread ? 'noUnread' : 'empty')} description={tr(filtered ? 'noMatchesHint' : query.view === 'attention' ? 'noAttentionHint' : primaryUnread ? 'noUnreadHint' : 'emptyHint')} primaryActionLabel={tr(filtered ? 'resetResults' : 'all')} onPrimaryAction={() => filtered ? clearResults() : setView('all')} /></div> : null}
          {page?.nextCursor && <button type="button" className="notification-inbox__load-more" disabled={loading || busy} onClick={inbox.loadMore}>{tr(loading ? 'loading' : 'more')}</button>}
        </div>
        <footer className="notification-inbox__demo-footer" title={tr('demoHint')}>{tr('demoInbox')}</footer>
      </>}

      {surface === 'filters' && <>
        <div className="notification-inbox__content notification-inbox__form">
          <p className="notification-inbox__form-hint">{tr('filterHint')}</p>
          <FormField label={tr('category')}><Select aria-label={tr('category')} value={draftFilters.category} onChange={(event) => field('category', event.target.value as InboxQuery['category'])}
            options={[{ value: '', label: tr('all') }, ...categories.map((value) => ({ value, label: tr(value) }))]} /></FormField>
          <FormField label={tr('priority')}><Select aria-label={tr('priority')} value={draftFilters.priority} onChange={(event) => field('priority', event.target.value as InboxQuery['priority'])}
            options={[{ value: '', label: tr('all') }, ...['critical', 'high', 'normal'].map((value) => ({ value, label: tr(value) }))]} /></FormField>
          <label className="notification-inbox__checkbox"><input type="checkbox" checked={draftFilters.unread} onChange={(event) => field('unread', event.target.checked)} />{tr('unreadOnly')}</label>
          <div className="notification-inbox__date-fields">
            <FormField label={tr('from')}><InboxDateInput value={draftFilters.from} onChange={(event) => field('from', event.target.value)} aria-label={tr('from')} /></FormField>
            <FormField label={tr('to')}><InboxDateInput value={draftFilters.to} onChange={(event) => field('to', event.target.value)} aria-label={tr('to')} aria-describedby={dateError ? 'notification-date-error' : undefined} error={dateError ? tr('dateError') : undefined} /></FormField>
          </div>
          {dateError && <p id="notification-date-error" className="notification-inbox__validation" role="alert">{tr('dateError')}</p>}
        </div>
        <footer className="notification-inbox__surface-footer"><div className="notification-inbox__actions notification-inbox__footer-actions">
          <button type="button" onClick={() => setDraftFilters({ ...initialQuery, view: query.view, unread: primaryUnread, search: query.search })}>{tr('reset')}</button>
          <button type="button" className="notification-inbox__primary" disabled={Boolean(dateError)} onClick={() => { inbox.setQuery({ ...draftFilters, limit: 50 }); setSurface('list'); }}>{tr('apply')}</button>
        </div></footer>
      </>}

      {surface === 'preferences' && <>
        <div className="notification-inbox__content notification-inbox__form">
          <div className="notification-inbox__context"><ShieldAlert size={17} aria-hidden="true" /><p>{tr('preferenceHint')}</p></div>

          {preferencesError ? !inbox.error && <div className="notification-inbox__inline-error" role="alert"><p>{tr('storageError')}</p><button type="button" className="notification-inbox__text-button" onClick={() => void editPreferences()}>{tr('retry')}</button></div>
            : !preferences ? <p role="status">{tr('loading')}</p> : <div className="notification-inbox__preferences">
              {categories.map((category) => <div className="notification-inbox__preference" key={category}>
                <div className="notification-inbox__preference-label"><CategoryIcon category={category} size={17} /><span>{tr(category)}</span></div>
                <Select aria-label={tr(category)} value={preferences.preferences[category]} disabled={busy}
                  onChange={(event) => setPreferences({ ...preferences, preferences: { ...preferences.preferences, [category]: event.target.value as 'all' | 'action' | 'muted' } })}
                  options={[{ value: 'all', label: tr('allDelivery') }, { value: 'action', label: tr('actionDelivery') }, { value: 'muted', label: tr('muted') }]} />
              </div>)}
            </div>}
          <details className="notification-inbox__demo-options"><summary>{tr('demoOptions')}<ChevronDown size={14} aria-hidden="true" /></summary>
            <p>{tr('demoHint')}</p>{import.meta.env.DEV && <FormField label={tr('rolePreview')}><Select aria-label={tr('rolePreview')} disabled={busy} value={inbox.scope.role} onChange={(event) => inbox.setRole(event.target.value as typeof inbox.scope.role)} options={roles.map((value) => ({ value, label: tr(value) }))} /></FormField>}<button type="button" className="notification-inbox__reset" disabled={busy} onClick={() => setResetOpen(true)}>{tr('resetDemo')}</button>
          </details>
        </div>
        <footer className="notification-inbox__surface-footer">
          <p>{tr(preferencesDirty ? 'unsavedPreferences' : 'preferenceSaveHint')}</p>
          <div className="notification-inbox__actions notification-inbox__footer-actions"><button type="button" disabled={busy} onClick={back}>{tr('cancel')}</button>
            <button type="button" className="notification-inbox__primary" disabled={busy || !preferencesDirty} onClick={() => void savePreferences()}>
              {busy && <LoaderCircle size={15} className="notification-inbox__spinner" aria-hidden="true" />}{tr(busy ? 'saving' : 'savePreferences')}
            </button>
          </div>
        </footer>
      </>}

      <ConfirmationDialog isOpen={resetOpen} title={tr('resetDemo')} description={tr('resetConfirm')} confirmLabel={tr('resetDemo')} cancelLabel={tr('cancel')}
        tone="warning" isProcessing={busy} onClose={() => setResetOpen(false)} onConfirm={() => {
          detailRequest.current++; setResetOpen(false); setNotice(''); setDetail(null); setUndo(null); setSurface('list'); void inbox.reset();
        }} />
    </section>
  </AppDrawer>;
}
