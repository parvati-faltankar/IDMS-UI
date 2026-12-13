import {useEffect,useRef,useState} from 'react';
import {useLocation} from 'react-router-dom';
import {Button,IconButton} from '@mui/material';
import {Maximize2,Minimize2,Plus,Sparkles,X} from 'lucide-react';
import {useLocalization} from '../../localization';
import BusinessAssistant from './BusinessAssistant';
import type {GrowthAssistantContext} from '../../../packages/service-autopilot-contracts/src/index';

// Feature-local non-modal adapter: no backdrop or focus trap over the business workspace.
export default function AiAssistantDrawer({growthContext,initialQuestion,triggerLabel='AI Assistant'}:{growthContext?:GrowthAssistantContext;initialQuestion?:string;triggerLabel?:string}){
  const {locale}=useLocalization(),location=useLocation();
  const [open,setOpen]=useState(false),[expanded,setExpanded]=useState(false),[conversation,setConversation]=useState(0),[started,setStarted]=useState(false);
  const trigger=useRef<HTMLButtonElement|null>(null),panel=useRef<HTMLElement|null>(null);
  const encoded=location.pathname.match(/\/customers\/([^/]+)$/)?.[1]??null;
  let customer:string|null=null;try{customer=encoded?decodeURIComponent(encoded):null;}catch{/* Invalid routes carry no customer context. */}
  const vehicle=customer?new URLSearchParams(location.search).get('vehicleId'):null;
  useEffect(()=>{if(open)panel.current?.querySelector('textarea')?.focus();},[open,expanded]);
  const close=()=>{setOpen(false);trigger.current?.focus();};
  return <><Button ref={trigger} variant="outlined" startIcon={<Sparkles size={16}/>} className="sa-assistant-action" aria-expanded={open} aria-controls="sa-assistant-panel" onClick={()=>{setStarted(true);setOpen(value=>!value);}}>{triggerLabel}</Button>
    {started&&<aside id="sa-assistant-panel" ref={panel} hidden={!open} className={`sa-assistant-panel ${expanded?'sa-assistant-panel--expanded':'sa-assistant-panel--side'}`} aria-label="AI Assistant" onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();close();}}}>
      <header className="sa-chat-header"><div><Sparkles size={17}/><strong>AI Assistant</strong></div><div><IconButton size="small" aria-label="New conversation" onClick={()=>setConversation(value=>value+1)}><Plus size={17}/></IconButton><IconButton size="small" aria-label={expanded?'Minimize assistant':'Expand assistant'} onClick={()=>setExpanded(value=>!value)}>{expanded?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</IconButton><IconButton size="small" aria-label="Close AI Assistant" onClick={close}><X size={18}/></IconButton></div></header>
      <BusinessAssistant active={open} customerId={customer} vehicleId={vehicle} language={locale} conversation={conversation} growthContext={growthContext} initialQuestion={initialQuestion}/>
    </aside>}
  </>;
}
