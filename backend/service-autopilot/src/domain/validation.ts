import { z } from 'zod';
import type * as C from '@service-autopilot/contracts';

export class DomainError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly issues?: { path: string; message: string }[]) { super(message); }
}
export function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new DomainError(400, 'VALIDATION_ERROR', 'Invalid request.', result.error.issues.map((item) => ({ path: item.path.join('.'), message: item.message })));
  return result.data;
}
export const id = z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9_.:-]+$/);
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, 'Invalid calendar date');
const timestamp = z.iso.datetime({ offset: true }).transform((value) => new Date(value).toISOString());
const text = z.string().trim().min(1).max(500);
const nullableText = z.string().trim().min(1).max(500).nullable().default(null);
const nullableId = id.nullable().default(null);
const nullableDate = date.nullable().default(null);
const km = z.number().int().nonnegative().max(10_000_000);
const nullableKm = km.nullable().default(null);
const paise = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable().default(null);
export const verification = z.enum(['verified', 'unverified', 'review']);
const channel = z.enum(['call', 'sms', 'whatsapp', 'email', 'ivr', 'in_person']);
const scope = { dealerId: id, outletId: id };
const dates = { createdAt: timestamp, updatedAt: timestamp };

const organizationObject = z.strictObject({ id, code: text, name: text, timezone: z.literal('Asia/Kolkata'), status: z.enum(['active', 'inactive']), phone: nullableText, email: z.email().nullable().default(null) });
export const organizationSchema: z.ZodType<C.Organization> = organizationObject;
export const outletSchema: z.ZodType<C.Outlet> = organizationObject.extend({ dealerId: id });
export const employeeSchema: z.ZodType<C.Employee> = z.strictObject({ id, ...scope, code: text, name: text, role: text, active: z.boolean() });
const purpose = z.enum(['service', 'promotion', 'recovery', 'callback']);
export const permissionSchema: z.ZodType<C.Permission> = z.strictObject({ id, customerId: id, contactId: nullableId, channel,
  purpose, permission: z.enum(['allowed', 'denied', 'unknown']), source: text, recordedAt: timestamp });
const relationSchema = z.strictObject({ name: z.string().trim().min(1).max(100), relation: z.enum(['family', 'driver', 'other']),
  label: z.string().trim().min(1).max(100), mobile: z.string().trim().min(1).max(50).nullable() });
const feedbackSchema = z.strictObject({ date, score: z.number().int().min(0).max(10), jobCardNumber: z.string().trim().min(1).max(100).nullable() });
export const personalSchema: z.ZodType<C.CustomerPersonal> = z.strictObject({ gender: z.enum(['female', 'male', 'other']).nullable(), dateOfBirth: date.nullable(),
  maritalStatus: z.enum(['single', 'married', 'other']).nullable(), anniversaryDate: date.nullable(),
  relations: z.array(relationSchema).max(10), feedback: z.array(feedbackSchema).max(20) });
export const doNotDisturbReason = z.enum(['asked_not_to_call', 'sold_vehicle', 'wrong_number', 'moved_away', 'complaint_escalation', 'other']);
const remark = z.string().trim().max(500);
const preferenceEntry = { doNotDisturb: z.boolean(), reason: doNotDisturbReason.nullable(), remark, recordedBy: id, recordedAt: timestamp };
export const contactPreferenceSchema: z.ZodType<C.ContactPreference> = z.strictObject({ ...preferenceEntry,
  previousPermissions: z.array(permissionSchema).max(100), history: z.array(z.strictObject(preferenceEntry)).max(20) });
export const doNotDisturbSchema: z.ZodType<C.DoNotDisturbInput> = z.strictObject({ enabled: z.boolean(), actorId: id, reason: doNotDisturbReason.nullable().default(null), remark: remark.default('') })
  .superRefine((value, context) => {
    if (value.enabled && value.reason === null) context.addIssue({ code: 'custom', path: ['reason'], message: 'A reason is required to turn on Do-not-disturb' });
    if (value.reason === 'other' && value.remark.length === 0) context.addIssue({ code: 'custom', path: ['remark'], message: 'A remark is required when the reason is Other' });
  });
export const customerSchema: z.ZodType<C.Customer> = z.strictObject({
  id, ...scope, externalReference: nullableText, type: z.enum(['individual', 'business']), firstName: z.string().trim().max(100),
  middleName: nullableText, lastName: nullableText, organizationName: nullableText, displayName: text,
  preferredLanguage: text, assignedCreId: nullableId, status: z.enum(['active', 'inactive', 'review']),
  sourceSystem: text, sourceVersion: text, ...dates, preferredChannel: channel.nullable().default(null),
  preferredContactTime: nullableText, preferredServicePeriod: nullableText,
  personal: personalSchema.nullable().optional(), contactPreference: contactPreferenceSchema.nullable().optional(),
}).refine((value) => value.type === 'individual' ? value.firstName.length > 0 : !!value.organizationName, 'Individual name or business organization is required');
export const contactSchema: z.ZodType<C.Contact> = z.strictObject({ id, customerId: id, type: text, mobile: nullableText, alternateMobile: nullableText,
  email: z.email().nullable().default(null), telephone: nullableText, primary: z.boolean(), verification, active: z.boolean() });
export const addressSchema: z.ZodType<C.Address> = z.strictObject({ id, customerId: id, type: text, line1: text, line2: nullableText, landmark: nullableText,
  locality: nullableText, city: text, district: nullableText, state: text, pinCode: text, country: text, preferredPickup: z.boolean(), verification });
export const profileSchema: z.ZodType<C.CustomerProfile> = z.strictObject({ customer: customerSchema,
  contacts: z.array(contactSchema).max(20), addresses: z.array(addressSchema).max(20), permissions: z.array(permissionSchema).max(100) });
const catalog = { id, code: text, name: text, category: text, powertrain: text, active: z.boolean(), effectiveFrom: date, effectiveTo: nullableDate };
export const oemSchema: z.ZodType<C.CatalogItem> = z.strictObject(catalog);
export const modelSchema: z.ZodType<C.Model> = z.strictObject({ ...catalog, oemId: id });
export const variantSchema: z.ZodType<C.Variant> = z.strictObject({ ...catalog, oemId: id, modelId: id });
const recallPartSchema = z.strictObject({ name: text, partNumber: text, qty: z.number().int().positive().max(1000), action: z.enum(['replace', 'inspect', 'repair']) });
const recallLabourSchema = z.strictObject({ name: text, code: text, hours: z.number().nonnegative().max(1000) });
export const recallSchema: z.ZodType<C.VehicleRecall> = z.strictObject({ id, code: text, name: text, severity: z.enum(['safety-critical', 'compliance']), issuedOn: date,
  description: z.string().trim().min(1).max(2000), status: z.enum(['open', 'completed', 'declined']), parts: z.array(recallPartSchema).max(30), labour: z.array(recallLabourSchema).max(30) });
export const softwareUpdateSchema: z.ZodType<C.VehicleSoftwareUpdate> = z.strictObject({ id, ecuType: text, currentVersion: text, nextVersion: text,
  description: z.string().trim().min(1).max(2000), status: z.enum(['pending', 'done']) });
export const vehicleSchema: z.ZodType<C.Vehicle> = z.strictObject({ id, ...scope, externalReference: nullableText, registration: nullableText,
  chassis: text, engineNumber: nullableText, oemId: id, modelId: id, variantId: id, color: nullableText, powertrain: text,
  modelYear: z.number().int().min(1900).max(2200).nullable().default(null), purchaseDate: nullableDate, deliveryDate: nullableDate, invoiceDate: nullableDate,
  salesInvoiceReference: nullableText, sellingDealerId: nullableId, sellingOutletId: nullableId,
  status: z.enum(['active', 'inactive', 'review']), verification, sourceSystem: text, sourceVersion: text, ...dates,
  recalls: z.array(recallSchema).max(20).optional(), softwareUpdates: z.array(softwareUpdateSchema).max(20).optional() });
export const ownershipSchema: z.ZodType<C.Ownership> = z.strictObject({ id, ...scope, customerId: id, vehicleId: id, startsOn: date, endsOn: nullableDate,
  verification, relationship: text, sourceEvidence: text }).refine((value) => !value.endsOn || value.startsOn < value.endsOn, 'Ownership end is exclusive and must follow start');
export const odometerSchema: z.ZodType<C.Odometer> = z.strictObject({ id, vehicleId: id, km, recordedAt: timestamp, source: text, verification,
  correctionReference: nullableId, correctionKind: z.enum(['correction', 'reset']).nullable().default(null), correctionReason: nullableText,
}).refine((value) => value.correctionReference ? !!value.correctionKind && !!value.correctionReason : !value.correctionKind && !value.correctionReason, 'Corrections/resets require a reference, kind and evidence');
const nullableInterval = z.number().int().nonnegative().nullable().default(null);
export const milestoneSchema: z.ZodType<C.Milestone> = z.strictObject({ id, sequence: z.number().int().positive(), label: text, serviceType: z.enum(['FREE', 'PAID']),
  dateAnchor: z.enum(['purchase', 'delivery', 'invoice', 'latest_maintenance']), mileageAnchor: z.enum(['absolute', 'latest_maintenance']),
  earliestDays: nullableInterval, earliestKm: nullableInterval, targetDays: nullableInterval, targetKm: nullableInterval,
  maxDays: nullableInterval, maxKm: nullableInterval, triggerOperator: z.enum(['OR', 'AND']), entitlementOperator: z.enum(['OR', 'AND']),
  reminderDays: z.number().int().nonnegative(), reminderKm: km, odometerFreshnessDays: z.number().int().nonnegative(),
  qualifyingMaintenanceTypes: z.array(text).min(1).max(30), prerequisiteMilestoneId: nullableId, missedHandling: z.literal('verified_transition_required'),
}).superRefine((value, context) => {
  if (value.targetDays === null && value.targetKm === null) context.addIssue({ code: 'custom', message: 'A target dimension is required' });
  for (const [target, earliest, maximum] of [[value.targetDays, value.earliestDays, value.maxDays], [value.targetKm, value.earliestKm, value.maxKm]] as const) {
    if (target === null && (earliest !== null || maximum !== null)) context.addIssue({ code: 'custom', message: 'Limits require a target in the same dimension' });
    if (target !== null && (target <= 0 || (earliest !== null && earliest > target) || (maximum !== null && maximum < target))) context.addIssue({ code: 'custom', message: 'Require 0 < target, earliest <= target <= maximum' });
  }
  if (value.serviceType === 'FREE' && (value.maxDays === null && value.maxKm === null)) context.addIssue({ code: 'custom', message: 'Free entitlement requires a maximum' });
  if (value.serviceType === 'PAID' && (value.maxDays !== null || value.maxKm !== null || value.dateAnchor !== 'latest_maintenance' || value.mileageAnchor !== 'latest_maintenance')) context.addIssue({ code: 'custom', message: 'Paid recurrence requires maintenance anchors and no free maximums' });
});
export const policySchema: z.ZodType<C.ServicePolicy> = z.strictObject({ id, version: z.number().int().positive(), name: text, oemId: id,
  modelId: nullableId, variantId: nullableId, effectiveFrom: date, effectiveTo: nullableDate,
  applicabilityAnchor: z.enum(['purchase', 'delivery', 'invoice']), sourceReference: text, status: z.enum(['active', 'draft', 'retired']), milestones: z.array(milestoneSchema).min(2).max(51),
}).superRefine((value, context) => {
  if (value.effectiveTo && value.effectiveFrom >= value.effectiveTo) context.addIssue({ code: 'custom', message: 'Effective end must follow start' });
  if (new Set(value.milestones.map((item) => item.id)).size !== value.milestones.length || new Set(value.milestones.map((item) => item.sequence)).size !== value.milestones.length) context.addIssue({ code: 'custom', message: 'Milestone IDs and sequence numbers must be unique' });
  const sorted = [...value.milestones].sort((a, b) => a.sequence - b.sequence);
  if (sorted.filter((item) => item.serviceType === 'PAID').length !== 1 || sorted.at(-1)?.serviceType !== 'PAID') context.addIssue({ code: 'custom', message: 'Exactly one paid recurrence must follow the free milestones' });
  sorted.forEach((item, index) => { if (item.prerequisiteMilestoneId !== (sorted[index - 1]?.id ?? null)) context.addIssue({ code: 'custom', message: 'Each milestone must identify its immediate prerequisite' }); });
});
export const assignmentSchema: z.ZodType<C.PolicyAssignment> = z.strictObject({ id, vehicleId: id, policyId: id, policyVersion: z.number().int().positive(),
  startsOn: date, endsOn: nullableDate, sourceEvidence: text }).refine((value) => !value.endsOn || value.startsOn < value.endsOn, 'Assignment end must follow start');
export const historySchema: z.ZodType<C.ServiceHistory> = z.strictObject({ id, ...scope, externalJobCardId: nullableText, jobCardNumber: text, invoiceReference: nullableText,
  vehicleId: id, customerId: id, openedAt: timestamp, completedAt: timestamp.nullable().default(null), category: text, maintenanceType: text,
  milestoneId: nullableId, cycleReference: nullableText, policyId: nullableId, policyVersion: z.number().int().positive().nullable().default(null),
  odometerKm: nullableKm, status: z.enum(['OPEN', 'COMPLETED', 'CANCELLED']), qualifying: z.boolean(), location: z.enum(['LOCAL', 'EXTERNAL']),
  concerns: z.string().max(4000), workPerformed: z.string().max(4000), laborPaise: paise, partsPaise: paise, discountPaise: paise, taxPaise: paise, invoicePaise: paise, contributionPaise: paise,
  currency: z.literal('INR'), sourceReference: text, verification,
}).superRefine((value, context) => {
  if (value.status === 'COMPLETED' && (!value.completedAt || value.completedAt < value.openedAt)) context.addIssue({ code: 'custom', message: 'Completed service needs a valid completion timestamp' });
  if ((value.policyId === null) !== (value.policyVersion === null) || (value.milestoneId && !value.policyId)) context.addIssue({ code: 'custom', message: 'Milestone history requires an explicit policy version' });
});
export const transitionSchema: z.ZodType<C.MilestoneTransition> = z.strictObject({ id, vehicleId: id, policyId: id, policyVersion: z.number().int().positive(),
  fromMilestoneId: id, toMilestoneId: nullableId, action: z.enum(['ADVANCE', 'TERMINATE']), effectiveOn: date, verification,
  authorized: z.boolean(), sourceEvidence: text, anchorHistoryId: nullableId });
export const dispositionSchema: z.ZodType<C.Disposition> = z.strictObject({ id, opportunityId: id, customerId: id, ownershipId: id,
  lifecycle: z.enum(['IN_PROGRESS', 'DEFERRED', 'DECLINED', 'COMPLETED']), permanentScope: z.enum(['none', 'customer_vehicle', 'vehicle']), verification,
  evidence: text, recordedAt: timestamp }).refine((value) => value.lifecycle !== 'COMPLETED' || value.verification === 'verified', 'Terminal outcomes require verified evidence');

export const customerQuery = z.strictObject({ q: z.string().trim().max(100).default(''), page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25), sort: z.enum(['name', 'name_desc']).default('name') });
export const vehicleQuery = customerQuery.omit({ sort: true }).extend({ sort: z.enum(['registration_asc', 'registration_desc']).default('registration_asc') });
export const opportunityQuery = customerQuery.omit({ sort: true }).extend({ sort: z.enum(['due_asc', 'due_desc']).default('due_asc'), serviceType: z.enum(['FREE', 'PAID']).optional(),
  timing: z.enum(['OVERDUE', 'DUE', 'UPCOMING', 'NOT_DUE', 'UNKNOWN', 'EVENT_READY']).optional(),
  opportunityType: z.enum(['SERVICE','CONTRACT','FUTURE_ADVICE']).optional(),
  subtype: z.enum(['FREE','PAID','NEW_ENROLMENT','RENEWAL','RECOVERY','REASSESSMENT']).optional(),
  vehicleId: id.optional(), creId: id.optional(), eligibility: z.enum(['ELIGIBLE','REVIEW_REQUIRED','INELIGIBLE']).optional(), communication: z.enum(['ALLOWED','DENIED','UNKNOWN']).optional(),
  lifecycle: z.enum(['OPEN', 'MONITORING', 'REVIEW', 'SUPPRESSED', 'IN_PROGRESS', 'DEFERRED', 'DECLINED', 'COMPLETED', 'SUPERSEDED', 'TERMINATED']).optional(),
  customerId: id.optional(), dueFrom: date.optional(), dueTo: date.optional(), currentOnly: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
}).refine((value) => !value.dueFrom || !value.dueTo || value.dueFrom < value.dueTo, 'Date range is [dueFrom,dueTo), with end after start')
  .refine((value) => !value.serviceType || (!value.opportunityType || value.opportunityType==='SERVICE'), 'serviceType applies only to SERVICE')
  .refine((value) => !value.subtype || !value.opportunityType || (value.opportunityType==='SERVICE'?['FREE','PAID'].includes(value.subtype):value.opportunityType==='CONTRACT'?['NEW_ENROLMENT','RENEWAL','RECOVERY'].includes(value.subtype):value.subtype==='REASSESSMENT'), 'Subtype does not match opportunity category');
export type CustomerQuery = z.infer<typeof customerQuery>;
export type VehicleQuery = z.infer<typeof vehicleQuery>;
export type OpportunityQuery = z.infer<typeof opportunityQuery>;

export const opportunitySchema: z.ZodType<C.Opportunity> = z.strictObject({
  id, ...scope, vehicleId: id, customerId: id, ownershipId: id, milestoneId: id, milestoneLabel: text,
  serviceType: z.enum(['FREE', 'PAID']), cycleKey: text, sourceId: id, policyId: id, policyVersion: z.number().int().positive(),
  dueDate: nullableDate, dueKm: nullableKm, timing: z.enum(['OVERDUE', 'DUE', 'UPCOMING', 'NOT_DUE', 'UNKNOWN']),
  entitlement: z.enum(['ELIGIBLE', 'EXPIRED', 'REVIEW_REQUIRED', 'NOT_APPLICABLE']), eligibility: z.enum(['ELIGIBLE', 'REVIEW_REQUIRED', 'INELIGIBLE']),
  communication: z.enum(['ALLOWED', 'DENIED', 'UNKNOWN']), allowedChannels: z.array(channel),
  lifecycle: z.enum(['OPEN', 'MONITORING', 'REVIEW', 'SUPPRESSED', 'IN_PROGRESS', 'DEFERRED', 'DECLINED', 'COMPLETED', 'SUPERSEDED', 'TERMINATED']),
  actionClass: z.enum(['SERVICE', 'RECOVERY_REVIEW', 'EVIDENCE_REVIEW', 'MONITOR', 'SUPPRESSED']), priorityReason: text,
  evidence: z.array(text), missingInformation: z.array(text), suppressionReasons: z.array(text), estimatedValuePaise: paise, valueBasis: nullableText, assignedCreId: nullableId,
  opportunityType: z.literal('SERVICE'), subtype: z.enum(['FREE', 'PAID']), sourceType: z.enum(['SERVICE_POLICY', 'SERVICE_HISTORY']),
  current: z.boolean(), ...dates, evaluatedAt: timestamp, recordVersion: z.number().int().positive(), businessDate: date,
});
