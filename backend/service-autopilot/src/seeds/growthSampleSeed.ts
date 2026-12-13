import type * as C from '@service-autopilot/contracts';
import { GROWTH_POTENTIAL_POPULATIONS } from '@service-autopilot/contracts';
import type { SqliteCrmRepository } from '../repositories/crmRepository.js';
import { CommercialRepository } from '../repositories/commercialRepository.js';
import { CommercialCoordinator } from '../services/commercialCoordinator.js';
import { CrmService } from '../services/crmService.js';
import { IntegrationService, type IntegrationEvent } from '../services/integrationService.js';
import { addDays, type BusinessClock } from '../domain/serviceEngine.js';
import { DomainError } from '../domain/validation.js';
import { demoRevenueRates } from './demoRevenueEstimates.js';

/** Dedicated synthetic source records only. Never completes an existing customer's opportunity. */
export function seedGrowthSamples(core:SqliteCrmRepository,clock:BusinessClock){
 if(core.scope.dealerId!=='demo-dealer'||core.scope.outletId!=='demo-outlet')throw new DomainError(403,'SAMPLE_SCOPE_ONLY','Growth samples are restricted to the configured synthetic dealership.');
 const key=`growth-sample-v1:${core.scope.dealerId}:${core.scope.outletId}`;
 if(core.db.prepare('SELECT seed_key FROM synthetic_seed_runs WHERE seed_key=?').get(key))return{seeded:false,customers:0,outcomes:0};
 const identifiedDay=addDays(clock.today(),-2),fulfilledDay=addDays(clock.today(),-1);
 const identifiedAt=`${identifiedDay}T07:00:00.000Z`,fulfilledAt=`${fulfilledDay}T02:30:00.000Z`;
 const initialClock:BusinessClock={today:()=>identifiedDay,now:()=>identifiedAt,timezone:clock.timezone};
 const crews=core.db.prepare("SELECT id FROM employees WHERE dealer_id=? AND outlet_id=? AND json_extract(data,'$.active')=1 AND upper(json_extract(data,'$.role'))='CRE' ORDER BY id LIMIT 10").all(core.scope.dealerId,core.scope.outletId).map(row=>String(row.id));
 if(!crews.length)throw new DomainError(422,'SAMPLE_CRE_REQUIRED','Configure an active CRE before adding Growth samples.');
 const templates=GROWTH_POTENTIAL_POPULATIONS.map(population=>{
  const conditions=["o.dealer_id=?","o.outlet_id=?","o.is_current=1","o.eligibility='ELIGIBLE'","o.lifecycle IN ('OPEN','IN_PROGRESS','DEFERRED')","o.id NOT LIKE 'growth-sample-%'"];
  const params:string[]=[core.scope.dealerId,core.scope.outletId];
  if(population.filters.category==='CONTRACT')conditions.push("o.subtype='NEW_ENROLMENT'");
  for(const [field,value]of Object.entries(population.filters)){conditions.push((field==='category'?'o.opportunity_type':field==='subtype'?'o.subtype':"json_extract(p.data,'$.category')")+'=?');params.push(String(value));}
  const row=core.db.prepare(`SELECT o.data FROM opportunities o LEFT JOIN contract_products p ON p.id=o.product_id AND p.version=o.product_version AND p.dealer_id=o.dealer_id WHERE ${conditions.join(' AND ')} ORDER BY o.id LIMIT 1`).get(...params);
  if(!row)throw new DomainError(422,'SAMPLE_SOURCE_REQUIRED',`A valid ${population.label} source scenario is required.`);
  return{population,opportunity:JSON.parse(String(row.data)) as C.UnifiedOpportunity};
 });
 const previousEstimates=process.env.DEMO_REVENUE_ESTIMATES;
 process.env.DEMO_REVENUE_ESTIMATES='true';
 try{return core.transaction(()=>{
  let customers=0,outcomes=0;
  const commercial=new CommercialRepository(core),initialCoordinator=new CommercialCoordinator(core,initialClock),initialCrm=new CrmService(core,initialClock,initialCoordinator),integration=new IntegrationService(core,clock);
  for(const [crewIndex,creId]of crews.entries())for(const [categoryIndex,{population,opportunity:template}]of templates.entries())for(const complete of [false,true]){
   const prefix=`growth-sample-v1-${crewIndex+1}-${categoryIndex+1}-${complete?'closed':'open'}`;
   const customerId=`${prefix}-customer`,vehicleId=`${prefix}-vehicle`;
   if(core.db.prepare('SELECT id FROM customers WHERE id=?').get(customerId))throw new DomainError(409,'SAMPLE_ID_CONFLICT','An existing sample identity requires review; no records were replaced.');
   const source=core.context(template.vehicleId,clock.today()),profile=core.profile(template.customerId),context=commercial.context(template.vehicleId,clock);
   const ids=new Map<string,string>([[template.customerId,customerId],[template.vehicleId,vehicleId]]);
   const all=[...source.ownerships,...source.history,...source.readings,...profile.contacts,...profile.addresses,...profile.permissions,...context.contracts,...context.coverageChecks,...context.advice,...(source.assignment?[source.assignment]:[])];
   for(const [index,record]of all.entries())ids.set(record.id,`${prefix}-record-${index}`);
   function clone<T>(input:T):T{
    function visit(value:unknown):unknown{if(typeof value==='string')return ids.get(value)??value;if(Array.isArray(value))return value.map(visit);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,visit(v)]));return value;}
    return visit(input) as T;
   }
   const person=['Aarav Shah','Meera Joshi','Rohan Mehta','Nisha Rao','Vikram Desai','Ananya Iyer'][categoryIndex]!;
   core.saveCustomer({...clone(profile),customer:{...clone(profile.customer),id:customerId,displayName:person,assignedCreId:creId,externalReference:prefix},
    contacts:clone(profile.contacts).map((contact,i)=>({...contact,mobile:`SAMPLE-NOT-CALLABLE-${crewIndex}${categoryIndex}${complete?1:0}${i}`,alternateMobile:null,telephone:null,email:null})),addresses:[],
    permissions:clone(profile.permissions).map(permission=>({...permission,recordedAt:permission.recordedAt>identifiedAt?identifiedAt:permission.recordedAt,source:'GROWTH_SAMPLE_V1'}))});
   core.saveVehicle({...clone(source.vehicle),id:vehicleId,chassis:`GROWTHSAMPLE${crewIndex}${categoryIndex}${complete?1:0}`,registration:`GS${crewIndex+1}${categoryIndex+1}${complete?'C':'O'}`,externalReference:prefix});
   for(const ownership of source.ownerships)if(ownership.customerId===template.customerId)core.saveOwnership({...clone(ownership),startsOn:ownership.startsOn>identifiedDay?identifiedDay:ownership.startsOn,endsOn:null});
   if(source.assignment)core.assignPolicy(clone(source.assignment));
   for(const [index,history]of source.history.entries())core.saveHistory({...clone(history),externalJobCardId:`${prefix}-history-${index}`,jobCardNumber:`GS-HISTORY-${crewIndex}-${categoryIndex}-${complete?1:0}-${index}`,invoiceReference:history.invoiceReference?`${prefix}-history-invoice-${index}`:null});
   for(const reading of [...source.readings].sort((a,b)=>a.recordedAt.localeCompare(b.recordedAt)))core.saveReading(clone(reading));
   for(const contract of context.contracts)commercial.saveContract({...clone(contract),recordVersion:1,sourceVersion:'1',externalReference:`${prefix}-${contract.id}`,contractNumber:`${prefix}-${contract.id}`,transactionReference:contract.transactionReference?`${prefix}-prior-invoice-${contract.id}`:null});
   for(const coverage of context.coverageChecks)commercial.saveCoverageCheck({...clone(coverage),recordVersion:1,sourceVersion:'1',checkedOn:coverage.checkedOn>identifiedDay?identifiedDay:coverage.checkedOn});
   for(const advice of context.advice)commercial.saveAdvice({...clone(advice),recordVersion:1,sourceVersion:'1',externalReference:`${prefix}-${advice.id}`,sourceReference:'GROWTH_SAMPLE_V1',recordedAt:advice.recordedAt>identifiedAt?identifiedAt:advice.recordedAt,reassessedAt:advice.reassessedAt&&advice.reassessedAt>identifiedAt?identifiedAt:advice.reassessedAt});
   initialCrm.reevaluateVehicle(vehicleId);
   const candidates=core.db.prepare('SELECT data FROM opportunities WHERE dealer_id=? AND vehicle_id=? AND is_current=1').all(core.scope.dealerId,vehicleId).map(row=>JSON.parse(String(row.data)) as C.UnifiedOpportunity);
   const opportunity=candidates.find(o=>o.opportunityType===template.opportunityType&&o.subtype===template.subtype&&(o.opportunityType!=='CONTRACT'||template.opportunityType!=='CONTRACT'||o.coverageFamily===template.coverageFamily));
   if(!opportunity||opportunity.eligibility!=='ELIGIBLE')throw new DomainError(422,'SAMPLE_NOT_ELIGIBLE',`The dated ${population.label} scenario did not pass existing eligibility rules: ${candidates.map(o=>`${o.opportunityType}/${o.subtype}/${o.eligibility}/${o.suppressionReasons.join(',')}`).join('; ')}.`);
   customers++;
   if(complete){
    const sourceId=`${prefix}-fulfilment`,transactionReference=`${prefix}-invoice`;
    const base={...core.scope,eventId:`${prefix}-event`,eventType:'service.completed',sourceSystem:'synthetic-dms',sourceEntityId:sourceId,sourceVersion:1,occurredAt:fulfilledAt,schemaVersion:1} as const;
    const linkage={opportunityId:opportunity.id,ownershipId:opportunity.ownershipId,transactionReference,evidence:'Dedicated synthetic Growth sample with verified source invoice; not an actual customer transaction.'};
    let event:IntegrationEvent;
    if(opportunity.opportunityType==='CONTRACT'){
     const product=context.products.find(p=>p.id===opportunity.productId&&p.version===opportunity.productVersion)!;
     const contract:C.CustomerContract={...core.scope,id:sourceId,recordVersion:1,sourceVersion:'1',externalReference:sourceId,contractNumber:transactionReference,customerId,vehicleId,productId:product.id,productVersion:product.version,activatedOn:fulfilledDay,activationVerification:'verified',activationEvidence:linkage.evidence,validFrom:fulfilledDay,validThrough:addDays(fulfilledDay,product.tenureDays-1),status:'ACTIVE',components:product.components,remainingBenefits:null,cancelledOn:null,cancellationVerification:'unverified',cancellationEvidence:null,transferredToCustomerId:null,transferDate:null,transferVerification:'unverified',transferEvidence:null,transactionReference,amountPaise:product.pricePaise,contributionPaise:product.contributionPaise??Math.round((product.pricePaise??0)*.2),currency:'INR',replacesContractId:opportunity.subtype==='NEW_ENROLMENT'?null:opportunity.sourceId,verification:'verified',sourceReference:sourceId,recordedAt:fulfilledAt};
     event={...base,eventType:'contract.activated',payload:{kind:'contract.activated',...linkage,record:contract}};
    }else{
     const isService=opportunity.opportunityType==='SERVICE';
     const milestone=isService?core.policy(opportunity.policyId,opportunity.policyVersion).milestones.find(m=>m.id===opportunity.milestoneId)!:null;
     const revenue=isService?(opportunity.subtype==='FREE'?0:demoRevenueRates.paidService):opportunity.estimatedValuePaise??demoRevenueRates.advice;
     const contribution=opportunity.opportunityType==='FUTURE_ADVICE'?Math.round(revenue*.3):opportunity.subtype==='FREE'?0:45000;
     const history:C.ServiceHistory={...core.scope,id:sourceId,externalJobCardId:sourceId,jobCardNumber:transactionReference,invoiceReference:transactionReference,vehicleId,customerId,openedAt:`${fulfilledDay}T01:30:00.000Z`,completedAt:fulfilledAt,category:isService?opportunity.subtype:'INSPECTION',maintenanceType:milestone?.qualifyingMaintenanceTypes[0]??'PERIODIC',milestoneId:isService?opportunity.milestoneId:null,cycleReference:opportunity.cycleKey,policyId:isService?opportunity.policyId:null,policyVersion:isService?opportunity.policyVersion:null,odometerKm:Math.max(isService?opportunity.dueKm??0:0,0,...source.readings.map(r=>r.km)),status:'COMPLETED',qualifying:isService,location:'LOCAL',concerns:'Sample scheduled work',workPerformed:'Dedicated synthetic source fulfilment',laborPaise:null,partsPaise:null,discountPaise:null,taxPaise:null,invoicePaise:revenue,contributionPaise:contribution,currency:'INR',sourceReference:sourceId,verification:'verified'};
     if(opportunity.opportunityType==='SERVICE')event={...base,payload:{kind:'service.completed',...linkage,record:history,paidClassification:opportunity.subtype as 'FREE'|'PAID'}};
     else{
      core.saveHistory(history);
      const original=commercial.context(vehicleId,clock).advice.find(a=>a.id===ids.get(template.sourceId))!;
      const advice:C.FutureAdvice={...original,sourceVersion:'2',fulfilmentStatus:'COMPLETED',fulfilmentVerification:'verified',completionHistoryId:sourceId,completionComponent:original.component,completionEvidence:linkage.evidence};
      event={...base,eventType:'advice.fulfilled',sourceEntityId:advice.id,sourceVersion:2,payload:{kind:'advice.fulfilled',...linkage,record:advice,historyId:sourceId,revenuePaise:revenue,contributionPaise:contribution,currency:'INR'}};
     }
    }
    integration.import(event);outcomes++;
   }
   // Refresh only the newly added vehicle, never regenerate the dealership population.
   new CrmService(core,clock,new CommercialCoordinator(core,clock)).reevaluateVehicle(vehicleId);
  }
  core.db.prepare('INSERT INTO synthetic_seed_runs VALUES (?,?,?)').run(key,clock.today(),clock.now());
  return{seeded:true,customers,outcomes};
 });}finally{if(previousEstimates===undefined)delete process.env.DEMO_REVENUE_ESTIMATES;else process.env.DEMO_REVENUE_ESTIMATES=previousEstimates;}
}
