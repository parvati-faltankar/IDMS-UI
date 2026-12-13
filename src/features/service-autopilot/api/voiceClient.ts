import {API_BASE} from '../../../../packages/service-autopilot-contracts/src/index';

export type VoiceStatus={configured:boolean;state:'ok'|'not_configured'|'invalid_key'|'unreachable'|'error'|'unknown';checkedAt:string|null};
const STATUS_STATES=['ok','not_configured','invalid_key','unreachable','error'];
const UNKNOWN_STATUS=():VoiceStatus=>({configured:true,state:'unknown',checkedAt:null});

export async function loadVoiceStatus(signal:AbortSignal):Promise<VoiceStatus>{
  try{
    const response=await fetch(`${API_BASE}/voice/status`,{signal:AbortSignal.any([signal,AbortSignal.timeout(8000)]),cache:'no-store'});
    if(!response.ok)return UNKNOWN_STATUS();
    const data:unknown=await response.json();
    if(!data||typeof data!=='object')return UNKNOWN_STATUS();
    const {configured,state,checkedAt}=data as Record<string,unknown>;
    if(typeof configured!=='boolean'||typeof state!=='string'||!STATUS_STATES.includes(state)||(checkedAt!==null&&typeof checkedAt!=='string'))return UNKNOWN_STATUS();
    return {configured,state:state as VoiceStatus['state'],checkedAt};
  }catch{return UNKNOWN_STATUS();}
}

export class VoiceServiceError extends Error{
  readonly code:string;
  constructor(code:string,message:string){super(message);this.code=code;this.name='VoiceServiceError';}
}

async function readErrorBody(response:Response):Promise<{code?:string;message?:string}>{
  try{
    const text=await response.clone().text();
    if(text.length>4096)return {};
    const error:unknown=(JSON.parse(text) as {error?:unknown})?.error;
    if(!error||typeof error!=='object')return {};
    const {code,message}=error as Record<string,unknown>;
    return {code:typeof code==='string'&&code.length<=64?code:undefined,message:typeof message==='string'&&message.length<=500?message:undefined};
  }catch{return {};}
}

export async function requestRealtimeToken(signal:AbortSignal):Promise<string>{
  const response=await fetch(`${API_BASE}/voice/realtime-token`,{method:'POST',signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),cache:'no-store'});
  if(!response.ok){const body=await readErrorBody(response);throw new VoiceServiceError(body.code??'VOICE_UNAVAILABLE',body.message??'Voice input is unavailable right now. Retry or type your question.');}
  const data:unknown=await response.json();
  if(!data||typeof data!=='object'||!('token'in data)||typeof data.token!=='string'||data.token.length<10||data.token.length>4096)throw new Error('Voice input is unavailable. You can type your question.');
  return data.token;
}

export async function requestVoiceSpeech(text: string, signal: AbortSignal): Promise<Blob> {
  if (!text.trim() || text.length > 4000) throw new Error('This answer is available as text.');
  const timeout = AbortSignal.timeout(50000);
  try {
    const response = await fetch(`${API_BASE}/voice/speech`, {method: 'POST',
      headers: {'Content-Type': 'application/json', Accept: 'audio/mpeg'}, body: JSON.stringify({text}),
      signal: AbortSignal.any([signal, timeout]), cache: 'no-store'});
    if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/mpeg') || !response.body) throw new Error('Spoken replies are unavailable right now. Read the answer or retry.');
    const reader = response.body.getReader(), chunks: Uint8Array<ArrayBuffer>[] = []; let size = 0;
    try {
      for (;;) {
        const part = await reader.read(); if (part.done) break;
        size += part.value.length; if (size > 10 * 1024 * 1024) throw new Error('Speech limit');
        chunks.push(new Uint8Array(part.value));
      }
    } catch (error) { await reader.cancel().catch(() => {}); throw error; }
    if (size < 3) throw new Error('Empty speech');
    return new Blob(chunks, {type: 'audio/mpeg'});
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error(timeout.aborted ? 'The spoken reply took too long. Read the answer or retry.' : 'Spoken replies are unavailable right now. Read the answer or retry.');
  }
}

export async function transcribeVoice(audio: Blob, signal: AbortSignal): Promise<string> {
  const timeout = AbortSignal.timeout(50000);
  try {
    const response = await fetch(`${API_BASE}/voice/transcriptions`, {
      method: 'POST', headers: {'Content-Type': 'audio/wav', Accept: 'application/json'},
      body: audio, signal: AbortSignal.any([signal, timeout]), cache: 'no-store',
    });
    if (!response.ok) throw new Error(response.status === 429
      ? 'Voice input is busy. Retry shortly or type your message.'
      : 'Could not transcribe your recording. Retry or type your message.');
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || !('text' in data) || typeof data.text !== 'string'
      || !data.text.trim() || data.text.length > 12000 || !('language' in data) || typeof data.language !== 'string'
      || !/^[a-z]{2,3}$/.test(data.language)) throw new Error('No clear speech was found. Try again or type your message.');
    return data.text;
  } catch (error) {
    if (signal.aborted) throw error;
    if (timeout.aborted) throw new Error('Transcription took too long. Retry or type your message.');
    if (error instanceof Error && !(error instanceof TypeError) && !(error instanceof SyntaxError)) throw error;
    throw new Error('Voice input is unavailable. Retry or type your message.');
  }
}
