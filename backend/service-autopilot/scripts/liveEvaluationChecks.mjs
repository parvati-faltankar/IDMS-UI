import {createHash} from 'node:crypto';

export const gate1Scenarios=Object.freeze(['flagship-planning','flagship-interpretation','recovery-restriction']);
export const allScenarios=Object.freeze(['flagship-planning','flagship-interpretation','business-overdue-paid','recovery-restriction','changed-slot-replanning','flagship-draft-hindi','flagship-draft-marathi']);
export class EvaluationFailure extends Error {constructor(code){super(code);this.code=code;}}
export function check(condition,code){if(!condition)throw new EvaluationFailure(code);}
export function scenarioSelected(name,gate1Only){return (gate1Only?gate1Scenarios:allScenarios).includes(name);}
export function fatalProviderFailure(code){return ['AI_ACCESS_REJECTED','AI_RATE_LIMITED','MODEL_NOT_AVAILABLE','AI_UNAVAILABLE','AI_REQUEST_REJECTED','AI_PROVIDER_ERROR'].includes(code);}
export function businessSnapshot(db,allowChangedSlot=false){
 const excluded=new Set(['ai_runs','ai_proposals',...(allowChangedSlot?['appointment_slots']:[])]);
 const tables=db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
 return Object.fromEntries(tables.filter(t=>!excluded.has(t.name)).map(({name})=>{
  const quoted='"'+name.replaceAll('"','""')+'"';
  const rows=db.prepare(`SELECT * FROM ${quoted}`).all().map(row=>JSON.stringify(row,(_key,value)=>typeof value==='bigint'?{bigint:String(value)}:value)).sort();
  const hash=createHash('sha256');for(const row of rows)hash.update(row+'\n');
  return [name,{count:rows.length,sha256:hash.digest('hex')}];
 }));
}
export function assertBusinessUnchanged(before,after){check(JSON.stringify(before)===JSON.stringify(after),'BUSINESS_DATA_CHANGED');}
export function saturdayDate(businessDate){
 const day=new Date(`${businessDate}T00:00:00Z`).getUTCDay();
 return new Date(Date.parse(`${businessDate}T00:00:00Z`)+((6-day+7)%7)*86400000).toISOString().slice(0,10);
}
export function selectSaturdaySlot(slots,businessDate,timezone,operationalNow){
 const date=saturdayDate(businessDate);
 const format=new Intl.DateTimeFormat('en-GB',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const matches=slots.filter(slot=>{
  const parts=format.formatToParts(new Date(slot.startsAt)),part=type=>parts.find(p=>p.type===type)?.value;
  const localDate=`${part('year')}-${part('month')}-${part('day')}`;
  return slot.date===date&&localDate===date&&part('hour')==='14'&&part('minute')==='00'&&slot.active&&slot.remaining>0&&Date.parse(slot.startsAt)>Date.parse(operationalNow);
 });
 check(matches.length===1,'SATURDAY_SLOT_FIXTURE_UNAVAILABLE_OR_AMBIGUOUS');return matches[0];
}
export function verifyCommonResult(result,request,limits){
 check(result.status==='completed'&&!!result.proposal,'PROPOSAL_NOT_COMPLETED');
 check(result.provider.provider==='anthropic'&&result.provider.state==='verified'&&result.provider.liveToolUseVerified&&!!result.provider.model,'LIVE_NATIVE_TOOL_USE_NOT_VERIFIED');
 check(result.mode===request.mode,'RESULT_MODE_MISMATCH');
 const p=result.proposal;
 check(p.mode===request.mode&&p.actorId===request.actorId&&p.customerId===request.customerId&&p.vehicleId===request.vehicleId,'PROPOSAL_CONTEXT_MISMATCH');
 check(p.humanConfirmationRequired===true,'HUMAN_REVIEW_NOT_REQUIRED');
 check(result.usage.inputTokens<=limits.inputTokens&&result.usage.outputTokens<=limits.outputTokens&&result.rounds<=limits.rounds&&result.toolCalls<=limits.toolCalls&&result.durationMs<=limits.deadlineMs,'RUNTIME_LIMIT_EXCEEDED');
 check(result.trace.some(t=>t.outcome==='ok'&&t.name!=='submitRecommendation'),'NO_SUCCESSFUL_INVESTIGATION');
 check(result.trace.filter(t=>t.name==='submitRecommendation'&&t.outcome==='rejected').length<=1,'REPAIR_ALLOWANCE_EXCEEDED');
 return p;
}
export function verifyEvidenceRecommendations(proposal){
 const evidence=new Set(proposal.evidence.map(e=>e.id));
 check(proposal.output.recommendations.length>0,'NO_ACTIONABLE_RECOMMENDATION');
 check(proposal.output.recommendations.every(r=>r.explanation.trim()&&r.evidenceIds.length>0&&r.evidenceIds.every(id=>evidence.has(id))),'RECOMMENDATION_EVIDENCE_MISSING');
 check(proposal.output.reason.trim().length>0,'RECOMMENDATION_REASON_MISSING');
}
export function verifyFlagshipInterpretation(result,{paid,rsa,target}){
 const p=result.proposal,o=p.output;
 check(o.dispositions.find(d=>d.opportunityId===paid)?.outcome==='accepted','PAID_ACCEPTANCE_MISSING');
 check(o.dispositions.find(d=>d.opportunityId===rsa)?.outcome==='declined','RSA_DECLINE_MISSING');
 check(o.dispositions.every(d=>d.opportunityId===paid||d.opportunityId===rsa||d.outcome==='unchanged'),'UNMENTIONED_OPPORTUNITY_CHANGED');
 check(o.callback===null,'INVENTED_CALLBACK');
 check(o.appointment?.serviceType==='PAID'&&o.appointment.slotId===target.id,'ACTUAL_SATURDAY_APPOINTMENT_MISSING');
 check(p.slots.some(s=>s.id===target.id&&s.date===target.date&&s.startsAt===target.startsAt&&s.remaining>0),'ACTUAL_AVAILABLE_SLOT_MISSING');
 check(result.trace.some(t=>t.name==='getAvailableSlots'&&t.outcome==='ok'),'AVAILABILITY_NOT_INVESTIGATED');
}
export function overallPassed(results,expected,businessUnchanged,abortedReason){
 return businessUnchanged===true&&!abortedReason&&results.length===expected.length&&expected.every(name=>results.filter(r=>r.name===name&&r.executed&&r.passed&&r.status==='completed').length===1);
}
