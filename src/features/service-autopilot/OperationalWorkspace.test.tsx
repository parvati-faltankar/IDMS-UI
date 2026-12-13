import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';import { MemoryRouter,matchPath } from 'react-router-dom';
import OpportunityWorkspace,{operationalQuery,ResultState} from './OpportunityWorkspace';import { isolatedSelection } from './Customer360Page';import { queryBusiness,loadCustomer360 } from './api/businessClient';import { RequestGate } from './api/requestGate';import type { UnifiedOpportunity } from '../../../packages/service-autopilot-contracts/src/index';import { readFileSync } from 'node:fs';
import { updateWorkspaceParams } from './OpportunityWorkspace';
import { engagementLink, nextCustomer, nextQueueIndex, queueOrigin } from './queueNavigation';
import { customerName, contactLabel, inr, opportunityView, primaryOpportunity, recommendationSelection, customerEvidence } from './businessPresentation';
import type { BusinessRow, Customer360 } from '../../../packages/service-autopilot-contracts/src/index';
import type { CommercialCustomerDetail } from '../../../packages/service-autopilot-contracts/src/index';
afterEach(()=>vi.unstubAllGlobals());
const technical={id:'advice-6',customerId:'customer-6',vehicleId:'vehicle-6',opportunityType:'FUTURE_ADVICE',title:'Reassess braking concern',subtype:'REASSESSMENT',actionClass:'INTERNAL_ESCALATION',timing:'EVENT_READY',dueDate:null,estimatedValuePaise:null,eligibility:'REVIEW_REQUIRED',communication:'DENIED',lifecycle:'REVIEW'} as UnifiedOpportunity;
it('P06.1C carries the exact opportunity and vehicle instead of Customer 360 portfolio default',()=>{
 const unrelated={customerId:'customer-6',vehicleId:'vehicle-46',opportunity:{...technical,id:'other',vehicleId:'vehicle-46',actionClass:'ENROLMENT'}} as BusinessRow;
 const correct={customerId:'customer-6',vehicleId:'vehicle-6',opportunity:technical} as BusinessRow;
 const row=primaryOpportunity([unrelated,correct]);expect(row).toBe(correct);
 const url=engagementLink(row!.customerId,row!.vehicleId,'/service-autopilot/today',0,row!.opportunity!.id,true),params=new URLSearchParams(url.split('?')[1]);expect(params.get('vehicleId')).toBe('vehicle-6');expect(params.get('opportunityId')).toBe('advice-6');expect(params.get('intent')).toBe('internal_review');
 const data={customer:{id:'customer-6'},selectedVehicleId:'vehicle-6',opportunities:[technical]} as Customer360;
 expect(recommendationSelection(data,'advice-6','vehicle-6')).toEqual(['advice-6']);expect(recommendationSelection({...data,selectedVehicleId:'vehicle-46'},'advice-6','vehicle-6')).toEqual([]);expect(recommendationSelection(data,'stale-id','vehicle-6')).toEqual([]);expect(recommendationSelection(data,'advice-6',null)).toEqual([]);
});
it('P06.1C separates technical urgency, commercial state and denied contact',()=>{const view=opportunityView(technical,'2026-12-10');expect(view.action).toBe('Internal review');expect(view.urgency).toBe('Technical review');expect(view.permission).toBe('Do not contact');expect(view.status).toBe('Needs review');expect(view.value).toBe('Unavailable');});
it('P06.1C technical explanations use only the associated recorded advice',()=>{const opportunity={...technical,sourceId:'source-brake'} as UnifiedOpportunity;const source={advice:[{id:'source-brake',vehicleId:'vehicle-6',component:'Brakes',recommendation:'Inspect the recorded braking concern'},{id:'other',vehicleId:'vehicle-46',component:'Tyres',recommendation:'Unrelated advice'}],complaints:[],summary:null} as unknown as CommercialCustomerDetail;const view=opportunityView(opportunity,'2026-12-10',[],source);expect(view.title).toBe('Brakes reassessment');expect(view.reason).toContain('Inspect the recorded braking concern');expect(view.reason).not.toContain('Unrelated');});
it('P06.1C recovery uses the versioned window and preserves its inclusive last day',()=>{const opportunity={...technical,opportunityType:'CONTRACT',subtype:'RECOVERY',productId:'rsa',productVersion:2,dueDate:'2026-12-01',actionClass:'RECOVERY'} as UnifiedOpportunity;
 expect(opportunityView(opportunity,'2026-12-10').deadline).toBe('Window unavailable');
 const view=opportunityView(opportunity,'2026-12-10',[{id:'rsa',version:2,recoveryEnabled:true,recoveryDays:9}]);expect(view.reason).toContain('0 days');expect(opportunityView(opportunity,'2026-12-11',[{id:'rsa',version:2,recoveryEnabled:true,recoveryDays:9}]).reason).toContain('closed');
});
it('P06.1C presentation removes seed labels and never presents test tokens as callable phone numbers',()=>{expect(customerName('Synthetic Isha 000007')).toBe('Isha');expect(contactLabel('DEMO-NOT-CALLABLE-000007')).toContain('not callable');expect(contactLabel(null)).toBe('Contact unavailable');expect(inr(null)).toBe('Unavailable');expect(inr(0)).toContain('0');expect(inr(123456700)).toContain('12,34,567');});
it('P06.1C grouped evidence retains authoritative AND/OR query restrictions',async()=>{const request=vi.fn().mockResolvedValue(new Response(JSON.stringify({query:{},scope:{},businessDate:'2026-12-10',totals:{customers:0,vehicles:0,opportunities:0,service:0,contract:0,futureAdvice:0,knownValuePaise:0,unknownValueCount:0},page:1,pageSize:100,totalRows:0,rows:[],freshness:{queriedAt:'2026-12-10T03:30:00Z'},limitations:[],evidenceReferences:[]})));vi.stubGlobal('fetch',request);
 const requires=[{category:'SERVICE' as const},{category:'CONTRACT' as const}],any=[{timing:'OVERDUE'},{timing:'DUE'}];await customerEvidence(['customer-6'],{filters:{creId:'cre-2'},requires,any,actionableOnly:false},new AbortController().signal);const query=JSON.parse(request.mock.calls[0]?.[1].body);expect(query.requires).toEqual(requires);expect(query.any).toEqual(any);expect(query.filters).toEqual({creId:'cre-2',customerId:'customer-6'});expect(query.granularity).toBe('opportunities');});
it('operational queue and directory request distinct server granularities',()=>{expect(operationalQuery(new URLSearchParams()).granularity).toBe('customerGroups');expect(operationalQuery(new URLSearchParams(),true).granularity).toBe('customers');expect(operationalQuery(new URLSearchParams('view=CONTRACT')).filters?.category).toBe('CONTRACT');});
it('keeps page/search/filter state in canonical URL requests',()=>{const p=new URLSearchParams({q:'Synthetic',page:'2',filters:JSON.stringify({timing:'OVERDUE'}),includeOther:'true'});const q=operationalQuery(p);expect(q.page).toBe(2);expect(q.filters).toEqual({q:'Synthetic',timing:'OVERDUE'});expect(q.actionableOnly).toBe(false);});
it('shows loading and empty messages without fabricated records',()=>{expect(renderToStaticMarkup(<ResultState loading error="" empty={false} retry={()=>{}}/>)).toContain('Loading your worklist');expect(renderToStaticMarkup(<ResultState loading={false} error="" empty retry={()=>{}}/>)).toContain('No matching records');});
it('backend failures retain retry and do not render success',()=>{const html=renderToStaticMarkup(<ResultState loading={false} error="Backend unavailable" empty={false} retry={()=>{}}/>);expect(html).toContain('role="alert"');expect(html).toContain('Retry');});
it('renders operational navigation controls in both directory and worklist',()=>{for(const directory of [true,false]){const html=renderToStaticMarkup(<MemoryRouter><OpportunityWorkspace directory={directory}/></MemoryRouter>);expect(html).toContain(directory?'Customers and vehicles':'Priority');expect(html).toContain('Advanced filters');expect(html).toContain('Refresh');}});
it('older async response cannot replace newer request generation',async()=>{const gate=new RequestGate();let oldResolve:(v:string)=>void=()=>{};const oldResponse=new Promise<string>(resolve=>{oldResolve=resolve;});let shown='';const old=gate.begin();const prior=oldResponse.then(v=>{if(old())shown=v;});const current=gate.begin();if(current())shown='new';oldResolve('old');await prior;expect(shown).toBe('new');});
it('selected opportunity context cannot cross vehicle boundaries',()=>{const a={id:'a',vehicleId:'v1'} as UnifiedOpportunity,b={id:'b',vehicleId:'v2'} as UnifiedOpportunity;expect(isolatedSelection(['a','b'],[a,b],'v2')).toEqual(['b']);});
it('both independent and integrated entry points retain the module wildcard route',()=>{const standalone=readFileSync('src/features/service-autopilot/standalone.tsx','utf8'),integrated=readFileSync('src/routes/listRoutes.tsx','utf8');expect(standalone).toContain('/service-autopilot/*');expect(integrated).toContain('${paths.serviceAutopilot}/*');for(const path of ['/service-autopilot/opportunities','/service-autopilot/customers/demo-customer-000007'])expect(matchPath('/service-autopilot/*',path)).not.toBeNull();});
it('query client transmits the validated canonical body, abort signal and HTTP errors',async()=>{const request=vi.fn().mockResolvedValue(new Response('{}',{status:503}));vi.stubGlobal('fetch',request);await expect(queryBusiness({granularity:'customers',pageSize:25})).rejects.toThrow('temporarily unavailable');expect(request.mock.calls[0]?.[0]).toContain('/business-query');expect(request.mock.calls[0]?.[1].body).toBe(JSON.stringify({granularity:'customers',pageSize:25}));});
it('customer switch requests a stable ID and selected vehicle, invalid payloads fail',async()=>{const request=vi.fn().mockResolvedValue(new Response('{}'));vi.stubGlobal('fetch',request);await expect(loadCustomer360('c1','v1',2)).rejects.toThrow('invalid response');expect(request.mock.calls[0]?.[0]).toContain('/customer360/c1?vehicleId=v1&historyPage=2');});

it('P06.1 query edits preserve AI AND requirements and reset server pagination',()=>{
 const requires=[{category:'SERVICE'},{category:'CONTRACT',productId:'RSA-DEMO'}];
 const original=new URLSearchParams({assistantQuery:JSON.stringify({granularity:'customerGroups',requires,filters:{timing:'OVERDUE'},page:4}),page:'5'});
 const edited=updateWorkspaceParams(original,{q:'Isha',sort:'name',direction:'desc',includeOther:'true'});
 const query=operationalQuery(edited);
 expect(query.requires).toEqual(requires);expect(query.page).toBe(1);expect(query.sort).toBe('name');expect(query.direction).toBe('desc');expect(query.actionableOnly).toBe(false);expect(query.filters).toEqual({q:'Isha',timing:'OVERDUE'});
 expect(original.get('page')).toBe('5');
 const removed=updateWorkspaceParams(edited,{q:'',filters:'{}'});
 expect(operationalQuery(removed).filters).toEqual({});
 expect(operationalQuery(updateWorkspaceParams(edited,{page:'2'})).page).toBe(2);
});

it('P06.1 workspace renders selected views and readable removable filters without filter JSON',()=>{
 const path='/service-autopilot/opportunities?view=CONTRACT&filters='+encodeURIComponent(JSON.stringify({timing:'OVERDUE',communication:'DENIED'}));
 const html=renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><OpportunityWorkspace/></MemoryRouter>);
 expect(html).toContain('aria-label="Remove Timing filter"');expect(html).toContain('aria-label="Remove Communication filter"');expect(html).toContain('Clear all');
 expect(html).toMatch(/aria-pressed="true"[^>]*>Contracts/);expect(html).not.toContain('Active filters: {');
});

it('P06.1B next-customer selection accounts for saved rows leaving the queue and skips the current customer',()=>{
 expect(nextQueueIndex([{customerId:'first'},{customerId:'current'},{customerId:'current'},{customerId:'next'}],'current',1)).toBe(3);
 expect(nextQueueIndex([{customerId:'first'},{customerId:'next'}],'removed',1)).toBe(1);
 expect(nextQueueIndex([{customerId:'current'}],'current',0)).toBe(-1);
 expect(nextQueueIndex([{customerId:'next'}],'removed',Number.NaN)).toBe(0);
});
it('P06.1B queue links retain the exact originating filters and reject non-module origins',()=>{
 const origin='/service-autopilot/opportunities?filters='+encodeURIComponent(JSON.stringify({timing:'OVERDUE'}))+'&sort=due&direction=desc&page=2';
 const to=engagementLink('customer one','vehicle one',origin,4),params=new URLSearchParams(to.split('?')[1]);
 expect(params.get('queue')).toBe(origin);expect(params.get('vehicleId')).toBe('vehicle one');expect(params.get('queueAt')).toBe('4');
 expect(queueOrigin('https://example.com')).toBeNull();expect(queueOrigin('/service-autopilot/customers/another')).toBeNull();
});
it('P06.1B next customer uses fresh server pages and retains canonical AND requirements, CRE scope and sorting',async()=>{
 const requires=[{category:'SERVICE'},{category:'CONTRACT'}];
 const origin='/service-autopilot/opportunities?my=true&assistantQuery='+encodeURIComponent(JSON.stringify({granularity:'customerGroups',filters:{timing:'OVERDUE'},requires,page:1,pageSize:25,sort:'due',direction:'desc',actionableOnly:false}));
 const response=(ids:string[],page:number)=>({query:{},scope:{},businessDate:'2026-12-10',granularity:'customerGroups',resolvedRange:null,totals:{customers:26,vehicles:26,opportunities:26,service:26,contract:0,futureAdvice:0,knownValuePaise:0,unknownValueCount:26,currency:'INR'},page,pageSize:25,totalRows:26,rows:ids.map(id=>({id,customerId:id,customerName:id,language:'English',summary:null,opportunity:null,activeVehicles:1,matchingOpportunities:1,allCurrentOpportunities:1,service:1,contract:0,futureAdvice:0,knownValuePaise:0,unknownValueCount:1,vehicleId:null})),freshness:{queriedAt:'2026-12-10T03:30:00Z',oldestEvaluation:null,newestEvaluation:null},limitations:[],evidenceReferences:[]});
 const request=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(response(['current'],1)))).mockResolvedValueOnce(new Response(JSON.stringify(response(['next'],2))));vi.stubGlobal('fetch',request);
 const to=await nextCustomer(origin,'current',0,'cre-selected',new AbortController().signal);
 expect(to).toContain('/customers/next?');expect(request).toHaveBeenCalledTimes(2);
 const body=JSON.parse(request.mock.calls[1]?.[1].body);expect(body.requires).toEqual(requires);expect(body.filters).toEqual({timing:'OVERDUE',creId:'cre-selected'});expect(body.sort).toBe('due');expect(body.direction).toBe('desc');expect(body.page).toBe(2);
});

import {FILTER_FIELDS,FILTER_GROUPS,coverageChip,customerBadge,opportunityColumns,queryHeadline,relativeDue,rowValue} from './OpportunityPresentation';
it('Sprint 5.0 list headline describes the query in business words, never IDs or JSON',()=>{
 expect(queryHeadline({filters:{category:'SERVICE',subtype:'PAID',timing:'OVERDUE',creId:'demo-cre-2'}})).toBe('Paid service · Overdue');
 expect(queryHeadline({filters:{category:'CONTRACT',subtype:'RECOVERY'},any:[{timing:'DUE'},{timing:'OVERDUE'}]})).toBe('Contracts · Recovery · Due now or Overdue');
 expect(queryHeadline({filters:{},requires:[{category:'SERVICE'},{category:'CONTRACT',productCategory:'RSA'}]})).toBe('Service and Contracts RSA');
 expect(queryHeadline({filters:{customerId:'demo-customer-000007'}})).toBe('Your selected list');
});
it('Sprint 5.0 drawer keeps every filter key exactly once, grouped',()=>{
 const keys=FILTER_FIELDS.map(f=>f.key);expect(new Set(keys).size).toBe(keys.length);expect(keys.length).toBe(28);
 expect(FILTER_FIELDS.every(f=>FILTER_GROUPS.some(([g])=>g===f.group))).toBe(true);
});
const sampleOpp={id:'o1',vehicleId:'v1',customerId:'c1',opportunityType:'SERVICE',subtype:'PAID',timing:'OVERDUE',lifecycle:'OPEN',eligibility:'ELIGIBLE',communication:'ALLOWED',allowedChannels:['call'],estimatedValuePaise:150000,current:true,actionClass:'SERVICE'} as unknown as UnifiedOpportunity;
const sampleRow=(over:Record<string,unknown>={})=>({id:'r1',customerId:'c1',customerName:'Synthetic Kabir 000010',assignedCreId:'demo-cre-2',vehicleId:'v1',registration:'DEMO R000010',modelId:'m',variantId:'v',mobile:'DEMO-NOT-CALLABLE-000010',email:null,city:null,language:'mr',activeVehicles:2,matchingOpportunities:5,allCurrentOpportunities:9,service:1,contract:4,futureAdvice:0,nextDue:'2026-12-10',knownValuePaise:1799600,unknownValueCount:0,
 summary:{customerId:'c1',knownValuePaise:1799600,unknownValueCount:0,signals:[],eligibleCounts:{SERVICE:1,CONTRACT:4,FUTURE_ADVICE:0},outreachAllowed:true},opportunity:null,...over}) as unknown as BusinessRow;
it('Sprint 5.0 value is the need for need lists and the customer total for customer lists, never ₹0',()=>{
 expect(rowValue(sampleRow({opportunity:sampleOpp,knownValuePaise:150000}),true,sampleOpp,{title:'Paid service',internal:false})).toMatchObject({value:'₹1,500',caption:'Total ₹17,996'});
 expect(rowValue(sampleRow({opportunity:{...sampleOpp,subtype:'FREE',estimatedValuePaise:0}}),true,null,null).value).toBe('Free');
 expect(rowValue(sampleRow({opportunity:{...sampleOpp,estimatedValuePaise:null}}),true,null,null).value).toBe('Pending');
 expect(rowValue(sampleRow(),false,sampleOpp,{title:'Paid service',internal:false})).toMatchObject({value:'₹17,996',caption:'5 needs'});
});
it('Sprint 5.0 rows read like Today: no placeholders, raw contact, status dumps or evidence',()=>{
 const view={title:'Paid service',reason:'Paid service is 5 days past its due date.',urgency:'Overdue',deadline:'5 Dec 2026',permission:'',status:'Open',action:'Prepare engagement',internal:false,value:''};
 const columns=opportunityColumns({directory:false,needLevel:false,mine:true,businessDate:'2026-12-10',products:[],evidenceError:'',primary:r=>({...r,opportunity:sampleOpp}),view:()=>view,destination:()=>'/service-autopilot/customers/c1',evidenceRows:()=>[],source:()=>undefined,creName:()=>'Alia'});
 const row=sampleRow(),html=renderToStaticMarkup(<MemoryRouter>{columns.map(c=><div key={c.id}>{c.renderCell(row,{row,rowId:row.id,rowIndex:0,isSelected:false})}</div>)}</MemoryRouter>);
 expect(columns.map(c=>c.label)).toEqual(['Customer','Coming for','Due','Value','Contact & next step']);
 expect(html).toContain('Kabir');expect(html).not.toContain('more needs');expect(html).toContain('Premium');expect(html).toContain('Today');expect(html).not.toMatch(/>[^<]*5 days past its due date/);expect(html).toContain('Overdue');expect(html).toContain('17,996');expect(html).toContain('Call allowed');expect(html).toContain('Prepare engagement');
 expect(html).not.toMatch(/Loading[a-z ]*\?|not callable|View evidence|Assigned CRE:/);
 const loading=opportunityColumns({directory:true,needLevel:false,mine:false,businessDate:'2026-12-10',products:[],evidenceError:'',primary:()=>undefined,view:()=>null,destination:()=>null,evidenceRows:()=>undefined,source:()=>undefined,creName:()=>'Alia'});
 const loadingHtml=renderToStaticMarkup(<MemoryRouter>{loading.map(c=><div key={c.id}>{c.renderCell(row,{row,rowId:row.id,rowIndex:0,isSelected:false})}</div>)}</MemoryRouter>);
 expect(loadingHtml).toContain('2 vehicles');expect(loadingHtml).toContain('Loading…');expect(loadingHtml).not.toContain('?');
});
it('Sprint 5.0 workspace shows a readable list headline and no AI-query or limitation text',()=>{
 const q={granularity:'opportunities',filters:{category:'SERVICE',subtype:'PAID',timing:'OVERDUE'},any:[],requires:[],page:1,pageSize:25};
 const html=renderToStaticMarkup(<MemoryRouter initialEntries={['/service-autopilot/opportunities?assistantQuery='+encodeURIComponent(JSON.stringify(q))]}><OpportunityWorkspace/></MemoryRouter>);
 expect(html).toContain('Paid service · Overdue');expect(html).toContain('Clear this list');expect(html).not.toContain('AI query');expect(html).not.toContain('Remove AI query');
 expect(html).not.toContain('no authenticated current-employee identity');
});
it('Sprint 5.1 one customer badge by priority, always with a reason',()=>{
 const row=(signals:string[],value=500000,objective='TIME_SENSITIVE_REQUIREMENT')=>({knownValuePaise:value,summary:{knownValuePaise:value,objective,signals:signals.map(code=>({code,current:true}))}}) as unknown as BusinessRow;
 expect(customerBadge(row(['UNRESOLVED_COMPLAINT','FREE_TO_PAID'],2000000))).toMatchObject({kind:'risk',reason:'Open complaint'});
 expect(customerBadge(row([],1799600))).toMatchObject({kind:'premium',label:'Premium'});expect(customerBadge(row([],1799600))?.reason).toContain('17,996');
 expect(customerBadge(row(['FREE_TO_PAID','FIRST_FREE_STAGE']))?.kind).toBe('growing');
 expect(customerBadge(row(['FIRST_FREE_STAGE']))?.kind).toBe('new');
 expect(customerBadge(row(['MULTIPLE_OPPORTUNITIES']))).toBeNull();
 expect(customerBadge(row([],500000,'COMPLAINT_RECOVERY'))?.kind).toBe('risk');
});
it('Sprint 5.1 due reads relative to the business date; cover shows only when it exists',()=>{
 expect(relativeDue('2026-12-10','2026-12-10')).toEqual({label:'Today',tone:'today'});
 expect(relativeDue('2026-12-11','2026-12-10').label).toBe('Tomorrow');
 expect(relativeDue('2027-01-09','2026-12-10').label).toBe('In 30 days');
 expect(relativeDue('2026-12-05','2026-12-10')).toEqual({label:'5 days late',tone:'late'});
 expect(relativeDue(null,'2026-12-10').label).toBe('—');
 expect(coverageChip([{label:'AMC',state:'active',text:'AMC · till May 2027'}])).toEqual({text:'AMC till May 2027',tone:'ok'});
 expect(coverageChip([{label:'RSA',state:'expired',text:'RSA · expired 30 Nov'}])).toEqual({text:'RSA expired',tone:'warn'});
 expect(coverageChip([])).toBeNull();expect(coverageChip(null)).toBeNull();
});

