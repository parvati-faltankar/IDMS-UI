import {useEffect,useState} from 'react';
import {Box, Button, IconButton, Menu, MenuItem, Portal, Typography} from '@mui/material';
import {Check, Mic, X} from 'lucide-react';
import type {ReactNode} from 'react';

const BAR_SHAPE=[0.5,0.7,0.9,1,1,1,0.9,0.7,0.5];
export type VoicePopupDevice={label:string;options:{id:string;label:string}[];onChange:(id:string)=>void;disabled?:boolean};

export default function VoicePopup({title,message,state,onClose,children,liveText,level,device,hint}:{title:string;message:string;state:'listening'|'processing'|'error'|'idle';onClose:()=>void;children:ReactNode;liveText?:string;level?:number;device?:VoicePopupDevice|null;hint?:string}) {
  const [menuAnchor,setMenuAnchor]=useState<HTMLElement|null>(null);
  const live=state==='listening'&&typeof level==='number'&&Number.isFinite(level);
  const clamped=live?Math.min(1,Math.max(0,level)):0;
  useEffect(()=>{
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.stopImmediatePropagation();event.preventDefault();onClose();}};
    window.addEventListener('keydown',escape,true);return()=>window.removeEventListener('keydown',escape,true);
  },[onClose]);
  return <Portal><Box className="app-topbar__voice-panel" role="dialog" aria-modal="false" aria-label={title} sx={{zIndex:theme=>theme.zIndex.modal+1}}>
    <IconButton size="small" aria-label="Close voice popup" onClick={onClose} sx={{position:'absolute',right:8,top:8}}><X size={16}/></IconButton>
    <Box sx={{display:'flex',flexDirection:'column',alignItems:'center',textAlign:'center',px:4,pt:3,pb:2,gap:1}}>
      <Box aria-hidden="true" sx={{display:'flex',alignItems:'center',justifyContent:'center',width:42,height:42,borderRadius:'50%',bgcolor:'action.hover',color:state==='error'?'error.main':'primary.main'}}><Mic size={21}/></Box>
      <Typography component="h2" variant="subtitle1" sx={{fontWeight:600}}>{title}</Typography>
      <Typography variant="body2" color="text.secondary" role="status">{message}</Typography>
      {hint&&<Typography variant="caption" color="text.secondary">{hint}</Typography>}
      {device&&<Box sx={{display:'flex',alignItems:'center',justifyContent:'center',gap:0.5,flexWrap:'wrap'}}>
        <Typography variant="caption" color="text.secondary">Using: {device.label}</Typography>
        {device.options.length>1&&<Button size="small" disabled={device.disabled} aria-haspopup="menu" onClick={event=>setMenuAnchor(event.currentTarget)} sx={{minWidth:0,py:0,px:0.75,fontSize:'0.75rem',textTransform:'none'}}>Change</Button>}
        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={()=>setMenuAnchor(null)}>
          {device.options.map(option=><MenuItem key={option.id} dense selected={option.label===device.label} onClick={()=>{setMenuAnchor(null);device.onChange(option.id);}}>
            <Box component="span" sx={{display:'inline-flex',width:20,mr:1}}>{option.label===device.label&&<Check size={14} aria-label="Current device"/>}</Box>{option.label}
          </MenuItem>)}
        </Menu>
      </Box>}
    </Box>
    <Box className="app-topbar__voice-stage" sx={{display:'flex',justifyContent:'center',alignItems:'center'}} aria-hidden="true"><Box className={`app-topbar__voice-wave app-topbar__voice-wave--${state}`} sx={{alignItems:'center !important',justifyContent:'center'}}>{Array.from({length:9},(_,index)=><span key={index} style={live?{animation:'none',height:`${6+clamped*28*BAR_SHAPE[index]!}px`,transition:'height 80ms linear'}:{animationDelay:`${index*0.08}s`}}/>)}</Box></Box>
    {liveText&&<Typography component="p" variant="body1" aria-label="Live transcription" aria-live="polite" sx={{textAlign:'center',px:3,pb:2,m:0,overflowWrap:'anywhere'}}>{liveText}</Typography>}
    <Box sx={{display:'flex',alignItems:'center',justifyContent:'center',gap:1,pb:2,flexWrap:'wrap'}}>{children}</Box>
  </Box></Portal>;
}
