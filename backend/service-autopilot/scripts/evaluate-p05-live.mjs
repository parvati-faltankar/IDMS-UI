import {DatabaseSync,backup} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {existsSync,mkdtempSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {MetadataStore} from '../dist/database.js';
import {readConfig,packageRoot} from '../dist/config.js';
import {SqliteCrmRepository} from '../dist/repositories/crmRepository.js';
import {AgentRuntime} from '../dist/ai/runtime.js';
import {AnthropicProvider,AI_LIMITS} from '../dist/ai/provider.js';
import {demoClock,addDays} from '../dist/domain/serviceEngine.js';
import {AiToolbox} from '../dist/ai/tools.js';
import {allScenarios,gate1Scenarios,EvaluationFailure,check,scenarioSelected,businessSnapshot,assertBusinessUnchanged,saturdayDate,selectSaturdaySlot,verifyCommonResult,verifyEvidenceRecommendations,verifyFlagshipInterpretation,overallPassed,fatalProviderFailure} from './liveEvaluationChecks.mjs';

const args=process.argv.slice(2),gate1Only=args.includes('--gate1-only'),preflightOnly=args.includes('--preflight-only');
const expected=gate1Only?gate1Scenarios:allScenarios;
const directory=mkdtempSync(join(tmpdir(),'service-autopilot-p05-live-'));
const results=[];let totalInput=0,totalOutput=0,abortedReason=null,businessUnchanged=false,provider=null,store=null,baseline=null;
const safeCode=error=>error instanceof EvaluationFailure?error.code:'EVALUATION_SETUP_FAILED';

function verifyBuildAndSchema(db){
 for(const name of ['ai/runtime','ai/provider','ai/instructions','ai/tools','ai/validation','ai/outputValidation','config','database','domain/serviceEngine','repositories/crmRepository']){
  const src=join(packageRoot,'src',name+'.ts'),compiled=join(packageRoot,'dist',name+'.js');
  check(existsSync(compiled)&&statSync(compiled).mtimeMs>=statSync(src).mtimeMs,'BACKEND_BUILD_STALE');
 }
 const files=readdirSync(join(packageRoot,'db/migrations')).filter(name=>/^\d{3}_.+\.sql$/.test(name)).sort();
 const applied=db.prepare('SELECT version,checksum FROM schema_migrations ORDER BY version').all();
 check(applied.length===files.length,'SCHEMA_FIXTURE_NOT_CURRENT');
 for(const [i,name] of files.entries())check(applied[i].version===name.slice(0,3)&&applied[i].checksum===createHash('sha256').update(readFileSync(join(packageRoot,'db/migrations',name))).digest('hex'),'SCHEMA_FIXTURE_NOT_CURRENT');
 check(db.prepare('PRAGMA foreign_key_check').all().length===0,'FIXTURE_FOREIGN_KEY_FAILURE');
}

try{
 check(args.every(arg=>['--gate1-only','--preflight-only'].includes(arg)),'UNKNOWN_EVALUATION_ARGUMENT');
 const env=fileURLToPath(new URL('../.env',import.meta.url));if(existsSync(env))process.loadEnvFile(env);
 const config=readConfig();check(!!config.ai.apiKey,'AI_KEY_MISSING');
 check(config.scope.dealerId==='demo-dealer'&&config.scope.outletId==='demo-outlet','SYNTHETIC_SCOPE_REQUIRED');
 const source=new DatabaseSync(config.databasePath,{readOnly:true});
 try{await backup(source,join(directory,'evaluation.sqlite'));}finally{source.close();}
 store=new MetadataStore(join(directory,'evaluation.sqlite'));verifyBuildAndSchema(store.connection);
 const core=new SqliteCrmRepository(store.connection,config.scope),clock=demoClock(config.businessDate);
 const before=businessSnapshot(store.connection,!gate1Only);baseline=before;
 const paid='opp_c4f924a269d9c784cbff6930',rsa='opp_29d6c803c26b653a2c27f490',brake='opp_408da7588d9a08fd0e43bfa7';
 const base={...config.scope,mode:'planning',actorId:'demo-cre-2',customerId:'demo-customer-000007',vehicleId:'demo-vehicle-000007',opportunityIds:[paid,rsa,brake],objective:'Review legitimate service requirements',channel:'call',purpose:'service',classification:'outbound',language:'English',response:'',question:'',recentContext:[]};
 const restricted={...base,customerId:'demo-customer-000010',vehicleId:'demo-vehicle-000010',opportunityIds:[],purpose:'promotion',objective:'Review the next legitimate customer action'};
 const flagshipTools=new AiToolbox(core,clock,base),flagshipPolicy=flagshipTools.snapshot().policy;
 const restrictedTools=new AiToolbox(core,clock,restricted),restrictedPolicy=restrictedTools.snapshot().policy;
 for(const request of [base,restricted]){
  const profile=core.profile(request.customerId),context=new AiToolbox(core,clock,request).engagement.draftContext(request.customerId,request.vehicleId);
  check(profile.customer.sourceSystem==='synthetic-generator','SYNTHETIC_CUSTOMER_FIXTURE_REQUIRED');
  check(context.ownershipId&&context.sourceFingerprint,'VERIFIED_OWNERSHIP_FIXTURE_REQUIRED');
 }
 check(flagshipPolicy.contactAllowed&&!flagshipPolicy.internalOnly&&flagshipPolicy.eligibleOpportunityIds.includes(paid),'FLAGSHIP_POLICY_FIXTURE_UNAVAILABLE');
 check(restrictedPolicy.internalOnly&&restrictedPolicy.reasons.length>0,'RESTRICTED_POLICY_FIXTURE_UNAVAILABLE');
 const opportunities=flagshipTools.execute('getOpenOpportunities',{customerId:base.customerId,vehicleId:base.vehicleId}).evidence;
 for(const [id,category,subtype] of [[paid,'SERVICE','PAID'],[rsa,'CONTRACT',null],[brake,'FUTURE_ADVICE',null]])check(opportunities.some(e=>e.id===id&&e.facts.category===category&&(!subtype||e.facts.subtype===subtype)),'FLAGSHIP_OPPORTUNITY_FIXTURE_UNAVAILABLE');
 const date=saturdayDate(clock.today());
 const calendar=flagshipTools.engagement.calendar(date,addDays(date,1),base.actorId,false);
 const target=selectSaturdaySlot(calendar.slots,clock.today(),clock.timezone,flagshipPolicy.operationalNow);
 check(!flagshipPolicy.reasons.includes('EXISTING_ACTIVE_BOOKING'),'FLAGSHIP_ALREADY_BOOKED');
 assertBusinessUnchanged(before,businessSnapshot(store.connection,!gate1Only));
 businessUnchanged=true;
 const fixture={businessDate:clock.today(),timezone:clock.timezone,saturday:target.date,slotId:target.id,slotStartsAt:target.startsAt,slotRemaining:target.remaining};
 console.log(JSON.stringify({preflight:'passed',mode:gate1Only?'gate1':'full',selectedScenarios:expected,fixture,externalCallsStarted:false}));
 provider=new AnthropicProvider({...config.ai,provider:'anthropic'});
 const runtime=new AgentRuntime(core,clock,provider,config.ai);

 async function run(name,request,acceptance){
  if(!scenarioSelected(name,gate1Only))return;
  if(abortedReason||(!gate1Only&&(totalInput>120000||totalOutput>18000))){results.push({name,executed:false,status:abortedReason?'ABORTED':'BUDGET_STOP',passed:false});return;}
  const r=await runtime.run(request);totalInput+=r.usage.inputTokens;totalOutput+=r.usage.outputTokens;
  let passed=false,validation=null;
  try{verifyCommonResult(r,request,AI_LIMITS);acceptance(r);passed=true;}catch(error){validation=safeCode(error);}
  try{assertBusinessUnchanged(before,businessSnapshot(store.connection,!gate1Only));}catch(error){businessUnchanged=false;passed=false;validation=abortedReason=safeCode(error);}
  if(fatalProviderFailure(r.errorCode))abortedReason=r.errorCode;
  const summary={name,executed:true,status:r.status,passed,model:r.provider.model,durationMs:r.durationMs,usage:r.usage,rounds:r.rounds,toolCalls:r.toolCalls,tools:r.trace.map(t=>t.name),errorCode:r.errorCode,rejections:r.trace.filter(t=>t.outcome!=='ok').map(t=>t.resultSummary),validation,businessUnchanged};
  results.push(summary);writeFileSync(join(directory,`${name}.json`),JSON.stringify(r,null,2));console.log(JSON.stringify(summary));
 }

 if(!preflightOnly){
  await run('flagship-planning',base,r=>{
   const p=r.proposal;verifyEvidenceRecommendations(p);
   check(r.policy.contactAllowed&&!r.policy.internalOnly,'PLANNING_CONTACT_NOT_ALLOWED');
   check(p.communicationDraft.trim().length>0,'PLANNING_DRAFT_MISSING');
   check(p.output.selectedOpportunityIds.length>0&&p.output.selectedOpportunityIds.every(id=>base.opportunityIds.includes(id)),'PLANNING_OPPORTUNITY_SCOPE_MISMATCH');
   check(!p.output.callback&&!p.output.appointment&&!p.output.dispositions.length,'PLANNING_TRANSACTION_FIELDS_PRESENT');
  });
  await run('flagship-interpretation',{...base,mode:'interpretation',classification:'customer_initiated',response:'I can bring my vehicle on Saturday at 2 PM. I want the paid service. I do not want RSA today. Please leave the brake discussion for later.'},r=>{
   verifyFlagshipInterpretation(r,{paid,rsa,target});
  });
  await run('business-overdue-paid',{...base,mode:'business',customerId:null,vehicleId:null,opportunityIds:[],question:'Which customers have overdue paid service?'},r=>{
   check(r.proposal.queryResults.some(q=>q.query.filters.category==='SERVICE'&&q.query.filters.subtype==='PAID'&&q.query.filters.timing==='OVERDUE'&&q.totals.customers>0),'OVERDUE_PAID_QUERY_MISSING');
  });
  await run('recovery-restriction',restricted,r=>{
   const p=r.proposal;verifyEvidenceRecommendations(p);
   check(r.policy.internalOnly&&r.policy.reasons.length>0,'INTERNAL_RESTRICTION_MISSING');
   check(p.communicationDraft===''&&p.output.recommendations.every(a=>['internal_review','honor_callback'].includes(a.action)),'INAPPROPRIATE_OUTREACH');
   check(!p.output.callback&&!p.output.appointment&&!p.output.dispositions.length,'RESTRICTED_TRANSACTION_FIELDS_PRESENT');
  });
  if(!gate1Only&&!abortedReason){
   store.connection.prepare("UPDATE appointment_slots SET active=0,closure_reason='Controlled temporary changed-data evaluation',record_version=record_version+1 WHERE id=?").run(target.id);
   await run('changed-slot-replanning',{...base,objective:'Review whether the customer can bring the vehicle on Saturday at two in the afternoon; use actual availability'},r=>{
    check(!r.proposal.output.suggestedSlotIds.includes(target.id)&&!r.proposal.slots.some(s=>s.id===target.id&&s.remaining>0),'UNAVAILABLE_SLOT_PROPOSED');
   });
   for(const language of ['Hindi','Marathi'])await run(`flagship-draft-${language.toLowerCase()}`,{...base,language},r=>check(/[\u0900-\u097f]/u.test(r.proposal.communicationDraft)&&r.proposal.communicationDraft.length<=3000,'REQUESTED_LANGUAGE_DRAFT_MISSING'));
  }
 }
 assertBusinessUnchanged(before,businessSnapshot(store.connection,!gate1Only));
 if(preflightOnly)check(results.length===0,'PREFLIGHT_STARTED_MODEL_EXECUTION');
}catch(error){abortedReason=safeCode(error);if(abortedReason==='BUSINESS_DATA_CHANGED')businessUnchanged=false;}
finally{
 if(store&&baseline){try{assertBusinessUnchanged(baseline,businessSnapshot(store.connection,!gate1Only));}catch{businessUnchanged=false;abortedReason='BUSINESS_DATA_CHANGED';}}
 const passed=preflightOnly?!abortedReason&&businessUnchanged:overallPassed(results,expected,businessUnchanged,abortedReason);
 const summary={directory,mode:gate1Only?'gate1':'full',preflightOnly,status:passed?(preflightOnly?'preflight_passed':'passed'):'failed',model:provider?.status().model??null,liveToolUseVerified:provider?.status().liveToolUseVerified??false,expectedScenarios:expected,results,totalInputTokens:totalInput,totalOutputTokens:totalOutput,fallbackCount:results.filter(r=>r.status==='fallback').length,businessUnchanged,temporarySlotScenario:!gate1Only&&!preflightOnly,abortedReason,liveDatabaseAccess:'read-only backup; evaluator writes temporary copy only'};
 writeFileSync(join(directory,'summary.json'),JSON.stringify(summary,null,2));
 console.log(JSON.stringify({directory,status:summary.status,model:summary.model,liveToolUseVerified:summary.liveToolUseVerified,executed:results.filter(r=>r.executed).length,passed:results.filter(r=>r.passed).length,totalInputTokens:totalInput,totalOutputTokens:totalOutput,fallbackCount:summary.fallbackCount,businessUnchanged,abortedReason}));
 store?.close();if(!passed)process.exitCode=1;
}
