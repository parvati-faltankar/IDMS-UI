import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Skeleton} from '@mui/material';
import {ArrowUpRight,MessageSquareText,TriangleAlert} from 'lucide-react';
import type {GrowthDashboard,GrowthFilter} from '../../../packages/service-autopilot-contracts/src/index';
import {GROWTH_ATTENTION_POPULATIONS} from '../../../packages/service-autopilot-contracts/src/index';
import {loadGrowth} from './api/growthClient';
import {commercialDistribution,growthHref} from './growthPresentation';
import {inr} from './businessPresentation';
import {compactInr} from './InsightDonut';

// Live business snapshot beside the expanded conversation. Values are authoritative Growth aggregates;
// selecting an item asks the assistant, keeping the CRE inside the conversation.
export function railQuestion(label:string){return `Show my ${label.toLowerCase()} opportunities and where the value is`;}
export default function AssistantContextRail({filter,scopeLabel,onAsk,disabled}:{filter:GrowthFilter;scopeLabel:string;onAsk:(question:string)=>void;disabled:boolean}){
 const key=JSON.stringify(filter),[state,setState]=useState<{key:string;data?:GrowthDashboard;error?:boolean}>({key:''});
 useEffect(()=>{const c=new AbortController();setState({key});void loadGrowth(filter,c.signal).then(data=>{if(!c.signal.aborted)setState({key,data});}).catch(()=>{if(!c.signal.aborted)setState({key,error:true});});return()=>c.abort();},[key]);
 const data=state.key===key?state.data:undefined,error=state.key===key&&state.error;
 const executive=data?.sections.find(s=>s.key==='executive');
 const mix=data?commercialDistribution(data):[],max=Math.max(1,...mix.map(m=>m.value??0));
 const attention=data?GROWTH_ATTENTION_POPULATIONS.flatMap(p=>{const s=data.sections.find(x=>x.key===p.key);return s&&(s.metrics.customers??0)>0?[{key:s.key,label:s.label,customers:s.metrics.customers??0,high:p.urgency==='high'}]:[];}):[];
 const potential=executive?.metrics.potentialRevenuePaise??null;
 return <aside className="sa-context-rail" aria-label="Business snapshot">
  <header><strong>Business snapshot</strong><span>{scopeLabel}</span></header>
  {error&&<p className="sa-quiet-empty">Snapshot unavailable. The conversation still works.</p>}
  {!data&&!error&&<div role="status" aria-label="Loading business snapshot"><Skeleton height={64}/><Skeleton height={28}/><Skeleton height={28}/><Skeleton height={28}/></div>}
  {data&&<>
   <div className="sa-rail-hero"><span>Known business potential</span><strong>{potential===null?'Estimate pending':inr(potential)}</strong><small>{executive?.metrics.actionableRequirements??0} eligible opportunities · {executive?.metrics.uniqueCustomers??0} customers</small></div>
   <section><h3>Where the value is</h3><ul className="sa-rail-mix">{mix.map(item=><li key={item.key}><button type="button" disabled={disabled} onClick={()=>onAsk(railQuestion(item.label))} title={`Ask about ${item.label}`}>
    <span className="sa-rail-mix-label">{item.label}<small>{item.count} needs</small></span><strong>{item.value===null?'Pending':compactInr(item.value)}</strong>
    <span className="sa-rail-bar"><i style={{width:`${Math.max(2,Math.round((item.value??0)/max*100))}%`}}/></span></button></li>)}</ul></section>
   {attention.length>0&&<section><h3>Needs attention</h3><ul className="sa-rail-attention">{attention.map(item=><li key={item.key}><button type="button" disabled={disabled} onClick={()=>onAsk(`Which customers are in ${item.label.toLowerCase()} and what should I do first?`)}><TriangleAlert size={14} className={item.high?'sa-rail-high':''}/><span>{item.label}</span><strong>{item.customers}</strong><MessageSquareText size={13}/></button></li>)}</ul></section>}
   <Link className="sa-rail-link" to={growthHref(filter)}>Open Growth Intelligence<ArrowUpRight size={13}/></Link>
  </>}
 </aside>;
}
