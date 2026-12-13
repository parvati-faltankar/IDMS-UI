import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, Filter, Plus, RotateCcw } from 'lucide-react';
import AppShell from '../../components/common/AppShell';
import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';
import SideDrawer from '../../components/common/SideDrawer';
import ConfirmationDialog from '../../components/common/ConfirmationDialog';
import { Input, Select } from '../../components/common/FormControls';
import { paths } from '../../routes/routeConfig';
import BookingNewIntakeDialog from './BookingNewIntakeDialog';
import BookingPreviewDrawer from './BookingPreviewDrawer';
import { branchName, branches, createDemoState, DEMO_SALESPERSON_ID, displayDate, salespeople, salespersonName, vehicleCatalogue, vehicleName } from './bookingCatalogueData';
import type { BookingDocument, BookingDraft, BookingFormData } from './bookingCatalogueData';
import { createBooking, getBookingAttention } from './bookingLogic';
import { bookingViews, emptyBookingFilters, filterBookings, parseQueuePreferences, QUEUE_PREFERENCES_KEY, sortBookings } from './bookingQueue';
import type { BookingFilters, BookingSort, BookingView } from './bookingQueue';
import { useBookingStore } from './bookingStore';
const PAGE_SIZE = 25;
export default function BookingCatalogueView() {
  const navigate = useNavigate(); const location = useLocation();
  const { state, setState, notice, setNotice } = useBookingStore();
  const [preferences] = useState(() => { try { return parseQueuePreferences(localStorage.getItem(QUEUE_PREFERENCES_KEY)); } catch { return parseQueuePreferences(null); } });
  const [view, setView] = useState<BookingView>(preferences.view);
  const [sort, setSort] = useState<BookingSort>(preferences.sort);
  const [filters, setFilters] = useState<BookingFilters>(preferences.filters);
  const [draftFilters, setDraftFilters] = useState(filters);
  const [search, setSearch] = useState(''); const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false); const [resetOpen, setResetOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(''); const [followupFocus, setFollowupFocus] = useState(false);
  const [successId, setSuccessId] = useState(''); const [highlightId, setHighlightId] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 60000); return () => window.clearInterval(timer); }, []);
  useEffect(() => { try { localStorage.setItem(QUEUE_PREFERENCES_KEY, JSON.stringify({ view, sort, filters })); } catch { setNotice('Booking preferences could not be saved. This session remains usable.'); } }, [view, sort, filters, setNotice]);
  const isCreating = location.pathname === paths.bookingCreate;
  const resumeId = new URLSearchParams(location.search).get('draft') ?? '';
  const resumeDraft = state.drafts.find(draft => draft.id === resumeId);
  const filtered = useMemo(() => sortBookings(filterBookings(state.records, view, search, filters, now, DEMO_SALESPERSON_ID), sort, now), [state.records, view, search, filters, sort, now]);
  const filteredDrafts = useMemo(() => state.drafts.filter(draft => [draft.data.customerName, draft.data.mobile, draft.data.email, vehicleName(draft.data.modelId)].some(value => value.toLowerCase().includes(search.trim().toLowerCase()))).sort((a, b) => b.savedAt.localeCompare(a.savedAt)), [state.drafts, search]);
  const total = view === 'drafts' ? filteredDrafts.length : filtered.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE)); const currentPage = Math.min(page, pages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const visibleDrafts = filteredDrafts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const groups = sort === 'attention' ? ['Needs attention', 'Follow-ups today', 'Upcoming', 'Completed'] : ['Bookings'];
  const selected = state.records.find(record => record.id === selectedId);
  const success = state.records.find(record => record.id === successId);
  const activeFilterCount = Object.entries(filters).filter(([key, value]) => key !== 'dateBasis' && value).length;
  const dateError = draftFilters.from && draftFilters.to && draftFilters.to < draftFilters.from ? 'End date must be on or after the start date.' : '';
  function changeView(next: BookingView) { setView(next); setPage(1); }
  function openRecord(id: string, focus = false) { setSelectedId(id); setFollowupFocus(focus); }
  function openCreate() { navigate(paths.bookingCreate); }
  function saveDraft(data: BookingFormData, step: number, id: string) {
    const draft: BookingDraft = { id, data, step, savedAt: new Date().toISOString() };
    setState(previous => ({ ...previous, drafts: [draft, ...previous.drafts.filter(item => item.id !== id)] }));
  }
  function created(data: BookingFormData, draftId: string) {
    const record = createBooking(data, state.records);
    setState(previous => ({ ...previous, records: [record, ...previous.records], drafts: previous.drafts.filter(draft => draft.id !== draftId) }));
    setSuccessId(record.id); setHighlightId(record.id); setAnnouncement(`${record.number} recorded. No customer notification was sent.`); navigate(paths.bookingList);
  }
  function updateRecord(record: BookingDocument) { setState(previous => ({ ...previous, records: previous.records.map(item => item.id === record.id ? record : item) })); setNow(new Date()); }
  function revealNew() {
    setView('all'); setFilters({ ...emptyBookingFilters }); setSearch(''); setSort('newest'); setPage(1); setAnnouncement('All filters cleared. Newest bookings are shown first.');
    window.setTimeout(() => document.getElementById(`queue-${successId}`)?.focus(), 80);
  }
  function resetDemo() {
    setState(createDemoState()); setView('all'); setFilters({ ...emptyBookingFilters }); setSearch(''); setSort('attention'); setPage(1); setSelectedId(''); setSuccessId(''); setHighlightId(''); setResetOpen(false); setAnnouncement('Booking demo reset to 100 records. Other modules were not changed.');
  }
  function filterSelect(key: keyof BookingFilters, label: string, choices: { value: string; label: string }[]) {
    return <div className="booking-field"><label htmlFor={`booking-filter-${key}`}>{label}</label><Select id={`booking-filter-${key}`} value={draftFilters[key]} onChange={event => setDraftFilters(previous => ({ ...previous, [key]: event.target.value }))} options={[{ value: '', label: 'All' }, ...choices]} /></div>;
  }
  const choices = (values: string[]) => values.map(value => ({ value, label: value }));
  return <AppShell activeLeaf="booking">
    <TransactionCatalogueHeader fallbackTitle="Bookings" count={state.records.length} search={{ value: search, onChange: value => { setSearch(value); setPage(1); }, placeholder: 'Find customer, booking, vehicle or salesperson...', ariaLabel: 'Search bookings' }} filter={view === 'drafts' ? undefined : { label: 'Filters', ariaLabel: 'Filter bookings', icon: Filter, activeCount: activeFilterCount, onClick: () => { setDraftFilters(filters); setFilterOpen(true); } }} primaryAction={{ label: 'New booking', icon: Plus, onClick: openCreate, moveToBottomBarOnCompact: true }} />
    <div className="booking-workspace">
      <div className="booking-workspace-heading"><div><p className="booking-eyebrow">Vehicle sales</p><h1>Your next customer commitment</h1><p className="booking-muted">Know what needs attention. Leave every booking with a clear next step.</p></div><div className="booking-demo-context"><span className="booking-demo-label">Demo · Saved in this browser</span><small>Acting as {salespersonName(DEMO_SALESPERSON_ID)} · India time</small><button type="button" className="booking-text-button" onClick={() => setResetOpen(true)}><RotateCcw size={13} /> Reset demo data</button></div></div>
      <p className="booking-sr-only" role="status">{announcement}</p>
      {notice && <p className="booking-notice" role="status">{notice}</p>}
      {success && <section className="booking-success" aria-label="Booking created"><CheckCircle2 size={22} /><div><strong>{success.number} recorded for {success.customerName}</strong><p>{vehicleName(success.modelId)} {success.variant} · {success.colour}</p><small>Next: {success.nextAction?.title} · {displayDate(success.nextAction?.dueAt)} IST. No notification or operational confirmation sent.</small></div><div className="booking-actions"><button type="button" className="btn btn--primary" onClick={() => openRecord(success.id)}>View booking</button><button type="button" className="btn btn--outline" onClick={revealNew}>Show in queue</button><button type="button" className="booking-text-button" onClick={() => setSuccessId('')}>Return to bookings</button></div></section>}
      <div className="booking-queue-toolbar"><div className="booking-field"><label htmlFor="booking-view">Work view</label><Select id="booking-view" value={view} onChange={event => changeView(event.target.value as BookingView)} options={bookingViews.map(item => ({ value: item.value, label: item.value === 'drafts' ? `Drafts (${state.drafts.length})` : item.label }))} /></div>{view !== 'drafts' && <div className="booking-field"><label htmlFor="booking-sort">Order</label><Select id="booking-sort" value={sort} onChange={event => { setSort(event.target.value as BookingSort); setPage(1); }} options={[{ value: 'attention', label: 'Attention first' }, { value: 'newest', label: 'Newest bookings' }, { value: 'customer', label: 'Customer name' }]} /></div>}<p className="booking-queue-count" aria-live="polite">{total ? `Showing ${(currentPage - 1) * PAGE_SIZE + 1}?${Math.min(currentPage * PAGE_SIZE, total)} of ${total}` : 'No matching bookings'}<small>{view === 'drafts' ? `${state.drafts.length} saved drafts` : `${state.records.length} total recorded bookings${activeFilterCount || search || view !== 'all' ? ' · Results reflect your view and filters' : ''}`}</small></p></div>
      {view !== 'drafts' && sort === 'attention' && <p className="booking-order-explanation">Priority: confirmed delivery issues · overdue follow-ups · missing next steps · approaching customer requests. Reasons are shown on each booking.</p>}
      {view === 'delivery' && <p className="booking-notice">Includes requested dates and confirmed promises in the next seven calendar days. A request is not a dealer promise.</p>}
      {view === 'drafts' && <p className="booking-muted">Saved progress, not recorded bookings. Resume to review and submit. Booking filters do not apply to drafts.</p>}
      {total === 0 && <section className="booking-empty"><h2>{view === 'drafts' ? 'No saved drafts found' : 'No bookings match this view'}</h2><p>Try a different search or return to all bookings.</p><div className="booking-actions"><button type="button" className="btn btn--outline" onClick={() => { changeView('all'); setSearch(''); setFilters({ ...emptyBookingFilters }); }}>Show all bookings</button><button type="button" className="btn btn--primary" onClick={openCreate}>New booking</button></div></section>}
      {view === 'drafts' ? <div className="booking-queue">{visibleDrafts.map(draft => <article className="booking-queue-item" key={draft.id}><div className="booking-item-main"><div><span className="booking-state">Draft</span><h3>{draft.data.customerName || 'New customer'}</h3><p>{draft.data.mobile} · {draft.data.email || 'Email not entered'}</p></div><div><strong>{vehicleName(draft.data.modelId)} {draft.data.variant}</strong><p>{draft.data.colour || 'Colour not selected'}</p><small>Saved {displayDate(draft.savedAt)} · Step {draft.step} of 4</small></div></div><div className="booking-item-footer"><span>{salespersonName(draft.data.salespersonId)}</span><button type="button" className="btn btn--primary" onClick={() => { navigate(`${paths.bookingCreate}?draft=${encodeURIComponent(draft.id)}`); }}>Resume draft <ArrowRight size={14} /></button></div></article>)}</div> : groups.map(group => {
        const records = visible.filter(record => sort !== 'attention' || getBookingAttention(record, now).group === group);
        if (!records.length) return null;
        return <section className="booking-queue-group" key={group} aria-label={group}><h2>{group}<small>{group === 'Needs attention' ? 'Start with the commitment most at risk.' : group === 'Follow-ups today' ? 'Keep the conversation moving.' : group === 'Completed' ? 'History, without active follow-up alerts.' : 'Each booking has its own next step.'}</small></h2><div className="booking-queue">{records.map(record => {
          const attention = getBookingAttention(record, now); const active = record.state === 'Recorded';
          return <article className={`booking-queue-item ${attention.priority <= 5 ? 'booking-queue-item--attention' : ''} ${record.id === highlightId ? 'booking-queue-item--new' : ''}`} key={record.id} id={`queue-${record.id}`} tabIndex={-1} aria-label={`${record.number}, ${record.customerName}`}>
            <div className="booking-item-main"><div className="booking-customer"><h3>{record.customerName}</h3><p>{record.mobile}</p><small>{record.number} · Booked {displayDate(record.createdAt)}</small></div><div className="booking-vehicle"><strong>{vehicleName(record.modelId)} <span className="booking-muted">{record.variant}</span></strong><p>{record.colour}</p><small>{salespersonName(record.salespersonId)} · {branchName(record.branchId)}</small></div><div className="booking-delivery"><span className="booking-item-label">Customer request</span><strong>{displayDate(record.requestedDate)}</strong>{record.confirmedPromise ? <small>Confirmed promise: {displayDate(record.confirmedPromise.date)}</small> : record.tentativeDate ? <small>Tentative seller proposal: {displayDate(record.tentativeDate)}</small> : <small>Dealer promise not confirmed</small>}</div></div>
            <div className="booking-item-footer"><div className="booking-item-guidance"><span className={`booking-state ${attention.priority <= 5 ? 'booking-state--attention' : ''}`}>{active ? attention.group === 'Needs attention' ? 'Attention needed' : 'Next step planned' : record.state}</span>{active && <><p className="booking-attention-reasons">{attention.reasons.slice(0, 2).join(' · ')}</p><p><strong>Next:</strong> {record.nextAction?.title ?? 'Plan a customer follow-up'}</p>{record.nextAction && <small>{salespersonName(record.nextAction.ownerId)} · Due {displayDate(record.nextAction.dueAt)} IST</small>}</>}</div><div className="booking-actions">{active && <button type="button" className="btn btn--primary" onClick={() => openRecord(record.id, true)}>Update follow-up <ArrowRight size={14} /></button>}<button type="button" className="btn btn--outline" onClick={() => openRecord(record.id)}>View details</button></div></div>
          </article>;
        })}</div></section>;
      })}
      {total > 0 && <nav className="booking-pagination" aria-label="Booking pages"><button type="button" className="btn btn--outline" disabled={currentPage === 1} onClick={() => { setPage(currentPage - 1); document.getElementById('booking-view')?.focus(); }}><ChevronLeft size={15} /> Previous</button><span>Page {currentPage} of {pages} · {PAGE_SIZE} per page</span><button type="button" className="btn btn--outline" disabled={currentPage === pages} onClick={() => { setPage(currentPage + 1); document.getElementById('booking-view')?.focus(); }}>Next <ChevronRight size={15} /></button></nav>}
      <p className="booking-demo-footnote">Fictitious customers and prices. Contact details are display-only. Operational milestones are read-only sample snapshots.</p>
    </div>
    {selected && <BookingPreviewDrawer key={`${selected.id}-${followupFocus}`} booking={selected} onClose={() => setSelectedId('')} onUpdate={updateRecord} focusFollowup={followupFocus} />}
    {isCreating && <BookingNewIntakeDialog key={resumeDraft?.id ?? 'new'} records={state.records} draft={resumeDraft} initialNotice={resumeId && !resumeDraft ? "That draft is no longer available. Start a new booking below." : undefined} onClose={() => navigate(paths.bookingList)} onSaveDraft={saveDraft} onCreated={created} />}
    {filterOpen && <SideDrawer isOpen title="Booking filters" subtitle="Choose the bookings you want to act on." onClose={() => setFilterOpen(false)} panelClassName="side-drawer__panel--narrow" footer={<div className="booking-actions"><button type="button" className="btn btn--outline" onClick={() => setDraftFilters({ ...emptyBookingFilters })}>Clear</button><button type="button" className="btn btn--primary" disabled={!!dateError} onClick={() => { setFilters(draftFilters); setPage(1); setFilterOpen(false); }}>Apply filters</button></div>}><div className="booking-filters">
      {filterSelect('salesperson', 'Salesperson', [...salespeople.map(person => ({ value: person.id, label: person.name })), { value: 'unassigned', label: 'Unassigned' }])}{filterSelect('branch', 'Branch', branches.map(branch => ({ value: branch.id, label: branch.name })))}{filterSelect('model', 'Model', vehicleCatalogue.map(model => ({ value: model.id, label: model.name })))}{filterSelect('funding', 'Funding preference', choices(['Self-funded', 'Finance needed', 'Undecided']))}{filterSelect('state', 'Booking state', choices(['Recorded', 'Delivered', 'Cancelled']))}{filterSelect('attention', 'Attention reason', [{ value: 'delivery', label: 'Delivery / customer expectation' }, { value: 'followup', label: 'Overdue follow-up' }, { value: 'missing', label: 'Missing owner or next action' }])}
      <div className="booking-field"><label htmlFor="booking-date-basis">Delivery date means</label><Select id="booking-date-basis" value={draftFilters.dateBasis} onChange={event => setDraftFilters(previous => ({ ...previous, dateBasis: event.target.value as BookingFilters['dateBasis'] }))} options={[{ value: 'requested', label: 'Customer-requested date' }, { value: 'confirmed', label: 'Confirmed dealer promise' }]} /></div>
      <div className="booking-field"><label htmlFor="booking-date-from">From (optional)</label><Input id="booking-date-from" type="date" value={draftFilters.from} onChange={event => setDraftFilters(previous => ({ ...previous, from: event.target.value }))} /></div><div className="booking-field"><label htmlFor="booking-date-to">To (optional)</label><Input id="booking-date-to" type="date" value={draftFilters.to} onChange={event => setDraftFilters(previous => ({ ...previous, to: event.target.value }))} /></div>{dateError && <p className="booking-error" role="alert">{dateError}</p>}
    </div></SideDrawer>}
    <ConfirmationDialog isOpen={resetOpen} title="Reset Booking demo?" description="Replace this module’s records and drafts with 100 fresh demo bookings. Other modules and their saved data will not change." confirmLabel="Reset Booking demo" onConfirm={resetDemo} onClose={() => setResetOpen(false)} tone="warning" />
  </AppShell>;
}
