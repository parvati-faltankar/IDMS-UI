import {Link} from 'react-router-dom';
import {ResponsiveContainer,BarChart,Bar,XAxis,YAxis,Tooltip,Cell,LabelList} from 'recharts';
import {ArrowUpRight} from 'lucide-react';
export type DistributionItem={key:string;name:string;value:number;to?:string};
export default function OpportunityDistribution({items}:{items:DistributionItem[]}){
 const populated=items.some(item=>item.value>0);
 return <figure className="sa-opportunity-chart" aria-label="Opportunity distribution">
  {populated?<ResponsiveContainer width="100%" minWidth={0} height={140}><BarChart data={items} layout="vertical" margin={{top:8,bottom:0,left:0,right:34}} barCategoryGap="24%"><XAxis type="number" allowDecimals={false} tick={{fontSize:12}} axisLine={false} tickLine={false}/><YAxis type="category" dataKey="name" width={74} tick={{fontSize:12,fill:'var(--color-text)'}} axisLine={false} tickLine={false}/><Tooltip cursor={{fill:'var(--color-surface-subtle)'}}/><Bar dataKey="value" name="Opportunities" radius={[0,4,4,0]} maxBarSize={18}>{items.map((item,i)=><Cell key={item.key} fill={['var(--color-primary)','#5c7ec4','#38917b'][i%3]}/>)}<LabelList dataKey="value" position="right" style={{fontSize:12,fill:'var(--color-text)'}}/></Bar></BarChart></ResponsiveContainer>:<p className="sa-quiet-empty">No current opportunities in this view.</p>}
  <figcaption>{items.filter(item=>item.to&&item.value>0).map(item=><Link key={item.key} to={item.to!}>{item.name}<ArrowUpRight size={12}/></Link>)}</figcaption>
 </figure>;
}
