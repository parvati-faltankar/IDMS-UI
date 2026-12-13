// The header and contextual composer share the browser microphone without changing command resolution.
let owner:string|null=null;
const listeners=new Set<(owner:string|null)=>void>();
export const currentVoiceOwner=()=>owner;
export function acquireVoiceInput(next:string){owner=next;listeners.forEach(listener=>listener(owner));}
export function releaseVoiceInput(previous:string){if(owner===previous){owner=null;listeners.forEach(listener=>listener(owner));}}
// Background listeners (the header wake word) register how to wait until they have really let go of the microphone.
const yielders=new Set<()=>Promise<void>>();
export function registerVoiceYield(wait:()=>Promise<void>){yielders.add(wait);return()=>{yielders.delete(wait);};}
/** Takes the microphone and waits (bounded) until background listeners have released the device. */
export async function acquireVoiceInputAsync(next:string,capMs=600){
  acquireVoiceInput(next);
  if(!yielders.size)return;
  let timer:ReturnType<typeof setTimeout>|undefined;
  await Promise.race([Promise.all([...yielders].map(wait=>wait().catch(()=>undefined))),new Promise<void>(resolve=>{timer=setTimeout(resolve,capMs);})]);
  clearTimeout(timer);
}
export function subscribeVoiceOwner(listener:(owner:string|null)=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}

export function abortVoiceRecognition<T extends {abort:()=>void}>(ref:{current:T|null}) {
 const previous=ref.current;ref.current=null;try{previous?.abort();}catch{/* Already stopped. */}
}
export function isCurrentVoiceRecognition<T>(current:T|null,candidate:T){return current===candidate&&currentVoiceOwner()===null;}
