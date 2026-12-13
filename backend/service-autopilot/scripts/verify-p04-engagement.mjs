import assert from 'node:assert/strict';
import { DatabaseSync, backup } from 'node:sqlite';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { MetadataStore } from '../dist/database.js';
import { SqliteCrmRepository } from '../dist/repositories/crmRepository.js';
import { EngagementService } from '../dist/services/engagementService.js';
import { demoClock } from '../dist/domain/serviceEngine.js';
import { readConfig } from '../dist/config.js';
import { createApp } from '../dist/app.js';
const config=readConfig(),clock=demoClock(config.businessDate),directory=mkdtempSync(join(tmpdir(),'service-autopilot-p04-api-'));
const source=new DatabaseSync(config.databasePath,{readOnly:true});await backup(source,join(directory,'flagship.sqlite'));source.close();
const store=new MetadataStore(join(directory,'flagship.sqlite'));store.migrate();
const service=new EngagementService(new SqliteCrmRepository(store.connection,config.scope),clock);service.initialize();
const server=createApp(store,{scope:config.scope,clock}).listen(0,'127.0.0.1');await once(server,'listening');
try{
 const base=`http://127.0.0.1:${server.address().port}/api/service-autopilot/v1`;
 const customerId='demo-customer-000007',vehicleId='demo-vehicle-000007';
 const context=await (await fetch(`${base}/operations/draft-context?customerId=${customerId}&vehicleId=${vehicleId}`)).json();
 const calendar=await (await fetch(`${base}/operations/calendar?from=2026-12-12&to=2026-12-13&actorId=demo-cre-1`)).json();
 const slot=calendar.slots.find(s=>s.startsAt==='2026-12-12T08:30:00.000Z');assert.equal(slot.remaining,2);
 const opportunities=store.connection.prepare('SELECT id,data FROM opportunities WHERE dealer_id=? AND customer_id=? ORDER BY id').all(config.scope.dealerId,customerId).map(r=>JSON.parse(r.data));
 const paid=opportunities.find(o=>o.id==='opp_c4f924a269d9c784cbff6930'),rsa=opportunities.find(o=>o.id==='opp_29d6c803c26b653a2c27f490');assert.ok(paid&&rsa);
 const row=(o,outcome,evidence)=>({opportunityId:o.id,expectedVersion:o.recordVersion,outcome,evidence,permanentScope:'none',callbackAgreed:false});
 const command={...config.scope,idempotencyKey:'p04-flagship-reviewed-api',actorId:'demo-cre-1',customerId,vehicleId,ownershipId:context.ownershipId,sourceFingerprint:context.sourceFingerprint,humanApproved:true,classification:'customer_initiated',classificationEvidence:'Roleplayed synthetic customer initiated this service request.',channel:'call',purpose:'service',status:'connected',occurredAt:context.operationalNow,
  response:'I can bring my vehicle on Saturday at 2 PM. I want the paid service. I do not want RSA today. Please leave the brake discussion for later.',notes:'Human-reviewed synthetic example; no brake callback or assessment agreed.',
  dispositions:[row(paid,'accepted','Customer explicitly wants the paid service.'),row(rsa,'declined','Customer does not want RSA today; this opportunity only.')],followUp:null,
  booking:{serviceType:'PAID',concerns:'',date:'2026-12-12',slotId:slot.id,expectedSlotVersion:slot.recordVersion,pickupRequired:false,dropRequired:false,transportInstructions:'',opportunityIds:[paid.id],customerAccepted:true,acceptanceEvidence:'Customer explicitly accepts Saturday 12 December 2026, 2 PM, paid service, self-drop.'}};
 const post=()=>fetch(base+'/operations/engagements',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
 const response=await post(),result=await response.json();assert.equal(response.status,201);const retry=await (await post()).json();assert.equal(retry.replayed,true);assert.equal(retry.interaction.id,result.interaction.id);
 const after=store.connection.prepare('SELECT id,data FROM opportunities WHERE dealer_id=? AND customer_id=? ORDER BY id').all(config.scope.dealerId,customerId).map(r=>JSON.parse(r.data));
 for(const before of opportunities.filter(o=>![paid.id,rsa.id].includes(o.id)))assert.deepEqual(after.find(o=>o.id===before.id),before);
 assert.equal(after.find(o=>o.id===paid.id).lifecycle,'IN_PROGRESS');assert.equal(after.find(o=>o.id===rsa.id).lifecycle,'DECLINED');
 const activity=await (await fetch(`${base}/operations/activity?customerId=${customerId}&vehicleId=${vehicleId}`)).json();assert.equal(activity.appointments.length,1);assert.equal(activity.tasks.length,0);
 assert.deepEqual(store.connection.prepare('PRAGMA foreign_key_check').all(),[]);
 const summary={httpStatus:response.status,interactionId:result.interaction.id,appointmentId:result.appointment.id,startsAt:result.appointment.startsAt,status:result.appointment.status,paidLifecycle:'IN_PROGRESS',rsaLifecycle:'DECLINED',brakeLifecycle:after.find(o=>o.id==='opp_408da7588d9a08fd0e43bfa7').lifecycle,unmentionedRecordsPreserved:opportunities.length-2,idempotentRetry:retry.replayed,taskCount:activity.tasks.length,directory};
 writeFileSync(join(directory,'actual-api-evidence.json'),JSON.stringify({summary,command,result,activity},null,2));console.log(JSON.stringify(summary,null,2));
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));store.close();}
