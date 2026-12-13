import { crmRequest } from './crmClient';
import { isBusinessResult, isCustomer360, type BusinessQuery } from '../../../../packages/service-autopilot-contracts/src/index';
export const queryBusiness=(query:Partial<BusinessQuery>,signal?:AbortSignal)=>crmRequest('/business-query',isBusinessResult,signal,query);
export const loadCustomer360=(id:string,vehicleId:string|null,page:number,signal?:AbortSignal)=>crmRequest(`/customer360/${encodeURIComponent(id)}?${new URLSearchParams({...vehicleId?{vehicleId}:{},historyPage:String(page)})}`,isCustomer360,signal);
