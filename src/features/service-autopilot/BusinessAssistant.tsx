import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Dialog,IconButton,MenuItem,Skeleton,TextField,Tooltip as MuiTooltip} from '@mui/material';
import {Bar,BarChart,LabelList,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {Link,useNavigate} from 'react-router-dom';
import {exportBusinessCsv} from './conversationExport';
import {canPerformFollowupAction,nextConversationPrompt} from './conversationBehavior';
import {ArrowUp,ArrowUpRight,CalendarClock,ChartPie,ChevronDown,Download,Scale,Target,Users,Maximize2,Minimize2,Plus,SearchX,Sparkles,Square,Volume2,X} from 'lucide-react';
import InsightDonut from './InsightDonut';
import {bestResultIndex,insightHeadline,insightTiles,resultComparison,resultIsEmpty,segmentMode,timingBreakdownSupported,timingSegments,useTimingBreakdown} from './resultInsights';
import {inr} from './businessPresentation';
import type {AgentProviderStatus,AiLanguage,AiRunResult,BusinessQuery,BusinessResult,GrowthInvestigation} from '../../../packages/service-autopilot-contracts/src/index';
import {generateAi,loadAiStatus} from './api/aiClient';
import {queryBusiness} from './api/businessClient';
import {useOperations} from './OperationsContext';
import {businessLabel,displayDate} from './WorkspacePresentation';
import {creName} from './crePresentation';
import {useAssistantSession,type Exchange} from './AssistantSessions';
import VoiceInput from './VoiceInput';
import {appendVoiceTranscript} from './voiceAudio';
import {createVoicePlayback,spokenAnswer,type PlaybackState} from './voicePlayback';
import VoicePopup from './VoicePopup';
import {categoryData,queryDestination,resultSnapshotChanged,resultTitle,resultAction,assistantErrorMessage,OPERATIONAL_INSIGHTS_QUESTION} from './assistantResults';
import type {GrowthAssistantContext,GrowthFilter} from '../../../packages/service-autopilot-contracts/src/index';
import GrowthPotentialChart,{GrowthFinancialSummary} from './GrowthVisualizations';
import {loadGrowth} from './api/growthClient';
import {civilAddDays} from './api/engagementClient';
import AssistantContextRail from './AssistantContextRail';
import TargetProgressCard from './TargetProgressCard';
import {statedTarget} from './targetScenario';

const WELCOME_ICONS=[Target,ChartPie,Scale,CalendarClock,Users];
export function assistantLanguage(value:string):AiLanguage{return /^(hi|hindi)/i.test(value)?'Hindi':/^(mr|marathi)/i.test(value)?'Marathi':'English';}
export function sendOnEnter(key:string,shift:boolean,composing:boolean){return key==='Enter'&&!shift&&!composing;}
export function providerLabel(status:AgentProviderStatus|null){return !status?'Checking availability':status.state==='unavailable'?'Currently unavailable':status.state==='test'?'Test provider':status.state==='verified'&&status.liveToolUseVerified?'Live provider verified':'Configured · live verification pending';}

function targetPotential(proposal:NonNullable<AiRunResult['proposal']>,result:NonNullable<AiRunResult['proposal']>['queryResults'][number]|undefined){
 const executive=proposal.growthResult?.sections.find(s=>s.key==='executive');
 if(executive)return {value:executive.metrics.potentialRevenuePaise??null,pending:executive.metrics.unknownEstimates??0,scope:proposal.growthResult!.filter.creId?'Assigned CRE work':'Whole outlet'};
 if(!result)return null;
 const known=typeof result.totals.knownValuePaise==='number'?result.totals.knownValuePaise:null,pending=typeof result.totals.unknownValueCount==='number'?result.totals.unknownValueCount:0;
 return {value:known===null||(known===0&&pending>0)?null:known,pending,scope:result.query.filters.creId?'Assigned CRE work':'Whole outlet'};
}

export function BusinessResultCards({run,compact=false,question}:{run:AiRunResult;compact?:boolean;question?:string}){
 const language=run.proposal?.output.responseLanguage;
 const labels:Record<string,[string,string]>={Customers:['ग्राहक','ग्राहक'],Opportunities:['अवसर','संधी'],'Expected revenue':['अपेक्षित राजस्व','अपेक्षित महसूल'],'Estimate pending':['अनुमान लंबित','अंदाज प्रलंबित'],Service:['सर्विस','सर्व्हिस'],Contracts:['कॉन्ट्रैक्ट','करार'],Advice:['सलाह','सल्ला']};
 const localLabel=(value:string)=>labels[value]?.[language?.startsWith('Marathi')?1:0]&&(language==='Hindi'||language?.startsWith('Marathi'))?labels[value]![language?.startsWith('Marathi')?1:0]:value;
 const navigate=useNavigate();
 const proposal=run.proposal,[index,setIndex]=useState(()=>bestResultIndex(run.proposal?.queryResults??[])),[revision,setRevision]=useState(0);
 const result=proposal?.queryResults[index]??proposal?.queryResults[0];
 const [growthChanged,setGrowthChanged]=useState(false);
 useEffect(()=>{const c=new AbortController();setGrowthChanged(false);if(proposal?.growthResult)void loadGrowth(proposal.growthResult.filter,c.signal).then(fresh=>{if(!c.signal.aborted)setGrowthChanged(fresh.fingerprint!==proposal.growthResult!.fingerprint);}).catch(()=>{if(!c.signal.aborted)setGrowthChanged(true);});return()=>c.abort();},[proposal?.id]);
 const key=JSON.stringify([proposal?.id,result?.query,revision]);
 const [preview,setPreview]=useState<{key:string;data?:BusinessResult;error?:boolean}>({key:''});
 // Revalidate the full-population totals only; customer rows are opened on the results screen.
 useEffect(()=>{const controller=new AbortController();if(run.status!=='completed'||!result)return()=>controller.abort();
  setPreview({key});void queryBusiness({...result.query,page:1,pageSize:1},controller.signal).then(data=>{if(!controller.signal.aborted)setPreview({key,data});}).catch(()=>{if(!controller.signal.aborted)setPreview({key,error:true});});
  return()=>controller.abort();
 },[key]);
 const breakdown=useTimingBreakdown(result,key,run.status==='completed');
 const [download,setDownload]=useState<{pending:boolean;error:string}>({pending:false,error:''});
 const downloadController=useRef<AbortController|null>(null);
 useEffect(()=>()=>downloadController.current?.abort(),[]);
 if(!proposal||run.status!=='completed')return <Alert severity="warning">{assistantErrorMessage(run.errorCode)}</Alert>;
 const fresh=preview.key===key?preview.data:undefined;
 const changed=growthChanged||!!(result&&fresh&&resultSnapshotChanged(result,fresh,proposal.createdAt));
 const categories=result?categoryData(result):[],live=run.provider.state==='verified'&&run.provider.liveToolUseVerified;
 const stated=question?statedTarget(question):null,potential=stated?targetPotential(proposal,result):null;
 const empty=!!result&&resultIsEmpty(result),alternative=empty?proposal.queryResults.findIndex(r=>!resultIsEmpty(r)):-1;
 const headline=insightHeadline(proposal.output.reason||proposal.answer);
 const totalOpportunities=result&&typeof result.totals.opportunities==='number'?result.totals.opportunities:0,totalKnown=result&&typeof result.totals.knownValuePaise==='number'?result.totals.knownValuePaise:null;
 const timing=result&&breakdown.parts?timingSegments({opportunities:totalOpportunities,knownValuePaise:totalKnown,unknownValueCount:typeof result.totals.unknownValueCount==='number'?result.totals.unknownValueCount:0},breakdown.parts,t=>queryDestination({...result.query,page:1,filters:{...result.query.filters,timing:t}})):[];
 const categorySegments=result&&categories.length>1?categories.map((c,i)=>({key:c.key,label:localLabel(c.name),count:c.value,valuePaise:null,color:['#1d2a6b','#5c7ec4','#38917b'][i%3],to:queryDestination({...result.query,page:1,filters:{...result.query.filters,category:c.key as BusinessQuery['filters']['category']}})})):[];
 const chart=timing.length>1?<InsightDonut title="Urgency mix" segments={timing} mode={segmentMode(timing)}/>:categorySegments.length?<InsightDonut title="Business mix" segments={categorySegments} mode="count"/>:breakdown.parts===undefined&&!breakdown.error&&result&&!empty&&timingBreakdownSupported(result.query)?<div className="sa-insight-chart sa-insight-chart--loading" role="status" aria-label="Loading urgency mix"><Skeleton variant="circular" width={110} height={110}/><div><Skeleton width="80%"/><Skeleton width="65%"/><Skeleton width="70%"/></div></div>:null;
 const comparison=resultComparison(proposal.queryResults),anyValued=comparison.some(c=>(c.knownValuePaise??0)>0),comparisonMax=Math.max(1,...comparison.map(c=>anyValued?c.knownValuePaise??0:c.opportunities));
 const slotData=proposal.slots.slice(0,8).map(slot=>({id:slot.id,label:displayDate(slot.startsAt,true),remaining:slot.remaining}));
 async function exportResult(){if(!result||download.pending)return;downloadController.current?.abort();const c=new AbortController();downloadController.current=c;setDownload({pending:true,error:''});try{await exportBusinessCsv(result.query,c.signal);if(!c.signal.aborted)setDownload({pending:false,error:''});}catch(error){if(!c.signal.aborted)setDownload({pending:false,error:error instanceof Error?error.message:'Download unavailable. Retry.'});}}
 return <div className={`sa-result-digest sa-insight ${compact?'sa-insight--compact':''}`}>
  <div className="sa-digest-heading"><span className="sa-result-origin"><Sparkles size={13}/>{run.provider.state==='test'?'Test response':live?'AI finding':'Assistant response'}</span>{result&&<span className="sa-insight-scope">{result.query.filters.creId?'Your assigned work':'Whole outlet'}</span>}{proposal.queryResults.length>4&&<TextField select size="small" aria-label="Choose result" value={index} onChange={event=>setIndex(Number(event.target.value))}>{proposal.queryResults.map((item,i)=><MenuItem key={i} value={i}>{resultTitle(item)}</MenuItem>)}</TextField>}</div>
   {comparison.length>1&&comparison.length<=4&&<div className="sa-result-switch" role="tablist" aria-label="Compare results">{comparison.map(item=>{const r=proposal.queryResults[item.index]!;const valued=(item.knownValuePaise??0)>0;return <button type="button" role="tab" aria-selected={item.index===index} key={item.index} className={item.index===index?'is-active':''} onClick={()=>setIndex(item.index)}><span>{resultTitle(r)}</span><strong>{valued?inr(item.knownValuePaise):`${item.opportunities} needs`}</strong><small>{item.customers} customers{valued&&item.unknown>0?` · ${item.unknown} pending`:''}</small><i style={{width:`${Math.max(3,Math.round((anyValued?item.knownValuePaise??0:item.opportunities)/comparisonMax*100))}%`}}/></button>;})}</div>}
   {changed?<Alert severity="warning">Records changed or could not be revalidated. {result?<Link to={queryDestination(result.query)}>View current results</Link>:'Refresh Growth and investigate again.'}</Alert>:<>
   <div className="sa-insight-title"><h3>{result?resultTitle(result):proposal.output.objective||'Recommended next step'}</h3>{headline&&<p className="sa-insight-line" title={proposal.output.reason||proposal.answer}>{headline}</p>}</div>
   {proposal.growthResult&&<div className="sa-growth-workspace sa-growth-conversation"><GrowthFinancialSummary data={proposal.growthResult}/><GrowthPotentialChart data={proposal.growthResult}/></div>}
   {stated&&potential&&<TargetProgressCard target={stated} knownPotentialPaise={potential.value} pendingEstimates={potential.pending} scopeLabel={potential.scope}/>}
   {result&&empty&&<div className="sa-insight-empty"><SearchX size={20}/><div><strong>No matching customers right now</strong><span>Try a broader question{alternative>=0?' or view the related result':''}.</span></div>{alternative>=0&&<Button size="small" variant="outlined" onClick={()=>setIndex(alternative)}>Show {resultTitle(proposal.queryResults[alternative]!).toLowerCase()}</Button>}</div>}
   {result&&!empty&&<div className={`sa-insight-body ${chart?'':'sa-insight-body--single'}`}>
    <div className="sa-insight-tiles" aria-label="Actual matching totals">{insightTiles(result).map(tile=><div key={tile.key} className={`sa-insight-tile sa-insight-tile--${tile.key}`}><span>{localLabel(tile.label)}</span><strong>{localLabel(tile.value)}</strong>{tile.context&&<small>{tile.context}</small>}</div>)}</div>
    {chart}
   </div>}
   {!result&&proposal.output.recommendations.slice(0,compact?1:3).map((item,i)=><p className="sa-insight-line" key={i}>{insightHeadline(item.explanation)}</p>)}
   {slotData.length>0&&!result&&<figure className="sa-insight-chart sa-insight-slots" aria-label="Available appointment places"><figcaption>Available places</figcaption><ResponsiveContainer width="100%" height={Math.max(90,slotData.length*28)}><BarChart data={slotData} layout="vertical" margin={{top:0,right:28,bottom:0,left:0}}><XAxis type="number" hide allowDecimals={false}/><YAxis type="category" dataKey="label" width={150} axisLine={false} tickLine={false} tick={{fontSize:12,fill:'var(--color-text)'}}/><Tooltip formatter={value=>`${value} places`}/><Bar dataKey="remaining" fill="#38917b" radius={[0,5,5,0]} maxBarSize={16} cursor="pointer" onClick={()=>navigate('/service-autopilot/calendar')}><LabelList dataKey="remaining" position="right" style={{fontSize:12,fill:'var(--color-text)'}}/></Bar></BarChart></ResponsiveContainer></figure>}
  </>}
  <div className="sa-insight-actions">{result?<>{!empty&&<Link className="sa-insight-primary" to={queryDestination(result.query)}>{resultAction(result)}<ArrowUpRight size={14}/></Link>}{!empty&&<Button size="small" variant="outlined" startIcon={<Download size={14}/>} disabled={download.pending} onClick={()=>void exportResult()}>{download.pending?'Preparing…':'Download'}</Button>}{!compact&&<Button size="small" onClick={()=>setRevision(value=>value+1)}>Refresh</Button>}</>:<>{proposal.links.slice(0,2).map((link,i)=><Link className={i?'sa-text-action':'sa-insight-primary'} key={i} to={link.to}>{link.label}<ArrowUpRight size={14}/></Link>)}{slotData.length>0&&!proposal.links.length&&<Link className="sa-insight-primary" to="/service-autopilot/calendar">Open calendar<ArrowUpRight size={14}/></Link>}</>}</div>
  {download.error&&<Alert severity="warning">{download.error}</Alert>}
  {preview.key===key&&preview.error&&<small className="sa-context-hint">Totals could not be revalidated. Open the results to see current records.</small>}
  {!compact&&<details className="sa-result-details"><summary>Explanation & evidence</summary><p>{proposal.answer||proposal.output.reason}</p>{proposal.output.recommendations.map((item,i)=><p key={i}><strong>{businessLabel(item.action)}:</strong> {item.explanation}</p>)}{proposal.facts.map((fact,i)=><p key={i}>{fact.label}: {fact.value}</p>)}{result?.limitations.map(value=><p key={value}>{value}</p>)}{result&&Number(result.totals.unknownValueCount)>0&&<p>{result.totals.unknownValueCount} opportunities have no recorded value. Expected revenue is an estimate, not verified revenue.</p>}{proposal.evidence.map(item=><p key={item.id}>{item.id} · {businessLabel(item.kind)} · version {item.version}</p>)}<p>Answer generated {displayDate(proposal.createdAt,true)}. Operational proposals require fresh validation and human review.</p><details><summary>Provider & tool information</summary><p>{providerLabel(run.provider)} · {run.provider.model}</p>{run.trace.map(item=><p key={item.callId}>{item.name} · {item.outcome} · {item.resultSummary}</p>)}</details></details>}
 </div>;
}

function GrowthDigest({run,compact}:{run:GrowthInvestigation;compact:boolean}){
 if(run.status!=='completed')return <Alert severity="warning">Performance insights could not be verified. Your business overview is still available.<details><summary>Diagnostics</summary><p>{run.message}</p></details></Alert>;
 return <div className="sa-result-digest"><span className="sa-result-origin"><Sparkles size={13}/>{run.provider.state==='test'?'Test insights':'AI findings'}</span>{run.insights.slice(0,compact?1:run.insights.length).map((insight,i)=><section key={i}><h3>{insight.title}</h3><p className="sa-digest-summary">{insight.condition}</p><Link className="sa-text-action" to={insight.drilldown}>{insight.recommendedAction}<ArrowUpRight size={14}/></Link>{!compact&&<details><summary>Why this matters & evidence</summary><p>{insight.implication}</p>{insight.metrics.map((m,n)=><p key={n}>{m.field}: {m.value===null?'Unavailable':String(m.value)}</p>)}{insight.limitations.map(value=><p key={value}>{value}</p>)}</details>}</section>)}</div>;
}

export default function BusinessAssistant({customerId,vehicleId,language:initialLanguage,conversation,embedded=false,active=true,growthContext,initialQuestion,suggestions}:{active?:boolean;embedded?:boolean;customerId:string|null;vehicleId:string|null;language:string;conversation:number;growthContext?:GrowthAssistantContext;initialQuestion?:string;suggestions?:readonly string[]}){
 const navigate=useNavigate();
 const {actorId,operations}=useOperations(),defaultLanguage=assistantLanguage(initialLanguage);
 const [analysisScope,setAnalysisScope]=useState<'selected_cre'|'outlet'>(embedded?'selected_cre':'outlet'),[expanded,setExpanded]=useState(false),[options,setOptions]=useState(false),[pending,setPending]=useState(false),[status,setStatus]=useState<AgentProviderStatus|null>(null),[statusError,setStatusError]=useState(false);
 const scope=JSON.stringify([actorId,customerId,vehicleId,conversation,defaultLanguage,analysisScope,growthContext]);
 const [session,update]=useAssistantSession(scope,defaultLanguage),{question,language,exchanges}=session;
 useEffect(()=>{if(initialQuestion)update(current=>current.question||current.exchanges.length?current:{...current,question:initialQuestion});},[scope,initialQuestion]);
 const controller=useRef<AbortController|null>(null),generation=useRef(0),busy=useRef(false),input=useRef<HTMLInputElement|null>(null),log=useRef<HTMLDivElement|null>(null),expandTrigger=useRef<HTMLButtonElement|null>(null);
 const [voiceBusy,setVoiceBusy]=useState(false),[voiceRevision,setVoiceRevision]=useState(0);
 const captureBusy=useRef(false);
 const [conversationActive,setConversationActive]=useState(false),[listenSignal,setListenSignal]=useState(0);
 const continuous=useRef(false),muteRef=useRef(false),resumeTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 function resumeListening(){clearTimeout(resumeTimer.current);if(continuous.current&&visible.current)resumeTimer.current=setTimeout(()=>{if(continuous.current&&visible.current)setListenSignal(v=>v+1);},500);}
 function stopConversation(){greeted.current='';continuous.current=false;setConversationActive(false);clearTimeout(resumeTimer.current);setVoiceRevision(v=>v+1);cancel();}
 function beginVoiceInput(){stopSpeech();if(embedded){continuous.current=true;setConversationActive(true);}}
 const [speech,setSpeech]=useState<PlaybackState>({phase:'idle',message:''});
 const playback=useRef<ReturnType<typeof createVoicePlayback>|null>(null),voiceDraft=useRef(false),greeted=useRef(''),speechTurn=useRef(0),visible=useRef(active),replyText=useRef('');
 const voiceRepliesSupported=true;
 visible.current=active;
 useEffect(()=>{const player=createVoicePlayback(setSpeech);playback.current=player;setConversationActive(false);voiceDraft.current=false;greeted.current='';setSpeech({phase:'idle',message:''});return()=>{continuous.current=false;clearTimeout(resumeTimer.current);speechTurn.current++;player.dispose();if(playback.current===player)playback.current=null;};},[scope]);
 useEffect(()=>{if(!active){continuous.current=false;setConversationActive(false);clearTimeout(resumeTimer.current);speechTurn.current++;playback.current?.stop();}},[active]);
 function stopSpeech(){speechTurn.current++;playback.current?.stop();}
 function replay(run:AiRunResult){const text=spokenAnswer(run);if(text&&voiceRepliesSupported&&!voiceBusy&&!pending){stopSpeech();replyText.current=text;void playback.current?.play(text).then(()=>resumeListening()).catch(resumeAfterSpeechError);}}
 // A spoken reply that fails must not end the conversation: show the notice briefly, then listen for the next question.
 function resumeAfterSpeechError(error:unknown){if(error instanceof DOMException&&(error.name==='AbortError'||error.name==='NotAllowedError'))return;clearTimeout(resumeTimer.current);if(continuous.current&&visible.current)resumeTimer.current=setTimeout(()=>{if(continuous.current&&visible.current){playback.current?.stop();setListenSignal(v=>v+1);}},2000);}
 // Spoken greeting, once per conversation; its audio is cached so repeat conversations cost no extra speech request.
 const greeter=useRef<ReturnType<typeof createVoicePlayback>|null>(null);
 useEffect(()=>()=>{greeter.current?.dispose();greeter.current=null;},[]);
 const me=operations?.employees.find(e=>e.id===actorId),greetingText=`Hi${me?` ${creName(me).split(' ')[0]}`:''}, how can I help you today?`;
 async function greet(signal:AbortSignal,owner:string){if(!embedded||greeted.current===scope)return;greeted.current=scope;greeter.current??=createVoicePlayback(()=>{});await greeter.current.play(greetingText,{signal,owner,quiet:true});}
 useEffect(()=>{generation.current++;busy.current=false;setPending(false);return()=>{generation.current++;controller.current?.abort();update(s=>({...s,exchanges:s.exchanges.map(e=>!e.run&&!e.growth&&!e.error?{...e,error:'Investigation cancelled. Retry when ready.'}:e)}));};},[scope]);
 useEffect(()=>{const c=new AbortController();void loadAiStatus(c.signal).then(value=>{if(!c.signal.aborted){setStatus(value);setStatusError(false);}}).catch(()=>{if(!c.signal.aborted)setStatusError(true);});return()=>c.abort();},[conversation]);
 useEffect(()=>{if(expanded)input.current?.focus();},[expanded]);
 useEffect(()=>{if(expanded||!embedded)log.current?.scrollTo({top:log.current.scrollHeight,behavior:'smooth'});},[exchanges,pending,expanded]);
 async function send(retry?:Exchange,explicit?:string,automaticVoice=false){
  const text=(retry?.kind==='growth'?OPERATIONAL_INSIGHTS_QUESTION:retry?.question??explicit??question).trim();if(!text||text.length>1000||!operations||!actorId||busy.current||captureBusy.current)return;
  stopSpeech();replyText.current='';const speechToken=speechTurn.current,voiceOrigin=embedded&&(continuous.current||automaticVoice||(retry?.voiceOrigin??(!retry&&!explicit&&voiceDraft.current)));
  busy.current=true;const id=retry?.id??Date.now(),token=++generation.current,c=new AbortController();controller.current=c;setPending(true);
  const nextExchange:Exchange={id,question:text,...voiceOrigin?{voiceOrigin:true}:{}};
  if(automaticVoice||(!explicit&&!retry))voiceDraft.current=false;
  update(s=>({...s,question:retry?s.question:text,exchanges:retry?s.exchanges.map(e=>e.id===id?nextExchange:e):[...s.exchanges,nextExchange].slice(-6)}));
  try{
    const run=await generateAi({dealerId:operations.dealerId,outletId:operations.outletId,actorId,mode:'business',businessScope:growthContext?'outlet':analysisScope,...growthContext?{growthContext}:{},customerId,vehicleId,opportunityIds:[],response:'',objective:'',question:text,recentContext:exchanges.filter(e=>e.run?.status==='completed').slice(-2).map(e=>JSON.stringify({question:e.question,answer:e.run?.proposal?.answer.slice(0,200),queries:e.run?.proposal?.queryResults.slice(0,2).map(q=>({query:q.query,totals:q.totals,resolvedRange:q.resolvedRange}))}).slice(0,6000)),channel:'call',purpose:'service',classification:'outbound',language},c.signal);
    if(!c.signal.aborted&&token===generation.current){setStatus(run.provider);update(s=>({...s,...run.proposal?.output.responseLanguage?{language:(run.proposal.output.responseLanguage.startsWith('Marathi')?'Marathi':run.proposal.output.responseLanguage==='English'?'English':'Hindi') as AiLanguage}:{},exchanges:s.exchanges.map(e=>e.id===id?{...e,run}:e)}));const action=run.status==='completed'?run.proposal?.output.conversationalAction:undefined;if(action&&action.kind!=='none'&&canPerformFollowupAction(exchanges)){const result=run.proposal?.queryResults[action.queryIndex];if(action.kind==='export'&&result)await exportBusinessCsv(result.query,c.signal);else if(action.kind==='growth')navigate('/service-autopilot/growth');else if(action.kind==='calendar')navigate('/service-autopilot/calendar');else if(result&&result.query.granularity===action.kind)navigate(queryDestination(result.query));}const resultAnswer=spokenAnswer(run),answer=resultAnswer?[resultAnswer,nextConversationPrompt(run.proposal?.output.responseLanguage)].join(' '):'';if(voiceOrigin&&voiceRepliesSupported&&answer&&visible.current&&speechToken===speechTurn.current){replyText.current=answer;if(!muteRef.current){await playback.current?.play(answer).then(()=>resumeListening()).catch(()=>{});}else resumeListening();}}
  }catch{if(!c.signal.aborted&&token===generation.current)update(s=>({...s,exchanges:s.exchanges.map(e=>e.id===id?{...e,error:assistantErrorMessage()}:e)}));}
  finally{if(token===generation.current){busy.current=false;setPending(false);if(continuous.current&&speechToken===speechTurn.current&&(!replyText.current||muteRef.current))resumeListening();}}
 }
 function cancel(){stopSpeech();controller.current?.abort();generation.current++;busy.current=false;setPending(false);update(s=>({...s,exchanges:s.exchanges.map(e=>!e.run&&!e.growth&&!e.error?{...e,error:'Investigation cancelled. You can retry this question.'}:e)}));}
 // Return to the original state: cancel any investigation or speech and clear the question and results.
 function resetConversation(){greeted.current='';voiceDraft.current=false;setVoiceRevision(v=>v+1);cancel();update(s=>({...s,question:'',exchanges:[]}));input.current?.focus();}
 function minimize(){stopConversation();setVoiceRevision(v=>v+1);setExpanded(false);window.setTimeout(()=>expandTrigger.current?.focus(),0);}
 const examples=suggestions??(customerId?['Explain this vehicle’s opportunities','What restrictions should I review?']:['Show overdue service opportunities']);
 const shown=embedded&&!expanded?exchanges.slice(-1):exchanges;
 const scopeLabel=customerId?'Customer context':growthContext?(growthContext.filter.creId?`${creName(operations?.employees.find(e=>e.id===growthContext.filter.creId))}’s business`:'Outlet business'):analysisScope==='selected_cre'?`${creName(operations?.employees.find(e=>e.id===actorId))}’s work`:'Whole outlet';
 const logEl=<div ref={log} className="sa-conversation-log" role="log" aria-label="Conversation messages" aria-live="polite">{!embedded&&!exchanges.length&&<div className="sa-chat-welcome"><h3>How can I help with your work?</h3><p>Ask about a customer, service need or appointment.</p></div>}{embedded&&expanded&&!exchanges.length&&<div className="sa-expanded-welcome"><span className="sa-expanded-welcome-icon"><Sparkles size={22}/></span><h2>What would you like to know{actorId?`, ${creName(operations?.employees.find(e=>e.id===actorId))}`:''}?</h2><p>Type or speak in English, Hindi or Marathi. Answers use your live business records.</p><div className="sa-welcome-grid">{[...examples,...(customerId?[]:[OPERATIONAL_INSIGHTS_QUESTION])].map((example,i)=>{const Icon=WELCOME_ICONS[i%WELCOME_ICONS.length];return <button type="button" key={example} disabled={pending||voiceBusy||!actorId} onClick={()=>void send(undefined,example)}><Icon size={17}/><span>{example}</span><ArrowUpRight size={14}/></button>;})}</div></div>}{shown.map(exchange=><article key={exchange.id} className="sa-chat-exchange"><div className="sa-chat-user"><span>You</span><p>{exchange.question}</p></div><div className="sa-chat-assistant"><span className="sa-chat-avatar" aria-hidden="true"><Sparkles size={14}/></span><div className="sa-chat-answer">{exchange.run?<><BusinessResultCards run={exchange.run} compact={embedded&&!expanded} question={exchange.question}/>{exchange.run.status==='completed'&&<p className="sa-context-hint">{nextConversationPrompt(exchange.run.proposal?.output.responseLanguage)}</p>}{exchange.voiceOrigin&&voiceRepliesSupported&&spokenAnswer(exchange.run)&&<Button size="small" disabled={voiceBusy||pending} startIcon={<Volume2 size={14}/>} onClick={()=>replay(exchange.run!)}>Read aloud</Button>}</>:exchange.growth?<GrowthDigest run={exchange.growth} compact={embedded&&!expanded}/>:exchange.error?<Alert severity="warning">{exchange.error}<Button disabled={pending} onClick={()=>void send(exchange)}>Retry</Button></Alert>:<p className="sa-investigating" role="status"><Sparkles size={15}/> Checking opportunities and current records…</p>}</div></div></article>)}</div>;
 const composerEl=<form className="sa-chat-composer" onSubmit={event=>{event.preventDefault();void send();}}>{!actorId&&<span className="sa-context-hint">Select a CRE in Settings to ask about your work.</span>}<TextField inputRef={input} multiline fullWidth minRows={1} maxRows={expanded?5:3} variant="standard" placeholder={voiceBusy?'Listening…':'Ask about customers, opportunities or your day…'} value={question} onChange={e=>{if(!e.target.value.trim())voiceDraft.current=false;update(s=>({...s,question:e.target.value}));}} slotProps={{htmlInput:{maxLength:1000,'aria-label':'Question'},input:{disableUnderline:true}}} onKeyDown={event=>{if(!voiceBusy&&sendOnEnter(event.key,event.shiftKey,event.nativeEvent.isComposing)){event.preventDefault();void send();}}}/>{(question||exchanges.length>0)&&!voiceBusy&&<MuiTooltip title="Clear question and results"><IconButton className="sa-clear-action" size="small" aria-label="Clear question and results" onClick={resetConversation}><X size={16}/></IconButton></MuiTooltip>}<VoiceInput startSignal={conversationActive?listenSignal:0} onSessionClose={stopConversation} presentation={embedded?'popup':'inline'} onTypeInstead={()=>window.setTimeout(()=>input.current?.focus(),0)} prepareGreeting={embedded?greet:undefined} greetingText={greetingText} onBeforeStart={beginVoiceInput} identity={`${scope}:${voiceRevision}:${expanded}`} active={active} disabled={pending||!actorId} onBusyChange={value=>{captureBusy.current=value;setVoiceBusy(value);}} onTranscript={text=>{const next=embedded?text:appendVoiceTranscript(question,text,1000);if(next===null||next.length>1000)return false;voiceDraft.current=true;if(embedded)void send(undefined,next,true);else{update(s=>({...s,question:next}));input.current?.focus();}return true;}}/>{pending?<IconButton aria-label="Cancel investigation" onClick={cancel}><Square size={17}/></IconButton>:<IconButton className="sa-send-action" type="submit" aria-label="Send question" disabled={!actorId||!operations||!question.trim()||voiceBusy}><ArrowUp size={20}/></IconButton>}</form>;
 const suggestionsEl=<div className="sa-embedded-suggestions">{examples.map(example=><Button key={example} size="small" disabled={pending||voiceBusy||!actorId} onClick={()=>void send(undefined,example)}>{example}<ArrowUpRight size={12}/></Button>)}{embedded&&<Button size="small" disabled={pending||voiceBusy||!actorId} onClick={()=>void send(undefined,OPERATIONAL_INSIGHTS_QUESTION)}><Sparkles size={13}/> Business insights</Button>}</div>;
 const railFilter:GrowthFilter|null=customerId||!operations?null:growthContext?growthContext.filter:{from:operations.businessDate.slice(0,7)+'-01',to:civilAddDays(operations.businessDate,1),...(analysisScope==='selected_cre'&&actorId?{creId:actorId}:{})};
 const body=<section className={`sa-conversation ${embedded&&!expanded?'sa-conversation--embedded':''}`} aria-label="AI Business Assistant">
  <header className="sa-copilot-toolbar"><div><Sparkles size={17}/><strong>{expanded?'Your assistant':'Service copilot'}</strong><span className="sa-scope-label">{scopeLabel}</span></div><div>{embedded&&!expanded&&<MuiTooltip title="Expand conversation"><IconButton ref={expandTrigger} size="small" aria-label="Expand conversation" onClick={()=>setExpanded(true)}><Maximize2 size={16}/></IconButton></MuiTooltip>}{expanded&&<><IconButton aria-label="New conversation" onClick={resetConversation}><Plus size={18}/></IconButton><IconButton aria-label="Minimize conversation" onClick={minimize}><Minimize2 size={18}/></IconButton><IconButton aria-label="Close conversation" onClick={minimize}><X size={18}/></IconButton></>}<IconButton size="small" aria-label="Assistant options" aria-expanded={options} onClick={()=>setOptions(v=>!v)}><ChevronDown size={16}/></IconButton></div></header>
  {options&&<div className="sa-copilot-options"><TextField size="small" select label="Response language" value={language} onChange={e=>update(s=>({...s,language:e.target.value as AiLanguage}))}>{['English','Hindi','Marathi'].map(value=><MenuItem key={value} value={value}>{value}</MenuItem>)}</TextField>{embedded&&<TextField size="small" select label="Analyse" value={analysisScope} onChange={e=>{cancel();setAnalysisScope(e.target.value as typeof analysisScope);}}><MenuItem value="selected_cre">Assigned CRE work</MenuItem><MenuItem value="outlet">Whole outlet</MenuItem></TextField>}<small>{statusError?'Availability could not be checked':providerLabel(status)} · Bookings and outcomes require review.</small></div>}
  {expanded?<div className="sa-expanded-layout"><div className="sa-expanded-main">{logEl}{composerEl}{suggestionsEl}</div>{railFilter&&<AssistantContextRail filter={railFilter} scopeLabel={scopeLabel} disabled={pending||voiceBusy||!actorId} onAsk={q=>void send(undefined,q)}/>}</div>:<>{logEl}{composerEl}{suggestionsEl}</>}
  {embedded&&speech.phase!=='idle'&&<VoicePopup title={speech.phase==='speaking'?'Speaking':'Assistant reply'} message={speech.message} state={speech.phase==='error'?'error':speech.phase==='speaking'?'listening':'processing'} onClose={stopConversation}>
   {(speech.phase==='blocked'||speech.phase==='error')&&<Button startIcon={<Volume2 size={14}/>} onClick={()=>{if(replyText.current){stopSpeech();void playback.current?.play(replyText.current).then(()=>resumeListening()).catch(()=>{});}}}>{speech.phase==='blocked'?'Play':'Retry'}</Button>}
   {speech.phase==='speaking'&&<Button onClick={()=>{stopSpeech();resumeListening();}}>Stop speaking</Button>}
  </VoicePopup>}
 </section>;
 return expanded?<Dialog fullScreen open onClose={minimize} className="sa-conversation-dialog" aria-label="Expanded assistant conversation">{body}</Dialog>:body;
}
