import { z } from 'zod';
import { id, date } from '../domain/validation.js';
import { growthFilterSchema } from '../services/growthService.js';
import { GROWTH_POPULATIONS } from '@service-autopilot/contracts';
export const aiRequestSchema=z.strictObject({dealerId:id,outletId:id,mode:z.enum(['planning','interpretation','business']),actorId:id,businessScope:z.enum(['selected_cre','outlet']).default('outlet'),
 customerId:id.nullable(),vehicleId:id.nullable(),opportunityIds:z.array(id).max(30).refine(v=>new Set(v).size===v.length,'Duplicate opportunities'),
 objective:z.string().trim().max(200).default(''),channel:z.enum(['call','sms','whatsapp','email','ivr','in_person']),purpose:z.enum(['service','promotion','recovery','callback']),
 language:z.enum(['English','Hindi','Marathi']),classification:z.enum(['outbound','customer_initiated','internal_review']).default('outbound'),response:z.string().trim().max(2000).default(''),question:z.string().trim().max(1000).default(''),recentContext:z.array(z.string().trim().min(1).max(6000)).max(2).default([]),
 growthContext:z.strictObject({filter:growthFilterSchema,populationKey:z.enum(GROWTH_POPULATIONS.map(p=>p.key)).optional()}).optional()
}).superRefine((v,c)=>{if(v.mode!=='business'&&(!v.customerId||!v.vehicleId))c.addIssue({code:'custom',message:'Selected customer and vehicle are required'});if(v.mode==='interpretation'&&!v.response)c.addIssue({code:'custom',path:['response'],message:'Actual customer response required'});if(v.mode==='business'&&!v.question)c.addIssue({code:'custom',path:['question'],message:'Question is required'});if(!v.customerId&&v.vehicleId)c.addIssue({code:'custom',message:'Vehicle requires customer context'});});
const text=(max:number)=>z.string().trim().max(max);
export const modelOutputSchema=z.strictObject({responseLanguage:z.enum(['English','Hindi','Marathi','Hinglish','Marathi-English']).optional(),conversationalAction:z.strictObject({kind:z.enum(['none','opportunities','customers','growth','calendar','export']),queryIndex:z.number().int().min(0).max(7)}).optional(),objective:text(200),reason:text(500),selectedOpportunityIds:z.array(id).max(30),
 recommendations:z.array(z.strictObject({action:z.enum(['internal_review','ask_customer','discuss','review_booking','honor_callback']),opportunityId:id.nullable(),explanation:text(400),evidenceIds:z.array(id).max(12)})).max(10),
 citations:z.array(id).max(50),factReferences:z.array(z.strictObject({evidenceId:id,field:id})).max(30),missingInformation:z.array(text(300)).max(15),warnings:z.array(text(300)).max(15),
 communicationDraft:text(3000),answer:text(1500),dispositions:z.array(z.strictObject({opportunityId:id,outcome:z.enum(['accepted','declined','deferred','discussed','unchanged']),responseExcerpt:text(300),uncertainty:text(300)})).max(30),
 callback:z.strictObject({dueAt:z.iso.datetime({offset:true}),opportunityIds:z.array(id).max(30),responseExcerpt:text(300).min(1)}).nullable(),
 appointment:z.strictObject({slotId:id,serviceType:z.enum(['FREE','PAID','INSPECTION','RECOVERY']),responseExcerpt:text(300).min(1)}).nullable(),
 suggestedSlotIds:z.array(id).max(6),unresolved:z.array(text(300)).max(15)
});
export const contextToolSchema=z.strictObject({customerId:id,vehicleId:id});
export const slotsToolSchema=z.strictObject({date});
export const permissionToolSchema=contextToolSchema.extend({purpose:z.enum(['service','promotion','recovery','callback']),channel:z.enum(['call','sms','whatsapp','email','ivr','in_person'])});

export function normalizeModelOutput(raw:unknown):unknown{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return raw;
 return {objective:'',reason:'',selectedOpportunityIds:[],recommendations:[],citations:[],factReferences:[],missingInformation:[],warnings:[],communicationDraft:'',answer:'',dispositions:[],callback:null,appointment:null,suggestedSlotIds:[],unresolved:[],...raw};
}
export function outputSchemaFor(mode:'planning'|'interpretation'|'business'){
 const base=modelOutputSchema.omit(mode==='planning'?{dispositions:true,callback:true,appointment:true,answer:true}:mode==='business'?{dispositions:true,callback:true,appointment:true,communicationDraft:true,answer:true}:{answer:true,communicationDraft:true});
 return mode==='interpretation'?base.extend({dispositions:z.array(z.union([
  z.strictObject({opportunityId:id,outcome:z.enum(['accepted','declined','deferred','discussed']),responseExcerpt:text(300).min(1),uncertainty:z.literal('')}),
  z.strictObject({opportunityId:id,outcome:z.literal('unchanged'),responseExcerpt:text(300),uncertainty:text(300)})
 ])).max(30)}):base;
}
