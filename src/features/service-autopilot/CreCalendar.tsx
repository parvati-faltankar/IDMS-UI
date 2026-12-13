import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';
import { businessLabel, displayDate } from './WorkspacePresentation';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, MenuItem, TextField } from '@mui/material';
import type { AppointmentSlot, BusinessResult, CalendarResult } from '../../../packages/service-autopilot-contracts/src/index';
import { useOperations } from './OperationsContext';
import { civilAddDays, loadCalendar } from './api/engagementClient';
import { queryBusiness } from './api/businessClient';
import { AppointmentCard, TaskCard } from './OperationalActivity';
export function slotState(slot:AppointmentSlot,now:string){return !slot.active?'Closed':slot.startsAt<=now?'Elapsed':slot.remaining===0?'Full':'Available';}
export default function CreCalendar() {
  const { operations, actorId } = useOperations();
  const [selectedDate, setDate] = useState(''), [days, setDays] = useState(1), [data, setData] = useState<CalendarResult | null>(null), [error, setError] = useState(''), [revision, setRevision] = useState(0);
  const [bookingSlot, setBookingSlot] = useState(''), [search, setSearch] = useState(''), [customers, setCustomers] = useState<BusinessResult | null>(null), [customerError, setCustomerError] = useState('');
  const date = selectedDate || operations?.businessDate || '';
  useEffect(() => { if (!actorId || !date) { setData(null); return; } const c = new AbortController(); setData(null); setError('');
    void loadCalendar(date, days, actorId, c.signal).then(v => { if (!c.signal.aborted) setData(v); }).catch((e: unknown) => { if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Calendar unavailable'); }); return () => c.abort();
  }, [date, days, actorId, revision]);
  useEffect(() => { if (!bookingSlot) return; const c = new AbortController(); setCustomers(null); setCustomerError('');
    void queryBusiness({ granularity: 'customers', filters: { q: search }, pageSize: 25 }, c.signal).then(v => { if (!c.signal.aborted) setCustomers(v); }).catch((e: unknown) => { if (!c.signal.aborted) setCustomerError(e instanceof Error ? e.message : 'Customer lookup unavailable'); }); return () => c.abort();
  }, [bookingSlot, search]);
  useEffect(()=>{setBookingSlot('');setCustomers(null);},[actorId,date,days]);
  const refresh = () => setRevision(n => n + 1);
  return <main className="sa-workspace"><TransactionCatalogueHeader fallbackTitle="Calendar / My Tasks" /><p>Plan appointments and commitments against shared workshop availability.</p>
    <div className="sa-controls"><TextField size="small" type="date" label="Business date" value={date} onChange={e => { setDate(e.target.value); setBookingSlot(''); }} slotProps={{ inputLabel: { shrink: true } }} /><TextField size="small" select label="View" value={days} onChange={e => setDays(Number(e.target.value))}><MenuItem value={1}>Day</MenuItem><MenuItem value={7}>Week</MenuItem></TextField><Button onClick={refresh}>Refresh calendar</Button><Button onClick={() => setDate(civilAddDays(date, -days))} disabled={!date}>Previous</Button><Button onClick={() => setDate(civilAddDays(date, days))} disabled={!date}>Next</Button></div>
    {!actorId && <Alert severity="info">Select a CRE to see My Tasks and appointments.</Alert>}{error && <Alert severity="error">{error}<Button onClick={refresh}>Retry</Button></Alert>}{actorId && !data && !error && <p role="status">Loading actual calendar records…</p>}
    {data && <><p>Selected CRE: {data.appointments.length} appointment records, {data.tasks.length} task records, {data.overdue.length} overdue open commitments.</p>
      <h2>Outlet slots — shared across CREs</h2>{!data.slots.length && <p>No persisted operating slots in this interval. Booking inventory is materialized only for the current 14-day horizon; Sundays and breaks are closed.</p>}
      <div className="sa-calendar-slots">{data.slots.map(s => <article key={s.id} className={`sa-slot sa-slot--${slotState(s,data.operationalNow).toLowerCase()}`}><strong>{displayDate(s.date)} {new Date(s.startsAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })}</strong><p>{s.remaining}/{s.capacity} remaining</p><p>{slotState(s,data.operationalNow)}</p><details><summary>View evidence</summary><p>{businessLabel(s.closureReason??'Operating slot')} - version {s.recordVersion}</p></details><Button disabled={!s.active || !s.remaining || s.startsAt <= data.operationalNow} onClick={() => setBookingSlot(s.id)}>Book for a customer</Button></article>)}</div>
      {bookingSlot && <section className="sa-booking-lookup"><h3>Select actual customer for the chosen slot</h3><TextField label="Search customer or registration" value={search} onChange={e => setSearch(e.target.value)} /><Button onClick={() => setBookingSlot('')}>Close customer lookup</Button>{customerError && <Alert severity="error">{customerError}</Alert>}{!customers && !customerError && <p role="status">Loading customers…</p>}{customers?.rows.map(c => <p key={c.id}><Link to={`/service-autopilot/customers/${c.customerId}?bookSlot=${bookingSlot}&bookDate=${data.slots.find(s => s.id === bookingSlot)?.date ?? date}`}>{c.customerName} — choose vehicle and review booking</Link></p>)}{customers?.rows.length === 0 && <p>No matching customers.</p>}</section>}
      <h2>Appointments for selected CRE</h2>{!data.appointments.length && <p>No appointments for this CRE in this view.</p>}{data.appointments.map(a => <AppointmentCard key={a.id} value={a} onChanged={refresh} />)}
      <h2>My Tasks</h2>{!data.tasks.length && <p>No commitments due in this interval.</p>}{data.tasks.map(t => <TaskCard key={t.id} value={t} onChanged={refresh} />)}
      <h2>Overdue commitments</h2>{!data.overdue.length && <p>No overdue open commitments.</p>}{data.overdue.map(t => <TaskCard key={t.id} value={t} onChanged={refresh} />)}{data.limitations.map(l => <p key={l}>{l}</p>)}</>}
  </main>;
}
