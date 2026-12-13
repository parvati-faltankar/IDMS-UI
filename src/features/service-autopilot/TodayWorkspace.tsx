import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Alert,Button,IconButton,Skeleton,Tooltip as MuiTooltip} from '@mui/material';
import {ArrowUpRight,CalendarDays,RefreshCw,IndianRupee,UserCheck,PhoneCall} from 'lucide-react';
import type {BusinessQuery,CalendarResult,GrowthDashboard,GrowthFilter,TodayWorkspace as TodayData} from '../../../packages/service-autopilot-contracts/src/index';
import {useOperations} from './OperationsContext';
import {useLocalization} from '../../localization';
import {loadGrowth,loadToday} from './api/growthClient';
import {civilAddDays,loadCalendar} from './api/engagementClient';
import {businessLabel,DataFreshness} from './WorkspacePresentation';
import {customerName,inr} from './businessPresentation';
import {creName} from './crePresentation';
import {queryDestination} from './assistantResults';
import TodayWorklist,{worklistSegments,type Segment} from './TodayWorklist';
import TodayWorkshopPanel from './TodayWorkshopPanel';
import {growthHref} from './growthPresentation';
import BusinessAssistant from './BusinessAssistant';
import GrowthPotentialChart from './GrowthVisualizations';
import TodayRecommendations,{todayRecommendations} from './TodayRecommendations';
export const metricLabel=businessLabel;
const MONTH_TITLE='Where your potential is · this month';
export const TODAY_PRIMARY_METRICS=['knownPotential','customersToEngage','todaysAppointments','openCommitments'] as const;
// Contextual starters only: each sends a real question to the existing validated assistant.
export const TODAY_SUGGESTIONS=['Help me achieve my business target','Where is my highest business potential?','Compare service and contract business','Find available appointment slots'] as const;
export function todayQuery(actorId:string,filters:BusinessQuery['filters']={},granularity:BusinessQuery['granularity']='opportunities'):BusinessQuery{return {granularity,filters:{...filters,creId:actorId},any:[],requires:[],currentOnly:true,actionableOnly:false,page:1,pageSize:25,sort:'priority',direction:'asc'};}
export function focusQuery(actorId:string):BusinessQuery{return todayQuery(actorId,{},'customerGroups');}
export function todayGrowthFilter(actorId:string,businessDate:string):GrowthFilter{return {from:businessDate.slice(0,7)+'-01',to:civilAddDays(businessDate,1),creId:actorId};}
export function attentionFindings(data:TodayData){return [
 {key:'internalTechnicalEscalations',title:'Technical review',explanation:'Resolve internally before outreach',filter:{signal:'TECHNICAL_ESCALATION'},unit:'customers'},
 {key:'unresolvedComplaints',title:'Complaint recovery',explanation:'Recover the customer relationship first',filter:{signal:'UNRESOLVED_COMPLAINT'},unit:'customers'},
 {key:'overdueService',title:'Overdue service',explanation:'Review due dates and contact permission',filter:{category:'SERVICE',timing:'OVERDUE'},unit:'service needs'},
].filter(item=>(data.counts[item.key]??0)>0).map(item=>({...item,count:data.counts[item.key],to:queryDestination(todayQuery(data.actorId,item.filter as BusinessQuery['filters'],item.unit==='customers'?'customerGroups':'opportunities'))}));}
// Business-friendly amount for a worklist row; never substitutes zero for an unknown estimate.
export function worklistValue(value:string|undefined,title:string|undefined){if(title==='Complaint recovery'||title==='Complaint follow-up')return 'Recovery first';if(title==='Agreed callback'||title==='Agreed commitment'||title==='Internal review task')return 'Commitment';return !value||value==='Unavailable'?'Estimate pending':value;}
export function greeting(now:string|undefined){if(!now||!Number.isFinite(Date.parse(now)))return 'Hello';const hour=Number(new Date(now).toLocaleString('en-GB',{hour:'2-digit',hour12:false,timeZone:'Asia/Kolkata'}));return hour<12?'Good morning':hour<17?'Good afternoon':'Good evening';}
// A short, real-clock line under the greeting that points at the most useful next step. Counts come from loaded records only.
export function dayLine(now:string,ready:number,dueCallbacks:number){
 const hour=Number(new Date(now).toLocaleString('en-GB',{hour:'2-digit',hour12:false,timeZone:'Asia/Kolkata'}));
 if(dueCallbacks>0)return `${dueCallbacks} callback${dueCallbacks===1?' is':'s are'} waiting — start there.`;
 if(ready>0)return hour<12?`Fresh start — ${ready} customer${ready===1?' is':'s are'} ready to contact.`:hour<17?`Prime calling time — ${ready} customer${ready===1?' is':'s are'} ready.`:`Before you wrap up — ${ready} customer${ready===1?' is':'s are'} still ready.`;
 return hour<12?'A calm start — nothing urgent yet.':hour<17?'All clear for now — a good time to plan ahead.':'All clear — a good day to close on.';
}

export default function TodayWorkspace(){
 const {actorId,operations}=useOperations(),{locale}=useLocalization();
 const [data,setData]=useState<TodayData|null>(null),[calendar,setCalendar]=useState<CalendarResult|null>(null),[growth,setGrowth]=useState<GrowthDashboard|null>(null),[growthError,setGrowthError]=useState(false),[error,setError]=useState(''),[calendarError,setCalendarError]=useState(''),[revision,setRevision]=useState(0),[scheduleView,setScheduleView]=useState<'summary'|'callbacks'|'appointments'>('summary');
 const [clock,setClock]=useState(()=>new Date().toISOString());
 useEffect(()=>{const timer=setInterval(()=>setClock(new Date().toISOString()),60000);return()=>clearInterval(timer);},[]);
 const schedule=useRef<HTMLElement|null>(null),[segmentRequest,setSegmentRequest]=useState<{segment:Segment;nonce:number}|null>(null);
 useEffect(()=>{const c=new AbortController();setData(null);setCalendar(null);setGrowth(null);setGrowthError(false);setError('');setCalendarError('');setScheduleView('summary');
  if(actorId&&operations){
   void loadToday(actorId,c.signal).then(v=>{if(!c.signal.aborted)setData(v);}).catch((e:unknown)=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Your work could not be loaded. Retry.');});
   void loadCalendar(operations.businessDate,1,actorId,c.signal).then(v=>{if(!c.signal.aborted)setCalendar(v);}).catch(()=>{if(!c.signal.aborted)setCalendarError('Schedule unavailable. Retry or open Calendar.');});
   void loadGrowth(todayGrowthFilter(actorId,operations.businessDate),c.signal).then(v=>{if(!c.signal.aborted)setGrowth(v);}).catch(()=>{if(!c.signal.aborted)setGrowthError(true);});
  }return()=>c.abort();
 },[actorId,operations,revision]);
 const appointments=calendar?.appointments.filter(a=>['CONFIRMED','ARRIVED'].includes(a.status))??[];
 const tasks=[...new Map([...(calendar?.overdue??[]),...(calendar?.tasks??[])].map(t=>[t.id,t])).values()].filter(t=>t.status==='OPEN');
 const callbacks=tasks.filter(t=>t.type==='CALLBACK'&&!!calendar&&t.dueAt<=calendar.operationalNow);
 function focusSchedule(view:'summary'|'callbacks'|'appointments'){setScheduleView(view);schedule.current?.scrollIntoView({block:'nearest',behavior:'smooth'});}
 const nameFor=(id:string)=>{const found=data?.customers.find(c=>c.customerId===id);return found?customerName(found.customerName):null;};
 const cre=creName(operations?.employees.find(e=>e.id===actorId));
 const executive=growth?.sections.find(s=>s.key==='executive');
 const technical=data?attentionFindings(data).find(f=>f.key==='internalTechnicalEscalations'):undefined;
 // Capacity is shown once, in the workshop panel; Do next lists only work queues.
 const recommendations=todayRecommendations(growth,technical?{count:technical.count,to:technical.to}:null,null);
 const potentialValue=executive?.metrics.potentialRevenuePaise??null,pendingEstimates=executive?.metrics.unknownEstimates??0;
 const kpis=[
  {key:'knownPotential',label:'Known business potential',icon:IndianRupee,tone:0,value:executive?(potentialValue===null||(potentialValue===0&&pendingEstimates>0)?'Estimate pending':inr(potentialValue)):null,context:executive?`${executive.metrics.actionableRequirements??0} eligible opportunities${pendingEstimates?` · ${pendingEstimates} estimates pending`:''}`:'',to:executive?.drilldown},
  {key:'customersToEngage',label:'Customers to engage',icon:UserCheck,tone:1,value:executive?String(executive.metrics.uniqueCustomers??0):null,context:'Eligible needs in your assignments',onClick:()=>setSegmentRequest(r=>({segment:'all',nonce:(r?.nonce??0)+1}))},
  {key:'todaysAppointments',label:"Today's appointments",icon:CalendarDays,tone:2,value:data?String(data.counts.todaysAppointments??0):null,context:data?`${data.counts.remainingSlots??0} workshop places left today`:'',onClick:()=>focusSchedule('appointments')},
  {key:'openCommitments',label:'Callbacks & commitments',icon:PhoneCall,tone:3,value:data?String(data.counts.openTasks??0):null,context:data?`${data.counts.dueCallbacks??0} callbacks due now`:'',onClick:()=>focusSchedule('callbacks')},
 ];
 const loadingGrowth=!!actorId&&!growth&&!growthError;
 return <main className="sa-workspace sa-command-center sa-today-v2 sa-today-v3">
  <header className="sa-command-heading"><div><h1>{actorId?`${greeting(clock)}, ${cre}`:'Your service workspace'}</h1>{actorId&&data&&<p className="sa-today-dayline">{dayLine(clock,worklistSegments(data.customers).counts.ready,data.counts.dueCallbacks??0)}</p>}</div><MuiTooltip title="Refresh current records"><IconButton size="small" aria-label="Refresh workspace" onClick={()=>setRevision(n=>n+1)}><RefreshCw size={17}/></IconButton></MuiTooltip></header>
  <section className="sa-command-assistant sa-today-hero" aria-label="Ask your service copilot"><BusinessAssistant embedded customerId={null} vehicleId={null} language={locale} conversation={0} suggestions={TODAY_SUGGESTIONS}/></section>
  {!actorId&&<Alert severity="info">Select a CRE in Settings to see assigned work, appointments and recommendations.</Alert>}{error&&<Alert severity="error">{error}<Button onClick={()=>setRevision(n=>n+1)}>Retry</Button></Alert>}
  {actorId&&<section className="sa-today-kpis" aria-label="Your business summary">{kpis.map(({key,label,icon:Icon,tone,value,context,to,onClick})=>{
   const content=<><span className={`sa-today-kpi-icon sa-today-kpi-icon--${tone}`}><Icon size={17}/></span><div><span className="sa-today-kpi-label">{label}</span>{value===null?(key==='knownPotential'||key==='customersToEngage')&&growthError?<strong className="sa-today-kpi-muted">Unavailable</strong>:<Skeleton width={90} height={32}/>:<strong>{value}</strong>}<small>{context}</small></div><ArrowUpRight size={14} className="sa-today-kpi-go"/></>;
   return to?<Link key={key} className={`sa-today-kpi sa-today-kpi--${tone}`} to={to}>{content}</Link>:<button type="button" key={key} className={`sa-today-kpi sa-today-kpi--${tone}`} onClick={onClick} disabled={value===null}>{content}</button>;
  })}</section>}
  {actorId&&!data&&!error&&<div role="status" aria-label="Loading your priorities" className="sa-today-loading">{[0,1,2].map(i=><Skeleton key={i} variant="rounded" height={64} sx={{mb:1}}/>)}</div>}
  {data&&<><div className="sa-command-main"><div className="sa-command-primary">
    <TodayWorklist data={data} calendar={calendar} actorId={actorId} revision={revision} onRetry={()=>setRevision(n=>n+1)} allWorkTo={queryDestination(focusQuery(actorId))} segmentRequest={segmentRequest}/>
   </div><aside ref={schedule} className="sa-command-schedule sa-today-rail" aria-label="Today's actions and schedule"><TodayRecommendations items={recommendations} loading={loadingGrowth} error={growthError} onRetry={()=>setRevision(n=>n+1)}/><TodayWorkshopPanel calendar={calendar} calendarError={calendarError} onRetry={()=>setRevision(n=>n+1)} view={scheduleView} onShowAll={()=>setScheduleView('summary')} appointments={appointments} tasks={tasks} callbacks={callbacks} nameFor={nameFor} readyCount={worklistSegments(data.customers).counts.ready} onShowReady={()=>setSegmentRequest(r=>({segment:'ready',nonce:(r?.nonce??0)+1}))}/></aside></div></>}
  {actorId&&<section className="sa-growth-workspace sa-today-chart sa-today-month" aria-labelledby="today-potential-title">{growth?<GrowthPotentialChart data={growth} linkTo={to=>to} height={176} title={MONTH_TITLE} titleId="today-potential-title"/>:<section className="sa-growth-surface"><div className="sa-growth-section-heading"><h2 id="today-potential-title">{MONTH_TITLE}</h2></div>{growthError?<p className="sa-growth-empty">Opportunity values are unavailable. <Button size="small" onClick={()=>setRevision(n=>n+1)}>Retry</Button></p>:<Skeleton variant="rounded" height={200} sx={{mt:1}}/>}</section>}
    {growth&&<p className="sa-chart-context">Estimated value of current eligible opportunities · not realized revenue · <Link to={growthHref(todayGrowthFilter(actorId,growth.businessDate))}>Growth Intelligence</Link></p>}</section>}
  {data&&<><DataFreshness businessDate={data.businessDate} queriedAt={data.queriedAt} evaluatedAt={data.evaluatedAt}/>
  </>}
 </main>;
}
