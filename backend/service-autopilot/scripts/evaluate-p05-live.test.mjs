import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {allScenarios,gate1Scenarios,scenarioSelected,businessSnapshot,assertBusinessUnchanged,saturdayDate,selectSaturdaySlot,overallPassed,fatalProviderFailure,verifyCommonResult,verifyEvidenceRecommendations,verifyFlagshipInterpretation} from './liveEvaluationChecks.mjs';

test('Gate 1 selects exactly three scenarios; full evaluation retains every scenario',()=>{
 assert.deepEqual(allScenarios.filter(name=>scenarioSelected(name,true)),gate1Scenarios);
 assert.deepEqual(allScenarios.filter(name=>scenarioSelected(name,false)),allScenarios);
 assert.equal(scenarioSelected('unknown',false),false);
});
test('Business snapshots preserve existing records and allow only AI audit changes',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec("CREATE TABLE appointments(id TEXT,value TEXT); INSERT INTO appointments VALUES('existing','confirmed'); CREATE TABLE ai_runs(id TEXT); CREATE TABLE ai_proposals(id TEXT);");
  const before=businessSnapshot(db);assert.equal(before.appointments.count,1);
  db.exec("INSERT INTO ai_runs VALUES('run'); INSERT INTO ai_proposals VALUES('proposal');");
  assertBusinessUnchanged(before,businessSnapshot(db));
  db.exec("UPDATE appointments SET value='cancelled';");
  assert.throws(()=>assertBusinessUnchanged(before,businessSnapshot(db)),/BUSINESS_DATA_CHANGED/);
 }finally{db.close();}
});
test('Gate 1 detects slot changes, added tables, and same-count record replacement',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec("CREATE TABLE appointment_slots(id TEXT,value TEXT); INSERT INTO appointment_slots VALUES('slot','open');");
  const before=businessSnapshot(db);
  db.exec("UPDATE appointment_slots SET value='closed';");
  assert.throws(()=>assertBusinessUnchanged(before,businessSnapshot(db)),/BUSINESS_DATA_CHANGED/);
  db.exec("UPDATE appointment_slots SET value='open'; CREATE TABLE unexpected(id TEXT);");
  assert.throws(()=>assertBusinessUnchanged(before,businessSnapshot(db)),/BUSINESS_DATA_CHANGED/);
 }finally{db.close();}
});
test('Snapshot content is independent of insertion order',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec('CREATE TABLE records(id INTEGER); INSERT INTO records VALUES(2),(1);');const before=businessSnapshot(db);
  db.exec('DELETE FROM records; INSERT INTO records VALUES(1),(2);');assertBusinessUnchanged(before,businessSnapshot(db));
 }finally{db.close();}
});
test('Saturday selection uses business date, timezone, actual availability and future time',()=>{
 assert.equal(saturdayDate('2026-12-10'),'2026-12-12');
 assert.equal(saturdayDate('2026-12-12'),'2026-12-12');
 assert.equal(saturdayDate('2026-12-13'),'2026-12-19');
 const slot={id:'slot',date:'2026-12-19',startsAt:'2026-12-19T08:30:00.000Z',active:true,remaining:1};
 assert.equal(selectSaturdaySlot([slot],'2026-12-13','Asia/Kolkata','2026-12-13T03:30:00Z').id,'slot');
 for(const slots of [[],[{...slot,remaining:0}],[{...slot,active:false}],[slot,{...slot,id:'other'}]])assert.throws(()=>selectSaturdaySlot(slots,'2026-12-13','Asia/Kolkata','2026-12-13T03:30:00Z'),/SATURDAY_SLOT_FIXTURE/);
 assert.throws(()=>selectSaturdaySlot([slot],'2026-12-13','UTC','2026-12-13T03:30:00Z'),/SATURDAY_SLOT_FIXTURE/);
 assert.throws(()=>selectSaturdaySlot([slot],'2026-12-19','Asia/Kolkata','2026-12-19T09:00:00Z'),/SATURDAY_SLOT_FIXTURE/);
});
test('Overall success rejects fallback, missing, duplicate, aborted or mutated runs',()=>{
 const results=gate1Scenarios.map(name=>({name,executed:true,passed:true,status:'completed'}));
 assert.equal(overallPassed(results,gate1Scenarios,true,null),true);
 for(const altered of [results.slice(1),[...results,results[0]],results.map((r,i)=>i? r:{...r,status:'fallback'}),results.map((r,i)=>i? r:{...r,passed:false})])assert.equal(overallPassed(altered,gate1Scenarios,true,null),false);
 assert.equal(overallPassed(results,gate1Scenarios,false,null),false);
 assert.equal(overallPassed(results,gate1Scenarios,true,'AI_ACCESS_REJECTED'),false);
 assert.equal(fatalProviderFailure('AI_RATE_LIMITED'),true);assert.equal(fatalProviderFailure('AI_INVALID_OUTPUT'),false);
});
test('Flagship acceptance rejects the observed temporary-refusal mistake despite a completed proposal',()=>{
 const target={id:'slot',date:'2026-12-19',startsAt:'2026-12-19T08:30:00Z',remaining:1};
 const result={status:'completed',proposal:{output:{dispositions:[{opportunityId:'paid',outcome:'accepted'},{opportunityId:'rsa',outcome:'declined'},{opportunityId:'brake',outcome:'unchanged'}],callback:null,appointment:{serviceType:'PAID',slotId:target.id}},slots:[target]},trace:[{name:'getAvailableSlots',outcome:'ok'}]};
 const context={paid:'paid',rsa:'rsa',target};verifyFlagshipInterpretation(result,context);
 const wrong=structuredClone(result);wrong.proposal.output.dispositions[1]={opportunityId:'rsa',outcome:'unchanged',uncertainty:'Refusal is limited to today. Permanent scope is not inferred.'};
 assert.throws(()=>verifyFlagshipInterpretation(wrong,context),/RSA_DECLINE_MISSING/);
 const changedBrake=structuredClone(result);changedBrake.proposal.output.dispositions[2].outcome='deferred';
 assert.throws(()=>verifyFlagshipInterpretation(changedBrake,context),/UNMENTIONED_OPPORTUNITY_CHANGED/);
 const inventedCallback=structuredClone(result);inventedCallback.proposal.output.callback={dueAt:'2026-12-20T09:00:00Z'};
 assert.throws(()=>verifyFlagshipInterpretation(inventedCallback,context),/INVENTED_CALLBACK/);
 const noAvailability=structuredClone(result);noAvailability.trace=[];
 assert.throws(()=>verifyFlagshipInterpretation(noAvailability,context),/AVAILABILITY_NOT_INVESTIGATED/);
});
test('Acceptance requires actual verified model execution, correct scope, limits and supported recommendations',()=>{
 const request={mode:'planning',actorId:'cre',customerId:'customer',vehicleId:'vehicle'};
 const result={mode:'planning',status:'completed',provider:{provider:'anthropic',state:'verified',liveToolUseVerified:true,model:'actual-model'},usage:{inputTokens:1,outputTokens:1},rounds:2,toolCalls:1,durationMs:100,trace:[{name:'getOpenOpportunities',outcome:'ok'}],proposal:{...request,humanConfirmationRequired:true,evidence:[{id:'e'}],output:{reason:'Relevant need',recommendations:[{explanation:'Review the need',evidenceIds:['e']}]}}};
 const limits={inputTokens:30000,outputTokens:8000,rounds:6,toolCalls:8,deadlineMs:60000};
 verifyCommonResult(result,request,limits);verifyEvidenceRecommendations(result.proposal);
 assert.throws(()=>verifyCommonResult({...result,status:'fallback'},request,limits),/PROPOSAL_NOT_COMPLETED/);
 assert.throws(()=>verifyCommonResult({...result,provider:{...result.provider,state:'test'}},request,limits),/LIVE_NATIVE/);
 assert.throws(()=>verifyCommonResult(result,{...request,vehicleId:'other'},limits),/CONTEXT_MISMATCH/);
 assert.throws(()=>verifyCommonResult({...result,usage:{inputTokens:30001,outputTokens:1}},request,limits),/LIMIT_EXCEEDED/);
 assert.throws(()=>verifyEvidenceRecommendations({...result.proposal,evidence:[]}),/EVIDENCE_MISSING/);
});
