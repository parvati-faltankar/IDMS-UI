import {expect,it} from 'vitest';
import {applyDemoRevenueEstimate} from '../../../backend/service-autopilot/src/seeds/demoRevenueEstimates';
const demo={dealerId:'demo-dealer',outletId:'demo-outlet',estimatedValuePaise:null,valueBasis:null,opportunityType:'SERVICE',subtype:'PAID',current:true,lifecycle:'OPEN'};
it('requires explicit opt-in and demo scope; does not price real or historical records',()=>{
 for(const item of [{...demo,dealerId:'real'},{...demo,outletId:'real'},{...demo,current:false},{...demo,lifecycle:'COMPLETED'}])expect(applyDemoRevenueEstimate(item,true)).toBe(item);
 expect(applyDemoRevenueEstimate(demo,false)).toBe(demo);
});
it('uses labelled fictional estimates and preserves existing authoritative values and zero',()=>{
 expect(applyDemoRevenueEstimate(demo,true)).toMatchObject({estimatedValuePaise:150000,valueBasis:'DEMO_CONFIGURED_ESTIMATE_V1:SERVICE:PAID'});
 expect(applyDemoRevenueEstimate({...demo,subtype:'FREE'},true).estimatedValuePaise).toBe(0);
 for(const amount of [0,125000]){const item={...demo,estimatedValuePaise:amount,valueBasis:'VERIFIED_QUOTATION'};expect(applyDemoRevenueEstimate(item,true)).toBe(item);}
});
it('fills unpriced demo contract and advice estimates only',()=>{
 expect(applyDemoRevenueEstimate({...demo,opportunityType:'CONTRACT'},true).estimatedValuePaise).toBe(50000);
 expect(applyDemoRevenueEstimate({...demo,opportunityType:'FUTURE_ADVICE'},true).estimatedValuePaise).toBe(200000);
});
