// Fictional demo assumptions, not market prices, quotations or verified revenue.
// Paise: paid maintenance ₹1,500; free service ₹0; advice ₹2,000; unpriced contract ₹500.
export const demoRevenueRates = {paidService:150000,freeService:0,advice:200000,contract:50000} as const;
type PricedOpportunity={dealerId:string;outletId:string;estimatedValuePaise:number|null;valueBasis:string|null;opportunityType:string;subtype:string;current:boolean;lifecycle:string};
export function applyDemoRevenueEstimate<T extends PricedOpportunity>(item:T,enabled=process.env.DEMO_REVENUE_ESTIMATES==='true'):T{
 if(!enabled||item.dealerId!=='demo-dealer'||item.outletId!=='demo-outlet'||!item.current||item.lifecycle==='COMPLETED'||item.estimatedValuePaise!==null)return item;
 const amount=item.opportunityType==='SERVICE'?(item.subtype==='FREE'?demoRevenueRates.freeService:demoRevenueRates.paidService):item.opportunityType==='CONTRACT'?demoRevenueRates.contract:item.opportunityType==='FUTURE_ADVICE'?demoRevenueRates.advice:null;
 return amount===null?item:{...item,estimatedValuePaise:amount,valueBasis:`DEMO_CONFIGURED_ESTIMATE_V1:${item.opportunityType}:${item.subtype}`};
}
