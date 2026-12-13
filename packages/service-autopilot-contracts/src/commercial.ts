import type { Scope, Verification, Channel, Timing, Lifecycle, Entitlement, Opportunity, OpportunityRow, VehicleContext, Permission } from './crm.js';

export type CommercialCategory = 'SERVICE' | 'CONTRACT' | 'FUTURE_ADVICE';
export type CommercialTiming = Timing | 'EVENT_READY';
export interface VersionedRecord { id: string; recordVersion: number; sourceVersion: string }
export interface CoverageComponent { family: string; effect: 'coverage' | 'discount'; equivalence: 'equivalent' | 'partial'; scope: string; quantityLimit: number | null; valueLimitPaise: number | null }
export interface ContractProduct {
  id: string; version: number; code: string; name: string; category: 'RSA' | 'EW' | 'AMC'; coverageFamily: string;
  oemId: string; modelIds: string[]; variantIds: string[]; ageAnchor: 'purchase'; minAgeDays: number; maxAgeDays: number;
  minKm: number | null; maxKm: number | null; purchaseWindowDays: number; tenureDays: number;
  components: CoverageComponent[]; renewalEnabled: boolean; renewalDays: number; recoveryEnabled: boolean; recoveryDays: number; transferable: boolean;
  compliance: 'none' | 'verified_maintenance' | 'unsupported'; maxMaintenanceAgeDays: number | null; unsupportedRules: string[];
  pricePaise: number | null; contributionPaise: number | null; currency: 'INR'; priceBasis: string | null; priceVerification: Verification;
  effectiveFrom: string; effectiveTo: string | null; sourceReference: string; status: 'active' | 'draft' | 'retired';
}
export interface CustomerContract extends Scope, VersionedRecord {
  externalReference: string | null; contractNumber: string; customerId: string; vehicleId: string; productId: string; productVersion: number;
  activatedOn: string | null; activationVerification: Verification; activationEvidence: string | null;
  validFrom: string; validThrough: string; status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'PENDING'; components: CoverageComponent[];
  remainingBenefits: number | null; cancelledOn: string | null; cancellationVerification: Verification; cancellationEvidence: string | null;
  transferredToCustomerId: string | null; transferDate: string | null; transferVerification: Verification; transferEvidence: string | null;
  transactionReference: string | null; amountPaise: number | null; contributionPaise: number | null; currency: 'INR';
  replacesContractId: string | null; verification: Verification; sourceReference: string; recordedAt: string;
}
export interface CoverageCheck extends Scope, VersionedRecord { vehicleId: string; family: string; checkedOn: string; result: 'none' | 'known' | 'unknown' | 'conflict'; verification: Verification; sourceReference: string }
export interface Part extends VersionedRecord { code: string; number: string; name: string; modelIds: string[]; variantIds: string[]; compatibilityVerification: Verification; currentPricePaise: number | null; priceVerification: Verification; currency: 'INR'; updatedAt: string }
export interface Stock extends Scope, VersionedRecord { partId: string; physical: number; reserved: number; unusable: number; authoritativeAvailable: number | null; available: number; verification: Verification; updatedAt: string }
export interface FutureAdvice extends Scope, VersionedRecord {
  externalReference: string | null; customerId: string; vehicleId: string; sourceHistoryId: string | null; advisorId: string; recordedAt: string;
  component: string; recommendation: string; action: 'INSPECT' | 'REASSESS' | 'ADVISED_WORK'; severity: 'low' | 'medium' | 'high' | 'safety' | 'unknown';
  partId: string | null; quantity: number | null; deferralReason: 'parts_unavailable' | 'cost' | 'customer_choice' | 'other' | 'none';
  customerDecision: 'pending' | 'deferred' | 'accepted' | 'declined_permanent'; comments: string; reviewDate: string | null; reviewKm: number | null; triggerOperator: 'OR' | 'AND';
  historicalPartsPaise: number | null; historicalLaborPaise: number | null; historicalTotalPaise: number | null; estimateDate: string | null;
  reassessmentRequired: boolean; reassessmentStatus: 'pending' | 'verified' | 'customer_statement' | 'failed'; reassessedAt: string | null;
  reassessmentVerification: Verification; reassessmentCustomerId: string | null; reassessmentEvidence: string | null; assessedSeverity: 'low' | 'medium' | 'high' | 'safety' | 'unknown' | null;
  quotationPaise: number | null; quotationContributionPaise: number | null; quotationReference: string | null; quotationVerification: Verification; quotationValidThrough: string | null;
  fulfilmentStatus: 'OPEN' | 'COMPLETED' | 'CANCELLED'; completionHistoryId: string | null; completionComponent: string | null; fulfilmentVerification: Verification; completionEvidence: string | null;
  verification: Verification; sourceReference: string;
}
export interface Complaint extends Scope, VersionedRecord { customerId: string; vehicleId: string | null; category: string; description: string; severity: 'low' | 'medium' | 'high' | 'safety' | 'unknown'; raisedOn: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; responsibleEmployeeId: string; resolutionTarget: string | null; resolvedOn: string | null; resolutionVerification: Verification; resolutionEvidence: string | null; verification: Verification; sourceReference: string }
export interface AdviceRule { id: string; version: number; reminderDays: number; reminderKm: number; staleDays: number; odometerFreshnessDays: number; stockFreshnessDays: number; reassessmentRequired: boolean }
export interface RelationshipRule { id: string; version: number; inactiveAfterDays: number }
export interface CommercialContext { vehicle: VehicleContext; products: ContractProduct[]; contracts: CustomerContract[]; coverageChecks: CoverageCheck[]; advice: FutureAdvice[];
  parts: Part[]; stock: Stock[]; complaints: Complaint[]; adviceRule: AdviceRule; relationshipRule: RelationshipRule }
export interface NonServiceOpportunity extends Scope {
  id: string; opportunityType: 'CONTRACT' | 'FUTURE_ADVICE'; subtype: 'NEW_ENROLMENT' | 'RENEWAL' | 'RECOVERY' | 'REASSESSMENT';
  customerId: string; vehicleId: string; ownershipId: string; cycleKey: string; sourceType: 'CONTRACT_PRODUCT' | 'CUSTOMER_CONTRACT' | 'FUTURE_ADVICE'; sourceId: string;
  policyId: null; policyVersion: null; productId: string | null; productVersion: number | null; ruleId: string; ruleVersion: number; coverageFamily: string | null;
  dueDate: string | null; dueKm: number | null; timing: CommercialTiming; entitlement: Entitlement; eligibility: 'ELIGIBLE' | 'REVIEW_REQUIRED' | 'INELIGIBLE';
  communication: 'ALLOWED' | 'DENIED' | 'UNKNOWN'; allowedChannels: Channel[]; engagementPurpose: Permission['purpose']; lifecycle: Lifecycle; actionClass: 'ENROLMENT' | 'RENEWAL' | 'RECOVERY' | 'REASSESSMENT' | 'INTERNAL_ESCALATION' | 'EVIDENCE_REVIEW' | 'MONITOR' | 'SUPPRESSED';
  title: string; priorityReason: string; evidence: string[]; missingInformation: string[]; suppressionReasons: string[];
  estimatedValuePaise: number | null; contributionPaise: number | null; valueBasis: string | null; assignedCreId: string | null;
  current: boolean; createdAt: string; evaluatedAt: string; updatedAt: string; businessDate: string; recordVersion: number;
}
export type UnifiedOpportunity = Opportunity | NonServiceOpportunity;
export type UnifiedOpportunityRow = OpportunityRow | (NonServiceOpportunity & { registration: string | null; modelName: string; customerName: string });
export interface RelationshipSignal extends Scope { id: string; customerId: string; vehicleId: string | null;
  code: 'TECHNICAL_ESCALATION' | 'UNRESOLVED_COMPLAINT' | 'REPEATED_COMPLAINTS' | 'LAPSED_SERVICE' | 'FIRST_FREE_STAGE' | 'FREE_TO_PAID' | 'CONTACT_RESTRICTION' | 'MULTIPLE_OPPORTUNITIES' | 'NO_SHOW' | 'CONTACT_FATIGUE' | 'CALLBACK_HOLD';
  sourceId: string; reason: string; evidence: string[]; current: boolean; businessDate: string; updatedAt: string }
export interface CustomerOpportunitySummary extends Scope { customerId: string; customerName: string; assignedCreId: string | null; vehicleIds: string[]; opportunityIds: string[];
  eligibleCounts: Record<CommercialCategory, number>; suppressed: number; review: number; monitoring: number; knownValuePaise: number; unknownValueCount: number;
  signals: RelationshipSignal[]; priorityBand: 1 | 2 | 3 | 4 | 5 | 6 | null; objective: 'INTERNAL_TECHNICAL_ESCALATION' | 'DUE_COMMITMENT' | 'COMPLAINT_RECOVERY' | 'TIME_SENSITIVE_REQUIREMENT' | 'CONSOLIDATED_COMMERCIAL_ENGAGEMENT' | 'ADVANCE_REMINDER' | 'INTERNAL_REVIEW' | 'MONITOR';
  outreachAllowed: boolean; contactRestrictions: string[]; priorityEvidence: string[]; businessDate: string; updatedAt: string }
// P04 can supply real verified commitments here; P02 creates no tasks, callbacks, no-shows or fatigue events.
export interface OperationalRelationshipExtension { verifiedDueCommitments: { id: string; customerId: string; dueOn: string; evidence: string }[];
  futureCallbackIds?: string[]; noShows?: { id: string; vehicleId: string }[]; fatigueInteractionIds?: string[] }
export interface CommercialCustomerDetail { contracts: CustomerContract[]; advice: FutureAdvice[]; parts: Part[]; stock: Stock[]; complaints: Complaint[]; summary: CustomerOpportunitySummary | null }
