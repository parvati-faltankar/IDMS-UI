import {createHash} from 'node:crypto';
import type {SqliteCrmRepository} from '../repositories/crmRepository.js';
import type {AiProposal,ReviewedEngagement} from '@service-autopilot/contracts';
import {DomainError} from '../domain/validation.js';
export function operationalFingerprint(core:SqliteCrmRepository,customerId:string|null,slotIds:string[]):string{
 const {db,scope}=core,args=[scope.dealerId,scope.outletId];
 const tasks=customerId?db.prepare('SELECT id,record_version,status,due_at,data FROM follow_up_tasks WHERE dealer_id=? AND outlet_id=? AND customer_id=? ORDER BY id').all(...args,customerId):[];
 const appointments=customerId?db.prepare('SELECT id,record_version,status,slot_id FROM appointments WHERE dealer_id=? AND outlet_id=? AND customer_id=? ORDER BY id').all(...args,customerId):[];
 const related=customerId?{advice:db.prepare('SELECT id,record_version FROM future_advice WHERE dealer_id=? AND outlet_id=? AND customer_id=? ORDER BY id').all(...args,customerId),ownerships:db.prepare('SELECT id,data FROM ownerships WHERE dealer_id=? AND outlet_id=? AND customer_id=? ORDER BY id').all(...args,customerId)}:null;
 const slots=[...new Set(slotIds)].sort().map(id=>db.prepare('SELECT id,record_version,active,capacity,occupied,starts_at,ends_at FROM appointment_slots WHERE dealer_id=? AND outlet_id=? AND id=?').get(...args,id)??{id,missing:true});
 const config=db.prepare('SELECT record_version,data FROM operational_calendar_config WHERE dealer_id=? AND outlet_id=?').get(...args)??null;
 return createHash('sha256').update(JSON.stringify({tasks,appointments,slots,config,related})).digest('hex');
}
export function usableProposal(core:SqliteCrmRepository,id:string,actorId:string,sourceFingerprint:string|null,now=Date.now()):AiProposal{
 const row=core.db.prepare('SELECT * FROM ai_proposals WHERE dealer_id=? AND outlet_id=? AND id=?').get(core.scope.dealerId,core.scope.outletId,id);
 if(!row)throw new DomainError(404,'AI_PROPOSAL_NOT_FOUND','Proposal not found in the configured scope.');
 if(row.actor_id!==actorId)throw new DomainError(403,'AI_PROPOSAL_SCOPE','Proposal belongs to another selected demo CRE.');
 if(Date.parse(String(row.expires_at))<=now)throw new DomainError(409,'AI_PROPOSAL_EXPIRED','This proposal expired after five actual minutes. Regenerate and review again.');
 if(row.committed_interaction_id)throw new DomainError(409,'AI_PROPOSAL_ALREADY_USED','This proposal already belongs to a committed interaction.');
 if(row.source_fingerprint!==sourceFingerprint||row.operational_fingerprint!==operationalFingerprint(core,row.customer_id===null?null:String(row.customer_id),JSON.parse(String(row.slot_ids))as string[]))throw new DomainError(409,'AI_PROPOSAL_STALE','Referenced source, permissions, opportunities, commitments, booking or slot availability changed. Regenerate and review again.');
 return JSON.parse(String(row.data))as AiProposal;
}
export function validateAiCommit(core:SqliteCrmRepository,v:ReviewedEngagement):void{
 if(!v.aiProposalId)return;const p=usableProposal(core,v.aiProposalId,v.actorId,v.sourceFingerprint);
 if(p.mode!=='interpretation'||p.customerId!==v.customerId||p.vehicleId!==v.vehicleId)throw new DomainError(409,'AI_PROPOSAL_SCOPE','Only the matching interpretation proposal can populate this reviewed interaction.');
 if(p.responseFingerprint!==createHash('sha256').update(v.response.trim()).digest('hex'))throw new DomainError(409,'AI_RESPONSE_CHANGED','Actual response changed. Regenerate or explicitly detach the AI proposal and review manually.');
 const selected=new Set(p.opportunityIds);for(const id of [...v.dispositions.map(d=>d.opportunityId),...(v.followUp?.opportunityIds??[]),...(v.booking?.opportunityIds??[])])if(!selected.has(id))throw new DomainError(409,'AI_PROPOSAL_SCOPE','Opportunity selection changed. Regenerate, or detach the proposal and explicitly continue manually.');
}
