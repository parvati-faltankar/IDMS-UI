import { z } from 'zod';
import type * as C from '@service-autopilot/contracts';
import { evaluateContracts,evaluateAdvice } from '../domain/commercialEngine.js';
import { customerSummary } from '../domain/relationshipEngine.js';
import { type BusinessClock } from '../domain/serviceEngine.js';
import { DomainError } from '../domain/validation.js';
import { complaintSchema,relationshipRuleSchema } from '../domain/commercialValidation.js';
import { CommercialRepository } from '../repositories/commercialRepository.js';
import type { SqliteCrmRepository } from '../repositories/crmRepository.js';
import { operationalRelationship } from './operationalRelationship.js';

export class CommercialCoordinator {
  readonly repository:CommercialRepository;
  constructor(readonly core:SqliteCrmRepository,readonly clock:BusinessClock){this.repository=new CommercialRepository(core);}
  reevaluateVehicle(vehicleId:string):void{
    if(!this.repository.enabled())return;
    const oldCustomers=this.core.db.prepare('SELECT DISTINCT customer_id FROM opportunities WHERE dealer_id=? AND vehicle_id=? AND is_current=1').all(this.core.scope.dealerId,vehicleId).map(row=>z.string().parse(row.customer_id));
    const context=this.repository.context(vehicleId,this.clock);this.repository.saveCandidates(vehicleId,[...evaluateContracts(context,this.clock),...evaluateAdvice(context,this.clock)],this.clock);
    const customers=new Set([...oldCustomers,...(context.vehicle.profile?[context.vehicle.profile.customer.id]:[]),...context.vehicle.ownerships.map(value=>value.customerId)]);
    for(const customer of customers)this.reevaluateCustomer(customer);
  }
  reevaluateCustomer(customerId:string):C.CustomerOpportunitySummary|null{
    if(!this.repository.enabled())return null;
    const {db,scope}=this.core;const asOf=this.clock.today();const profile=this.core.profile(customerId);
    const vehicles=db.prepare("SELECT DISTINCT v.id FROM ownerships o JOIN vehicles v ON v.id=o.vehicle_id AND v.dealer_id=o.dealer_id WHERE o.dealer_id=? AND o.outlet_id=? AND o.customer_id=? AND o.verification='verified' AND v.verification='verified' AND v.outlet_id=? AND v.data IS NOT NULL AND json_extract(v.data,'$.status')='active' AND o.starts_on<=? AND (o.ends_on IS NULL OR o.ends_on>?) ORDER BY v.id LIMIT 101").all(scope.dealerId,scope.outletId,customerId,scope.outletId,asOf,asOf).map(row=>z.string().parse(row.id));
    if(vehicles.length>100)throw new DomainError(409,'CUSTOMER_SUMMARY_REQUIRES_BATCH','Customer has more than 100 vehicles; use an explicit maintenance strategy.');
    const contexts=vehicles.map(id=>this.repository.context(id,this.clock));const opportunities=this.repository.customerOpportunities(customerId);
    const complaints=db.prepare('SELECT data FROM complaints WHERE dealer_id=? AND outlet_id=? AND customer_id=? ORDER BY id').all(scope.dealerId,scope.outletId,customerId).map(row=>{const value:unknown=JSON.parse(z.string().parse(row.data));return complaintSchema.parse(value);});
    const ruleRow=db.prepare("SELECT data FROM commercial_rules WHERE dealer_id=? AND kind='RELATIONSHIP' ORDER BY version DESC,id LIMIT 1").get(scope.dealerId);if(!ruleRow)throw new Error('Relationship rule not configured');const raw:unknown=JSON.parse(z.string().parse(ruleRow.data));
    const summary=customerSummary(profile,contexts,opportunities,complaints,this.clock,relationshipRuleSchema.parse(raw),operationalRelationship(db,scope,customerId,this.clock));this.repository.saveSignals(customerId,summary.signals);this.repository.saveSummary(summary);return summary;
  }
}
