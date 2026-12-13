import { useRef, useState } from 'react';
import SideDrawer from '../../components/common/SideDrawer';
import { Input, Select, Textarea } from '../../components/common/FormControls';
import { branchName, displayDate, money, nextWorkingTime, salespeople, salespersonName, vehicleName } from './bookingCatalogueData';
import type { BookingDocument } from './bookingCatalogueData';
import { completeBookingFollowup, getBookingAttention, planBookingFollowup } from './bookingLogic';
interface Props { booking: BookingDocument; onClose: () => void; onUpdate: (record: BookingDocument) => void; focusFollowup?: boolean }
export default function BookingPreviewDrawer({ booking, onClose, onUpdate, focusFollowup }: Props) {
  const actionInput = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const [outcome, setOutcome] = useState('Connected');
  const [title, setTitle] = useState(booking.nextAction?.title ?? 'Schedule customer update');
  const [ownerId, setOwnerId] = useState(booking.nextAction?.ownerId ?? booking.salespersonId);
  const [dueAt, setDueAt] = useState(booking.nextAction?.dueAt ?? nextWorkingTime());
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const active = booking.state === 'Recorded';
  const attention = getBookingAttention(booking);
  function activity(text: string) { return { id: crypto.randomUUID(), at: new Date().toISOString(), text }; }
  function logInteraction() {
    if (!note.trim()) { setError('Enter what happened and any agreement with the customer.'); document.getElementById('booking-interaction-note')?.focus(); return; }
    onUpdate({ ...booking, activities: [...booking.activities, activity(`Interaction logged · ${outcome}: ${note.trim()}`)] });
    setNote(''); setError(''); setNotice('Interaction saved locally. No call or message was sent.');
  }
  function saveAction() {
    try {
      onUpdate(planBookingFollowup(booking, { title, ownerId, dueAt }));
      setError(''); setNotice('Next action saved. Operational milestones have not changed.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The next action could not be saved.');
      document.getElementById(!title.trim() ? 'booking-followup-title' : !ownerId ? 'booking-followup-owner' : 'booking-followup-due')?.focus();
    }
  }
  function completeAction() {
    if (!booking.nextAction) return;
    onUpdate(completeBookingFollowup(booking));
    setTitle('Schedule customer update'); setDueAt(nextWorkingTime()); setNotice('Follow-up completed. Plan the next action below; finance, payment and allocation remain unchanged.'); setError('');
  }
  return <SideDrawer isOpen title={booking.number} subtitle={`${booking.customerName} · ${vehicleName(booking.modelId)} ${booking.variant}`} onClose={onClose} initialFocusRef={focusFollowup ? actionInput : undefined} panelClassName="side-drawer__panel--wide" contentClassName="booking-detail">
    <p className="booking-demo-label">Demo data · Changes stay in this browser</p>
    <section className="booking-detail-section"><span className={`booking-state booking-state--${active ? 'active' : 'settled'}`}>{booking.state}</span><h3>{attention.group}</h3><ul>{attention.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul></section>
    {notice && <p className="booking-notice" role="status">{notice}</p>}
    {error && <p className="booking-error" role="alert">{error}</p>}
    <section className="booking-detail-section"><h3>Customer & vehicle</h3><dl className="booking-review-list"><dt>Customer</dt><dd>{booking.customerName}<small>{booking.mobile} · Mobile unverified</small><small>{booking.email}</small></dd><dt>Vehicle</dt><dd>{vehicleName(booking.modelId)} · {booking.variant} · {booking.colour}</dd><dt>Salesperson / branch</dt><dd>{salespersonName(booking.salespersonId)} · {branchName(booking.branchId)}</dd><dt>Enquiry</dt><dd>{booking.enquiryReference || 'Not linked'}</dd><dt>Recorded</dt><dd>{displayDate(booking.createdAt)}</dd></dl></section>
    <section className="booking-detail-section"><h3>Customer expectation</h3><dl className="booking-review-list"><dt>Requested delivery</dt><dd>{displayDate(booking.requestedDate)}</dd><dt>Seller proposal</dt><dd>{booking.tentativeDate ? `${displayDate(booking.tentativeDate)} · Tentative` : 'Not proposed'}</dd><dt>Dealer promise</dt><dd>{booking.confirmedPromise ? displayDate(booking.confirmedPromise.date) : 'Not confirmed'}{booking.confirmedPromise && <small>{booking.confirmedPromise.source} · Updated {displayDate(booking.confirmedPromise.updatedAt)}</small>}</dd><dt>Instruction</dt><dd>{booking.instruction || 'None'}</dd></dl></section>
    {active && <section className="booking-detail-section booking-next-action"><h3>Next action</h3><p className="booking-muted">{booking.nextAction ? `Current: ${booking.nextAction.title}` : 'No next action planned. Completing a follow-up does not complete other milestones.'}</p>
      <div className="booking-fields"><div className="booking-field"><label htmlFor="booking-followup-title">Action *</label><Input ref={actionInput} id="booking-followup-title" value={title} onChange={event => setTitle(event.target.value)} /></div><div className="booking-field"><label htmlFor="booking-followup-owner">Owner *</label><Select id="booking-followup-owner" value={ownerId} onChange={event => setOwnerId(event.target.value)} options={[{ value: '', label: 'Select owner' }, ...salespeople.map(person => ({ value: person.id, label: person.name }))]} /></div><div className="booking-field"><label htmlFor="booking-followup-due">Due date and time (IST) *</label><Input id="booking-followup-due" type="datetime-local" value={dueAt} onChange={event => setDueAt(event.target.value)} /></div></div>
      <div className="booking-actions"><button type="button" className="btn btn--primary" onClick={saveAction}>Save next action</button>{booking.nextAction && <button type="button" className="btn btn--outline" onClick={completeAction}>Complete current follow-up</button>}</div>
    </section>}
    {active && <section className="booking-detail-section"><h3>Log customer interaction</h3><p className="booking-muted">Record an interaction that has already happened. This does not contact the customer.</p><div className="booking-field"><label htmlFor="booking-interaction-outcome">Outcome</label><Select id="booking-interaction-outcome" value={outcome} onChange={event => setOutcome(event.target.value)} options={['Connected', 'No answer', 'Callback requested', 'Information received'].map(value => ({ value, label: value }))} /></div><div className="booking-field"><label htmlFor="booking-interaction-note">What happened? *</label><Textarea id="booking-interaction-note" rows={3} maxLength={1000} value={note} onChange={event => setNote(event.target.value)} placeholder="Customer response and agreed next step" /></div><button type="button" className="btn btn--outline" onClick={logInteraction}>Save interaction</button></section>}
    <section className="booking-detail-section"><h3>Price & funding</h3><dl className="booking-review-list"><dt>Indicative demo vehicle price</dt><dd>{money(booking.estimate)}<small>Not a quotation or on-road total</small></dd><dt>Funding preference</dt><dd>{booking.funding}</dd><dt>Exchange assistance</dt><dd>{booking.exchange}</dd><dt>Booking payment</dt><dd>{booking.payment ? `${money(booking.payment.amount)} · ${booking.payment.method}` : 'Not entered'}{booking.payment && <small>{displayDate(booking.payment.date)} · {booking.payment.reference || 'No reference'} · Payment recorded, not verified</small>}</dd></dl></section>
    <section className="booking-detail-section"><h3>Operational information</h3><p className="booking-muted">Read-only sample snapshots. A follow-up does not update these sources.</p>{booking.dependencies.map(dependency => <div className="booking-dependency" key={dependency.name}><strong>{dependency.name}: {dependency.state}</strong><small>{dependency.source} · Updated {displayDate(dependency.updatedAt)}</small></div>)}</section>
    <section className="booking-detail-section"><h3>Activity</h3><ol className="booking-activity">{[...booking.activities].reverse().map(item => <li key={item.id}><p>{item.text}</p><small>{displayDate(item.at)}</small></li>)}</ol></section>
  </SideDrawer>;
}
