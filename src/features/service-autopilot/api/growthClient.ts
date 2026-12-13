import { requestJson } from './transport';
import { isGrowthDashboard, isGrowthInvestigation, isTodayWorkspace, type GrowthFilter } from '../../../../packages/service-autopilot-contracts/src/index';
import type {GrowthInvestigation} from '../../../../packages/service-autopilot-contracts/src/index';
export async function growthRequest<T>(path:string,guard:(v:unknown)=>v is T,body?:unknown,signal?:AbortSignal):Promise<T>{
 const data=await requestJson(path,body,signal,body===undefined?15000:65000);if(!guard(data))throw new Error('Invalid growth response. Refresh and retry.');return data;
}
export const loadGrowth=(filter:GrowthFilter,signal?:AbortSignal)=>growthRequest(`/growth?${new URLSearchParams({...filter})}`,isGrowthDashboard,undefined,signal);
export const loadLatestGrowthInvestigation=(filter:GrowthFilter,signal?:AbortSignal)=>growthRequest(`/growth/investigation?${new URLSearchParams({...filter})}`,(value):value is GrowthInvestigation|null=>value===null||isGrowthInvestigation(value),undefined,signal);
export const loadToday=(actorId:string,signal?:AbortSignal)=>growthRequest(`/today?${new URLSearchParams({actorId})}`,isTodayWorkspace,undefined,signal);
export const investigateGrowth=(actorId:string,filter:GrowthFilter,signal?:AbortSignal)=>growthRequest('/growth/investigate',isGrowthInvestigation,{actorId,filter},signal);
export const isObject=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
