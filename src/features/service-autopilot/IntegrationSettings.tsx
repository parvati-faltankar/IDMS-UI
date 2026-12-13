import {useOperations} from './OperationsContext';

import {creName} from './crePresentation';

import TransactionCatalogueHeader from '../../components/common/TransactionCatalogueHeader';

import { Link } from 'react-router-dom';

import { useEffect, useState } from 'react';

import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';

import { API_BASE } from '../../../packages/service-autopilot-contracts/src/index';

import { growthRequest, isObject } from './api/growthClient';

import CredentialsPanel from './CredentialsPanel';

export default function IntegrationSettings(){

 const {operations,actorId,setActorId}=useOperations();

 const [status,setStatus]=useState<Record<string,unknown>|null>(null),[events,setEvents]=useState<Record<string,unknown>|null>(null),[draft,setDraft]=useState(''),[review,setReview]=useState(false),[result,setResult]=useState<Record<string,unknown>|null>(null),[error,setError]=useState(''),[pending,setPending]=useState(false),[revision,setRevision]=useState(0),[scenario,setScenario]=useState<Record<string,unknown>|null>(null);

 useEffect(()=>{const c=new AbortController();setError('');void Promise.all([growthRequest('/integration/status',isObject,undefined,c.signal),growthRequest('/integration/events',isObject,undefined,c.signal)]).then(([s,e])=>{if(!c.signal.aborted){setStatus(s);setEvents(e);}}).catch((e:unknown)=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Integration unavailable');});return()=>c.abort();},[revision]);

 async function submit(){setPending(true);setError('');try{let body:unknown;try{body=JSON.parse(draft);}catch{throw new Error('Enter valid event JSON before importing.');}setResult(await growthRequest('/integration/events',isObject,body));setReview(false);setRevision(n=>n+1);}catch(e){setError(e instanceof Error?e.message:'Import rejected');setReview(false);}finally{setPending(false);}}

 async function prepare(){setError('');try{const s=await growthRequest('/integration/scenarios/flagship-paid',isObject);setScenario(s);if(isObject(s.event))setDraft(JSON.stringify(s.event,null,2));setReview(false);}catch(e){setError(e instanceof Error?e.message:'Scenario unavailable');}}

 return <Box className="sa-workspace sa-page"><TransactionCatalogueHeader fallbackTitle="Settings & Integration" />

 <CredentialsPanel onChanged={()=>setRevision(n=>n+1)}/>

 <Stack direction="row" spacing={2} useFlexGap sx={{my:2,alignItems:"center",flexWrap:"wrap"}}><TextField select size="small" label="Working as" value={actorId} sx={{minWidth:220}} onChange={event=>setActorId(event.target.value)}><MenuItem value="">Select a CRE</MenuItem>{operations?.employees.filter(e=>e.active&&e.role.toUpperCase()==='CRE').map(e=><MenuItem key={e.id} value={e.id}>{creName(e)}</MenuItem>)}</TextField><Link className="btn btn--secondary" to="/service-autopilot/diagnostics">Connection diagnostics</Link></Stack>

 <details className="sa-dev-tools"><summary>Developer tools · demo data integration</summary><Typography variant="body2" color="text.secondary" sx={{my:1}}>Demo data only. No external DMS connection, and no reset is performed here. Importing an event changes demo records.</Typography>{error&&<Alert severity="error">{error}</Alert>}

 <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap:"wrap",my:1}}><Button onClick={()=>setRevision(n=>n+1)}>Refresh status</Button><Button onClick={()=>void prepare()}>Prepare sample paid-service event</Button></Stack><details><summary>System status</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(status,null,2)}</pre></details>{scenario&&<pre style={{whiteSpace:'pre-wrap'}}>{JSON.stringify(scenario.instructions??scenario,null,2)}</pre>}

 <TextField label="Event JSON" multiline minRows={6} fullWidth sx={{mt:1}} value={draft} onChange={e=>{setDraft(e.target.value);setReview(false);setResult(null);}} slotProps={{htmlInput:{maxLength:16000}}}/><Stack direction="row" spacing={1} sx={{my:1}}><Button disabled={!draft.trim()||pending} onClick={()=>{try{JSON.parse(draft);setReview(true);setError('');}catch{setError('Enter valid JSON before review.');}}}>Review event</Button>{review&&<Button variant="contained" disabled={pending} onClick={()=>void submit()}>{pending?'Processing…':'Confirm import'}</Button>}</Stack>{review&&<Alert severity="warning">Check the owner, opportunity, transaction, time and amounts above. This import can complete the opportunity.</Alert>}{result&&<pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(result,null,2)}</pre>}

 <details><summary>Recent imports (first 25)</summary><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(events,null,2)}</pre></details><Typography variant="subtitle2" sx={{mt:2}}>Exports (first 100 records)</Typography><Stack direction="row" spacing={2} useFlexGap sx={{flexWrap:"wrap"}}>{['appointments','interactions','tasks','conversions'].map(entity=><a key={entity} href={`${API_BASE}/integration/export?entity=${entity}&page=1&pageSize=100`} target="_blank" rel="noreferrer">{entity}</a>)}</Stack></details></Box>;
}

