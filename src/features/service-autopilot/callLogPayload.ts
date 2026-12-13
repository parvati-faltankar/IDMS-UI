import type { Customer360, FollowUpInput, OperationalContext, OpportunityAction, ReviewedEngagement } from '../../../packages/service-autopilot-contracts/src/index';
import type { DraftContext } from './api/engagementClient';
import { engagementDraftIssues } from './EngagementPanel';
import { clipText } from './bookingPayload';

export type CallOutcomeId = 'connected' | 'callback' | 'no_answer' | 'busy' | 'switched_off' | 'wrong_number';
export type NeedResponse = 'interested' | 'not_now' | 'declined';
export type CallChannel = Extract<ReviewedEngagement['channel'], 'call' | 'whatsapp' | 'sms'>;

export const CALL_OUTCOMES: { id: CallOutcomeId; label: string; status: ReviewedEngagement['status'] }[] = [
  { id: 'connected', label: 'Connected', status: 'connected' },
  { id: 'callback', label: 'Call back later', status: 'connected' },
  { id: 'no_answer', label: 'No answer', status: 'no_answer' },
  { id: 'busy', label: 'Busy', status: 'busy' },
  { id: 'switched_off', label: 'Switched off', status: 'unreachable' },
  { id: 'wrong_number', label: 'Wrong number', status: 'unreachable' },
];
export const RESPONSE_QUICK_CHIPS = ['Interested', 'Will think about it', 'Not interested', 'Asked to call back'] as const;
export const NEED_RESPONSE_OPTIONS: { value: NeedResponse; label: string }[] = [
  { value: 'interested', label: 'Interested' }, { value: 'not_now', label: 'Not now' }, { value: 'declined', label: 'Declined' },
];
export const callOutcome = (id: CallOutcomeId) => CALL_OUTCOMES.find(o => o.id === id)!;
export const isConnectedOutcome = (id: CallOutcomeId | null) => id === 'connected' || id === 'callback';
/** No answer / Busy / Switched off: the call did not reach the customer, so a retry is suggested instead of a callback task. */
export const isUnansweredOutcome = (id: CallOutcomeId | null) => id === 'no_answer' || id === 'busy' || id === 'switched_off';

// ---- IST time helpers (pure; host timezone independent) ----
const IST_MS = 330 * 60000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');
const istParts = (ms: number) => { const d = new Date(ms + IST_MS); return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours(), minute: d.getUTCMinutes(), dow: d.getUTCDay() }; };
const civilMs = (date: string) => Date.parse(`${date}T00:00:00Z`);
const addCivil = (date: string, n: number) => new Date(civilMs(date) + n * 86400000).toISOString().slice(0, 10);
const istInstant = (date: string, hour: number, minute = 0) => new Date(Date.parse(`${date}T${pad(hour)}:${pad(minute)}:00Z`) - IST_MS).toISOString();
export const clock12 = (hour: number, minute: number) => `${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? 'am' : 'pm'}`;

/** "Today 6:00 pm" / "Tomorrow 10:00 am" / "Fri 18 Dec 10:00 am" (IST). */
export function formatWhen(instant: string, operationalNow: string): string {
  const t = istParts(Date.parse(instant)), n = istParts(Date.parse(operationalNow));
  if (Number.isNaN(Date.parse(instant))) return instant;
  const diff = Math.round((civilMs(t.date) - civilMs(n.date)) / 86400000);
  const day = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : `${WEEKDAYS[t.dow]} ${Number(t.date.slice(8))} ${MONTHS[Number(t.date.slice(5, 7)) - 1]}`;
  return `${day} ${clock12(t.hour, t.minute)}`;
}

/** Reads a time of day out of free text such as "10:00–12:00 Asia/Kolkata", "after 5 pm", "evening". Null when unclear. */
export function parsePreferredTime(text: string | null | undefined): { hour: number; minute: number } | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  for (const m of lower.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/g)) {
    if (!m[2] && !m[3]) continue; // a bare number is too ambiguous
    let hour = Number(m[1]); const minute = m[2] ? Number(m[2]) : 0;
    if (minute > 59) continue;
    if (m[3]) { if (hour < 1 || hour > 12) continue; hour = (hour % 12) + (m[3] === 'pm' ? 12 : 0); } else if (hour > 23) continue;
    return { hour, minute };
  }
  if (lower.includes('morning')) return { hour: 10, minute: 0 };
  if (lower.includes('afternoon')) return { hour: 14, minute: 0 };
  if (lower.includes('evening')) return { hour: 18, minute: 0 };
  return null;
}

export interface CallbackOption { id: string; label: string; at: string; preferred?: boolean }
/** Quick callback times: Today 6:00 pm (if still ahead), Tomorrow 10:00 am, In 2 days 10:00 am, plus the customer's preferred time when readable. */
export function callbackOptions(operationalNow: string, preferredContactTime?: string | null): CallbackOption[] {
  const now = Date.parse(operationalNow);
  if (Number.isNaN(now)) return [];
  const today = istParts(now).date, options: CallbackOption[] = [];
  const evening = istInstant(today, 18);
  if (Date.parse(evening) > now) options.push({ id: 'today-evening', label: 'Today 6:00 pm', at: evening });
  options.push({ id: 'tomorrow', label: 'Tomorrow 10:00 am', at: istInstant(addCivil(today, 1), 10) });
  options.push({ id: 'in-2-days', label: 'In 2 days 10:00 am', at: istInstant(addCivil(today, 2), 10) });
  const preferred = parsePreferredTime(preferredContactTime);
  if (preferred) {
    const todayAt = istInstant(today, preferred.hour, preferred.minute);
    const at = Date.parse(todayAt) > now ? todayAt : istInstant(addCivil(today, 1), preferred.hour, preferred.minute);
    if (!options.some(o => o.at === at)) options.push({ id: 'preferred', label: formatWhen(at, operationalNow), at, preferred: true });
  }
  return options.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** Suggested retry after an unanswered call: Today 6:00 pm when at least an hour ahead, otherwise Tomorrow 10:00 am. */
export function retrySuggestion(operationalNow: string): { at: string; label: string } | null {
  const now = Date.parse(operationalNow);
  if (Number.isNaN(now)) return null;
  const today = istParts(now).date, evening = istInstant(today, 18);
  const at = Date.parse(evening) - now >= 3600000 ? evening : istInstant(addCivil(today, 1), 10);
  return { at, label: formatWhen(at, operationalNow) };
}

export interface CallLogArgs {
  operations: Pick<OperationalContext, 'dealerId' | 'outletId' | 'operationalNow'>;
  actorId: string;
  data: Customer360;
  context: DraftContext;
  outcome: CallOutcomeId;
  channel: CallChannel;
  internalReview: boolean;
  /** ISO instant of the call. */
  occurredAt: string;
  /** What the customer said (connected outcomes only). */
  response: string;
  selectedIds: string[];
  needResponses: Record<string, NeedResponse | undefined>;
  /** Open callback task exists: this call honours it, so purpose is 'callback' (avoids FUTURE_CALLBACK_HOLD). */
  openCallback?: boolean;
  /** ISO instant for the agreed callback ("Call back later" only). */
  callbackAt: string | null;
  /** Label of the suggested retry, written into notes for unanswered calls. */
  retryLabel: string | null;
}

const EVIDENCE_MAX = 500, RESPONSE_MAX = 2000;

export function buildCallLog(args: CallLogArgs): Omit<ReviewedEngagement, 'idempotencyKey'> {
  const { operations, actorId, data, context, internalReview } = args;
  const def = callOutcome(args.outcome);
  const connected = def.status === 'connected';
  const response = connected ? clipText(args.response.trim(), RESPONSE_MAX) : '';
  const evidence = clipText(response, EVIDENCE_MAX);
  // Internal review can never assert acceptance/refusal or create a customer callback.
  const callback = args.outcome === 'callback' && !internalReview;
  const ids = [...new Set(args.selectedIds)].filter(id => data.opportunities.some(o => o.id === id));

  const dispositions: OpportunityAction[] = connected && data.selectedVehicleId ? ids.map(id => {
    const choice = args.needResponses[id];
    const base = { opportunityId: id, expectedVersion: data.opportunities.find(o => o.id === id)!.recordVersion, evidence, permanentScope: 'none' as const };
    if (!choice) return { ...base, outcome: 'unchanged' as const, callbackAgreed: false };
    if (choice === 'interested' || internalReview) return { ...base, outcome: choice === 'interested' ? 'discussed' as const : 'unchanged' as const, callbackAgreed: false };
    if (choice === 'declined') return { ...base, outcome: 'declined' as const, callbackAgreed: false };
    return { ...base, outcome: 'deferred' as const, callbackAgreed: callback && !!args.callbackAt };
  }) : [];

  const followUp: FollowUpInput | null = callback && args.callbackAt ? {
    type: 'CALLBACK', purpose: 'callback', assignedCreId: actorId, dueAt: args.callbackAt, commitmentEvidence: evidence, notes: '',
    opportunityIds: dispositions.filter(d => d.callbackAgreed).map(d => d.opportunityId),
  } : null;

  const notes = args.outcome === 'wrong_number' ? 'Wrong number'
    : isUnansweredOutcome(args.outcome) && args.retryLabel ? `Retry suggested ${args.retryLabel}` : '';

  return {
    dealerId: operations.dealerId, outletId: operations.outletId, actorId, customerId: data.customer.id, vehicleId: data.selectedVehicleId,
    ownershipId: context.ownershipId, sourceFingerprint: context.sourceFingerprint, humanApproved: true,
    classification: internalReview ? 'internal_review' : 'outbound', classificationEvidence: internalReview ? (evidence || 'Internal review call') : '',
    channel: args.channel, purpose: args.openCallback ? 'callback' : 'service', status: def.status, occurredAt: args.occurredAt,
    response, notes, dispositions, followUp, booking: null,
  };
}

export interface CallLogIssueArgs {
  outcome: CallOutcomeId | null; response: string; callbackAt: string | null; occurredAt: string | null; operationalNow: string; actorId: string;
}
/** Short, plain reasons the Save button is disabled (first one is shown). */
export function callLogIssues(args: CallLogIssueArgs, value?: Omit<ReviewedEngagement, 'idempotencyKey'> | null): string[] {
  const issues: string[] = [];
  if (!args.actorId) issues.push('Select your CRE profile first');
  if (!args.outcome) issues.push('Pick how the call went');
  if (!args.occurredAt || Number.isNaN(Date.parse(args.occurredAt))) issues.push('Pick when the call happened');
  else if (args.operationalNow && Date.parse(args.occurredAt) > Date.parse(args.operationalNow)) issues.push('The call time cannot be in the future');
  if (isConnectedOutcome(args.outcome) && !args.response.trim()) issues.push('Write what the customer said');
  if (args.outcome === 'callback') {
    if (!args.callbackAt) issues.push('Pick a callback time');
    else if (args.operationalNow && Date.parse(args.callbackAt) <= Date.parse(args.operationalNow)) issues.push('Pick a callback time that is still ahead');
  }
  if (!issues.length && value) issues.push(...engagementDraftIssues(value));
  return issues;
}

/** One-line live summary, e.g. "Connected · 2 needs updated · callback Tomorrow 10:00 am". */
export function callLogSummary(args: { outcome: CallOutcomeId | null; updatedNeeds: number; callbackLabel: string | null; retryLabel: string | null }): string {
  if (!args.outcome) return 'Pick how the call went';
  if (args.outcome === 'wrong_number') return 'Wrong number';
  if (isUnansweredOutcome(args.outcome)) return [callOutcome(args.outcome).label, args.retryLabel ? `retry suggested ${args.retryLabel}` : null].filter(Boolean).join(' · ');
  return ['Connected', args.updatedNeeds > 0 ? `${args.updatedNeeds} need${args.updatedNeeds === 1 ? '' : 's'} updated` : null, args.outcome === 'callback' && args.callbackLabel ? `callback ${args.callbackLabel}` : null].filter(Boolean).join(' · ');
}
