import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronRight, Search, X } from 'lucide-react';
import { Input, Select, Textarea } from '../../components/common/FormControls';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';
import { branches, branchName, dealerDate, displayDate, emptyBookingForm, estimateVehicle, money, salespeople, salespersonName, suggestAction, vehicleCatalogue, vehicleName } from './bookingCatalogueData';
import type { BookingDocument, BookingDraft, BookingFormData } from './bookingCatalogueData';
import { validateBookingStep } from './bookingLogic';
import type { BookingErrors } from './bookingLogic';
interface Props {
  records: BookingDocument[]; draft?: BookingDraft; initialNotice?: string;
  onClose: () => void; onSaveDraft: (data: BookingFormData, step: number, id: string) => void;
  onCreated: (data: BookingFormData, draftId: string) => void;
}
const steps = ['Customer', 'Vehicle', 'Booking details', 'Review'];
export default function BookingNewIntakeDialog({ records, draft, initialNotice, onClose, onSaveDraft, onCreated }: Props) {
  const [initial] = useState(() => draft?.data ?? emptyBookingForm());
  const [data, setData] = useState<BookingFormData>(initial);
  const [step, setStep] = useState(draft?.step ?? 1);
  const [reached, setReached] = useState(draft?.step ?? 1);
  const [errors, setErrors] = useState<BookingErrors>({});
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState(initialNotice ?? '');
  const [modelSearch, setModelSearch] = useState('');
  const [closeChoice, setCloseChoice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const draftId = useRef(draft?.id ?? crypto.randomUUID());
  const savedVersion = useRef(JSON.stringify(initial));
  const submitted = useRef(false);
  const firstInput = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const requestClose = useCallback(() => {
    if (submitting) return;
    if (JSON.stringify(data) !== savedVersion.current) setCloseChoice(true); else onClose();
  }, [data, onClose, submitting]);
  const latestClose = useRef<() => void>(() => {});
  useEffect(() => { latestClose.current = closeChoice ? () => setCloseChoice(false) : requestClose; }, [closeChoice, requestClose]);
  const stableClose = useCallback(() => latestClose.current(), []);
  const { containerRef, handleKeyDown } = useDialogFocusTrap<HTMLDivElement>({ isOpen: true, onClose: stableClose, initialFocusRef: firstInput, fallbackFocusRef: closeRef });
  useEffect(() => {
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    const root = document.getElementById('root'); const wasInert = root?.inert ?? false;
    document.body.style.overflow = 'hidden'; if (root) root.inert = true;
    return () => { document.body.style.overflow = overflow; if (root) root.inert = wasInert; focused?.focus(); };
  }, []);
  useEffect(() => {
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (JSON.stringify(data) === savedVersion.current || submitted.current) return;
      event.preventDefault(); event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [data]);
  function update<K extends keyof BookingFormData>(key: K, value: BookingFormData[K]) {
    setData(previous => {
      const next = { ...previous, [key]: value };
      if (key === 'modelId') { next.variant = ''; next.colour = ''; }
      if (key === 'variant') next.colour = '';
      if (key === 'salespersonId' && previous.actionOwnerId === previous.salespersonId) next.actionOwnerId = String(value);
      if (['funding', 'exchange', 'deliveryChoice'].includes(key) && previous.actionTitle === suggestAction(previous)) next.actionTitle = suggestAction(next);
      if (key === 'deliveryChoice' && value === 'undecided') next.requestedDate = '';
      return next;
    });
    setErrors(previous => ({ ...previous, [key]: undefined }));
    if (key === 'modelId' || key === 'variant') setMessage('Vehicle selection changed. Please choose the compatible variant and colour again.');
  }
  function showErrors(nextErrors: BookingErrors, nextStep = step) {
    setErrors(nextErrors); setStep(nextStep);
    window.setTimeout(() => document.getElementById(`booking-${Object.keys(nextErrors)[0]}`)?.focus(), 40);
  }
  function continueStep() {
    const nextErrors = validateBookingStep(data, step);
    if (Object.keys(nextErrors).length) { showErrors(nextErrors); return; }
    const nextStep = Math.min(step + 1, 4); setStep(nextStep); setReached(Math.max(reached, nextStep)); setErrors({});
    window.setTimeout(() => document.getElementById('booking-step-heading')?.focus(), 30);
  }
  function saveDraft(close = false) {
    const customerErrors = validateBookingStep(data, 1);
    const minimal = { ...(customerErrors.customerName ? { customerName: customerErrors.customerName } : {}), ...(customerErrors.mobile ? { mobile: customerErrors.mobile } : {}) };
    if (Object.keys(minimal).length) { setCloseChoice(false); showErrors(minimal, 1); return; }
    onSaveDraft(data, step, draftId.current); savedVersion.current = JSON.stringify(data); setMessage('Draft saved. You can resume from the Drafts view.');
    if (close) onClose();
  }
  function submit() {
    if (submitted.current) return;
    for (const index of [1, 2, 3]) {
      const nextErrors = validateBookingStep(data, index);
      if (Object.keys(nextErrors).length) { showErrors(nextErrors, index); return; }
    }
    submitted.current = true; setSubmitting(true);
    try { onCreated(data, draftId.current); }
    catch (error) { submitted.current = false; setSubmitting(false); setMessage(error instanceof Error ? error.message : 'Booking could not be recorded. Your entries have been kept.'); }
  }
  const model = vehicleCatalogue.find(item => item.id === data.modelId);
  const matches = search.trim().length >= 2 ? records.filter(record => [record.customerName, record.mobile, record.email, record.enquiryReference].some(value => value.toLowerCase().includes(search.trim().toLowerCase()))).filter((record, index, rows) => rows.findIndex(other => other.customerId === record.customerId) === index).slice(0, 6) : [];
  const existing = records.filter(record => record.state === 'Recorded' && ((data.customerId && record.customerId === data.customerId) || (data.mobile.replace(/\D/g, '').length >= 7 && record.mobile.replace(/\D/g, '') === data.mobile.replace(/\D/g, ''))));
  const [acknowledgedDuplicate, setAcknowledgedDuplicate] = useState('');
  const duplicateSignature = existing.map(item => item.id).join(',');
  const [viewExistingId, setViewExistingId] = useState('');
  function chooseCustomer(record: BookingDocument) {
    setData(previous => ({ ...previous, customerId: record.customerId, enquiryReference: record.enquiryReference, customerName: record.customerName, mobile: record.mobile, email: record.email,
      salespersonId: record.salespersonId || previous.salespersonId, actionOwnerId: record.salespersonId || previous.salespersonId, branchId: record.branchId,
      modelId: record.modelId, variant: record.variant, colour: record.colour }));
    setSearch(''); setErrors({}); setMessage('Customer and enquiry vehicle details copied into this draft. The original record is unchanged.');
  }
  function input(key: keyof BookingFormData, label: string, type = 'text', required = false, help = '') {
    return <div className="booking-field" key={key}><label htmlFor={`booking-${key}`}>{label} {required ? <span className="booking-required">*</span> : <span className="booking-muted">(optional)</span>}</label>
      <Input id={`booking-${key}`} type={type} value={String(data[key])} onChange={event => update(key, event.target.value)} error={errors[key]} aria-describedby={errors[key] ? `booking-${key}-error` : help ? `booking-${key}-help` : undefined} aria-required={required} {...(['requestedDate', 'tentativeDate'].includes(key) ? { min: dealerDate() } : {})} {...(key === 'paymentDate' ? { max: dealerDate() } : {})} />
      {help && <small id={`booking-${key}-help`}>{help}</small>}{errors[key] && <small className="booking-error" id={`booking-${key}-error`}>{errors[key]}</small>}</div>;
  }
  function select(key: keyof BookingFormData, label: string, options: { value: string; label: string }[], required = true) {
    return <div className="booking-field" key={key}><label htmlFor={`booking-${key}`}>{label} {required && <span className="booking-required">*</span>}</label>
      <Select id={`booking-${key}`} value={String(data[key])} onChange={event => update(key, event.target.value)} error={errors[key]} aria-required={required} aria-describedby={errors[key] ? `booking-${key}-error` : undefined} options={[{ value: '', label: `Select ${label.toLowerCase()}` }, ...options]} />
      {errors[key] && <small className="booking-error" id={`booking-${key}-error`}>{errors[key]}</small>}</div>;
  }
  const options = (values: string[]) => values.map(value => ({ value, label: value }));
  const summary = <dl className="booking-review-list">
    <dt>Customer</dt><dd>{data.customerName || 'Not selected'}<small>{data.mobile} · {data.email}</small></dd>
    <dt>Vehicle</dt><dd>{vehicleName(data.modelId)} {data.variant}<small>{data.colour || 'Colour not selected'}</small></dd>
    <dt>Ownership</dt><dd>{salespersonName(data.salespersonId)}<small>{branchName(data.branchId)}</small></dd>
    <dt>Indicative demo price</dt><dd>{model && data.variant ? money(estimateVehicle(data.modelId, data.variant)) : 'Select a vehicle'}<small>Vehicle estimate only. Not a quotation or on-road total.</small></dd>
    <dt>Delivery request</dt><dd>{data.deliveryChoice === 'date' ? displayDate(data.requestedDate) : 'Not decided'}{data.tentativeDate && <small>Seller proposal: {displayDate(data.tentativeDate)} · Tentative</small>}</dd>
    <dt>Next action</dt><dd>{data.actionTitle}<small>{salespersonName(data.actionOwnerId)} · {displayDate(data.actionDueAt)} IST</small></dd>
  </dl>;
  return createPortal(<div className="booking-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) requestClose(); }}>
    <div className="booking-dialog" role="dialog" aria-modal="true" aria-labelledby="booking-dialog-title" ref={containerRef} onKeyDown={handleKeyDown}>
      <header className="booking-dialog-header"><div><p className="booking-eyebrow">Vehicle / Booking</p><h2 id="booking-dialog-title">{draft ? 'Resume booking' : 'New booking'}</h2><p className="booking-muted">A customer commitment, with a clear next step. Demo only.</p></div><button className="booking-icon-button" type="button" ref={closeRef} onClick={requestClose} aria-label="Close booking journey"><X size={20} /></button></header>
      {closeChoice ? <section className="booking-close-choice" role="alertdialog" aria-labelledby="booking-unsaved-title"><h3 id="booking-unsaved-title">Keep your booking progress?</h3><p>Your latest changes have not been saved.</p><div className="booking-actions"><button type="button" className="btn btn--primary" onClick={() => saveDraft(true)}>Save draft and close</button><button type="button" className="btn btn--outline" onClick={onClose}>Discard changes</button><button type="button" className="btn btn--outline" onClick={() => setCloseChoice(false)} autoFocus>Continue editing</button></div></section> : <>
      <nav className="booking-steps" aria-label="Booking steps">{steps.map((label, index) => <button type="button" key={label} disabled={index + 1 > reached} aria-current={step === index + 1 ? 'step' : undefined} onClick={() => { setStep(index + 1); setErrors({}); }}><span>{index + 1 < step ? <Check size={14} /> : index + 1}</span>{label}{index < 3 && <ChevronRight size={14} />}</button>)}</nav>
      <form className="booking-dialog-form" noValidate onSubmit={event => { event.preventDefault(); if (step === 4) submit(); else continueStep(); }}>
      <div className="booking-journey-body"><section className="booking-step-content" aria-labelledby="booking-step-heading"><h3 id="booking-step-heading" tabIndex={-1}>{['Who is buying?', 'Which vehicle are they booking?', 'What happens next?', 'Review the booking commitment'][step - 1]}</h3>
      <p className="booking-muted">{['Find existing details first. Required fields are marked *.', 'Choose one vehicle. Availability is not confirmed.', 'Record intent, then agree an owner and deadline.', 'Check the details. Creating a booking does not confirm payment, allocation or delivery.'][step - 1]}</p>
      {message && <p role="status" className="booking-notice">{message}</p>}
      {step === 1 && <>
        <div className="booking-field booking-search"><label htmlFor="booking-customer-search"><Search size={14} /> Find customer or enquiry</label><Input ref={firstInput} id="booking-customer-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, mobile, email or enquiry reference" />
          {matches.length > 0 && <ul className="booking-customer-results">{matches.map(record => <li key={record.id}><button type="button" onClick={() => chooseCustomer(record)}><strong>{record.customerName}</strong><span>{record.mobile.slice(0, -4).replace(/./g, '•')}{record.mobile.slice(-4)} · {record.enquiryReference}</span></button></li>)}</ul>}
          {search.trim().length >= 2 && !matches.length && <small>No matches. Enter a new customer below.</small>}
        </div>
        <div className="booking-fields">{input('customerName', 'Customer name', 'text', true)}{input('mobile', 'Mobile number', 'tel', true)}{input('email', 'Email', 'email', true)}{select('salespersonId', 'Salesperson', salespeople.map(person => ({ value: person.id, label: person.name })))}{select('branchId', 'Branch', branches.map(branch => ({ value: branch.id, label: branch.name })))}</div>
        <p className="booking-muted">Mobile: Unverified. Verification does not block this demo booking.</p>
        {existing.length > 0 && <section className="booking-notice"><strong>This contact has {existing.length} active booking(s).</strong><p>A shared phone does not necessarily mean the same person. Original records will not be merged.</p><div className="booking-actions"><button type="button" className="btn btn--outline" onClick={() => setViewExistingId(viewExistingId ? '' : existing[0].id)}>View existing booking</button><button type="button" className="btn btn--outline" onClick={() => setAcknowledgedDuplicate(duplicateSignature)}>Continue with another booking</button></div>{viewExistingId && existing.find(record => record.id === viewExistingId) && <p>{existing[0].number} · {existing[0].customerName} · {vehicleName(existing[0].modelId)} {existing[0].variant} · {existing[0].colour} · {salespersonName(existing[0].salespersonId)}</p>}{acknowledgedDuplicate === duplicateSignature && <small>Another booking acknowledged. Continue when ready.</small>}</section>}
      </>}
      {step === 2 && <><div className="booking-field"><label htmlFor="booking-model-search">Find a model</label><Input id="booking-model-search" value={modelSearch} onChange={event => setModelSearch(event.target.value)} placeholder="Search models" /></div><div className="booking-fields">{select('modelId', 'Model', vehicleCatalogue.filter(item => item.id === data.modelId || item.name.toLowerCase().includes(modelSearch.toLowerCase())).map(item => ({ value: item.id, label: item.name })))}{select('variant', 'Variant', options(model?.variants ?? []))}{select('colour', 'Colour', options(model?.colours ?? []))}</div><section className="booking-price"><span>Indicative demo vehicle price</span><strong>{model && data.variant ? money(estimateVehicle(data.modelId, data.variant)) : 'Select model and variant'}</strong><small>Quantity: 1 · Availability not confirmed</small><small>Not a confirmed quotation. Taxes, registration, insurance and offers are not calculated here.</small></section></>}
      {step === 3 && <>
        <div className="booking-fields">{select('funding', 'Funding preference', options(['Self-funded', 'Finance needed', 'Undecided']))}{select('exchange', 'Exchange assistance needed', options(['Yes', 'No', 'Undecided']))}{select('deliveryChoice', 'Customer-requested delivery', [{ value: 'date', label: 'Choose a date' }, { value: 'undecided', label: 'Not decided' }])}{data.deliveryChoice === 'date' && input('requestedDate', 'Requested delivery date', 'date', true)}{input('tentativeDate', 'Seller proposed delivery date', 'date', false, 'Tentative only. A dealer promise requires allocation/logistics confirmation.')}</div>
        <div className="booking-field"><label htmlFor="booking-instruction">Customer instruction <span className="booking-muted">(optional)</span></label><Textarea id="booking-instruction" rows={2} maxLength={500} placeholder="Anything needed to fulfil this booking, e.g. preferred contact time" value={data.instruction} onChange={event => update('instruction', event.target.value)} /></div>
        <section className="booking-next-action"><h4>Agree the next action</h4><p className="booking-muted">A suggestion based on this booking. Accept or edit it before continuing.</p><div className="booking-fields">{input('actionTitle', 'Next action', 'text', true)}{select('actionOwnerId', 'Action owner', salespeople.map(person => ({ value: person.id, label: person.name })))}{input('actionDueAt', 'Due date and time', 'datetime-local', true, 'India time (IST). Suggested working days are Monday-Friday.')}</div></section>
        <label className="booking-check"><input type="checkbox" checked={data.paymentEnabled} onChange={event => update('paymentEnabled', event.target.checked)} /> Add booking-payment details (optional)</label>
        {data.paymentEnabled && <section className="booking-payment"><h4>Payment recorded · not verified</h4><p className="booking-muted">This records supplied information. It does not collect money or issue a receipt.</p><div className="booking-fields">{input('paymentAmount', 'Amount (INR)', 'text', true)}{select('paymentMethod', 'Payment method', options(['Cash', 'UPI', 'Card', 'Bank transfer', 'Cheque']))}{input('paymentDate', 'Payment date', 'date', true)}{input('paymentReference', 'Reference or note')}</div></section>}
      </>}
      {step === 4 && <div className="booking-final-review">{summary}<dl className="booking-review-list"><dt>Funding / exchange</dt><dd>{data.funding} · Exchange assistance: {data.exchange}</dd><dt>Payment record</dt><dd>{data.paymentEnabled ? `${money(Number(data.paymentAmount))} · ${data.paymentMethod} · ${displayDate(data.paymentDate)}` : 'Not entered'}<small>{data.paymentEnabled ? `${data.paymentReference || 'No reference'} · Not verified` : 'Payment is not required to record this booking.'}</small></dd><dt>Customer instruction</dt><dd>{data.instruction || 'None'}</dd></dl><div className="booking-actions">{steps.slice(0, 3).map((label, index) => <button className="btn btn--outline" type="button" key={label} onClick={() => setStep(index + 1)}>Edit {label.toLowerCase()}</button>)}</div></div>}
      </section><aside className="booking-running-summary"><h3>Booking summary</h3>{summary}<p className="booking-muted">No operational confirmations or customer notifications are sent.</p></aside></div>
      <footer className="booking-dialog-footer"><div className="booking-actions"><button type="button" className="btn btn--outline" onClick={() => step > 1 ? setStep(step - 1) : requestClose()} disabled={submitting}>{step > 1 ? 'Back' : 'Cancel'}</button><button type="button" className="booking-text-button" onClick={() => saveDraft()} disabled={submitting}>Save draft</button></div><span className="booking-muted">Step {step} of 4</span><button type="submit" className="btn btn--primary" disabled={submitting}>{submitting ? 'Recording...' : step === 4 ? 'Create booking' : 'Continue'}</button></footer>
      </form></>}
    </div>
  </div>, document.body);
}
