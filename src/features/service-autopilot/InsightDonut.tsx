import {Link,useNavigate} from 'react-router-dom';
import {Cell,Pie,PieChart,Tooltip} from 'recharts';
import {inr} from './businessPresentation';
import {segmentValueLabel,type Segment} from './resultInsights';

// Composition chart for validated aggregates. Slices and legend rows open their exact population.
export default function InsightDonut({title,segments,mode}:{title:string;segments:Segment[];mode:'value'|'count'}){
 const navigate=useNavigate();
 const data=segments.map(s=>({...s,metric:mode==='value'?s.valuePaise??0:s.count})).filter(s=>s.metric>0);
 const total=data.reduce((sum,s)=>sum+s.metric,0);
 if(!data.length)return null;
 return <figure className="sa-insight-chart" aria-label={`${title}: ${segments.map(s=>`${s.label} ${s.count}`).join(', ')}`}>
  <figcaption>{title}</figcaption>
  <div className="sa-insight-chart-body">
   <div className="sa-donut"><PieChart width={128} height={128}><Pie data={data} dataKey="metric" nameKey="label" innerRadius={42} outerRadius={62} paddingAngle={data.length>1?2:0} stroke="none" isAnimationActive={false} onClick={(entry:unknown)=>{const to=(entry as {to?:string;payload?:{to?:string}}).to??(entry as {payload?:{to?:string}}).payload?.to;if(to)navigate(to);}}>{data.map(s=><Cell key={s.key} fill={s.color} cursor={s.to?'pointer':'default'}/>)}</Pie><Tooltip formatter={(value)=>mode==='value'?inr(Number(value)):`${value} opportunities`}/></PieChart>
    <span className="sa-donut-center"><strong>{mode==='value'?compactInr(total):total}</strong><small>{mode==='value'?'value':'needs'}</small></span></div>
   <ul>{segments.map(s=>{const share=total?Math.round((mode==='value'?s.valuePaise??0:s.count)/total*100):0;const label=segmentValueLabel(s,mode);const row=<><i style={{background:s.color}}/><span>{s.label}<small>{s.count} need{s.count===1?'':'s'} · {share}%{mode==='value'?' of value':''}</small></span><strong>{label}</strong></>;return <li key={s.key}>{s.to?<Link to={s.to}>{row}</Link>:<div>{row}</div>}</li>;})}</ul>
  </div>
 </figure>;
}
export function compactInr(paise:number){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',notation:'compact',maximumFractionDigits:1}).format(paise/100);}
