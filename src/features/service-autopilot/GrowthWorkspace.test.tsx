import { LocalizationProvider } from '../../localization';
import { afterEach, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { isGrowthDashboard, isGrowthInvestigation, isTodayWorkspace, type GrowthDashboard, type GrowthInvestigation } from '../../../packages/service-autopilot-contracts/src/index';
import TodayWorkspace, { TODAY_PRIMARY_METRICS } from './TodayWorkspace';
import GrowthDashboardPage, { GrowthView, GrowthInsightsView, amountLabel, commercialDistribution, growthSummary } from './GrowthDashboard';
import IntegrationSettings from './IntegrationSettings';
import { loadGrowth, investigateGrowth } from './api/growthClient';
import { growthHref, growthRangeError, growthReturn, readGrowthFilter, withGrowthReturn } from './growthPresentation';
import { engagementLink } from './queueNavigation';
import GrowthBusinessFindings from './GrowthBusinessFindings';
import { isGrowthAssistantResult } from '../../../packages/service-autopilot-contracts/src/index';
const dashboard:GrowthDashboard={filter:{from:'2026-12-01',to:'2026-12-14'},businessDate:'2026-12-13',queriedAt:'2026-12-13T04:00:00Z',evaluatedAt:null,fingerprint:'a'.repeat(64),sections:[{key:'realized',label:'Verified outcomes',basis:'period',metrics:{verifiedFulfilled:1,realizedRevenuePaise:120000,realizedContributionPaise:45000,unknownRevenueCount:0,unknownContributionCount:0},definition:'Verified fulfilments only; booking is not conversion.',drilldown:'/service-autopilot/integration'}],conversions:[],limitations:['Synthetic events only.']};
const unavailable:GrowthInvestigation={id:'growth1',status:'unavailable',provider:{provider:'anthropic',state:'unavailable',model:null,reason:'No provider configured',liveToolUseVerified:false,maxToolCalls:8,timeoutMs:60000},generatedAt:'2026-12-13T04:00:00Z',fingerprint:'a'.repeat(64),trace:[],evidence:[],insights:[],message:'AI unavailable; deterministic dashboard remains available.',usage:{inputTokens:0,outputTokens:0}};
it('Sprint 3 financial summary uses the identification cohort rather than all period conversions',()=>{
 const data:GrowthDashboard={...dashboard,sections:[...dashboard.sections,{key:'funnel',label:'Cohort',basis:'cohort',metrics:{identified:8,verifiedFulfilled:2},definition:'Same identified cohort',drilldown:'/service-autopilot/growth/records?kind=funnel&from=2026-12-01&to=2026-12-14'}]};
 const summary=growthSummary(data);expect(summary).toHaveLength(4);expect(summary[3].value).toBe(25);expect(summary[3].context).toContain('2 of 8');expect(summary[0].value).toBeNull();
 const empty={...data,sections:data.sections.map(s=>s.key==='funnel'?{...s,metrics:{identified:0,verifiedFulfilled:0}}:s)};
 expect(growthSummary(empty)[3].value).toBeNull();expect(growthSummary(empty)[3].context).toBe('No opportunities identified in this period');
});
it('Sprint 3 monetary categories preserve missing, partial and zero estimates with exact linked populations',()=>{
 const sections:GrowthDashboard['sections']=[{key:'potential_paid_service',label:'Paid service',basis:'snapshot',metrics:{opportunities:3,knownValuePaise:120000,unknownEstimates:1},definition:'Known only',drilldown:'/service-autopilot/opportunities?assistantQuery=paid'}, {key:'potential_free_service',label:'Free service',basis:'snapshot',metrics:{opportunities:1,knownValuePaise:0,unknownEstimates:0},definition:'Explicit zero',drilldown:'/service-autopilot/opportunities?assistantQuery=free'}, {key:'potential_rsa',label:'RSA',basis:'snapshot',metrics:{opportunities:2,knownValuePaise:null,unknownEstimates:2},definition:'Pending',drilldown:'/service-autopilot/opportunities?assistantQuery=rsa'}];
 const items=commercialDistribution({...dashboard,sections});expect(items.map(i=>i.value)).toEqual([120000,0,null]);expect(items[0].pending).toBe(1);expect(items[2].count).toBe(2);
 const html=renderToStaticMarkup(<MemoryRouter><GrowthView data={{...dashboard,sections}}/></MemoryRouter>);
 expect(html).toContain('1,200.00');expect(html).toContain('Estimate pending');expect(html).toContain('estimates pending');expect(html).toContain('growthReturn');expect(amountLabel('knownValuePaise',0)).toContain('0.00');
});
it('Sprint 3 URL dates preserve half-open intervals and reject invalid or future ranges',()=>{
 const initial=readGrowthFilter(new URLSearchParams(),'2026-12-13');expect(initial).toEqual({from:'2026-12-01',to:'2026-12-14'});
 const restored=readGrowthFilter(new URLSearchParams('from=2026-11-01&to=2026-12-01&creId=demo-cre-2&category=CONTRACT'),'2026-12-13');expect(restored.creId).toBe('demo-cre-2');expect(growthRangeError(restored,'2026-12-13')).toBe('');
 for(const filter of [{from:'2026-02-30',to:'2026-03-02'},{from:'2026-12-14',to:'2026-12-14'},{from:'2026-12-01',to:'2026-12-15'},{from:'2024-01-01',to:'2026-12-14'}])expect(growthRangeError(filter,'2026-12-13')).not.toBe('');
});
it('Sprint 3 Growth return scope survives opportunity and exact vehicle engagement links',()=>{
 const filter={from:'2026-12-01',to:'2026-12-14',creId:'demo-cre-2'};
 const records=withGrowthReturn('/service-autopilot/opportunities?assistantQuery=exact',filter);
 const engagement=engagementLink('customer','vehicle',records,0,'opportunity');
 expect(new URLSearchParams(engagement.split('?')[1]).get('growthReturn')).toBe(growthHref(filter));expect(engagement).toContain('opportunityId=opportunity');
 expect(growthReturn('https://example.com')).toBeNull();expect(growthReturn('/service-autopilot/growth?from=2026-12-01')).not.toBeNull();expect(growthReturn('/service-autopilot/growth?x=<script>')).toBeNull();
});
it('Sprint 3 stale insights disclose evidence without presenting the old action as current',()=>{
 const run:GrowthInvestigation={...unavailable,status:'completed',insights:[{title:'Review overdue needs',condition:'Actual recorded backlog',metrics:[{evidenceId:'growth_attention_overdue_paid',field:'knownValuePaise',value:120000}],dateRange:dashboard.filter,evidenceIds:['growth_attention_overdue_paid'],implication:'Review the recorded needs.',recommendedAction:'Review customer permission.',priority:'high',limitations:['Current snapshot.'],drilldown:'/service-autopilot/opportunities?exact=paid'}]};
 const html=renderToStaticMarkup(<MemoryRouter><GrowthInsightsView run={run} stale/></MemoryRouter>);expect(html).toContain('1,200.00');expect(html).not.toContain('href="/service-autopilot/opportunities');
 expect(isGrowthAssistantResult({...dashboard,conversions:undefined})).toBe(true);expect(isGrowthAssistantResult({...dashboard,sections:[{...dashboard.sections[0],metrics:{knownValuePaise:0.2}}]})).toBe(false);
});
it('Sprint 4 limits Today to four financial and operational primary metrics',()=>{expect(TODAY_PRIMARY_METRICS).toEqual(['knownPotential','customersToEngage','todaysAppointments','openCommitments']);});
it('P06.1B executive outcomes preserve actual zero and unknown values without substituting estimates',()=>{const data={...dashboard,sections:[{...dashboard.sections[0],metrics:{verifiedFulfilled:0,realizedRevenuePaise:null,realizedContributionPaise:0}}]};const summary=growthSummary(data);expect(summary.find(item=>item.key==='conversionRate')?.value).toBeNull();expect(summary.find(item=>item.key==='realizedRevenuePaise')?.value).toBeNull();expect(summary.find(item=>item.key==='realizedContributionPaise')?.value).toBe(0);expect(commercialDistribution(data).every(item=>item.value===null)).toBe(true);});
afterEach(()=>vi.unstubAllGlobals());
it('P06 Today requires actual selected CRE; rendering cannot call AI or import events',()=>{const fetch=vi.fn();vi.stubGlobal('fetch',fetch);const html=renderToStaticMarkup(<MemoryRouter><LocalizationProvider><TodayWorkspace/></LocalizationProvider></MemoryRouter>);expect(html).toContain('Select a CRE');expect(fetch).not.toHaveBeenCalled();});
it('P06 dashboard renders actual amounts, distinct period labels, definitions and canonical linked evidence',()=>{const html=renderToStaticMarkup(<MemoryRouter><GrowthView data={dashboard}/></MemoryRouter>);expect(html).toContain('1,200.00');expect(html).toContain('450.00');expect(html).toContain('exclusive');expect(html).toContain('Definitions, denominator and coverage');expect(html).toContain('/service-autopilot/integration');expect(amountLabel('realizedRevenuePaise',null)).toBe('Not recorded');expect(amountLabel('unknownRevenueCount',0)).toBe('0');});
it('P06 unavailable and test AI are explicit, with no fictional successful insights',()=>{let html=renderToStaticMarkup(<MemoryRouter><GrowthInsightsView run={unavailable}/></MemoryRouter>);expect(html).toContain('AI unavailable');expect(html).toContain('No tools executed');html=renderToStaticMarkup(<MemoryRouter><GrowthInsightsView run={{...unavailable,provider:{...unavailable.provider,state:'test'},message:'Controlled test'}}/></MemoryRouter>);expect(html).toContain('TEST DOUBLE');expect(html).toContain('not live AI');});
it('P06 explicit growth action is disabled without context; no automatic model calls during render',()=>{const fetch=vi.fn();vi.stubGlobal('fetch',fetch);const html=renderToStaticMarkup(<MemoryRouter><GrowthDashboardPage/></MemoryRouter>);expect(html).toContain('Loading business context');expect(html).not.toContain('AI-generated insights');expect(fetch).not.toHaveBeenCalled();});
it('P06 integration requires review and explicit import; exports use the existing versioned namespace',()=>{const html=renderToStaticMarkup(<MemoryRouter><IntegrationSettings/></MemoryRouter>);expect(html).toContain('No external DMS connection');expect(html).toContain('Review event');expect(html).not.toContain('Confirm persistent synthetic import');expect(html).toContain('/api/service-autopilot/v1/integration/export');expect(html).toContain('no reset is performed');});
it('P06 response guards reject unsupported money, unsafe links and malformed insights',()=>{expect(isGrowthDashboard(dashboard)).toBe(true);expect(isGrowthDashboard({...dashboard,sections:[{...dashboard.sections[0],metrics:{revenuePaise:1.5}}]})).toBe(false);expect(isGrowthDashboard({...dashboard,sections:[{...dashboard.sections[0],drilldown:'javascript:alert(1)'}]})).toBe(false);expect(isTodayWorkspace({businessDate:'bad',counts:{}})).toBe(false);expect(isGrowthInvestigation(unavailable)).toBe(true);expect(isGrowthInvestigation({...unavailable,insights:[{drilldown:'https://example.com'}]})).toBe(false);});
it('P06 client transmits filters and explicit aggregate investigation; server errors stay errors',async()=>{const fetch=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(dashboard))).mockResolvedValueOnce(new Response(JSON.stringify(unavailable))).mockResolvedValueOnce(new Response(JSON.stringify({error:{message:'Invalid interval'}}),{status:400}));vi.stubGlobal('fetch',fetch);expect((await loadGrowth(dashboard.filter)).sections[0]?.metrics.realizedRevenuePaise).toBe(120000);expect(fetch.mock.calls[0]?.[0]).toContain('/v1/growth?from=2026-12-01');expect((await investigateGrowth('demo-cre-2',dashboard.filter)).status).toBe('unavailable');expect(JSON.parse(fetch.mock.calls[1]?.[1].body)).toEqual({actorId:'demo-cre-2',filter:dashboard.filter});await expect(loadGrowth(dashboard.filter)).rejects.toThrow('required fields and evidence');});

it('Growth correction uses the standard catalogue header and removes the top AI and Demo labels',()=>{
 const html=renderToStaticMarkup(<MemoryRouter><GrowthDashboardPage/></MemoryRouter>);
 expect(html).toContain('transaction-catalogue-header');expect(html).toContain('Growth Intelligence');expect(html).not.toContain('Ask AI');expect(html).not.toContain('sa-demo-marker');
});
it('Growth correction shows record-backed business findings without a model call',()=>{
 const fetch=vi.fn();vi.stubGlobal('fetch',fetch);
 const data:GrowthDashboard={...dashboard,sections:[...dashboard.sections,{key:'potential_paid_service',label:'Paid service',basis:'snapshot',metrics:{opportunities:6,customers:5,knownValuePaise:900000,unknownEstimates:0},definition:'Known amounts',drilldown:'/service-autopilot/opportunities?exact=paid'}]};
 const html=renderToStaticMarkup(<MemoryRouter><GrowthBusinessFindings data={data}/></MemoryRouter>);
 expect(html).toContain('Paid service leads');expect(html).toContain('9,000.00');expect(html).toContain('Based on business records');expect(html).toContain('growthReturn');expect(html).not.toContain('AI-generated');expect(fetch).not.toHaveBeenCalled();
});
