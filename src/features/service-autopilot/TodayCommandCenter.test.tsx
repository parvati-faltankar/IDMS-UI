import {afterEach,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import type {AiRunResult,GrowthDashboard} from '../../../packages/service-autopilot-contracts/src/index';
import BusinessAssistant,{BusinessResultCards} from './BusinessAssistant';
import {statedAmounts,statedTarget,targetProgress} from './targetScenario';
import {todayRecommendations} from './TodayRecommendations';
import TodayRecommendations from './TodayRecommendations';
import {TODAY_SUGGESTIONS,dayLine,greeting,todayGrowthFilter,todayQuery,worklistValue} from './TodayWorkspace';
import GrowthPotentialChart from './GrowthVisualizations';
afterEach(()=>vi.unstubAllGlobals());

it('Sprint 4 reads user-stated INR targets only from currency or unit marked amounts',()=>{
 expect(statedAmounts('My current service business is ₹10,000. How can I achieve ₹1 lakh this month?')).toEqual([1000000,10000000]);
 expect(statedAmounts('Rs 2.5 lakh, 50k and 1 crore')).toEqual([25000000,5000000,1000000000]);
 expect(statedAmounts('Vehicle due at 10,000 km on 12 December 2026')).toEqual([]);
 expect(statedAmounts('Show my customers 10 days overdue and 5000 rupees')).toEqual([500000]);
 expect(statedAmounts('मेरा लक्ष्य ₹१ लाख है')).toEqual([10000000]);
 expect(statedTarget('My current service business is ₹10,000. How can I achieve ₹1 lakh this month?')).toEqual({baselinePaise:1000000,targetPaise:10000000});
 expect(statedTarget('Help me reach a ₹50,000 target')).toEqual({baselinePaise:null,targetPaise:5000000});
 expect(statedTarget('Where is my highest business potential?')).toBeNull();
 expect(statedTarget('Show ₹10,000 opportunities')).toBeNull();
 expect(statedTarget('I achieved ₹2 lakh, can I reach ₹1 lakh?')).toBeNull();
});

it('Sprint 4 target progress never promises achievement and keeps unknown potential distinct',()=>{
 const target={baselinePaise:1000000,targetPaise:10000000};
 expect(targetProgress(target,5000000)).toEqual({baseline:1000000,target:10000000,remaining:9000000,percent:10,coverage:'below'});
 expect(targetProgress(target,12000000).coverage).toBe('exceeds');
 expect(targetProgress(target,null).coverage).toBeNull();
 expect(targetProgress({baselinePaise:null,targetPaise:10000000},5000000).percent).toBeNull();
});

const provider={provider:'anthropic' as const,state:'verified' as const,model:'m',reason:'',liveToolUseVerified:true,maxToolCalls:8,timeoutMs:60000};
const run=(knownValuePaise:number,unknownValueCount:number)=>({runId:'r',status:'completed',provider,mode:'business',policy:null,trace:[],durationMs:1,usage:{inputTokens:0,outputTokens:0},rounds:1,toolCalls:1,errorCode:null,message:'',
 proposal:{id:'p',runId:'r',mode:'business',customerId:null,vehicleId:null,actorId:'demo-cre-2',opportunityIds:[],createdAt:'2026-12-10T04:00:00Z',expiresAt:'2026-12-10T05:00:00Z',sourceFingerprint:null,sourceVersions:{},responseFingerprint:null,communicationDraft:'',answer:'Focus on paid service.',facts:[],slots:[],links:[],evidence:[],humanConfirmationRequired:true,
  output:{objective:'',reason:'Focus on paid service.',selectedOpportunityIds:[],recommendations:[],citations:[],factReferences:[],missingInformation:[],warnings:[],communicationDraft:'',answer:'',dispositions:[],callback:null,appointment:null,suggestedSlotIds:[],unresolved:[]},
  queryResults:[{query:todayQuery('demo-cre-2'),totals:{customers:12,opportunities:20,service:12,contract:6,futureAdvice:2,knownValuePaise,unknownValueCount},resolvedRange:null,limitations:[]}]}}) as unknown as AiRunResult;

it('Sprint 4 graphical target answer combines stated amounts with the validated query potential',()=>{
 const html=renderToStaticMarkup(<MemoryRouter><BusinessResultCards run={run(5000000,2)} question="My current service business is ₹10,000. How can I achieve ₹1 lakh this month?"/></MemoryRouter>);
 expect(html).toContain('Target achievement');expect(html).toContain('1,00,000');expect(html).toContain('90,000');expect(html).toContain('50,000');
 expect(html).toContain('2 estimates pending');expect(html).toContain('below the remaining amount');expect(html).toContain('not verified revenue');
 const unknown=renderToStaticMarkup(<MemoryRouter><BusinessResultCards run={run(0,4)} question="How can I achieve ₹1 lakh?"/></MemoryRouter>);
 expect(unknown).toContain('Estimate pending');expect(unknown).not.toContain('₹0');
 const plain=renderToStaticMarkup(<MemoryRouter><BusinessResultCards run={run(5000000,0)} question="Show paid service opportunities"/></MemoryRouter>);
 expect(plain).not.toContain('Target achievement');
});

it('Sprint 4 Today suggestions are real composer actions; other assistants keep their defaults',()=>{
 const today=renderToStaticMarkup(<MemoryRouter><BusinessAssistant embedded customerId={null} vehicleId={null} language="English" conversation={0} suggestions={TODAY_SUGGESTIONS}/></MemoryRouter>);
 for(const s of TODAY_SUGGESTIONS)expect(today).toContain(s);expect(today).not.toContain('Show overdue service opportunities');expect(today).toContain('Business insights');
 const other=renderToStaticMarkup(<MemoryRouter><BusinessAssistant embedded customerId={null} vehicleId={null} language="English" conversation={0}/></MemoryRouter>);
 expect(other).toContain('Show overdue service opportunities');
});

const sections:GrowthDashboard['sections']=[
 {key:'executive',label:'Current',basis:'snapshot',metrics:{potentialRevenuePaise:29334200,uniqueCustomers:30,actionableRequirements:52,unknownEstimates:3},definition:'',drilldown:'/service-autopilot/opportunities?assistantQuery=exec'},
 {key:'potential_paid_service',label:'Paid service',basis:'snapshot',metrics:{opportunities:10,knownValuePaise:9000000,unknownEstimates:0},definition:'',drilldown:'/service-autopilot/opportunities?assistantQuery=paid'},
 {key:'attention_complaints',label:'Relationship recovery comes first',basis:'snapshot',metrics:{customers:1,opportunities:0},definition:'',drilldown:'/service-autopilot/customers?assistantQuery=complaints'},
 {key:'attention_overdue_paid',label:'Overdue paid-service needs',basis:'snapshot',metrics:{customers:4,opportunities:6,knownValuePaise:1800000,unknownEstimates:0},definition:'',drilldown:'/service-autopilot/opportunities?assistantQuery=overdue'},
 {key:'attention_contract_recovery',label:'Contract recovery',basis:'snapshot',metrics:{customers:2,opportunities:2,knownValuePaise:null,unknownEstimates:2},definition:'',drilldown:'/service-autopilot/opportunities?assistantQuery=rsa'},
 {key:'attention_advice',label:'Deferred advice',basis:'snapshot',metrics:{customers:0,opportunities:0},definition:'',drilldown:'/service-autopilot/opportunities?assistantQuery=advice'},
];

it('Sprint 4 recommendations are rules-based, exact-population links and never fabricate value',()=>{
 const items=todayRecommendations({sections},{count:1,to:'/service-autopilot/opportunities?assistantQuery=tech'},{remaining:3,capacity:8});
 expect(items.map(i=>i.key)).toEqual(['attention_complaints','technical','attention_overdue_paid','attention_contract_recovery','capacity']);
 expect(items[0]).toMatchObject({title:'Resolve 1 complaint first',value:'1 customer',muted:true,tag:'Before any offer'});expect(items[0].detail).toContain('no sales outreach');
 expect(items[1]).toMatchObject({title:'Review 1 technical concern',tag:'Internal only'});
 expect(items[2]).toMatchObject({title:'Contact 4 customers · paid service overdue',valuePaise:1800000,muted:false,tag:'Overdue'});expect(items[2].value).toContain('18,000');expect(items[2].to).toBe('/service-autopilot/opportunities?assistantQuery=overdue');
 expect(items[3]).toMatchObject({title:'Win back 2 expired plans',value:'Estimate pending',valuePaise:null});
 expect(items[4].title).toBe('3 of 8 workshop places free');
 expect(items.some(i=>/call /i.test(i.title)||/re-offer/i.test(i.title))).toBe(false);
 expect(todayRecommendations(null,null,{remaining:0,capacity:8})).toEqual([]);
 const html=renderToStaticMarkup(<MemoryRouter><TodayRecommendations items={items} loading={false}/></MemoryRouter>);
 expect(html).toContain('Do next');expect(html).toContain('4 actions');expect(html).toContain('18,000');expect(html).toContain('known value');
 expect(html).toContain('Rules-based');expect(html).not.toContain('AI-generated');expect(html).toContain('href="/service-autopilot/opportunities?assistantQuery=overdue"');
 expect(html.match(/is-first/g)?.length).toBe(1);expect(html).not.toContain('<p>');
 const failed=renderToStaticMarkup(<MemoryRouter><TodayRecommendations items={[]} loading={false} error onRetry={()=>{}}/></MemoryRouter>);
 expect(failed).toContain('load your priorities');expect(failed).not.toContain('Nothing urgent');
});

it('Sprint 4 Today chart links open the exact population without a Growth return, Growth keeps its return',()=>{
 const today=renderToStaticMarkup(<MemoryRouter><GrowthPotentialChart data={{sections,filter:{from:'2026-12-01',to:'2026-12-11',creId:'demo-cre-2'}}} linkTo={to=>to} title="Your business opportunities"/></MemoryRouter>);
 expect(today).toContain('Your business opportunities');expect(today).toContain('href="/service-autopilot/opportunities?assistantQuery=paid"');expect(today).not.toContain('growthReturn');
 const growth=renderToStaticMarkup(<MemoryRouter><GrowthPotentialChart data={{sections,filter:{from:'2026-12-01',to:'2026-12-11'}}}/></MemoryRouter>);
 expect(growth).toContain('growthReturn');expect(growth).toContain('Business potential by category');
});

it('Sprint 4 Today scope, worklist value labels and greeting use the synthetic business context',()=>{
 expect(todayGrowthFilter('demo-cre-2','2026-12-10')).toEqual({from:'2026-12-01',to:'2026-12-11',creId:'demo-cre-2'});
 expect(worklistValue('Unavailable','Paid service')).toBe('Estimate pending');expect(worklistValue('₹1,200','Paid service')).toBe('₹1,200');
 expect(worklistValue('Unavailable','Complaint recovery')).toBe('Recovery first');expect(worklistValue('Unavailable','Agreed callback')).toBe('Commitment');
 expect(greeting('2026-12-10T03:30:00Z')).toBe('Good morning');expect(greeting('2026-12-10T10:30:00Z')).toBe('Good afternoon');expect(greeting(undefined)).toBe('Hello');
});

import {bestResultIndex,insightHeadline,insightTiles,timingBreakdownSupported,timingSegments} from './resultInsights';
it('Sprint 4.1 results default to the populated population and keep one short takeaway',()=>{
 const populated=run(900000,0).proposal!.queryResults[0];
 const emptyResult={...populated,totals:{...populated.totals,customers:0,opportunities:0,knownValuePaise:0,unknownValueCount:0}};
 expect(bestResultIndex([emptyResult,populated])).toBe(1);expect(bestResultIndex([emptyResult])).toBe(0);
 expect(insightHeadline('There are 6 customers with paid service. A narrower search returned none.')).toBe('There are 6 customers with paid service.');
 expect(insightHeadline('x '.repeat(200)).length).toBeLessThanOrEqual(171);
});
it('Sprint 4.1 value tiles use full-population totals and never show a fabricated zero',()=>{
 const result=run(900000,2).proposal!.queryResults[0];
 const tiles=insightTiles(result);expect(tiles.map(t=>t.key)).toEqual(['value','customers','opportunities','average']);
 expect(tiles[0].value).toContain('9,000');expect(tiles[0].context).toBe('2 estimates pending');expect(tiles[3].value).toContain('500');
 expect(insightTiles({...result,totals:{...result.totals,knownValuePaise:0,unknownValueCount:20}})[0].value).toBe('Estimate pending');
 expect(insightTiles({...result,totals:{...result.totals,opportunities:0,customers:0}})[0].value).toBe('—');
});
it('Sprint 4.1 urgency mix partitions authoritative totals and keeps the remainder explicit',()=>{
 const segments=timingSegments({opportunities:10,knownValuePaise:1000000},[{key:'OVERDUE',opportunities:4,knownValuePaise:600000},{key:'DUE',opportunities:1,knownValuePaise:100000},{key:'UPCOMING',opportunities:0,knownValuePaise:0}],t=>`/x?timing=${t}`);
 expect(segments.map(s=>[s.key,s.count,s.valuePaise])).toEqual([['OVERDUE',4,600000],['DUE',1,100000],['OTHER',5,300000]]);
 expect(segments[0].to).toBe('/x?timing=OVERDUE');expect(segments[2].to).toBeUndefined();
 expect(timingBreakdownSupported(todayQuery('demo-cre-2',{timing:'OVERDUE'}))).toBe(false);expect(timingBreakdownSupported(todayQuery('demo-cre-2'))).toBe(true);
});
it('Sprint 4.1 result card shows insights and actions without customer record rows; empty result offers the populated one',()=>{
 const html=renderToStaticMarkup(<MemoryRouter><BusinessResultCards run={run(900000,0)} compact/></MemoryRouter>);
 expect(html).toContain('Expected revenue');expect(html).toContain('Download');expect(html).toContain('View 20 opportunities');
 expect(html).not.toContain('Open record');expect(html).not.toContain('Supporting customer records');expect(html).not.toContain('Focus on paid service.</p><p');
 const base=run(900000,0);const proposal=base.proposal!;const emptyFirst={...base,proposal:{...proposal,queryResults:[{...proposal.queryResults[0],totals:{...proposal.queryResults[0].totals,customers:0,opportunities:0,knownValuePaise:0}},proposal.queryResults[0]]}} as AiRunResult;
 const chosen=renderToStaticMarkup(<MemoryRouter><BusinessResultCards run={emptyFirst} compact/></MemoryRouter>);
 expect(chosen).toContain('View 20 opportunities');expect(chosen).not.toContain('No matching customers');
});

import {segmentMode,segmentValueLabel,resultComparison} from './resultInsights';
import {railQuestion} from './AssistantContextRail';
it('Sprint 4.2 urgency legend never shows ₹0 for unpriced needs and compares counts unless value is spread',()=>{
 const segments=timingSegments({opportunities:22,knownValuePaise:750000,unknownValueCount:17},[{key:'OVERDUE',opportunities:5,knownValuePaise:750000,unknownValueCount:0},{key:'DUE',opportunities:5,knownValuePaise:0,unknownValueCount:5},{key:'UPCOMING',opportunities:12,knownValuePaise:0,unknownValueCount:12}],t=>t);
 expect(segmentMode(segments)).toBe('count');
 expect(segments.map(s=>segmentValueLabel(s,'count'))).toEqual([expect.stringContaining('7,500'),'Estimate pending','Estimate pending']);
 expect(segmentValueLabel({key:'FREE',label:'Free',count:3,valuePaise:0,unknown:0,color:''},'count')).toContain('0');
 expect(segmentMode([{key:'a',label:'a',count:1,valuePaise:100,color:''},{key:'b',label:'b',count:1,valuePaise:200,color:''}])).toBe('value');
});
it('Sprint 4.2 comparison chips show each validated population and the expanded rail asks real questions',()=>{
 const base=run(900000,0),proposal=base.proposal!;
 const two={...base,proposal:{...proposal,queryResults:[proposal.queryResults[0],{...proposal.queryResults[0],query:todayQuery('demo-cre-2',{category:'CONTRACT'}),totals:{...proposal.queryResults[0].totals,knownValuePaise:28094200,opportunities:40,customers:23}}]}} as AiRunResult;
 expect(resultComparison(two.proposal!.queryResults).map(c=>c.knownValuePaise)).toEqual([900000,28094200]);
 const html=renderToStaticMarkup(<MemoryRouter><BusinessResultCards run={two}/></MemoryRouter>);
 expect(html).toContain('role="tablist"');expect(html).toContain('Contract opportunities');expect(html).toContain('2,80,942');expect(html).not.toContain('Choose result');
 expect(railQuestion('Paid service')).toBe('Show my paid service opportunities and where the value is');
});

import TodayWorklist,{alsoOnCall,basketValueLabel,CallPlan,callBasket,contactReadiness,customerValue,holdings,holdingsLine,languageLabel,vehicleLine,visitFor,visitText,worklistSegments,signalLabels,actionTone,segmentOf} from './TodayWorklist';
import type {BusinessRow,CalendarResult,CustomerContract,CustomerOpportunitySummary,TodayWorkspace as TodayData,UnifiedOpportunity} from '../../../packages/service-autopilot-contracts/src/index';
const opp=(over:Partial<Record<string,unknown>>={})=>({id:'o1',vehicleId:'v1',customerId:'c1',opportunityType:'SERVICE',subtype:'PAID',timing:'DUE',lifecycle:'OPEN',eligibility:'ELIGIBLE',communication:'ALLOWED',allowedChannels:['call'],estimatedValuePaise:150000,current:true,milestoneLabel:'Paid service',title:'Paid service',actionClass:'SERVICE',priorityReason:'',evidence:[],missingInformation:[],suppressionReasons:[],...over}) as unknown as UnifiedOpportunity;
const summary=(over:Partial<CustomerOpportunitySummary>={})=>({customerId:'c1',customerName:'Synthetic Asha 000001',objective:'TIME_SENSITIVE_REQUIREMENT',outreachAllowed:true,knownValuePaise:0,unknownValueCount:0,signals:[],eligibleCounts:{SERVICE:1,CONTRACT:0,FUTURE_ADVICE:0},contactRestrictions:[],vehicleIds:['v1'],opportunityIds:['o1'],priorityBand:3,...over}) as CustomerOpportunitySummary;
it('Sprint 4.3 contact readiness names the actual permitted channel and never assumes a call',()=>{
 expect(contactReadiness(opp(),summary(),false)).toMatchObject({tone:'ok',label:'Call allowed'});
 expect(contactReadiness(opp({allowedChannels:['email']}),summary(),false).label).toBe('Email allowed');
 expect(contactReadiness(opp({allowedChannels:['email','sms']}),summary(),false).label).toBe('Email allowed +1');
 expect(contactReadiness(opp({allowedChannels:[]}),summary(),false)).toMatchObject({tone:'warn',label:'No channel confirmed'});
 expect(contactReadiness(opp({communication:'UNKNOWN'}),summary(),false).label).toBe('Permission unconfirmed');
 expect(contactReadiness(opp({communication:'DENIED'}),summary(),false).tone).toBe('block');
 expect(contactReadiness(opp(),summary({outreachAllowed:false}),false).label).toBe('Do not contact');
 expect(contactReadiness(opp(),summary(),true).label).toBe('Internal only');
});
it('Sprint 4.3 also-on-this-call uses the summary value population and labels other vehicles',()=>{
 const rows=[{vehicleId:'v1',registration:'R1',opportunity:opp()},{vehicleId:'v1',registration:'R1',opportunity:opp({id:'rsa',opportunityType:'CONTRACT',title:'RSA renewal',estimatedValuePaise:49900})},
  {vehicleId:'v2',registration:'R2',opportunity:opp({id:'amc',opportunityType:'CONTRACT',title:'AMC enrolment',estimatedValuePaise:300000})},
  {vehicleId:'v1',registration:'R1',opportunity:opp({id:'x',eligibility:'REVIEW_REQUIRED'})},{vehicleId:'v1',registration:'R1',opportunity:opp({id:'y',lifecycle:'SUPPRESSED'})},{vehicleId:'v1',registration:'R1',opportunity:opp({id:'z',current:false})}] as unknown as BusinessRow[];
 const also=alsoOnCall(rows,'o1','v1');expect(also.map(a=>a.id)).toEqual(['amc','rsa']);expect(also[0].vehicle).toBe('R2');expect(also[1].vehicle).toBeNull();
});
it('Sprint 4.3 customer value is honest for free service, complaints, commitments and unpriced needs',()=>{
 const free=opp({subtype:'FREE',estimatedValuePaise:0});
 expect(customerValue(summary(),free,{title:'Free service 1',internal:false})).toMatchObject({value:'Free service',caption:'Retention visit'});
 expect(customerValue(summary({signals:[{code:'FREE_TO_PAID',current:true}] as CustomerOpportunitySummary['signals']}),free,{title:'Free service 1',internal:false}).caption).toBe('Retention · leads to paid');
 expect(customerValue(summary({knownValuePaise:1299700,eligibleCounts:{SERVICE:2,CONTRACT:2,FUTURE_ADVICE:0}}),free,{title:'Free service 1',internal:false})).toMatchObject({caption:'4 needs',strong:true});
 expect(customerValue(summary(),null,{title:'Complaint recovery',internal:false}).value).toBe('Recovery first');
 expect(customerValue(summary(),null,{title:'Agreed callback',internal:false}).value).toBe('Commitment');
 expect(customerValue(summary({knownValuePaise:0,unknownValueCount:2}),opp({estimatedValuePaise:null}),{title:'Paid',internal:false}).value).toBe('Estimate pending');
 const priced=customerValue(summary({knownValuePaise:649900,eligibleCounts:{SERVICE:1,CONTRACT:1,FUTURE_ADVICE:0}}),opp({estimatedValuePaise:49900}),{title:'RSA',internal:false});
 expect(priced.value).toContain('6,499');expect(priced.caption).toBe('2 needs');expect(priced.caption).not.toContain('This need');expect(priced.strong).toBe(true);
 expect(customerValue(summary({knownValuePaise:100000,unknownValueCount:1,eligibleCounts:{SERVICE:3,CONTRACT:0,FUTURE_ADVICE:0}}),opp(),{title:'Paid',internal:false}).caption).toBe('3 needs · 1 unpriced');
});
it('Sprint 4.3 segments partition the loaded list exactly; labels and tones are readable',()=>{
 const list=[summary(),summary({outreachAllowed:false,objective:'INTERNAL_REVIEW'}),summary({objective:'COMPLAINT_RECOVERY'}),summary({knownValuePaise:100000,unknownValueCount:1})];
 const s=worklistSegments(list);expect(s.counts).toEqual({all:4,ready:2,review:1,recovery:1});expect(s.knownValuePaise).toBe(100000);expect(s.unknown).toBe(1);
 expect(segmentOf(list[2])).toBe('recovery');expect(languageLabel('mr')).toBe('Marathi');expect(languageLabel('hi-IN')).toBe('Hindi');expect(languageLabel(null)).toBe('');
 expect(signalLabels(summary({signals:[{code:'REPEATED_COMPLAINTS',current:true},{code:'MULTIPLE_OPPORTUNITIES',current:true}] as CustomerOpportunitySummary['signals']}))).toEqual(['Repeated complaints']);
 expect(actionTone({urgency:'Recovery first',internal:false,title:'Complaint recovery'})).toBe('red');expect(actionTone({urgency:'Overdue',internal:false,title:'x'})).toBe('orange');expect(actionTone({urgency:'Due now',internal:false,title:'x'})).toBe('blue');
});
it('Sprint 4.3 worklist renders decision header, segment tabs and no CRM status column',()=>{
 const data={actorId:'demo-cre-2',businessDate:'2026-12-10',operationalNow:'2026-12-10T03:30:00Z',queriedAt:'2026-12-10T03:30:00Z',evaluatedAt:null,counts:{customersRequiringAttention:2},customers:[summary({knownValuePaise:150000}),summary({customerId:'c2',customerName:'Synthetic Kabir 000010',objective:'COMPLAINT_RECOVERY'})],limitations:[]} as TodayData;
 const html=renderToStaticMarkup(<MemoryRouter><TodayWorklist data={data} calendar={null} actorId="demo-cre-2" revision={0} onRetry={()=>{}} allWorkTo="/service-autopilot/opportunities"/></MemoryRouter>);
 expect(html).toContain('Who to contact today');expect(html).toContain('Ready to contact');expect(html).toContain('Recovery');expect(html).toContain('1,500');
 expect(html).toContain('Asha');expect(html).toContain('Kabir');expect(html).not.toContain('Potential &amp; status');expect(html).toContain('Showing 2 of 2');
});
it('Sprint 4.4 call basket opens with the primary need, ranks the rest by value and never shows a free need as ₹0',()=>{
 const rows=[{vehicleId:'v1',registration:'R1',opportunity:opp({subtype:'FREE',estimatedValuePaise:0,title:'Free service 1'})},{vehicleId:'v1',registration:'R1',opportunity:opp({id:'rsa',opportunityType:'CONTRACT',title:'RSA renewal',estimatedValuePaise:49900})},
  {vehicleId:'v2',registration:'R2',opportunity:opp({id:'ew',opportunityType:'CONTRACT',title:'Extended warranty',estimatedValuePaise:999900})},{vehicleId:'v1',registration:'R1',opportunity:opp({id:'adv',opportunityType:'FUTURE_ADVICE',title:'Brake advice',estimatedValuePaise:null})},
  {vehicleId:'v1',registration:'R1',opportunity:opp({id:'x',eligibility:'REVIEW_REQUIRED',estimatedValuePaise:50000})}] as unknown as BusinessRow[];
 const basket=callBasket(rows,rows[0]!.opportunity,'v1',(id,reg)=>id==='v2'?`Model 2 · ${reg}`:reg);
 expect(basket.items.map(i=>[i.id,i.role])).toEqual([['o1','opening'],['ew','best'],['rsa',null],['adv',null]]);
 expect(basket.best?.id).toBe('ew');expect(basket.items[1]!.vehicle).toBe('Model 2 · R2');expect(basket.items[2]!.vehicle).toBeNull();
 expect(basket.items.map(basketValueLabel)).toEqual(['Free','₹9,999','₹499','Pending']);
 expect(callBasket(rows,opp({id:'x',eligibility:'REVIEW_REQUIRED'}),'v1').items.some(i=>i.role==='opening')).toBe(false);
});
it('Sprint 4.4 vehicle line shows model and registration once, with a count of other vehicles',()=>{
 const vehicles=[{id:'v1',registration:'MH12AB1234',model:'Nexon'},{id:'v2',registration:'MH12CD5678',model:'Punch'}];
 expect(vehicleLine(vehicles,'v2','R2',2)).toEqual({text:'Punch · MH12CD5678',more:1});
 expect(vehicleLine(undefined,'v1','MH12AB1234',1)).toEqual({text:'MH12AB1234',more:0});
 expect(vehicleLine(vehicles,null,'Customer complaint',2).text).toBe('Nexon · MH12AB1234');
});
it('Sprint 4.4 holdings judge coverage by date, not stored status',()=>{
 const products=[{id:'rsa',name:'Roadside assistance',category:'RSA' as const},{id:'ew',name:'Extended warranty',category:'EW' as const},{id:'amc',name:'Maintenance',category:'AMC' as const}];
 const contract=(over:Partial<CustomerContract>)=>({productId:'rsa',status:'ACTIVE',validFrom:'2025-12-01',validThrough:'2026-11-30',...over}) as CustomerContract;
 const list=holdings([contract({}),contract({productId:'ew',validThrough:'2028-03-31'}),contract({productId:'amc',status:'CANCELLED'})],products,'2026-12-10');
 expect(list.map(h=>h.state)).toEqual(['active','expired','cancelled']);expect(list[0]!.text).toBe('Extended warranty · till Mar 2028');expect(list[1]!.text).toBe('RSA · expired 30 Nov');
 expect(holdingsLine(list)).toBe('Has Extended warranty · till Mar 2028, RSA · expired 30 Nov +1');expect(holdingsLine([])).toBe('No plans yet');
});
it('Sprint 4.4 visit status prefers a booked visit, then an open callback, and ignores cancelled ones',()=>{
 const cal=(over:Partial<CalendarResult>)=>({operationalNow:'2026-12-10T03:30:00Z',appointments:[],tasks:[],overdue:[],...over}) as unknown as CalendarResult;
 const appt=(over:Record<string,unknown>)=>({customerId:'c1',status:'CONFIRMED',serviceType:'PAID',startsAt:'2026-12-12T08:30:00Z',endsAt:'2026-12-12T09:00:00Z',...over});
 const booked=visitFor('c1',cal({appointments:[appt({status:'CANCELLED',startsAt:'2026-12-11T04:30:00Z'}),appt({})] as never}));
 expect(booked).toMatchObject({kind:'booked',label:'Paid service'});expect(visitText(booked)).toMatch(/^Booked · Sat.*12 Dec.*2:00.*Paid service$/i);
 const callback=visitFor('c1',cal({tasks:[{customerId:'c1',status:'OPEN',type:'CALLBACK',dueAt:'2026-12-11T09:30:00Z'}] as never}));
 expect(callback?.kind).toBe('callback');expect(visitFor('c2',cal({appointments:[appt({})] as never}))).toBeNull();expect(visitText(null)).toBe('Not booked');expect(visitFor('c1',null)).toBeNull();
});
it('Sprint 4.4 call plan ranks the basket, shows the facts once and has no second action',()=>{
 const html=renderToStaticMarkup(<MemoryRouter><CallPlan name="Isha" totalPaise={2149600} basket={[{id:'a',label:'RSA cover review',vehicle:null,valuePaise:49900,free:false,role:'opening'},{id:'b',label:'Extended warranty',vehicle:'Model 1 · R2',valuePaise:999900,free:false,role:'best'},{id:'c',label:'Free service 1',vehicle:null,valuePaise:0,free:true,role:null}]} language="Tamil" reach={{tone:'ok',text:'Call'}} watch={['Moving to paid service']} holdings={[{label:'RSA',state:'expired',text:'RSA · expired 30 Nov'}]} visit={null} to="/c/1"/></MemoryRouter>);
 expect(html).toContain('₹21,496');expect(html).toContain('3 needs');expect(html).toContain('Opening');expect(html).toContain('Best next');expect(html).toContain('Free');expect(html).not.toContain('₹0');
 expect(html).toContain('Tamil');expect(html).toContain('RSA · expired 30 Nov');expect(html).toContain('Not booked');expect(html).not.toContain('<a ');
 expect(html).not.toContain('Open with');expect(html).not.toContain('Known value');
});
it('Sprint 4.4 worklist row has no pills or single-need value caption',()=>{
 const data={actorId:'demo-cre-2',businessDate:'2026-12-10',operationalNow:'2026-12-10T03:30:00Z',queriedAt:'2026-12-10T03:30:00Z',evaluatedAt:null,counts:{customersRequiringAttention:1},customers:[summary({knownValuePaise:150000})],limitations:[]} as TodayData;
 const html=renderToStaticMarkup(<MemoryRouter><TodayWorklist data={data} calendar={null} actorId="demo-cre-2" revision={0} onRetry={()=>{}} allWorkTo="/x"/></MemoryRouter>);
 expect(html).toContain('Coming for');expect(html).toContain('Customer &amp; vehicle');expect(html).not.toContain('Also offer');expect(html).not.toContain('This need');
});
import TodayWorkshopPanel,{capacitySummary,freeSlots,timelineRows} from './TodayWorkshopPanel';
const slot=(h:number,over:Record<string,unknown>={})=>({id:`s${h}`,startsAt:`2026-12-10T${String(h).padStart(2,'0')}:30:00.000Z`,capacity:2,remaining:2,active:true,...over}) as never;
const NOW='2026-12-10T03:30:00.000Z';
it('Sprint 4.6 free slots are future, open and not full; capacity summary is honest',()=>{
 const slots=[slot(3),slot(4),slot(5,{remaining:1}),slot(6,{remaining:0}),slot(8,{active:false}),slot(9)];
 expect(freeSlots(slots,NOW).map(s=>[s.time,s.free])).toEqual([['10:00',2],['11:00',1],['3:00',2]]);
 expect(capacitySummary(slots,NOW)).toMatchObject({open:5,total:8,next:'10:00 am',tone:'ok'});
 expect(capacitySummary([slot(4,{remaining:0}),slot(5,{remaining:0})],NOW)).toMatchObject({open:0,next:null,tone:'full'});
 expect(capacitySummary([slot(4,{remaining:1}),slot(5,{remaining:0})],NOW).tone).toBe('low');
 expect(capacitySummary([],NOW).tone).toBe('none');
});
it('Sprint 4.6 timeline puts overdue first and shows names, never the raw evidence',()=>{
 const rows=timelineRows([{id:'a1',customerId:'c1',vehicleId:'v1',status:'ARRIVED',startsAt:'2026-12-10T05:00:00Z',serviceType:'PAID'}] as never,
  [{id:'t1',customerId:'c2',vehicleId:null,type:'CALLBACK',dueAt:'2026-12-10T08:30:00Z',commitmentEvidence:'Customer asked for a call after lunch to discuss the quotation'},{id:'t0',customerId:'c9',vehicleId:null,type:'CALLBACK',dueAt:'2026-12-09T08:30:00Z',commitmentEvidence:'x'}] as never,NOW,id=>({c1:'Isha',c2:'Kabir'} as Record<string,string>)[id]??null);
 expect(rows.map(r=>r.title)).toEqual(['Customer callback','Isha · Paid service','Call back Kabir']);
 expect(rows[0]).toMatchObject({tag:'Overdue',when:'9 Dec'});expect(rows[1]).toMatchObject({tag:'Arrived',when:'10:30 am'});expect(rows[2].when).toBe('2:00 pm');
 expect(rows.some(r=>r.title.includes('quotation'))).toBe(false);
});
it('Sprint 4.6 workshop panel shows free times, one calendar link and an actionable empty state',()=>{
 const calendar={from:'2026-12-10',to:'2026-12-11',actorId:'demo-cre-2',operationalNow:NOW,slots:[slot(3),slot(4),slot(5)],appointments:[],tasks:[],overdue:[],limitations:[]} as never;
 const render=(ready:number)=>renderToStaticMarkup(<MemoryRouter><TodayWorkshopPanel calendar={calendar} calendarError="" onRetry={()=>{}} view="summary" onShowAll={()=>{}} appointments={[]} tasks={[]} callbacks={[]} nameFor={()=>null} readyCount={ready} onShowReady={()=>{}}/></MemoryRouter>);
 const html=render(14);
 expect(html).toContain('4 open places');expect(html).toContain('10:00 am');expect(html).toContain('11:00');expect(html).toContain('Nothing booked yet');expect(html).toContain('See 14 customers ready to contact');
 expect(html.match(/href="\/service-autopilot\/calendar"/g)?.length).toBe(1);expect(html).toContain('shared with other CREs');
 expect(render(0)).not.toContain('ready to contact');
});
import {readFileSync} from 'node:fs';
it('Sprint 4.7 Today sources stay clean UTF-8 (no mis-encoded separators)',()=>{
 for(const file of ['./TodayWorkspace.tsx','./TodayWorklist.tsx','./TodayRecommendations.tsx','./TodayWorkshopPanel.tsx']){
  const text=readFileSync(new URL(file,import.meta.url),'utf8');
  expect(text.charCodeAt(0)).not.toBe(0xfeff);expect(text).not.toMatch(/Â|â€/);
 }
});
it('Sprint 4.8 day line follows the real clock and points to the next useful step',()=>{
 expect(dayLine('2026-12-12T03:00:00Z',14,0)).toBe('Fresh start — 14 customers are ready to contact.');
 expect(dayLine('2026-12-12T08:00:00Z',1,0)).toBe('Prime calling time — 1 customer is ready.');
 expect(dayLine('2026-12-12T13:00:00Z',3,0)).toContain('Before you wrap up');
 expect(dayLine('2026-12-12T13:00:00Z',3,2)).toBe('2 callbacks are waiting — start there.');
 expect(dayLine('2026-12-12T03:00:00Z',0,0)).toBe('A calm start — nothing urgent yet.');
});
