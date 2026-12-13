import type {BrowserSpeechRecognition,BrowserSpeechRecognitionConstructor} from '../../components/common/appShellShared';
import {acquireVoiceInput,releaseVoiceInput} from '../../components/common/voiceInputOwnership';
export const speechLanguage=(language:string)=>language==='Hindi'?'hi-IN':language==='Marathi'?'mr-IN':'en-IN';
export type DictationState={listening:boolean;interim:string;error:string};
export function createAssistantDictation(getRecognition:()=>BrowserSpeechRecognitionConstructor|undefined,onState:(state:DictationState)=>void,onFinal:(text:string)=>void){
 let current:BrowserSpeechRecognition|null=null,finalized=false;
 let state:DictationState={listening:false,interim:'',error:''};
 const emit=(patch:Partial<DictationState>)=>{state={...state,...patch};onState(state);};
 const abort=()=>{const old=current;current=null;try{old?.abort();}catch{/* Already stopped. */}releaseVoiceInput('service-assistant');emit({listening:false,interim:''});};
 return {
  start(language:string){
   if(current)return;
   emit({error:'',interim:''});
   const Recognition=getRecognition();if(!Recognition){emit({error:'Voice input is unavailable in this browser. You can type your question.'});return;}
   acquireVoiceInput('service-assistant');finalized=false;
   let instance:BrowserSpeechRecognition;try{instance=new Recognition();}catch{releaseVoiceInput('service-assistant');emit({error:'Microphone is busy. Try again or type your question.'});return;}current=instance;instance.continuous=false;instance.interimResults=true;instance.lang=speechLanguage(language);
   instance.onstart=()=>{if(current===instance)emit({listening:true});};
   instance.onresult=event=>{
    if(current!==instance)return;
    const results=Array.from(event.results),text=results.map(result=>result[0]?.transcript??'').join(' ').replace(/\s+/g,' ').trim();
    emit({interim:text});
    if(results.some(result=>result.isFinal)&&!finalized){finalized=true;onFinal(text);emit({interim:''});}
   };
   instance.onerror=event=>{if(current!==instance||event.error==='aborted')return;const message=event.error==='not-allowed'||event.error==='service-not-allowed'?'Microphone access was denied. Allow access or type your question.':'Voice input could not complete. Try again or type your question.';abort();emit({error:message});};
   instance.onend=()=>{if(current!==instance)return;current=null;releaseVoiceInput('service-assistant');emit({listening:false,interim:''});};
   try{instance.start();}catch{abort();emit({error:'Microphone is busy. Try again or type your question.'});}
  },
  stop(){try{current?.stop();}catch{abort();}},abort,
 };
}
