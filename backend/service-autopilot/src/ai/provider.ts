import Anthropic from '@anthropic-ai/sdk';
import type { MessageParam, Tool, ContentBlockParam } from '@anthropic-ai/sdk/resources/messages';
import type { AgentProviderStatus, AiProviderStatus } from '@service-autopilot/contracts';
export interface AiConfig { provider:'unavailable'|'anthropic'; apiKey?:string; model?:string; timeoutMs:number; maxToolCalls:number }
export type ModelBlock={type:'text';text:string}|{type:'tool_use';id:string;name:string;input:unknown};
export interface ModelReply { content:ModelBlock[]; inputTokens:number;outputTokens:number;stopReason:string|null }
export interface ModelInput {system:string;messages:MessageParam[];tools:Tool[];maxTokens:number}
export interface AgentProvider {readonly kind:'anthropic'|'test'|'unavailable';status():AgentProviderStatus;initialize(signal:AbortSignal):Promise<void>;complete(input:ModelInput,signal:AbortSignal):Promise<ModelReply>;markToolUseVerified():void;countInputTokens?(input:ModelInput,signal:AbortSignal):Promise<number>}
export const defaultAiConfig:AiConfig={provider:'unavailable',timeoutMs:60000,maxToolCalls:8};
export class ProviderFailure extends Error {constructor(readonly code:string,message:string){super(message);}}
export const AI_LIMITS={rounds:6,toolCalls:8,inputTokens:30000,outputTokens:8000,contextChars:60000,replyTokens:2400,deadlineMs:60000} as const;
export function abortable<T>(promise:Promise<T>,signal:AbortSignal):Promise<T>{return new Promise((resolve,reject)=>{const abort=()=>reject(new ProviderFailure('AI_TIMEOUT','AI run cancelled or exceeded the total deadline.'));if(signal.aborted){abort();return;}signal.addEventListener('abort',abort,{once:true});promise.then(v=>{signal.removeEventListener('abort',abort);resolve(v);},e=>{signal.removeEventListener('abort',abort);reject(e);});});}
export class AnthropicProvider implements AgentProvider {
 readonly kind:'anthropic'|'unavailable';private readonly client:Anthropic|null;private selectedModel:string|null=null;private verified=false;
 private reason:string;private initialized=false;
 constructor(readonly config:AiConfig=defaultAiConfig){this.kind=config.provider==='anthropic'&&!!config.apiKey?'anthropic':'unavailable';
  this.client=this.kind==='anthropic'?new Anthropic({apiKey:config.apiKey?.trim().replace(/^<(.+)>$/,'$1'),baseURL:'https://api.anthropic.com',maxRetries:0,timeout:config.timeoutMs,logLevel:'off'}):null;
  this.reason=this.client?'Configured; model access and native tool use have not been verified.':config.provider==='anthropic'?'ANTHROPIC_API_KEY is absent. Manual workflows remain available.':'AI_PROVIDER is unavailable. Manual workflows remain available.';
 }
 status():AgentProviderStatus{return{provider:'anthropic',state:!this.client?'unavailable':this.verified?'verified':'configured',model:this.selectedModel,reason:this.reason,liveToolUseVerified:this.verified,maxToolCalls:this.config.maxToolCalls,timeoutMs:this.config.timeoutMs};}
 async initialize(signal:AbortSignal):Promise<void>{
  if(!this.client)throw new ProviderFailure('AI_UNAVAILABLE',this.reason);if(this.initialized)return;
  try{
   let model;
   if(this.config.model)model=await this.client.models.retrieve(this.config.model,{}, {signal});
   else{const models=[];let after:string|undefined;for(let page=0;page<2;page++){const batch=await this.client.models.list({limit:100,...after?{after_id:after}:{}},{signal});models.push(...batch.data);if(!batch.has_more||!batch.last_id)break;after=batch.last_id;}
    model=models.find(m=>m.line==='sonnet'&&m.lifecycle==='active'&&m.capabilities?.structured_outputs.supported);
   }
   if(!model||model.lifecycle==='retired'||!model.capabilities?.structured_outputs.supported)throw new ProviderFailure('MODEL_NOT_AVAILABLE','No accessible strict-tool-capable model was discovered. Configure an accessible model and retry.');
   this.selectedModel=model.id;this.initialized=true;this.reason='Model discovered through the official Models API; native tool use not yet verified.';
  }catch(e){if(e instanceof ProviderFailure)throw e;throw this.failure(e);}
 }
 async countInputTokens(input:ModelInput,signal:AbortSignal):Promise<number>{
  if(!this.client||!this.selectedModel)throw new ProviderFailure('AI_UNAVAILABLE',this.reason);
  try{return (await this.client.messages.countTokens({model:this.selectedModel,system:input.system,messages:input.messages,tools:input.tools},{signal})).input_tokens;}catch(e){throw this.failure(e);}
 }
 async complete(input:ModelInput,signal:AbortSignal):Promise<ModelReply>{if(!this.client||!this.selectedModel)throw new ProviderFailure('AI_UNAVAILABLE',this.reason);
  try{const m=await this.client.messages.create({model:this.selectedModel,max_tokens:input.maxTokens,system:input.system,messages:input.messages,tools:input.tools,tool_choice:{type:'auto'},stream:false},{signal,maxRetries:0});
   return{content:m.content.flatMap((b):ModelBlock[]=>b.type==='text'?[{type:'text',text:b.text}]:b.type==='tool_use'?[{type:'tool_use',id:b.id,name:b.name,input:b.input}]:[]),inputTokens:m.usage.input_tokens,outputTokens:m.usage.output_tokens,stopReason:m.stop_reason};
  }catch(e){throw this.failure(e);}
 }
 markToolUseVerified(){if(this.kind==='anthropic'){this.verified=true;this.reason='Actual Anthropic Messages tool-use/tool-result exchange verified in this server process.';}}
 private failure(e:unknown):ProviderFailure{const status=e&&typeof e==='object'&&'status'in e?e.status:null;const name=e instanceof Error?e.name:'';
  if(status===401||status===403){this.reason='Anthropic credentials/access were rejected; no credential or raw provider error is exposed.';return new ProviderFailure('AI_ACCESS_REJECTED',this.reason);}
  if(status===429)return new ProviderFailure('AI_RATE_LIMITED','Anthropic rate limit reached. Retry explicitly later or continue manually.');
  if(status===400||status===422)return new ProviderFailure('AI_REQUEST_REJECTED','Anthropic rejected the bounded request or tool schema. Continue manually; provider compatibility requires review.');
  if(/Abort|Timeout/.test(name))return new ProviderFailure('AI_TIMEOUT','AI request was cancelled or exceeded its time budget.');
  return new ProviderFailure('AI_PROVIDER_ERROR','Anthropic request failed. Continue manually or explicitly retry.');
 }
}
export function getAiProviderStatus(provider?:AgentProvider):AiProviderStatus{const s=provider?.status();return{provider:'anthropic',state:s?.state==='test'?'test':s?.liveToolUseVerified?'live':'unavailable',reason:s?.reason??'AI not configured. Manual workflows remain available.'};}
export function assistantBlocks(blocks:ModelBlock[]):ContentBlockParam[]{return blocks.map(b=>b.type==='text'?{type:'text',text:b.text}:{type:'tool_use',id:b.id,name:b.name,input:b.input});}
