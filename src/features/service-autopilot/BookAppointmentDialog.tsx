import { useEffect, useRef, useState } from 'react';
import { Button } from '@mui/material';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import AppDialog from '../../components/app/AppDialog';
import type { Appointment, AppointmentSlot } from '../../../packages/service-autopilot-contracts/src/index';
import { civilAddDays, loadCalendar, loadDraftContext, OperationError, saveEngagement, type DraftContext } from './api/engagementClient';
import { ReviewedCommandSession } from './api/reviewedCommand';
import { useOperations } from './OperationsContext';
import './customerDialogs.css';
import { RecordActions } from './OperationalActivity';
import { customerName } from './businessPresentation';
import type { BookAppointmentDialogProps } from './customerDialogs.types';
import {
  bookingConcerns, bookingIssues, bookingSummary, buildBookingEngagement, compatibleWithService, CUSTOMER_SAID_CHIPS, customerSaidText, dayCapacity, defaultServiceType,
  formatHours, freeServiceAllowed, freeServiceReason, linkableNeeds, needLabel, SERVICE_TYPE_OPTIONS, serviceTypeLabel, slotBookable, slotPeriod, slotState, totalHours,
  type BookingServiceType, type SlotPeriod,
} from './bookingPayload';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const civil = (date: string) => new Date(`${date}T00:00:00Z`);
/** "Tue 15 Dec" for a civil date. */
export const shortDate = (date: string) => { const d = civil(date); return Number.isNaN(d.getTime()) ? date : `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
/** "Today" / "Tomorrow" / "Mon 14". */
export function dateChipLabel(date: string, businessDate: string) {
  if (date === businessDate) return 'Today';
  if (date === civilAddDays(businessDate, 1)) return 'Tomorrow';
  const d = civil(date); return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()}`;
}
/** HH:mm in Asia/Kolkata, independent of host timezone. */
export const istTime = (instant: string) => new Date(Date.parse(instant) + 330 * 60000).toISOString().slice(11, 16);
const istCivilDate = (instant: string) => new Date(Date.parse(instant) + 330 * 60000).toISOString().slice(0, 10);
const errorText = (e: unknown) => e instanceof Error && e.message ? e.message : 'Something went wrong. Your notes are kept.';

const hintClass = 'appointment-action-dialog__hint';
const fieldClass = 'appointment-action-dialog__field';

function ExistingAppointment({ appointment, onChanged }: { appointment: Appointment; onChanged: () => void }) {
  return <div className={fieldClass}>
    <div className="sa-c360-dlg-existing" style={{ border: '1px solid var(--color-border)', borderRadius: 8, padding: '10px 12px', display: 'grid', gap: 6 }}>
      <strong>Already booked · {serviceTypeLabel(appointment.serviceType)} · {shortDate(istCivilDate(appointment.startsAt))} {istTime(appointment.startsAt)} IST</strong>
      {appointment.concerns && <span className={hintClass}>{appointment.concerns}</span>}
      <RecordActions appointment={appointment} onChanged={onChanged} />
    </div>
    <span className={hintClass}>This vehicle already has an active appointment. Reschedule or cancel it instead of booking another.</span>
  </div>;
}

type ContentProps = Omit<BookAppointmentDialogProps, 'open'> & { onPendingChange?: (pending: boolean) => void };
const PERIODS: SlotPeriod[] = ['Morning', 'Afternoon', 'Evening'];
const HORIZON = 14, STRIP = 7;
const dayParts = (d: string) => { const v = civil(d); return { weekday: WEEKDAYS[v.getUTCDay()], text: `${v.getUTCDate()} ${MONTHS[v.getUTCMonth()]}` }; };

/** Dialog body; rendered inside AppDialog (exported for SSR tests). */
export function BookAppointmentContent({ onClose, onSaved, data, selectedIds, initialSlot = '', initialDate, existingAppointment, doNotDisturb, onChanged, onPendingChange, extraWork = [], openCallback = false }: ContentProps) {
  const { operations: ops, actorId } = useOperations();
  const businessDate = ops?.businessDate ?? data.businessDate;
  const operationalNow = ops?.operationalNow ?? '';
  const maxDate = civilAddDays(businessDate, HORIZON - 1);
  const firstDate = initialDate && initialDate >= businessDate && initialDate <= maxDate ? initialDate : businessDate;
  const needs = linkableNeeds(data);
  const freeAllowed = freeServiceAllowed(data);
  const dates = Array.from({ length: HORIZON }, (_, i) => civilAddDays(businessDate, i));

  const [inbound, setInbound] = useState(doNotDisturb);
  const [date, setDate] = useState(firstDate), [slotId, setSlotId] = useState(initialSlot);
  const [weekStart, setWeekStart] = useState(() => Math.max(0, dates.indexOf(firstDate)) >= STRIP ? STRIP : 0);
  const [serviceType, setServiceType] = useState<BookingServiceType>(defaultServiceType(data));
  const [linkedIds, setLinkedIds] = useState<string[]>(() => { const type = defaultServiceType(data); return selectedIds.filter(id => needs.some(n => n.id === id && compatibleWithService(n, type))); });
  const [removedExtra, setRemovedExtra] = useState<string[]>([]);
  const [typed, setTyped] = useState<string[]>([]), [draft, setDraft] = useState('');
  const [chips, setChips] = useState<string[]>([]), [note, setNote] = useState('');
  const [context, setContext] = useState<DraftContext | null>(null), [slots, setSlots] = useState<AppointmentSlot[]>([]);
  const [contextLoading, setContextLoading] = useState(true), [slotsLoading, setSlotsLoading] = useState(true);
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [pending, setPending] = useState(false), [revision, setRevision] = useState(0);
  const session = useRef(new ReviewedCommandSession());
  const initialSlotChecked = useRef(false);

  const ownershipVerified = !!data.context?.ownership && data.context.ownership.customerId === data.customer.id;
  const blockedReason = !actorId ? 'Select your CRE profile first' : !ownershipVerified ? "Vehicle ownership isn't verified yet" : !ops ? 'Loading your workspace…' : '';
  const active = !existingAppointment && !blockedReason;

  useEffect(() => { if (!active) return; const c = new AbortController(); setContextLoading(true);
    void loadDraftContext(data.customer.id, data.selectedVehicleId, c.signal).then(ctx => { if (!c.signal.aborted) { setContext(ctx); setContextLoading(false); } })
      .catch((e: unknown) => { if (!c.signal.aborted) { setError(errorText(e)); setContextLoading(false); } });
    return () => c.abort();
  }, [active, data.customer.id, data.selectedVehicleId, revision]);
  // The calendar API serves at most 7 days per request, so the 14-day horizon is two parallel requests.
  useEffect(() => { if (!active) return; const c = new AbortController(); setSlotsLoading(true);
    void Promise.all([loadCalendar(businessDate, STRIP, actorId, c.signal), loadCalendar(civilAddDays(businessDate, STRIP), HORIZON - STRIP, actorId, c.signal)]).then(([first, second]) => {
      if (c.signal.aborted) return;
      const all = [...first.slots, ...second.slots.filter(s => !first.slots.some(f => f.id === s.id))];
      setSlots(all); setSlotsLoading(false);
      if (!initialSlotChecked.current) {
        initialSlotChecked.current = true;
        // A Calendar deep-link slot that is not on the chosen day is cleared silently.
        if (initialSlot && !all.some(s => s.id === initialSlot && s.date === date)) setSlotId('');
        // Without a deep link, open on the first day that still has a bookable slot instead of a full "today".
        // Decide on what was actually applied: an out-of-window date or a stale slot does not count as a deep link.
        const deepLinked = (!!initialSlot && all.some(s => s.id === initialSlot && s.date === date)) || (!!initialDate && initialDate === date);
        if (!deepLinked && !all.some(s => s.date === date && slotBookable(s, operationalNow))) {
          const open = dates.find(d => all.some(s => s.date === d && slotBookable(s, operationalNow)));
          if (open) { setDate(open); setWeekStart(dates.indexOf(open) >= STRIP ? STRIP : 0); }
        }
      }
    }).catch((e: unknown) => { if (!c.signal.aborted) { setError(errorText(e)); setSlotsLoading(false); } });
    return () => c.abort();
  }, [active, businessDate, actorId, revision, initialSlot]);

  const setBusy = (value: boolean) => { setPending(value); onPendingChange?.(value); };
  const daySlots = slots.filter(s => s.date === date);
  const slot = daySlots.find(s => s.id === slotId);
  const includedExtra = extraWork.filter(w => !removedExtra.includes(w.id));
  const typedAll = [...typed, draft.trim()].filter(Boolean);
  const linkedNeeds = needs.filter(n => linkedIds.includes(n.id));
  const evidence = customerSaidText(chips, note);
  const accepted = evidence.length > 0;
  const concerns = bookingConcerns(includedExtra.map(w => w.label), typedAll);
  const value = context && ops ? buildBookingEngagement({ operations: ops, actorId, data, context, inbound, customerSaid: evidence, serviceType, concerns, date, slot: slot ?? null, linkedIds, accepted, openCallback }) : null;
  const issues = value ? bookingIssues(value, slot, { operationalNow, doNotDisturb, opportunities: needs }) : [];
  const loading = contextLoading || slotsLoading;
  const sayMessage = 'Pick what the customer said, or add a note';
  const slotIssue = issues.filter(i => i !== 'Write what the customer said' && i !== 'Tick that the customer agreed')[0];
  const hint = blockedReason || (loading ? 'Loading availability…' : slotIssue ?? (!accepted ? sayMessage : ''));
  const disabled = !!blockedReason || pending;
  const jobs = linkedNeeds.length + includedExtra.length + typedAll.length;
  const summary = bookingSummary({ dateLabel: shortDate(date), time: slot ? istTime(slot.startsAt) : null, serviceLabel: serviceTypeLabel(serviceType), jobs, hours: totalHours(includedExtra) });

  const save = async () => {
    if (!value || issues.length || !session.current.begin()) return;
    setBusy(true); setError(''); setNotice('');
    try { await saveEngagement({ ...value, idempotencyKey: session.current.keyFor(value) }); session.current.finish(); setBusy(false); onSaved(); }
    catch (e) {
      const resource = e instanceof OperationError && e.status === 409 && e.details && typeof e.details === 'object' ? (e.details as { resource?: string }).resource : undefined;
      if (resource === 'vehicle') { setNotice('This vehicle already has an appointment. Showing it now so you can reschedule instead.'); onChanged(); }
      else if (resource === 'source') { setRevision(n => n + 1); setNotice('The customer record just changed. It has been refreshed. Check and book again; your notes are kept.'); }
      else if (e instanceof OperationError && e.status === 409) { setSlotId(''); setRevision(n => n + 1); setNotice('That slot just filled up. Pick another; your notes are kept.'); }
      else setError(errorText(e));
    } finally { session.current.finish(); setBusy(false); }
  };

  const addConcern = () => { const text = draft.trim(); if (!text) return; setTyped(list => [...list, text]); setDraft(''); };
  const pickService = (next: BookingServiceType) => { setServiceType(next); setLinkedIds(ids => ids.filter(id => { const need = needs.find(n => n.id === id); return !need || compatibleWithService(need, next); })); };
  const toggleChip = (chip: string) => setChips(list => list.includes(chip) ? list.filter(c => c !== chip) : [...list, chip]);
  const days = dates.slice(weekStart, weekStart + STRIP);
  const addableNeeds = needs.filter(n => !linkedIds.includes(n.id));
  const addableExtra = extraWork.filter(w => removedExtra.includes(w.id));

  if (existingAppointment) return <div className="appointment-action-dialog__body" style={{ padding: 0 }}>
    <ExistingAppointment appointment={existingAppointment} onChanged={onChanged} />
    <footer className="appointment-action-dialog__footer" style={{ padding: '12px 0 0' }}><span /><div className="appointment-action-dialog__actions"><Button onClick={onClose}>Close</Button></div></footer>
  </div>;

  return <div className="sa-c360d-book">
    <fieldset disabled={disabled} className="sa-c360d-cols">
      <div className="sa-c360d-left">
        <section className="sa-c360d-sec">
          <div className="sa-c360d-sec-head"><span className="sa-c360d-label" id="sa-book-date-label">Day</span>
            <span className="sa-c360d-pager">
              <button type="button" className="sa-c360-icon" aria-label="Earlier days" disabled={weekStart === 0} onClick={() => setWeekStart(0)}><ChevronLeft size={16} aria-hidden="true" /></button>
              <button type="button" className="sa-c360-icon" aria-label="Later days" disabled={weekStart + STRIP >= HORIZON} onClick={() => setWeekStart(STRIP)}><ChevronRight size={16} aria-hidden="true" /></button>
            </span></div>
          <div className="sa-c360d-days" role="radiogroup" aria-labelledby="sa-book-date-label">
            {days.map(d => { const open = dayCapacity(slots, d, operationalNow), none = !slotsLoading && active && open === 0, selected = d === date, parts = dayParts(d);
              const top = d === businessDate ? 'Today' : d === civilAddDays(businessDate, 1) ? 'Tomorrow' : parts.weekday;
              return <button key={d} type="button" role="radio" aria-checked={selected} disabled={none} aria-label={`${shortDate(d)}, ${slotsLoading ? 'loading' : `${open} open`}`}
                className={['sa-c360d-day', selected && 'is-selected', none && 'is-none'].filter(Boolean).join(' ')}
                onClick={() => { if (d !== date) { setDate(d); setSlotId(''); setNotice(''); } }}>
                <span>{top}</span><strong>{parts.text}</strong><small>{slotsLoading ? '…' : none ? 'Full' : `${open} open`}</small></button>; })}
          </div>
        </section>

        <section className="sa-c360d-sec">
          <span className="sa-c360d-label" id="sa-book-slot-label">Time</span>
          {!active ? null : slotsLoading ? <span className="sa-c360d-hint" role="status">Loading slots…</span>
            : !daySlots.some(s => slotBookable(s, operationalNow)) ? <span className="sa-c360d-hint">No open slots this day — try another</span>
            : <div className="sa-c360d-periods" role="radiogroup" aria-labelledby="sa-book-slot-label">
              {PERIODS.map(period => { const list = daySlots.filter(s => slotPeriod(s.startsAt) === period && slotState(s, operationalNow) !== 'past'); if (!list.length) return null;
                return <div key={period} className="sa-c360d-period"><small>{period}</small>
                  <div className="sa-c360d-chiprow">
                    {list.map(s => { const state = slotState(s, operationalNow), selected = s.id === slotId, closed = state === 'full';
                      return <button key={s.id} type="button" role="radio" aria-checked={selected} disabled={closed}
                        aria-label={`${istTime(s.startsAt)}, ${state === 'open' ? 'open' : state === 'filling' ? `filling up, ${s.remaining} left` : 'full'}`}
                        className={['sa-c360d-chip', state === 'filling' && 'is-filling', closed && 'is-off', selected && 'is-selected'].filter(Boolean).join(' ')}
                        onClick={() => { setSlotId(s.id); setNotice(''); }}>{istTime(s.startsAt)}{state === 'filling' && <em>{s.remaining} left</em>}</button>; })}
                  </div></div>; })}
            </div>}
        </section>

        <section className="sa-c360d-sec">
          <span className="sa-c360d-label" id="sa-book-service-label">Service</span>
          <div className="sa-c360d-chiprow" role="radiogroup" aria-labelledby="sa-book-service-label">
            {SERVICE_TYPE_OPTIONS.map(option => { const off = option.value === 'FREE' && !freeAllowed, selected = option.value === serviceType;
              return <button key={option.value} type="button" role="radio" aria-checked={selected} disabled={off} title={off ? freeServiceReason(data) : undefined}
                className={['sa-c360d-chip', off && 'is-off', selected && 'is-selected'].filter(Boolean).join(' ')} onClick={() => pickService(option.value)}>{option.label}</button>; })}
          </div>
          {!freeAllowed && <span className="sa-c360d-hint">{freeServiceReason(data)}</span>}
        </section>
      </div>

      <div className="sa-c360d-right">
        <section className="sa-c360d-card">
          <div className="sa-c360d-sec-head"><h3 className="sa-c360d-title">Work to be done</h3><span className="sa-c360-count">{jobs}</span></div>
          {linkedNeeds.length + includedExtra.length + typed.length === 0 && <p className="sa-c360d-hint">Nothing added yet. Add what the customer wants done.</p>}
          <ul className="sa-c360d-work">
            {linkedNeeds.map(n => <li key={n.id}><span className="sa-c360d-work-main"><strong>{needLabel(n)}</strong></span>
              <button type="button" className="sa-c360d-x" aria-label={`Remove ${needLabel(n)}`} onClick={() => setLinkedIds(ids => ids.filter(id => id !== n.id))}><X size={14} aria-hidden="true" /></button></li>)}
            {includedExtra.map(w => <li key={w.id}><span className="sa-c360d-work-main"><strong>{w.label}</strong><small>{w.detail}{w.hours ? ` · ~${formatHours(w.hours)} h` : ''}</small></span>
              <button type="button" className="sa-c360d-x" aria-label={`Remove ${w.label}`} onClick={() => setRemovedExtra(ids => [...ids, w.id])}><X size={14} aria-hidden="true" /></button></li>)}
            {typed.map((text, i) => <li key={`${text}-${i}`}><span className="sa-c360d-work-main"><strong>{text}</strong><small>Concern</small></span>
              <button type="button" className="sa-c360d-x" aria-label={`Remove ${text}`} onClick={() => setTyped(list => list.filter((_, j) => j !== i))}><X size={14} aria-hidden="true" /></button></li>)}
          </ul>
          {(addableNeeds.length > 0 || addableExtra.length > 0) && <div className="sa-c360d-chiprow" role="group" aria-label="Add to this visit">
            {addableNeeds.map(n => { const fits = compatibleWithService(n, serviceType);
              return <button key={n.id} type="button" disabled={!fits} title={fits ? undefined : `Only with ${n.opportunityType === 'SERVICE' && n.serviceType === 'FREE' ? 'Free' : 'Paid'} service`} className="sa-c360d-chip is-add"
                onClick={() => setLinkedIds(ids => [...ids, n.id])}>+ {needLabel(n)}</button>; })}
            {addableExtra.map(w => <button key={w.id} type="button" className="sa-c360d-chip is-add" onClick={() => setRemovedExtra(ids => ids.filter(id => id !== w.id))}>+ {w.label}</button>)}
          </div>}
          <div className="sa-c360d-add">
            <input type="text" className="sa-c360d-input" aria-label="Add concern" placeholder="+ Add concern, press Enter" value={draft} maxLength={200}
              onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addConcern(); } }} />
          </div>
        </section>

        <section className="sa-c360d-card">
          <h3 className="sa-c360d-title">Customer said</h3>
          <div className="sa-c360d-chiprow" role="group" aria-label="Customer said">
            {CUSTOMER_SAID_CHIPS.map(chip => <button key={chip} type="button" aria-pressed={chips.includes(chip)} className={`sa-c360d-chip${chips.includes(chip) ? ' is-selected' : ''}`} onClick={() => toggleChip(chip)}>{chip}</button>)}
          </div>
          <input type="text" className="sa-c360d-input" aria-label="Note (optional)" placeholder={inbound ? 'Note (optional), e.g. wants Saturday morning' : 'Note (optional)'} value={note} maxLength={200} onChange={e => setNote(e.target.value)} />
        </section>

        <div className="sa-c360d-summary" aria-live="polite">{summary}</div>
        <Button variant="contained" fullWidth disabled={pending || loading || !!blockedReason || !value || issues.length > 0} onClick={() => void save()}>{pending ? 'Booking…' : 'Book appointment'}</Button>
        {hint && <span className="sa-c360d-hint sa-c360d-reason">{hint}</span>}
        {notice && <span role="status" className="sa-c360d-hint sa-c360d-notice">{notice}</span>}
        {error && <span role="alert" className="sa-c360d-hint sa-c360d-error">{error}</span>}
      </div>
    </fieldset>

    <div className="sa-c360d-foot">
      <button type="button" role="switch" aria-checked={inbound} className="sa-c360-link sa-c360d-called" onClick={() => setInbound(v => !v)}>Customer called us{inbound ? ' (on)' : ''}</button>
      {doNotDisturb && <span className="sa-c360d-hint">Do not disturb is on — only bookings the customer asked for</span>}
    </div>
  </div>;
}

export function BookAppointmentDialog(props: BookAppointmentDialogProps) {
  const { open, onClose, data } = props;
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const trackPending = (value: boolean) => { pendingRef.current = value; setPending(value); };
  const registration = data.context?.vehicle.registration ?? data.portfolio?.find(p => p.vehicle.id === data.selectedVehicleId)?.vehicle.registration;
  const close = () => { if (!pendingRef.current) onClose(); };
  return <AppDialog open={open} onClose={close} width={880} showCloseButton title="Book appointment" description={`${customerName(data.customer.displayName)} · ${registration ?? 'vehicle'}`} disableBackdropClose={pending} disableEscapeClose={pending}>
    {open && <BookAppointmentContent {...props} onClose={close} onPendingChange={trackPending} />}
  </AppDialog>;
}

export default BookAppointmentDialog;
