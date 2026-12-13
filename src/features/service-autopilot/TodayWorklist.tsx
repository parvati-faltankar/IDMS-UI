import {useEffect,useMemo,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Alert,Button,IconButton,Tooltip} from '@mui/material';
import {ArrowUpRight,CalendarClock,ChevronDown,Languages,Mail,MessageCircle,MessageSquare,Phone,ShieldAlert,ShieldCheck,ShieldQuestion,TriangleAlert,UserCog,Store,Radio} from 'lucide-react';
import type {BusinessRow,CalendarResult,CustomerContract,CustomerOpportunitySummary,TodayWorkspace as TodayData,UnifiedOpportunity} from '../../../packages/service-autopilot-contracts/src/index';
import {getCustomerDetail} from './api/crmClient';
import {loadCalendar} from './api/engagementClient';
import {customerName,inr,opportunityName} from './businessPresentation';
import {todayWorkItem} from './todayWork';
import {useBusinessEvidence,useProductWindows,type ProductWindow} from './useBusinessEvidence';
import {businessLabel} from './WorkspacePresentation';

type View=NonNullable<ReturnType<typeof todayWorkItem>['view']>;
const OPEN_LIFECYCLES=['OPEN','IN_PROGRESS','DEFERRED'];

const isEligible=(o:UnifiedOpportunity|null|undefined):o is UnifiedOpportunity=>!!o&&o.eligibility==='ELIGIBLE'&&OPEN_LIFECYCLES.includes(o.lifecycle)&&(o as {current?:boolean}).current!==false;
const isFreeService=(o:UnifiedOpportunity|null|undefined)=>!!o&&o.opportunityType==='SERVICE'&&(o as {subtype?:string}).subtype==='FREE';
// Same population as the authoritative customer summary value: current, eligible, open/in-progress/deferred.
export function alsoOnCall(rows:BusinessRow[],primaryId:string|null|undefined,primaryVehicleId:string|null|undefined){
 const seen=new Set<string>();
 return rows.flatMap(row=>{const o=row.opportunity;
  if(!isEligible(o)||o.id===primaryId||seen.has(o.id))return [];
  seen.add(o.id);
  const other=!!(row.vehicleId&&primaryVehicleId&&row.vehicleId!==primaryVehicleId);
  return [{id:o.id,label:opportunityName(o),vehicle:other?row.registration:null,vehicleId:other?row.vehicleId:null,valuePaise:o.estimatedValuePaise,free:isFreeService(o)}];
 }).sort((a,b)=>(b.valuePaise??-1)-(a.valuePaise??-1));
}

export type BasketItem={id:string;label:string;vehicle:string|null;valuePaise:number|null;free:boolean;role:'opening'|'best'|null};
// The call basket: the opening need first, then every other eligible need by value. "Best next" is the highest priced one.
export function callBasket(rows:BusinessRow[],primary:UnifiedOpportunity|null|undefined,primaryVehicleId:string|null|undefined,vehicleName:(id:string,registration:string|null)=>string|null=(_id,registration)=>registration){
 const others=alsoOnCall(rows,primary?.id,primaryVehicleId);
 const best=others.find(o=>(o.valuePaise??0)>0&&!o.free);
 const items:BasketItem[]=[...(isEligible(primary)?[{id:primary.id,label:opportunityName(primary),vehicle:null,valuePaise:primary.estimatedValuePaise,free:isFreeService(primary),role:'opening' as const}]:[]),
  ...others.map(o=>({id:o.id,label:o.label,vehicle:o.vehicleId?vehicleName(o.vehicleId,o.vehicle):null,valuePaise:o.valuePaise,free:o.free,role:o===best?'best' as const:null}))];
 return {items,best:best?items.find(i=>i.id===best.id)!:null};
}
export function basketValueLabel(item:Pick<BasketItem,'valuePaise'|'free'>){return item.free||item.valuePaise===0?'Free':item.valuePaise===null?'Pending':inr(item.valuePaise);}

export type VehicleInfo={id:string;registration:string|null;model:string|null};
// One clean vehicle line: model and registration of the vehicle this need is about, plus how many more the customer owns.
export function vehicleLine(vehicles:VehicleInfo[]|undefined,primaryVehicleId:string|null|undefined,fallback:string|null,count:number){
 const vehicle=vehicles?.find(v=>v.id===primaryVehicleId)??(primaryVehicleId?undefined:vehicles?.[0]);
 const text=vehicle?[vehicle.model,vehicle.registration].filter(Boolean).join(' · '):'';
 return {text:text||fallback||'',more:Math.max(0,count-1)};
}
const vehicleName=(list:VehicleInfo[]|undefined,id:string)=>{const v=list?.find(x=>x.id===id);const text=v?[v.model,v.registration].filter(Boolean).join(' · '):'';return text||null;};
export function useVehicleDetails(ids:string[],revision:number){
 const cache=useRef(new Map<string,VehicleInfo[]>()),seenRevision=useRef(revision),[,setTick]=useState(0);
 const key=ids.join('|');
 useEffect(()=>{
  if(seenRevision.current!==revision){seenRevision.current=revision;cache.current.clear();}
  const missing=key?key.split('|').filter(id=>!cache.current.has(id)):[];
  if(!missing.length)return;
  const controller=new AbortController();let cursor=0;
  void Promise.all(Array.from({length:Math.min(4,missing.length)},async()=>{while(cursor<missing.length&&!controller.signal.aborted){const id=missing[cursor++]!;
   try{const detail=await getCustomerDetail(id,controller.signal);cache.current.set(id,detail.vehicles.map(v=>({id:v.vehicle.id,registration:v.vehicle.registration,model:v.modelName||null})));}catch{/* The registration from the opportunity evidence remains the fallback. */}}}))
   .then(()=>{if(!controller.signal.aborted)setTick(t=>t+1);});
  return()=>controller.abort();
 },[key,revision]);
 return cache.current;
}

const dateOnly=(iso:string)=>new Date(`${iso.slice(0,10)}T00:00:00Z`);
const dayMonth=(iso:string)=>dateOnly(iso).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'});
const monthYear=(iso:string)=>dateOnly(iso).toLocaleDateString('en-IN',{month:'short',year:'numeric',timeZone:'UTC'});
const CATEGORY_LABEL:Record<string,string>={RSA:'RSA',EW:'Extended warranty',AMC:'AMC'};
export type Holding={label:string;state:'active'|'expired'|'pending'|'cancelled';text:string};
// What the customer already owns. Coverage is judged by its dates against the business date, not by the stored status alone.
export function holdings(contracts:Pick<CustomerContract,'productId'|'status'|'validFrom'|'validThrough'>[],products:Pick<ProductWindow,'id'|'name'|'category'>[],businessDate:string):Holding[]{
 const order={active:0,expired:1,pending:2,cancelled:3},seen=new Set<string>();
 return contracts.map(c=>{const product=products.find(p=>p.id===c.productId);
  const label=(product?.category&&CATEGORY_LABEL[product.category])||product?.name||'Plan';
  const state:Holding['state']=c.status==='CANCELLED'?'cancelled':c.status==='PENDING'||c.validFrom.slice(0,10)>businessDate?'pending':c.status==='EXPIRED'||c.validThrough.slice(0,10)<businessDate?'expired':'active';
  const text=state==='active'?`${label} · till ${monthYear(c.validThrough)}`:state==='expired'?`${label} · expired ${dayMonth(c.validThrough)}`:`${label} · ${state}`;
  return {label,state,text};
 }).filter(h=>!seen.has(h.text)&&!!seen.add(h.text)).sort((a,b)=>order[a.state]-order[b.state]);
}
export function holdingsLine(items:Holding[]){return items.length?`Has ${items.slice(0,2).map(h=>h.text).join(', ')}${items.length>2?` +${items.length-2}`:''}`:'No plans yet';}

const SERVICE_TYPES:Record<string,string>={FREE:'Free service',PAID:'Paid service',INSPECTION:'Inspection',RECOVERY:'Recovery visit'};
export type Visit={kind:'booked'|'callback';at:string;label:string};
// The customer's next booked visit, else the next agreed callback. Nothing is inferred when neither exists.
export function visitFor(customerId:string,calendar:Pick<CalendarResult,'appointments'|'tasks'|'overdue'|'operationalNow'>|null):Visit|null{
 if(!calendar)return null;
 const booked=calendar.appointments.filter(a=>a.customerId===customerId&&(a.status==='CONFIRMED'||a.status==='ARRIVED')&&a.endsAt>=calendar.operationalNow).sort((a,b)=>a.startsAt.localeCompare(b.startsAt))[0];
 if(booked)return {kind:'booked',at:booked.startsAt,label:SERVICE_TYPES[booked.serviceType]??'Visit'};
 const callback=[...calendar.overdue,...calendar.tasks].filter(t=>t.customerId===customerId&&t.status==='OPEN'&&t.type==='CALLBACK').sort((a,b)=>a.dueAt.localeCompare(b.dueAt))[0];
 return callback?{kind:'callback',at:callback.dueAt,label:'Agreed callback'}:null;
}
const visitTime=(iso:string)=>new Date(iso).toLocaleString('en-IN',{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});
export function visitText(visit:Visit|null){return !visit?'Not booked':visit.kind==='booked'?`Booked · ${visitTime(visit.at)} · ${visit.label}`:`Callback · ${visitTime(visit.at)}`;}
function useUpcomingVisits(businessDate:string,actorId:string,revision:number){
 const [state,setState]=useState<{key:string;calendar:CalendarResult|null}>({key:'',calendar:null});
 const key=`${businessDate}|${actorId}|${revision}`;
 useEffect(()=>{const controller=new AbortController();
  loadCalendar(businessDate,7,actorId,controller.signal).then(calendar=>{if(!controller.signal.aborted)setState({key,calendar});},()=>{/* Visit status stays unknown; nothing is assumed. */});
  return()=>controller.abort();},[key,businessDate,actorId]);
 return state.key===key?state.calendar:null;
}

const CHANNELS:Record<string,{label:string;icon:typeof Phone}>={call:{label:'Call',icon:Phone},sms:{label:'SMS',icon:MessageSquare},whatsapp:{label:'WhatsApp',icon:MessageCircle},email:{label:'Email',icon:Mail},ivr:{label:'IVR',icon:Radio},in_person:{label:'In person',icon:Store}};
export type Readiness={tone:'ok'|'warn'|'block'|'internal';label:string;channels:string[]};
// Contact readiness names the actually permitted channel; nothing here sends a communication.
export function contactReadiness(opportunity:UnifiedOpportunity|null|undefined,summary:Pick<CustomerOpportunitySummary,'outreachAllowed'>,internal:boolean):Readiness{
 if(internal)return {tone:'internal',label:'Internal only',channels:[]};
 if(!summary.outreachAllowed||opportunity?.communication==='DENIED')return {tone:'block',label:'Do not contact',channels:[]};
 if(!opportunity)return {tone:'warn',label:'Review before contact',channels:[]};
 if(opportunity.communication==='UNKNOWN')return {tone:'warn',label:'Permission unconfirmed',channels:[]};
 const channels=(opportunity.allowedChannels??[]).filter(c=>CHANNELS[c]);
 if(!channels.length)return {tone:'warn',label:'No channel confirmed',channels:[]};
 return {tone:'ok',label:`${CHANNELS[channels[0]]!.label} allowed${channels.length>1?` +${channels.length-1}`:''}`,channels};
}

// Business-friendly customer value. Never presents an unpriced or free need as a ₹0 sales value.
export function customerValue(summary:Pick<CustomerOpportunitySummary,'knownValuePaise'|'unknownValueCount'|'signals'|'eligibleCounts'>,opportunity:UnifiedOpportunity|null|undefined,view:Pick<View,'title'|'internal'>|null){
 if(view?.title==='Complaint recovery'||view?.title==='Complaint follow-up')return {value:'Recovery first',caption:'Resolve before any offer',strong:false};
 if(view?.title==='Agreed callback'||view?.title==='Agreed commitment'||view?.title==='Internal review task')return {value:'Commitment',caption:'Honour the agreed follow-up',strong:false};
 if(view?.internal)return {value:'Internal review',caption:'No sales conversation yet',strong:false};
 const total=summary.knownValuePaise,unknown=summary.unknownValueCount,needs=Object.values(summary.eligibleCounts??{}).reduce((s,n)=>s+n,0);
 const toPaid=summary.signals?.some(s=>s.code==='FREE_TO_PAID'&&s.current!==false);
 if(total===0&&unknown===0&&isFreeService(opportunity))return {value:'Free service',caption:toPaid?'Retention · leads to paid':'Retention visit',strong:false};
 if(total>0)return {value:inr(total),caption:[needs>0?`${needs} need${needs===1?'':'s'}`:'',unknown>0?`${unknown} unpriced`:''].filter(Boolean).join(' · ')||'Known value',strong:true};
 if(unknown>0)return {value:'Estimate pending',caption:`${unknown} need${unknown===1?'':'s'} not yet priced`,strong:false};
 return {value:inr(0),caption:'All needs priced at no charge',strong:false};
}

const LANGUAGES:Record<string,string>={en:'English',hi:'Hindi',mr:'Marathi',gu:'Gujarati',ta:'Tamil',te:'Telugu',kn:'Kannada',bn:'Bengali',ml:'Malayalam',pa:'Punjabi'};
export function languageLabel(code:string|null|undefined){if(!code)return '';const key=code.toLowerCase().split(/[-_]/)[0]!;return LANGUAGES[key]??code.toUpperCase();}

export type Segment='all'|'ready'|'review'|'recovery';
export function segmentOf(c:Pick<CustomerOpportunitySummary,'objective'|'outreachAllowed'>):Exclude<Segment,'all'>{return c.objective==='COMPLAINT_RECOVERY'?'recovery':c.outreachAllowed?'ready':'review';}
export function worklistSegments(customers:Pick<CustomerOpportunitySummary,'objective'|'outreachAllowed'|'knownValuePaise'|'unknownValueCount'>[]){
 const counts={all:customers.length,ready:0,review:0,recovery:0};for(const c of customers)counts[segmentOf(c)]++;
 return {counts,knownValuePaise:customers.reduce((s,c)=>s+c.knownValuePaise,0),unknown:customers.reduce((s,c)=>s+c.unknownValueCount,0)};
}

const SIGNALS:Record<string,string>={REPEATED_COMPLAINTS:'Repeated complaints',UNRESOLVED_COMPLAINT:'Open complaint',FREE_TO_PAID:'Moving to paid service',LAPSED_SERVICE:'Service lapsed',CONTACT_RESTRICTION:'Contact restricted',NO_SHOW:'Previous no-show',CONTACT_FATIGUE:'Contacted recently',CALLBACK_HOLD:'Callback on hold',TECHNICAL_ESCALATION:'Technical concern'};
export function signalLabels(summary:Pick<CustomerOpportunitySummary,'signals'>){return [...new Set((summary.signals??[]).filter(s=>s.current!==false&&SIGNALS[s.code]).map(s=>SIGNALS[s.code]!))];}
export function restrictionLabel(code:string){
 if(/^CONTACT_/.test(code)&&!/FATIGUE/.test(code))return 'Contact permission not granted for this purpose';
 return ({NO_ACTIVE_VERIFIED_VEHICLE_OWNERSHIP:'Vehicle ownership not verified',CUSTOMER_NOT_ACTIVE:'Customer not active',COMPLAINT_RECOVERY_BEFORE_OPTIONAL_PROMOTION:'Resolve complaint before any offer',FUTURE_CALLBACK_HOLD:'Callback scheduled for later',SYNTHETIC_CONTACT_FATIGUE:'Contacted recently'} as Record<string,string>)[code]??businessLabel(code);
}
export function actionTone(view:Pick<View,'urgency'|'internal'|'title'>|null):'red'|'orange'|'blue'|'grey'{
 if(!view)return 'grey';if(view.internal||view.urgency==='Recovery first'||view.urgency==='Technical review')return 'red';
 if(['Overdue','Commitment due'].includes(view.urgency))return 'orange';if(view.urgency==='Due now')return 'blue';return 'grey';
}

const READINESS_ICON={ok:Phone,warn:ShieldQuestion,block:ShieldAlert,internal:UserCog};
const TABS:[Segment,string][]=[['all','All'],['ready','Ready to contact'],['review','Review first'],['recovery','Recovery']];

export type CallPlanProps={name:string;totalPaise:number;basket:BasketItem[]|null;language:string;reach:{tone:Readiness['tone'];text:string};watch:string[];holdings:Holding[]|null;visit:Visit|null|undefined;to:string|null};
// The expanded call plan: what to offer, in order, and the few facts to know before calling. Nothing repeats the row.
export function CallPlan({name,totalPaise,basket,language,reach,watch,holdings:owned,visit,to}:CallPlanProps){
 const items=basket??[],max=Math.max(0,...items.map(i=>i.free?0:i.valuePaise??0));
 return <div className="sa-callplan" role="region" aria-label={`Call plan for ${name}`}>
  {items.length>0&&<div className="sa-callplan-basket">
   <header><span>What to offer</span><p>{totalPaise>0&&<strong>{inr(totalPaise)}</strong>}{totalPaise>0?' across ':''}{items.length} need{items.length===1?'':'s'}</p></header>
   <ol>{items.slice(0,5).map(item=>{const priced=!item.free&&(item.valuePaise??0)>0;return <li key={item.id} className={priced?'':'is-muted'}>
    <span className="sa-callplan-need"><b title={item.label}>{item.label}</b>{item.role&&<em className={`sa-callplan-tag sa-callplan-tag--${item.role}`}>{item.role==='opening'?'Opening':'Best next'}</em>}{item.vehicle&&<small title={item.vehicle}>{item.vehicle}</small>}</span>
    <span className="sa-callplan-bar" aria-hidden="true"><i style={{width:priced&&max>0?`${Math.max(6,Math.round((item.valuePaise!/max)*100))}%`:'6%'}}/></span>
    <span className="sa-callplan-amount">{basketValueLabel(item)}</span>
   </li>;})}</ol>
   {items.length>5&&to&&<Link className="sa-callplan-more" to={to}>+{items.length-5} more in customer workspace<ArrowUpRight size={12}/></Link>}
  </div>}
  <dl className="sa-callplan-facts">
   {language&&<div><dt><Languages size={13}/>Speak</dt><dd>{language}</dd></div>}
   <div><dt><Phone size={13}/>Reach via</dt><dd className={reach.tone==='block'?'is-block':reach.tone==='warn'?'is-warn':''}>{reach.text}</dd></div>
   {watch.length>0&&<div><dt><TriangleAlert size={13}/>Watch</dt><dd>{watch.slice(0,2).join(' · ')}</dd></div>}
   {owned&&<div><dt><ShieldCheck size={13}/>Already has</dt><dd>{owned.length?owned.map(h=><span key={h.text} className={`sa-callplan-holding is-${h.state}`}>{h.text}</span>):'No plans yet'}</dd></div>}
   {visit!==undefined&&<div><dt><CalendarClock size={13}/>Visit</dt><dd className={visit?'is-ok':''}>{visitText(visit)}</dd></div>}
  </dl>
 </div>;
}

export default function TodayWorklist({data,calendar,actorId,revision,onRetry,allWorkTo,segmentRequest}:{data:TodayData;calendar:CalendarResult|null;actorId:string;revision:number;onRetry:()=>void;allWorkTo:string;segmentRequest?:{segment:Segment;nonce:number}|null}){
 const [segment,setSegment]=useState<Segment>('all'),[shown,setShown]=useState(5),[open,setOpen]=useState<string|null>(null),root=useRef<HTMLElement|null>(null);
 // Another Today panel may ask to show a segment (e.g. "ready to contact"); the CRE's own tab choice is otherwise untouched.
 useEffect(()=>{if(!segmentRequest)return;setSegment(segmentRequest.segment);setShown(5);setOpen(null);root.current?.scrollIntoView({block:'start',behavior:'smooth'});},[segmentRequest]);
 const summary=useMemo(()=>worklistSegments(data.customers),[data]);
 const filtered=segment==='all'?data.customers:data.customers.filter(c=>segmentOf(c)===segment);
 const visible=filtered.slice(0,shown),visibleIds=visible.map(c=>c.customerId);
 const evidence=useBusinessEvidence(visibleIds,{filters:{creId:actorId},actionableOnly:false,currentOnly:true,sort:'priority',direction:'asc'},revision);
 const products=useProductWindows(),vehicles=useVehicleDetails(visibleIds,revision),upcoming=useUpcomingVisits(data.businessDate,actorId,revision);
 const tasks=[...(calendar?.overdue??[]),...(calendar?.tasks??[])];
 const limited=data.customers.length<(data.counts.customersRequiringAttention??0);
 return <section ref={root} className="sa-worklist" aria-label="Who to contact today">
  <header className="sa-worklist-head">
   <div><h2>Who to contact today</h2><p><strong>{summary.counts.all}</strong> customers{limited?' (top priorities)':''} · <strong>{summary.knownValuePaise>0?inr(summary.knownValuePaise):'Estimate pending'}</strong> known value{summary.unknown>0?` · ${summary.unknown} estimates pending`:''}</p></div>
   <Link className="sa-worklist-all" to={allWorkTo}>All assigned work<ArrowUpRight size={13}/></Link>
  </header>
  <div className="sa-worklist-tabs" role="tablist" aria-label="Filter worklist">{TABS.map(([key,label])=><button type="button" role="tab" key={key} aria-selected={segment===key} className={segment===key?'is-active':''} disabled={key!=='all'&&!summary.counts[key]} onClick={()=>{setSegment(key);setShown(5);setOpen(null);}}>{label}<span>{summary.counts[key]}</span></button>)}</div>
  {evidence.error&&<Alert severity="warning">{evidence.error}<Button onClick={onRetry}>Retry</Button></Alert>}
  <div className="sa-worklist-labels" aria-hidden="true"><span/><span>Customer &amp; vehicle</span><span>Coming for</span><span>Value</span><span>Contact &amp; next step</span><span/></div>
  <ul className="sa-worklist-rows">{visible.map(customer=>{
   const index=data.customers.indexOf(customer),rows=evidence.rows[customer.customerId],source=evidence.sources[customer.customerId];
   const work=todayWorkItem(customer,rows??[],source,products,data.businessDate,tasks,index);
   const view=work.view,opportunity=work.row?.opportunity??null,loading=!rows&&!evidence.error;
   const recovery=view?.title==='Complaint recovery'||view?.title==='Complaint follow-up',sensitive=!view||view.internal||actionTone(view)==='red';
   const owned=vehicles.get(customer.customerId);
   const basket=view&&!sensitive?callBasket(rows??[],opportunity,work.row?.vehicleId,(id,registration)=>vehicleName(owned,id)??registration):null;
   const vehicle=vehicleLine(owned,work.row?.vehicleId,work.vehicleCaption,customer.vehicleIds?.length??1);
   const has=source?holdings(source.contracts??[],products,data.businessDate):null;
   const visit=upcoming&&!view?.internal?visitFor(customer.customerId,upcoming):undefined;
   const value=customerValue(customer,opportunity,view),ready=contactReadiness(opportunity,customer,!!view?.internal),ReadyIcon=READINESS_ICON[ready.tone];
   const isOpen=open===customer.customerId,name=customerName(customer.customerName),toggle=()=>setOpen(isOpen?null:customer.customerId);
   const reach=ready.tone==='ok'?ready.channels.map(c=>CHANNELS[c]!.label).join(', '):[ready.label,...customer.contactRestrictions.map(restrictionLabel)].filter((v,i,a)=>a.indexOf(v)===i).join(' · ');
   return <li key={customer.customerId} className={`sa-worklist-row sa-worklist-row--${actionTone(view)} ${isOpen?'is-open':''}`} onClick={event=>{if(!(event.target as HTMLElement).closest('a,button,.sa-callplan'))toggle();}}>
    <span className="sa-worklist-rail" aria-hidden="true"/>
    <div className="sa-worklist-customer"><span className="sa-avatar">{name.slice(0,1)}</span><div><strong>{name}</strong>
     {vehicle.text&&<small className="sa-worklist-vehicle" title={vehicle.text}>{vehicle.text}{vehicle.more>0&&<span> +{vehicle.more} vehicle{vehicle.more===1?'':'s'}</span>}</small>}
     {has&&<small className="sa-worklist-has" title={has.map(h=>h.text).join(' · ')}>{holdingsLine(has)}</small>}</div></div>
    <div className="sa-worklist-why">{view?<><div className="sa-worklist-need"><strong>{view.title}</strong><span className={`sa-worklist-urgency sa-worklist-urgency--${actionTone(view)}`}>{view.urgency}</span></div><Tooltip title={`${work.evidenceReason} ${view.deadline}`.trim()}><p>{view.reason}</p></Tooltip>
     {(visit!==undefined||basket?.best)&&<div className="sa-worklist-meta">{visit!==undefined&&<span className={`sa-worklist-visit ${visit?'is-booked':''}`}>{visitText(visit)}</span>}{basket?.best&&<span className="sa-worklist-then" title={basket.best.label}>Then offer <b>{basket.best.label}</b> · <em>{basketValueLabel(basket.best)}</em></span>}</div>}</>
     :<p className="sa-worklist-loading">{evidence.error?'Details unavailable':loading?'Preparing the brief…':'No current need found'}</p>}</div>
    <div className={`sa-worklist-value ${value.strong?'is-strong':''}`}><strong>{value.value}</strong><small>{value.caption}</small></div>
    <div className="sa-worklist-next"><span className={`sa-worklist-contact sa-worklist-contact--${ready.tone}`}><ReadyIcon size={13}/>{ready.label}</span>{work.to&&view?<Link className={`sa-worklist-action ${ready.tone==='ok'&&!recovery?'is-primary':''}`} to={work.to}>{view.action}<ArrowUpRight size={13}/></Link>:<Button size="small" disabled>Review details</Button>}</div>
    <IconButton className="sa-worklist-toggle" size="small" aria-label={`${isOpen?'Hide':'Show'} call plan for ${name}`} aria-expanded={isOpen} onClick={toggle}><ChevronDown size={16}/></IconButton>
    {isOpen&&<CallPlan name={name} totalPaise={customer.knownValuePaise} basket={basket?.items??null} language={languageLabel(work.row?.language)} reach={{tone:ready.tone,text:reach}} watch={signalLabels(customer)} holdings={has} visit={visit} to={work.to??null}/>}
   </li>;})}</ul>
  {!visible.length&&<p className="sa-quiet-empty">{segment==='all'?'No customers currently need attention.':'No customers in this group right now.'}</p>}
  <footer className="sa-worklist-foot"><span>Showing {visible.length} of {filtered.length}</span>{filtered.length>visible.length?<Button size="small" onClick={()=>setShown(n=>n+5)}>Show more ({filtered.length-visible.length} left)</Button>:<Link to={allWorkTo}>Open all assigned work<ArrowUpRight size={13}/></Link>}</footer>
 </section>;
}
