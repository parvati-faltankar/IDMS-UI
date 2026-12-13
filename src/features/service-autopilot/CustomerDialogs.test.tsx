import { expect, it } from 'vitest';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { Appointment, ContactPreference, Customer360, OperationalContext } from '../../../packages/service-autopilot-contracts/src/index';
import { OperationsContext } from './OperationsContext';
import { bookingConcerns, bookingIssues, bookingSummary, buildBookingEngagement, compatibleWithService, customerSaidText, dayCapacity, defaultServiceType, freeServiceAllowed, freeServiceReason, linkableNeeds, slotPeriod, slotState, totalHours, type BookingEngagementArgs } from './bookingPayload';
import { BookAppointmentContent, dateChipLabel, istTime, shortDate } from './BookAppointmentDialog';
import { DoNotDisturbContent } from './DoNotDisturbDialog';
import { DND_REASONS } from './customerDialogs.types';

const ops: OperationalContext = { dealerId: 'demo-dealer', outletId: 'demo-outlet', synthetic: true, authentication: 'none', employees: [{ id: 'demo-cre-1', dealerId: 'demo-dealer', outletId: 'demo-outlet', code: 'SYN1', name: 'Synthetic Ravi 000001', role: 'CRE', active: true }],
  businessDate: '2026-12-10', operationalNow: '2026-12-10T03:30:00.000Z', calendarVersion: 1, policy: { operatingDays: [1, 2, 3, 4, 5, 6], opensAt: '09:00', closesAt: '17:00', breakFrom: '13:00', breakTo: '14:00', slotMinutes: 60, capacity: 3, horizonDays: 14, timezone: 'Asia/Kolkata', operationalTime: '09:00', closures: [], transportSupported: false, fatigueWindowHours: 24, fatigueMaxAttempts: 3 } };
const opportunities = [
  { id: 'free-1', opportunityType: 'SERVICE', serviceType: 'FREE', entitlement: 'ELIGIBLE', eligibility: 'ELIGIBLE', lifecycle: 'OPEN', milestoneLabel: '2nd free service' },
  { id: 'contract-1', opportunityType: 'CONTRACT', eligibility: 'ELIGIBLE', lifecycle: 'OPEN', title: 'Extended warranty' },
  { id: 'advice-1', opportunityType: 'FUTURE_ADVICE', eligibility: 'ELIGIBLE', lifecycle: 'OPEN', title: 'Brake pads' },
  { id: 'advice-done', opportunityType: 'FUTURE_ADVICE', eligibility: 'ELIGIBLE', lifecycle: 'COMPLETED', title: 'Wipers' },
  { id: 'advice-review', opportunityType: 'FUTURE_ADVICE', eligibility: 'REVIEW_REQUIRED', lifecycle: 'OPEN', title: 'Battery' },
];
const data = { customer: { id: 'demo-customer-000007', displayName: 'Synthetic Isha 000007', preferredChannel: 'whatsapp' }, selectedVehicleId: 'demo-vehicle-000007', businessDate: ops.businessDate,
  portfolio: [], context: { vehicle: { registration: 'MH12AB1234' }, ownership: { customerId: 'demo-customer-000007' } }, opportunities } as unknown as Customer360;
const base: BookingEngagementArgs = { operations: ops, actorId: 'demo-cre-1', data, context: { ownershipId: 'owner-7', sourceFingerprint: 'a'.repeat(64), operationalNow: ops.operationalNow },
  inbound: false, customerSaid: 'Yes, Tuesday 10:30 works', serviceType: 'PAID', concerns: 'Noise from brakes', date: '2026-12-15', slot: { id: 'slot-1', recordVersion: 4 }, linkedIds: ['advice-1'], accepted: true };
const slot = { active: true, remaining: 3, capacity: 3, startsAt: '2026-12-15T05:00:00.000Z' };
const wrap = (node: ReactNode, actorId = 'demo-cre-1') => renderToStaticMarkup(<MemoryRouter><OperationsContext.Provider value={{ operations: ops, actorId, setActorId: () => {} }}>{node}</OperationsContext.Provider></MemoryRouter>);

it('outbound booking is a connected, human-approved outbound engagement recorded as the phone call it was', () => {
  const v = buildBookingEngagement(base);
  expect(v).toMatchObject({ classification: 'outbound', classificationEvidence: '', channel: 'call', purpose: 'service', status: 'connected', humanApproved: true, response: base.customerSaid, notes: '', dispositions: [], followUp: null, ownershipId: 'owner-7' });
  expect(v.occurredAt).toBe('2026-12-10T03:30:00.000Z');
  expect(v.booking).toMatchObject({ serviceType: 'PAID', slotId: 'slot-1', expectedSlotVersion: 4, pickupRequired: false, dropRequired: false, customerAccepted: true, acceptanceEvidence: base.customerSaid, opportunityIds: ['advice-1'] });
  expect(v).not.toHaveProperty('idempotencyKey');
});
it('customer-initiated booking records the customer words as classification evidence on a call', () => {
  expect(buildBookingEngagement({ ...base, openCallback: true }).purpose).toBe('callback');
  expect(buildBookingEngagement(base).purpose).toBe('service');
  const v = buildBookingEngagement({ ...base, inbound: true, customerSaid: 'Customer called to book' });
  expect(v).toMatchObject({ classification: 'customer_initiated', classificationEvidence: 'Customer called to book', channel: 'call', response: 'Customer called to book' });
  expect(v.booking?.acceptanceEvidence).toBe('Customer called to book');
});
it('contract and unknown needs are never linked to a booking', () => {
  expect(buildBookingEngagement({ ...base, linkedIds: ['contract-1', 'advice-1', 'missing', 'advice-1'] }).booking?.opportunityIds).toEqual(['advice-1']);
  expect(linkableNeeds(data).map(o => o.id)).toEqual(['free-1', 'advice-1']);
});
it('slotState marks past, full, filling (remaining <= capacity/3) and open', () => {
  expect(slotState(slot, ops.operationalNow)).toBe('open');
  expect(slotState({ ...slot, remaining: 1 }, ops.operationalNow)).toBe('filling');
  expect(slotState({ ...slot, remaining: 2 }, ops.operationalNow)).toBe('open');
  expect(slotState({ ...slot, remaining: 0 }, ops.operationalNow)).toBe('full');
  expect(slotState({ ...slot, active: false }, ops.operationalNow)).toBe('full');
  expect(slotState({ ...slot, startsAt: ops.operationalNow }, ops.operationalNow)).toBe('past');
});
it('free service is allowed only with an eligible FREE service need', () => {
  expect(freeServiceAllowed(data)).toBe(true); expect(defaultServiceType(data)).toBe('FREE');
  const none = { opportunities: opportunities.filter(o => o.id !== 'free-1') } as unknown as Customer360;
  expect(freeServiceAllowed(none)).toBe(false); expect(defaultServiceType(none)).toBe('PAID');
});
it('bookingIssues returns short friendly messages and is empty for a complete booking', () => {
  expect(bookingIssues(buildBookingEngagement(base), slot, { operationalNow: ops.operationalNow })).toEqual([]);
  expect(bookingIssues(buildBookingEngagement({ ...base, slot: null }), undefined)).toEqual(['Pick a time slot']);
  expect(bookingIssues(buildBookingEngagement({ ...base, customerSaid: ' ' }), slot)).toEqual(['Write what the customer said']);
  expect(bookingIssues(buildBookingEngagement({ ...base, accepted: false }), slot)).toEqual(['Tick that the customer agreed']);
  expect(bookingIssues(buildBookingEngagement({ ...base, actorId: '' }), slot)[0]).toBe('Select your CRE profile first');
  expect(bookingIssues(buildBookingEngagement(base), { ...slot, remaining: 0 }, { operationalNow: ops.operationalNow })).toEqual(['That slot is no longer open — pick another']);
  expect(bookingIssues(buildBookingEngagement(base), slot, { doNotDisturb: true })[0]).toContain('Customer called us');
  expect(bookingIssues(buildBookingEngagement({ ...base, inbound: true }), slot, { doNotDisturb: true })).toEqual([]);
});
it('date and time labels are civil/IST and host-timezone independent', () => {
  expect(dateChipLabel('2026-12-10', '2026-12-10')).toBe('Today'); expect(dateChipLabel('2026-12-11', '2026-12-10')).toBe('Tomorrow'); expect(dateChipLabel('2026-12-14', '2026-12-10')).toBe('Mon 14');
  expect(shortDate('2026-12-15')).toBe('Tue 15 Dec'); expect(istTime('2026-12-15T05:00:00.000Z')).toBe('10:30');
});
it('book dialog shows the existing appointment with reschedule/cancel instead of a new booking form', () => {
  const appointment = { id: 'apt-1', customerId: data.customer.id, vehicleId: 'demo-vehicle-000007', status: 'CONFIRMED', serviceType: 'PAID', startsAt: '2026-12-15T05:00:00.000Z', concerns: 'Brake noise', recordVersion: 1 } as unknown as Appointment;
  const html = wrap(<BookAppointmentContent onClose={() => {}} onSaved={() => {}} onChanged={() => {}} data={data} selectedIds={[]} existingAppointment={appointment} doNotDisturb={false} />);
  expect(html).toContain('Already booked · Paid service · Tue 15 Dec 10:30 IST');
  expect(html).toContain('Reschedule'); expect(html).toContain('Cancel record');
  expect(html).not.toContain('Book appointment');
});
it('book dialog starts in "Customer called us" mode under do not disturb and offers chips, not forms', () => {
  const html = wrap(<BookAppointmentContent onClose={() => {}} onSaved={() => {}} onChanged={() => {}} data={data} selectedIds={['advice-1', 'contract-1']} existingAppointment={null} doNotDisturb />);
  expect(html).toContain('Customer called us'); expect(html).toContain('only bookings the customer asked for');
  expect(html).toContain('role="radiogroup"'); expect(html).toContain('Today'); expect(html).toContain('Tomorrow');
  expect(html).toContain('Free service'); expect(html).toContain('Brake pads'); expect(html).not.toContain('Extended warranty');
  // Redesign: the free-text "What did the customer say?" box and the "agreed" checkbox became "Customer said" chips.
  expect(html).toContain('Customer said'); expect(html).toContain('Agreed on call'); expect(html).toContain('Work to be done');
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Book appointment<\/button>/);
});
it('book dialog is disabled with a clear reason without a CRE or verified ownership', () => {
  const props = { onClose: () => {}, onSaved: () => {}, onChanged: () => {}, selectedIds: [], existingAppointment: null, doNotDisturb: false };
  expect(wrap(<BookAppointmentContent {...props} data={data} />, '')).toContain('Select your CRE profile first');
  expect(wrap(<BookAppointmentContent {...props} data={{ ...data, context: null }} />)).toContain('Vehicle ownership isn&#x27;t verified yet');
});
it('do not disturb enable mode lists all six reasons with a disabled confirm', () => {
  const html = wrap(<DoNotDisturbContent onClose={() => {}} onSaved={() => {}} customerId="c1" customerName="Isha" actorId="demo-cre-1" current={null} />);
  for (const r of DND_REASONS) expect(html).toContain(r.label);
  expect(DND_REASONS).toHaveLength(6);
  expect(html.match(/aria-pressed="false"/g)).toHaveLength(6);
  expect(html).toContain('Calls, SMS and WhatsApp to this customer will be blocked');
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Turn on do not disturb<\/button>/);
});
it('do not disturb undo mode shows the current block and offers "Allow contact again"', () => {
  const current: ContactPreference = { doNotDisturb: true, reason: 'wrong_number', remark: 'Number belongs to someone else', recordedBy: 'demo-cre-1', recordedAt: '2026-12-09T05:00:00.000Z', previousPermissions: [], history: [] };
  const html = wrap(<DoNotDisturbContent onClose={() => {}} onSaved={() => {}} customerId="c1" customerName="Isha" actorId="demo-cre-1" current={current} />);
  expect(html).toContain('Allow contact again'); expect(html).toContain('Wrong number'); expect(html).toContain('Number belongs to someone else'); expect(html).toContain('Ravi');
  expect(html).not.toContain('Asked not to be called');
});
it('review fix: a linked FREE service need blocks a PAID booking with a clear message (backend SERVICE_TYPE_MISMATCH)', () => {
  const free = opportunities.find(o => o.id === 'free-1')!;
  expect(compatibleWithService(free, 'PAID')).toBe(false);
  expect(compatibleWithService(free, 'INSPECTION')).toBe(true);
  const v = buildBookingEngagement({ ...base, linkedIds: ['free-1'], serviceType: 'PAID' });
  expect(bookingIssues(v, slot, { operationalNow: ops.operationalNow, opportunities })).toContain('A linked service need does not match this service type');
});

const wslot = (date: string, startsAt: string, remaining = 3, active = true) => ({ date, startsAt, remaining, capacity: 3, active });
it('dayCapacity counts only bookable slots on that date', () => {
  const slots = [wslot('2026-12-15', '2026-12-15T04:30:00.000Z'), wslot('2026-12-15', '2026-12-15T05:30:00.000Z', 1), wslot('2026-12-15', '2026-12-15T06:30:00.000Z', 0),
    wslot('2026-12-15', '2026-12-15T07:30:00.000Z', 3, false), wslot('2026-12-16', '2026-12-16T04:30:00.000Z'), wslot('2026-12-10', '2026-12-10T03:00:00.000Z')];
  expect(dayCapacity(slots, '2026-12-15', ops.operationalNow)).toBe(2);
  expect(dayCapacity(slots, '2026-12-16', ops.operationalNow)).toBe(1);
  expect(dayCapacity(slots, '2026-12-10', ops.operationalNow)).toBe(0);
  expect(dayCapacity(slots, '2026-12-20', ops.operationalNow)).toBe(0);
});
it('slotPeriod groups IST morning, afternoon and evening', () => {
  expect(slotPeriod('2026-12-15T05:29:00.000Z')).toBe('Morning'); expect(slotPeriod('2026-12-15T06:30:00.000Z')).toBe('Afternoon');
  expect(slotPeriod('2026-12-15T10:29:00.000Z')).toBe('Afternoon'); expect(slotPeriod('2026-12-15T10:30:00.000Z')).toBe('Evening');
});
it('bookingSummary is one line and omits missing parts', () => {
  expect(bookingSummary({ dateLabel: 'Tue 16 Dec', time: '10:00', serviceLabel: 'Paid service', jobs: 3, hours: 2.5 })).toBe('Tue 16 Dec · 10:00 · Paid service · 3 jobs · ~2.5 h');
  expect(bookingSummary({ dateLabel: 'Tue 16 Dec', time: null, serviceLabel: 'Free service', jobs: 1, hours: null })).toBe('Tue 16 Dec · Free service · 1 job');
  expect(bookingSummary({ dateLabel: 'Tue 16 Dec', time: '10:00', serviceLabel: 'Paid service', jobs: 0, hours: 2 })).toBe('Tue 16 Dec · 10:00 · Paid service · ~2 h');
  expect(totalHours([{ hours: 1 }, { hours: null }, { hours: 1.5 }])).toBe(2.5); expect(totalHours([{ hours: null }])).toBeNull();
});
it('concerns text starts with extra-work labels verbatim, then typed concerns, and is clipped to 1000', () => {
  expect(bookingConcerns(['Recall R-2026-014 · Airbag inflator replacement'], ['Brake noise', ' '])).toBe('Recall R-2026-014 · Airbag inflator replacement; Brake noise');
  expect(bookingConcerns([], [])).toBe('');
  expect(bookingConcerns([], ['x'.repeat(1500)])).toHaveLength(1000);
  const many = bookingConcerns(Array.from({ length: 20 }, (_, i) => `Recall R-2026-${100 + i} · ${'Long campaign description '.repeat(2)}`), ['Brake noise when cold']);
  expect(many.endsWith('Brake noise when cold')).toBe(true);
  expect(many).toMatch(/\+\d+ more campaign items/);
  expect(many.length).toBeLessThanOrEqual(1000);
  const v = buildBookingEngagement({ ...base, concerns: bookingConcerns(['EMS v2.14 → v2.18'], ['Noise']) });
  expect(v.booking?.concerns).toBe('EMS v2.14 → v2.18; Noise');
});
it('customer said chips and note become the response and acceptance evidence', () => {
  expect(customerSaidText(['Agreed on call', 'Needs pickup'], ' Saturday ')).toBe('Agreed on call; Needs pickup; Saturday');
  expect(customerSaidText([], ' ')).toBe('');
  expect(customerSaidText([], 'y'.repeat(900))).toHaveLength(500);
});
it('free service reason is plain and only shown when Free is not offered', () => {
  expect(freeServiceReason(data)).toBe('');
  expect(freeServiceReason({ opportunities: [] } as unknown as Customer360)).toBe('No free service due on this vehicle');
  const none = { ...data, opportunities: opportunities.filter(o => o.id !== 'free-1') } as unknown as Customer360;
  const html = wrap(<BookAppointmentContent onClose={() => {}} onSaved={() => {}} onChanged={() => {}} data={none} selectedIds={[]} existingAppointment={null} doNotDisturb={false} />);
  expect(html).toContain('No free service due on this vehicle');
});
it('book dialog lists extra work rows with detail and hours', () => {
  const extraWork = [{ id: 'recall-1', kind: 'recall' as const, label: 'Recall R-2026-014 · Airbag', detail: 'Safety-critical · Free', hours: 1.5 }];
  const html = wrap(<BookAppointmentContent onClose={() => {}} onSaved={() => {}} onChanged={() => {}} data={data} selectedIds={[]} existingAppointment={null} doNotDisturb={false} extraWork={extraWork} />);
  expect(html).toContain('Recall R-2026-014 · Airbag'); expect(html).toContain('Safety-critical · Free · ~1.5 h'); expect(html).toContain('Remove Recall R-2026-014 · Airbag'); expect(html).toContain('~1.5 h');
});
