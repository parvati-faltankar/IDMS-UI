import { operationalQuery, updateWorkspaceParams } from './workspaceQuery';
import { engagementLink } from './queueNavigation';
import { useLocation } from 'react-router-dom';
import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';
import { DataFreshness, businessLabel } from './WorkspacePresentation';
import { RequestGate } from './api/requestGate';
import { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import CommonDataGrid from '../../components/common/CommonDataGrid';
import { Tooltip } from '@mui/material';
import { Info, RefreshCw, SlidersHorizontal, Wallet, Users, ListChecks, Scale } from 'lucide-react';
import { useVehicleDetails } from './TodayWorklist';
import { FILTER_FIELDS, FILTER_GROUPS, opportunityColumns, queryHeadline } from './OpportunityPresentation';
import { inr, opportunityView, primaryOpportunity } from './businessPresentation';
import { useBusinessEvidence, useProductWindows } from './useBusinessEvidence';
import AppDrawer from '../../components/app/AppDrawer';
import { queryBusiness } from './api/businessClient';
import type { BusinessFilters, BusinessQuery, BusinessResult, BusinessRow } from '../../../packages/service-autopilot-contracts/src/index';
import { useOperations } from './OperationsContext';
export const money=inr;
export { operationalQuery, updateWorkspaceParams } from './workspaceQuery';
export function ResultState({loading,error,empty,retry}:{loading:boolean;error:string;empty:boolean;retry:()=>void}){
 return loading?<p role="status">Loading your worklist...</p>:error?<div role="alert">{error} <button className="btn btn--secondary" onClick={retry}>Retry</button></div>:empty?<p role="status">No matching records. Reset filters to broaden the query.</p>:null;
}
const fields:[keyof BusinessFilters,string,string[]?][]=FILTER_FIELDS.map(f=>[f.key,f.label,f.options]);
export default function OpportunityWorkspace({directory=false}:{directory?:boolean}){
 const {actorId,operations}=useOperations();
 const location=useLocation();
 const origin=location.pathname+location.search;
 const requestGate=useRef(new RequestGate());
 const [params,setParams]=useSearchParams();const [result,setResult]=useState<BusinessResult|null>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [revision,setRevision]=useState(0);const [open,setOpen]=useState(false);
 let query:Partial<BusinessQuery>={};let parseError='';try{query=operationalQuery(params,directory);if(params.get('my')==='true')query.filters={...query.filters,creId:actorId||'no-selected-demo-cre'};}catch{parseError='Invalid saved filters. Reset filters to continue.';}
 const key=JSON.stringify(query);const view=params.get('view')??'queue';
 useEffect(()=>{const controller=new AbortController();const current=requestGate.current.begin();setResult(null);setError(parseError);setLoading(!parseError);if(!parseError)void queryBusiness(JSON.parse(key) as Partial<BusinessQuery>,controller.signal).then(value=>{if(!controller.signal.aborted&&current())setResult(value);}).catch((e:unknown)=>{if(!controller.signal.aborted&&current())setError(e instanceof Error?e.message:'Backend unavailable');}).finally(()=>{if(!controller.signal.aborted&&current())setLoading(false);});return()=>controller.abort();},[key,parseError,revision]);
 const change=(values:Record<string,string>)=>setParams(updateWorkspaceParams(params,values));
 const filter=(patch:Partial<BusinessFilters>)=>change({filters:JSON.stringify({...query.filters,...patch})});
 const activeFilters=Object.entries(query.filters??{}).filter(([,value])=>value!==undefined&&value!==null&&value!=='');
 const removeFilter=(name:string)=>{const next={...query.filters};delete next[name as keyof BusinessFilters];const changes:Record<string,string>={filters:JSON.stringify(next)};if(name==='q')changes.q='';if(name==='creId')changes.my='';change(changes);};
 const evidence=useBusinessEvidence(result?.rows.filter(row=>!row.opportunity).map(row=>row.customerId)??[],query,revision);
 const products=useProductWindows();
 const primary=(row:BusinessRow)=>row.opportunity?row:primaryOpportunity(evidence.rows[row.customerId]??[],row.summary);
 const presentation=(row:BusinessRow)=>{const opportunity=primary(row)?.opportunity;return opportunity?opportunityView(opportunity,result!.businessDate,products,evidence.sources[row.customerId]):null;};
 const destination=(row:BusinessRow)=>{const source=primary(row);return source?.opportunity?engagementLink(row.customerId,source.vehicleId,origin,result?.rows.findIndex(value=>value.id===row.id)??0,source.opportunity.id,source.opportunity.actionClass==='INTERNAL_ESCALATION'):null;};
 const needLevel=!directory&&query.granularity==='opportunities',mine=params.get('my')==='true';
 const vehicles=useVehicleDetails(directory?[]:result?.rows.map(row=>row.customerId).filter((id,i,a)=>a.indexOf(id)===i)??[],revision);
 const columns=opportunityColumns({directory,needLevel,mine,businessDate:result?.businessDate??'',products,evidenceError:evidence.error,primary,view:presentation,destination,
  evidenceRows:id=>evidence.rows[id],source:id=>evidence.sources[id],creName:id=>operations?.employees.find(employee=>employee.id===id)?.name??'Unassigned',
  modelName:(customerId,vehicleId)=>vehicles.get(customerId)?.find(v=>v.id===vehicleId)?.model??null});
 const headline=params.has('assistantQuery')&&!parseError?queryHeadline(query):null;
 const page=query.page??1,first=result&&result.totalRows?(page-1)*25+1:0,last=result?Math.min(page*25,result.totalRows):0;
 const fieldInput=(key:keyof BusinessFilters,label:string,options?:string[])=><label className="sa-field" key={key}>{label}{options?<select value={String(query.filters?.[key]??'')} onChange={e=>{const next={...query.filters};if(e.target.value)Object.assign(next,{[key]:key==='priority'?Number(e.target.value):e.target.value});else delete next[key];change({filters:JSON.stringify(next)});}}><option value="">Any</option>{options.map(v=><option key={v} value={v}>{businessLabel(v)}</option>)}</select>:<input value={String(query.filters?.[key]??'')} onChange={e=>{const next={...query.filters};if(e.target.value)Object.assign(next,{[key]:key==='overdueDays'?Number(e.target.value):e.target.value});else delete next[key];change({filters:JSON.stringify(next)});}} />}</label>;
 const views:[string,string][]=[['queue','Priority'],['SERVICE','Service'],['CONTRACT','Contracts'],['FUTURE_ADVICE','Advice'],['relationships','Relationships']];
 const quick:[string,Partial<BusinessFilters>][]=[['Due today',{dueFrom:result?.businessDate,dueTo:result?new Date(Date.parse(result.businessDate+'T00:00:00Z')+86400000).toISOString().slice(0,10):undefined}],['Overdue',{timing:'OVERDUE'}],['Upcoming',{timing:'UPCOMING'}],['Needs review',{eligibility:'REVIEW_REQUIRED'}],['Can’t contact',{communication:'DENIED'}]];
 const totals=result?.totals,avg=totals&&totals.customers>0&&totals.knownValuePaise>0?Math.round(totals.knownValuePaise/totals.customers):null;
 const kpis=totals?[
  {key:'value',icon:Wallet,label:'Known value',value:totals.knownValuePaise>0?money(totals.knownValuePaise):'Estimate pending',context:totals.unknownValueCount>0?`${totals.unknownValueCount} needs not yet priced`:'Estimated value of open needs'},
  {key:'customers',icon:Users,label:'Customers',value:String(totals.customers),context:`${totals.vehicles} vehicle${totals.vehicles===1?'':'s'}`},
  {key:'needs',icon:ListChecks,label:'Needs',value:String(totals.opportunities),context:`${totals.service} service · ${totals.contract} contracts · ${totals.futureAdvice} advice`},
  {key:'avg',icon:Scale,label:'Avg per customer',value:avg?money(avg):'—',context:'Known value ÷ customers'},
 ]:[];
 return <main className="sa-workspace sa-page sa-growth-workspace sa-catalogue sa-opps">
 <GrowthBackLink/>
 <TransactionCatalogueHeader fallbackTitle={directory?'Customers and vehicles':'Opportunities'} count={result?.totalRows} search={{value:params.get('q')??'',ariaLabel:'Search CRM',placeholder:'Customer, contact or vehicle',onChange:value=>change({q:value})}} filter={{label:'Filters',ariaLabel:'Advanced filters',icon:SlidersHorizontal,activeCount:activeFilters.length,onClick:()=>setOpen(true)}} primaryAction={{label:'Refresh',ariaLabel:'Refresh',icon:RefreshCw,onClick:()=>setRevision(v=>v+1)}} />
 {headline&&<div className="sa-opps-context"><span className="sa-opps-headline"><strong>{headline}</strong><button type="button" aria-label="Clear this list" title="Clear this list" onClick={()=>change({assistantQuery:''})}>&times;</button></span></div>}
 {kpis.length>0&&<section className="sa-growth-summary sa-opps-kpis" aria-label="List summary">{kpis.map(({key,icon:Icon,label,value,context},index)=><div key={key} className={`sa-growth-kpi sa-growth-kpi--${index}`}><span className="sa-growth-kpi-label"><Icon size={18} aria-hidden="true"/>{label}</span><strong>{value}</strong><span className="sa-growth-kpi-context">{context}</span></div>)}</section>}
 {evidence.error&&<div role="alert" className="sa-opps-alert">{evidence.error}<button className="btn btn--secondary" onClick={()=>setRevision(value=>value+1)}>Retry details</button></div>}
 <div className="sa-opps-toolbar">
  {!directory?<nav className="sa-controls sa-opps-views" aria-label="Opportunity views">{views.map(([id,label])=><button className="btn btn--secondary" key={id} aria-pressed={view===id} onClick={()=>change({view:id,filters:'{}'})}>{label}</button>)}</nav>:<span/>}
  <button type="button" className={`sa-opps-mine ${mine?'is-on':''}`} disabled={!actorId} aria-pressed={mine} onClick={()=>change({my:mine?'false':'true'})}><span aria-hidden="true"/>Mine only</button>
 </div>
 <div className="sa-controls sa-opps-chips" aria-label="Quick filters">{quick.map(([label,patch])=><button className="sa-opps-chip" type="button" key={label} disabled={label==='Due today'&&!result} aria-pressed={Object.entries(patch).every(([key,value])=>value!==undefined&&query.filters?.[key as keyof BusinessFilters]===value)} onClick={()=>{change({includeOther:'true',filters:JSON.stringify(patch)});}}>{label}</button>)}
  <span className="sa-active-filters" aria-label="Active filters">{activeFilters.map(([name,value])=><button className="btn btn--secondary" key={name} aria-label={`Remove ${businessLabel(name)} filter`} onClick={()=>removeFilter(name)}>{fields.find(([key])=>key===name)?.[1]??businessLabel(name)}: {businessLabel(String(value))} &times;</button>)}</span>
  {(activeFilters.length>0||params.has('assistantQuery'))&&<button type="button" className="sa-opps-clear" onClick={()=>setParams({})}>Clear all</button>}
 </div>
 <ResultState loading={loading} error={error} empty={result?.totalRows===0} retry={()=>setRevision(v=>v+1)}/>
 {result&&result.rows.length>0&&<><div className="sa-grid"><CommonDataGrid gridId={`service-autopilot-p03-${directory?'directory':view}-v2`} rows={result.rows} columns={columns} rowId={r=>r.id} ariaLabel={directory?'Customer directory':'Opportunity results'} sortState={{key:query.sort??'priority',direction:query.direction??'asc'}} onSortChange={(key,direction)=>change({sort:key,direction:direction??'asc'})} showChartAction={false} showViewConfiguratorAction={false} showResetAction={false} /></div><div className="sa-mobile">{result.rows.map(r=><article key={r.id}>{columns.map(c=><div key={c.id}><strong>{c.label}: </strong>{c.renderCell(r,{row:r,rowId:r.id,rowIndex:0,isSelected:false})}</div>)}</article>)}</div></>}
 <footer className="sa-opps-foot">
  <nav className="sa-controls" aria-label="Result pages"><span>{result&&result.totalRows?`${first}–${last} of ${result.totalRows}`:'0 results'}</span><button className="btn btn--secondary" disabled={loading||page<=1} onClick={()=>change({page:String(page-1)})}>Previous</button><button className="btn btn--secondary" disabled={loading||!result||page*25>=result.totalRows} onClick={()=>change({page:String(page+1)})}>Next</button></nav>
  {result&&<div className="sa-opps-fresh"><DataFreshness businessDate={result.businessDate} queriedAt={result.freshness.queriedAt} evaluatedAt={result.freshness.oldestEvaluation}/>{result.limitations.length>0&&<Tooltip title={result.limitations.join(' ')}><span className="sa-opps-info" role="img" aria-label="About this data"><Info size={13}/></span></Tooltip>}</div>}
 </footer>
 <AppDrawer open={open} onClose={()=>setOpen(false)} width={480}><section className="sa-workspace sa-opps-drawer" aria-label="Business query filters"><div className="sa-opps-drawer-head"><h2>Filters</h2><button className="btn btn--secondary" onClick={()=>setOpen(false)}>Close filters</button></div>
  <fieldset><legend>Quick</legend><label className="sa-field sa-field--check"><input type="checkbox" checked={!!query.filters?.multipleOpportunities} onChange={event=>filter({multipleOpportunities:event.target.checked||undefined})}/>Several needs</label><label className="sa-field sa-field--check"><input type="checkbox" checked={query.filters?.signal==='UNRESOLVED_COMPLAINT'} onChange={event=>filter({signal:event.target.checked?'UNRESOLVED_COMPLAINT':undefined})}/>Complaint recovery</label><label className="sa-field sa-field--check"><input type="checkbox" checked={params.get('includeOther')==='true'} onChange={e=>change({includeOther:String(e.target.checked)})}/>Show items on hold (monitoring, suppressed, review)</label></fieldset>
  {FILTER_GROUPS.map(([group,title])=>{const items=FILTER_FIELDS.filter(f=>f.group===group);const inputs=items.map(f=>fieldInput(f.key,f.label,f.options));return group==='reference'?<details key={group} className="sa-opps-reference"><summary>{title}</summary>{inputs}</details>:<fieldset key={group}><legend>{title}</legend>{inputs}</fieldset>;})}
 </section></AppDrawer>
 </main>;
}
import GrowthBackLink from './GrowthBackLink';
