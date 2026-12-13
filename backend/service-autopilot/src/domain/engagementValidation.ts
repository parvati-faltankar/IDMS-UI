import { z } from 'zod';
import { id, date } from './validation.js';
export const purpose = z.enum(['service', 'promotion', 'recovery', 'callback']);
export const timestamp = z.iso.datetime({ offset: true }).transform(v => new Date(v).toISOString());
const text = (max: number) => z.string().trim().max(max);
const evidence = text(500).min(1);
export const version = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const scope = { dealerId: id, outletId: id };
export const commandBase = { ...scope, idempotencyKey: id, actorId: id };
const ids = z.array(id).max(30).refine(v => new Set(v).size === v.length, 'Duplicate opportunity IDs');
export const bookingSchema = z.strictObject({ serviceType: z.enum(['FREE', 'PAID', 'INSPECTION', 'RECOVERY']), concerns: text(1000).default(''), date,
  slotId: id, expectedSlotVersion: version, pickupRequired: z.boolean().default(false), dropRequired: z.boolean().default(false), transportInstructions: text(500).default(''),
  opportunityIds: ids.default([]), customerAccepted: z.literal(true), acceptanceEvidence: evidence }).superRefine((v, c) => {
  if ((v.pickupRequired || v.dropRequired) && !v.transportInstructions) c.addIssue({ code: 'custom', path: ['transportInstructions'], message: 'Transport instructions are required' });
});
export const followUpSchema = z.strictObject({ type: z.enum(['CALLBACK', 'INTERNAL_REVIEW']), purpose, assignedCreId: id,
  dueAt: timestamp, commitmentEvidence: evidence, notes: text(2000).default(''), opportunityIds: ids.default([]) });
export const engagementSchema = z.strictObject({ ...commandBase, customerId: id, vehicleId: id.nullable(), ownershipId: id.nullable(),
  aiProposalId:id.optional(),
  sourceFingerprint: z.string().regex(/^[a-f0-9]{64}$/), humanApproved: z.literal(true), classification: z.enum(['outbound', 'customer_initiated', 'internal_review']),
  classificationEvidence: text(500).default(''), channel: z.enum(['call', 'sms', 'whatsapp', 'email', 'ivr', 'in_person']), purpose,
  status: z.enum(['connected', 'no_answer', 'busy', 'unreachable', 'cancelled']), occurredAt: timestamp, response: text(2000).default(''), notes: text(2000).default(''),
  dispositions: z.array(z.strictObject({ opportunityId: id, expectedVersion: version, outcome: z.enum(['accepted', 'declined', 'deferred', 'discussed', 'unchanged']),
    evidence, permanentScope: z.enum(['none', 'customer_vehicle', 'vehicle']), callbackAgreed: z.boolean() })).max(30).default([]),
  followUp: followUpSchema.nullable().default(null), booking: bookingSchema.nullable().default(null),
}).superRefine((v, c) => {
  const error = (path: string, message: string) => c.addIssue({ code: 'custom', path: [path], message });
  if (v.status === 'connected' && !v.response) error('response', 'Record the actual connected customer response');
  if (v.classification !== 'outbound' && !v.classificationEvidence) error('classificationEvidence', 'Explicit classification evidence is required');
  if ((v.vehicleId === null) !== (v.ownershipId === null)) error('ownershipId', 'Vehicle and ownership context must be supplied together');
  if (!v.vehicleId && (v.dispositions.length || v.booking || v.followUp?.opportunityIds.length)) error('vehicleId', 'Vehicle context is required for vehicle actions');
  if (new Set(v.dispositions.map(d => d.opportunityId)).size !== v.dispositions.length) error('dispositions', 'Duplicate disposition rows');
  if (v.status !== 'connected' && (v.booking || v.dispositions.some(d => !['unchanged', 'discussed'].includes(d.outcome)) || v.followUp?.type === 'CALLBACK')) error('status', 'Customer outcomes require a connected interaction');
  if (v.classification === 'internal_review' && (v.booking || v.followUp?.type === 'CALLBACK' || v.dispositions.some(d => !['unchanged', 'discussed'].includes(d.outcome)))) error('classification', 'Internal review cannot assert customer acceptance or refusal');
  for (const d of v.dispositions) {
    if (d.permanentScope !== 'none' && d.outcome !== 'declined') error('dispositions', 'Permanent scope is only supported for explicit decline');
    if (d.callbackAgreed && (d.outcome !== 'deferred' || !v.followUp || v.followUp.type !== 'CALLBACK' || !v.followUp.opportunityIds.includes(d.opportunityId))) error('followUp', 'Agreed deferral requires its linked callback commitment');
    if (v.booking?.opportunityIds.includes(d.opportunityId) && ['declined', 'deferred'].includes(d.outcome)) error('booking', 'A booking cannot include a declined or deferred opportunity in the same command');
  }
});
export const appointmentCommandSchema = z.strictObject({ ...commandBase, expectedVersion: version,
  action: z.enum(['ARRIVED', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'RESCHEDULED']), evidence, booking: bookingSchema.nullable(), sourceFingerprint: z.string().regex(/^[a-f0-9]{64}$/).nullable()
}).refine(v => v.action === 'RESCHEDULED' ? !!v.booking && !!v.sourceFingerprint : v.booking === null, 'Reschedule requires a new accepted booking and source fingerprint');
export const taskCommandSchema = z.strictObject({ ...commandBase, expectedVersion: version, action: z.enum(['COMPLETED', 'CANCELLED']), evidence });
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const calendarPolicySchema = z.strictObject({ operatingDays: z.array(z.number().int().min(0).max(6)).min(1).max(7).refine(v=>new Set(v).size===v.length,'Operating days must be unique'),
  opensAt: time, closesAt: time, breakFrom: time, breakTo: time,
  slotMinutes: z.number().int().min(15).max(240), capacity: z.number().int().min(1).max(100), horizonDays: z.literal(14), timezone: z.literal('Asia/Kolkata'),
  operationalTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), closures: z.array(z.strictObject({ date, time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(), reason: evidence })).max(100),
  transportSupported: z.literal(false), fatigueWindowHours: z.number().int().min(1).max(168), fatigueMaxAttempts: z.number().int().min(1).max(20)
}).refine(v => v.opensAt < v.breakFrom && v.breakFrom < v.breakTo && v.breakTo < v.closesAt, 'Operating hours must contain the break');
export const calendarConfigurationSchema = z.strictObject({ ...commandBase, expectedVersion: version, policy: calendarPolicySchema });
