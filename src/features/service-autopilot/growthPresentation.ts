import type { GrowthDashboard, GrowthFilter } from '../../../packages/service-autopilot-contracts/src/index';
import { civilAddDays } from './api/engagementClient';

export const growthHref=(filter:GrowthFilter)=>`/service-autopilot/growth?${new URLSearchParams({...filter})}`;
export function growthReturn(value:string|null):string|null {
  if(!value||value.length>1500||!/^\/service-autopilot\/growth\?[^#<>\\]*$/.test(value))return null;
  return value;
}
export function withGrowthReturn(to:string,filter:GrowthFilter):string {
  const [path,search='']=to.split('?');
  const params=new URLSearchParams(search);params.set('growthReturn',growthHref(filter));
  return `${path}?${params}`;
}
export function readGrowthFilter(params:URLSearchParams,businessDate:string):GrowthFilter {
  return {from:params.get('from')??businessDate.slice(0,7)+'-01',to:params.get('to')??civilAddDays(businessDate,1),
    ...params.get('creId')?{creId:params.get('creId')!}:{},
    ...params.get('category')?{category:params.get('category') as GrowthFilter['category']}:{}};
}
const validDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
export function growthRangeError(filter:GrowthFilter,businessDate:string):string {
  if(!validDate(filter.from)||!validDate(filter.to))return 'Choose valid reporting dates.';
  if(filter.from>=filter.to)return 'The end date must be on or after the start date.';
  if((Date.parse(filter.to)-Date.parse(filter.from))/86400000>366)return 'Choose a reporting period of 366 days or less.';
  if(filter.to>civilAddDays(businessDate,1))return 'The reporting period cannot extend beyond the business date.';
  if(filter.category&&!['SERVICE','CONTRACT','FUTURE_ADVICE'].includes(filter.category))return 'Choose a supported business category.';
  return '';
}
export function amountLabel(key:string,value:number|null):string {
  if(value===null)return key==='potentialRevenuePaise'||key==='knownValuePaise'?'Estimate pending':'Not recorded';
  return key.endsWith('Paise')?new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(value/100):new Intl.NumberFormat('en-IN').format(value);
}
export function growthSummary(data:Pick<GrowthDashboard,'sections'>){
  const executive=data.sections.find(s=>s.key==='executive'),realized=data.sections.find(s=>s.key==='realized'),cohort=data.sections.find(s=>s.key==='funnel');
  const denominator=cohort?.metrics.identified??0,numerator=cohort?.metrics.verifiedFulfilled??null;
  const rate=denominator>0&&numerator!==null?numerator/denominator*100:null;
  return [
    {key:'potentialRevenuePaise',label:'Business potential',value:executive?.metrics.potentialRevenuePaise??null,to:executive?.drilldown,context:'Available opportunities',pending:executive?.metrics.unknownEstimates??0},
    {key:'realizedRevenuePaise',label:'Revenue',value:realized?.metrics.realizedRevenuePaise??null,to:realized?.drilldown,context:'Completed business in this period',pending:realized?.metrics.unknownRevenueCount??0},
    {key:'realizedContributionPaise',label:'Contribution',value:realized?.metrics.realizedContributionPaise??null,to:realized?.drilldown,context:'Contribution from completed business',pending:realized?.metrics.unknownContributionCount??0},
    {key:'conversionRate',label:'Conversion rate',value:rate,to:cohort?.drilldown,context:denominator?`${numerator??'Not recorded'} of ${denominator} opportunities completed`:'No opportunities identified in this period',pending:0},
  ];
}
export function commercialDistribution(data:Pick<GrowthDashboard,'sections'>){
  return data.sections.filter(s=>s.key.startsWith('potential_')).map(s=>({key:s.key,label:s.label,value:s.metrics.knownValuePaise??null,count:s.metrics.opportunities??0,pending:s.metrics.unknownEstimates??0,to:s.drilldown})).sort((a,b)=>(b.value??-1)-(a.value??-1));
}
