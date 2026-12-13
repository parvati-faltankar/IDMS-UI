import {useEffect,useRef,useState} from 'react';
import {getSpeechRecognitionConstructor} from '../../components/common/appShellShared';
import {createAssistantDictation,type DictationState} from './assistantDictation';
export {speechLanguage} from './assistantDictation';
export function useAssistantDictation(language:string,onTranscript:(value:string)=>void,identity:string){
 const [state,setState]=useState<DictationState>({listening:false,interim:'',error:''}),callback=useRef(onTranscript);
 callback.current=onTranscript;
 const controller=useRef<ReturnType<typeof createAssistantDictation>|null>(null);
 if(!controller.current)controller.current=createAssistantDictation(getSpeechRecognitionConstructor,setState,text=>callback.current(text));
 useEffect(()=>{const current=controller.current!;return()=>current.abort();},[identity]);
 return {...state,start:()=>controller.current!.start(language),stop:()=>controller.current!.stop(),abort:()=>controller.current!.abort()};
}
