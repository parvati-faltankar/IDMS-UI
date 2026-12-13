import type { AppointmentSlot, BookingInput, Customer360, OperationalContext, ReviewedEngagement, UnifiedOpportunity } from '../../../packages/service-autopilot-contracts/src/index';
import type { DraftContext } from './api/engagementClient';
import { engagementDraftIssues, localInput, localInstant } from './EngagementPanel';

export type BookingServiceType = BookingInput['serviceType'];
export type SlotState = 'open' | 'filling' | 'full' | 'past';

export const SERVICE_TYPE_OPTIONS: { value: BookingServiceType; label: string }[] = [
  { value: 'FREE', label: 'Free service' },
  { value: 'PAID', label: 'Paid service' },
  { value: 'INSPECTION', label: 'Inspection' },
  { value: 'RECOVERY', label: 'Recovery' },
];
export const serviceTypeLabel = (value: BookingServiceType) => SERVICE_TYPE_OPTIONS.find(option => option.value === value)?.label ?? value;

/** Free service is offered only when an eligible FREE service need exists (same rule as EngagementForm). */
export function freeServiceAllowed(data: Pick<Customer360, 'opportunities'>): boolean {
  return data.opportunities.some(o => o.opportunityType === 'SERVICE' && o.serviceType === 'FREE' && o.entitlement === 'ELIGIBLE' && o.eligibility === 'ELIGIBLE');
}
export const defaultServiceType = (data: Pick<Customer360, 'opportunities'>): BookingServiceType => freeServiceAllowed(data) ? 'FREE' : 'PAID';

/** Needs that may be linked to a booking: non-contract, eligible and still open. */
export function linkableNeeds(data: Pick<Customer360, 'opportunities'>): UnifiedOpportunity[] {
  return data.opportunities.filter(o => o.opportunityType !== 'CONTRACT' && o.eligibility === 'ELIGIBLE' && !['COMPLETED', 'DECLINED', 'SUPPRESSED', 'REVIEW'].includes(o.lifecycle));
}
/** Backend rule (SERVICE_TYPE_MISMATCH): a linked service need must match a Free/Paid booking. */
export const compatibleWithService = (o: UnifiedOpportunity, serviceType: BookingServiceType) =>
  o.opportunityType !== 'SERVICE' || (serviceType !== 'FREE' && serviceType !== 'PAID') || o.serviceType === serviceType;
export const needLabel = (o: UnifiedOpportunity) => o.opportunityType === 'SERVICE' ? o.milestoneLabel : o.title;

export function slotState(slot: Pick<AppointmentSlot, 'active' | 'remaining' | 'capacity' | 'startsAt'>, operationalNow: string): SlotState {
  if (slot.startsAt <= operationalNow) return 'past';
  if (!slot.active || !slot.remaining) return 'full';
  return slot.remaining <= slot.capacity / 3 ? 'filling' : 'open';
}
export const slotBookable = (slot: Parameters<typeof slotState>[0], operationalNow: string) => { const state = slotState(slot, operationalNow); return state === 'open' || state === 'filling'; };

export interface BookingEngagementArgs {
  operations: Pick<OperationalContext, 'dealerId' | 'outletId' | 'operationalNow'>;
  actorId: string;
  data: Customer360;
  context: DraftContext;
  /** "Customer called us": classification customer_initiated, channel call. */
  inbound: boolean;
  customerSaid: string;
  serviceType: BookingServiceType;
  concerns: string;
  date: string;
  slot: Pick<AppointmentSlot, 'id' | 'recordVersion'> | null;
  linkedIds: string[];
  accepted: boolean;
  /** Open callback task exists: the booking honours it (purpose callback). */
  openCallback?: boolean;
}

export function buildBookingEngagement(args: BookingEngagementArgs): Omit<ReviewedEngagement, 'idempotencyKey'> {
  const { operations, actorId, data, context, inbound, customerSaid } = args;
  const linkable = new Set(data.opportunities.filter(o => o.opportunityType !== 'CONTRACT').map(o => o.id));
  const opportunityIds = [...new Set(args.linkedIds)].filter(id => linkable.has(id));
  return {
    dealerId: operations.dealerId, outletId: operations.outletId, actorId,
    customerId: data.customer.id, vehicleId: data.selectedVehicleId, ownershipId: context.ownershipId, sourceFingerprint: context.sourceFingerprint,
    humanApproved: true,
    classification: inbound ? 'customer_initiated' : 'outbound', classificationEvidence: inbound ? customerSaid : '',
    // A booking agreed in conversation is a phone call (the dialog has no channel picker); the contact gate checks call permission.
    channel: 'call', purpose: args.openCallback ? 'callback' : 'service', status: 'connected',
    occurredAt: localInstant(localInput(operations.operationalNow)),
    response: customerSaid, notes: '', dispositions: [], followUp: null,
    booking: {
      serviceType: args.serviceType, concerns: args.concerns, date: args.date, slotId: args.slot?.id ?? '', expectedSlotVersion: args.slot?.recordVersion ?? 1,
      pickupRequired: false, dropRequired: false, transportInstructions: '', opportunityIds,
      customerAccepted: args.accepted, acceptanceEvidence: customerSaid,
    },
  };
}

export const CUSTOMER_SAID_MAX = 500;

/** Short, friendly blocking issues for the booking dialog (first one is shown as the footer hint). */
export function bookingIssues(value: Omit<ReviewedEngagement, 'idempotencyKey'>, slot: Parameters<typeof slotState>[0] | undefined, options: { operationalNow?: string; doNotDisturb?: boolean; opportunities?: UnifiedOpportunity[] } = {}): string[] {
  const issues: string[] = [];
  if (!value.actorId) issues.push('Select your CRE profile first');
  if (options.doNotDisturb && value.classification === 'outbound') issues.push('Do not disturb is on — turn on "Customer called us"');
  if (!value.booking?.slotId || !slot) issues.push('Pick a time slot');
  else if (options.operationalNow && !slotBookable(slot, options.operationalNow)) issues.push('That slot is no longer open — pick another');
  if (!value.response.trim()) issues.push('Write what the customer said');
  else if (value.response.trim().length > CUSTOMER_SAID_MAX) issues.push('Keep what the customer said under 500 characters');
  if (!value.booking?.customerAccepted) issues.push('Tick that the customer agreed');
  if (options.opportunities && value.booking && options.opportunities.some(o => value.booking!.opportunityIds.includes(o.id) && !compatibleWithService(o, value.booking!.serviceType))) issues.push('A linked service need does not match this service type');
  // Anything else the reviewed-engagement rules still reject (kept so nothing invalid is ever sent).
  if (!issues.length) issues.push(...engagementDraftIssues(value));
  return issues;
}

// ---------------------------------------------------------------------------
// Redesigned booking dialog helpers (pure)
// ---------------------------------------------------------------------------
export const BOOKING_CONCERNS_MAX = 1000;
/** Quick "Customer said" chips; any selection (or a typed note) is the customer's acceptance evidence. */
export const CUSTOMER_SAID_CHIPS = ['Agreed on call', 'Will drop the car', 'Needs pickup', 'Wants a cost estimate'] as const;
export const NO_FREE_SERVICE_REASON = 'No free service due on this vehicle';

/** Plain reason shown under the service chips when Free is not offered ('' when it is). */
export const freeServiceReason = (data: Pick<Customer360, 'opportunities'>): string => freeServiceAllowed(data) ? '' : NO_FREE_SERVICE_REASON;

/** Cuts to `max` characters without leaving half a surrogate pair behind. */
export function clipText(text: string, max: number): string {
  if (text.length <= max) return text;
  let out = text.slice(0, max);
  const last = out.charCodeAt(out.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) out = out.slice(0, -1);
  return out.trimEnd();
}

/** All work rows as one concerns string: extra-work labels verbatim first, then typed concerns, joined by "; ". */
/** Campaign work first (as the workshop reads it), but the CRE's typed concerns are never cut: campaign labels give way, whole, with a "+N more" marker. */
export function bookingConcerns(extraLabels: string[], typed: string[]): string {
  const typedText = clipText(typed.map(t => t.trim()).filter(Boolean).join('; '), BOOKING_CONCERNS_MAX);
  const labels = extraLabels.map(t => t.trim()).filter(Boolean), kept: string[] = [];
  const budget = BOOKING_CONCERNS_MAX - (typedText ? typedText.length + 2 : 0);
  for (let i = 0; i < labels.length; i++) {
    const rest = labels.length - i - 1, marker = rest ? `; +${rest} more campaign items`.length : 0;
    const next = [...kept, labels[i]!].join('; ');
    if (next.length + marker > budget) { const dropped = labels.length - kept.length; if (dropped && budget > 30) kept.push(`+${dropped} more campaign items`); break; }
    kept.push(labels[i]!);
  }
  return clipText([...kept, typedText].filter(Boolean).join('; '), BOOKING_CONCERNS_MAX);
}
/** Chips + note joined as the customer's words; used as response and acceptance evidence. */
export function customerSaidText(chips: string[], note: string): string {
  return clipText([...chips, note.trim()].filter(Boolean).join('; '), CUSTOMER_SAID_MAX);
}

/** Number of bookable slots on a civil date (0 means the day chip is greyed out). */
export function dayCapacity(slots: readonly (Parameters<typeof slotState>[0] & { date: string })[], date: string, operationalNow: string): number {
  return slots.filter(s => s.date === date && slotBookable(s, operationalNow)).length;
}

export type SlotPeriod = 'Morning' | 'Afternoon' | 'Evening';
/** Morning < 12:00, Afternoon 12:00-15:59, Evening >= 16:00 (IST). */
export function slotPeriod(startsAt: string): SlotPeriod {
  const hour = new Date(Date.parse(startsAt) + 330 * 60000).getUTCHours();
  return hour < 12 ? 'Morning' : hour < 16 ? 'Afternoon' : 'Evening';
}

/** "2.5" / "3" / "0.5" (one decimal, trailing .0 dropped). */
export const formatHours = (hours: number): string => String(Math.round(hours * 10) / 10);
/** Sum of known hours; null when none of the items has an estimate. */
export function totalHours(items: { hours: number | null }[]): number | null {
  const known = items.map(i => i.hours).filter((h): h is number => typeof h === 'number' && h > 0);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
}

/** "Tue 16 Dec · 10:00 · Paid service · 3 jobs · ~2.5 h"; missing parts are omitted. */
export function bookingSummary(parts: { dateLabel: string; time: string | null; serviceLabel: string; jobs: number; hours: number | null }): string {
  return [parts.dateLabel, parts.time, parts.serviceLabel, parts.jobs > 0 ? `${parts.jobs} job${parts.jobs === 1 ? '' : 's'}` : null, parts.hours ? `~${formatHours(parts.hours)} h` : null].filter(Boolean).join(' · ');
}
