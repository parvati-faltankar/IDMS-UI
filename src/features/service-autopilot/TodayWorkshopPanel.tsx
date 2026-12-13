import {Link} from 'react-router-dom';
import {Alert,Button,Tooltip} from '@mui/material';
import {ArrowUpRight,CalendarDays,Info,Phone,UserCog,Wrench} from 'lucide-react';
import type {Appointment,AppointmentSlot,CalendarResult,FollowUpTask} from '../../../packages/service-autopilot-contracts/src/index';
import {engagementLink} from './queueNavigation';
import {businessLabel} from './WorkspacePresentation';

const IST='Asia/Kolkata';
const clock=(iso:string)=>new Date(iso).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',timeZone:IST});
const shortClock=(iso:string)=>clock(iso).replace(/\s?[ap]m$/i,'');
const istDay=(iso:string)=>new Date(iso).toLocaleDateString('en-CA',{timeZone:IST});
const dayMonth=(iso:string)=>new Date(iso).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:IST});

export type FreeSlot={id:string;startsAt:string;time:string;free:number;capacity:number};
// Future, open slots that still have places. Places are shared across CREs; booking re-checks them.
export function freeSlots(slots:Pick<AppointmentSlot,'id'|'startsAt'|'capacity'|'remaining'|'active'>[],operationalNow:string):FreeSlot[]{
 return slots.filter(s=>s.active&&s.startsAt>operationalNow&&s.remaining>0).sort((a,b)=>a.startsAt.localeCompare(b.startsAt))
  .map(s=>({id:s.id,startsAt:s.startsAt,time:shortClock(s.startsAt),free:s.remaining,capacity:s.capacity}));
}
export function capacitySummary(slots:Pick<AppointmentSlot,'id'|'startsAt'|'capacity'|'remaining'|'active'>[],operationalNow:string){
 const future=slots.filter(s=>s.active&&s.startsAt>operationalNow);
 const total=future.reduce((sum,s)=>sum+s.capacity,0),open=future.reduce((sum,s)=>sum+s.remaining,0),next=freeSlots(slots,operationalNow)[0];
 const tone:'ok'|'low'|'full'|'none'=!total?'none':!open?'full':open/total<=.25?'low':'ok';
 return {open,total,next:next?clock(next.startsAt):null,tone};
}

export type TimelineRow={key:string;kind:'visit'|'callback'|'review';when:string;title:string;tag:string|null;tone:'green'|'blue'|'orange'|null;to:string;evidence:string;sortKey:string};
// Today's commitments in one time-ordered list. Overdue items come first; names replace the raw evidence text.
export function timelineRows(appointments:Pick<Appointment,'id'|'customerId'|'vehicleId'|'status'|'startsAt'|'serviceType'>[],tasks:Pick<FollowUpTask,'id'|'customerId'|'vehicleId'|'type'|'dueAt'|'commitmentEvidence'>[],operationalNow:string,nameFor:(customerId:string)=>string|null):TimelineRow[]{
 const today=istDay(operationalNow);
 const when=(iso:string)=>istDay(iso)===today?clock(iso):dayMonth(iso);
 const visits=appointments.map<TimelineRow>(a=>({key:`a-${a.id}`,kind:'visit',when:when(a.startsAt),title:`${nameFor(a.customerId)??'Customer visit'} · ${businessLabel(a.serviceType)}`,tag:a.status==='ARRIVED'?'Arrived':'Booked',tone:a.status==='ARRIVED'?'green':'blue',to:engagementLink(a.customerId,a.vehicleId,'/service-autopilot/today'),evidence:'',sortKey:`1${a.startsAt}`}));
 const followUps=tasks.map<TimelineRow>(t=>{const overdue=t.dueAt<operationalNow,name=nameFor(t.customerId);
  return {key:`t-${t.id}`,kind:t.type==='INTERNAL_REVIEW'?'review':'callback',when:when(t.dueAt),title:t.type==='INTERNAL_REVIEW'?`Internal review · ${name??'customer'}`:name?`Call back ${name}`:'Customer callback',tag:overdue?'Overdue':null,tone:overdue?'orange':null,to:engagementLink(t.customerId,t.vehicleId,'/service-autopilot/today'),evidence:t.commitmentEvidence,sortKey:`${overdue?0:1}${t.dueAt}`};});
 return [...visits,...followUps].sort((a,b)=>a.sortKey.localeCompare(b.sortKey));
}

const KIND_ICON={visit:Wrench,callback:Phone,review:UserCog};
const SHARED='Places are shared with other CREs — confirm while booking.';
type View='summary'|'callbacks'|'appointments';

export default function TodayWorkshopPanel({calendar,calendarError,onRetry,view,onShowAll,appointments,tasks,callbacks,nameFor,readyCount,onShowReady}:{calendar:CalendarResult|null;calendarError:string;onRetry:()=>void;view:View;onShowAll:()=>void;appointments:Appointment[];tasks:FollowUpTask[];callbacks:FollowUpTask[];nameFor:(customerId:string)=>string|null;readyCount:number;onShowReady:()=>void}){
 const now=calendar?.operationalNow??'';
 const summary=calendar?capacitySummary(calendar.slots,now):null,chips=calendar?freeSlots(calendar.slots,now):[];
 const rows=calendar?timelineRows(view==='callbacks'?[]:appointments,view==='callbacks'?callbacks:view==='summary'?tasks:[],now,nameFor):[];
 const title=view==='callbacks'?'Callbacks due':view==='appointments'?'Appointments':'Today';
 return <section className="sa-workshop" aria-labelledby="today-workshop-title">
  <div className="sa-workshop-head"><h2 id="today-workshop-title"><CalendarDays size={16} aria-hidden="true"/><span>Today at the workshop</span></h2><Link to="/service-autopilot/calendar">Calendar<ArrowUpRight size={13}/></Link></div>
  {calendarError&&<Alert severity="warning">{calendarError}<Button onClick={onRetry}>Retry</Button></Alert>}
  {!calendar&&!calendarError&&<p role="status" className="sa-quiet-empty">Loading schedule…</p>}
  {calendar&&summary&&<>
   <div className={`sa-workshop-capacity is-${summary.tone}`}>
    <p>{summary.tone==='none'?'No workshop places left today':summary.tone==='full'?<strong>Fully booked today</strong>:summary.tone==='low'?<><strong>Only {summary.open} place{summary.open===1?'':'s'} left</strong> today</>:<><strong>{summary.open} open places</strong> today</>}
     {summary.next&&<> · next <strong>{summary.next}</strong></>}</p>
    <span className="sa-workshop-info" role="img" aria-label={SHARED} title={SHARED}><Info size={14}/></span>
   </div>
   {chips.length>0&&<ul className="sa-workshop-slots" aria-label="Free times today">{chips.slice(0,8).map(s=><Tooltip key={s.id} title={`${clock(s.startsAt)} · ${s.free} of ${s.capacity} free`}><li className={s.free<s.capacity?'is-partial':''}>{s.time}{s.free<s.capacity&&<small>·{s.free}</small>}</li></Tooltip>)}{chips.length>8&&<li className="is-more">+{chips.length-8}</li>}</ul>}
   <div className="sa-workshop-subhead"><span>{title}</span>{view!=='summary'&&<button type="button" onClick={onShowAll}>Show all</button>}</div>
   {rows.length>0?<ul className="sa-workshop-timeline">{rows.slice(0,4).map(row=>{const Icon=KIND_ICON[row.kind];return <li key={row.key}>
    <Link to={row.to} title={row.evidence||undefined}><span className="sa-workshop-when">{row.when}</span><Icon size={14} aria-hidden="true"/><span className="sa-workshop-what">{row.title}</span>{row.tag&&<em className={`sa-workshop-tag sa-workshop-tag--${row.tone}`}>{row.tag}</em>}</Link>
   </li>;})}{rows.length>4&&<li className="sa-workshop-more"><Link to="/service-autopilot/calendar">+{rows.length-4} more in calendar</Link></li>}</ul>
   :<div className="sa-workshop-empty"><p>{view==='callbacks'?'No callbacks due.':view==='appointments'?'No appointments today.':'Nothing booked yet'}</p>
    {view==='summary'&&readyCount>0&&<Button size="small" variant="outlined" onClick={onShowReady}>See {readyCount} customer{readyCount===1?'':'s'} ready to contact</Button>}</div>}
  </>}
 </section>;
}
