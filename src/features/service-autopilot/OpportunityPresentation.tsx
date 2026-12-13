import {Link} from 'react-router-dom';
import {Tooltip} from '@mui/material';
import {ArrowUpRight,Phone,ShieldAlert,ShieldQuestion,UserCog} from 'lucide-react';
import type {BusinessFilters,BusinessQuery,BusinessRow,CommercialCustomerDetail,UnifiedOpportunity} from '../../../packages/service-autopilot-contracts/src/index';
import type {DataGridColumn} from '../../components/common/dataGridTypes';
import {customerName,inr,type opportunityView} from './businessPresentation';
import {actionTone,basketValueLabel,callBasket,contactReadiness,customerValue,holdings,type Holding} from './TodayWorklist';
import type {ProductWindow} from './useBusinessEvidence';
import {businessLabel,displayDate} from './WorkspacePresentation';

// ---------- Readable description of the list the CRE is looking at ----------
const CATEGORY:Record<string,string>={SERVICE:'Service',CONTRACT:'Contracts',FUTURE_ADVICE:'Advice'};
const SUBTYPE:Record<string,string>={FREE:'Free service',PAID:'Paid service',NEW_ENROLMENT:'New enrolment',RENEWAL:'Renewal',RECOVERY:'Recovery',REASSESSMENT:'Reassessment'};
const TIMING:Record<string,string>={OVERDUE:'Overdue',DUE:'Due now',UPCOMING:'Upcoming',NOT_DUE:'Not due yet',EVENT_READY:'Ready to reassess',UNKNOWN:'Timing unknown'};
const PRODUCT:Record<string,string>={RSA:'RSA',EW:'Extended warranty',AMC:'AMC'};
const SIGNAL:Record<string,string>={UNRESOLVED_COMPLAINT:'Open complaint',TECHNICAL_ESCALATION:'Technical concern',REPEATED_COMPLAINTS:'Repeated complaints',LAPSED_SERVICE:'Service lapsed',FREE_TO_PAID:'Moving to paid service',FIRST_FREE_STAGE:'First free service',CONTACT_RESTRICTION:'Contact restricted',MULTIPLE_OPPORTUNITIES:'Several needs'};
function describe(filters:BusinessFilters|undefined):string[]{
 if(!filters)return [];
 const parts:string[]=[],subtype=filters.subtype?SUBTYPE[filters.subtype]??businessLabel(filters.subtype):'';
 if(filters.category&&!(filters.category==='SERVICE'&&(filters.subtype==='FREE'||filters.subtype==='PAID')))parts.push(CATEGORY[filters.category]??businessLabel(filters.category));
 if(subtype)parts.push(subtype);
 if(filters.productCategory)parts.push(PRODUCT[filters.productCategory]??filters.productCategory);
 if(filters.timing)parts.push(TIMING[filters.timing]??businessLabel(filters.timing));
 if(filters.signal)parts.push(SIGNAL[filters.signal]??businessLabel(filters.signal));
 if(filters.eligibility==='REVIEW_REQUIRED')parts.push('Needs review');else if(filters.eligibility)parts.push(businessLabel(filters.eligibility));
 if(filters.communication==='DENIED')parts.push('Can’t contact');
 if(filters.overdueDays!==undefined)parts.push(`Overdue > ${filters.overdueDays} days`);
 if(filters.dueFrom)parts.push(`Due from ${displayDate(filters.dueFrom)}`);
 if(filters.dueTo)parts.push(`Due before ${displayDate(filters.dueTo)}`);
 if(filters.multipleOpportunities)parts.push('Several needs');
 if(filters.hasRelationshipSignals)parts.push('Relationship signals');
 return parts;
}
// A short business headline for an assistant or drilldown query, e.g. "Paid service · Overdue". IDs and free text are not echoed.
export function queryHeadline(query:Partial<BusinessQuery>):string{
 const parts=describe(query.filters);
 const any=(query.any??[]).map(f=>describe(f).join(' ')).filter(Boolean);
 if(any.length)parts.push(any.join(' or '));
 const requires=(query.requires??[]).map(f=>describe(f).join(' ')).filter(Boolean);
 if(requires.length)parts.push(requires.join(' and '));
 return parts.join(' · ')||'Your selected list';
}

// ---------- Row value: customer total for customer lists, this need's value for need lists ----------
const isFree=(o:UnifiedOpportunity)=>o.opportunityType==='SERVICE'&&(o as {subtype?:string}).subtype==='FREE';
export function rowValue(row:BusinessRow,needLevel:boolean,opportunity:UnifiedOpportunity|null,view:{title:string;internal:boolean}|null){
 if(needLevel&&row.opportunity){const o=row.opportunity,own=o.estimatedValuePaise,total=row.summary?.knownValuePaise??0;
  const value=isFree(o)||own===0?'Free':own===null?'Pending':inr(own);
  return {value,caption:total>0&&total!==own?`Total ${inr(total)}`:'',strong:value!=='Free'&&value!=='Pending'};}
 const summary={knownValuePaise:row.knownValuePaise,unknownValueCount:row.unknownValueCount,signals:row.summary?.signals??[],eligibleCounts:{SERVICE:row.service,CONTRACT:row.contract,FUTURE_ADVICE:row.futureAdvice}};
 return customerValue(summary,opportunity,view);
}

// ---------- The one best next offer for a customer, from evidence already loaded ----------
export function rowOffer(rows:BusinessRow[]|undefined,primary:UnifiedOpportunity|null|undefined,primaryVehicleId:string|null|undefined){
 if(!rows?.length)return null;const best=callBasket(rows,primary,primaryVehicleId).best;
 return best?{label:best.label,value:basketValueLabel(best)}:null;
}

// ---------- Filters drawer: same keys and options as before, grouped for scanning ----------
export type FilterField={key:keyof BusinessFilters;label:string;options?:string[];group:'need'|'contact'|'contracts'|'advice'|'dates'|'reference'};
export const FILTER_GROUPS:[FilterField['group'],string][]=[['need','Need'],['contact','Contact'],['contracts','Contracts'],['advice','Advice'],['dates','Dates'],['reference','Reference IDs']];
export const FILTER_FIELDS:FilterField[]=[
 {key:'creId',label:'Assigned CRE',group:'reference'},{key:'customerId',label:'Customer reference',group:'reference'},{key:'vehicleId',label:'Vehicle reference',group:'reference'},{key:'oemId',label:'Manufacturer reference',group:'reference'},{key:'modelId',label:'Model reference',group:'reference'},{key:'variantId',label:'Variant reference',group:'reference'},
 {key:'subtype',label:'Subtype',options:['FREE','PAID','NEW_ENROLMENT','RENEWAL','RECOVERY','REASSESSMENT'],group:'need'},{key:'milestoneId',label:'Configured milestone ID',group:'reference'},
 {key:'timing',label:'Timing',options:['OVERDUE','DUE','UPCOMING','NOT_DUE','UNKNOWN','EVENT_READY'],group:'need'},{key:'eligibility',label:'Commercial eligibility',options:['ELIGIBLE','REVIEW_REQUIRED','INELIGIBLE'],group:'need'},
 {key:'communication',label:'Communication',options:['ALLOWED','DENIED','UNKNOWN'],group:'contact'},{key:'lifecycle',label:'Lifecycle',options:['OPEN','MONITORING','REVIEW','SUPPRESSED','DECLINED','COMPLETED'],group:'need'},
 {key:'entitlement',label:'Entitlement',options:['ELIGIBLE','EXPIRED','REVIEW_REQUIRED','NOT_APPLICABLE'],group:'contracts'},{key:'purpose',label:'Purpose',options:['service','promotion','recovery','callback'],group:'contact'},
 {key:'channel',label:'Allowed channel',options:['call','sms','whatsapp','email','ivr','in_person'],group:'contact'},{key:'priority',label:'Priority band',options:['1','2','3','4','5','6'],group:'need'},
 {key:'signal',label:'Relationship signal',options:['TECHNICAL_ESCALATION','UNRESOLVED_COMPLAINT','LAPSED_SERVICE','REPEATED_COMPLAINTS','FIRST_FREE_STAGE','FREE_TO_PAID','CONTACT_RESTRICTION','MULTIPLE_OPPORTUNITIES'],group:'contact'},
 {key:'productId',label:'Product ID',group:'reference'},{key:'productCategory',label:'Product category',options:['RSA','EW','AMC'],group:'contracts'},{key:'expiryFrom',label:'Expiry from',group:'contracts'},{key:'expiryTo',label:'Expiry to (exclusive)',group:'contracts'},
 {key:'component',label:'Advice component',group:'advice'},{key:'deferralReason',label:'Deferral reason',options:['cost','parts_unavailable','customer_choice','other','none'],group:'advice'},{key:'parts',label:'Parts classification',options:['EVENT_READY','REVIEW_REQUIRED'],group:'advice'},
 {key:'dueFrom',label:'Due from',group:'dates'},{key:'dueTo',label:'Due to (exclusive)',group:'dates'},{key:'overdueDays',label:'Overdue more than days',group:'dates'},{key:'restrictedPurpose',label:'Restricted purpose',options:['service','promotion','recovery','callback'],group:'contact'},
];

// ---------- Customer category badge: one per customer, rules-based, with the reason ----------
export const PREMIUM_VALUE_PAISE=1500000;
export type Badge={kind:'risk'|'premium'|'growing'|'new';label:string;reason:string};
const RISK_SIGNALS:Record<string,string>={UNRESOLVED_COMPLAINT:'Open complaint',REPEATED_COMPLAINTS:'Repeated complaints',LAPSED_SERVICE:'Service lapsed',TECHNICAL_ESCALATION:'Technical concern'};
export function customerBadge(row:Pick<BusinessRow,'summary'|'knownValuePaise'>):Badge|null{
 const summary=row.summary,codes=new Set<string>((summary?.signals??[]).filter(s=>s.current!==false).map(s=>s.code));
 const risk=Object.keys(RISK_SIGNALS).filter(c=>codes.has(c)).map(c=>RISK_SIGNALS[c]!);
 if(summary?.objective==='COMPLAINT_RECOVERY'&&!risk.length)risk.push('Complaint recovery');
 if(risk.length)return {kind:'risk',label:'At risk',reason:risk.join(' · ')};
 const value=summary?.knownValuePaise??row.knownValuePaise;
 if(value>=PREMIUM_VALUE_PAISE)return {kind:'premium',label:'Premium',reason:`Known value ${inr(value)} · above ${inr(PREMIUM_VALUE_PAISE)}`};
 if(codes.has('FREE_TO_PAID'))return {kind:'growing',label:'Growing',reason:'Moving from free to paid service'};
 if(codes.has('FIRST_FREE_STAGE'))return {kind:'new',label:'New',reason:'Still in the first free-service stage'};
 return null;
}

// ---------- Due as a glanceable relative label (business date, not wall clock) ----------
export function relativeDue(iso:string|null|undefined,businessDate:string):{label:string;tone:'late'|'today'|''}{
 if(!iso||!businessDate)return {label:'—',tone:''};
 const days=Math.round((Date.parse(iso.slice(0,10)+'T00:00:00Z')-Date.parse(businessDate+'T00:00:00Z'))/86400000);
 if(!Number.isFinite(days))return {label:'—',tone:''};
 return days===0?{label:'Today',tone:'today'}:days===1?{label:'Tomorrow',tone:''}:days>1?{label:`In ${days} days`,tone:''}:{label:`${-days} day${days===-1?'':'s'} late`,tone:'late'};
}

// ---------- Existing cover as one small chip, only when there is something to show ----------
export function coverageChip(items:Holding[]|null):{text:string;tone:'ok'|'warn'}|null{
 if(!items?.length)return null;
 const active=items.find(h=>h.state==='active');if(active)return {text:active.text.replace(' · till ',' till '),tone:'ok'};
 const expired=items.find(h=>h.state==='expired');return expired?{text:`${expired.label} expired`,tone:'warn'}:null;
}

// ---------- Grid columns: chips over sentences, two short lines per cell ----------
type View=ReturnType<typeof opportunityView>;
export type ColumnContext={directory:boolean;needLevel:boolean;mine:boolean;businessDate:string;products:ProductWindow[];evidenceError:string;
 primary:(row:BusinessRow)=>BusinessRow|undefined;view:(row:BusinessRow)=>View|null;destination:(row:BusinessRow)=>string|null;
 evidenceRows:(customerId:string)=>BusinessRow[]|undefined;source:(customerId:string)=>CommercialCustomerDetail|undefined;creName:(id:string|null)=>string;
 modelName?:(customerId:string,vehicleId:string|null)=>string|null};
const READY_ICON={ok:Phone,warn:ShieldQuestion,block:ShieldAlert,internal:UserCog};
const unavailable=(deadline:string)=>/unavailable/i.test(deadline);
export function opportunityColumns(ctx:ColumnContext):DataGridColumn<BusinessRow>[]{
 const vehicleOf=(row:BusinessRow)=>{if(ctx.directory)return `${row.activeVehicles} vehicle${row.activeVehicles===1?'':'s'}`;const p=ctx.primary(row),vehicleId=p?.vehicleId??row.vehicleId,reg=p?.registration??row.registration??'';
  const model=ctx.modelName?.(row.customerId,vehicleId)??null;return [model,reg].filter(Boolean).join(' · ');};
 const cover=(row:BusinessRow)=>{if(ctx.needLevel)return null;const source=ctx.source(row.customerId);return source?coverageChip(holdings(source.contracts??[],ctx.products,ctx.businessDate)):null;};
 const offer=(row:BusinessRow,view:View|null)=>{if(ctx.needLevel||!view||view.internal||actionTone(view)==='red')return null;const p=ctx.primary(row);return rowOffer(ctx.evidenceRows(row.customerId),p?.opportunity,p?.vehicleId);};
 const value=(row:BusinessRow)=>{const view=ctx.view(row);return rowValue(row,ctx.needLevel,ctx.primary(row)?.opportunity??null,view?{title:view.title,internal:view.internal}:null);};
 const readiness=(row:BusinessRow)=>{const view=ctx.view(row),summary=row.summary??{outreachAllowed:true};return contactReadiness(ctx.primary(row)?.opportunity,summary,!!view?.internal);};
 const due=(row:BusinessRow)=>{const view=ctx.view(row),o=ctx.primary(row)?.opportunity,iso=o?.dueDate??row.nextDue;
  const windowEnd=!!(view&&o&&o.opportunityType==='CONTRACT'&&(o as {subtype?:string}).subtype==='RECOVERY');
  if(windowEnd)return unavailable(view!.deadline)?{label:'—',tone:'' as const,date:''}:{label:'Window ends',tone:'' as const,date:view!.deadline};
  const rel=relativeDue(iso,ctx.businessDate);return {...rel,date:iso?displayDate(iso):''};};
 const columns:DataGridColumn<BusinessRow>[]=[
  {id:'name',label:'Customer',sortable:true,width:230,getExportValue:row=>customerName(row.customerName),renderCell:row=>{const name=customerName(row.customerName),badge=customerBadge(row),chip=cover(row),vehicle=vehicleOf(row);
   return <div className="sa-opp-customer"><div className="sa-opp-line"><strong title={ctx.mine?undefined:`Assigned to ${ctx.creName(row.assignedCreId)}`}>{name}</strong>
     {badge&&<Tooltip title={badge.reason}><span className={`sa-opp-badge sa-opp-badge--${badge.kind}`}>{badge.label}</span></Tooltip>}</div>
    <div className="sa-opp-line">{vehicle&&<small>{vehicle}</small>}{chip&&<span className={`sa-opp-chip sa-opp-chip--${chip.tone}`}>{chip.text}</span>}</div></div>;}},
  {id:'priority',label:'Coming for',sortable:true,width:280,getExportValue:row=>ctx.view(row)?.title??'',renderCell:row=>{const view=ctx.view(row);
   if(!view)return <span className="sa-opp-muted">{ctx.evidenceError?'Details unavailable':'Loading…'}</span>;
   const next=offer(row,view);
   return <div className="sa-opp-need"><Tooltip title={view.reason}><strong>{view.title}</strong></Tooltip>
    <div className="sa-opp-line"><span className={`sa-worklist-urgency sa-worklist-urgency--${actionTone(view)}`}>{view.urgency}</span>
     {next&&<Tooltip title={`Then offer ${next.label} · ${next.value}`}><span className="sa-opp-offer">+ {next.label}<b>{next.value}</b></span></Tooltip>}</div></div>;}},
  {id:'due',label:'Due',sortable:true,width:120,getExportValue:row=>{const d=due(row);return d.date||d.label;},renderCell:row=>{const d=due(row);
   return <div className={`sa-opp-due is-${d.tone||'plain'}`}><strong>{d.label}</strong>{d.date&&<small>{d.date}</small>}</div>;}},
  {id:'value',label:'Value',sortable:true,width:140,getExportValue:row=>value(row).value,renderCell:row=>{const v=value(row);
   return <div className={`sa-opp-value ${v.strong?'is-strong':''}`}>{v.value==='Free'||v.value==='Pending'?<span className="sa-opp-chip">{v.value}</span>:<strong>{v.value}</strong>}{v.caption&&<small>{v.caption}</small>}</div>;}},
  {id:'action',label:'Contact & next step',width:200,getExportValue:row=>readiness(row).label,renderCell:row=>{const view=ctx.view(row),to=ctx.destination(row),ready=readiness(row),Icon=READY_ICON[ready.tone],recovery=view?.title==='Complaint recovery'||view?.title==='Complaint follow-up';
   return <div className="sa-opp-next"><span className={`sa-worklist-contact sa-worklist-contact--${ready.tone}`}><Icon size={13}/>{ready.label}</span>
    {to&&view?<Link className={`sa-worklist-action ${ready.tone==='ok'&&!recovery?'is-primary':''}`} to={to}>{view.action}<ArrowUpRight size={13}/></Link>:<span className="sa-opp-muted">{ctx.evidenceError?'Retry details':'Loading…'}</span>}</div>;}},
 ];
 return columns.map(column=>({...column,filterable:false,groupable:false,sortable:column.sortable??false,hideable:true}));
}
