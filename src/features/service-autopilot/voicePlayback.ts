import {acquireVoiceInput, currentVoiceOwner, releaseVoiceInput, subscribeVoiceOwner} from '../../components/common/voiceInputOwnership';
import {requestVoiceSpeech} from './api/voiceClient';
import type {AiRunResult} from '../../../packages/service-autopilot-contracts/src/index';

export function spokenAnswer(run:AiRunResult):string {
  return run.status==='completed'&&run.provider.state!=='test'&&run.proposal?(run.proposal.answer.trim()||run.proposal.output.reason.trim()):'';
}

export type PlaybackState = {phase:'idle'|'loading'|'speaking'|'blocked'|'error';message:string};
type PlaybackOptions = {signal?:AbortSignal;owner?:string;quiet?:boolean};
export function createVoicePlayback(onState:(state:PlaybackState)=>void, dependencies:{
  speech?:typeof requestVoiceSpeech;audio?:()=>HTMLAudioElement;url?:(blob:Blob)=>string;revoke?:(url:string)=>void;
} = {}) {
  const owner=`voice-reply-${Math.random().toString(36).slice(2)}`;
  let generation=0, request:AbortController|null=null, audio:HTMLAudioElement|null=null, url:string|null=null;
  let settle:(()=>void)|null=null, cached:{text:string;blob:Blob}|null=null, disposed=false;
  const emit=(value:PlaybackState)=>{if(!disposed)onState(value);};
  function cleanup() {
    if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();audio=null;}
    if(url){(dependencies.revoke??URL.revokeObjectURL)(url);url=null;}
    releaseVoiceInput(owner);
  }
  function stop(notify=true){generation++;request?.abort();request=null;settle?.();settle=null;cleanup();if(notify)emit({phase:'idle',message:''});}
  const unsubscribe=subscribeVoiceOwner(next=>{if(next&&next!==owner&&request&&currentExternalOwner!==next)stop();});
  let currentExternalOwner:string|undefined;
  async function play(text:string,options:PlaybackOptions={}) {
    if(disposed)throw new DOMException('Cancelled','AbortError');
    stop(false);const token=generation,c=new AbortController();request=c;currentExternalOwner=options.owner;
    const signal=options.signal?AbortSignal.any([options.signal,c.signal]):c.signal;
    const update=(value:PlaybackState)=>{if(!options.quiet&&token===generation)emit(value);};
    if(currentVoiceOwner()!==(options.owner??owner))acquireVoiceInput(options.owner??owner);
    try {
      signal.throwIfAborted();update({phase:'loading',message:'Preparing spoken reply…'});
      const blob=cached?.text===text?cached.blob:await (dependencies.speech??requestVoiceSpeech)(text,signal);
      signal.throwIfAborted();if(token!==generation)throw new DOMException('Cancelled','AbortError');
      cached={text,blob};audio=(dependencies.audio??(()=>new Audio()))();url=(dependencies.url??URL.createObjectURL)(blob);audio.src=url;
      const element=audio;
      await new Promise<void>((resolve,reject)=>{
        const finish=(error?:unknown)=>{signal.removeEventListener('abort',cancel);settle=null;error?reject(error):resolve();};
        const cancel=()=>finish(new DOMException('Cancelled','AbortError'));
        settle=cancel;signal.addEventListener('abort',cancel,{once:true});
        element.onended=()=>finish();element.onerror=()=>finish(new Error('Playback failed'));
        void element.play().then(()=>{if(token===generation)update({phase:'speaking',message:'Speaking…'});}).catch(finish);
      });
      update({phase:'idle',message:''});
    } catch(error) {
      if(!signal.aborted&&token===generation)update({phase:error instanceof DOMException&&error.name==='NotAllowedError'?'blocked':'error',message:error instanceof DOMException&&error.name==='NotAllowedError'?'Press Play to hear the reply.':'Spoken reply unavailable. Read the answer or retry.'});
      throw error;
    } finally {if(token===generation){request=null;cleanup();currentExternalOwner=undefined;}}
  }
  return {play,stop,dispose(){disposed=true;unsubscribe();stop(false);cached=null;}};
}
