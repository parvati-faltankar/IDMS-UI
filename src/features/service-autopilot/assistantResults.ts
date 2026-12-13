import type {AiProposal,BusinessQuery,BusinessResult} from '../../../packages/service-autopilot-contracts/src/index';
import {inr} from './businessPresentation';
type QueryResult=AiProposal['queryResults'][number];
const number=(totals:Record<string,number|string>,key:string)=>typeof totals[key]==='number'?totals[key] as number:0;
export function resultMetrics(result:QueryResult){
 const t=result.totals,known=typeof t.knownValuePaise==='number'?t.knownValuePaise:null,unknown=typeof t.unknownValueCount==='number'?t.unknownValueCount:null;
 return [{label:'Customers',value:typeof t.customers==='number'?String(t.customers):'Unavailable'},{label:'Opportunities',value:typeof t.opportunities==='number'?String(t.opportunities):'Unavailable'},{label:'Expected revenue',value:known===null||(known===0&&unknown!==0)?'Estimate pending':inr(known)}];
}
export function queryDestination(query:BusinessQuery){return `/service-autopilot/${query.granularity==='customers'?'customers':'opportunities'}?${new URLSearchParams({assistantQuery:JSON.stringify(query),includeOther:String(!query.actionableOnly)})}`;}
export function resultTitle(result:QueryResult){
 const f=result.query.filters;
 if(f.signal==='TECHNICAL_ESCALATION')return 'Technical concerns to review';
 if(f.signal==='UNRESOLVED_COMPLAINT')return 'Customers needing complaint recovery';
 if(f.category==='SERVICE')return f.timing==='OVERDUE'?'Overdue service needs':f.subtype==='PAID'?'Paid-service opportunities':'Service opportunities';
 if(f.category==='CONTRACT')return f.productCategory==='RSA'&&f.subtype==='RECOVERY'?'Roadside assistance recovery':'Contract opportunities';
 if(f.category==='FUTURE_ADVICE')return 'Advice ready for reassessment';
 return 'Customer priorities';
}
export function resultSnapshotChanged(result:QueryResult,fresh:BusinessResult,createdAt:string){
 return Object.keys(result.totals).some(key=>result.totals[key]!==fresh.totals[key as keyof BusinessResult['totals']])||!!(fresh.freshness.newestEvaluation&&fresh.freshness.newestEvaluation>createdAt);
}
export function categoryData(result:QueryResult){return [{key:'SERVICE',name:'Service',value:number(result.totals,'service')},{key:'CONTRACT',name:'Contracts',value:number(result.totals,'contract')},{key:'FUTURE_ADVICE',name:'Advice',value:number(result.totals,'futureAdvice')}].filter(item=>item.value>0);}

export function resultAction(result:QueryResult){const q=result.query;return q.granularity==='opportunities'?`View ${result.totals.opportunities} opportunities`:q.granularity==='vehicles'?`View ${result.totals.vehicles} vehicles`:`View ${result.totals.customers} customers`;}

export const OPERATIONAL_INSIGHTS_QUESTION='Which customers need attention today?';
export function assistantErrorMessage(code?:string|null){
 if(code==='AI_RATE_LIMITED')return 'The assistant is busy. Try again shortly. Your worklist is still available.';
 if(code==='AI_TIMEOUT')return 'This answer took too long. Retry when ready. Your worklist is still available.';
 return 'The assistant could not verify an answer. Retry or continue with your work. Your worklist is still available.';
}
