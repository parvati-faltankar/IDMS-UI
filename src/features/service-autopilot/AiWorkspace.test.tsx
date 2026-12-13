import { LocalizationProvider } from '../../localization';
import BusinessAssistant, { assistantLanguage, BusinessResultCards, providerLabel, sendOnEnter } from './BusinessAssistant';
import { businessMetric } from './WorkspacePresentation';
import {afterEach,expect,it,vi} from 'vitest';import {renderToStaticMarkup} from 'react-dom/server';import {MemoryRouter} from 'react-router-dom';
import type {AiRequest,AiRunResult} from '../../../packages/service-autopilot-contracts/src/index';import {isAiRunResult,isAiProposal} from '../../../packages/service-autopilot-contracts/src/index';
import AiCopilot,{AiRunView,aiScopeKey} from './AiCopilot';import AiAssistantDrawer from './AiAssistantDrawer';import {generateAi,validateAiProposal} from './api/aiClient';import {operationalQuery} from './OpportunityWorkspace';
afterEach(()=>vi.unstubAllGlobals());
const request:AiRequest={dealerId:'demo-dealer',outletId:'demo-outlet',mode:'interpretation',actorId:'demo-cre-2',customerId:'demo-customer-000007',vehicleId:'demo-vehicle-000007',opportunityIds:['paid'],objective:'',language:'English',response:'Actual response',question:'',recentContext:[],channel:'call',purpose:'service',classification:'customer_initiated'};
const fallback:AiRunResult={runId:'run1',status:'fallback',provider:{provider:'anthropic',state:'unavailable',model:null,reason:'No provider configured.',liveToolUseVerified:false,maxToolCalls:8,timeoutMs:60000},mode:'planning',policy:null,proposal:null,trace:[],durationMs:3,usage:{inputTokens:0,outputTokens:0},rounds:0,toolCalls:0,errorCode:'AI_UNAVAILABLE',message:'Continue manually; AI unavailable.'};
it('P05 customer, vehicle, actor, selected opportunities and actual response invalidate AI request identity',()=>{const keys=[request,{...request,customerId:'other'},{...request,vehicleId:'other'},{...request,actorId:'other'},{...request,opportunityIds:['other']},{...request,response:'Changed actual response'}].map(aiScopeKey);expect(new Set(keys).size).toBe(keys.length);});
it('P05 unavailable AI leaves manual fallback explicit and does not render fictional recommendations',()=>{const html=renderToStaticMarkup(<AiRunView run={fallback} draft="" onDraft={()=>{}} pending={false}/>);expect(html).toContain('Continue manually');expect(html).toContain('No tools executed');expect(html).not.toContain('Apply proposal');expect(html).not.toContain('Confirmed appointment');});
it('P05 deterministic test provider is never labelled a live Claude answer',()=>{const html=renderToStaticMarkup(<AiRunView run={{...fallback,provider:{...fallback.provider,state:'test',model:'TEST_DOUBLE'},message:'Test result'}} draft="" onDraft={()=>{}} pending={false}/>);expect(html).toContain('TEST DOUBLE');expect(html).toContain('not live Claude');});
it('P05 renders all three contextual modes, bounded input labels, language choice and investigating action',()=>{for(const mode of ['planning','interpretation','business']as const){const html=renderToStaticMarkup(<MemoryRouter><AiCopilot mode={mode} customerId={request.customerId} vehicleId={request.vehicleId} response={request.response}/></MemoryRouter>);expect(html).toContain(mode==='business'?'AI Business Assistant':mode==='planning'?'Engagement Copilot':'Interpret Customer Response');expect(html).toContain('Draft language');expect(html).toContain('Human review is required');if(mode==='business')expect(html).toContain('maxLength="1000"');}});
it('P05 assistant drawer remains inside the Service Autopilot router',()=>{const html=renderToStaticMarkup(<MemoryRouter initialEntries={['/service-autopilot/customers/demo-customer-000007?vehicleId=demo-vehicle-000007']}><LocalizationProvider><AiAssistantDrawer/></LocalizationProvider></MemoryRouter>);expect(html).toContain('AI Assistant');});
it('P05 generator transmits only request contract and explicit abort signal; timeout/rate-limit fallback is not success',async()=>{const fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify({...fallback,errorCode:'AI_RATE_LIMITED'})));vi.stubGlobal('fetch',fetch);const c=new AbortController();const result=await generateAi(request,c.signal);expect(result.status).toBe('fallback');expect(fetch.mock.calls[0]?.[0]).toContain('/ai/runs');expect(fetch.mock.calls[0]?.[1].body).toBe(JSON.stringify(request));expect(fetch.mock.calls[0]?.[1].signal).toBeInstanceOf(AbortSignal);});
it('P05 applying a proposal calls only the validation endpoint and cannot trigger P04 save',async()=>{const fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify({error:{code:'AI_PROPOSAL_EXPIRED',message:'Regenerate and review.'}}),{status:409}));vi.stubGlobal('fetch',fetch);await expect(validateAiProposal('proposal1','demo-cre-2')).rejects.toThrow('Regenerate');expect(fetch).toHaveBeenCalledTimes(1);expect(fetch.mock.calls[0]?.[0]).toContain('/ai/proposals/proposal1/validate');expect(fetch.mock.calls[0]?.[0]).not.toContain('/operations/engagements');});
it('P05 invalid response/navigation shapes are rejected instead of rendering model-provided links',()=>{expect(isAiRunResult(fallback)).toBe(true);expect(isAiRunResult({...fallback,toolCalls:9})).toBe(false);expect(isAiRunResult({...fallback,proposal:{id:'bad',links:[{label:'Unsafe',to:'javascript:alert(1)'}]}})).toBe(false);expect(isAiProposal({humanConfirmationRequired:false})).toBe(false);});
it('P05 canonical business result links retain independent AND requirements and server query rather than reducing to row counts',()=>{const q={granularity:'customerGroups',filters:{},requires:[{category:'SERVICE'},{category:'CONTRACT',productId:'RSA-DEMO'}],page:1,pageSize:10};const parsed=operationalQuery(new URLSearchParams({assistantQuery:JSON.stringify(q)}));expect(parsed.requires).toEqual(q.requires);expect(parsed.pageSize).toBe(25);});
it('P06.1B conversation composer preserves multiline and IME keyboard input',()=>{expect(sendOnEnter('Enter',false,false)).toBe(true);expect(sendOnEnter('Enter',true,false)).toBe(false);expect(sendOnEnter('Enter',false,true)).toBe(false);expect(sendOnEnter('a',false,false)).toBe(false);expect(assistantLanguage('mr-IN')).toBe('Marathi');expect(assistantLanguage('Hindi')).toBe('Hindi');expect(assistantLanguage('ar')).toBe('English');});
it('P06.1B configured provider is not claimed to be live verified',()=>{expect(providerLabel({...fallback.provider,state:'configured'})).toContain('verification pending');expect(providerLabel({...fallback.provider,state:'verified',liveToolUseVerified:false})).toContain('verification pending');expect(providerLabel({...fallback.provider,state:'verified',liveToolUseVerified:true})).toBe('Live provider verified');});
it('P06.1B conversational surface has a message log, persistent composer and explicit send without configured context',()=>{const html=renderToStaticMarkup(<MemoryRouter><BusinessAssistant customerId={null} vehicleId={null} language="English" conversation={0}/></MemoryRouter>);expect(html).toContain('role="log"');expect(html).toContain('Question');expect(html).toContain('Send');expect(html).toContain('Select a CRE');expect(html).not.toContain('Live provider verified');});
it('P06.1B structured unavailable response does not invent customer rows or actions',()=>{const html=renderToStaticMarkup(<MemoryRouter><BusinessResultCards run={fallback}/></MemoryRouter>);expect(html).toContain('could not verify an answer');expect(html).not.toContain('Actual matching totals');expect(html).not.toContain('Confirm booking');});
it('P06.1B conversational money metrics convert paise and preserve zero and unknown',()=>{expect(businessMetric('knownValuePaise',120000)).toContain('1,200.00');expect(businessMetric('customers',0)).toBe('0');expect(businessMetric('realizedRevenuePaise',null)).toBe('Estimate pending');});
it('P06.1C embeds a usable composer and suggestions without requiring a panel',()=>{const html=renderToStaticMarkup(<MemoryRouter><BusinessAssistant embedded customerId={null} vehicleId={null} language="English" conversation={0}/></MemoryRouter>);expect(html).toContain('sa-conversation--embedded');expect(html).toContain('Question');expect(html).toContain('Send');expect(html).toContain('Show overdue service opportunities');expect(html).not.toContain('How can I help with your work?');});


import {initialCre,creName} from './crePresentation';
import {resultMetrics,resultSnapshotChanged,queryDestination} from './assistantResults';
import {todayQuery,focusQuery,attentionFindings} from './TodayWorkspace';
import {createAssistantDictation,speechLanguage} from './assistantDictation';
import {currentVoiceOwner,subscribeVoiceOwner,releaseVoiceInput} from '../../components/common/voiceInputOwnership';
import type {BrowserSpeechRecognition} from '../../components/common/appShellShared';
import type {BusinessResult,TodayWorkspace as TodayData} from '../../../packages/service-autopilot-contracts/src/index';
const employee=(id:string,active=true)=>({id,name:'CRE 2',active,role:'CRE',code:id,dealerId:'demo-dealer',outletId:'demo-outlet'});
it('Today defaults to Alia without changing actor identity; explicit valid staff choice survives',()=>{
 const ops={employees:[employee('demo-cre-2'),employee('demo-cre-1')]};
 expect(initialCre(ops,'')).toBe('demo-cre-2');expect(creName(ops.employees[0])).toBe('Alia');expect(initialCre(ops,'demo-cre-1')).toBe('demo-cre-1');
 expect(initialCre({employees:[employee('demo-cre-2',false)]},'missing')).toBe('');
});
it('Today result metrics curate counts and known INR value, keeping unknown distinct from zero',()=>{
 const result={query:todayQuery('demo-cre-2'),totals:{customers:14,opportunities:20,knownValuePaise:120000,unknownValueCount:1,currency:'INR'},resolvedRange:null,limitations:[]};
 expect(resultMetrics(result).map(m=>m.label)).toEqual(['Customers','Opportunities','Expected revenue']);
 expect(resultMetrics(result)[2].value).toContain('1,200');
 expect(resultMetrics({...result,totals:{...result.totals,knownValuePaise:0}})[2].value).toBe('Estimate pending');
 expect(resultMetrics({...result,totals:{customers:14,opportunities:20}})[2].value).toBe('Estimate pending');
 expect(resultMetrics({...result,totals:{customers:14,opportunities:20,knownValuePaise:120000}})[2].value).toContain('1,200');
 expect(resultMetrics({...result,totals:{...result.totals,knownValuePaise:0,unknownValueCount:0}})[2].value).toContain('0');
});
it('Today drill-downs retain independent requirements, actor, range and restricted review needs',()=>{
 const q={...todayQuery('demo-cre-2'),requires:[{category:'SERVICE' as const},{category:'CONTRACT' as const}],history:{kind:'stored_due_without_verified_completion' as const,from:'2026-01-01',to:'2026-12-01',observationThrough:'2026-12-10'}};
 const decoded=JSON.parse(new URLSearchParams(queryDestination(q).split('?')[1]).get('assistantQuery')!);
 expect(decoded).toEqual(q);expect(decoded.actionableOnly).toBe(false);expect(focusQuery('demo-cre-2').filters.creId).toBe('demo-cre-2');expect(focusQuery('demo-cre-2').any).toEqual([]);
 const today:TodayData={actorId:'demo-cre-2',businessDate:'2026-12-10',operationalNow:'2026-12-10T03:30:00Z',queriedAt:'2026-12-10T03:30:00Z',evaluatedAt:null,counts:{internalTechnicalEscalations:1,unresolvedComplaints:0,overdueService:3},customers:[],limitations:[]};
 const findings=attentionFindings(today);expect(findings.map(f=>f.count)).toEqual([1,3]);expect(findings[0].title).toBe('Technical review');expect(findings[0].to).toContain('demo-cre-2');expect(findings).toHaveLength(2);
});
it('Changed totals or newer evaluation suppress stale AI findings',()=>{
 const result={query:todayQuery('demo-cre-2'),totals:{customers:14},resolvedRange:null,limitations:[]};
 const fresh={totals:{customers:14},freshness:{newestEvaluation:'2026-12-10T02:00:00Z'}} as BusinessResult;
 expect(resultSnapshotChanged(result,fresh,'2026-12-10T03:30:00Z')).toBe(false);
 expect(resultSnapshotChanged(result,{...fresh,totals:{...fresh.totals,customers:15}},'2026-12-10T03:30:00Z')).toBe(true);
 expect(resultSnapshotChanged(result,{...fresh,freshness:{...fresh.freshness,newestEvaluation:'2026-12-10T04:00:00Z'}},'2026-12-10T03:30:00Z')).toBe(true);
});
class SpeechDouble implements BrowserSpeechRecognition{
 static instance:SpeechDouble;continuous=false;interimResults=false;lang='';onstart:BrowserSpeechRecognition['onstart']=null;onend:BrowserSpeechRecognition['onend']=null;onresult:BrowserSpeechRecognition['onresult']=null;onerror:BrowserSpeechRecognition['onerror']=null;starts=0;stops=0;aborts=0;
 constructor(){SpeechDouble.instance=this;}start(){this.starts++;this.onstart?.();}stop(){this.stops++;this.onend?.();}abort(){this.aborts++;this.onend?.();}
}
it('Assistant microphone finalizes editable text once, preserves interim feedback and releases ownership',()=>{
 const states:unknown[]=[],final=vi.fn(),ownerEvents:(string|null)[]=[];const unsubscribe=subscribeVoiceOwner(owner=>ownerEvents.push(owner));
 const dictation=createAssistantDictation(()=>SpeechDouble,s=>states.push(s),final);dictation.start('Hindi');const speech=SpeechDouble.instance;
 expect(speech.lang).toBe('hi-IN');expect(speech.continuous).toBe(false);expect(currentVoiceOwner()).toBe('service-assistant');
 speech.onresult?.({results:[{0:{transcript:'Show overdue service'},isFinal:false}]});expect(final).not.toHaveBeenCalled();
 speech.onresult?.({results:[{0:{transcript:'Show overdue service'},isFinal:true}]});speech.onresult?.({results:[{0:{transcript:'Show overdue service'},isFinal:true}]});
 expect(final).toHaveBeenCalledExactlyOnceWith('Show overdue service');dictation.stop();expect(currentVoiceOwner()).toBe(null);expect(ownerEvents).toEqual(['service-assistant',null]);expect(states).toContainEqual({listening:true,interim:'Show overdue service',error:''});unsubscribe();
});
it('Unsupported and denied microphones preserve typed fallback; abort ignores late transcripts',()=>{
 const state=vi.fn(),final=vi.fn(),unsupported=createAssistantDictation(()=>undefined,state,final);unsupported.start('English');expect(state).toHaveBeenLastCalledWith(expect.objectContaining({error:expect.stringContaining('unavailable')}));
 const dictation=createAssistantDictation(()=>SpeechDouble,state,final);dictation.start('Marathi');const old=SpeechDouble.instance;
 old.onerror?.({error:'not-allowed'});expect(state).toHaveBeenLastCalledWith(expect.objectContaining({error:expect.stringContaining('denied')}));dictation.abort();
 old.onresult?.({results:[{0:{transcript:'late'},isFinal:true}]});expect(final).not.toHaveBeenCalled();expect(currentVoiceOwner()).toBe(null);expect(speechLanguage('Marathi')).toBe('mr-IN');releaseVoiceInput('service-assistant');
});


import {todayWorkItem} from './todayWork';
import type {CustomerOpportunitySummary,CommercialCustomerDetail,BusinessRow} from '../../../packages/service-autopilot-contracts/src/index';
it('Complaint priority binds the actual complaint vehicle and keeps commercial value and outreach separate',()=>{
 const customer:CustomerOpportunitySummary={dealerId:'demo-dealer',outletId:'demo-outlet',customerId:'customer',customerName:'Kabir',assignedCreId:'demo-cre-2',vehicleIds:['other-vehicle','complaint-vehicle'],opportunityIds:[],eligibleCounts:{SERVICE:0,CONTRACT:0,FUTURE_ADVICE:0},suppressed:0,review:0,monitoring:0,knownValuePaise:0,unknownValueCount:0,priorityBand:3,objective:'COMPLAINT_RECOVERY',outreachAllowed:false,contactRestrictions:[],priorityEvidence:[],businessDate:'2026-12-10',updatedAt:'2026-12-10T03:30:00Z',signals:[]};
 const rows=[{id:'other',customerId:'customer',vehicleId:'other-vehicle',registration:'DEMO OTHER',opportunity:null},{id:'actual',customerId:'customer',vehicleId:'complaint-vehicle',registration:'DEMO ACTUAL',opportunity:null}] as BusinessRow[];
 const source:CommercialCustomerDetail={contracts:[],advice:[],parts:[],stock:[],summary:customer,complaints:[{dealerId:'demo-dealer',outletId:'demo-outlet',id:'case',customerId:'customer',vehicleId:'complaint-vehicle',category:'SERVICE_BILLING',severity:'high',raisedOn:'2026-12-09',status:'OPEN',description:'Invoice discrepancy requires review.',responsibleEmployeeId:'demo-cre-2',resolutionVerification:'unverified',resolutionTarget:'2026-12-11',resolvedOn:null,resolutionEvidence:null,verification:'verified',sourceReference:'demo-case',recordVersion:1,sourceVersion:'1'}]};
 const work=todayWorkItem(customer,rows,source,[],'2026-12-10',[],0);
 expect(work.view?.title).toBe('Complaint recovery');expect(work.view?.value).toBe('Unavailable');expect(work.view?.action).toBe('Review complaint');expect(work.vehicleCaption).toBe('DEMO ACTUAL');
 const params=new URLSearchParams(work.to!.split('?')[1]);expect(params.get('vehicleId')).toBe('complaint-vehicle');expect(params.get('opportunityId')).toBe(null);expect(params.get('intent')).toBe('internal_review');
 const loading=todayWorkItem(customer,rows,undefined,[],'2026-12-10',[],0);expect(loading.view?.title).toBe('Complaint recovery');expect(loading.vehicleCaption).toBe('Customer complaint');expect(loading.to).not.toContain('other-vehicle');
});
it('Response identity includes optional analysis scope; absent scope preserves outlet behavior',()=>{
 expect(aiScopeKey({...request,businessScope:'selected_cre'})).not.toBe(aiScopeKey(request));expect(aiScopeKey({...request,businessScope:'outlet'})).toBe(aiScopeKey(request));
});
