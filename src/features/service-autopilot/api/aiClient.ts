import {isAgentProviderStatus,isAiRunResult,isAiProposal,type AiRequest,type AiPolicy} from '../../../../packages/service-autopilot-contracts/src/index';
import {requestJson} from './transport';
export async function aiRequest<T>(path:string,guard:(v:unknown)=>v is T,body?:unknown,signal?:AbortSignal):Promise<T>{
 const v=await requestJson(`/ai${path}`,body,signal,65000);
 if(!guard(v))throw new Error('Invalid AI response. Continue with the manual workflow.');return v;
}
export const loadAiStatus=(signal?:AbortSignal)=>aiRequest('/status',isAgentProviderStatus,undefined,signal);
export const generateAi=(r:AiRequest,signal?:AbortSignal)=>aiRequest('/runs',isAiRunResult,r,signal);
export const loadAiPolicy=(r:AiRequest,signal?:AbortSignal)=>aiRequest('/policy',(v):v is AiPolicy=>!!v&&typeof v==='object'&&'allowedChannels'in v&&Array.isArray(v.allowedChannels)&&'internalOnly'in v&&typeof v.internalOnly==='boolean',r,signal);
export const validateAiProposal=(id:string,actorId:string,signal?:AbortSignal)=>aiRequest(`/proposals/${encodeURIComponent(id)}/validate`,isAiProposal,{actorId},signal);
