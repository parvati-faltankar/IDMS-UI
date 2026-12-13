import { createHash } from 'node:crypto';
import type * as C from '@service-autopilot/contracts';
import { communication, businessDate, daysBetween, type BusinessClock } from './serviceEngine.js';
import { latestMaintenance, unresolvedComplaint } from './commercialEngine.js';

export function customerSummary(profile:C.CustomerProfile,contexts:C.CommercialContext[],opportunities:C.UnifiedOpportunity[],complaints:C.Complaint[],clock:BusinessClock,rule:C.RelationshipRule,
  extensions:C.OperationalRelationshipExtension={verifiedDueCommitments:[]}):C.CustomerOpportunitySummary{
  const customer=profile.customer;const asOf=clock.today();const signals:C.RelationshipSignal[]=[];
  const add=(code:C.RelationshipSignal['code'],sourceId:string,vehicleId:string|null,reason:string,evidence:string[])=>signals.push({id:`rel_${createHash('sha256').update(`${customer.dealerId}:${customer.id}:${code}:${sourceId}`).digest('hex').slice(0,24)}`,dealerId:customer.dealerId,outletId:customer.outletId,customerId:customer.id,vehicleId,code,sourceId,reason,evidence,current:true,businessDate:asOf,updatedAt:clock.now()});
  for(const event of extensions.noShows??[])add('NO_SHOW',event.id,event.vehicleId,'Recorded appointment no-show supports recovery review; it is not a new commercial lead.',[`appointment:${event.id}`]);
  if(extensions.futureCallbackIds?.length)add('CALLBACK_HOLD',extensions.futureCallbackIds[0]!,null,'An agreed future callback holds optional unsolicited commercial outreach.',extensions.futureCallbackIds.map(id=>`task:${id}`));
  if(extensions.fatigueInteractionIds?.length)add('CONTACT_FATIGUE',extensions.fatigueInteractionIds[0]!,null,'Synthetic conservative contact-attempt threshold reached; this is a policy, not a predictive model.',extensions.fatigueInteractionIds.map(id=>`interaction:${id}`));
  for(const opportunity of opportunities){if(opportunity.opportunityType==='FUTURE_ADVICE'&&opportunity.actionClass==='INTERNAL_ESCALATION')add('TECHNICAL_ESCALATION',opportunity.sourceId,opportunity.vehicleId,'Recorded safety concern requires internal technical review, without assuming a diagnosis.',opportunity.evidence);
    if(opportunity.opportunityType==='SERVICE'){const context=contexts.find(value=>value.vehicle.vehicle.id===opportunity.vehicleId);const first=context?.vehicle.policy?.milestones.filter(value=>value.serviceType==='FREE').sort((a,b)=>a.sequence-b.sequence)[0];
      if(first?.id===opportunity.milestoneId)add('FIRST_FREE_STAGE',opportunity.id,opportunity.vehicleId,'Vehicle is in its first free-service stage.',opportunity.evidence);
      if(opportunity.serviceType==='PAID'&&context){add('FREE_TO_PAID',opportunity.id,opportunity.vehicleId,'Vehicle is in the paid-maintenance lifecycle after verified free progression.',opportunity.evidence);
        const maintenance=latestMaintenance(context.vehicle,clock);if(maintenance?.completedAt&&daysBetween(businessDate(maintenance.completedAt,clock.timezone),asOf)>rule.inactiveAfterDays)add('LAPSED_SERVICE',maintenance.id,opportunity.vehicleId,`More than ${rule.inactiveAfterDays} days since the latest relevant verified qualifying maintenance in the records. This does not prove churn or its cause.`,[`service:${maintenance.id}`,`rule:${rule.id}:v${rule.version}`]);
      }
    }
  }
  const open=complaints.filter(value=>value.customerId===customer.id&&unresolvedComplaint(value,asOf));
  for(const complaint of open){add('UNRESOLVED_COMPLAINT',complaint.id,complaint.vehicleId,'Complaint remains unresolved or lacks verified resolution evidence.',[`complaint:${complaint.id}`]);if(complaint.severity==='safety')add('TECHNICAL_ESCALATION',complaint.id,complaint.vehicleId,'Recorded complaint contains a safety concern requiring internal verification.',[`complaint:${complaint.id}`]);}
  const repeated=new Map<string,C.Complaint[]>();for(const complaint of complaints.filter(value=>value.raisedOn<=asOf&&value.verification==='verified')){const group=repeated.get(complaint.category)??[];group.push(complaint);repeated.set(complaint.category,group);}for(const [category,records]of repeated)if(records.length>1)add('REPEATED_COMPLAINTS',records[0]!.id,null,`Multiple verified complaints in recorded category ${category}.`,records.map(value=>`complaint:${value.id}`));
  const relevant=opportunities.filter(value=>value.current);const eligible=relevant.filter(value=>value.eligibility==='ELIGIBLE'&&['OPEN','IN_PROGRESS','DEFERRED'].includes(value.lifecycle));
  if(eligible.length>1)add('MULTIPLE_OPPORTUNITIES',eligible[0]!.id,null,'Multiple independent supported business requirements may be discussed together when contact gates permit.',eligible.map(value=>`opportunity:${value.id}`));
  const contact=contexts[0]?communication(contexts[0].vehicle,asOf,clock.timezone):{state:'UNKNOWN' as const,channels:[]};
  if(contact.state!=='ALLOWED')add('CONTACT_RESTRICTION',customer.id,null,'Explicit contact permission is denied, unknown, or lacks a verified usable contact.',profile.permissions.map(value=>`permission:${value.id}`));
  const vehicleIds=contexts.map(value=>value.vehicle.vehicle.id);let priorityBand:C.CustomerOpportunitySummary['priorityBand']=null;let objective:C.CustomerOpportunitySummary['objective']='MONITOR';const priorityEvidence:string[]=[];
  if(signals.some(value=>value.code==='TECHNICAL_ESCALATION')){priorityBand=1;objective='INTERNAL_TECHNICAL_ESCALATION';priorityEvidence.push(...signals.filter(value=>value.code==='TECHNICAL_ESCALATION').flatMap(value=>value.evidence));}
  else if(extensions.verifiedDueCommitments.some(value=>value.customerId===customer.id&&value.dueOn<=asOf)){priorityBand=2;objective='DUE_COMMITMENT';priorityEvidence.push(...extensions.verifiedDueCommitments.filter(value=>value.customerId===customer.id&&value.dueOn<=asOf).map(value=>value.evidence));}
  else if(open.length){priorityBand=3;objective='COMPLAINT_RECOVERY';priorityEvidence.push(...open.map(value=>`complaint:${value.id}`));}
  else if(eligible.some(value=>['OVERDUE','DUE','EVENT_READY'].includes(value.timing))){priorityBand=4;objective='TIME_SENSITIVE_REQUIREMENT';priorityEvidence.push(...eligible.filter(value=>['OVERDUE','DUE','EVENT_READY'].includes(value.timing)).map(value=>`opportunity:${value.id}`));}
  else if(eligible.length>1){priorityBand=5;objective='CONSOLIDATED_COMMERCIAL_ENGAGEMENT';priorityEvidence.push(...eligible.map(value=>`opportunity:${value.id}`));}
  else if(eligible.some(value=>value.timing==='UPCOMING')){priorityBand=6;objective='ADVANCE_REMINDER';priorityEvidence.push(...eligible.map(value=>`opportunity:${value.id}`));}
  const purpose=objective==='DUE_COMMITMENT'?'callback':objective==='COMPLAINT_RECOVERY'?'recovery':eligible.some(value=>value.opportunityType==='SERVICE'||value.opportunityType==='FUTURE_ADVICE')?'service':'promotion';
  const selectedContact=contexts[0]?communication(contexts[0].vehicle,asOf,clock.timezone,purpose):{state:'UNKNOWN' as const,channels:[]};
  const restrictions:string[]=[];if(!vehicleIds.length)restrictions.push('NO_ACTIVE_VERIFIED_VEHICLE_OWNERSHIP');if(customer.status!=='active')restrictions.push('CUSTOMER_NOT_ACTIVE');if(selectedContact.state!=='ALLOWED')restrictions.push(`CONTACT_${purpose.toUpperCase()}_${selectedContact.state}`);
  if(open.length)restrictions.push('COMPLAINT_RECOVERY_BEFORE_OPTIONAL_PROMOTION');
  const callbackHold=!!extensions.futureCallbackIds?.length&&!['DUE_COMMITMENT','COMPLAINT_RECOVERY'].includes(objective);
  const fatigue=!!extensions.fatigueInteractionIds?.length;
  if(callbackHold)restrictions.push('FUTURE_CALLBACK_HOLD');if(fatigue)restrictions.push('SYNTHETIC_CONTACT_FATIGUE');
  const outreachAllowed=priorityBand!==null&&priorityBand!==1&&vehicleIds.length>0&&customer.status==='active'&&selectedContact.state==='ALLOWED'&&!callbackHold&&!fatigue
    &&(objective==='DUE_COMMITMENT'||objective==='COMPLAINT_RECOVERY'||eligible.some(value=>value.communication==='ALLOWED'));
  if(!outreachAllowed&&objective!=='MONITOR'&&objective!=='INTERNAL_TECHNICAL_ESCALATION')objective='INTERNAL_REVIEW';
  const counts={SERVICE:0,CONTRACT:0,FUTURE_ADVICE:0};for(const value of eligible)counts[value.opportunityType]++;
  return {dealerId:customer.dealerId,outletId:customer.outletId,customerId:customer.id,customerName:customer.displayName,assignedCreId:customer.assignedCreId,vehicleIds,opportunityIds:relevant.map(value=>value.id),eligibleCounts:counts,
    suppressed:relevant.filter(value=>['SUPPRESSED','DECLINED'].includes(value.lifecycle)).length,review:relevant.filter(value=>value.lifecycle==='REVIEW').length,monitoring:relevant.filter(value=>value.lifecycle==='MONITORING').length,
    knownValuePaise:eligible.reduce((sum,value)=>sum+(value.estimatedValuePaise??0),0),unknownValueCount:eligible.filter(value=>value.estimatedValuePaise===null).length,
    signals,priorityBand,objective,outreachAllowed,contactRestrictions:restrictions,priorityEvidence,businessDate:asOf,updatedAt:clock.now()};
}
