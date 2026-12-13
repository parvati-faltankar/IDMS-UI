import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Box, Button, Chip, MenuItem, Skeleton, TextField } from '@mui/material';
import { ArrowRight, RefreshCw, Sparkles, TriangleAlert } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import type { GrowthDashboard as DashboardData, GrowthFilter, GrowthInvestigation } from '../../../packages/service-autopilot-contracts/src/index';
import { GROWTH_ATTENTION_POPULATIONS } from '../../../packages/service-autopilot-contracts/src/index';
import { loadGrowth, investigateGrowth, loadLatestGrowthInvestigation } from './api/growthClient';
import { civilAddDays } from './api/engagementClient';
import { useOperations } from './OperationsContext';
import { creName } from './crePresentation';
import { businessLabel, DataFreshness, displayDate, EvidenceFields } from './WorkspacePresentation';
import GrowthPotentialChart, { GrowthFinancialSummary } from './GrowthVisualizations';
import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';
import GrowthBusinessFindings from './GrowthBusinessFindings';
import { GrowthOutcomeChart } from './GrowthVisualizations';
import { amountLabel, growthRangeError, readGrowthFilter, withGrowthReturn } from './growthPresentation';
export { amountLabel, commercialDistribution, growthSummary } from './growthPresentation';

export function GrowthInsightsView({run,filter,stale=false}:{run:GrowthInvestigation;filter?:GrowthFilter;stale?:boolean}){
 const live=run.provider.state==='verified'&&run.provider.liveToolUseVerified;
 return <div className="sa-growth-insights-results">
  {run.provider.state==='test'&&<Alert severity="info">TEST DOUBLE — not live AI.</Alert>}
  {run.status!=='completed'?<Alert severity="warning">AI unavailable. Your financial overview remains available.<details><summary>Investigation details</summary>{run.message}</details></Alert>:<>
   <span className="sa-growth-origin"><Sparkles size={13}/>{live?'AI-generated insights':run.provider.state==='test'?'Test insights':'Investigation response'}</span>
   {run.insights.slice(0,3).map((insight,index)=>{
    const metric=insight.metrics.find(m=>m.field.endsWith('Paise')&&m.value!==null)??insight.metrics.find(m=>typeof m.value==='number');
    return <article className="sa-growth-insight" key={index}><div className="sa-growth-section-heading"><h3>{insight.title}</h3><Chip size="small" color={insight.priority==='high'?'warning':'default'} label={insight.priority==='high'?'Priority':insight.priority==='medium'?'Review soon':'Review'}/></div>
     <p className="sa-growth-insight-condition">{insight.condition}</p>
     {metric&&typeof metric.value==='number'&&<div className="sa-growth-insight-impact"><strong>{amountLabel(metric.field,metric.value)}</strong><span>{businessLabel(metric.field)}</span></div>}
     <p className="sa-growth-recommendation">{insight.recommendedAction}</p>
     {!stale&&<Link className="sa-growth-inline-action" to={filter?withGrowthReturn(insight.drilldown,filter):insight.drilldown}>Review supporting records<ArrowRight size={14}/></Link>}
     <details><summary>Why this matters & evidence</summary><p>{insight.implication}</p><p>{displayDate(insight.dateRange.from)} to {displayDate(civilAddDays(insight.dateRange.to,-1))}</p>{insight.metrics.map((metric,i)=><p key={i}>{businessLabel(metric.field)}: {typeof metric.value==='number'||metric.value===null?amountLabel(metric.field,metric.value):String(metric.value)}</p>)}{insight.limitations.map(value=><p key={value}>{value}</p>)}</details>
    </article>;
   })}
  </>}
  <details className="sa-growth-diagnostics"><summary>Investigation evidence & provider</summary><p>Model: {run.provider.model??'Unavailable'} · Generated {displayDate(run.generatedAt,true)} · Live tool exchange {live?'verified':'unverified'}</p>{run.trace.length?run.trace.map(trace=><p key={trace.callId}>{trace.name} · {trace.outcome} · {trace.resultSummary}</p>):<p>No tools executed.</p>}<EvidenceFields value={{evidence:run.evidence}}/></details>
 </div>;
}

export function GrowthView({data,insights}:{data:DashboardData;insights?:ReactNode}){
 const attention=GROWTH_ATTENTION_POPULATIONS.flatMap(population=>{const section=data.sections.find(s=>s.key===population.key);return section&&(section.metrics.customers??0)>0?[{population,section}]:[];});
 return <>
  <GrowthFinancialSummary data={data}/>
  <div className="sa-growth-analysis"><GrowthPotentialChart data={data}/><section className="sa-growth-surface sa-growth-ai" aria-labelledby="growth-ai-title"><div className="sa-growth-section-heading"><div><h2 id="growth-ai-title"><Sparkles size={17}/> Business Insights</h2><p>Financial priorities and recommended actions.</p></div></div>{insights??<p className="sa-growth-empty">Investigate business to find your next priority.</p>}</section></div>
  <GrowthOutcomeChart data={data}/>
  <section className="sa-growth-surface sa-growth-attention" aria-labelledby="growth-attention-title"><div className="sa-growth-section-heading"><div><h2 id="growth-attention-title">Business requiring attention</h2><p>Recommended follow-up</p></div></div>
   {attention.length?attention.map(({population,section})=><article className="sa-growth-attention-row" key={section.key}><span className={`sa-growth-urgency sa-growth-urgency--${population.urgency}`}><TriangleAlert size={16}/>{population.urgency==='high'?'Priority':'Review soon'}</span><div><h3>{section.label}</h3><p>{section.metrics.customers} customers · {section.metrics.opportunities} opportunities</p></div><strong>{population.customerOnly?'Recovery first':amountLabel('knownValuePaise',section.metrics.knownValuePaise??null)}{!population.customerOnly&&(section.metrics.unknownEstimates??0)>0&&<small>{section.metrics.unknownEstimates} estimates pending</small>}</strong><Link className="sa-growth-inline-action" to={withGrowthReturn(section.drilldown,data.filter)}>{population.action}<ArrowRight size={14}/></Link></article>):<p className="sa-growth-empty">No supported priority conditions in this scope.</p>}
  </section>
  <div className="sa-growth-evidence"><DataFreshness businessDate={data.businessDate} queriedAt={data.queriedAt} evaluatedAt={data.evaluatedAt}/><details><summary>Definitions, denominator and coverage</summary><p>Opportunity potential is a current snapshot. Verified period outcomes use {displayDate(data.filter.from)} to {displayDate(data.filter.to)} (exclusive). Conversion rate counts verified outcomes within the same identification cohort and reporting period.</p>{data.sections.map(section=><section key={section.key}><h3>{section.label}</h3><p>{section.definition}</p><EvidenceFields value={section.metrics}/><Link to={withGrowthReturn(section.drilldown,data.filter)}>View supporting records</Link></section>)}{data.limitations.map(value=><p key={value}>{value}</p>)}</details></div>
 </>;
}

export default function GrowthDashboard(){
 const {operations,actorId}=useOperations(),[params,setParams]=useSearchParams();
 const search=params.toString(),filter=useMemo(()=>operations?readGrowthFilter(new URLSearchParams(search),operations.businessDate):null,[search,operations]);
 const validation=filter&&operations?growthRangeError(filter,operations.businessDate)||(filter.creId&&!operations.employees.some(e=>e.id===filter.creId&&e.active&&e.role.toUpperCase()==='CRE')?'Choose an active CRE scope.':''):'';
 const [loaded,setLoaded]=useState<{key:string;data:DashboardData}|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0),[investigation,setInvestigation]=useState<{key:string;run:GrowthInvestigation}|null>(null),[aiError,setAiError]=useState(''),[pending,setPending]=useState(false);
 const controller=useRef<AbortController|null>(null),busy=useRef(false);
 const filterKey=JSON.stringify(filter),identity=JSON.stringify([filterKey,revision]),aiIdentity=JSON.stringify([identity,actorId]);
 const data=loaded?.key===identity?loaded.data:null,run=investigation?.key===aiIdentity?investigation.run:null;
 useEffect(()=>{controller.current?.abort();busy.current=false;setInvestigation(null);setPending(false);setAiError('');return()=>controller.current?.abort();},[aiIdentity]);
 useEffect(()=>{const c=new AbortController();setLoaded(null);setError('');if(filter&&!validation)void loadGrowth(filter,c.signal).then(data=>{if(!c.signal.aborted)setLoaded({key:identity,data});}).catch((error:unknown)=>{if(!c.signal.aborted)setError(error instanceof Error?error.message:'Business data could not be loaded.');});return()=>c.abort();},[identity,validation]);
 useEffect(()=>{const c=new AbortController();if(data&&filter)void loadLatestGrowthInvestigation(filter,c.signal).then(run=>{if(run&&!c.signal.aborted&&!busy.current)setInvestigation(current=>current??{key:aiIdentity,run});}).catch(()=>{});return()=>c.abort();},[data,aiIdentity]);
 function update(patch:Record<string,string>){if(!filter)return;const next=new URLSearchParams({...filter,...patch});for(const key of ['creId','category'])if(!next.get(key))next.delete(key);setParams(next);}
 async function generate(){
  if(!filter||!data||!actorId||busy.current)return;
  const c=new AbortController();controller.current=c;busy.current=true;setPending(true);setAiError('');setInvestigation(null);
  try{const run=await investigateGrowth(actorId,filter,c.signal);if(!c.signal.aborted)setInvestigation({key:aiIdentity,run});}
  catch(error){if(!c.signal.aborted)setAiError(error instanceof Error?error.message:'Investigation unavailable. Continue with your financial overview.');}
  finally{if(!c.signal.aborted){busy.current=false;setPending(false);}}
 }
 const stale=!!(run&&data&&run.fingerprint!==data.fingerprint);
 const insightPanel=<>
  {!run&&!pending&&data&&<GrowthBusinessFindings data={data}/>}
  {pending&&<div className="sa-growth-investigating" role="status"><Sparkles size={20}/><strong>Investigating your business…</strong><p>Checking validated aggregates and supporting evidence.</p><Skeleton/><Skeleton width="70%"/></div>}
  {aiError&&<Alert severity="warning">{aiError}</Alert>}
  {stale&&<Alert severity="warning">Business data changed. Refresh data and investigate again before using these findings.</Alert>}
  {run&&<GrowthInsightsView run={run} filter={filter??undefined} stale={stale}/>}
  <div className="sa-growth-ai-actions"><Button variant="contained" startIcon={<Sparkles size={15}/>} disabled={!actorId||!data||pending} onClick={()=>void generate()}>{pending?'Investigating…':run||aiError?'Refresh AI insights':'Generate AI insights'}</Button>{pending&&<Button onClick={()=>{controller.current?.abort();busy.current=false;setPending(false);}}>Cancel investigation</Button>}</div>
  {!actorId&&<p className="sa-growth-footnote">Select a CRE in Settings to generate insights.</p>}
 </>;
 return <Box className="sa-workspace sa-page sa-growth-workspace"><TransactionCatalogueHeader fallbackTitle="Growth Intelligence" primaryAction={{label:'Refresh',icon:RefreshCw,onClick:()=>setRevision(n=>n+1)}}/>
  {filter&&<div className="sa-growth-filters"><TextField label="From" type="date" size="small" value={filter.from} slotProps={{inputLabel:{shrink:true}}} onChange={e=>update({from:e.target.value})}/><TextField label="To" type="date" size="small" value={/^\d{4}-\d{2}-\d{2}$/.test(filter.to)&&Number.isFinite(Date.parse(filter.to))?civilAddDays(filter.to,-1):''} slotProps={{inputLabel:{shrink:true}}} onChange={e=>update({to:e.target.value?civilAddDays(e.target.value,1):''})}/><TextField label="CRE" select size="small" value={filter.creId??''} onChange={e=>update({creId:e.target.value})}><MenuItem value="">All CREs</MenuItem>{operations?.employees.filter(e=>e.active&&e.role.toUpperCase()==='CRE').map(e=><MenuItem key={e.id} value={e.id}>{creName(e)}</MenuItem>)}</TextField><TextField label="Business type" select size="small" value={filter.category??''} onChange={e=>update({category:e.target.value})}><MenuItem value="">All categories</MenuItem><MenuItem value="SERVICE">Service</MenuItem><MenuItem value="CONTRACT">Contracts</MenuItem><MenuItem value="FUTURE_ADVICE">Future advice</MenuItem></TextField></div>}
  {(validation||error)&&<Alert severity="error">{validation||error}{error&&!validation&&<Button onClick={()=>setRevision(n=>n+1)}>Retry data</Button>}</Alert>}
  {!filter&&<p role="status">Loading business context…</p>}
  {filter&&!data&&!validation&&!error&&<div role="status" aria-label="Loading business aggregates"><div className="sa-growth-summary">{[0,1,2,3].map(i=><Skeleton key={i} variant="rounded" height={110}/>)}</div><Skeleton variant="rounded" height={350} sx={{mt:3}}/></div>}
  {data&&!validation&&<GrowthView data={data} insights={insightPanel}/>}
 </Box>;
}
