import type { BusinessQuery, BusinessRow, CommercialCustomerDetail, Customer360, CustomerOpportunitySummary, UnifiedOpportunity, ContractProduct } from '../../../packages/service-autopilot-contracts/src/index';
import { queryBusiness } from './api/businessClient';
import { displayDate } from './WorkspacePresentation';

export const customerName=(name:string)=>name.replace(/^Synthetic\s+/i,'').replace(/\s+\d{6}$/,'').trim()||'Customer';
export const contactLabel=(value:string|null|undefined)=>!value?'Contact unavailable':/DEMO|TEST|SYNTHETIC/i.test(value)?'Demo contact · not callable':value;
export const inr=(value:number|null)=>value===null?'Unavailable':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value/100);
export const cleanBusinessText=(value:string)=>value.replace(/\(fictional\)/gi,'').replace(/\b(demonstration|synthetic)\b/gi,'').replace(/\s+/g,' ').trim();
export function opportunityName(opportunity:UnifiedOpportunity):string {
  if(opportunity.opportunityType==='SERVICE')return /^F\d+$/i.test(opportunity.milestoneLabel)?`Free service ${opportunity.milestoneLabel.slice(1)}`:cleanBusinessText(opportunity.milestoneLabel);
  return cleanBusinessText(opportunity.title).replace(/^Reassess recorded (?:recorded )?/i,'Reassess ').replace(/\badvice$/i,'').trim();
}
export function opportunityView(opportunity:UnifiedOpportunity,date:string,products:Pick<ContractProduct,'id'|'version'|'recoveryEnabled'|'recoveryDays'>[]=[],source?:CommercialCustomerDetail) {
  const days=opportunity.dueDate?Math.round((Date.parse(opportunity.dueDate)-Date.parse(date))/86400000):null;
  const internal=opportunity.actionClass==='INTERNAL_ESCALATION';
  const urgency=internal?'Technical review':opportunity.timing==='OVERDUE'?'Overdue':opportunity.timing==='DUE'?'Due now':opportunity.timing==='UPCOMING'?'Upcoming':opportunity.timing==='EVENT_READY'?'Ready to reassess':opportunity.eligibility==='REVIEW_REQUIRED'?'Needs review':'Monitor';
  let reason=internal?'A recorded technical concern requires internal reassessment.':opportunity.opportunityType==='SERVICE'?`${opportunityName(opportunity)}${days!==null?days<0?` is ${-days} days past its due date.`:days===0?' is due today.':` is due in ${days} days.`:' requires a mileage or due-date review.'}`:opportunity.subtype==='RENEWAL'?`Coverage expires ${displayDate(opportunity.dueDate)}.`:opportunity.subtype==='RECOVERY'?`Coverage expired ${displayDate(opportunity.dueDate)}; review recovery eligibility.`:opportunity.opportunityType==='FUTURE_ADVICE'?'Previously recorded advice is ready for reassessment.':'Review the available protection window.';
  let deadline=opportunity.dueDate?displayDate(opportunity.dueDate):'Date unavailable';
  if(opportunity.opportunityType==='CONTRACT'&&opportunity.subtype==='RECOVERY'){
    deadline='Window unavailable';
    const product=products.find(value=>value.id===opportunity.productId&&value.version===opportunity.productVersion);
    if(product?.recoveryEnabled&&opportunity.dueDate){const end=new Date(Date.parse(opportunity.dueDate+'T00:00:00Z')+product.recoveryDays*86400000).toISOString().slice(0,10);const remaining=Math.round((Date.parse(end)-Date.parse(date))/86400000);deadline=displayDate(end);reason=remaining>=0?`Recovery window closes in ${remaining} days (${deadline}).`:`Recovery window closed ${deadline}.`;}
  }
  let title=opportunityName(opportunity);
  if(opportunity.opportunityType==='FUTURE_ADVICE'&&source){const advice=source.advice.find(item=>item.id===opportunity.sourceId&&item.vehicleId===opportunity.vehicleId);if(advice){title=`${cleanBusinessText(advice.component)} reassessment`;reason=`Recorded advice: ${cleanBusinessText(advice.recommendation)}. ${internal?'Internal technical review is required.':'Reassess before proposing work.'}`;}}
  const complaint=source?.complaints.find(item=>item.status!=='RESOLVED'&&(!item.vehicleId||item.vehicleId===opportunity.vehicleId));
  if(complaint&&!internal&&source?.summary?.objective==='COMPLAINT_RECOVERY'){title='Complaint follow-up';reason=cleanBusinessText(complaint.description);}
  if(opportunity.opportunityType==='SERVICE'&&opportunity.dueKm!==null)reason+=` Due condition: ${opportunity.dueKm.toLocaleString('en-IN')} km.`;
  const permission=opportunity.communication==='DENIED'?'Do not contact':opportunity.communication==='UNKNOWN'?'Permission unconfirmed':'Purpose-specific permission';
  const status=({OPEN:'Open',MONITORING:'Monitoring',REVIEW:'Needs review',SUPPRESSED:'On hold',DECLINED:'Declined',COMPLETED:'Completed',DEFERRED:'Deferred',IN_PROGRESS:'In progress'} as Record<string,string>)[opportunity.lifecycle]??'Review status';
  const action=internal?'Internal review':opportunity.communication!=='ALLOWED'?'Review restriction':opportunity.eligibility!=='ELIGIBLE'?'Review evidence':'Prepare engagement';
  return {title,reason,urgency,deadline,permission,status,action,internal,value:inr(opportunity.estimatedValuePaise)};
}
export function recommendationSelection(data:Customer360,opportunityId:string|null,vehicleId:string|null):string[]{
  return opportunityId&&vehicleId&&data.selectedVehicleId===vehicleId&&data.opportunities.some(o=>o.id===opportunityId&&o.customerId===data.customer.id&&o.vehicleId===vehicleId)?[opportunityId]:[];
}
export function primaryOpportunity(rows:BusinessRow[],summary?:CustomerOpportunitySummary|null):BusinessRow|undefined {
  const current=rows.filter(row=>row.opportunity);
  const technical=summary?.signals.find(signal=>signal.code==='TECHNICAL_ESCALATION');
  return current.find(row=>row.opportunity?.actionClass==='INTERNAL_ESCALATION'&&(!technical?.vehicleId||row.vehicleId===technical.vehicleId))??current[0];
}
// Preserve the entire query when enriching a grouped row. Never replace its OR/AND clauses.
export async function customerEvidence(ids:string[],query:Partial<BusinessQuery>,signal:AbortSignal):Promise<Record<string,BusinessRow[]>> {
  const result:Record<string,BusinessRow[]>={};let cursor=0;
  await Promise.all(Array.from({length:Math.min(4,ids.length)},async()=>{while(cursor<ids.length){const id=ids[cursor++];const rows:BusinessRow[]=[];let page=1;
    do {const data=await queryBusiness({...query,granularity:'opportunities',filters:{...query.filters,customerId:id},page,pageSize:100},signal);rows.push(...data.rows);if(page*data.pageSize>=data.totalRows)break;page++;}while(!signal.aborted);
    if(!signal.aborted)result[id]=rows;
  }}));return result;
}
