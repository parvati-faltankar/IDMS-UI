import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type * as C from '@service-autopilot/contracts';
import * as V from '../domain/validation.js';
import * as CV from '../domain/commercialValidation.js';
import { businessDate, isQualifying, type BusinessClock } from '../domain/serviceEngine.js';
import type { SqliteCrmRepository } from '../repositories/crmRepository.js';
import { CommercialCoordinator } from './commercialCoordinator.js';
import { CrmService } from './crmService.js';
import { EngagementService, OperationalConflict } from './engagementService.js';
import { evaluateContracts } from '../domain/commercialEngine.js';

export const canonical = (value: unknown): string => JSON.stringify(value, (_key, v: unknown) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))) : v);
export const fingerprint = (value: unknown) => createHash('sha256').update(canonical(value)).digest('hex');
const amount=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable();
const instant=z.iso.datetime({offset:true}).transform(v=>new Date(v).toISOString());
const money={revenuePaise:amount,contributionPaise:amount,currency:z.literal('INR')};
const target={opportunityId:V.id,ownershipId:V.id,transactionReference:V.id,evidence:z.string().trim().min(1).max(2000)};
const fulfilment=z.discriminatedUnion('kind',[
 z.strictObject({kind:z.literal('service.completed'),...target,record:V.historySchema,paidClassification:z.enum(['PAID','FREE'])}),
 z.strictObject({kind:z.literal('contract.activated'),...target,record:CV.contractSchema}),
 z.strictObject({kind:z.literal('advice.fulfilled'),...target,record:CV.adviceSchema,historyId:V.id,...money}),
 z.strictObject({kind:z.literal('customer.updated'),record:V.profileSchema}),
 z.strictObject({kind:z.literal('vehicle.updated'),record:V.vehicleSchema}),
 z.strictObject({kind:z.literal('parts.updated'),record:CV.stockSchema}),
 z.strictObject({kind:z.literal('complaint.resolved'),record:CV.complaintSchema}),
 z.strictObject({kind:z.literal('conversion.reversed'),conversionId:V.id,expectedVersion:z.number().int().positive(),evidence:z.string().trim().min(1).max(2000),verification:z.literal('verified')}),
 z.strictObject({kind:z.literal('conversion.corrected'),conversionId:V.id,expectedVersion:z.number().int().positive(),evidence:z.string().trim().min(1).max(2000),verification:z.literal('verified'),...money}),
]);
export const integrationEventSchema=z.strictObject({eventId:V.id,eventType:z.enum(['service.completed','contract.activated','advice.fulfilled','customer.updated','vehicle.updated','parts.updated','complaint.resolved','conversion.reversed','conversion.corrected']),sourceSystem:z.literal('synthetic-dms'),sourceEntityId:V.id,sourceVersion:z.number().int().positive().max(Number.MAX_SAFE_INTEGER),occurredAt:instant,dealerId:V.id,outletId:V.id,schemaVersion:z.literal(1),payload:fulfilment}).refine(v=>v.eventType===v.payload.kind,'Event type and payload kind must match');
export type IntegrationEvent=z.infer<typeof integrationEventSchema>;
export interface IntegrationResult {eventId:string; outcome:'PROCESSED'; duplicate:boolean; conversion: C.VerifiedConversion|null; evidence:string[]}
export class IntegrationService {
 readonly coordinator:CommercialCoordinator; readonly crm:CrmService;
 constructor(readonly core:SqliteCrmRepository,readonly clock:BusinessClock){this.coordinator=new CommercialCoordinator(core,clock);this.crm=new CrmService(core,clock,this.coordinator);}
 private conflict(id:string,reason:string):never {throw new OperationalConflict({resource:'source',id,reason});}
 private read<T>(table:string,id:string):T {const row=this.core.db.prepare(`SELECT data FROM ${table} WHERE id=? AND dealer_id=?`).get(id,this.core.scope.dealerId);if(!row)throw new V.DomainError(404,'SOURCE_NOT_FOUND','Referenced source was not found in this dealer.');return JSON.parse(String(row.data)) as T;}
 import(input:unknown):IntegrationResult {
  const e=V.validate(integrationEventSchema,input);this.core.assertScope(e);const hash=fingerprint(e);
  return this.core.transaction(()=>{
   const db=this.core.db,scope=this.core.scope;
   const prior=db.prepare('SELECT fingerprint,result,dealer_id,outlet_id FROM integration_events WHERE event_id=?').get(e.eventId);
   if(prior){if(prior.dealer_id!==scope.dealerId||prior.outlet_id!==scope.outletId||prior.fingerprint!==hash)this.conflict(e.eventId,'EVENT_ID_PAYLOAD_CONFLICT');return{...JSON.parse(String(prior.result)) as IntegrationResult,duplicate:true};}
   if(e.occurredAt>new EngagementService(this.core,this.clock).operationalNow()||businessDate(e.occurredAt,this.clock.timezone)>this.clock.today())throw new V.DomainError(422,'FUTURE_SOURCE_EVENT','Source events cannot occur after the synthetic operational clock.');
   const last=db.prepare('SELECT source_version,occurred_at FROM integration_events WHERE dealer_id=? AND outlet_id=? AND source_system=? AND source_entity_id=? ORDER BY source_version DESC LIMIT 1').get(scope.dealerId,scope.outletId,e.sourceSystem,e.sourceEntityId);
   if(last&&(e.sourceVersion<=Number(last.source_version)||e.occurredAt<String(last.occurred_at)))this.conflict(e.sourceEntityId,'STALE_SOURCE_VERSION_OR_TIME');
   const p=e.payload;let conversion:C.VerifiedConversion|null=null;
   if('record'in p){const record=p.kind==='customer.updated'?p.record.customer:p.record;if(record.id!==e.sourceEntityId)throw new V.DomainError(422,'SOURCE_ENTITY_MISMATCH','Source entity ID must identify the supplied record.');if('dealerId'in record)this.core.assertScope(record);if('sourceVersion'in record&&record.sourceVersion!==String(e.sourceVersion))this.conflict(record.id,'PAYLOAD_SOURCE_VERSION_MISMATCH');}
   if('record'in p){
    const record=p.kind==='customer.updated'?p.record.customer:p.record;
    for(const key of ['recordedAt','updatedAt','reassessedAt'] as const){if(key in record){const t=(record as unknown as Record<string,unknown>)[key];if(typeof t==='string'&&t>e.occurredAt)throw new V.DomainError(422,'IMPOSSIBLE_SOURCE_DATE','Source timestamps cannot follow the event.');}}
    const table=p.kind==='customer.updated'?'customers':p.kind==='vehicle.updated'?'vehicles':p.kind==='parts.updated'?'parts_stock':p.kind==='complaint.resolved'?'complaints':p.kind==='advice.fulfilled'?'future_advice':p.kind==='contract.activated'?'customer_contracts':null;
    if(table){const row=db.prepare(`SELECT data FROM ${table} WHERE id=? AND dealer_id=?`).get(record.id,scope.dealerId);if(row){const priorRecord=JSON.parse(String(row.data)) as {sourceVersion?:string};if(priorRecord.sourceVersion&&/^\d+$/.test(priorRecord.sourceVersion)&&e.sourceVersion<=Number(priorRecord.sourceVersion))this.conflict(record.id,'STALE_STORED_SOURCE_VERSION');}}
   }
   if(p.kind==='conversion.reversed'||p.kind==='conversion.corrected'){
    const old=this.read<C.VerifiedConversion>('opportunity_conversions',p.conversionId);this.core.assertScope(old);
    if(old.sourceEntityId!==e.sourceEntityId||old.sourceSystem!==e.sourceSystem||old.verificationStatus!=='VERIFIED'||old.recordVersion!==p.expectedVersion)this.conflict(p.conversionId,'CONVERSION_SOURCE_VERSION_OR_STATUS_CONFLICT');
    if(p.kind==='conversion.reversed'&&old.category==='SERVICE'&&db.prepare("SELECT id FROM service_history WHERE dealer_id=? AND vehicle_id=? AND verification='verified' AND status='COMPLETED' AND qualifying=1 AND completed_at>? LIMIT 1").get(scope.dealerId,old.vehicleId,old.fulfilledAt))this.conflict(old.id,'DOWNSTREAM_MAINTENANCE_REQUIRES_SOURCE_RECONCILIATION');
    const next:C.VerifiedConversion={...old,...p.kind==='conversion.corrected'?{revenuePaise:p.revenuePaise,contributionPaise:p.contributionPaise}:{verificationStatus:'REVERSED'},recordVersion:old.recordVersion+1,updatedAt:this.clock.now(),evidence:p.evidence};
    db.prepare('INSERT INTO conversion_adjustments VALUES (?,?,?,?,?,?,?,?)').run(`adjust_${randomUUID()}`,old.id,e.eventId,p.kind==='conversion.reversed'?'REVERSE':'CORRECT',e.occurredAt,p.evidence,JSON.stringify(old),JSON.stringify(next));
    db.prepare('UPDATE opportunity_conversions SET verification_status=?,revenue_paise=?,contribution_paise=?,record_version=?,updated_at=?,evidence=?,data=? WHERE id=?').run(next.verificationStatus,next.revenuePaise,next.contributionPaise,next.recordVersion,next.updatedAt,next.evidence,JSON.stringify(next),next.id);
    if(p.kind==='conversion.corrected'){
     if(old.category==='SERVICE'){const h=this.read<C.ServiceHistory>('service_history',old.sourceEntityId);this.core.saveHistory({...h,invoicePaise:p.revenuePaise,contributionPaise:p.contributionPaise,laborPaise:null,partsPaise:null,discountPaise:null,taxPaise:null});}
     else if(old.category==='CONTRACT'){const c=this.read<C.CustomerContract>('customer_contracts',old.sourceEntityId);this.coordinator.repository.saveContract({...c,amountPaise:p.revenuePaise,contributionPaise:p.contributionPaise,sourceVersion:String(e.sourceVersion)});}
     else{const a=this.read<C.FutureAdvice>('future_advice',old.sourceEntityId),h=this.read<C.ServiceHistory>('service_history',a.completionHistoryId!);this.core.saveHistory({...h,invoicePaise:p.revenuePaise,contributionPaise:p.contributionPaise,laborPaise:null,partsPaise:null,discountPaise:null,taxPaise:null});}
    }
    if(p.kind==='conversion.reversed'){
     if(old.category==='SERVICE'){const h=this.read<C.ServiceHistory>('service_history',old.sourceEntityId);this.core.saveHistory({...h,status:'CANCELLED',qualifying:false});db.prepare('UPDATE verified_paid_completions SET active=0 WHERE history_id=?').run(h.id);}
     if(old.category==='CONTRACT'){const c=this.read<C.CustomerContract>('customer_contracts',old.sourceEntityId);this.coordinator.repository.saveContract({...c,status:'CANCELLED',cancelledOn:businessDate(e.occurredAt),cancellationVerification:'verified',cancellationEvidence:p.evidence,sourceVersion:String(e.sourceVersion)});}
     if(old.category==='FUTURE_ADVICE'){const a=this.read<C.FutureAdvice>('future_advice',old.sourceEntityId);this.coordinator.repository.saveAdvice({...a,fulfilmentStatus:'OPEN',fulfilmentVerification:'unverified',completionHistoryId:null,completionComponent:null,completionEvidence:null,sourceVersion:String(e.sourceVersion)});}
     const o=this.read<C.UnifiedOpportunity>('opportunities',old.opportunityId);this.writeOpportunity({...o,lifecycle:'REVIEW',current:false,eligibility:'REVIEW_REQUIRED',recordVersion:o.recordVersion+1,updatedAt:this.clock.now(),suppressionReasons:[...o.suppressionReasons,'VERIFIED_SOURCE_REVERSED_REVIEW_REQUIRED']});
     // Reevaluation is explicit on reversal. Do not overwrite historical COMPLETED identities through the normal engine's terminal preservation.
     this.crm.reevaluateVehicle(old.vehicleId);
    }
    conversion=next;
   }else if(p.kind==='service.completed'||p.kind==='contract.activated'||p.kind==='advice.fulfilled'){
    const o=this.read<C.UnifiedOpportunity>('opportunities',p.opportunityId);this.core.assertScope(o);
    const r=p.record;if(o.customerId!==r.customerId||o.vehicleId!==r.vehicleId||o.ownershipId!==p.ownershipId)throw new V.DomainError(422,'FULFILMENT_LINKAGE_MISMATCH','Exact opportunity, original owner, customer and vehicle linkage is required.');
    if(!o.current||['COMPLETED','DECLINED','TERMINATED','SUPERSEDED','SUPPRESSED'].includes(o.lifecycle))this.conflict(o.id,'TERMINAL_OR_NONCURRENT_OPPORTUNITY');
    const owner=this.read<C.Ownership>('ownerships',o.ownershipId),v=this.read<C.Vehicle>('vehicles',o.vehicleId);
    const day=businessDate(e.occurredAt,this.clock.timezone);
    if(owner.verification!=='verified'||v.verification!=='verified'||v.status!=='active'||owner.customerId!==o.customerId||owner.vehicleId!==o.vehicleId||owner.startsOn>day||(owner.endsOn&&day>=owner.endsOn))throw new V.DomainError(422,'UNVERIFIED_FULFILMENT_OWNER','Verified original ownership must cover the fulfilment date.');
    if(e.occurredAt<o.createdAt||r.verification!=='verified')throw new V.DomainError(422,'UNVERIFIED_FULFILMENT','Verified source dated after opportunity identification is required.');
    if(db.prepare('SELECT id FROM opportunity_conversions WHERE dealer_id=? AND outlet_id=? AND transaction_reference=?').get(scope.dealerId,scope.outletId,p.transactionReference))this.conflict(p.transactionReference,'TRANSACTION_ALREADY_ATTRIBUTED_REVIEW_REQUIRED');
    // A separate event cannot silently replace source evidence already stored for another cycle.
    if(p.kind==='service.completed'){
     const r=p.record;
     if(o.opportunityType!=='SERVICE'||r.location!=='LOCAL'||p.paidClassification!==o.subtype||r.cycleReference!==o.cycleKey||r.policyId!==o.policyId||r.policyVersion!==o.policyVersion||r.milestoneId!==o.milestoneId||r.status!=='COMPLETED'||r.completedAt!==e.occurredAt||r.openedAt<o.createdAt||r.invoiceReference!==p.transactionReference||r.sourceReference!==e.sourceEntityId||r.odometerKm===null)throw new V.DomainError(422,'SERVICE_CYCLE_MISMATCH','Local completion must identify the exact policy, milestone, cycle, invoice, source, time and odometer. External maintenance is source context, not local commercial revenue.');
     const policy=this.core.policy(o.policyId!,o.policyVersion!),milestone=policy.milestones.find(m=>m.id===o.milestoneId);
     if(r.invoicePaise!==null&&r.laborPaise!==null&&r.partsPaise!==null&&r.discountPaise!==null&&r.taxPaise!==null&&r.invoicePaise!==r.laborPaise+r.partsPaise-r.discountPaise+r.taxPaise)throw new V.DomainError(422,'INVOICE_AMOUNT_MISMATCH','Invoice components must reconcile with the actual amount.');
     if(!milestone||!isQualifying(r,milestone,this.clock.today(),this.clock.timezone))throw new V.DomainError(422,'NONQUALIFYING_SERVICE','Source maintenance does not qualify under the existing service policy.');
     if(db.prepare('SELECT id FROM service_history WHERE dealer_id=? AND (id=? OR json_extract(data,\'$.invoiceReference\')=?)').get(scope.dealerId,r.id,p.transactionReference))this.conflict(r.id,'EXISTING_SERVICE_SOURCE_REQUIRES_REVIEW');
     this.core.saveReading({id:`reading_${e.eventId}`,vehicleId:r.vehicleId,km:r.odometerKm,recordedAt:e.occurredAt,source:e.sourceEntityId,verification:'verified',correctionReference:null,correctionKind:null,correctionReason:null});
     this.core.saveHistory(r);
     if(p.paidClassification==='PAID')db.prepare('INSERT INTO verified_paid_completions VALUES (?,?,?,?,?,?,?,?,1)').run(r.id,e.eventId,scope.dealerId,scope.outletId,r.vehicleId,r.customerId,r.completedAt,e.sourceVersion);
     conversion=this.convert(e,o,p.transactionReference,r.invoicePaise,r.contributionPaise,p.evidence);
    }else if(p.kind==='contract.activated'){
     const r=p.record;
     if(o.opportunityType!=='CONTRACT'||r.productId!==o.productId||r.productVersion!==o.productVersion||r.status!=='ACTIVE'||r.activationVerification!=='verified'||!r.activationEvidence||r.activatedOn!==day||r.validFrom>day||r.validThrough<day||r.transactionReference!==p.transactionReference||r.sourceReference!==e.sourceEntityId||!r.components.some(c=>c.family===o.coverageFamily&&c.effect==='coverage'&&c.equivalence==='equivalent')||(o.subtype!=='NEW_ENROLMENT'&&r.replacesContractId!==o.sourceId))throw new V.DomainError(422,'CONTRACT_ACTIVATION_MISMATCH','Verified activation must match the product, coverage family and original renewal/recovery source.');
     const assessment=this.coordinator.repository.context(o.vehicleId,this.clock);
     const eligible=evaluateContracts(assessment,this.clock).some(candidate=>candidate.cycleKey===o.cycleKey&&candidate.eligibility==='ELIGIBLE');
     if(!eligible)throw new V.DomainError(422,'CONTRACT_NOT_ELIGIBLE','Existing policy must independently confirm contract eligibility.');
     this.coordinator.repository.saveContract(r);conversion=this.convert(e,o,p.transactionReference,r.amountPaise,r.contributionPaise,p.evidence);
    }else{
     const r=p.record;
     if(o.opportunityType!=='FUTURE_ADVICE'||r.id!==o.sourceId||r.fulfilmentStatus!=='COMPLETED'||r.fulfilmentVerification!=='verified'||!r.completionEvidence||r.completionHistoryId!==p.historyId||r.completionComponent!==r.component)throw new V.DomainError(422,'ADVICE_FULFILMENT_MISMATCH','Verified work must fulfil the original advice component and source.');
     const original=this.read<C.FutureAdvice>('future_advice',r.id),h=this.read<C.ServiceHistory>('service_history',p.historyId);
     if(original.component!==r.component||original.partId!==r.partId||h.customerId!==o.customerId||h.vehicleId!==o.vehicleId||h.status!=='COMPLETED'||h.verification!=='verified'||h.completedAt!==e.occurredAt||h.invoiceReference!==p.transactionReference||h.invoicePaise!==p.revenuePaise||h.contributionPaise!==p.contributionPaise||h.currency!==p.currency)throw new V.DomainError(422,'ADVICE_SOURCE_MISMATCH','Original advice and verified source invoice must reconcile exactly.');
     this.coordinator.repository.saveAdvice(r);conversion=this.convert(e,o,p.transactionReference,p.revenuePaise,p.contributionPaise,p.evidence);
    }
    this.writeOpportunity({...o,current:false,lifecycle:'COMPLETED',recordVersion:o.recordVersion+1,updatedAt:this.clock.now()});
    this.crm.reevaluateVehicle(o.vehicleId);
   }else if(p.kind==='customer.updated'){
    this.core.saveCustomer(p.record);this.coordinator.repository.enqueueCustomer(p.record.customer.id,'synthetic_customer_update',this.clock);this.drain();this.coordinator.reevaluateCustomer(p.record.customer.id);
   }else if(p.kind==='vehicle.updated'){this.core.saveVehicle(p.record);this.crm.reevaluateVehicle(p.record.id);
   }else if(p.kind==='parts.updated'){this.coordinator.repository.saveStock(p.record);this.coordinator.repository.enqueuePart(p.record.partId,this.clock);this.drain();
   }else{
    if(p.record.status!=='RESOLVED'||p.record.resolutionVerification!=='verified'||!p.record.resolutionEvidence||p.record.resolvedOn!==businessDate(e.occurredAt)||p.record.raisedOn>p.record.resolvedOn)throw new V.DomainError(422,'UNVERIFIED_RESOLUTION','Verified dated complaint resolution evidence is required.');
    this.coordinator.repository.saveComplaint(p.record);this.coordinator.repository.enqueueCustomer(p.record.customerId,'synthetic_complaint_resolution',this.clock);this.drain();this.coordinator.reevaluateCustomer(p.record.customerId);
   }
   const result:IntegrationResult={eventId:e.eventId,outcome:'PROCESSED',duplicate:false,conversion,evidence:['Validated synthetic event; no external DMS connection.',`SHA256:${hash}`]};
   db.prepare('INSERT INTO integration_events VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(e.eventId,e.dealerId,e.outletId,e.eventType,e.sourceSystem,e.sourceEntityId,e.sourceVersion,e.occurredAt,hash,this.clock.now(),'PROCESSED',JSON.stringify(e),JSON.stringify(result));
   return result;
  });
 }
 private drain(){const ids=this.coordinator.repository.queued(101);if(ids.length>100)throw new V.DomainError(409,'REEVALUATION_BATCH_REQUIRED','More than one hundred affected vehicles require explicit batch processing.');for(const id of ids){this.crm.reevaluateVehicle(id);this.coordinator.repository.dequeue(id);}}
 private writeOpportunity(o:C.UnifiedOpportunity){this.core.db.prepare('UPDATE opportunities SET lifecycle=?,is_current=?,eligibility=?,record_version=?,updated_at=?,data=? WHERE id=?').run(o.lifecycle,Number(o.current),o.eligibility,o.recordVersion,o.updatedAt,JSON.stringify(o),o.id);}
 private convert(e:IntegrationEvent,o:C.UnifiedOpportunity,transactionReference:string,revenuePaise:number|null,contributionPaise:number|null,evidence:string):C.VerifiedConversion{
  const c:C.VerifiedConversion={...this.core.scope,id:`conversion_${randomUUID()}`,opportunityId:o.id,customerId:o.customerId,vehicleId:o.vehicleId,ownershipId:o.ownershipId,category:o.opportunityType,subtype:o.subtype,sourceEventId:e.eventId,sourceSystem:e.sourceSystem,sourceEntityId:e.sourceEntityId,sourceVersion:e.sourceVersion,transactionReference,fulfilledAt:e.occurredAt,verificationStatus:'VERIFIED',revenuePaise,contributionPaise,currency:'INR',evidence,recordVersion:1,createdAt:this.clock.now(),updatedAt:this.clock.now(),assignedCreId:o.assignedCreId};
  this.core.db.prepare('INSERT INTO opportunity_conversions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(c.id,c.opportunityId,c.customerId,c.vehicleId,c.ownershipId,c.dealerId,c.outletId,c.category,c.subtype,c.sourceEventId,c.sourceSystem,c.transactionReference,c.sourceEntityId,c.sourceVersion,c.fulfilledAt,c.verificationStatus,c.revenuePaise,c.contributionPaise,c.currency,c.evidence,c.recordVersion,c.createdAt,c.updatedAt,c.assignedCreId,JSON.stringify(c));return c;
 }
}
