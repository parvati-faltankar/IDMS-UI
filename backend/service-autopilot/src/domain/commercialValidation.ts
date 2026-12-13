import { z } from 'zod';
import type * as C from '@service-autopilot/contracts';
import { id, date, verification, opportunitySchema } from './validation.js';

const text = z.string().trim().min(1).max(2000); const nullableText = text.nullable().default(null); const nullableId = id.nullable().default(null);
const timestamp = z.iso.datetime({ offset: true }).transform((value) => new Date(value).toISOString());
const nullableDate = date.nullable().default(null); const nullableTime = timestamp.nullable().default(null);
const amount = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable().default(null);
const quantity = z.number().int().nonnegative().max(1_000_000); const nullableQty = quantity.nullable().default(null);
const scope = { dealerId: id, outletId: id }; const versioned = { id, recordVersion: z.number().int().positive(), sourceVersion: text };
const severity = z.enum(['low', 'medium', 'high', 'safety', 'unknown']);
const component = z.strictObject({ family: id, effect: z.enum(['coverage', 'discount']), equivalence: z.enum(['equivalent', 'partial']), scope: text, quantityLimit: nullableQty, valueLimitPaise: amount });
export const productSchema: z.ZodType<C.ContractProduct> = z.strictObject({ id, version: z.number().int().positive(), code: text, name: text, category: z.enum(['RSA', 'EW', 'AMC']), coverageFamily: id,
  oemId: id, modelIds: z.array(id).max(100), variantIds: z.array(id).max(100), ageAnchor: z.literal('purchase'), minAgeDays: quantity, maxAgeDays: quantity,
  minKm: nullableQty, maxKm: nullableQty, purchaseWindowDays: quantity, tenureDays: z.number().int().positive(), components: z.array(component).min(1).max(20),
  renewalEnabled: z.boolean(), renewalDays: quantity, recoveryEnabled: z.boolean(), recoveryDays: quantity, transferable: z.boolean(),
  compliance: z.enum(['none', 'verified_maintenance', 'unsupported']), maxMaintenanceAgeDays: nullableQty, unsupportedRules: z.array(text).max(20),
  pricePaise: amount, contributionPaise: amount, currency: z.literal('INR'), priceBasis: nullableText, priceVerification: verification,
  effectiveFrom: date, effectiveTo: nullableDate, sourceReference: text, status: z.enum(['active', 'draft', 'retired']),
}).superRefine((value, ctx) => {
  if (value.minAgeDays > value.maxAgeDays || (value.minKm !== null && value.maxKm !== null && value.minKm > value.maxKm) || (value.effectiveTo && value.effectiveTo <= value.effectiveFrom)) ctx.addIssue({ code: 'custom', message: 'Contradictory eligibility/effective interval' });
  if (value.pricePaise !== null && value.priceVerification === 'verified' && !value.priceBasis) ctx.addIssue({ code: 'custom', message: 'Verified price requires a basis' });
  if (value.compliance === 'verified_maintenance' && value.maxMaintenanceAgeDays === null) ctx.addIssue({ code: 'custom', message: 'Maintenance prerequisite requires its age limit' });
});
export const contractSchema: z.ZodType<C.CustomerContract> = z.strictObject({ ...versioned, ...scope, externalReference: nullableText, contractNumber: text, customerId: id, vehicleId: id, productId: id, productVersion: z.number().int().positive(),
  activatedOn: nullableDate, activationVerification: verification, activationEvidence: nullableText, validFrom: date, validThrough: date, status: z.enum(['ACTIVE', 'EXPIRED', 'CANCELLED', 'PENDING']), components: z.array(component).min(1).max(20),
  remainingBenefits: nullableQty, cancelledOn: nullableDate, cancellationVerification: verification, cancellationEvidence: nullableText,
  transferredToCustomerId: nullableId, transferDate: nullableDate, transferVerification: verification, transferEvidence: nullableText,
  transactionReference: nullableText, amountPaise: amount, contributionPaise: amount, currency: z.literal('INR'), replacesContractId: nullableId,
  verification, sourceReference: text, recordedAt: timestamp,
}).refine((value) => value.validFrom <= value.validThrough, 'Coverage expiry is inclusive and cannot precede start');
export const coverageCheckSchema: z.ZodType<C.CoverageCheck> = z.strictObject({ ...versioned, ...scope, vehicleId: id, family: id, checkedOn: date, result: z.enum(['none', 'known', 'unknown', 'conflict']), verification, sourceReference: text });
export const partSchema: z.ZodType<C.Part> = z.strictObject({ ...versioned, code: text, number: text, name: text, modelIds: z.array(id).max(100), variantIds: z.array(id).max(100), compatibilityVerification: verification, currentPricePaise: amount, priceVerification: verification, currency: z.literal('INR'), updatedAt: timestamp });
export const stockSchema: z.ZodType<C.Stock> = z.strictObject({ ...versioned, ...scope, partId: id, physical: quantity, reserved: quantity, unusable: quantity, authoritativeAvailable: nullableQty, available: quantity, verification, updatedAt: timestamp })
  .refine((value) => value.reserved + value.unusable <= value.physical && value.available === (value.authoritativeAvailable ?? value.physical - value.reserved - value.unusable) && value.available <= value.physical - value.reserved - value.unusable,
    'Usable available quantity must be coherent; authoritative available is already net and is never reduced twice');
export const adviceSchema: z.ZodType<C.FutureAdvice> = z.strictObject({ ...versioned, ...scope, externalReference: nullableText, customerId: id, vehicleId: id, sourceHistoryId: nullableId, advisorId: id, recordedAt: timestamp,
  component: text, recommendation: text, action: z.enum(['INSPECT', 'REASSESS', 'ADVISED_WORK']), severity, partId: nullableId, quantity: nullableQty,
  deferralReason: z.enum(['parts_unavailable', 'cost', 'customer_choice', 'other', 'none']), customerDecision: z.enum(['pending', 'deferred', 'accepted', 'declined_permanent']), comments: z.string().max(4000),
  reviewDate: nullableDate, reviewKm: nullableQty, triggerOperator: z.enum(['OR', 'AND']), historicalPartsPaise: amount, historicalLaborPaise: amount, historicalTotalPaise: amount, estimateDate: nullableDate,
  reassessmentRequired: z.boolean(), reassessmentStatus: z.enum(['pending', 'verified', 'customer_statement', 'failed']), reassessedAt: nullableTime, reassessmentVerification: verification, reassessmentCustomerId: nullableId, reassessmentEvidence: nullableText, assessedSeverity: severity.nullable().default(null),
  quotationPaise: amount, quotationContributionPaise: amount, quotationReference: nullableText, quotationVerification: verification, quotationValidThrough: nullableDate,
  fulfilmentStatus: z.enum(['OPEN', 'COMPLETED', 'CANCELLED']), completionHistoryId: nullableId, completionComponent: nullableText, fulfilmentVerification: verification, completionEvidence: nullableText,
  verification, sourceReference: text,
}).refine((value) => value.partId === null ? value.quantity === null : value.quantity !== null && value.quantity > 0, 'A required part needs a positive quantity');
export const complaintSchema: z.ZodType<C.Complaint> = z.strictObject({ ...versioned, ...scope, customerId: id, vehicleId: nullableId, category: text, description: text, severity, raisedOn: date,
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']), responsibleEmployeeId: id, resolutionTarget: nullableDate, resolvedOn: nullableDate, resolutionVerification: verification, resolutionEvidence: nullableText, verification, sourceReference: text });
export const adviceRuleSchema: z.ZodType<C.AdviceRule> = z.strictObject({ id, version: z.number().int().positive(), reminderDays: quantity, reminderKm: quantity, staleDays: quantity, odometerFreshnessDays: quantity, stockFreshnessDays: quantity, reassessmentRequired: z.boolean() });
export const relationshipRuleSchema: z.ZodType<C.RelationshipRule> = z.strictObject({ id, version: z.number().int().positive(), inactiveAfterDays: quantity });
export const nonServiceSchema: z.ZodType<C.NonServiceOpportunity> = z.strictObject({ id, ...scope, opportunityType: z.enum(['CONTRACT', 'FUTURE_ADVICE']), subtype: z.enum(['NEW_ENROLMENT', 'RENEWAL', 'RECOVERY', 'REASSESSMENT']),
  customerId: id, vehicleId: id, ownershipId: id, cycleKey: text, sourceType: z.enum(['CONTRACT_PRODUCT', 'CUSTOMER_CONTRACT', 'FUTURE_ADVICE']), sourceId: id,
  policyId: z.null(), policyVersion: z.null(), productId: nullableId, productVersion: z.number().int().positive().nullable(), ruleId: id, ruleVersion: z.number().int().positive(), coverageFamily: nullableText,
  dueDate: nullableDate, dueKm: nullableQty, timing: z.enum(['OVERDUE', 'DUE', 'UPCOMING', 'NOT_DUE', 'UNKNOWN', 'EVENT_READY']), entitlement: z.literal('NOT_APPLICABLE'), eligibility: z.enum(['ELIGIBLE', 'REVIEW_REQUIRED', 'INELIGIBLE']),
  communication: z.enum(['ALLOWED', 'DENIED', 'UNKNOWN']), allowedChannels: z.array(z.enum(['call', 'sms', 'whatsapp', 'email', 'ivr', 'in_person'])), engagementPurpose: z.enum(['service', 'promotion', 'recovery', 'callback']),
  lifecycle: z.enum(['OPEN', 'MONITORING', 'REVIEW', 'SUPPRESSED', 'IN_PROGRESS', 'DEFERRED', 'DECLINED', 'COMPLETED', 'SUPERSEDED', 'TERMINATED']), actionClass: z.enum(['ENROLMENT', 'RENEWAL', 'RECOVERY', 'REASSESSMENT', 'INTERNAL_ESCALATION', 'EVIDENCE_REVIEW', 'MONITOR', 'SUPPRESSED']),
  title: text, priorityReason: text, evidence: z.array(text), missingInformation: z.array(text), suppressionReasons: z.array(text), estimatedValuePaise: amount, contributionPaise: amount, valueBasis: nullableText, assignedCreId: nullableId,
  current: z.boolean(), createdAt: timestamp, evaluatedAt: timestamp, updatedAt: timestamp, businessDate: date, recordVersion: z.number().int().positive(),
});
export const unifiedOpportunitySchema: z.ZodType<C.UnifiedOpportunity> = z.union([opportunitySchema, nonServiceSchema]);
export const signalSchema: z.ZodType<C.RelationshipSignal> = z.strictObject({ id, ...scope, customerId: id, vehicleId: nullableId,
  code: z.enum(['TECHNICAL_ESCALATION', 'UNRESOLVED_COMPLAINT', 'REPEATED_COMPLAINTS', 'LAPSED_SERVICE', 'FIRST_FREE_STAGE', 'FREE_TO_PAID', 'CONTACT_RESTRICTION', 'MULTIPLE_OPPORTUNITIES', 'NO_SHOW', 'CONTACT_FATIGUE', 'CALLBACK_HOLD']), sourceId: id, reason: text, evidence: z.array(text), current: z.boolean(), businessDate: date, updatedAt: timestamp });
export const summarySchema: z.ZodType<C.CustomerOpportunitySummary> = z.strictObject({ ...scope, customerId: id, customerName: text, assignedCreId: nullableId, vehicleIds: z.array(id), opportunityIds: z.array(id),
  eligibleCounts: z.strictObject({ SERVICE: quantity, CONTRACT: quantity, FUTURE_ADVICE: quantity }), suppressed: quantity, review: quantity, monitoring: quantity, knownValuePaise: z.number().int().nonnegative(), unknownValueCount: quantity,
  signals: z.array(signalSchema), priorityBand: z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(4),z.literal(5),z.literal(6)]).nullable(),
  objective: z.enum(['INTERNAL_TECHNICAL_ESCALATION','DUE_COMMITMENT','COMPLAINT_RECOVERY','TIME_SENSITIVE_REQUIREMENT','CONSOLIDATED_COMMERCIAL_ENGAGEMENT','ADVANCE_REMINDER','INTERNAL_REVIEW','MONITOR']),
  outreachAllowed: z.boolean(), contactRestrictions: z.array(text), priorityEvidence: z.array(text), businessDate: date, updatedAt: timestamp });
