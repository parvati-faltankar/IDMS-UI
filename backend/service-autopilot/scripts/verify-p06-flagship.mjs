// Every business mutation and AI run is against a consistent isolated copy. No live booking/import.
import assert from 'node:assert/strict';
import { DatabaseSync, backup } from 'node:sqlite';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MetadataStore } from '../dist/database.js';
import { readConfig } from '../dist/config.js';
import { SqliteCrmRepository } from '../dist/repositories/crmRepository.js';
import { AgentRuntime } from '../dist/ai/runtime.js';
import { AnthropicProvider } from '../dist/ai/provider.js';
import { investigateGrowth } from '../dist/ai/growthInvestigation.js';
import { EngagementService } from '../dist/services/engagementService.js';
import { GrowthService } from '../dist/services/growthService.js';
import { createApp } from '../dist/app.js';
const env=fileURLToPath(new URL('../.env',import.meta.url));if(existsSync(env))process.loadEnvFile(env);
const config=readConfig(),directory=mkdtempSync(join(tmpdir(),'service-autopilot-p06-flagship-'));
const source=new DatabaseSync(config.databasePath,{readOnly:true});await backup(source,join(directory,'isolated.sqlite'));source.close();
const store=new MetadataStore(join(directory,'isolated.sqlite'));store.migrate();let day=config.businessDate;
const clock={today:()=>day,now:()=>new Date().toISOString(),timezone:'Asia/Kolkata'},core=new SqliteCrmRepository(store.connection,config.scope),engagement=new EngagementService(core,clock),growth=new GrowthService(core,clock),provider=new AnthropicProvider(config.ai),runtime=new AgentRuntime(core,clock,provider,config.ai);
const paid='opp_c4f924a269d9c784cbff6930',rsa='opp_29d6c803c26b653a2c27f490',brake='opp_408da7588d9a08fd0e43bfa7',customerId='demo-customer-000007',vehicleId='demo-vehicle-000007',actorId='demo-cre-2';
const response='I can bring my vehicle on Saturday at 2 PM. I want the paid service. I do not want RSA today. Please leave the brake discussion for later.';
const read=id=>JSON.parse(core.db.prepare('SELECT data FROM opportunities WHERE id=?').get(id).data);
const count=table=>Number(core.db.prepare(`SELECT count(*) n FROM ${table}`).get().n);
const base={...config.scope,mode:'planning',actorId,customerId,vehicleId,opportunityIds:[paid,rsa,brake],objective:'Review legitimate maintenance requirements',channel:'call',purpose:'service',classification:'outbound',language:'English',response:'',question:'',recentContext:[]};
const live=[];const liveRequested=process.argv.includes('--live-ai')&&provider.kind==='anthropic';
const record=(name,r)=>{writeFileSync(join(directory,`${name}.json`),JSON.stringify(r,null,2));const entry={name,status:r.status,model:r.provider.model,liveToolUseVerified:r.provider.liveToolUseVerified,tools:r.trace.map(t=>t.name),message:r.message,usage:r.usage};live.push(entry);console.log(JSON.stringify(entry));};
let server;
try{
 engagement.initialize();
 if(liveRequested){record('engagement-plan',await runtime.run(base));record('interpret-response',await runtime.run({...base,mode:'interpretation',classification:'customer_initiated',response}));}
 const ctx=engagement.draftContext(customerId,vehicleId),slot=engagement.calendar('2026-12-12','2026-12-13',actorId).slots.find(s=>s.startsAt==='2026-12-12T08:30:00.000Z');assert.ok(slot&&slot.remaining>0);
 const conversionBefore=count('opportunity_conversions');const result=engagement.save({...config.scope,idempotencyKey:'p06-flagship-reviewed-booking',actorId,customerId,vehicleId,ownershipId:ctx.ownershipId,sourceFingerprint:ctx.sourceFingerprint,humanApproved:true,classification:'customer_initiated',classificationEvidence:'Actual established synthetic customer response, independently reviewed.',channel:'call',purpose:'service',status:'connected',occurredAt:ctx.operationalNow,response,notes:'P06 isolated end-to-end verification.',dispositions:[{opportunityId:paid,expectedVersion:read(paid).recordVersion,outcome:'accepted',evidence:'I want the paid service.',permanentScope:'none',callbackAgreed:false},{opportunityId:rsa,expectedVersion:read(rsa).recordVersion,outcome:'declined',evidence:'I do not want RSA today.',permanentScope:'none',callbackAgreed:false}],followUp:null,booking:{serviceType:'PAID',concerns:'Scheduled maintenance',date:slot.date,slotId:slot.id,expectedSlotVersion:slot.recordVersion,pickupRequired:false,dropRequired:false,transportInstructions:'',opportunityIds:[paid],customerAccepted:true,acceptanceEvidence:'Customer explicitly accepts Saturday 2 PM paid service and self drop.'}});
 assert.equal(result.appointment.startsAt,'2026-12-12T08:30:00.000Z');assert.equal(count('opportunity_conversions'),conversionBefore);assert.equal(read(paid).lifecycle,'IN_PROGRESS');assert.equal(read(rsa).lifecycle,'DECLINED');const brakeBefore=read(brake);
 server=createApp(store,{scope:config.scope,clock},{config:config.ai,provider}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const url=`http://127.0.0.1:${server.address().port}/api/service-autopilot/v1`;
 const scenario=await (await fetch(`${url}/integration/scenarios/flagship-paid`)).json();assert.ok(scenario.event);
 day='2026-12-13'; // Sunday morning operational clock, after Saturday's verified 16:00 fulfilment.
 const post=()=>fetch(`${url}/integration/events`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(scenario.event)});
 const imported=await post();const receipt=await imported.json();assert.equal(imported.status,201,JSON.stringify(receipt));assert.equal(receipt.conversion.revenuePaise,120000);assert.equal(receipt.conversion.contributionPaise,45000);assert.equal(count('opportunity_conversions'),conversionBefore+1);assert.equal(read(paid).lifecycle,'COMPLETED');assert.equal(read(rsa).lifecycle,'DECLINED');assert.equal(read(brake).lifecycle,brakeBefore.lifecycle);
 const next=core.opportunities({q:'',page:1,pageSize:100,sort:'due_asc',currentOnly:true,vehicleId}).items.find(o=>o.opportunityType==='SERVICE');assert.ok(next&&next.id!==paid);assert.equal(next.sourceId,scenario.event.sourceEntityId);
 const duplicate=await post();assert.equal(duplicate.status,200);assert.equal((await duplicate.json()).duplicate,true);assert.equal(count('opportunity_conversions'),conversionBefore+1);
 const filter={from:'2026-12-01',to:'2026-12-14'},dashboard=growth.dashboard(filter),realized=dashboard.sections.find(s=>s.key==='realized').metrics;assert.equal(realized.verifiedFulfilled,1);assert.equal(realized.realizedRevenuePaise,120000);assert.equal(realized.realizedContributionPaise,45000);
 if(liveRequested)record('growth-investigation',await investigateGrowth(runtime,{actorId,filter}));
 assert.deepEqual(core.db.prepare('PRAGMA foreign_key_check').all(),[]);
 const summary={directory,isolatedDatabase:true,liveDatabaseMutated:false,flagship:'PASS',appointmentId:result.appointment.id,bookingConversions:conversionBefore,conversion:receipt.conversion,nextMaintenance:{id:next.id,dueDate:next.dueDate,dueKm:next.dueKm,sourceId:next.sourceId},rsaLifecycle:read(rsa).lifecycle,brakeLifecycle:read(brake).lifecycle,duplicateNoop:true,realized,liveAi:live,liveRequested};writeFileSync(join(directory,'summary.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));
}finally{if(server)await new Promise(resolve=>server.close(resolve));store.close();}
