import {requestRealtimeToken} from './api/voiceClient';

/** Where a voice session failed; the UI maps each stage to a plain message with the fix. */
export type VoiceStage='unsupported'|'permission'|'no-device'|'device-busy'|'audio-engine'|'service'|'connection'|'timeout'|'no-speech';
export class VoiceStageError extends Error{
  stage:VoiceStage;detail:string;
  constructor(stage:VoiceStage,message:string,detail=''){super(message);this.name='VoiceStageError';this.stage=stage;this.detail=detail;}
}
/** getUserMedia failures by DOMException name (Chrome, Edge, Firefox, Safari). */
export function mediaErrorStage(error:unknown):VoiceStage{
  const name=error instanceof DOMException||error instanceof Error?error.name:'';
  if(name==='NotAllowedError'||name==='SecurityError'||name==='PermissionDeniedError')return 'permission';
  if(name==='NotFoundError'||name==='DevicesNotFoundError'||name==='OverconstrainedError')return 'no-device';
  if(name==='NotReadableError'||name==='TrackStartError'||name==='AbortError')return 'device-busy';
  return 'audio-engine';
}
/** Sample rates ElevenLabs realtime accepts as pcm_<rate>. */
export const REALTIME_RATES=[8000,16000,22050,24000,44100,48000] as const;

export type RealtimeCallbacks={partial:(text:string)=>void;final:(text:string)=>void;error:(message:string,stage?:VoiceStage)=>void;ready?:()=>void;
  /** Live microphone level 0..1, about 12 times a second while listening. */
  level?:(value:number)=>void;
  /** The microphone actually in use. */
  device?:(info:{deviceId:string;label:string})=>void};
export function realtimeVoiceUrl(token:string,sampleRate=16000):string{
  const query=new URLSearchParams({token,model_id:'scribe_v2_realtime',audio_format:`pcm_${sampleRate}`,commit_strategy:'vad',vad_silence_threshold_secs:'1.5',min_speech_duration_ms:'150',min_silence_duration_ms:'150'});
  return `wss://api.elevenlabs.io/v1/speech-to-text/realtime?${query}`;
}

export function createRealtimeSession(token:string,sampleRate:number,callbacks:RealtimeCallbacks,socketFactory=(url:string)=>new WebSocket(url)){
  const socket=socketFactory(realtimeVoiceUrl(token,sampleRate));let closed=false,ready=false,total=0,committing=false;
  let connectTimer:ReturnType<typeof setTimeout>|undefined,finalTimer:ReturnType<typeof setTimeout>|undefined;
  function cancel(){if(closed)return;closed=true;clearTimeout(connectTimer);clearTimeout(finalTimer);socket.onmessage=null;socket.onclose=null;socket.onerror=null;socket.close();}
  function fail(){if(closed)return;cancel();callbacks.error(ready?'The live voice connection dropped. Retry or type your question.':'Live voice could not connect. Retry or type your question.','connection');}
  function providerFail(){if(closed)return;cancel();callbacks.error('The voice service refused this session. Retry, or type your question.','service');}
  connectTimer=setTimeout(()=>{if(closed)return;cancel();callbacks.error('Live voice took too long to connect. Retry or type your question.','timeout');},10000);
  socket.onmessage=event=>{
    if(closed||typeof event.data!=='string'||event.data.length>64000)return;
    let data:unknown;try{data=JSON.parse(event.data);}catch{fail();return;}
    if(!data||typeof data!=='object'||!('message_type'in data)||typeof data.message_type!=='string'){fail();return;}
    if(data.message_type==='session_started'){clearTimeout(connectTimer);ready=true;callbacks.ready?.();return;}
    if(data.message_type==='partial_transcript'||data.message_type==='committed_transcript'){
      if(!('text'in data)||typeof data.text!=='string'||data.text.length>1000){fail();return;}
      if(!data.text.trim())return;
      if(data.message_type==='partial_transcript')callbacks.partial(data.text);
      else{const text=data.text.trim();cancel();callbacks.final(text);}
    }else if(data.message_type!=='warning'&&data.message_type!=='committed_transcript_with_timestamps'){if(/error|quota|limit|auth/i.test(data.message_type))providerFail();else fail();}
  };
  socket.onerror=fail;socket.onclose=fail;
  function send(bytes:Uint8Array,commit=false){
    if(closed||!ready||socket.readyState!==1)return;
    total+=bytes.length;if(total>sampleRate*2*60||socket.bufferedAmount>262144){fail();return;}
    let binary='';for(const value of bytes)binary+=String.fromCharCode(value);
    socket.send(JSON.stringify({message_type:'input_audio_chunk',audio_base_64:btoa(binary),sample_rate:sampleRate,...commit?{commit:true}:{}}));
  }
  return {cancel,send(bytes:Uint8Array){if(!committing)send(bytes);},commit(){if(closed||committing)return;committing=true;send(new Uint8Array(sampleRate/5),true);finalTimer=setTimeout(()=>{if(closed)return;cancel();callbacks.error('We did not hear a question. Retry when you are ready, or type it.','no-speech');},5000);}};
}

const SERVICE_MESSAGES:Record<string,string>={
  VOICE_KEY_INVALID:'Voice service sign-in failed: the ElevenLabs key was rejected. Ask your admin to update it. You can type meanwhile.',
  VOICE_PROVIDER_UNREACHABLE:'The voice service could not be reached from the server. Check the network, or type meanwhile.',
  VOICE_UNAVAILABLE:'Voice input is unavailable right now. Retry or type your question.',
};
function serviceError(error:unknown):VoiceStageError{
  if(error instanceof VoiceStageError)return error;
  const code=error&&typeof error==='object'&&'code'in error&&typeof (error as {code:unknown}).code==='string'?(error as {code:string}).code:'';
  if(error instanceof DOMException&&error.name==='TimeoutError')return new VoiceStageError('timeout','The voice service took too long to answer. Retry or type your question.','token-timeout');
  // The backend itself is unreachable: a recorded attempt would hit the same backend, so this is not a fallback case.
  if(error instanceof TypeError)return new VoiceStageError('service','The voice service could not be reached. Check your connection, or type your question.','token-network');
  return new VoiceStageError('service',SERVICE_MESSAGES[code]??(error instanceof Error&&error.message?error.message:SERVICE_MESSAGES.VOICE_UNAVAILABLE!),code||'token');
}
const MEDIA_MESSAGES:Record<VoiceStage,string>={
  permission:'Microphone is blocked for this site. Click the lock icon in the address bar → Microphone → Allow, then Retry.',
  'no-device':'No microphone found. Plug in your headset or pick a microphone in Windows sound settings, then Retry.',
  'device-busy':'Your microphone is being used by another app (Teams, Zoom or the dialler). Close it, or switch microphone, then Retry.',
  'audio-engine':'This browser could not start audio capture. Retry, or type your question.',
  unsupported:'Voice input is not supported in this browser. You can type your question.',
  service:'',connection:'',timeout:'','no-speech':'',
};
export const mediaError=(error:unknown)=>{const stage=mediaErrorStage(error);return new VoiceStageError(stage,MEDIA_MESSAGES[stage],error instanceof Error?error.name:'');};

export async function startRealtimeVoice(signal:AbortSignal,callbacks:RealtimeCallbacks,dependencies:{
  token?:typeof requestRealtimeToken;media?:(deviceId?:string)=>Promise<MediaStream>;context?:(sampleRate?:number)=>AudioContext;
  worklet?:(context:AudioContext)=>AudioWorkletNode;socket?:(url:string)=>WebSocket;deviceId?:string;
}={}){
  let stream:MediaStream|null=null,context:AudioContext|null=null,source:MediaStreamAudioSourceNode|null=null,node:AudioWorkletNode|null=null,gain:GainNode|null=null,analyser:AnalyserNode|null=null;
  let session:ReturnType<typeof createRealtimeSession>|null=null,timer:ReturnType<typeof setTimeout>|undefined,meter:ReturnType<typeof setInterval>|undefined,closed=false;
  function cancel(){if(closed)return;closed=true;clearTimeout(timer);clearInterval(meter);signal.removeEventListener('abort',cancel);session?.cancel();if(node){node.port.onmessage=null;node.disconnect();}source?.disconnect();analyser?.disconnect();gain?.disconnect();stream?.getTracks().forEach(track=>track.stop());void context?.close().catch(()=>{});}
  signal.addEventListener('abort',cancel,{once:true});
  const makeContext=dependencies.context??((rate?:number)=>{
    if(!rate)return new AudioContext();
    try{return new AudioContext({sampleRate:rate});}catch{return new AudioContext();}
  });
  const openMedia=dependencies.media??((deviceId?:string)=>navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true,...deviceId?{deviceId:{exact:deviceId}}:{}}}));
  try{
    signal.throwIfAborted();
    // Created inside the click so the browser lets audio start; 16 kHz keeps the stream small.
    context=makeContext(16000);
    // Microphone and token in parallel: the permission prompt appears at once, and no billable call waits on the other.
    const [tokenResult,mediaResult]=await Promise.allSettled([(dependencies.token??requestRealtimeToken)(signal),openMedia(dependencies.deviceId)]);
    if(mediaResult.status==='fulfilled')stream=mediaResult.value;
    if(signal.aborted||closed){mediaResult.status==='fulfilled'&&mediaResult.value.getTracks().forEach(track=>track.stop());signal.throwIfAborted();throw new DOMException('Cancelled','AbortError');}
    if(mediaResult.status==='rejected'){
      // A saved headset that is unplugged: fall back to the default microphone once.
      if(dependencies.deviceId&&mediaErrorStage(mediaResult.reason)==='no-device'){
        try{stream=await openMedia(undefined);}catch(retry){throw mediaError(retry);}
        if(signal.aborted||closed){stream.getTracks().forEach(track=>track.stop());signal.throwIfAborted();}
      }else throw mediaError(mediaResult.reason);
    }
    if(tokenResult.status==='rejected'){if(signal.aborted)throw tokenResult.reason;throw serviceError(tokenResult.reason);}
    const token=tokenResult.value,liveStream=stream!;
    const track=liveStream.getAudioTracks?.()[0];
    if(track)callbacks.device?.({deviceId:track.getSettings?.().deviceId??'',label:track.label||'Default microphone'});
    let currentContext=context;
    try{await currentContext.audioWorklet.addModule(new URL('./voiceProcessor.js',import.meta.url));}
    catch(error){if(signal.aborted)throw error;throw new VoiceStageError('audio-engine','The audio engine could not load. Refresh the page and Retry, or type your question.',error instanceof Error?error.name:'worklet');}
    signal.throwIfAborted();
    try{source=currentContext.createMediaStreamSource(liveStream);}
    catch(error){
      // Some browsers cannot mix a 16 kHz context with a 48 kHz microphone: retry once at the device rate.
      const rate=track?.getSettings?.().sampleRate;
      if(!rate||!REALTIME_RATES.includes(rate as typeof REALTIME_RATES[number]))throw new VoiceStageError('audio-engine',MEDIA_MESSAGES['audio-engine'],error instanceof Error?error.name:'source');
      void currentContext.close().catch(()=>{});context=currentContext=makeContext(rate);
      await currentContext.audioWorklet.addModule(new URL('./voiceProcessor.js',import.meta.url));signal.throwIfAborted();
      source=currentContext.createMediaStreamSource(liveStream);
    }
    if(!REALTIME_RATES.includes(currentContext.sampleRate as typeof REALTIME_RATES[number]))throw new VoiceStageError('audio-engine',MEDIA_MESSAGES['audio-engine'],'rate');
    node=(dependencies.worklet??(ctx=>new AudioWorkletNode(ctx,'service-autopilot-voice')))(currentContext);
    gain=currentContext.createGain();gain.gain.value=0;
    if(callbacks.level&&typeof currentContext.createAnalyser==='function'){
      analyser=currentContext.createAnalyser();analyser.fftSize=512;source.connect(analyser);
      const samples=new Float32Array(analyser.fftSize),meterNode=analyser;
      meter=setInterval(()=>{if(closed)return;meterNode.getFloatTimeDomainData(samples);let sum=0;for(const v of samples)sum+=v*v;callbacks.level?.(Math.min(1,Math.sqrt(sum/samples.length)*4));},80);
    }
    const processor=node,microphone=source,muted=gain,audio=currentContext;
    session=createRealtimeSession(token,audio.sampleRate,{
      partial:callbacks.partial,
      final:text=>{cancel();callbacks.final(text);},
      error:(message,stage)=>{cancel();callbacks.error(message,stage);},
      ready:()=>{
        if(closed)return;
        processor.port.onmessage=event=>{if(!closed&&event.data?.type==='audio'&&event.data.bytes instanceof ArrayBuffer)session?.send(new Uint8Array(event.data.bytes));};
        microphone.connect(processor);processor.connect(muted);muted.connect(audio.destination);
        void audio.resume().catch(()=>{if(closed)return;cancel();callbacks.error('Microphone could not start. Retry or type your question.','audio-engine');});
        timer=setTimeout(()=>{microphone.disconnect();processor.disconnect();stream?.getTracks().forEach(t=>t.stop());session?.commit();},59000);
        callbacks.ready?.();
      },
    },dependencies.socket);
    return {cancel};
  }catch(error){cancel();throw error;}
}
