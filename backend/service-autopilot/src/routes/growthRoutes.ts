import type { Express } from 'express';
import { z } from 'zod';
import { API_BASE } from '@service-autopilot/contracts';
import type { AgentRuntime } from '../ai/runtime.js';
import { GrowthService, growthFilterSchema } from '../services/growthService.js';
import { IntegrationService } from '../services/integrationService.js';
import { EngagementService } from '../services/engagementService.js';
import { addDays } from '../domain/serviceEngine.js';
import { id, validate, DomainError } from '../domain/validation.js';
export function registerGrowthRoutes(app:Express,runtime:AgentRuntime){
 const core=runtime.core,growth=new GrowthService(core,runtime.clock),integration=new IntegrationService(core,runtime.clock),operations=new EngagementService(core,runtime.clock);
 const scope=[core.scope.dealerId,core.scope.outletId];
 app.get(`${API_BASE}/integration/scenarios/flagship-paid`,(_req,res)=>{
  const row=core.db.prepare('SELECT data FROM opportunities WHERE id=? AND dealer_id=? AND outlet_id=?').get('opp_c4f924a269d9c784cbff6930',...scope);if(!row)throw new DomainError(404,'SCENARIO_UNAVAILABLE','Flagship opportunity is absent.');
  const o=JSON.parse(String(row.data)) as import('@service-autopilot/contracts').Opportunity;
  if(!o.current||o.lifecycle==='COMPLETED')throw new DomainError(409,'SCENARIO_ALREADY_FULFILLED','Flagship is no longer current. Inspect its conversion evidence.');
  const context=core.context(o.vehicleId,runtime.clock.today()),milestone=context.policy?.milestones.find(m=>m.id===o.milestoneId);
  if(!milestone)throw new DomainError(409,'SCENARIO_POLICY_UNAVAILABLE','Verified applicable service policy is required.');
  const day=runtime.clock.today()>'2026-12-12'?runtime.clock.today():'2026-12-12',occurredAt=new Date(`${day}T16:00:00+05:30`).toISOString(),sourceId=`synthetic-paid-${o.id}`,transactionReference=`SYN-INVOICE-${o.id}`;
  const event={eventId:`event-${sourceId}-v1`,eventType:'service.completed',sourceSystem:'synthetic-dms',sourceEntityId:sourceId,sourceVersion:1,occurredAt,...core.scope,schemaVersion:1,payload:{kind:'service.completed',opportunityId:o.id,ownershipId:o.ownershipId,transactionReference,evidence:'Synthetic verified qualifying paid-service invoice explicitly attributed to the flagship opportunity.',paidClassification:'PAID',record:{id:sourceId,...core.scope,externalJobCardId:sourceId,jobCardNumber:'SYN-P06-PAID',invoiceReference:transactionReference,vehicleId:o.vehicleId,customerId:o.customerId,openedAt:new Date(`${day}T14:00:00+05:30`).toISOString(),completedAt:occurredAt,category:'PAID',maintenanceType:milestone.qualifyingMaintenanceTypes[0],milestoneId:o.milestoneId,cycleReference:o.cycleKey,policyId:o.policyId,policyVersion:o.policyVersion,odometerKm:Math.max(o.dueKm??0,...context.readings.filter(r=>r.verification==='verified').map(r=>r.km)),status:'COMPLETED',qualifying:true,location:'LOCAL',concerns:'Synthetic scheduled maintenance',workPerformed:'Verified qualifying synthetic maintenance',laborPaise:null,partsPaise:null,discountPaise:null,taxPaise:null,invoicePaise:120000,contributionPaise:45000,currency:'INR',sourceReference:sourceId,verification:'verified'}}};
  res.json({event,instructions:['Review and book the Saturday 2 PM service using the engagement workflow first. Booking creates no conversion.',`Advance the synthetic business date to ${day} and persisted calendar operationalTime to at least 16:00 before import; restart with the configured business date as necessary.`,'This template never imports automatically. Use a separate database copy for automated evaluation.','Reimport the identical event to verify idempotency. A changed payload requires an explicit correction event.'],nextBusinessDay:addDays(day,1)});
 });
 app.get(`${API_BASE}/growth`,(req,res)=>res.json(growth.dashboard(validate(growthFilterSchema,req.query))));
 app.get(`${API_BASE}/growth/investigation`,(req,res)=>{
  const dashboard=growth.dashboard(validate(growthFilterSchema,req.query));
  const row=core.db.prepare("SELECT data FROM growth_ai_runs WHERE dealer_id=? AND outlet_id=? AND source_fingerprint=? AND json_extract(data,'$.status')='completed' AND json_extract(data,'$.provider.state')='verified' AND json_extract(data,'$.provider.liveToolUseVerified')=1 ORDER BY created_at DESC,id DESC LIMIT 1").get(...scope,dashboard.fingerprint);
  res.json(row?JSON.parse(String(row.data)) as unknown:null);
 });
 app.get(`${API_BASE}/growth/records`,(req,res)=>res.json(growth.records(req.query)));
 app.get(`${API_BASE}/today`,(req,res)=>{const r=validate(z.strictObject({actorId:id}),req.query);res.json(growth.today(r.actorId));});
 app.post(`${API_BASE}/growth/investigate`,async(req,res)=>{const c=new AbortController();const cancel=()=>{if(!res.writableEnded)c.abort();};res.on('close',cancel);try{const result=await runtime.runGrowth(req.body,c.signal);if(!res.destroyed)res.json(result);}finally{res.off('close',cancel);}});
 app.post(`${API_BASE}/integration/events`,(req,res)=>{if(!req.is('application/json'))throw new DomainError(415,'UNSUPPORTED_MEDIA_TYPE','Use application/json.');const result=integration.import(req.body);res.status(result.duplicate?200:201).json(result);});
 const page=z.strictObject({page:z.coerce.number().int().min(1).max(1000000).default(1),pageSize:z.coerce.number().int().min(1).max(100).default(25)});
 app.get(`${API_BASE}/integration/events`,(req,res)=>{const q=validate(page,req.query);res.json({items:core.db.prepare('SELECT event_id,event_type,source_entity_id,source_version,occurred_at,fingerprint,processed_at,outcome,result FROM integration_events WHERE dealer_id=? AND outlet_id=? ORDER BY processed_at DESC,event_id LIMIT ? OFFSET ?').all(...scope,q.pageSize,(q.page-1)*q.pageSize).map(r=>({...r,result:JSON.parse(String(r.result)) as unknown})),total:Number(core.db.prepare('SELECT count(*) n FROM integration_events WHERE dealer_id=? AND outlet_id=?').get(...scope)?.n??0),...q});});
 app.get(`${API_BASE}/integration/export`,(req,res)=>{const q=validate(page.extend({entity:z.enum(['appointments','interactions','tasks','conversions'])}),req.query);const table={appointments:'appointments',interactions:'customer_interactions',tasks:'follow_up_tasks',conversions:'opportunity_conversions'}[q.entity];res.json({synthetic:true,...q,total:Number(core.db.prepare(`SELECT count(*) n FROM ${table} WHERE dealer_id=? AND outlet_id=?`).get(...scope)?.n??0),items:core.db.prepare(`SELECT data FROM ${table} WHERE dealer_id=? AND outlet_id=? ORDER BY id LIMIT ? OFFSET ?`).all(...scope,q.pageSize,(q.page-1)*q.pageSize).map(r=>JSON.parse(String(r.data)) as unknown)});});
 app.get(`${API_BASE}/integration/status`,(_req,res)=>res.json({synthetic:true,externalDmsConnected:false,businessDate:runtime.clock.today(),operationalNow:operations.operationalNow(),ai:runtime.status(),calendar:operations.policy(),policies:core.db.prepare('SELECT id,version,name FROM service_policies WHERE dealer_id=? ORDER BY id,version LIMIT 100').all(core.scope.dealerId),restoration:{available:false,reason:'No reset endpoint. Restore a consistent synthetic backup offline only after explicit confirmation; preserve migrations.'},eventTypes:['customer.updated','vehicle.updated','service.completed','contract.activated','advice.fulfilled','parts.updated','complaint.resolved','conversion.corrected','conversion.reversed']}));
}

