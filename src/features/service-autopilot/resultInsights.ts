import {useEffect,useState} from 'react';
import type {AiProposal,BusinessQuery} from '../../../packages/service-autopilot-contracts/src/index';
import {queryBusiness} from './api/businessClient';
import {inr} from './businessPresentation';
type QueryResult=AiProposal['queryResults'][number];
const num=(totals:Record<string,number|string>,key:string)=>typeof totals[key]==='number'?totals[key] as number:null;

// Prefer the first populated result; an empty narrower check should not hide the answer's actual population.
export function bestResultIndex(results:readonly QueryResult[]):number{
 const index=results.findIndex(r=>(num(r.totals,'opportunities')??0)>0||(num(r.totals,'customers')??0)>0);
 return index<0?0:index;
}
export function resultIsEmpty(result:QueryResult){return (num(result.totals,'opportunities')??0)===0&&(num(result.totals,'customers')??0)===0;}

// One readable takeaway; the complete explanation stays available in the expanded evidence view.
export function insightHeadline(text:string,max=170):string{
 const clean=text.replace(/\s+/g,' ').trim();if(!clean)return '';
 const first=clean.split(/(?<=[.!?।])\s+/)[0]??clean;
 if(first.length<=max)return first;
 const cut=first.slice(0,max),space=cut.lastIndexOf(' ');
 return `${(space>max*.6?cut.slice(0,space):cut).replace(/[,;:]$/,'')}…`;
}

// Value tiles from authoritative full-population totals only.
export function insightTiles(result:QueryResult){
 const customers=num(result.totals,'customers'),opportunities=num(result.totals,'opportunities'),known=num(result.totals,'knownValuePaise'),unknown=num(result.totals,'unknownValueCount')??0;
 const priced=opportunities===null?0:Math.max(0,opportunities-unknown);
 const value=!opportunities?'—':known===null||(known===0&&unknown>0)?'Estimate pending':inr(known);
 const tiles=[
  {key:'value',label:'Expected revenue',value,context:opportunities&&unknown>0?`${unknown} estimate${unknown===1?'':'s'} pending`:opportunities?'Estimated, not realized':''},
  {key:'customers',label:'Customers',value:customers===null?'—':String(customers),context:''},
  {key:'opportunities',label:'Opportunities',value:opportunities===null?'—':String(opportunities),context:''},
 ];
 if(known!==null&&known>0&&priced>0)tiles.push({key:'average',label:'Avg. per opportunity',value:inr(Math.round(known/priced)),context:`Across ${priced} priced`});
 return tiles;
}

export type Segment={key:string;label:string;count:number;valuePaise:number|null;unknown?:number;to?:string;color:string};
type Part={key:string;opportunities:number;knownValuePaise:number;unknownValueCount:number};
export const TIMINGS=[{key:'OVERDUE',label:'Overdue',color:'#d9480f'},{key:'DUE',label:'Due now',color:'#1d2a6b'},{key:'UPCOMING',label:'Upcoming',color:'#5c7ec4'}] as const;
const mentions=(filters:BusinessQuery['filters'],key:keyof BusinessQuery['filters'])=>filters[key]!==undefined;
export function timingBreakdownSupported(query:BusinessQuery){
 return !query.history&&!query.relativeRange&&![query.filters,...(query.any??[]),...(query.requires??[])].some(f=>mentions(f,'timing'));
}
// Partition by opportunity timing; "Later or review" is the authoritative remainder, never a guessed split.
export function timingSegments(total:{opportunities:number;knownValuePaise:number|null;unknownValueCount?:number},parts:Part[],destination:(timing:string)=>string):Segment[]{
 const segments:Segment[]=TIMINGS.map(t=>{const p=parts.find(x=>x.key===t.key);return {key:t.key,label:t.label,color:t.color,count:p?.opportunities??0,valuePaise:p?p.knownValuePaise:null,unknown:p?.unknownValueCount??0,to:destination(t.key)};});
 const count=Math.max(0,total.opportunities-segments.reduce((s,x)=>s+x.count,0));
 const value=total.knownValuePaise===null?null:Math.max(0,total.knownValuePaise-segments.reduce((s,x)=>s+(x.valuePaise??0),0));
 const unknown=Math.max(0,(total.unknownValueCount??0)-segments.reduce((s,x)=>s+(x.unknown??0),0));
 if(count>0)segments.push({key:'OTHER',label:'Later or review',color:'#a3aec2',count,valuePaise:value,unknown});
 return segments.filter(s=>s.count>0);
}

export function useTimingBreakdown(result:QueryResult|undefined,identity:string,enabled:boolean){
 const [state,setState]=useState<{key:string;parts?:Part[];error?:boolean}>({key:''});
 useEffect(()=>{const c=new AbortController();
  if(!enabled||!result||!timingBreakdownSupported(result.query)||resultIsEmpty(result))return()=>c.abort();
  setState({key:identity});
  void Promise.all(TIMINGS.map(t=>queryBusiness({...result.query,filters:{...result.query.filters,timing:t.key},page:1,pageSize:1},c.signal).then(r=>({key:t.key,opportunities:r.totals.opportunities,knownValuePaise:r.totals.knownValuePaise,unknownValueCount:r.totals.unknownValueCount}))))
   .then(parts=>{if(!c.signal.aborted)setState({key:identity,parts});}).catch(()=>{if(!c.signal.aborted)setState({key:identity,error:true});});
  return()=>c.abort();
 },[identity,enabled]);
 return state.key===identity?state:{key:identity};
}

// Value composition only when at least two segments carry known value; otherwise compare need counts.
export function segmentMode(segments:Segment[]):'value'|'count'{return segments.filter(s=>(s.valuePaise??0)>0).length>=2?'value':'count';}
export function segmentValueLabel(segment:Segment,mode:'value'|'count'):string{
 if(segment.valuePaise===null)return mode==='count'?String(segment.count):'Estimate pending';
 if(segment.valuePaise===0&&(segment.unknown??0)>0)return 'Estimate pending';
 return inr(segment.valuePaise);
}
// Compact comparison of the assistant's validated result populations.
export function resultComparison(results:readonly QueryResult[]){
 return results.map((r,index)=>({index,opportunities:num(r.totals,'opportunities')??0,customers:num(r.totals,'customers')??0,knownValuePaise:num(r.totals,'knownValuePaise'),unknown:num(r.totals,'unknownValueCount')??0}));
}
