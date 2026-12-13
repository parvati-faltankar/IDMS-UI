import type { Scope, Customer, Contact, Address, Permission, Vehicle, Ownership, ServiceHistory, VehicleContext } from './crm.js';
import type { CommercialCustomerDetail, CustomerOpportunitySummary, UnifiedOpportunity } from './commercial.js';
import { isCustomer } from './crmGuards.js';
import { isCustomerSummary } from './commercialGuards.js';
export interface BusinessFilters {
  q?: string; customerId?: string; vehicleId?: string; creId?: string; oemId?: string; modelId?: string; variantId?: string;
  category?: 'SERVICE'|'CONTRACT'|'FUTURE_ADVICE'; subtype?: string; milestoneId?: string;
  timing?: string; entitlement?: string; eligibility?: string; communication?: string; channel?: string; purpose?: string;
  lifecycle?: string; priority?: number; signal?: string; productId?: string; productCategory?: 'RSA'|'EW'|'AMC';
  expiryFrom?: string; expiryTo?: string; component?: string; deferralReason?: string; parts?: 'EVENT_READY'|'REVIEW_REQUIRED';
  dueFrom?: string; dueTo?: string; overdueDays?: number; multipleOpportunities?: boolean; multipleVehicles?: boolean;
  hasRelationshipSignals?: boolean; firstPaidCycle?: boolean; restrictedPurpose?: 'service'|'promotion'|'recovery'|'callback';
}
export interface BusinessQuery {
  granularity: 'customers'|'vehicles'|'customerGroups'|'opportunities'; filters: BusinessFilters; any: BusinessFilters[];
  requires: BusinessFilters[]; currentOnly: boolean; actionableOnly: boolean; page: number; pageSize: number;
  sort: 'priority'|'name'|'due'|'value'; direction: 'asc'|'desc';
  relativeRange?: {kind:'rolling_months'|'previous_months'; months:number};
  history?: {kind:'stored_due_without_verified_completion'|'no_paid_completion'|'no_recorded_verified_paid_completion'; from:string; to:string; observationThrough:string};
}
export interface BusinessRow {
  id: string; customerId: string; customerName: string; assignedCreId: string|null;
  vehicleId: string|null; registration: string|null; modelId: string|null; variantId:string|null;
  mobile: string|null; email: string|null; city: string|null; language:string;
  activeVehicles:number; matchingOpportunities:number; allCurrentOpportunities:number;
  service:number; contract:number; futureAdvice:number; nextDue:string|null; knownValuePaise:number; unknownValueCount:number;
  summary:CustomerOpportunitySummary|null; opportunity:UnifiedOpportunity|null;
}
export interface BusinessResult {
  query:BusinessQuery; scope:Scope; businessDate:string; granularity:BusinessQuery['granularity'];
  resolvedRange:{from:string;to:string;interpretation:string}|null;
  totals:{customers:number;vehicles:number;opportunities:number;service:number;contract:number;futureAdvice:number;knownValuePaise:number;unknownValueCount:number;currency:'INR'};
  page:number;pageSize:number;totalRows:number;rows:BusinessRow[]; evidenceReferences:string[];
  freshness:{queriedAt:string;oldestEvaluation:string|null;newestEvaluation:string|null};limitations:string[];
}
export interface Customer360 {
  customer:Customer;contacts:Contact[];addresses:Address[];permissions:Permission[];
  portfolio:{vehicle:Vehicle;ownership:Ownership}[];selectedVehicleId:string|null;
  context:Omit<VehicleContext,'profile'|'history'>|null;history:{items:ServiceHistory[];total:number;page:number;pageSize:number};
  coverageStates:Record<string,string>;commercial:CommercialCustomerDetail; opportunities:UnifiedOpportunity[];businessDate:string;
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const strings=(v:unknown)=>Array.isArray(v)&&v.every(x=>typeof x==='string');
const opportunity=(v:unknown)=>object(v)&&['id','vehicleId','customerId','opportunityType','subtype','timing','lifecycle','eligibility','communication','priorityReason'].every(k=>typeof v[k]==='string')&&['evidence','missingInformation','suppressionReasons'].every(k=>strings(v[k]))&&(v.estimatedValuePaise===null||count(v.estimatedValuePaise));
export const isBusinessResult=(v:unknown):v is BusinessResult=>{
 if(!object(v)||!object(v.totals)||!object(v.freshness)||!object(v.query))return false;
 return ['customers','vehicles','opportunities','service','contract','futureAdvice','knownValuePaise','unknownValueCount'].every(k=>count((v.totals as Record<string,unknown>)[k]))
 &&Array.isArray(v.rows)&&v.rows.length<=100&&v.rows.every(r=>object(r)&&['id','customerId','customerName','language'].every(k=>typeof r[k]==='string')&&['activeVehicles','matchingOpportunities','allCurrentOpportunities','service','contract','futureAdvice','knownValuePaise','unknownValueCount'].every(k=>count(r[k]))&&(r.summary===null||isCustomerSummary(r.summary))&&(r.opportunity===null||opportunity(r.opportunity)))
 &&count(v.totalRows)&&count(v.page)&&count(v.pageSize)&&typeof v.businessDate==='string'&&typeof v.freshness.queriedAt==='string'&&strings(v.limitations)&&strings(v.evidenceReferences);
};
export const isCustomer360=(v:unknown):v is Customer360=>object(v)&&isCustomer(v.customer)&&typeof v.businessDate==='string'
 &&Array.isArray(v.portfolio)&&v.portfolio.every(x=>object(x)&&object(x.vehicle)&&typeof x.vehicle.id==='string'&&object(x.ownership)&&typeof x.ownership.id==='string')
 &&['contacts','addresses','permissions','opportunities'].every(k=>Array.isArray(v[k])&&(v[k] as unknown[]).every(x=>object(x)&&typeof x.id==='string'))
 &&Array.isArray(v.opportunities)&&v.opportunities.every(opportunity)&&object(v.history)&&Array.isArray(v.history.items)&&v.history.items.length<=25&&count(v.history.total)
 &&(v.context===null||(object(v.context)&&object(v.context.vehicle)&&Array.isArray(v.context.readings)))
 &&object(v.commercial)&&['contracts','advice','parts','stock','complaints'].every(k=>Array.isArray((v.commercial as Record<string,unknown>)[k]))&&(v.commercial.summary===null||isCustomerSummary(v.commercial.summary));
