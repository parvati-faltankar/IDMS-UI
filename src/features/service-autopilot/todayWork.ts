import type {BusinessRow,CommercialCustomerDetail,CustomerOpportunitySummary,FollowUpTask} from '../../../packages/service-autopilot-contracts/src/index';
import {cleanBusinessText,opportunityView,primaryOpportunity} from './businessPresentation';
import {displayDate} from './WorkspacePresentation';
import {engagementLink} from './queueNavigation';
import type {ProductWindow} from './useBusinessEvidence';
export function todayWorkItem(customer:CustomerOpportunitySummary,rows:BusinessRow[],source:CommercialCustomerDetail|undefined,products:ProductWindow[],date:string,tasks:FollowUpTask[],index:number){
 const task=customer.objective==='DUE_COMMITMENT'?tasks.find(t=>t.customerId===customer.customerId&&t.status==='OPEN'):undefined;
 const complaintReview=customer.objective==='COMPLAINT_RECOVERY';
 const commitmentReview=customer.objective==='DUE_COMMITMENT';
 const complaint=complaintReview?source?.complaints.find(c=>c.status!=='RESOLVED'||c.resolutionVerification!=='verified'):undefined;
 const contextVehicle=task?.vehicleId??complaint?.vehicleId;
 const row=contextVehicle?rows.find(r=>r.vehicleId===contextVehicle&&!!task?.opportunityIds.includes(r.opportunity?.id??''))??rows.find(r=>r.vehicleId===contextVehicle):primaryOpportunity(rows,customer);
 const opportunity=row?.opportunity;
 let view=opportunity?opportunityView(opportunity,date,products,source):null;
 if(view?.reason==='Review the available protection window.')view={...view,reason:opportunity?.eligibility==='ELIGIBLE'?'Enrolment eligibility recorded; review the applicable terms.':'Confirm the vehicle and product eligibility before engagement.'};
 if(complaintReview)view={title:'Complaint recovery',reason:complaint?cleanBusinessText(complaint.description):'Review the recorded complaint before optional outreach.',urgency:'Recovery first',action:'Review complaint',deadline:displayDate(complaint?.resolutionTarget),permission:'Review recovery permission',status:'Open',internal:false,value:'Unavailable'};
 if(commitmentReview&&!task)view={title:'Agreed commitment',reason:'Review the due commitment before optional outreach.',urgency:'Commitment due',action:'Review commitment',deadline:'Review in workspace',permission:'Review commitment permission',status:'Open',internal:true,value:'Unavailable'};
 if(task)view={title:task.type==='CALLBACK'?'Agreed callback':'Internal review task',reason:task.commitmentEvidence,urgency:'Commitment due',action:task.type==='CALLBACK'?'Review callback':'Internal review',deadline:displayDate(task.dueAt,true),permission:task.type==='CALLBACK'?'Review callback permission':'Internal action',status:'Open',internal:task.type!=='CALLBACK',value:'Unavailable'};
 const evidenceReason=view?.reason??'';
 if(view)view={...view,reason:view.reason.replace(/ Due condition: [^.]+\./,'')};
 const vehicleId=commitmentReview?task?.vehicleId??null:complaintReview?complaint?.vehicleId??null:row?.vehicleId??null;
 const to=commitmentReview||complaintReview?engagementLink(customer.customerId,vehicleId,'/service-autopilot/today',index,undefined,complaintReview||!task||task.type==='INTERNAL_REVIEW'):row&&opportunity?engagementLink(customer.customerId,row.vehicleId,'/service-autopilot/today',index,opportunity.id,opportunity.actionClass==='INTERNAL_ESCALATION'):null;
 return {customer,row,view,evidenceReason,vehicleCaption:vehicleId?row?.registration??'Vehicle details in workspace':commitmentReview?'Customer commitment':complaintReview?'Customer complaint':row?.registration??'Confirming vehicle…',to};
}
