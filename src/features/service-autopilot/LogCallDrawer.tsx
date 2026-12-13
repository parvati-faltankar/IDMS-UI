import { useEffect, useRef, useState } from 'react';
import { Button } from '@mui/material';
import { X } from 'lucide-react';
import AppDrawer from '../../components/app/AppDrawer';
import type { Customer360 } from '../../../packages/service-autopilot-contracts/src/index';
import { loadDraftContext, OperationError, saveEngagement, type DraftContext } from './api/engagementClient';
import { loadCustomer360 } from './api/businessClient';
import { ReviewedCommandSession } from './api/reviewedCommand';
import { useOperations } from './OperationsContext';
import { customerName } from './businessPresentation';
import { localInput } from './EngagementPanel';
import { needLabel } from './bookingPayload';
import type { LogCallDrawerProps } from './customerDialogs.types';
import {
  buildCallLog, CALL_OUTCOMES, callbackOptions, callLogIssues, callLogSummary, formatWhen, isConnectedOutcome, isUnansweredOutcome, NEED_RESPONSE_OPTIONS,
  RESPONSE_QUICK_CHIPS, retrySuggestion, type CallChannel, type CallOutcomeId, type NeedResponse,
} from './callLogPayload';
import './customerDialogs.css';

const CHANNELS: { value: CallChannel; label: string }[] = [{ value: 'call', label: 'Call' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'sms', label: 'SMS' }];
const RESPONSE_MAX = 500;
const errorText = (e: unknown) => e instanceof Error && e.message ? e.message : 'Something went wrong. Your notes are kept.';
const safeInstant = (local: string): string | null => { const t = Date.parse(`${local}:00+05:30`); return local && !Number.isNaN(t) ? new Date(t).toISOString() : null; };
const chipClass = (on: boolean) => `sa-c360d-chip${on ? ' is-selected' : ''}`;

type ContentProps = Omit<LogCallDrawerProps, 'open'>;

/** Drawer body (exported for SSR tests). */
export function LogCallContent({ onClose, onSaved, data, selectedIds, needTitles, internalReview, onBook, onWrongNumber, onPending, openCallback = false }: ContentProps) {
  const { operations: ops, actorId } = useOperations();
  const operationalNow = ops?.operationalNow ?? '';
  const [current, setCurrent] = useState<Customer360>(data);
  const [context, setContext] = useState<DraftContext | null>(null);
  const [loading, setLoading] = useState(true), [revision, setRevision] = useState(0);
  const [outcome, setOutcome] = useState<CallOutcomeId | null>(null);
  const [channel, setChannel] = useState<CallChannel>('call'), [showVia, setShowVia] = useState(false);
  const [earlier, setEarlier] = useState(false), [earlierAt, setEarlierAt] = useState(() => operationalNow ? localInput(operationalNow) : '');
  const [response, setResponse] = useState('');
  const [needResponses, setNeedResponses] = useState<Record<string, NeedResponse | undefined>>({});
  const [cbPick, setCbPick] = useState<string | null>(null), [cbCustom, setCbCustom] = useState('');
  const [error, setError] = useState(''), [notice, setNotice] = useState(''), [pending, setPending] = useState(false);
  const session = useRef(new ReviewedCommandSession());

  const ownershipVerified = !!data.context?.ownership && data.context.ownership.customerId === data.customer.id;
  const blockedReason = !actorId ? 'Select your CRE profile first' : !ownershipVerified ? "Vehicle ownership isn't verified yet" : !ops ? 'Loading your workspace…' : '';

  // Fresh context + fresh need versions (same refresh EngagementForm does), reloaded after a 409.
  useEffect(() => {
    if (blockedReason) return;
    const c = new AbortController(); setLoading(true);
    void Promise.all([loadDraftContext(data.customer.id, data.selectedVehicleId, c.signal), loadCustomer360(data.customer.id, data.selectedVehicleId, 1, c.signal)])
      .then(([ctx, fresh]) => { if (!c.signal.aborted) { setContext(ctx); setCurrent(fresh); setLoading(false); } })
      .catch((e: unknown) => { if (!c.signal.aborted) { setError(errorText(e)); setLoading(false); } });
    return () => c.abort();
  }, [blockedReason, data.customer.id, data.selectedVehicleId, revision]);

  const needIds = selectedIds.filter(id => current.opportunities.some(o => o.id === id));
  const titleOf = (id: string) => needTitles[id] ?? needLabel(current.opportunities.find(o => o.id === id)!);
  const connected = isConnectedOutcome(outcome), unanswered = isUnansweredOutcome(outcome);
  const callbackChoices = callbackOptions(operationalNow, current.customer.preferredContactTime);
  const callbackAt = outcome !== 'callback' ? null : cbPick === 'custom' ? safeInstant(cbCustom) : (cbPick ?? callbackChoices[0]?.at ?? null);
  const retry = unanswered ? retrySuggestion(operationalNow) : null;
  const occurredAt = earlier ? safeInstant(earlierAt) : (operationalNow || null);
  const activeResponses = needIds.filter(id => needResponses[id]);
  const customerAgreed = !internalReview && outcome === 'connected' && needIds.some(id => needResponses[id] === 'interested');

  const value = outcome && context && ops && occurredAt ? buildCallLog({ operations: ops, actorId, data: current, context, outcome, channel, internalReview, openCallback, occurredAt, response, selectedIds: needIds,
    needResponses, callbackAt, retryLabel: retry?.label ?? null }) : null;
  const issues = callLogIssues({ outcome, response, callbackAt, occurredAt, operationalNow, actorId }, value);
  const summary = callLogSummary({ outcome, updatedNeeds: connected ? activeResponses.length : 0, callbackLabel: callbackAt ? formatWhen(callbackAt, operationalNow) : null, retryLabel: retry?.label ?? null });
  const hint = blockedReason || (loading ? 'Loading…' : issues[0] ?? '');

  const setBusy = (v: boolean) => { setPending(v); onPending?.(v); };
  // "Save call & book" records the call first, so the response and per-need outcomes are never lost, then opens booking.
  const save = async (then: 'close' | 'book' = 'close') => {
    if (!value || issues.length || loading || !session.current.begin()) return;
    setBusy(true); setError(''); setNotice('');
    try { await saveEngagement({ ...value, idempotencyKey: session.current.keyFor(value) }); session.current.finish(); setBusy(false); if (then === 'book') onBook(); else onSaved(); }
    catch (e) {
      if (e instanceof OperationError && e.status === 409) { setNotice('This customer changed — refreshing'); setRevision(n => n + 1); }
      else setError(errorText(e));
    } finally { session.current.finish(); setBusy(false); }
  };

  const addQuick = (chip: string) => setResponse(text => { const t = text.trim(); if (!t) return chip; if (t.toLowerCase().includes(chip.toLowerCase())) return text; return `${t}; ${chip}`.slice(0, RESPONSE_MAX); });
  const setNeed = (id: string, choice: NeedResponse) => setNeedResponses(map => ({ ...map, [id]: map[id] === choice ? undefined : choice }));
  const needOptions = internalReview ? NEED_RESPONSE_OPTIONS.filter(o => o.value === 'interested').map(o => ({ ...o, label: 'Discussed' })) : NEED_RESPONSE_OPTIONS;

  return <div className="sa-c360d-log">
    <header className="sa-c360d-log-head">
      <div><h2>Log call</h2><p>{customerName(data.customer.displayName)}</p></div>
      <button type="button" className="sa-c360-icon" aria-label="Close" disabled={pending} onClick={onClose}><X size={16} aria-hidden="true" /></button>
    </header>

    <fieldset className="sa-c360d-log-body" disabled={!!blockedReason || pending} style={{ border: 0, margin: 0, minWidth: 0 }}>
      <section className="sa-c360d-sec">
        <span className="sa-c360d-label" id="sa-log-outcome">How did it go?</span>
        <div className="sa-c360d-chiprow" role="radiogroup" aria-labelledby="sa-log-outcome">
          {CALL_OUTCOMES.filter(o => !(internalReview && o.id === 'callback')).map(o => <button key={o.id} type="button" role="radio" aria-checked={outcome === o.id} className={chipClass(outcome === o.id)}
            onClick={() => setOutcome(o.id)}>{o.label}</button>)}
        </div>
        {showVia ? <div className="sa-c360d-chiprow" role="radiogroup" aria-label="Contacted via">
          {CHANNELS.map(c => <button key={c.value} type="button" role="radio" aria-checked={channel === c.value} className={chipClass(channel === c.value)} onClick={() => setChannel(c.value)}>{c.label}</button>)}
        </div> : <button type="button" className="sa-c360-link" style={{ justifySelf: 'start', fontSize: 12 }} onClick={() => setShowVia(true)}>Not a call?</button>}
      </section>

      <section className="sa-c360d-sec">
        <span className="sa-c360d-label">When</span>
        <div className="sa-c360d-row" style={{ justifyContent: 'flex-start' }}>
          <span className="sa-c360d-chip is-selected" aria-live="polite">{earlier ? 'Earlier' : 'Just now'}</span>
          {earlier
            ? <><input type="datetime-local" className="sa-c360d-input" style={{ width: 220 }} aria-label="Call time (IST)" value={earlierAt} max={operationalNow ? localInput(operationalNow) : undefined} onChange={e => setEarlierAt(e.target.value)} />
              <button type="button" className="sa-c360-link" style={{ fontSize: 12 }} onClick={() => setEarlier(false)}>Just now</button></>
            : <button type="button" className="sa-c360-link" style={{ fontSize: 12 }} onClick={() => setEarlier(true)}>Earlier…</button>}
        </div>
      </section>

      {connected && <section className="sa-c360d-sec">
        <label className="sa-c360d-label" htmlFor="sa-log-said">What did they say?</label>
        <input id="sa-log-said" type="text" className="sa-c360d-input" value={response} maxLength={RESPONSE_MAX} placeholder="One line is enough" onChange={e => setResponse(e.target.value)} />
        <div className="sa-c360d-chiprow" role="group" aria-label="Quick replies">
          {RESPONSE_QUICK_CHIPS.map(chip => <button key={chip} type="button" className="sa-c360d-chip" onClick={() => addQuick(chip)}>{chip}</button>)}
        </div>
        {needIds.length > 0 && <div style={{ display: 'grid', gap: 6 }}>
          {needIds.map(id => <div key={id} className="sa-c360d-need-row"><strong>{titleOf(id)}</strong>
            <span className="sa-c360d-seg" role="group" aria-label={`${titleOf(id)} response`}>
              {needOptions.map(o => <button key={o.value} type="button" aria-pressed={needResponses[id] === o.value} className={chipClass(needResponses[id] === o.value)} onClick={() => setNeed(id, o.value)}>{o.label}</button>)}
            </span></div>)}
        </div>}
        {customerAgreed && <div className="sa-c360d-book-cta"><span>Customer agreed to book</span><Button variant="contained" size="small" disabled={!value || issues.length > 0 || loading || pending} onClick={() => void save('book')}>Save call & book</Button></div>}
      </section>}

      {outcome === 'callback' && <section className="sa-c360d-sec">
        <span className="sa-c360d-label" id="sa-log-callback">Call back</span>
        <div className="sa-c360d-chiprow" role="radiogroup" aria-labelledby="sa-log-callback">
          {callbackChoices.map(o => { const on = cbPick === 'custom' ? false : (cbPick ?? callbackChoices[0]?.at) === o.at;
            return <button key={o.id} type="button" role="radio" aria-checked={on} className={chipClass(on)} onClick={() => setCbPick(o.at)}>{o.label}{o.preferred ? ' · their preferred time' : ''}</button>; })}
          <button type="button" role="radio" aria-checked={cbPick === 'custom'} className={chipClass(cbPick === 'custom')} onClick={() => setCbPick('custom')}>Pick a time…</button>
        </div>
        {cbPick === 'custom' && <input type="datetime-local" className="sa-c360d-input" style={{ width: 240 }} aria-label="Callback time (IST)" value={cbCustom} min={operationalNow ? localInput(operationalNow) : undefined} onChange={e => setCbCustom(e.target.value)} />}
      </section>}

      {unanswered && retry && <p className="sa-c360d-calm">Try again {retry.label}. The customer stays in your worklist.</p>}
      {outcome === 'wrong_number' && <div className="sa-c360d-row"><span className="sa-c360d-calm" style={{ flex: 1 }}>Stop calling this number?</span><Button variant="outlined" size="small" onClick={onWrongNumber}>Mark Do not disturb</Button></div>}
    </fieldset>

    <footer className="sa-c360d-log-foot">
      <div className="sa-c360d-log-sum" aria-live="polite">{summary}</div>
      {notice && <span role="status" className="sa-c360d-hint sa-c360d-notice">{notice}</span>}
      {error && <span role="alert" className="sa-c360d-hint sa-c360d-error">{error}</span>}
      {hint && <span className="sa-c360d-hint">{hint}</span>}
      <Button variant="contained" fullWidth disabled={pending || loading || !!blockedReason || !value || issues.length > 0} onClick={() => void save()}>{pending ? 'Saving…' : 'Save'}</Button>
    </footer>
  </div>;
}

export function LogCallDrawer(props: LogCallDrawerProps) {
  const { open, onClose } = props;
  const pendingRef = useRef(false);
  const trackPending = (value: boolean) => { pendingRef.current = value; props.onPending?.(value); };
  const close = () => { if (!pendingRef.current) onClose(); };
  return <AppDrawer open={open} onClose={close} width={520}>
    {open && <LogCallContent {...props} onClose={close} onPending={trackPending} />}
  </AppDrawer>;
}

export default LogCallDrawer;
