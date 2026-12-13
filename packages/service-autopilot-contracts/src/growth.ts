import type { Scope } from './crm.js';
import type { CommercialCategory, CustomerOpportunitySummary } from './commercial.js';
import type { AgentProviderStatus, AiTrace, AiEvidence } from './ai.js';
export interface GrowthFilter { from: string; to: string; creId?: string; category?: CommercialCategory }
export interface GrowthAssistantContext { filter: GrowthFilter; populationKey?: string }
export type GrowthAssistantResult = Pick<GrowthDashboard,'filter'|'businessDate'|'queriedAt'|'evaluatedAt'|'fingerprint'|'sections'|'limitations'>;
export interface VerifiedConversion extends Scope {
 id: string; opportunityId: string; customerId: string; vehicleId: string; ownershipId: string;
 category: CommercialCategory; subtype: string; sourceEventId: string; sourceSystem: string;
 sourceEntityId: string; sourceVersion: number; transactionReference: string; fulfilledAt: string;
 verificationStatus: 'VERIFIED'|'REVERSED'; revenuePaise: number|null; contributionPaise: number|null;
 currency: 'INR'; evidence: string; recordVersion: number; createdAt: string; updatedAt: string; assignedCreId: string|null;
}
export interface GrowthSection { key: string; label: string; basis: 'snapshot'|'period'|'cohort'; metrics: Record<string, number|null>; definition: string; drilldown: string }
export interface GrowthDashboard { filter: GrowthFilter; businessDate: string; queriedAt: string; evaluatedAt: string|null; fingerprint: string; sections: GrowthSection[]; limitations: string[]; conversions: VerifiedConversion[] }
export interface TodayWorkspace { businessDate: string; operationalNow: string; queriedAt: string; evaluatedAt: string|null; actorId: string; counts: Record<string,number>; customers: CustomerOpportunitySummary[]; limitations: string[] }
export interface GrowthInsight { title: string; condition: string; metrics: {evidenceId:string;field:string;value:string|number|boolean|null}[]; dateRange: {from:string;to:string}; evidenceIds: string[]; implication: string; recommendedAction: string; priority: 'high'|'medium'|'low'; limitations: string[]; drilldown: string }
export interface GrowthInvestigation { id: string; status: 'completed'|'unavailable'; provider: AgentProviderStatus; generatedAt: string; fingerprint: string; trace: AiTrace[]; evidence: AiEvidence[]; insights: GrowthInsight[]; message: string; usage: {inputTokens:number;outputTokens:number} }
