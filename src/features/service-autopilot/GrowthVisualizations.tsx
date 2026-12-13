import { Banknote, ChartNoAxesCombined, CirclePercent, Wallet } from 'lucide-react';
import { useTheme } from '@mui/material/styles';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { GrowthAssistantResult } from '../../../packages/service-autopilot-contracts/src/index';
import { amountLabel, commercialDistribution, growthSummary, withGrowthReturn } from './growthPresentation';

type Data=Pick<GrowthAssistantResult,'sections'|'filter'>;
export function GrowthOutcomeChart({data}:{data:Data}){
 const theme=useTheme(),cohort=data.sections.find(s=>s.key==='funnel');
 if(!cohort)return null;
 const stages=[{label:'Identified opportunities',value:cohort.metrics.identified??0},{label:'Verified outcomes',value:cohort.metrics.verifiedFulfilled??0}];
 return <section className="sa-growth-surface sa-growth-outcomes"><div className="sa-growth-section-heading"><h2>Opportunity conversion</h2><Link className="sa-growth-inline-action" to={withGrowthReturn(cohort.drilldown,data.filter)}>View records</Link></div><div className="sa-growth-stage-chart" role="img" aria-label={stages.map(s=>`${s.label}: ${s.value}`).join('; ')}><ResponsiveContainer width="100%" height={112}><BarChart data={stages} layout="vertical" margin={{left:0,right:20,top:8,bottom:0}} accessibilityLayer><XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{fontSize:11,fill:theme.palette.text.secondary}}/><YAxis type="category" dataKey="label" width={156} axisLine={false} tickLine={false} tick={{fontSize:12,fill:theme.palette.text.primary}}/><Tooltip/><Bar dataKey="value" maxBarSize={22} radius={[0,5,5,0]}>{stages.map((s,i)=><Cell key={s.label} fill={i?theme.palette.success.main:theme.palette.primary.main}/>)}</Bar></BarChart></ResponsiveContainer></div><div className="sa-growth-stage-values">{stages.map(s=><span key={s.label}><strong>{s.value}</strong> {s.label}</span>)}</div></section>;
}
export function GrowthFinancialSummary({data}:{data:Data}){
  const icons=[Wallet,Banknote,ChartNoAxesCombined,CirclePercent];
  return <section className="sa-growth-summary" aria-label="Financial executive summary">{growthSummary(data).map((item,index)=>{
    const Icon=icons[index]??Wallet;
    const content=<><span className="sa-growth-kpi-label"><Icon size={18} aria-hidden="true"/>{item.label}</span><strong>{item.key==='conversionRate'?(item.value===null?'—':`${item.value.toLocaleString('en-IN',{maximumFractionDigits:1})}%`):amountLabel(item.key,item.value)}</strong><span className="sa-growth-kpi-context">{item.context}</span>{item.pending>0&&<small>{item.pending} {index===0?'estimates pending':'amounts not recorded'}</small>}</>;
    return item.to?<Link key={item.key} className={`sa-growth-kpi sa-growth-kpi--${index}`} to={withGrowthReturn(item.to,data.filter)}>{content}</Link>:<div key={item.key} className={`sa-growth-kpi sa-growth-kpi--${index}`}>{content}</div>;
  })}</section>;
}

export default function GrowthPotentialChart({data,linkTo,height=230,title='Business potential by category',titleId='growth-potential-title'}:{data:Data;linkTo?:(to:string)=>string;height?:number;title?:string;titleId?:string}){
  const theme=useTheme(),navigate=useNavigate(),items=commercialDistribution(data);
  const link=linkTo??((to:string)=>withGrowthReturn(to,data.filter));
  const colors=[theme.palette.primary.main,theme.palette.info.main,theme.palette.secondary.main,theme.palette.success.main,theme.palette.warning.dark,theme.palette.text.secondary];
  const chart=items.filter((item):item is typeof item & {value:number}=>item.value!==null).map(item=>({...item,to:link(item.to)}));
  return <section className="sa-growth-surface sa-growth-potential" aria-labelledby={titleId}><div className="sa-growth-section-heading"><div><h2 id={titleId}>{title}</h2></div><span className="sa-growth-tag" title="Estimated value of available opportunities. Select a category to review its records.">INR</span></div>
    {chart.length>0?<div className="sa-growth-chart" role="img" aria-label={items.map(item=>`${item.label}: ${amountLabel('knownValuePaise',item.value)}, ${item.count} opportunities, ${item.pending} estimates pending`).join('; ')}><ResponsiveContainer width="100%" height={height}><BarChart data={chart} layout="vertical" margin={{top:4,right:12,bottom:0,left:0}} accessibilityLayer>
      <XAxis type="number" tickLine={false} axisLine={false} tick={{fontSize:11,fill:theme.palette.text.secondary}} tickFormatter={value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',notation:'compact',maximumFractionDigits:1}).format(Number(value)/100)}/>
      <YAxis type="category" dataKey="label" width={120} axisLine={false} tickLine={false} tick={{fontSize:12,fill:theme.palette.text.primary}}/>
      <Tooltip cursor={{fill:theme.palette.action.hover}} content={({active,payload})=>{const item=payload?.[0]?.payload as typeof chart[number]|undefined;return active&&item?<div className="sa-growth-tooltip"><strong>{item.label}</strong><span>{amountLabel('knownValuePaise',item.value)}</span><span>{item.count} opportunities · {item.pending} estimates pending</span></div>:null;}}/>
      <Bar dataKey="value" maxBarSize={22} radius={[0,5,5,0]} cursor="pointer" onClick={(entry:unknown)=>{const row=entry as {to?:string;payload?:{to?:string}};const to=row.to??row.payload?.to;if(to)navigate(to);}}>{chart.map(item=><Cell key={item.key} fill={colors[Math.max(0,items.findIndex(row=>row.key===item.key))%colors.length]}/>)}</Bar>
    </BarChart></ResponsiveContainer></div>:<p className="sa-growth-empty">{items.some(item=>item.count>0)?'Opportunity values are awaiting estimates. Open a category to review the underlying needs.':'No priced opportunities in this scope. Current records remain available below.'}</p>}
    <ul className="sa-growth-category-links" aria-label="Opportunity amounts and supporting records">{items.map(item=><li key={item.key}><Link to={link(item.to)}><span>{item.label}<small>{item.count} opportunities{item.pending>0?` · ${item.pending} estimates pending`:''}</small></span><strong>{amountLabel('knownValuePaise',item.value)}</strong></Link></li>)}</ul>
    {!items.length&&<p className="sa-growth-empty">A financial category breakdown is unavailable. Refresh business data to retry.</p>}

  </section>;
}
