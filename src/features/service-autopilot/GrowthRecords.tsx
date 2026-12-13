import { useEffect, useState } from 'react';
import { Alert, Box, Button } from '@mui/material';
import { Link, useSearchParams } from 'react-router-dom';
import { growthRequest, isObject } from './api/growthClient';
import type { GrowthFilter } from '../../../packages/service-autopilot-contracts/src/index';
import { amountLabel, growthHref, withGrowthReturn } from './growthPresentation';
import { businessLabel, displayDate, EvidenceFields } from './WorkspacePresentation';
import { customerName } from './businessPresentation';

interface Records {kind:'funnel'|'conversions';filter:GrowthFilter;total:number;page:number;pageSize:number;items:{id:string;to:string;customerName?:string;registration?:string|null;facts:Record<string,unknown>}[];metrics:Record<string,unknown>}
const guard=(v:unknown):v is Records=>isObject(v)&&['funnel','conversions'].includes(String(v.kind))&&isObject(v.filter)&&typeof v.filter.from==='string'&&typeof v.filter.to==='string'&&Number.isSafeInteger(v.total)&&Number.isSafeInteger(v.page)&&Number.isSafeInteger(v.pageSize)&&isObject(v.metrics)&&Array.isArray(v.items)&&v.items.every(i=>isObject(i)&&typeof i.id==='string'&&typeof i.to==='string'&&/^\/service-autopilot\/customers\/[A-Za-z0-9_.:%-]+\?vehicleId=[A-Za-z0-9_.:%-]+$/.test(i.to)&&isObject(i.facts)&&(i.customerName===undefined||typeof i.customerName==='string')&&(i.registration===undefined||i.registration===null||typeof i.registration==='string'));
export default function GrowthRecords(){
 const [params,setParams]=useSearchParams(),[loaded,setLoaded]=useState<{key:string;data:Records}|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 const query=new URLSearchParams();for(const key of ['from','to','creId','category','kind','page','pageSize'])if(params.has(key))query.set(key,params.get(key)!);
 const identity=query.toString(),data=loaded?.key===identity?loaded.data:null;
 const filter:GrowthFilter={from:params.get('from')??'',to:params.get('to')??'',...params.get('creId')?{creId:params.get('creId')!}:{},...params.get('category')?{category:params.get('category') as GrowthFilter['category']}:{}};
 useEffect(()=>{const c=new AbortController();setLoaded(null);setError('');void growthRequest(`/growth/records?${identity}`,guard,undefined,c.signal).then(data=>{if(!c.signal.aborted)setLoaded({key:identity,data});}).catch((error:unknown)=>{if(!c.signal.aborted)setError(error instanceof Error?error.message:'Records unavailable');});return()=>c.abort();},[identity,revision]);
 function page(value:number){const next=new URLSearchParams(params);next.set('page',String(value));setParams(next);}
 return <Box className="sa-workspace sa-page sa-growth-workspace"><header className="sa-growth-header"><div><h1>{params.get('kind')==='conversions'?'Verified financial outcomes':'Opportunity conversion cohort'}</h1><p>Supporting records for your selected Growth scope</p></div><Link className="sa-growth-inline-action" to={growthHref(filter)}>Back to Growth Intelligence</Link></header>
  {error&&<Alert severity="error">{error}<Button onClick={()=>setRevision(n=>n+1)}>Retry</Button></Alert>}{!data&&!error&&<p role="status">Loading supporting records…</p>}
  {data&&<><p>{data.total} distinct records · Page {data.page} · {displayDate(data.filter.from)} to {displayDate(data.filter.to)} (exclusive)</p>{data.kind==='funnel'&&<p className="sa-growth-footnote">Stages overlap. Only service and advice opportunities form the booking denominator.</p>}<details><summary>Reconciled report metrics</summary><EvidenceFields value={data.metrics}/></details>
   {!data.items.length&&<p className="sa-growth-empty">No matching {data.kind==='conversions'?'verified outcomes':'identified opportunities'} in this period.</p>}
   {data.items.map(item=><article className="sa-growth-record" key={item.id}><h2>{item.customerName?customerName(item.customerName):'Customer record'}</h2><p>{item.registration??'Registration not recorded'}</p>{data.kind==='conversions'?<><p>Verified revenue: <strong>{amountLabel('realizedRevenuePaise',typeof item.facts.revenuePaise==='number'?item.facts.revenuePaise:null)}</strong> · Contribution: <strong>{amountLabel('realizedContributionPaise',typeof item.facts.contributionPaise==='number'?item.facts.contributionPaise:null)}</strong></p><p>Fulfilled {displayDate(typeof item.facts.fulfilledAt==='string'?item.facts.fulfilledAt:null,true)}</p></>:<p>{['contacted','accepted','booked','verifiedFulfilled'].map(key=>`${businessLabel(key)}: ${item.facts[key]?'Yes':'No'}`).join(' · ')}</p>}<Link className="sa-growth-inline-action" to={withGrowthReturn(item.to,data.filter)}>Open customer engagement</Link><details><summary>View source evidence</summary><EvidenceFields value={item.facts}/></details></article>)}
   <div className="sa-growth-ai-actions"><Button disabled={data.page<=1} onClick={()=>page(data.page-1)}>Previous</Button><Button disabled={data.page*data.pageSize>=data.total} onClick={()=>page(data.page+1)}>Next</Button></div>
  </>}
 </Box>;
}
