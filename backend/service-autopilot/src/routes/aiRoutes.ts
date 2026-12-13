import type {Express} from 'express';
import {z} from 'zod';
import {API_BASE} from '@service-autopilot/contracts';
import {id,validate,DomainError} from '../domain/validation.js';
import type {AgentRuntime} from '../ai/runtime.js';
export function registerAiRoutes(app:Express,runtime:AgentRuntime){
 app.get(`${API_BASE}/ai/status`,(_req,res)=>res.json(runtime.status()));
 app.post(`${API_BASE}/ai/policy`,(req,res)=>res.json(runtime.policy(req.body)));
 app.post(`${API_BASE}/ai/runs`,async(req,res)=>{
  if(!req.is('application/json'))throw new DomainError(415,'UNSUPPORTED_MEDIA_TYPE','Use application/json.');
  const c=new AbortController();const cancel=()=>{if(!res.writableEnded)c.abort();};res.on('close',cancel);
  try{const result=await runtime.run(req.body,c.signal);if(!res.destroyed)res.json(result);}finally{res.off('close',cancel);}
 });
 app.post(`${API_BASE}/ai/proposals/:id/validate`,(req,res)=>{const v=validate(z.strictObject({actorId:id}),req.body);res.json(runtime.proposal(validate(id,req.params.id),v.actorId));});
}
