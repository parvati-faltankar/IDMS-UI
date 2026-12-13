import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {Alert,Button} from '@mui/material';
import {useLocation} from 'react-router-dom';
import type {OperationalContext} from '../../../packages/service-autopilot-contracts/src/index';
import {initialCre} from './crePresentation';
import {AssistantSessionsProvider} from './AssistantSessions';
import AiAssistantDrawer from './AiAssistantDrawer';
import {readGrowthFilter,growthRangeError} from './growthPresentation';
import {loadOperations} from './api/engagementClient';
export const OperationsContext=createContext<{operations:OperationalContext|null;actorId:string;setActorId:(id:string)=>void}>({operations:null,actorId:'',setActorId:()=>{}});
const ACTOR_SESSION_KEY='service-autopilot:selected-cre';
export function validSessionActor(operations:OperationalContext,id:string){return operations.employees.some(e=>e.id===id&&e.active&&e.role.toUpperCase()==='CRE')?id:'';}
function rememberedActor(){try{return sessionStorage.getItem(ACTOR_SESSION_KEY)??'';}catch{return '';}}
export const useOperations=()=>useContext(OperationsContext);
export function OperationsProvider({children}:{children:ReactNode}){
 const [operations,setOperations]=useState<OperationalContext|null>(null),[actorId,setActorId]=useState(''),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 const location=useLocation(),today=/\/service-autopilot(?:\/today)?\/?$/.test(location.pathname);
 useEffect(()=>{const c=new AbortController();setError('');
  void loadOperations(c.signal).then(value=>{if(!c.signal.aborted){setOperations(value);setActorId(current=>initialCre(value,current||rememberedActor()));}}).catch((e:unknown)=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Workspace unavailable');});
  return()=>c.abort();
 },[revision]);
 function selectActor(id:string){const valid=operations?validSessionActor(operations,id):'';setActorId(valid);try{if(valid)sessionStorage.setItem(ACTOR_SESSION_KEY,valid);else sessionStorage.removeItem(ACTOR_SESSION_KEY);}catch{/* Optional session storage. */}}
 const growthFilter=operations&&/^\/service-autopilot\/growth\/?$/.test(location.pathname)?readGrowthFilter(new URLSearchParams(location.search),operations.businessDate):null;
 const growthContext=growthFilter&&operations&&!growthRangeError(growthFilter,operations.businessDate)?{filter:growthFilter}:undefined;
 return <OperationsContext.Provider value={{operations,actorId,setActorId:selectActor}}><AssistantSessionsProvider actorId={actorId}>
  {!operations&&!error&&<p className="sa-context-loading" role="status">Loading your workspace...</p>}
  {error&&<Alert severity="error">{error}<Button onClick={()=>setRevision(n=>n+1)}>Retry workspace</Button></Alert>}
  {!today&&<div className="sa-assistant-launcher"><AiAssistantDrawer growthContext={growthContext}/></div>}
  <div className="sa-business-content">{children}</div>
 </AssistantSessionsProvider></OperationsContext.Provider>;
}
