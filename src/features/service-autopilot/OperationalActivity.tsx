import { businessLabel, EvidenceFields } from './WorkspacePresentation';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Checkbox, FormControlLabel, MenuItem, TextField } from '@mui/material';
import AppDrawer from '../../components/app/AppDrawer';
import type { ActivityResult, Appointment, AppointmentCommand, AppointmentSlot, FollowUpTask } from '../../../packages/service-autopilot-contracts/src/index';
import { appointmentAction, loadActivity, loadCalendar, loadDraftContext, OperationError, taskAction, type DraftContext } from './api/engagementClient';
import { useOperations } from './OperationsContext';
import { ReviewedCommandSession } from './api/reviewedCommand';
const time = (s: string) => new Date(s).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
export function RecordActions({ appointment, task, onChanged }: { appointment?: Appointment; task?: FollowUpTask; onChanged: () => void }) {
  const { actorId, operations: ops } = useOperations();
  const [action, setAction] = useState(''), [evidence, setEvidence] = useState(''), [error, setError] = useState(''), [pending, setPending] = useState(false), [review, setReview] = useState(false);
  const [date, setDate] = useState(ops?.businessDate ?? ''), [slots, setSlots] = useState<AppointmentSlot[]>([]), [slotId, setSlotId] = useState(''), [accepted, setAccepted] = useState(false), [acceptanceEvidence, setAcceptanceEvidence] = useState('');
  const [context, setContext] = useState<DraftContext | null>(null), [loading, setLoading] = useState(false), [revision, setRevision] = useState(0);
  const session = useRef(new ReviewedCommandSession());
  useEffect(() => { if (action !== 'RESCHEDULED' || !appointment || !date || !actorId) return; const c = new AbortController(); setLoading(true);
    void Promise.all([loadCalendar(date, 1, actorId, c.signal), loadDraftContext(appointment.customerId, appointment.vehicleId, c.signal)]).then(([cal, ctx]) => { if (!c.signal.aborted) { setSlots(cal.slots); setContext(ctx); setLoading(false); } }).catch((e: unknown) => { if (!c.signal.aborted) { setError(e instanceof Error ? e.message : 'Availability unavailable'); setLoading(false); } });
    return () => c.abort();
  }, [date, action, appointment, actorId, revision]);
  const allowed = appointment ? appointment.status === 'CONFIRMED' ? ['ARRIVED', 'NO_SHOW', 'CANCELLED', 'RESCHEDULED'] : appointment.status === 'ARRIVED' ? ['COMPLETED', 'CANCELLED'] : [] : task?.status === 'OPEN' ? ['COMPLETED', 'CANCELLED'] : [];
  const prepare = () => { if (!evidence.trim()) { setError('Record explicit action evidence or cancellation reason.'); return; }
    if (action === 'RESCHEDULED' && (!accepted || !slotId || !acceptanceEvidence.trim() || !context)) { setError('Select a target slot and record renewed customer acceptance.'); return; } setError(''); setReview(true); };
  const save = async () => {
    if (!ops || !session.current.begin()) return; setPending(true); setError('');
    try {
      const common = { dealerId: ops.dealerId, outletId: ops.outletId, actorId, expectedVersion: appointment?.recordVersion ?? task!.recordVersion, evidence };
      const selected = slots.find(s => s.id === slotId);
      const booking = appointment && action === 'RESCHEDULED' ? { ...appointment, date, slotId, expectedSlotVersion: selected!.recordVersion, customerAccepted: accepted, acceptanceEvidence } : null;
      // Strip appointment-only fields from the strict booking command.
      const b = booking ? { serviceType: booking.serviceType, concerns: booking.concerns, date, slotId, expectedSlotVersion: booking.expectedSlotVersion,
        customerAccepted: accepted, acceptanceEvidence, pickupRequired: false, dropRequired: false, transportInstructions: '', opportunityIds: booking.opportunityIds } : null;
      const command = appointment ? { ...common, action: action as AppointmentCommand['action'], booking: b, sourceFingerprint: action === 'RESCHEDULED' ? context!.sourceFingerprint : null } : { ...common, action: action as 'COMPLETED' | 'CANCELLED' };
      const idempotencyKey=session.current.keyFor(command);
      if (appointment) await appointmentAction(appointment.id, { ...command, idempotencyKey } as AppointmentCommand);
      else await taskAction(task!.id, { ...common, action: action as 'COMPLETED' | 'CANCELLED', idempotencyKey });
      setAction(''); setReview(false); onChanged();
    } catch (e) { setError(e instanceof Error ? e.message : 'Action failed; draft retained.'); if (e instanceof OperationError && e.status === 409) { setReview(false); setAccepted(false); setRevision(n => n + 1); } }
    finally { session.current.finish(); setPending(false); }
  };
  return <><div className="sa-controls">{allowed.map(v => <Button size="small" key={v} disabled={!actorId||pending} onClick={() => { setAction(v); setReview(false); setError(''); }}>{v === 'RESCHEDULED' ? 'Reschedule' : v === 'CANCELLED' ? 'Cancel record' : v === 'COMPLETED' ? 'Complete explicitly' : v}</Button>)}</div>
    {action && <AppDrawer open onClose={() => { if (!pending) setAction(''); }} width={600}><section className="sa-workspace sa-engagement-form"><h2>{action} {appointment ? 'appointment' : 'task'}</h2><p>{appointment?.id ?? task?.id} · selected CRE {actorId}</p>
      {error && <Alert severity="error">{error} No partial update was saved. Refresh the underlying record if its version changed.<Button disabled={pending} onClick={() => { setReview(false); setRevision(n => n + 1); onChanged(); }}>Refresh actual record</Button></Alert>}
      <fieldset disabled={pending || review} className="sa-form-fields"><legend>Explicit action details</legend><TextField required label={action === 'CANCELLED' ? 'Cancellation reason' : 'Action evidence'} multiline value={evidence} onChange={e => setEvidence(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
        {action === 'RESCHEDULED' && <><TextField type="date" label="Target business date" value={date} onChange={e => { setDate(e.target.value); setSlotId(''); setAccepted(false); }} slotProps={{ inputLabel: { shrink: true } }} />
          {loading && <p role="status">Refreshing persistent availability…</p>}<TextField select label="Target slot" value={slotId} onChange={e => { setSlotId(e.target.value); setAccepted(false); }}><MenuItem value="">Select target</MenuItem>{slots.map(s => <MenuItem key={s.id} value={s.id} disabled={!s.active || !s.remaining || s.id === appointment?.slotId || s.startsAt <= ops!.operationalNow}>{time(s.startsAt)} · {s.remaining}/{s.capacity}</MenuItem>)}</TextField>
          <FormControlLabel control={<Checkbox checked={accepted} onChange={e => setAccepted(e.target.checked)} />} label="Customer explicitly accepts this new slot and self-drop arrangement" /><TextField required label="Renewed acceptance evidence" value={acceptanceEvidence} onChange={e => setAcceptanceEvidence(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} /></>}
      </fieldset>{!review ? <Button disabled={pending || loading} onClick={prepare}>Review action</Button> : <><p>Confirm {businessLabel(action)}. Evidence: {evidence}. {action === 'RESCHEDULED' ? `New slot ${slotId}; ${acceptanceEvidence}` : ''}</p><Button disabled={pending} onClick={() => setReview(false)}>Edit</Button><Button variant="contained" disabled={pending} onClick={() => void save()}>Confirm reviewed action</Button></>}
      <Button disabled={pending} onClick={() => setAction('')}>Close action</Button></section></AppDrawer>}
  </>;
}
export function AppointmentCard({value,onChanged}:{value:Appointment;onChanged:()=>void}){
 return <article className="sa-opportunity"><h3>{businessLabel(value.serviceType)} - {businessLabel(value.status)}</h3><p>{time(value.startsAt)} Asia/Kolkata</p><Link to={`/service-autopilot/customers/${value.customerId}?vehicleId=${value.vehicleId}`}>Open customer engagement</Link><p>{value.concerns}</p><details><summary>View evidence - appointment</summary><EvidenceFields value={value}/></details><RecordActions appointment={value} onChanged={onChanged}/></article>;
}
export function TaskCard({value,onChanged}:{value:FollowUpTask;onChanged:()=>void}){
 return <article className="sa-opportunity"><h3>{businessLabel(value.type)} - {businessLabel(value.status)}</h3><p>Agreed {time(value.dueAt)} Asia/Kolkata</p><Link to={`/service-autopilot/customers/${value.customerId}${value.vehicleId?`?vehicleId=${value.vehicleId}`:''}`}>Open customer / record callback interaction</Link><p>{value.commitmentEvidence}</p><p>{value.notes}</p><p>{value.resolutionEvidence}</p><details><summary>View evidence - commitment</summary><EvidenceFields value={value}/></details><RecordActions task={value} onChanged={onChanged}/></article>;
}
export default function OperationalActivity({ customerId, vehicleId, revision, onChanged }: { customerId: string; vehicleId: string | null; revision: number; onChanged: () => void }) {
  const [data, setData] = useState<ActivityResult | null>(null), [error, setError] = useState(''), [refresh, setRefresh] = useState(0);
  useEffect(() => { const c = new AbortController(); setData(null); setError(''); void loadActivity(customerId, vehicleId, c.signal).then(v => { if (!c.signal.aborted) setData(v); }).catch((e: unknown) => { if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Activity unavailable'); }); return () => c.abort(); }, [customerId, vehicleId, revision, refresh]);
  const changed = () => { setRefresh(n => n + 1); onChanged(); };
  return <section aria-label="Persisted customer activity"><h2>Bookings, commitments and interaction timeline</h2><Button onClick={() => setRefresh(n => n + 1)}>Refresh activity</Button>{error && <Alert severity="error">{error}</Alert>}{!data && !error && <p role="status">Loading persisted activity…</p>}
    {data && <><p>Next customer commitment: {data.nextCommitment ? `${time(data.nextCommitment.dueAt)} · ${data.nextCommitment.commitmentEvidence}` : 'None recorded'}</p>
      <h3>Appointments</h3>{!data.appointments.length && <p>No appointments recorded.</p>}{data.appointments.map(a => <AppointmentCard key={a.id} value={a} onChanged={changed} />)}
      <h3>Follow-up history</h3>{!data.tasks.length && <p>No follow-up tasks recorded.</p>}{data.tasks.map(t => <TaskCard key={t.id} value={t} onChanged={changed} />)}
      <h3>Actual interactions</h3>{!data.interactions.length && <p>No interactions recorded.</p>}{data.interactions.map(i => <article key={i.id} className="sa-opportunity"><p>{time(i.occurredAt)} · {i.channel} · {i.purpose} · {i.status} · {i.classification} · CRE {i.actorId}</p><p>{i.response}</p><p>{i.notes}</p><details><summary>Independent reviewed outcomes</summary>{i.dispositions.map(d => <p key={d.opportunityId}>{d.opportunityId}: {d.outcome} / {d.permanentScope} · {d.evidence}</p>)}</details></article>)}
      <details><summary>Appointment status history</summary>{data.history.map(h => <p key={h.id}>{h.appointmentId} · {h.fromStatus ?? 'New'} → {h.toStatus} · {h.evidence} · CRE {h.actorId} · {time(h.occurredAt)}</p>)}</details>{data.limitations.map(l => <p key={l}>{l}</p>)}</>}
  </section>;
}
