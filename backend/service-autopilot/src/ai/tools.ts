import {z} from 'zod';
import type {Tool} from '@anthropic-ai/sdk/resources/messages';
import type * as C from '@service-autopilot/contracts';
import {SqliteCrmRepository} from '../repositories/crmRepository.js';
import {CommercialRepository} from '../repositories/commercialRepository.js';
import {EngagementService} from '../services/engagementService.js';
import {BusinessQueryService,businessQuerySchema} from '../services/businessQuery.js';
import {operationalRelationship} from '../services/operationalRelationship.js';
import {customerSummary} from '../domain/relationshipEngine.js';
import {communication,addDays,type BusinessClock} from '../domain/serviceEngine.js';
import {DomainError,validate} from '../domain/validation.js';
import {unresolvedComplaint} from '../domain/commercialEngine.js';
import {contextToolSchema,slotsToolSchema,permissionToolSchema,outputSchemaFor} from './validation.js';
import {operationalFingerprint} from './proposalValidity.js';
import {anthropicToolSchema} from './toolSchema.js';
import {GrowthService} from '../services/growthService.js';
import {GROWTH_POPULATIONS} from '@service-autopilot/contracts';
const boundedQuery=businessQuerySchema.omit({pageSize:true}).extend({pageSize:z.number().int().min(1).max(10).default(10)});
const queryToolSchema=z.strictObject({query:boundedQuery});
// The full canonical query remains validated below. Encoding only the native
// tool argument avoids Anthropic's grammar limit on optional nested filters.
const providerQueryToolSchema=z.strictObject({query:z.string().max(8000).describe('Canonical structured-query JSON, never SQL. Object keys: granularity (customers, vehicles, customerGroups, opportunities); filters; requires (independent same-customer filter objects); any; currentOnly; actionableOnly; pageSize (1..10); history. Filters include category (SERVICE, CONTRACT, FUTURE_ADVICE), subtype, timing (DUE, OVERDUE, UPCOMING, EVENT_READY), eligibility, communication, creId, customerId, vehicleId, signal, productCategory (RSA, EW, AMC), parts, dueFrom, dueTo, expiryFrom, expiryTo. Omit unused keys. history: {kind: stored_due_without_verified_completion or no_recorded_verified_paid_completion or unsupported no_paid_completion, from, to, observationThrough}. Dates are YYYY-MM-DD and intervals half-open. Server rejects unknown keys, invalid scopes and unsupported claims.')});
export interface ToolResult {data:unknown;evidence:C.AiEvidence[];limitations:string[]}
export interface PolicySnapshot {policy:C.AiPolicy;opportunityIds:string[];sourceVersions:Record<string,string|number>;fingerprint:string;slotIds:string[]}
export class AiToolbox {
 readonly engagement:EngagementService;readonly commercial:CommercialRepository;readonly business:BusinessQueryService;
 readonly evidence=new Map<string,C.AiEvidence>();readonly slots=new Map<string,C.AppointmentSlot>();readonly queries:C.BusinessResult[]=[];
 readonly definitions:Tool[];private querySequence=0;
 growthResult:C.GrowthAssistantResult|undefined;
 constructor(readonly core:SqliteCrmRepository,readonly clock:BusinessClock,readonly request:C.AiRequest){this.engagement=new EngagementService(core,clock);this.commercial=new CommercialRepository(core);this.business=new BusinessQueryService(core,clock);
  const describe:Record<string,string>={getCustomerContext:'Read minimized selected customer preferences, verified ownership and vehicle identity. No contacts or addresses.',getOpenOpportunities:'Read independent selected-vehicle current opportunities and current source eligibility. Business eligibility never grants consent.',getServiceHistory:'Read at most ten verified/history facts for the selected vehicle, not reconstructed visits.',checkContractEligibility:'Read actual contract opportunity eligibility from existing service rules, without promising coverage or issuance.',getFutureAdvice:'Read historical advice and current reassessment/safety restrictions. It is not a new diagnosis.',checkPartsAvailability:'Read bounded recorded stock/compatibility and advice reassessment evidence; never reserve or promise parts.',getOpenComplaints:'Read unresolved selected-customer complaint categories/severity and deterministic recovery restrictions, without full complaint notes.',getOperationalCommitments:'Read actual open callback commitments and active bookings; opening records never completes them.',getAvailableSlots:'Read actual persisted operating slots for one civil business date, within the fourteen-day horizon. No reservation.',checkContactPermission:'Check actual purpose/channel consent and recorded operational contact gates; no communication is sent.',queryBusinessRecords:'Execute a strict existing structured business query with at most ten rows. Use full-population server totals, never count returned rows. No SQL or mutation. Historical no_paid_completion is unsupported.'};
  this.definitions=Object.entries(describe).filter(([name])=>request.mode==='business'?['queryBusinessRecords','getAvailableSlots','getCustomerContext','getOpenOpportunities','getFutureAdvice','checkContractEligibility','getOperationalCommitments','checkContactPermission'].includes(name):name!=='queryBusinessRecords').map(([name,description])=>({name,description,strict:true,input_schema:this.jsonSchema(name==='queryBusinessRecords'?providerQueryToolSchema:name==='getAvailableSlots'?slotsToolSchema:name==='checkContactPermission'?permissionToolSchema:contextToolSchema)}));
  if(request.growthContext){
   if(request.mode!=='business')throw new DomainError(422,'AI_GROWTH_CONTEXT','Growth context requires read-only business mode.');
   if(request.businessScope==='selected_cre'&&request.growthContext.filter.creId!==request.actorId)throw new DomainError(403,'AI_QUERY_SCOPE','Growth scope must match the selected CRE analysis.');
   const context=request.growthContext,population=GROWTH_POPULATIONS.find(p=>p.key===context.populationKey);
   if(context.populationKey&&(!population||(context.filter.category&&population.filters.category&&context.filter.category!==population.filters.category)))throw new DomainError(422,'AI_GROWTH_CONTEXT','Choose a population within the Growth category.');
   this.definitions.push({name:'getGrowthSummary',description:'Read authoritative current known opportunity potential and selected-period verified revenue, contribution and identification-cohort outcomes for the selected Growth scope. Amounts are integer paise; estimates are not realized revenue. No writes. Use this for financial comparisons or growth targets, which are hypothetical, never guarantees.',strict:true,input_schema:this.jsonSchema(z.strictObject({}))});
  }
 }
 private jsonSchema(schema:z.ZodType):Tool['input_schema']{
  const compact=(value:unknown):unknown=>Array.isArray(value)?value.map(compact):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([key,item])=>!(key==='description'&&typeof item==='string'&&item.startsWith('Server validates'))).map(([key,item])=>[key,compact(item)])):value;
  return compact(anthropicToolSchema(schema)) as Tool['input_schema'];
 }
 outputTool():Tool{return{name:'submitRecommendation',description:'Return the final evidence-backed proposal. This only submits model output for independent validation, never approves or executes a transaction. Investigate using read tools first. Every output field is independently checked against the strict server schema and evidence.',input_schema:this.jsonSchema(outputSchemaFor(this.request.mode))};}
 private fact(id:string,kind:string,recordId:string,version:string|number,facts:C.AiEvidence['facts']):C.AiEvidence{return{id,kind,recordId,version,facts};}
 private collect(result:ToolResult):ToolResult{for(const e of result.evidence)this.evidence.set(e.id,e);return result;}
 private context(customerId:string,vehicleId:string){
  const growth=this.request.growthContext;
  if(growth){const profile=this.core.profile(customerId).customer;if(growth.filter.creId&&profile.assignedCreId!==growth.filter.creId)throw new DomainError(403,'AI_TOOL_SCOPE','Customer is outside the selected Growth CRE scope.');}
  if(this.request.mode!=='business'&&(customerId!==this.request.customerId||vehicleId!==this.request.vehicleId))throw new DomainError(403,'AI_TOOL_SCOPE','Engagement tools are restricted to the selected customer and vehicle.');
  if(this.request.mode==='business'&&this.request.businessScope==='selected_cre'&&this.core.profile(customerId).customer.assignedCreId!==this.request.actorId)throw new DomainError(403,'AI_TOOL_SCOPE','This analysis is limited to the selected CRE assignments.');
  this.engagement.draftContext(customerId,vehicleId);return this.commercial.context(vehicleId,this.clock);
 }
 private current(customerId:string,vehicleId:string){const c=this.context(customerId,vehicleId);const owner=c.vehicle.ownership!;let ops=this.commercial.customerOpportunities(customerId).filter(o=>o.vehicleId===vehicleId);
  if(this.request.mode!=='business'&&this.request.opportunityIds.length)ops=ops.filter(o=>this.request.opportunityIds.includes(o.id));
  if(ops.length>30)throw new DomainError(422,'AI_CONTEXT_LIMIT','More than thirty independent selected opportunities require a narrower context.');
  return{c,ops:ops.map(o=>this.engagement.assessOpportunity(o.id,customerId,vehicleId,owner.id))};
 }
 snapshot():PolicySnapshot{
  this.core.assertScope(this.request);this.engagement.actor(this.request.actorId);
  const now=this.engagement.operationalNow();
  if(!this.request.customerId||!this.request.vehicleId)return{policy:{ownershipVerified:false,contactAllowed:false,allowedChannels:[],internalOnly:true,reasons:['BUSINESS_QUERY_MODE_NO_OUTREACH'],eligibleOpportunityIds:[],suppressed:[],sourceFingerprint:null,operationalNow:now,objective:'Read-only business analysis'},opportunityIds:[],sourceVersions:{},fingerprint:operationalFingerprint(this.core,null,[]),slotIds:[]};
  const {customerId,vehicleId}=this.request;const {c,ops}=this.current(customerId,vehicleId),ctx=this.engagement.draftContext(customerId,vehicleId);
  const all=this.commercial.customerOpportunities(customerId);for(const id of this.request.opportunityIds)if(!all.some(o=>o.id===id&&o.vehicleId===vehicleId))throw new DomainError(422,'AI_OPPORTUNITY_SCOPE','Selected opportunities must belong to this customer and vehicle.');
  const portfolio=this.core.customerDetail(customerId,this.clock.today()).vehicles.filter(v=>v.ownership.verification==='verified'&&v.ownership.startsOn<=this.clock.today()&&(!v.ownership.endsOn||v.ownership.endsOn>this.clock.today()));
  if(portfolio.length>10)throw new DomainError(422,'AI_CONTEXT_LIMIT','Select a bounded customer portfolio for AI review.');
  const contexts=portfolio.map(v=>this.commercial.context(v.vehicle.id,this.clock));const extensions=operationalRelationship(this.core.db,this.core.scope,customerId,this.clock);
  const summary=customerSummary(c.vehicle.profile!,contexts,all,c.complaints,this.clock,c.relationshipRule,extensions);
  const gate=this.engagement.contactPolicy(customerId,vehicleId,this.request.purpose,this.request.channel),permissions=communication(c.vehicle,this.clock.today(),this.clock.timezone,this.request.purpose);
  const internalOnly=summary.priorityBand===1||!gate.allowed;const reasons=[...summary.contactRestrictions,...(gate.allowed?[]:[gate.reason]),...(summary.priorityBand===1?['INTERNAL_TECHNICAL_ESCALATION']:[])];
  const policy:C.AiPolicy={ownershipVerified:true,contactAllowed:gate.allowed&&summary.priorityBand!==1,allowedChannels:permissions.channels,internalOnly,reasons:[...new Set(reasons)],eligibleOpportunityIds:ops.filter(o=>o.eligible).map(o=>o.opportunity.id),suppressed:ops.filter(o=>!o.eligible).map(o=>({opportunityId:o.opportunity.id,reasons:[o.reason,...o.opportunity.suppressionReasons]})),sourceFingerprint:ctx.sourceFingerprint,operationalNow:now,objective:summary.objective};
  if(this.engagement.activity(customerId,vehicleId).appointments.some(a=>['CONFIRMED','ARRIVED'].includes(a.status)))policy.reasons.push('EXISTING_ACTIVE_BOOKING');
  const ids=ops.map(o=>o.opportunity.id),versions:Record<string,string|number>={[customerId]:c.vehicle.profile!.customer.sourceVersion,[vehicleId]:c.vehicle.vehicle.sourceVersion,[ctx.ownershipId!]:ctx.sourceFingerprint};for(const o of ops)versions[o.opportunity.id]=o.opportunity.recordVersion;
  const slots=this.core.db.prepare('SELECT id FROM appointment_slots WHERE dealer_id=? AND outlet_id=? AND business_date>=? AND business_date<? ORDER BY id').all(this.core.scope.dealerId,this.core.scope.outletId,this.clock.today(),addDays(this.clock.today(),14)).map(s=>String(s.id));
  return{policy,opportunityIds:ids,sourceVersions:versions,fingerprint:operationalFingerprint(this.core,customerId,slots),slotIds:slots};
 }
 execute(name:string,input:unknown):ToolResult{
  if(!this.definitions.some(d=>d.name===name))throw new DomainError(403,'AI_TOOL_NOT_ALLOWED','Only the bounded read-only business tools are allowed.');
  if(name==='getGrowthSummary'){
   validate(z.strictObject({}),input);
   const context=this.request.growthContext!;
   const dashboard=new GrowthService(this.core,this.clock).dashboard(context.filter);
   const sections=dashboard.sections.filter(s=>['executive','realized','funnel'].includes(s.key)||(context.populationKey?s.key===context.populationKey:s.key.startsWith('potential_')));
   this.growthResult={filter:dashboard.filter,businessDate:dashboard.businessDate,queriedAt:dashboard.queriedAt,evaluatedAt:dashboard.evaluatedAt,fingerprint:dashboard.fingerprint,sections,limitations:dashboard.limitations};
   const evidence=sections.map(s=>this.fact(`growth_${s.key}`,'growth_aggregate',s.key,dashboard.fingerprint,{...s.metrics,from:dashboard.filter.from,to:dashboard.filter.to,businessDate:dashboard.businessDate,basis:s.basis}));
   return this.collect({data:{filter:dashboard.filter,sections:sections.map(s=>({key:s.key,label:s.label,basis:s.basis,definition:s.definition,evidenceId:`growth_${s.key}`}))},evidence,limitations:dashboard.limitations});
  }
  if(name==='getAvailableSlots'){
   const {date}=validate(slotsToolSchema,input);if(date<this.clock.today()||date>=addDays(this.clock.today(),14))throw new DomainError(422,'AI_SLOT_RANGE','Availability is limited to the current fourteen civil-day horizon.');
   const cal=this.engagement.calendar(date,addDays(date,1),this.request.actorId,false);for(const slot of cal.slots)this.slots.set(slot.id,slot);
   return this.collect({data:cal.slots.map(s=>({id:s.id,date:s.date,startsAt:s.startsAt,endsAt:s.endsAt,remaining:s.remaining,capacity:s.capacity,active:s.active,closureReason:s.closureReason,recordVersion:s.recordVersion})),evidence:cal.slots.map(s=>this.fact(s.id,'slot',s.id,s.recordVersion,{date:s.date,startsAt:s.startsAt,remaining:s.remaining,capacity:s.capacity,active:s.active})),limitations:cal.limitations});
  }
  if(name==='queryBusinessRecords'){
   if(this.request.mode!=='business')throw new DomainError(403,'AI_TOOL_SCOPE','Population queries are available only in Business Assistant mode.');
   let normalized=input;if(input&&typeof input==='object'&&'query'in input&&typeof input.query==='string'){const native=validate(providerQueryToolSchema,input);try{normalized={query:JSON.parse(native.query) as unknown};}catch{throw new DomainError(400,'AI_QUERY_JSON','Provide canonical structured query JSON, never SQL.');}}
   const {query}=validate(queryToolSchema,normalized);if(this.request.businessScope==='selected_cre'){if([query.filters,...query.any,...query.requires].some(f=>f.creId&&f.creId!==this.request.actorId))throw new DomainError(403,'AI_QUERY_SCOPE','Choose outlet scope to analyse another CRE.');query.filters={...query.filters,creId:this.request.actorId};}
   const growth=this.request.growthContext;
   if(growth){
    const population=GROWTH_POPULATIONS.find(p=>p.key===growth.populationKey);
    const locked:C.BusinessFilters={...growth.filter.creId?{creId:growth.filter.creId}:{},...growth.filter.category?{category:growth.filter.category}:{},...population?.filters};
    for(const filters of [query.filters,...query.any,...query.requires])for(const [key,value]of Object.entries(locked))if(filters[key as keyof C.BusinessFilters]!==undefined&&filters[key as keyof C.BusinessFilters]!==value)throw new DomainError(403,'AI_QUERY_SCOPE','The query must stay within the selected Growth population.');
    if(!query.currentOnly||query.history||query.relativeRange)throw new DomainError(422,'AI_GROWTH_CONTEXT','Growth customer populations use current stored opportunities, independent of the financial reporting interval.');
    query.filters=validate(businessQuerySchema,{...query,filters:{...query.filters,...locked}}).filters;
    if(population?.any?.length){if(query.any.length)throw new DomainError(422,'AI_GROWTH_CONTEXT','Use the selected population timing without additional OR conditions.');query.any=validate(businessQuerySchema,{...query,any:population.any}).any;}
    if(!population?.customerOnly)query.actionableOnly=true;
   }
   const result=this.business.execute(query);if(this.queries.length>=4)throw new DomainError(422,'AI_QUERY_LIMIT','At most four bounded query results may be retained.');this.queries.push(result);
   const evidence=this.fact(`query_${++this.querySequence}`,'business_query',`query_${this.querySequence}`,result.freshness.queriedAt,{...result.totals,totalRows:result.totalRows,businessDate:result.businessDate});
   return this.collect({data:{query:result.query,totals:result.totals,resolvedRange:result.resolvedRange,totalRows:result.totalRows,rows:result.rows.map(r=>({customerId:r.customerId,vehicleId:r.vehicleId,opportunityId:r.opportunity?.id??null,matchingOpportunities:r.matchingOpportunities,service:r.service,contract:r.contract,futureAdvice:r.futureAdvice,objective:r.summary?.objective??null,lifecycle:r.opportunity?.lifecycle??null})),evidenceId:evidence.id},evidence:[evidence],limitations:result.limitations});
  }
  const args=validate(name==='checkContactPermission'?permissionToolSchema:contextToolSchema,input);const {customerId,vehicleId}=args,{c,ops}=this.current(customerId,vehicleId);
  if(name==='getCustomerContext'){const profile=c.vehicle.profile!,v=c.vehicle.vehicle,o=c.vehicle.ownership!;return this.collect({data:{customerId,vehicleId,ownershipId:o.id,customerStatus:profile.customer.status,preferredLanguage:profile.customer.preferredLanguage,preferredChannel:profile.customer.preferredChannel,vehicleVerified:v.verification,syntheticBusinessDate:this.clock.today(),untrustedSourceText:true},evidence:[this.fact(customerId,'customer',customerId,profile.customer.sourceVersion,{status:profile.customer.status,preferredLanguage:profile.customer.preferredLanguage,preferredChannel:profile.customer.preferredChannel}),this.fact(vehicleId,'vehicle',vehicleId,v.sourceVersion,{verification:v.verification,ownershipId:o.id})],limitations:['No addresses, telephone numbers or complete customer profile sent to the model.']});}
  if(name==='getOpenOpportunities'||name==='checkContractEligibility'){
   const selected=ops.filter(o=>name!=='checkContractEligibility'||o.opportunity.opportunityType==='CONTRACT');const evidence=selected.map(({opportunity:o,eligible,reason})=>this.fact(o.id,'opportunity',o.id,o.recordVersion,{category:o.opportunityType,subtype:o.subtype,lifecycle:o.lifecycle,eligibility:o.eligibility,currentSourceEligible:eligible,eligibilityReason:reason,entitlement:o.entitlement,communication:o.communication,dueDate:o.dueDate,estimatedValuePaise:o.estimatedValuePaise,sourceId:o.sourceId,...o.opportunityType==='CONTRACT'?{coverageFamily:o.coverageFamily}:{}}));
   return this.collect({data:evidence.map(e=>({id:e.id,version:e.version,...e.facts})),evidence,limitations:['Accepted intent is not conversion. Estimates are not realized revenue. Unknown prices stay null.']});
  }
  if(name==='getServiceHistory'){const items=[...c.vehicle.history].sort((a,b)=>(b.completedAt??'').localeCompare(a.completedAt??'')).slice(0,10);const evidence=items.map(h=>this.fact(h.id,'service_history',h.id,h.completedAt??h.openedAt,{completedAt:h.completedAt,status:h.status,verification:h.verification,qualifying:h.qualifying,maintenanceType:h.maintenanceType,category:h.category,location:h.location}));return this.collect({data:evidence,evidence,limitations:['At most ten stored history records. Missing records do not prove a missed visit or independently paid completion.']});}
  if(name==='getFutureAdvice'){const evidence=c.advice.slice(0,10).map(a=>this.fact(a.id,'future_advice',a.id,a.recordVersion,{component:a.component,severity:a.severity,deferralReason:a.deferralReason,recordedAt:a.recordedAt,fulfilmentStatus:a.fulfilmentStatus,untrustedSourceText:true}));return this.collect({data:{advice:evidence,opportunityRestrictions:ops.filter(o=>o.opportunity.opportunityType==='FUTURE_ADVICE').map(o=>({id:o.opportunity.id,eligible:o.eligible,reason:o.reason,evidence:o.opportunity.evidence.slice(0,8)}))},evidence,limitations:['Historical advice requires reassessment; no new diagnosis or repair promise.']});}
  if(name==='checkPartsAvailability'){const evidence=c.stock.slice(0,10).map(s=>this.fact(s.id,'stock',s.id,s.recordVersion,{partId:s.partId,available:s.available,verification:s.verification,updatedAt:s.updatedAt}));return this.collect({data:{stock:evidence,reassessment:ops.filter(o=>o.opportunity.opportunityType==='FUTURE_ADVICE').map(o=>({id:o.opportunity.id,timing:o.opportunity.timing,eligible:o.eligible,reason:o.reason}))},evidence,limitations:['Shared stock is not reserved. Existing advice rules determine compatibility/freshness/reassessment.']});}
  if(name==='getOpenComplaints'){const items=c.complaints.filter(p=>unresolvedComplaint(p,this.clock.today())).slice(0,8);const evidence=items.map(p=>this.fact(p.id,'complaint',p.id,p.recordVersion,{category:p.category,severity:p.severity,status:p.status,verification:p.verification,untrustedSourceText:true}));return this.collect({data:evidence,evidence,limitations:['Complaint recovery and technical escalation precede optional promotion. No full complaint narrative or contacts included.']});}
  if(name==='getOperationalCommitments'){const activity=this.engagement.activity(customerId,vehicleId);const evidence=[...activity.tasks.filter(t=>t.status==='OPEN').slice(0,10).map(t=>this.fact(t.id,'callback',t.id,t.recordVersion,{type:t.type,purpose:t.purpose,dueAt:t.dueAt,status:t.status})),...activity.appointments.filter(a=>['CONFIRMED','ARRIVED'].includes(a.status)).slice(0,5).map(a=>this.fact(a.id,'appointment',a.id,a.recordVersion,{startsAt:a.startsAt,status:a.status,serviceType:a.serviceType}))];return this.collect({data:evidence,evidence,limitations:['Future agreed callbacks hold optional unsolicited commercial outreach. Reading does not resolve tasks or appointments.']});}
  const permissionArgs=validate(permissionToolSchema,input),gate=this.engagement.contactPolicy(customerId,vehicleId,permissionArgs.purpose,permissionArgs.channel);return this.collect({data:{...gate,purpose:permissionArgs.purpose,channel:permissionArgs.channel},evidence:[this.fact(`permission_${customerId}`,'permission',customerId,this.engagement.draftContext(customerId,vehicleId).sourceFingerprint,{allowed:gate.allowed,reason:gate.reason,purpose:permissionArgs.purpose,channel:permissionArgs.channel})],limitations:['No permission is created, contact sent or denial overridden by this tool.']});
 }
}

// Keep complete evidence in the toolbox; avoid sending each fact twice to the model.
export function compactToolResult(result:ToolResult):ToolResult{
 const evidenceIds=new Set(result.evidence.map(value=>value.id));
 function compact(value:unknown):unknown{
  if(Array.isArray(value))return value.map(compact);
  if(!value||typeof value!=='object')return value;
  const row=value as Record<string,unknown>;
  if(typeof row.id==='string'&&evidenceIds.has(row.id)&&('facts'in row||'version'in row))return {evidenceId:row.id};
  return Object.fromEntries(Object.entries(row).map(([key,item])=>[key,compact(item)]));
 }
 return {data:compact(result.data),evidence:result.evidence,limitations:result.limitations};
}
