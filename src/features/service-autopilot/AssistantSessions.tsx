import {createContext,useCallback,useContext,useEffect,useState,type ReactNode} from 'react';
import type {AiLanguage,AiRunResult,GrowthInvestigation} from '../../../packages/service-autopilot-contracts/src/index';
export type Exchange={id:number;question:string;run?:AiRunResult;growth?:GrowthInvestigation;kind?:'growth';error?:string;voiceOrigin?:boolean};
export type AssistantSession={question:string;language:AiLanguage;exchanges:Exchange[]};
type Update=(session:AssistantSession)=>AssistantSession;
const Sessions=createContext<{sessions:Record<string,AssistantSession>;update:(key:string,language:AiLanguage,update:Update)=>void}|null>(null);
const empty=(language:AiLanguage):AssistantSession=>({question:'',language,exchanges:[]});
export function AssistantSessionsProvider({actorId,children}:{actorId:string;children:ReactNode}){
 const [sessions,setSessions]=useState<Record<string,AssistantSession>>({});
 useEffect(()=>setSessions({}),[actorId]);
 const update=useCallback((key:string,language:AiLanguage,updater:Update)=>setSessions(previous=>{
  const next={...previous,[key]:updater(previous[key]??empty(language))};
  const keys=Object.keys(next);if(keys.length>8)delete next[keys[0]];
  return next;
 }),[]);
 return <Sessions.Provider value={{sessions,update}}>{children}</Sessions.Provider>;
}
export function useAssistantSession(key:string,language:AiLanguage){
 const context=useContext(Sessions),[local,setLocal]=useState(()=>empty(language));
 const update=useCallback((updater:Update)=>{if(context)context.update(key,language,updater);else setLocal(updater);},[context?.update,key,language]);
 return [context?.sessions[key]??(context?empty(language):local),update] as const;
}
