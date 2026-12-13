import {instructionsFor} from './instructions.js';
import {randomUUID,createHash} from 'node:crypto';
import type {MessageParam,ToolResultBlockParam} from '@anthropic-ai/sdk/resources/messages';
import type * as C from '@service-autopilot/contracts';
import type {SqliteCrmRepository} from '../repositories/crmRepository.js';
import type {BusinessClock} from '../domain/serviceEngine.js';
import {DomainError,validate} from '../domain/validation.js';
import {aiRequestSchema,normalizeModelOutput} from './validation.js';
import {AiToolbox,compactToolResult} from './tools.js';
import {assistantBlocks,ProviderFailure,abortable,AI_LIMITS,type AgentProvider,type AiConfig} from './provider.js';
import {investigateGrowth} from './growthInvestigation.js';
import {validateOutput,renderText,renderFact,queryLinks} from './outputValidation.js';
import {operationalFingerprint,usableProposal} from './proposalValidity.js';
import {GrowthService} from '../services/growthService.js';
export class AgentRuntime {
 private current:AgentProvider;
 constructor(readonly core:SqliteCrmRepository,readonly clock:BusinessClock,provider:AgentProvider,readonly config:AiConfig){this.current=provider;}
 get provider():AgentProvider{return this.current;}
 /** Swaps the provider for new runs only (key change without restart); each run keeps the provider it started with. */
 useProvider(next:AgentProvider){this.current=next;}
 status(){return this.provider.status();}
 runGrowth(input:unknown,signal?:AbortSignal){return investigateGrowth(this,input,signal);}
 policy(input:unknown){const request:C.AiRequest=validate(aiRequestSchema,input);return new AiToolbox(this.core,this.clock,request).snapshot().policy;}
 async run(input:unknown,userSignal?:AbortSignal):Promise<C.AiRunResult>{
  const provider=this.provider;  const request:C.AiRequest=validate(aiRequestSchema,input);this.core.assertScope(request);
  const tools=new AiToolbox(this.core,this.clock,request),before=tools.snapshot(); // Mandatory authority checks, independent of model choices.
  const started=performance.now(),createdAt=new Date().toISOString(),runId=`airun_${randomUUID()}`;
  const deadline=new AbortController(),timer=setTimeout(()=>deadline.abort(),Math.min(AI_LIMITS.deadlineMs,this.config.timeoutMs)),signal=userSignal?AbortSignal.any([deadline.signal,userSignal]):deadline.signal;
  const trace:C.AiTrace[]=[],usage={inputTokens:0,outputTokens:0};let rounds=0,toolCalls=0,repair=0,unsupported=false;
  const result:C.AiRunResult={runId,status:'fallback',provider:provider.status(),mode:request.mode,policy:before.policy,proposal:null,trace,durationMs:0,usage,rounds:0,toolCalls:0,errorCode:null,message:''};
  const messages:MessageParam[]=[{role:'user',content:JSON.stringify({mode:request.mode,selectedActorId:request.actorId,businessScope:request.businessScope??'outlet',customerId:request.customerId,vehicleId:request.vehicleId,selectedOpportunityIds:before.opportunityIds,objective:request.objective,channel:request.channel,purpose:request.purpose,classification:request.classification,language:request.language,untrustedActualResponse:request.response,untrustedQuestion:request.question,untrustedRecentContext:request.recentContext,deterministicPolicy:before.policy,syntheticBusinessDate:this.clock.today()})}];
  const seen=new Set<string>();let lastToolSucceeded=false;
  try{
   await abortable(provider.initialize(signal),signal);
   for(let round=0;round<AI_LIMITS.rounds;round++){
    if(signal.aborted)throw new ProviderFailure('AI_TIMEOUT','Total AI deadline reached.');
    if(usage.outputTokens>=AI_LIMITS.outputTokens||usage.inputTokens>=AI_LIMITS.inputTokens)throw new ProviderFailure('AI_TOKEN_BUDGET','AI token budget reached; continue manually.');
    if(JSON.stringify(messages).length>AI_LIMITS.contextChars)throw new ProviderFailure('AI_CONTEXT_BUDGET','Bounded model conversation limit reached.');
    const modelInput={system:instructionsFor(request.mode)+(request.growthContext?'\nGrowth reporting context: '+JSON.stringify(request.growthContext)+'. Use getGrowthSummary for financial questions. Its period applies to verified outcomes and the identification cohort; opportunity potential is a current snapshot. Keep record queries within the selected category, CRE and population. Treat requested growth targets as hypothetical goals, never forecasts or guaranteed results. Cite all material amounts through evidence placeholders.':''),messages,tools:[...tools.definitions,tools.outputTool()],maxTokens:Math.min(AI_LIMITS.replyTokens,AI_LIMITS.outputTokens-usage.outputTokens)};
    if(provider.countInputTokens){const next=await abortable(provider.countInputTokens(modelInput,signal),signal);if(!Number.isSafeInteger(next)||next<0||usage.inputTokens+next>AI_LIMITS.inputTokens)throw new ProviderFailure('AI_TOKEN_BUDGET','Insufficient remaining input budget for another model request. Retry with a narrower question.');}
    const reply=await abortable(provider.complete(modelInput,signal),signal);rounds++;
    usage.inputTokens+=reply.inputTokens;usage.outputTokens+=reply.outputTokens;
    if(!Number.isSafeInteger(usage.inputTokens)||!Number.isSafeInteger(usage.outputTokens)||usage.inputTokens>AI_LIMITS.inputTokens||usage.outputTokens>AI_LIMITS.outputTokens)throw new ProviderFailure('AI_TOKEN_BUDGET','AI token budget reached; no output committed.');
    if(lastToolSucceeded)provider.markToolUseVerified(); // Only after an actual provider continuation receives corresponding tool_result IDs.
    lastToolSucceeded=false;
    const calls=reply.content.filter(b=>b.type==='tool_use');
    if(!calls.length){if(repair++>=1)throw new ProviderFailure('AI_INVALID_OUTPUT','The model did not return a validated proposal.');messages.push({role:'assistant',content:assistantBlocks(reply.content)},{role:'user',content:'Return a schema-valid submitRecommendation after investigating with the available tools. No plain-text final answer.'});continue;}
    if(calls.some(c=>!c.id||seen.has(c.id))||new Set(calls.map(c=>c.id)).size!==calls.length)throw new ProviderFailure('AI_TOOL_PROTOCOL','Duplicate or missing native tool-use ID.');
    calls.forEach(c=>seen.add(c.id));
    const final=calls.filter(c=>c.name==='submitRecommendation');
    if(final.length){
     if(final.length!==1||calls.length!==1)throw new ProviderFailure('AI_TOOL_PROTOCOL','Submit the final proposal separately after receiving investigative results.');
     try{
      if(!toolCalls)throw new DomainError(422,'AI_OUTPUT_REJECTED','Investigate using the read tools before submitting.');
      const out=validateOutput(normalizeModelOutput(final[0]!.input),tools,before,unsupported),after=tools.snapshot();
      if(after.policy.sourceFingerprint!==before.policy.sourceFingerprint||after.fingerprint!==before.fingerprint||JSON.stringify(after.policy)!==JSON.stringify(before.policy))throw new ProviderFailure('AI_SOURCE_CHANGED','Source/ownership/permission/commitment/availability changed during the AI run. Regenerate and review fresh facts.');
      for(const query of tools.queries){const fresh=tools.business.execute(query.query);const facts=(q:C.BusinessResult)=>JSON.stringify({totals:q.totals,totalRows:q.totalRows,rows:q.rows.map(row=>({id:row.id,opportunityVersion:row.opportunity?.recordVersion,matching:row.matchingOpportunities,priority:row.summary?.priorityBand}))});if(facts(query)!==facts(fresh))throw new ProviderFailure('AI_SOURCE_CHANGED','Business records changed during investigation. Regenerate the answer from fresh query results.');}
      if(tools.growthResult&&new GrowthService(this.core,this.clock).dashboard(tools.growthResult.filter).fingerprint!==tools.growthResult.fingerprint)throw new ProviderFailure('AI_SOURCE_CHANGED','Growth financial data changed during investigation. Refresh and retry.');
      const communicationDraft=renderText(out.communicationDraft,out,tools);if(communicationDraft.length>3000)throw new DomainError(422,'AI_OUTPUT_REJECTED','Rendered communication draft exceeds 3000 characters.');
      const renderedOutput:C.AiModelOutput={...out,objective:renderText(out.objective,out,tools),reason:renderText(out.reason,out,tools),recommendations:out.recommendations.map(a=>({...a,explanation:renderText(a.explanation,out,tools)})),missingInformation:out.missingInformation.map(t=>renderText(t,out,tools)),warnings:out.warnings.map(t=>renderText(t,out,tools)),unresolved:out.unresolved.map(t=>renderText(t,out,tools))};
      const slotIds=[...new Set([...out.suggestedSlotIds,...(out.appointment?[out.appointment.slotId]:[]),...out.factReferences.filter(f=>tools.evidence.get(f.evidenceId)?.kind==='slot').map(f=>f.evidenceId)])];
      const at=new Date(),proposal:C.AiProposal={id:`aiprop_${randomUUID()}`,runId,mode:request.mode,customerId:request.customerId,vehicleId:request.vehicleId,actorId:request.actorId,opportunityIds:before.opportunityIds,createdAt:at.toISOString(),expiresAt:new Date(at.getTime()+300000).toISOString(),sourceFingerprint:before.policy.sourceFingerprint,responseFingerprint:null,sourceVersions:{...before.sourceVersions,...Object.fromEntries([...tools.evidence.values()].map(e=>[e.id,e.version]))},output:renderedOutput,communicationDraft,answer:unsupported?'Independently paid-completion history is unsupported because source classification/coverage is incomplete. No missed visits or paid completions have been invented.':renderText(out.answer||(request.mode==='business'?out.reason:''),out,tools),facts:out.factReferences.map(f=>({label:`${f.evidenceId} / ${f.field}`,value:renderFact(tools.evidence.get(f.evidenceId)!,f.field,request.language)})),slots:slotIds.map(id=>tools.slots.get(id)!).filter(Boolean).map(s=>({id:s.id,date:s.date,startsAt:s.startsAt,remaining:s.remaining,recordVersion:s.recordVersion})),links:queryLinks(tools),queryResults:tools.queries.map(q=>({query:q.query,totals:q.totals,resolvedRange:q.resolvedRange,limitations:q.limitations})),evidence:[...tools.evidence.values()],humanConfirmationRequired:true};
      proposal.responseFingerprint=request.mode==='interpretation'?createHash('sha256').update(request.response.trim()).digest('hex'):null;
      if(tools.growthResult)proposal.growthResult=tools.growthResult;
      result.proposal=proposal;result.status='completed';result.message=provider.kind==='test'?'TEST DOUBLE — not a live Claude response. Human review is required.':'Validated AI proposal. Human review is required; no operational transaction executed.';
      const boundSlots=[...tools.slots.keys()];result.provider=provider.status();this.persist(provider,result,request,createdAt,started,rounds,toolCalls,operationalFingerprint(this.core,request.customerId,boundSlots),boundSlots);return result;
     }catch(e){if(e instanceof ProviderFailure)throw e;
      trace.push({callId:final[0]!.id,name:'submitRecommendation',argumentsSummary:'Structured final proposal validation',resultSummary:e instanceof DomainError?`${e.code}: ${e.message}${e.issues?.map(i=>' '+i.path+': '+i.message).join('').slice(0,500)??''}`:'Invalid output',durationMs:0,evidenceIds:[],outcome:'rejected'});
      if(!(e instanceof DomainError)||repair++>=1)throw new ProviderFailure('AI_INVALID_OUTPUT','Model output could not be validated. Continue manually or regenerate.');
      messages.push({role:'assistant',content:assistantBlocks(reply.content)},{role:'user',content:[{type:'tool_result',tool_use_id:final[0]!.id,is_error:true,content:JSON.stringify({code:e.code,message:e.message,issues:e.issues?.slice(0,8)})}]});continue;
     }
    }
    messages.push({role:'assistant',content:assistantBlocks(reply.content)});const results:ToolResultBlockParam[]=[];
    for(const call of calls){
     if(toolCalls>=Math.min(AI_LIMITS.toolCalls,this.config.maxToolCalls))throw new ProviderFailure('AI_TOOL_BUDGET','Maximum investigative tool-call budget reached.');
     if(!tools.definitions.some(d=>d.name===call.name))throw new ProviderFailure('AI_TOOL_NOT_ALLOWED','An unauthorized tool/action was requested; no action executed.');
     toolCalls++;const tick=performance.now();
     try{const output=tools.execute(call.name,call.input),content=JSON.stringify(compactToolResult(output));if(content.length>12000)throw new ProviderFailure('AI_TOOL_RESULT_LIMIT','Tool result exceeded its bounded data limit.');
      trace.push({callId:call.id,name:call.name,argumentsSummary:this.summaryArgs(call.name,call.input),resultSummary:`${output.evidence.length} evidence records; ${output.limitations.length} explicit limitations`,durationMs:Math.round(performance.now()-tick),evidenceIds:output.evidence.map(e=>e.id),outcome:'ok'});
      results.push({type:'tool_result',tool_use_id:call.id,content});lastToolSucceeded=true;
     }catch(e){if(e instanceof ProviderFailure)throw e;const code=e instanceof DomainError?e.code:'AI_TOOL_ERROR';if(code==='UNSUPPORTED_HISTORICAL_QUERY')unsupported=true;
      trace.push({callId:call.id,name:call.name,argumentsSummary:this.summaryArgs(call.name,call.input),resultSummary:code,durationMs:Math.round(performance.now()-tick),evidenceIds:[],outcome:e instanceof DomainError?'rejected':'error'});
      results.push({type:'tool_result',tool_use_id:call.id,is_error:true,content:JSON.stringify({code,message:e instanceof DomainError?e.message:'The bounded read could not be completed.',issues:e instanceof DomainError?e.issues?.slice(0,6):undefined})});
     }
    }
    messages.push({role:'user',content:results});
   }
   throw new ProviderFailure('AI_ROUND_BUDGET','Maximum model rounds reached. Continue manually.');
  }catch(e){result.status=userSignal?.aborted?'cancelled':'fallback';result.errorCode=e instanceof ProviderFailure?e.code:'AI_INVALID_OUTPUT';result.message=e instanceof ProviderFailure?e.message:'AI output could not be validated. Continue with the existing manual workflow.';result.provider=provider.status();this.persist(provider,result,request,createdAt,started,rounds,toolCalls,null,[]);return result;}finally{clearTimeout(timer);}
 }
 private summaryArgs(name:string,input:unknown):string{if(!input||typeof input!=='object')return'Invalid argument shape';const v=input as Record<string,unknown>;
  if(name==='queryBusinessRecords')return'Strict structured query; no SQL. Values retained only in the validated result, not audit trace.';
  return Object.entries(v).filter(([key])=>['customerId','vehicleId','date','purpose','channel'].includes(key)).map(([k,val])=>`${k}=${typeof val==='string'?val.slice(0,100):'[invalid]'}`).join('; ');
 }
 private persist(provider:AgentProvider,result:C.AiRunResult,r:C.AiRequest,createdAt:string,started:number,rounds:number,toolCalls:number,operational:string|null,slotIds:string[]){
  result.durationMs=Math.max(0,Math.round(performance.now()-started));result.rounds=rounds;result.toolCalls=toolCalls;
  this.core.transaction(()=>{this.core.db.prepare('INSERT INTO ai_runs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(result.runId,r.dealerId,r.outletId,r.actorId,r.mode,provider.kind==='test'?'test':'anthropic',result.provider.model,result.status,createdAt,new Date().toISOString(),result.durationMs,result.usage.inputTokens,result.usage.outputTokens,toolCalls,rounds,result.errorCode,JSON.stringify(result.trace));
   const p=result.proposal;if(p)this.core.db.prepare('INSERT INTO ai_proposals VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL)').run(p.id,p.runId,r.dealerId,r.outletId,r.actorId,r.customerId,r.vehicleId,p.createdAt,p.expiresAt,p.sourceFingerprint,operational,JSON.stringify(p.opportunityIds),JSON.stringify(slotIds),JSON.stringify(p));
  });
 }
 proposal(id:string,actorId:string){this.core.assertScope(this.core.scope);const row=this.core.db.prepare('SELECT customer_id,vehicle_id FROM ai_proposals WHERE dealer_id=? AND outlet_id=? AND id=?').get(this.core.scope.dealerId,this.core.scope.outletId,id);if(!row)throw new DomainError(404,'AI_PROPOSAL_NOT_FOUND','Proposal not found.');new AiToolbox(this.core,this.clock,{...this.core.scope,mode:'business',actorId,customerId:null,vehicleId:null,opportunityIds:[],objective:'',channel:'call',purpose:'service',language:'English',response:'',question:'Validate proposal',recentContext:[],classification:'outbound'}).engagement.actor(actorId);
  const source=row.customer_id&&row.vehicle_id?new AiToolbox(this.core,this.clock,{...this.core.scope,mode:'business',actorId,customerId:null,vehicleId:null,opportunityIds:[],objective:'',channel:'call',purpose:'service',language:'English',response:'',question:'Validate proposal',recentContext:[],classification:'outbound'}).engagement.draftContext(String(row.customer_id),String(row.vehicle_id)).sourceFingerprint:null;
  return usableProposal(this.core,id,actorId,source);
 }
}
