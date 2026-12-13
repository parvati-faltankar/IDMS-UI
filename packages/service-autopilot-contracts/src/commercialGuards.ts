import type * as C from './commercial.js';
import { isOpportunityRow } from './crmGuards.js';
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string');
const count = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
export function isUnifiedOpportunityRow(v: unknown): v is C.UnifiedOpportunityRow {
  if (isOpportunityRow(v)) return true;
  return obj(v) && ['CONTRACT','FUTURE_ADVICE'].includes(String(v.opportunityType))
    && ['id','customerId','vehicleId','customerName','modelName','title','subtype','eligibility','timing','communication','lifecycle','priorityReason','actionClass'].every(k => typeof v[k] === 'string')
    && strings(v.evidence) && strings(v.missingInformation) && strings(v.suppressionReasons)
    && (v.estimatedValuePaise === null || count(v.estimatedValuePaise)) && (v.valueBasis === null || typeof v.valueBasis === 'string') && v.policyId === null && v.policyVersion === null;
}
export function isCustomerSummary(v: unknown): v is C.CustomerOpportunitySummary {
  return obj(v) && ['customerId','customerName','objective','businessDate'].every(k => typeof v[k] === 'string')
    && strings(v.vehicleIds) && strings(v.opportunityIds) && strings(v.contactRestrictions) && strings(v.priorityEvidence)
    && obj(v.eligibleCounts) && ['SERVICE','CONTRACT','FUTURE_ADVICE'].every(k => count((v.eligibleCounts as Record<string,unknown>)[k]))
    && ['suppressed','review','monitoring','knownValuePaise','unknownValueCount'].every(k => count(v[k]))
    && typeof v.outreachAllowed === 'boolean' && Array.isArray(v.signals) && v.signals.every(x => obj(x) && typeof x.code === 'string' && typeof x.reason === 'string' && strings(x.evidence));
}
export function isCommercialDetail(v: unknown): v is C.CommercialCustomerDetail {
  return obj(v) && ['contracts','advice','parts','stock','complaints'].every(k => Array.isArray(v[k]) && (v[k] as unknown[]).every(x => obj(x) && typeof x.id === 'string'))
    && (v.summary === null || isCustomerSummary(v.summary));
}
