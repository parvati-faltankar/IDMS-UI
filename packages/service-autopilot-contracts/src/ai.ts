import type { Channel, Scope } from './crm.js';
import type { BusinessQuery } from './businessQuery.js';
import type { GrowthAssistantContext, GrowthAssistantResult } from './growth.js';
import { isGrowthAssistantResult } from './growthGuards.js';
import type { ReviewedOutcome, EngagementPurpose, ContactClassification } from './engagement.js';
export type AiMode = 'planning' | 'interpretation' | 'business';
export type AiLanguage = 'English' | 'Hindi' | 'Marathi';
export interface AiRequest extends Scope { mode: AiMode; actorId: string; customerId: string | null; vehicleId: string | null;
  opportunityIds: string[]; objective: string; channel: Channel; purpose: EngagementPurpose; language: AiLanguage;
  response: string; question: string; recentContext: string[]; classification:ContactClassification; businessScope?:'selected_cre'|'outlet'; growthContext?:GrowthAssistantContext }
export interface AgentProviderStatus { provider: 'anthropic'; state: 'unavailable' | 'configured' | 'verified' | 'test'; model: string | null;
  reason: string; liveToolUseVerified: boolean; maxToolCalls: number; timeoutMs: number }
export interface AiEvidence { id: string; recordId: string; version: string | number; kind: string; facts: Record<string, string | number | boolean | null> }
export interface AiTrace { callId: string; name: string; argumentsSummary: string; resultSummary: string; durationMs: number;
  evidenceIds: string[]; outcome: 'ok' | 'rejected' | 'error' }
export interface AiPolicy { ownershipVerified: boolean; contactAllowed: boolean; allowedChannels: Channel[]; internalOnly: boolean;
  reasons: string[]; eligibleOpportunityIds: string[]; suppressed: { opportunityId: string; reasons: string[] }[];
  sourceFingerprint: string | null; operationalNow: string; objective: string }
export interface AiDispositionProposal { opportunityId: string; outcome: ReviewedOutcome; responseExcerpt: string; uncertainty: string }
export interface AiCallbackProposal { dueAt: string; opportunityIds: string[]; responseExcerpt: string }
export interface AiAppointmentProposal { slotId: string; serviceType: 'FREE' | 'PAID' | 'INSPECTION' | 'RECOVERY'; responseExcerpt: string }
export interface AiModelOutput { responseLanguage?:'English'|'Hindi'|'Marathi'|'Hinglish'|'Marathi-English'; conversationalAction?:{kind:'none'|'opportunities'|'customers'|'growth'|'calendar'|'export';queryIndex:number}; objective: string; reason: string; selectedOpportunityIds: string[];
  recommendations: { action: 'internal_review' | 'ask_customer' | 'discuss' | 'review_booking' | 'honor_callback'; opportunityId: string | null; explanation: string; evidenceIds: string[] }[];
  citations: string[]; factReferences: { evidenceId: string; field: string }[]; missingInformation: string[]; warnings: string[];
  communicationDraft: string; answer: string; dispositions: AiDispositionProposal[]; callback: AiCallbackProposal | null;
  appointment: AiAppointmentProposal | null; suggestedSlotIds: string[]; unresolved: string[] }
export interface AiProposal { id: string; runId: string; mode: AiMode; customerId: string | null; vehicleId: string | null; actorId: string;
  opportunityIds: string[]; createdAt: string; expiresAt: string; sourceFingerprint: string | null; sourceVersions: Record<string, string | number>;
  responseFingerprint:string|null;
  output: AiModelOutput; communicationDraft: string; answer: string; facts: { label: string; value: string }[];
  slots: { id: string; date: string; startsAt: string; remaining: number; recordVersion: number }[];
  links: { label: string; to: string }[]; queryResults: { query: BusinessQuery; totals: Record<string, number | string>; resolvedRange: unknown; limitations: string[] }[];
  evidence: AiEvidence[]; humanConfirmationRequired: true; growthResult?:GrowthAssistantResult }
export interface AiRunResult { runId: string; status: 'completed' | 'fallback' | 'cancelled'; provider: AgentProviderStatus;
  mode: AiMode; policy: AiPolicy | null; proposal: AiProposal | null; trace: AiTrace[]; durationMs: number;
  usage: { inputTokens: number; outputTokens: number }; rounds: number; toolCalls: number; errorCode: string | null; message: string }
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const strings=(v:unknown)=>Array.isArray(v)&&v.every(s=>typeof s==='string');
const count=(v:unknown)=>Number.isSafeInteger(v)&&Number(v)>=0;
export const isAiProposal=(v:unknown):v is AiProposal=>object(v)&&typeof v.id==='string'&&typeof v.runId==='string'&&typeof v.expiresAt==='string'&&Number.isFinite(Date.parse(v.expiresAt))&&v.humanConfirmationRequired===true
 &&object(v.output)&&['objective','reason','communicationDraft','answer'].every(k=>typeof (v.output as Record<string,unknown>)[k]==='string')
 &&['selectedOpportunityIds','citations','missingInformation','warnings','unresolved','suggestedSlotIds'].every(k=>strings((v.output as Record<string,unknown>)[k]))
 &&['recommendations','dispositions','factReferences'].every(k=>Array.isArray((v.output as Record<string,unknown>)[k]))
 &&Array.isArray(v.evidence)&&v.evidence.every(e=>object(e)&&typeof e.id==='string'&&object(e.facts))&&object(v.sourceVersions)
 &&Array.isArray(v.slots)&&v.slots.every(s=>object(s)&&typeof s.id==='string'&&typeof s.date==='string'&&typeof s.startsAt==='string'&&count(s.remaining)&&count(s.recordVersion))
 &&Array.isArray(v.facts)&&v.facts.every(f=>object(f)&&typeof f.label==='string'&&typeof f.value==='string')&&Array.isArray(v.queryResults)&&v.queryResults.every(q=>object(q)&&object(q.query)&&object(q.totals)&&strings(q.limitations))
 &&Array.isArray(v.links)&&v.links.every(l=>object(l)&&typeof l.label==='string'&&typeof l.to==='string'&&/^\/service-autopilot\/(?:opportunities|customers(?:\/[A-Za-z0-9_.:-]+)?|calendar)(?:\?.*)?$/.test(l.to))&&typeof v.communicationDraft==='string'&&v.communicationDraft.length<=3000&&typeof v.answer==='string'
 &&(v.growthResult===undefined||isGrowthAssistantResult(v.growthResult));
export const isAgentProviderStatus=(v:unknown):v is AgentProviderStatus=>object(v)&&v.provider==='anthropic'&&['unavailable','configured','verified','test'].includes(String(v.state))&&(v.model===null||typeof v.model==='string')&&typeof v.reason==='string'&&typeof v.liveToolUseVerified==='boolean'&&Number.isInteger(v.maxToolCalls)&&Number.isInteger(v.timeoutMs);
export const isAiRunResult=(v:unknown):v is AiRunResult=>object(v)&&typeof v.runId==='string'&&['completed','fallback','cancelled'].includes(String(v.status))&&isAgentProviderStatus(v.provider)&&Array.isArray(v.trace)&&v.trace.every(t=>object(t)&&typeof t.callId==='string'&&typeof t.name==='string'&&typeof t.argumentsSummary==='string'&&typeof t.resultSummary==='string'&&count(t.durationMs)&&strings(t.evidenceIds))&&object(v.usage)&&count(v.usage.inputTokens)&&count(v.usage.outputTokens)&&count(v.durationMs)&&count(v.toolCalls)&&Number(v.toolCalls)<=8&&count(v.rounds)&&Number(v.rounds)<=6
 &&(v.proposal===null||isAiProposal(v.proposal));
