import {creName} from './crePresentation';
import { customerName } from './businessPresentation';
import { businessLabel, displayDate } from './WorkspacePresentation';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, FormControlLabel, MenuItem, TextField } from '@mui/material';
import AppDrawer from '../../components/app/AppDrawer';
import type { BookingInput, CalendarResult, Customer360, OpportunityAction, ReviewedEngagement, ReviewedOutcome,AiProposal } from '../../../packages/service-autopilot-contracts/src/index';
import { civilAddDays, loadCalendar, loadDraftContext, OperationError, saveEngagement, type DraftContext } from './api/engagementClient';
import { useOperations } from './OperationsContext';
import { loadCustomer360 } from './api/businessClient';
import { ReviewedCommandSession } from './api/reviewedCommand';
import AiCopilot from './AiCopilot';
import VoiceInput from './VoiceInput';
import {appendVoiceTranscript} from './voiceAudio';

export const localInstant = (value: string) => new Date(`${value}:00+05:30`).toISOString();
export const localInput = (value: string) => new Date(Date.parse(value) + 330 * 60000).toISOString().slice(0, 16);
export function engagementDraftIssues(v: Omit<ReviewedEngagement, 'idempotencyKey'>): string[] {
  const errors: string[] = [];
  if (!v.actorId) errors.push('Select an active demo CRE.');
  if (v.status === 'connected' && !v.response.trim()) errors.push('Record the actual customer response.');
  if (v.response.trim().length > 2000 || v.notes.trim().length > 2000) errors.push('Response and notes allow at most 2,000 characters.');
  if (v.classification !== 'outbound' && !v.classificationEvidence.trim()) errors.push('Record classification evidence.');
  if (v.booking && (!v.booking.customerAccepted || !v.booking.acceptanceEvidence.trim() || !v.booking.slotId)) errors.push('Choose an available slot and explicitly record customer acceptance.');
  if (v.followUp && (!v.followUp.commitmentEvidence.trim() || !v.followUp.assignedCreId)) errors.push('An agreed callback needs evidence, assigned CRE and due time.');
  if (v.dispositions.some(d => !d.evidence.trim())) errors.push('Each selected disposition needs human evidence.');
  return errors;
}
export function draftIdentity(customerId: string, vehicleId: string | null, actorId: string) { return JSON.stringify([customerId, vehicleId, actorId]); }
export function EngagementReview({value,slotLabel,labels}:{labels?:{customer:string;vehicle:string;actor:string;callbackCre?:string;opportunities:Record<string,string>};value:Omit<ReviewedEngagement,'idempotencyKey'>;slotLabel:string}){
  return <div className="sa-reviewed-summary"><p>{labels?.customer??'Selected customer'} · {labels?.vehicle??'Selected vehicle'} · {labels?.actor??'Selected CRE'}</p><p>{businessLabel(value.classification)} · {businessLabel(value.channel)} · {businessLabel(value.purpose)} · {businessLabel(value.status)} · {displayDate(value.occurredAt,true)} Asia/Kolkata</p><p>Actual response: {value.response||'No connected response recorded'}</p>{value.notes&&<p>Notes: {value.notes}</p>}
    <h4>Independent opportunity decisions</h4>{value.dispositions.length?value.dispositions.map(d=><p key={d.opportunityId}>{labels?.opportunities[d.opportunityId]??'Selected opportunity'}: {businessLabel(d.outcome)} · {d.permanentScope==='none'?'This opportunity only':`Explicit permanent scope: ${businessLabel(d.permanentScope)}`} · {d.evidence}{d.callbackAgreed?' · Agreed callback linked':''}</p>):<p>No opportunity lifecycle changes.</p>}
    <h4>Appointment</h4>{value.booking?<p>{businessLabel(value.booking.serviceType)} · {displayDate(value.booking.date)} · {slotLabel} Asia/Kolkata · self-drop · customer acceptance: {value.booking.acceptanceEvidence}. Concerns: {value.booking.concerns||'None recorded'}. {value.booking.opportunityIds.length} linked service/advice needs.</p>:<p>No appointment will be booked.</p>}
    <h4>Follow-up commitment</h4>{value.followUp?<p>{new Date(value.followUp.dueAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} Asia/Kolkata · assigned CRE {labels?.callbackCre??'Selected callback CRE'} · {value.followUp.commitmentEvidence}</p>:<p>No callback was agreed or will be invented.</p>}
    <p>These intended changes will save together. Acceptance and appointments do not establish verified commercial conversion.</p></div>;
}
export function EngagementPanel({ data, selectedIds, onSaved, initialSlot = '', initialDate, inline = false, internalReview=false, onDraftStateChange }: { internalReview?:boolean; onDraftStateChange?:(open:boolean)=>void; inline?: boolean; data: Customer360; selectedIds: string[]; onSaved: () => void; initialSlot?: string; initialDate?: string }) {
  const { actorId, operations } = useOperations();
  const [mode, setMode] = useState<'interaction' | 'booking' | null>(initialSlot&&!internalReview ? 'booking' : null);
  const [pending,setPending]=useState(false);
  useEffect(()=>{onDraftStateChange?.(!!mode);return()=>onDraftStateChange?.(false);},[mode,onDraftStateChange]);
  const key = draftIdentity(data.customer.id, data.selectedVehicleId, actorId);
  const form=mode&&operations?<EngagementForm internalReview={internalReview} key={`${key}:${mode}`} data={data} selectedIds={selectedIds} quickBook={mode==='booking'} initialSlot={initialSlot} initialDate={initialDate} onPending={setPending} onClose={()=>setMode(null)} onSaved={()=>{setMode(null);onSaved();}}/>:null;
  return <section aria-label="Customer engagement actions"><div className="sa-engagement-actions"><span>{selectedIds.length} selected needs</span><Button variant="contained" disabled={pending||!actorId||!data.context?.ownership||data.context.ownership.customerId!==data.customer.id} onClick={()=>setMode('interaction')}>{internalReview?'Internal review':'Record customer response'}</Button><Button variant="outlined" disabled={internalReview||pending||!actorId||!data.context?.ownership||data.context.ownership.customerId!==data.customer.id} onClick={()=>setMode('booking')}>Quick Book Appointment</Button>{!actorId&&<p>Select a CRE to prepare a reviewed action.</p>}</div>
    {inline?form:mode&&operations&&<AppDrawer open onClose={()=>{if(!pending)setMode(null);}} width={760}>{form}</AppDrawer>}
  </section>;
}
export function EngagementForm({ data, selectedIds, quickBook, initialSlot, initialDate, onClose, onSaved,onPending,internalReview=false }: { internalReview?:boolean; data: Customer360; selectedIds: string[]; quickBook: boolean; initialSlot: string; initialDate?: string; onClose: () => void; onSaved: () => void;onPending?:(pending:boolean)=>void }) {
  const { operations: ops, actorId } = useOperations();
  const [currentData,setCurrentData]=useState(data);
  const [context, setContext] = useState<DraftContext | null>(null), [calendar, setCalendar] = useState<CalendarResult | null>(null);
  const [date, setDate] = useState(initialDate??ops!.businessDate), [revision, setRevision] = useState(0), [loading, setLoading] = useState(true);
  const [error, setError] = useState(''), [pending, setPending] = useState(false), [review, setReview] = useState(false), [conflicted, setConflicted] = useState(false);
  const [status, setStatus] = useState<ReviewedEngagement['status']>('connected'), [channel, setChannel] = useState<ReviewedEngagement['channel']>(data.customer.preferredChannel ?? 'call');
  const [purpose, setPurpose] = useState<ReviewedEngagement['purpose']>('service'), [classification, setClassification] = useState<ReviewedEngagement['classification']>(internalReview?'internal_review':'outbound');
  const [classificationEvidence, setClassificationEvidence] = useState(''), [occurredAt, setOccurredAt] = useState(localInput(ops!.operationalNow));
  const [response, setResponse] = useState(''), [notes, setNotes] = useState('');
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [rows, setRows] = useState<OpportunityAction[]>(selectedIds.filter(id => data.opportunities.some(o => o.id === id)).map(id => ({ opportunityId: id, expectedVersion: data.opportunities.find(o => o.id === id)!.recordVersion,
    outcome: 'unchanged', evidence: '', permanentScope: 'none', callbackAgreed: false })));
  const [withBooking, setWithBooking] = useState(quickBook), [slotId, setSlotId] = useState(initialSlot), [serviceType, setServiceType] = useState<BookingInput['serviceType']>(data.opportunities.some(o => o.opportunityType === 'SERVICE' && o.serviceType === 'FREE' && o.entitlement === 'ELIGIBLE') ? 'FREE' : 'PAID');
  const [concerns, setConcerns] = useState(''), [accepted, setAccepted] = useState(false), [acceptanceEvidence, setAcceptanceEvidence] = useState('');
  const [linkedIds, setLinkedIds] = useState<string[]>([]), [callback, setCallback] = useState(false), [dueAt, setDueAt] = useState(`${civilAddDays(ops!.businessDate, 1)}T10:00`);
  const [commitment, setCommitment] = useState(''), [assigned, setAssigned] = useState(actorId), [taskNotes, setTaskNotes] = useState('');
  const session = useRef(new ReviewedCommandSession());
  const [aiProposalId,setAiProposalId]=useState<string|undefined>();
  useEffect(() => { const c = new AbortController(); setLoading(true);
    if(!date){setLoading(false);setError('Choose a valid appointment date.');return()=>c.abort();}
    void Promise.all([loadDraftContext(data.customer.id, data.selectedVehicleId, c.signal), loadCalendar(date, 1, actorId, c.signal),loadCustomer360(data.customer.id,data.selectedVehicleId,1,c.signal)]).then(([ctx, cal,fresh]) => {
      if (c.signal.aborted) return; setContext(ctx); setCalendar(cal);setCurrentData(fresh); setLoading(false);
      setRows(rows=>rows.map(row=>({...row,expectedVersion:fresh.opportunities.find(o=>o.id===row.opportunityId)?.recordVersion??row.expectedVersion})));
      if (initialSlot && !cal.slots.some(s => s.id === initialSlot) && revision === 0) {
        // The selected Calendar slot may be on another day; its date is passed in the URL by Calendar.
        setSlotId('');
      }
    }).catch((e: unknown) => { if (!c.signal.aborted) { setError(e instanceof Error ? e.message : 'Availability unavailable'); setLoading(false); } });
    return () => c.abort();
  }, [data.customer.id, data.selectedVehicleId, actorId, date, revision, initialSlot]);
  const slot = calendar?.slots.find(s => s.id === slotId);
  const candidate = (withoutBooking = false): Omit<ReviewedEngagement, 'idempotencyKey'> => ({ dealerId: ops!.dealerId, outletId: ops!.outletId, actorId, customerId: data.customer.id,
    ...aiProposalId?{aiProposalId}:{},
    vehicleId: data.selectedVehicleId, ownershipId: context!.ownershipId, sourceFingerprint: context!.sourceFingerprint, humanApproved: true, classification, classificationEvidence,
    channel, purpose, status, occurredAt: localInstant(occurredAt), response, notes, dispositions: rows,
    followUp: callback ? { type: 'CALLBACK', purpose: 'callback', assignedCreId: assigned, dueAt: localInstant(dueAt), commitmentEvidence: commitment, notes: taskNotes, opportunityIds: rows.filter(r => r.callbackAgreed).map(r => r.opportunityId) } : null,
    booking: withBooking && !withoutBooking ? { serviceType, concerns, date, slotId, expectedSlotVersion: slot?.recordVersion ?? 1, pickupRequired: false, dropRequired: false,
      transportInstructions: '', opportunityIds: linkedIds, customerAccepted: accepted, acceptanceEvidence } : null });
  const prepare = () => {
    if (voiceBusy) return;
    try { if (!context) return; const issues = engagementDraftIssues(candidate()); if (issues.length) { setError(issues.join(' ')); return; }
      if (withBooking && (!slot?.active || !slot.remaining)) { setError('Choose an available operating slot.'); return; } setError(''); setReview(true);
    } catch { setError('Enter valid interaction and callback times.'); }
  };
  const save = async (withoutBooking = false) => {
    if (voiceBusy) return;
    if (!context || !session.current.begin()) return;
    setPending(true);onPending?.(true); setError('');
    try {
      const value = candidate(withoutBooking);
      await saveEngagement({ ...value, idempotencyKey: session.current.keyFor(value) }); onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed. Your draft is retained.');
      if (e instanceof OperationError && e.status === 409) { setReview(false); setConflicted(true); setAccepted(false); setRevision(n => n + 1); }
    } finally { session.current.finish(); setPending(false);onPending?.(false); }
  };
  const patchRow = (id: string, patch: Partial<OpportunityAction>) => { setReview(false); setRows(items => items.map(r => r.opportunityId === id ? { ...r, ...patch } : r)); };
  const applyProposal=(p:AiProposal)=>{
    setAiProposalId(p.id);setReview(false);setError('');setRows(p.output.dispositions.map(d=>({opportunityId:d.opportunityId,expectedVersion:Number(p.sourceVersions[d.opportunityId]),outcome:d.outcome,evidence:d.responseExcerpt||d.uncertainty||'Proposed unchanged; CRE review required.',permanentScope:'none',callbackAgreed:d.outcome==='deferred'&&!!p.output.callback?.opportunityIds.includes(d.opportunityId)})));
    setCallback(!!p.output.callback);if(p.output.callback){setDueAt(localInput(p.output.callback.dueAt));setCommitment(p.output.callback.responseExcerpt);setAssigned(actorId);}
    setAccepted(false);setWithBooking(!!p.output.appointment);if(p.output.appointment){const s=p.slots.find(s=>s.id===p.output.appointment!.slotId);if(s){setDate(s.date);setSlotId(s.id);}setServiceType(p.output.appointment.serviceType);setAcceptanceEvidence('');setLinkedIds(p.output.dispositions.filter(d=>d.outcome==='accepted'&&currentData.opportunities.some(o=>o.id===d.opportunityId&&o.opportunityType!=='CONTRACT')).map(d=>d.opportunityId));}
  };
  return <section className="sa-workspace sa-engagement-form" aria-label="Reviewed engagement"><h2>{quickBook ? 'Record response and book appointment' : 'Record Interaction'}</h2>
    <p>{customerName(data.customer.displayName)} · {data.context?.vehicle.registration??'Selected vehicle'}</p>
    <p>Review the actual customer response and each proposed change before saving.</p>
    <Button disabled={pending} onClick={onClose}>Close draft</Button>
    {loading && <p role="status">Loading current context and actual availability…</p>}{error && <Alert severity="error">{error} Your draft is retained.<Button disabled={pending} onClick={() => { setReview(false); setRevision(n => n + 1); }}>Refresh context and availability</Button></Alert>}
    {conflicted && <Alert severity="warning">Availability/context refreshed after a conflict. Review source changes and explicitly confirm a slot again. No partial save occurred.</Alert>}
    {aiProposalId&&<Alert severity="info">AI proposal attached. Human review and fresh customer acceptance are still required. Changed response/sources or expiry require regeneration.<Button disabled={pending} onClick={()=>{setAiProposalId(undefined);setReview(false);}}>Detach AI proposal and review manually</Button></Alert>}
    <fieldset disabled={pending || review} className="sa-form-fields"><legend>Actual interaction</legend>
      <TextField size="small" select label="Classification" value={classification} onChange={e => setClassification(e.target.value as typeof classification)}>{['outbound', 'customer_initiated', 'internal_review'].map(v => <MenuItem key={v} value={v}>{businessLabel(v)}</MenuItem>)}</TextField>
      {classification !== 'outbound' && <TextField size="small" required label="Classification evidence" value={classificationEvidence} onChange={e => setClassificationEvidence(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} helperText="Incoming contact/internal review does not grant permission for future outreach." />}
      <TextField size="small" select label="Channel" value={channel} onChange={e => setChannel(e.target.value as typeof channel)}>{['call', 'sms', 'whatsapp', 'email', 'ivr', 'in_person'].map(v => <MenuItem key={v} value={v}>{businessLabel(v)}</MenuItem>)}</TextField>
      <TextField size="small" select label="Purpose" value={purpose} onChange={e => setPurpose(e.target.value as typeof purpose)}>{['service', 'promotion', 'recovery', 'callback'].map(v => <MenuItem key={v} value={v}>{businessLabel(v)}</MenuItem>)}</TextField>
      <TextField size="small" select label="Interaction status" value={status} onChange={e => setStatus(e.target.value as typeof status)}>{['connected', 'no_answer', 'busy', 'unreachable', 'cancelled'].map(v => <MenuItem key={v} value={v}>{businessLabel(v)}</MenuItem>)}</TextField>
      <TextField size="small" required type="datetime-local" label="Actual interaction time (Asia/Kolkata)" value={occurredAt} onChange={e => setOccurredAt(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
      <TextField size="small" multiline minRows={3} required={status === 'connected'} label="Actual customer response" value={response} onChange={e => setResponse(e.target.value)} slotProps={{ htmlInput: { maxLength: 2000 } }} />
      <VoiceInput identity={draftIdentity(data.customer.id,data.selectedVehicleId,actorId)} disabled={pending||review} onBusyChange={setVoiceBusy} onTranscript={text=>{const next=appendVoiceTranscript(response,text,2000);if(next===null)return false;setResponse(next);setReview(false);return true;}}/>
      <details><summary>Interpret actual response with AI — proposal only</summary><AiCopilot inputBusy={voiceBusy} mode="interpretation" customerId={data.customer.id} vehicleId={data.selectedVehicleId} opportunityIds={rows.length?rows.map(r=>r.opportunityId):selectedIds} response={response} channel={channel} purpose={purpose} classification={classification} preferredLanguage={data.customer.preferredLanguage} onApply={applyProposal}/></details>
      <TextField size="small" multiline label="Additional notes" value={notes} onChange={e => setNotes(e.target.value)} slotProps={{ htmlInput: { maxLength: 2000 } }} />
      <h3>Independent opportunity outcomes</h3><p>Only selected rows are saved. Discussed/unchanged and deferral without an agreed callback preserve lifecycle.</p>
      {currentData.opportunities.map(o => { const row = rows.find(r => r.opportunityId === o.id); return <article className="sa-opportunity" key={o.id}>
        <FormControlLabel control={<Checkbox checked={!!row} onChange={e => setRows(items => e.target.checked ? [...items, { opportunityId: o.id, expectedVersion: o.recordVersion, outcome: 'unchanged', evidence: '', permanentScope: 'none', callbackAgreed: false }] : items.filter(r => r.opportunityId !== o.id))} />} label={`${o.opportunityType==='SERVICE'?o.milestoneLabel:o.title} - ${businessLabel(o.lifecycle)}`} />
        {row && <><TextField size="small" select fullWidth label="Reviewed outcome" value={row.outcome} onChange={e => patchRow(o.id, { outcome: e.target.value as ReviewedOutcome, permanentScope: 'none', callbackAgreed: false })}>{['accepted', 'declined', 'deferred', 'discussed', 'unchanged'].map(v => <MenuItem value={v} key={v}>{businessLabel(v)}</MenuItem>)}</TextField>
          <TextField size="small" required fullWidth label="Outcome evidence" value={row.evidence} onChange={e => patchRow(o.id, { evidence: e.target.value })} slotProps={{ htmlInput: { maxLength: 500 } }} />
          {row.outcome === 'declined' && <TextField size="small" select fullWidth label="Explicit decline scope" value={row.permanentScope} onChange={e => patchRow(o.id, { permanentScope: e.target.value as OpportunityAction['permanentScope'] })}><MenuItem value="none">This opportunity only (not permanent)</MenuItem><MenuItem value="customer_vehicle">Permanent customer/vehicle scope in this service or product family</MenuItem><MenuItem value="vehicle">Permanent vehicle scope in this service or product family</MenuItem></TextField>}
          {row.outcome === 'deferred' && <FormControlLabel control={<Checkbox checked={row.callbackAgreed} onChange={e => { patchRow(o.id, { callbackAgreed: e.target.checked }); if (e.target.checked) setCallback(true); }} />} label="Customer explicitly agreed a callback for this opportunity" />}</>}
      </article>; })}
      <FormControlLabel control={<Checkbox checked={callback} onChange={e => setCallback(e.target.checked)} />} label="Record an agreed callback commitment" />
      {callback && <><TextField size="small" required type="datetime-local" label="Agreed callback time (Asia/Kolkata)" value={dueAt} onChange={e => setDueAt(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField size="small" select required label="Assigned CRE" value={assigned} onChange={e => setAssigned(e.target.value)}>{ops!.employees.filter(e => e.active && e.role === 'CRE').map(e => <MenuItem key={e.id} value={e.id}>{creName(e)}</MenuItem>)}</TextField>
        <TextField size="small" required label="Customer commitment evidence" value={commitment} onChange={e => setCommitment(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} /><TextField size="small" label="Task notes" value={taskNotes} onChange={e => setTaskNotes(e.target.value)} slotProps={{ htmlInput: { maxLength: 2000 } }} /></>}
      <FormControlLabel control={<Checkbox checked={withBooking} onChange={e => setWithBooking(e.target.checked)} />} label="Include a confirmed appointment with these reviewed changes" />
      {withBooking && <><TextField size="small" select label="Accepted service type" value={serviceType} onChange={e => {setServiceType(e.target.value as typeof serviceType);setAccepted(false);}}>{['FREE', 'PAID', 'INSPECTION', 'RECOVERY'].map(v => <MenuItem value={v} key={v}>{businessLabel(v)}</MenuItem>)}</TextField>
        <TextField size="small" label="Customer concerns" multiline value={concerns} onChange={e => setConcerns(e.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
        <TextField size="small" type="date" label="Appointment date" value={date} onChange={e => { setDate(e.target.value); setSlotId(''); setAccepted(false); }} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: ops!.businessDate, max: civilAddDays(ops!.businessDate, 13) } }} />
        <TextField size="small" select label="Actual operating slot" value={slotId} onChange={e => { setSlotId(e.target.value); setAccepted(false); }}><MenuItem value="">Select slot</MenuItem>{calendar?.slots.map(s => <MenuItem key={s.id} value={s.id} disabled={!s.active || !s.remaining || s.startsAt <= ops!.operationalNow}>{new Date(s.startsAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })} · {s.remaining}/{s.capacity} places {s.closureReason}</MenuItem>)}</TextField>
        <p>Linked service/advice needs (same vehicle, eligible only)</p>{currentData.opportunities.filter(o => o.opportunityType !== 'CONTRACT' && o.eligibility === 'ELIGIBLE' && !['COMPLETED', 'DECLINED', 'SUPPRESSED', 'REVIEW'].includes(o.lifecycle)).map(o => <FormControlLabel key={o.id} control={<Checkbox checked={linkedIds.includes(o.id)} onChange={e => setLinkedIds(items => e.target.checked ? [...items, o.id] : items.filter(id => id !== o.id))} />} label={o.opportunityType==='SERVICE'?o.milestoneLabel:o.title} />)}
        <FormControlLabel disabled control={<Checkbox checked={false} />} label="Pickup unsupported — no transport capacity implemented" /><FormControlLabel disabled control={<Checkbox checked={false} />} label="Drop unsupported — accepted self-drop only" />
        <FormControlLabel control={<Checkbox checked={accepted} onChange={e => setAccepted(e.target.checked)} />} label="Customer explicitly accepts this service, date, slot and self-drop arrangement" />
        <TextField size="small" required label="Appointment acceptance evidence" value={acceptanceEvidence} onChange={e => setAcceptanceEvidence(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} /></>}
    </fieldset>
    {!review && <Button variant="contained" disabled={voiceBusy || loading || pending || !context} onClick={prepare}>Review intended changes</Button>}
    {review && <section aria-label="Review before confirmation"><h3>Review before final confirmation</h3><EngagementReview labels={{customer:customerName(data.customer.displayName),vehicle:data.context?.vehicle.registration??'Selected vehicle',actor:ops!.employees.find(employee=>employee.id===actorId)?.name??'Selected CRE',callbackCre:ops!.employees.find(employee=>employee.id===assigned)?.name??'Selected callback CRE',opportunities:Object.fromEntries(currentData.opportunities.map(opportunity=>[opportunity.id,opportunity.opportunityType==='SERVICE'?opportunity.milestoneLabel:opportunity.title]))}} value={candidate()} slotLabel={slot?new Date(slot.startsAt).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'}):'No selected slot'} />
      <Button disabled={pending} onClick={() => setReview(false)}>Edit draft</Button><Button variant="contained" disabled={pending} onClick={() => void save()}>{pending ? 'Saving…' : 'Confirm and save all reviewed changes'}</Button>
      {withBooking && <Button disabled={pending} onClick={() => { setWithBooking(false); setAccepted(false); setReview(false); }}>Prepare interaction without booking</Button>}</section>}
  </section>;
}
