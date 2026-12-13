// Pure presentation rules for the Customer screen (Sprint 6.0). No React, no I/O: every rule is unit-tested.
import type { ActivityResult, Appointment, Channel, Complaint, ContactPreference, CustomerContract, CustomerFeedback, CustomerOpportunitySummary, CustomerPersonal, FollowUpTask, Permission, UnifiedOpportunity, Vehicle, VehicleRecall, VehicleSoftwareUpdate } from '../../../packages/service-autopilot-contracts/src/index';
import type { ProductWindow } from './useBusinessEvidence';
import type { WorkItem } from './customerDialogs.types';

const DAY = 86400000;
const utc = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
export const daysBetween = (fromIso: string, toIso: string) => Math.round((utc(toIso) - utc(fromIso)) / DAY);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const shortDate = (iso: string | null | undefined, withYear = true) => {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ''}` : '';
};

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]!.toUpperCase()).join('') || '?';

export function ageOn(dateOfBirth: string | null | undefined, businessDate: string): number | null {
  if (!dateOfBirth || !businessDate) return null;
  const [by, bm, bd] = dateOfBirth.slice(0, 10).split('-').map(Number), [y, m, d] = businessDate.slice(0, 10).split('-').map(Number);
  if (!by || !bm || !bd || !y || !m || !d) return null;
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** Days until the next yearly occurrence (birthday / anniversary); 0 = today. */
export function daysUntilAnnual(dateIso: string | null | undefined, businessDate: string): number | null {
  if (!dateIso || !businessDate) return null;
  const [, m, d] = dateIso.slice(0, 10).split('-').map(Number), year = Number(businessDate.slice(0, 4));
  if (!m || !d || !year) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  let next = daysBetween(businessDate, `${year}-${pad(m)}-${pad(d)}`);
  if (next < 0) next = daysBetween(businessDate, `${year + 1}-${pad(m)}-${pad(d)}`);
  return next;
}

export type NpsTone = 'promoter' | 'passive' | 'detractor';
export const npsTone = (score: number): NpsTone => score >= 9 ? 'promoter' : score >= 7 ? 'passive' : 'detractor';
export const latestFeedback = (feedback: CustomerFeedback[] | null | undefined, count = 3) =>
  [...(feedback ?? [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, count);

const LABELS: Record<string, string> = { female: 'Female', male: 'Male', other: 'Other', single: 'Single', married: 'Married' };
/** Personal facts as label/value rows; rows without data are omitted. */
export function personalRows(personal: CustomerPersonal | null | undefined, businessDate: string, extra: { email?: string | null; secondMobile?: string | null; city?: string | null }) {
  const rows: { label: string; value: string }[] = [];
  const age = ageOn(personal?.dateOfBirth, businessDate);
  if (personal?.gender) rows.push({ label: 'Gender', value: LABELS[personal.gender] ?? personal.gender });
  if (age !== null) rows.push({ label: 'Age', value: `${age} yrs · ${shortDate(personal!.dateOfBirth, false)}` });
  if (personal?.maritalStatus) rows.push({ label: 'Marital status', value: LABELS[personal.maritalStatus] ?? personal.maritalStatus });
  if (personal?.anniversaryDate) rows.push({ label: 'Anniversary', value: shortDate(personal.anniversaryDate) });
  if (extra.email) rows.push({ label: 'Email', value: extra.email });
  if (extra.secondMobile) rows.push({ label: 'Second mobile', value: extra.secondMobile });
  if (extra.city) rows.push({ label: 'City', value: extra.city });
  return rows;
}

// ---------- Lead stage: derived from real records, never stored ----------
export const LEAD_STEPS = ['Open', 'Contacted', 'Callback set', 'Appt. booked', 'Closed'] as const;
const CLOSED: UnifiedOpportunity['lifecycle'][] = ['COMPLETED', 'DECLINED', 'SUPERSEDED', 'TERMINATED'];
export const activeAppointment = (activity: Pick<ActivityResult, 'appointments'> | null, vehicleId: string | null): Appointment | null =>
  activity?.appointments.filter(a => (a.status === 'CONFIRMED' || a.status === 'ARRIVED') && (!vehicleId || a.vehicleId === vehicleId))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0] ?? null;
export const openTasks = (activity: Pick<ActivityResult, 'tasks'> | null): FollowUpTask[] => activity?.tasks.filter(t => t.status === 'OPEN') ?? [];
export function leadStage(activity: Pick<ActivityResult, 'appointments' | 'tasks' | 'interactions'> | null, opportunities: Pick<UnifiedOpportunity, 'lifecycle'>[], vehicleId: string | null): number {
  if (opportunities.length && opportunities.every(o => CLOSED.includes(o.lifecycle))) return 4;
  if (activeAppointment(activity, vehicleId)) return 3;
  if (openTasks(activity).length) return 2;
  if (activity?.interactions.length) return 1;
  return 0;
}

// ---------- Alerts worth seeing before the pitch ----------
export type AlertTarget = 'complaints' | 'advice' | 'activity';
export type CustomerAlert = { key: string; label: string; tone: 'danger' | 'warn'; target: AlertTarget | null };
export function customerAlerts(summary: Pick<CustomerOpportunitySummary, 'signals' | 'outreachAllowed'> | null, complaints: Pick<Complaint, 'status'>[], feedback: CustomerFeedback[] | null | undefined, dnd: boolean): CustomerAlert[] {
  const codes = new Set((summary?.signals ?? []).filter(s => s.current !== false).map(s => s.code)), alerts: CustomerAlert[] = [];
  const open = complaints.filter(c => c.status !== 'RESOLVED').length;
  if (codes.has('TECHNICAL_ESCALATION')) alerts.push({ key: 'technical', label: 'Technical review', tone: 'danger', target: null });
  if (open) alerts.push({ key: 'complaint', label: open > 1 ? `${open} open complaints` : 'Open complaint', tone: 'danger', target: 'complaints' });
  else if (codes.has('UNRESOLVED_COMPLAINT')) alerts.push({ key: 'complaint', label: 'Open complaint', tone: 'danger', target: 'complaints' });
  if (codes.has('REPEATED_COMPLAINTS')) alerts.push({ key: 'repeat', label: 'Repeat complaints', tone: 'warn', target: 'complaints' });
  const last = latestFeedback(feedback, 1)[0];
  if (last && npsTone(last.score) === 'detractor') alerts.push({ key: 'nps', label: `Low NPS (${last.score})`, tone: 'warn', target: null });
  if (codes.has('NO_SHOW')) alerts.push({ key: 'noshow', label: 'Missed last visit', tone: 'warn', target: 'activity' });
  if (!dnd && (codes.has('CONTACT_RESTRICTION') || summary?.outreachAllowed === false)) alerts.push({ key: 'restricted', label: 'Contact restricted', tone: 'warn', target: null });
  return alerts;
}

// ---------- Vehicle campaigns: recalls and ECU (hex file) updates ----------
const isRecall = (r: unknown): r is VehicleRecall => !!r && typeof r === 'object' && typeof (r as VehicleRecall).id === 'string' && typeof (r as VehicleRecall).code === 'string' && typeof (r as VehicleRecall).name === 'string';
const isUpdate = (u: unknown): u is VehicleSoftwareUpdate => !!u && typeof u === 'object' && typeof (u as VehicleSoftwareUpdate).id === 'string' && typeof (u as VehicleSoftwareUpdate).ecuType === 'string' && typeof (u as VehicleSoftwareUpdate).nextVersion === 'string';
/** Open recalls (safety-critical first) and pending software updates. Tolerates older records without the fields. */
export function vehicleCampaigns(vehicle: Pick<Vehicle, 'recalls' | 'softwareUpdates'> | null | undefined): { recalls: VehicleRecall[]; updates: VehicleSoftwareUpdate[] } {
  const recalls = (Array.isArray(vehicle?.recalls) ? vehicle!.recalls : []).filter(isRecall).filter(r => r.status === 'open')
    .map(r => ({ ...r, parts: Array.isArray(r.parts) ? r.parts.filter(Boolean) : [], labour: Array.isArray(r.labour) ? r.labour.filter(Boolean) : [], issuedOn: typeof r.issuedOn === 'string' ? r.issuedOn : '', description: typeof r.description === 'string' ? r.description : '' }))
    .sort((a, b) => Number(b.severity === 'safety-critical') - Number(a.severity === 'safety-critical') || a.issuedOn.localeCompare(b.issuedOn));
  const updates = (Array.isArray(vehicle?.softwareUpdates) ? vehicle!.softwareUpdates : []).filter(isUpdate).filter(u => u.status === 'pending');
  return { recalls, updates };
}
export const recallHours = (r: Pick<VehicleRecall, 'labour'>) => { const h = (Array.isArray(r.labour) ? r.labour : []).reduce((sum, l) => sum + (l && Number.isFinite(l.hours) ? l.hours : 0), 0); return h > 0 ? Math.round(h * 10) / 10 : null; };
export const severityLabel = (severity: VehicleRecall['severity']) => severity === 'safety-critical' ? 'Safety-critical' : 'Compliance';
/** Recall / update rows for "Work to be done" in booking; ids are stable so the CRE can untick them. */
export function campaignWork(recalls: VehicleRecall[], updates: VehicleSoftwareUpdate[]): WorkItem[] {
  return [
    ...recalls.map(r => ({ id: `recall:${r.id}`, kind: 'recall' as const, label: `Recall ${r.code} · ${r.name}`, detail: `${severityLabel(r.severity)} · Free`, hours: recallHours(r) })),
    ...updates.map(u => ({ id: `software:${u.id}`, kind: 'software' as const, label: `ECU update ${u.ecuType} ${u.currentVersion} → ${u.nextVersion}`, detail: 'Software update · Free', hours: null })),
  ];
}
/** Alert chips for vehicle campaigns, shown before every other alert (job card order: recall, then hex update). */
export type CampaignAlert = { key: 'recall' | 'software'; label: string; tone: 'danger' | 'ok' };
export function campaignAlerts(recalls: VehicleRecall[], updates: VehicleSoftwareUpdate[]): CampaignAlert[] {
  const out: CampaignAlert[] = [];
  if (recalls.length) out.push({ key: 'recall', label: recalls.length > 1 ? `${recalls.length} recalls` : 'Recall', tone: 'danger' });
  if (updates.length) out.push({ key: 'software', label: updates.length > 1 ? `${updates.length} software updates` : 'Software update', tone: 'ok' });
  return out;
}

// ---------- Channels: what the CRE may use right now ----------
export type ChannelState = { channel: Channel; label: string; allowed: boolean; reason: string };
const CHANNEL_LABEL: Partial<Record<Channel, string>> = { call: 'Call', sms: 'SMS', whatsapp: 'WhatsApp', email: 'Email' };
export function channelStates(permissions: Pick<Permission, 'channel' | 'purpose' | 'permission'>[], preference: Pick<ContactPreference, 'doNotDisturb'> | null | undefined, has: { mobile: string | null; email: string | null }, demo: boolean): ChannelState[] {
  return (['call', 'sms', 'whatsapp', 'email'] as Channel[]).map(channel => {
    const label = CHANNEL_LABEL[channel]!;
    const rows = permissions.filter(p => p.channel === channel && p.purpose === 'service');
    const target = channel === 'email' ? has.email : has.mobile;
    const reason = preference?.doNotDisturb ? 'Do not disturb is on'
      : !target ? `No ${channel === 'email' ? 'email' : 'mobile'} on record`
        : rows.some(p => p.permission === 'denied') ? 'Customer said no to this channel'
          : !rows.some(p => p.permission === 'allowed') ? 'Permission not confirmed'
            : demo ? 'Demo contact · not callable' : '';
    return { channel, label, allowed: !reason, reason };
  });
}
export const channelHref = (channel: Channel, target: string) => {
  const digits = target.replace(/[^\d+]/g, '');
  return channel === 'call' ? `tel:${digits}` : channel === 'sms' ? `sms:${digits}` : channel === 'whatsapp' ? `https://wa.me/${digits.replace(/^\+/, '')}` : `mailto:${target}`;
};

// ---------- Contracts as cards ----------
export type ContractCard = { id: string; name: string; number: string; from: string; till: string; state: 'active' | 'expired' | 'pending' | 'cancelled'; daysLeft: number | null; amountPaise: number | null; renewalOpportunityId: string | null };
export function contractCards(contracts: CustomerContract[], products: Pick<ProductWindow, 'id' | 'name' | 'category'>[], opportunities: UnifiedOpportunity[], businessDate: string, vehicleId: string | null): ContractCard[] {
  const order = { active: 0, pending: 1, expired: 2, cancelled: 3 };
  return contracts.filter(c => !vehicleId || c.vehicleId === vehicleId).map(c => {
    const state: ContractCard['state'] = c.status === 'CANCELLED' ? 'cancelled' : c.status === 'PENDING' || c.validFrom.slice(0, 10) > businessDate ? 'pending' : c.status === 'EXPIRED' || c.validThrough.slice(0, 10) < businessDate ? 'expired' : 'active';
    const product = products.find(p => p.id === c.productId);
    const renewal = opportunities.find(o => o.opportunityType === 'CONTRACT' && !CLOSED.includes(o.lifecycle) && ((o.sourceType === 'CUSTOMER_CONTRACT' && o.sourceId === c.id) || (o.productId !== null && o.productId === c.productId)));
    return { id: c.id, name: product?.name ?? 'Service plan', number: c.contractNumber, from: c.validFrom, till: c.validThrough, state,
      daysLeft: state === 'active' ? daysBetween(businessDate, c.validThrough) : null, amountPaise: c.amountPaise, renewalOpportunityId: renewal?.id ?? null };
  }).sort((a, b) => order[a.state] - order[b.state] || a.till.localeCompare(b.till));
}

// ---------- Key dates worth a mention (next 60 days) ----------
export type KeyDate = { key: string; label: string; date: string; days: number; tone: 'late' | 'soon' | 'warm' };
export function keyDates(input: { serviceDue: string | null; contracts: ContractCard[]; personal: CustomerPersonal | null | undefined; businessDate: string }, window = 60): KeyDate[] {
  const out: KeyDate[] = [];
  if (input.serviceDue) { const days = daysBetween(input.businessDate, input.serviceDue); if (days <= window) out.push({ key: 'service', label: 'Service due', date: input.serviceDue, days, tone: days < 0 ? 'late' : 'soon' }); }
  const expiring = input.contracts.filter(c => c.state === 'active' && c.daysLeft !== null && c.daysLeft <= window).sort((a, b) => a.daysLeft! - b.daysLeft!)[0];
  if (expiring) out.push({ key: 'cover', label: `${expiring.name} ends`, date: expiring.till, days: expiring.daysLeft!, tone: 'soon' });
  for (const [key, label, iso] of [['birthday', 'Birthday', input.personal?.dateOfBirth], ['anniversary', 'Anniversary', input.personal?.anniversaryDate]] as const) {
    const days = daysUntilAnnual(iso, input.businessDate);
    if (days !== null && days <= window) out.push({ key, label, date: iso!, days, tone: 'warm' });
  }
  return out.slice(0, 3);
}
export const daysLabel = (days: number) => days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days > 0 ? `In ${days} days` : `${-days} day${days === -1 ? '' : 's'} late`;

// ---------- Rules-based call script (free, instant; English) ----------
/** A script line is a list of segments; `{ v }` segments are the personalised variables the UI highlights. */
export type ScriptSegment = string | { v: string };
export type ScriptBlock = { title: string; lines: ScriptSegment[][] };
export type ScriptNeed = { title: string; due: string; value: string | null; contract: boolean; offerPrice: string | null };
export type ScriptCampaigns = { recalls: Pick<VehicleRecall, 'code' | 'name' | 'severity' | 'labour'>[]; updates: Pick<VehicleSoftwareUpdate, 'ecuType' | 'nextVersion'>[] };
export function callScript(input: { customer: string; cre: string; dealer: string; vehicle: string; needs: ScriptNeed[]; slots: string[]; occasion: string | null; risk: boolean; campaigns?: ScriptCampaigns }): ScriptBlock[] {
  const blocks: ScriptBlock[] = [];
  const greeting: ScriptSegment[][] = [
    ['Good day, am I speaking with ', { v: input.customer }, '?'],
    ['This is ', { v: input.cre }, ' from ', { v: input.dealer }, ', about your ', { v: input.vehicle }, '.'],
  ];
  if (input.occasion) greeting.push(['Before anything else, ', { v: input.occasion }, '!']);
  blocks.push({ title: 'Greeting', lines: greeting });
  // Safety first: a recall is free, legally required and the strongest reason for the visit.
  const recalls = input.campaigns?.recalls ?? [], updates = input.campaigns?.updates ?? [];
  if (recalls.length || updates.length) {
    const lines: ScriptSegment[][] = recalls.map(r => { const hours = recallHours(r);
      return [r.severity === 'safety-critical' ? 'Your car is covered by a free safety recall: ' : 'Your car is part of a free manufacturer campaign: ', { v: `${r.name} (${r.code})` },
        '. It is done at no cost', ...(hours ? [', in about ', { v: `${hours} h` }] as ScriptSegment[] : []), '.']; });
    if (updates.length) lines.push([recalls.length ? 'On the same visit we will also install ' : 'We have a free software update for your car: ', { v: updates.map(u => `${u.ecuType} ${u.nextVersion}`).join(', ') }, '. It keeps the electronics running smoothly.']);
    blocks.push({ title: recalls.some(r => r.severity === 'safety-critical') ? 'Safety first' : 'Free campaign work', lines });
  }
  if (input.risk) blocks.push({ title: 'Acknowledge first', lines: [['I can see you had a concern with us recently. Is it fully sorted, or can I help with it today?']] });
  const service = input.needs.filter(n => !n.contract), contracts = input.needs.filter(n => n.contract);
  if (service.length) blocks.push({ title: 'Why I am calling', lines: service.map(n => ['Your ', { v: n.title }, ' is ', { v: dueWords(n.due) }, ...(n.value ? [', estimated at ', { v: n.value }] as ScriptSegment[] : []), '.']) });
  if (contracts.length) {
    const offer: ScriptSegment[] = [service.length ? 'While you are here, you are also eligible for ' : 'You are eligible for '];
    contracts.forEach((n, i) => { if (i) offer.push(i === contracts.length - 1 ? ' and ' : ', '); offer.push({ v: offerName(n.title) }); if (n.offerPrice) offer.push(` (${n.offerPrice})`); });
    offer.push(contracts.length > 1 ? '. They protect you from unplanned repair costs.' : '. It protects you from unplanned repair costs.');
    blocks.push({ title: 'Offer', lines: [offer] });
  }
  if (!service.length && !contracts.length && !recalls.length && !updates.length) blocks.push({ title: 'Why I am calling', lines: [['I wanted to check how your ', { v: input.vehicle }, ' is running and whether you need anything from us.']] });
  blocks.push({ title: 'Close', lines: [input.slots.length ? ['Shall I book it? I have ', { v: slotWords(input.slots) }, ' open.'] : ['Shall I book a convenient time for you?'], ['Thank you for your time.']] });
  return blocks;
}
/** "AMC service plan enrolment" → "AMC service plan": the product, not the paperwork. */
export const offerName = (title: string) => title.replace(/\s+(enrolment|enrollment|renewal|recovery)$/i, '').trim() || title;
/** Slots as {day, time}: "today at 10:00 am or 11:00 am", "today at 4:00 pm or tomorrow at 10:00 am". */
export function slotWords(slots: string[]) {
  const parsed = slots.map(s => { const m = /^(.*?) at (.*)$/.exec(s); return m ? { day: m[1]!, time: m[2]! } : { day: '', time: s }; });
  return parsed.map((p, i) => i > 0 && p.day === parsed[i - 1]!.day ? p.time : p.day ? `${p.day} at ${p.time}` : p.time).join(' or ');
}
/** "Today" → "due today", "In 3 days" → "due in 3 days", "5 days late" → "5 days overdue". */
export function dueWords(due: string) {
  const value = due.trim().toLowerCase();
  if (!value || value === '—') return 'due soon';
  if (value.endsWith(' late')) return value.replace(/ late$/, ' overdue');
  return `due ${value}`;
}
export const scriptText =(blocks: ScriptBlock[]) => blocks.map(b => `${b.title}\n${b.lines.map(l => l.map(s => typeof s === 'string' ? s : s.v).join('')).join('\n')}`).join('\n\n');

// ---------- Notes from real records ----------
export type NoteItem = { id: string; title: string; text: string; at: string; by: string };
export function customerNotes(activity: Pick<ActivityResult, 'interactions' | 'tasks'> | null): NoteItem[] {
  if (!activity) return [];
  const notes: NoteItem[] = [];
  for (const i of activity.interactions) {
    const text = [i.response, i.notes].map(v => v?.trim()).filter(Boolean).join(' · ');
    if (text) notes.push({ id: i.id, title: `${i.channel === 'call' ? 'Call' : i.channel.toUpperCase()} · ${i.status.replace(/_/g, ' ')}`, text, at: i.occurredAt, by: i.actorId });
  }
  for (const t of activity.tasks) {
    const text = [t.commitmentEvidence, t.notes].map(v => v?.trim()).filter(Boolean).join(' · ');
    if (text) notes.push({ id: t.id, title: `Callback · ${t.status.toLowerCase()}`, text, at: t.createdAt, by: t.actorId });
  }
  return notes.sort((a, b) => b.at.localeCompare(a.at));
}
