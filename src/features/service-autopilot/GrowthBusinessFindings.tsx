import { ArrowRight, TrendingUp, TriangleAlert, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { GrowthDashboard } from '../../../packages/service-autopilot-contracts/src/index';
import { GROWTH_ATTENTION_POPULATIONS } from '../../../packages/service-autopilot-contracts/src/index';
import { amountLabel, commercialDistribution, withGrowthReturn } from './growthPresentation';

export default function GrowthBusinessFindings({data}:{data:GrowthDashboard}){
 const findings:{key:string;title:string;description:string;amount:string;action:string;to:string;urgent:boolean}[]=[];
 const largest=commercialDistribution(data).find(item=>item.value!==null&&item.value>0);
 if(largest)findings.push({key:largest.key,title:`${largest.label} leads your opportunity pipeline`,description:`${largest.count} opportunities to review with your team.`,amount:amountLabel('knownValuePaise',largest.value),action:`Review ${largest.label.toLowerCase()}`,to:largest.to,urgent:false});
 for(const population of GROWTH_ATTENTION_POPULATIONS){
  const section=data.sections.find(s=>s.key===population.key);
  if(section&&(section.metrics.customers??0)>0)findings.push({key:section.key,title:section.label,description:population.customerOnly?`${section.metrics.customers} customers need relationship recovery before a sales conversation.`:`${section.metrics.opportunities} opportunities across ${section.metrics.customers} customers need follow-up.`,amount:population.customerOnly?'Customer recovery':amountLabel('knownValuePaise',section.metrics.knownValuePaise??null),action:population.action,to:section.drilldown,urgent:population.urgency==='high'});
 }
 const realized=data.sections.find(s=>s.key==='realized');
 if((realized?.metrics.verifiedFulfilled??0)>0)findings.push({key:'realized',title:'Completed business in this period',description:`${realized!.metrics.verifiedFulfilled} verified outcomes. Contribution: ${amountLabel('realizedContributionPaise',realized!.metrics.realizedContributionPaise??null)}.`,amount:amountLabel('realizedRevenuePaise',realized!.metrics.realizedRevenuePaise??null),action:'Review completed business',to:realized!.drilldown,urgent:false});
 return <div className="sa-growth-business-findings"><span className="sa-growth-origin">Based on business records</span>{findings.slice(0,3).map((finding,index)=>{const Icon=finding.urgent?TriangleAlert:index===0?TrendingUp:Wallet;return <article className="sa-growth-finding" key={finding.key}><div className="sa-growth-finding-icon"><Icon size={17}/></div><div><h3>{finding.title}</h3><strong>{finding.amount}</strong><p>{finding.description}</p><Link className="sa-growth-inline-action" to={withGrowthReturn(finding.to,data.filter)}>{finding.action}<ArrowRight size={14}/></Link></div></article>;})}{!findings.length&&<p className="sa-growth-empty">No priorities found for this selection. Choose another CRE or reporting period.</p>}</div>;
}
