import type { BusinessFilters } from './businessQuery.js';

export interface GrowthPopulation {
  key: string;
  label: string;
  filters: BusinessFilters;
  any?: BusinessFilters[];
  action: string;
  urgency?: 'high' | 'medium';
  customerOnly?: boolean;
}

// The same definitions drive server aggregates, AI evidence and exact record links.
export const GROWTH_POTENTIAL_POPULATIONS: readonly GrowthPopulation[] = [
  {key:'potential_paid_service',label:'Paid service',filters:{category:'SERVICE',subtype:'PAID'},action:'Review service opportunities'},
  {key:'potential_free_service',label:'Free service',filters:{category:'SERVICE',subtype:'FREE'},action:'Review service opportunities'},
  {key:'potential_rsa',label:'RSA',filters:{category:'CONTRACT',productCategory:'RSA'},action:'Review RSA opportunities'},
  {key:'potential_ew',label:'Extended warranty',filters:{category:'CONTRACT',productCategory:'EW'},action:'Review warranty opportunities'},
  {key:'potential_amc',label:'AMC',filters:{category:'CONTRACT',productCategory:'AMC'},action:'Review AMC opportunities'},
  {key:'potential_advice',label:'Future advice',filters:{category:'FUTURE_ADVICE'},action:'Review advice opportunities'},
];

export const GROWTH_ATTENTION_POPULATIONS: readonly GrowthPopulation[] = [
  {key:'attention_complaints',label:'Relationship recovery comes first',filters:{signal:'UNRESOLVED_COMPLAINT'},action:'Review customer recovery',urgency:'high',customerOnly:true},
  {key:'attention_overdue_paid',label:'Overdue paid-service needs',filters:{category:'SERVICE',subtype:'PAID',timing:'OVERDUE'},action:'Review overdue service',urgency:'high'},
  {key:'attention_contract_recovery',label:'Contract recovery needs attention',filters:{category:'CONTRACT',subtype:'RECOVERY'},any:[{timing:'DUE'},{timing:'OVERDUE'}],action:'Review contract recovery',urgency:'high'},
  {key:'attention_advice',label:'Deferred advice ready for reassessment',filters:{category:'FUTURE_ADVICE'},any:[{timing:'DUE'},{timing:'OVERDUE'},{timing:'EVENT_READY'}],action:'Review deferred advice',urgency:'medium'},
];

export const GROWTH_POPULATIONS = [...GROWTH_POTENTIAL_POPULATIONS, ...GROWTH_ATTENTION_POPULATIONS];
