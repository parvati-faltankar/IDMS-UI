import type { Scope, Channel, Employee } from './crm.js';
export type EngagementPurpose = 'service' | 'promotion' | 'recovery' | 'callback';
export type InteractionStatus = 'connected' | 'no_answer' | 'busy' | 'unreachable' | 'cancelled';
export type ContactClassification = 'outbound' | 'customer_initiated' | 'internal_review';
export type ReviewedOutcome = 'accepted' | 'declined' | 'deferred' | 'discussed' | 'unchanged';
export type AppointmentStatus = 'CONFIRMED' | 'ARRIVED' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'RESCHEDULED';
export interface OpportunityAction { opportunityId: string; expectedVersion: number; outcome: ReviewedOutcome; evidence: string;
  permanentScope: 'none' | 'customer_vehicle' | 'vehicle'; callbackAgreed: boolean }
export interface FollowUpInput { type: 'CALLBACK' | 'INTERNAL_REVIEW'; purpose: EngagementPurpose; assignedCreId: string; dueAt: string;
  commitmentEvidence: string; notes: string; opportunityIds: string[] }
export interface BookingInput { serviceType: 'FREE' | 'PAID' | 'INSPECTION' | 'RECOVERY'; concerns: string; date: string;
  slotId: string; expectedSlotVersion: number; pickupRequired: boolean; dropRequired: boolean; transportInstructions: string;
  opportunityIds: string[]; customerAccepted: boolean; acceptanceEvidence: string }
export interface ReviewedEngagement extends Scope { idempotencyKey: string; actorId: string; customerId: string; vehicleId: string | null;
  aiProposalId?: string;
  ownershipId: string | null; sourceFingerprint: string; humanApproved: true; classification: ContactClassification;
  classificationEvidence: string; channel: Channel; purpose: EngagementPurpose; status: InteractionStatus; occurredAt: string;
  response: string; notes: string; dispositions: OpportunityAction[]; followUp: FollowUpInput | null; booking: BookingInput | null }
// A proposal cannot be submitted as a reviewed command. Future adapters must preserve evidence and uncertainty.
export interface EngagementProposal { proposalId: string; preparedBy: 'manual' | 'future_ai'; scope: Scope; customerId: string;
  vehicleId: string | null; ownershipId: string | null; evidenceReferences: string[]; sourceVersions: Record<string, string | number>;
  uncertainty: string[]; proposed: Omit<ReviewedEngagement, 'humanApproved' | 'idempotencyKey'>; approval: null }
export interface Interaction extends ReviewedEngagement { id: string; recordVersion: number; createdAt: string; updatedAt: string }
export interface FollowUpTask extends FollowUpInput, Scope { id: string; customerId: string; vehicleId: string | null; ownershipId: string | null;
  interactionId: string; actorId: string; status: 'OPEN' | 'COMPLETED' | 'CANCELLED'; resolutionEvidence: string;
  recordVersion: number; createdAt: string; updatedAt: string }
export interface Appointment extends BookingInput, Scope { id: string; customerId: string; vehicleId: string; ownershipId: string;
  actorId: string; interactionId: string; status: AppointmentStatus; recordVersion: number; startsAt: string; endsAt: string;
  createdAt: string; updatedAt: string; resolutionEvidence: string; replacesAppointmentId: string | null }
export interface AppointmentEvent { id: string; appointmentId: string; actorId: string; fromStatus: AppointmentStatus | null;
  toStatus: AppointmentStatus; evidence: string; occurredAt: string; relatedAppointmentId: string | null }
export interface AppointmentSlot extends Scope { id: string; date: string; startsAt: string; endsAt: string; capacity: number;
  occupied: number; remaining: number; active: boolean; closureReason: string; recordVersion: number }
export interface CalendarPolicy { operatingDays: number[]; opensAt: string; closesAt: string; breakFrom: string; breakTo: string;
  slotMinutes: number; capacity: number; horizonDays: number; timezone: 'Asia/Kolkata'; operationalTime: string;
  closures: { date: string; time: string | null; reason: string }[]; transportSupported: false;
  fatigueWindowHours: number; fatigueMaxAttempts: number }
export interface OperationalContext extends Scope { synthetic: true; authentication: 'none'; employees: Employee[]; policy: CalendarPolicy;
  operationalNow: string; businessDate: string; calendarVersion: number }
export interface EngagementResult { interaction: Interaction; task: FollowUpTask | null; appointment: Appointment | null; replayed: boolean }
export interface ActivityResult { interactions: Interaction[]; tasks: FollowUpTask[]; appointments: Appointment[]; history: AppointmentEvent[];
  nextCommitment: FollowUpTask | null; limitations: string[] }
export interface CalendarResult { from: string; to: string; actorId: string; operationalNow: string; slots: AppointmentSlot[];
  appointments: Appointment[]; tasks: FollowUpTask[]; overdue: FollowUpTask[]; limitations: string[] }
export interface AppointmentCommand extends Scope { idempotencyKey: string; actorId: string; expectedVersion: number;
  action: 'ARRIVED' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'RESCHEDULED'; evidence: string;
  booking: BookingInput | null; sourceFingerprint: string | null }
export interface TaskCommand extends Scope { idempotencyKey: string; actorId: string; expectedVersion: number;
  action: 'COMPLETED' | 'CANCELLED'; evidence: string }
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const versioned = (v: unknown) => object(v) && typeof v.id === 'string' && Number.isSafeInteger(v.recordVersion) && Number(v.recordVersion) > 0;
export const isOperationalContext = (v: unknown): v is OperationalContext => object(v) && v.synthetic === true && v.authentication === 'none'
  && typeof v.operationalNow === 'string' && object(v.policy) && v.policy.timezone === 'Asia/Kolkata' && Array.isArray(v.employees)
  && v.employees.every(e => object(e) && typeof e.id === 'string' && typeof e.active === 'boolean' && typeof e.role === 'string');
export const isEngagementResult = (v: unknown): v is EngagementResult => object(v) && versioned(v.interaction)
  && (v.task === null || versioned(v.task)) && (v.appointment === null || versioned(v.appointment)) && typeof v.replayed === 'boolean';
export const isActivityResult = (v: unknown): v is ActivityResult => object(v) && ['interactions', 'tasks', 'appointments'].every(k => Array.isArray(v[k]) && (v[k] as unknown[]).every(versioned))
  && Array.isArray(v.history) && Array.isArray(v.limitations) && (v.nextCommitment === null || versioned(v.nextCommitment));
export const isCalendarResult = (v: unknown): v is CalendarResult => object(v) && typeof v.operationalNow === 'string'
  && ['appointments', 'tasks', 'overdue'].every(k => Array.isArray(v[k]) && (v[k] as unknown[]).every(versioned))
  && Array.isArray(v.slots) && v.slots.every(s => versioned(s) && object(s) && typeof s.date === 'string' && typeof s.active === 'boolean'
    && ['capacity', 'occupied', 'remaining'].every(k => Number.isSafeInteger(s[k]) && Number(s[k]) >= 0)) && Array.isArray(v.limitations);
