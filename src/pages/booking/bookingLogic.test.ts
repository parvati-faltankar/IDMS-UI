import { describe, expect, it } from 'vitest';
import { createDemoState, dealerDate, displayDate, emptyBookingForm, nextWorkingTime, suggestAction, vehicleCatalogue } from './bookingCatalogueData';
import type { BookingDocument, BookingFormData } from './bookingCatalogueData';
import { completeBookingFollowup, createBooking, getBookingAttention, isDateOnly, planBookingFollowup, validateBookingStep } from './bookingLogic';
import { emptyBookingFilters, filterBookings, parseQueuePreferences, sortBookings } from './bookingQueue';
import { parseBookingState } from './bookingStore';
const now = new Date('2026-12-11T12:00:00+05:30');
function validForm(): BookingFormData {
  return { ...emptyBookingForm(now), customerName: 'Demo Buyer', mobile: '9000000999', email: 'buyer@example.invalid', modelId: 'nexon', variant: 'Smart', colour: 'White', funding: 'Undecided', exchange: 'Undecided', deliveryChoice: 'undecided' };
}
function record(): BookingDocument {
  return { ...createDemoState(now).records[80], requestedDate: undefined, confirmedPromise: undefined, nextAction: { title: 'Customer update', ownerId: 'sales-1', dueAt: '2026-12-14T10:00' } };
}
describe('Booking dataset and browser storage', () => {
  it('initialises exactly 100 uniquely numbered, valid vehicle bookings', () => {
    const state = createDemoState(now);
    expect(state.records).toHaveLength(100);
    expect(new Set(state.records.map(row => row.id)).size).toBe(100);
    expect(new Set(state.records.map(row => row.number)).size).toBe(100);
    for (const row of state.records) {
      const model = vehicleCatalogue.find(model => model.id === row.modelId)!;
      expect(model.variants).toContain(row.variant); expect(model.colours).toContain(row.colour);
    }
    expect(parseBookingState(JSON.stringify(state))).toEqual(state);
  });
  it('preserves anchored dates, operational sources and drafts on reload', () => {
    const state = createDemoState(now);
    state.drafts = [{ id: 'draft-1', savedAt: now.toISOString(), step: 3, data: validForm() }];
    const loaded = parseBookingState(JSON.stringify(state))!;
    expect(loaded.initializedAt).toBe(now.toISOString());
    expect(loaded.records[0].confirmedPromise).toEqual(state.records[0].confirmedPromise);
    expect(loaded.drafts[0].data).toEqual(validForm());
  });
  it('rejects malformed data, duplicate numbers and unsafe nested values', () => {
    expect(parseBookingState('{')).toBeNull(); expect(parseBookingState('null')).toBeNull();
    const duplicate = createDemoState(now); duplicate.records[1].number = duplicate.records[0].number;
    expect(parseBookingState(JSON.stringify(duplicate))).toBeNull();
    const invalid = createDemoState(now); invalid.records[0].nextAction = { title: 'Broken', ownerId: 'sales-1', dueAt: '2026-02-30T10:00' };
    expect(parseBookingState(JSON.stringify(invalid))).toBeNull();
    const payment = createDemoState(now); payment.records[0].payment = { amount: -1, method: 'Cash', date: '2026-12-11', reference: '' };
    expect(parseBookingState(JSON.stringify(payment))).toBeNull();
    expect(parseBookingState(JSON.stringify({ ...createDemoState(now), drafts: [{ id: 'x', savedAt: now.toISOString(), step: 6, data: {} }] }))).toBeNull();
  });
  it('does not inherit the old service board mode or malformed preference types', () => {
    expect(parseQueuePreferences('{')).toEqual(parseQueuePreferences(null));
    expect(parseQueuePreferences(JSON.stringify({ view: 'grid', sort: 'bay', filters: { branch: [], dateBasis: 'service' } }))).toEqual(parseQueuePreferences(null));
  });
});
describe('India-time dates and booking validation', () => {
  it('uses dealership date across the UTC day boundary', () => {
    expect(dealerDate(new Date('2026-12-10T20:00:00Z'))).toBe('2026-12-11');
    expect(displayDate('2026-12-11T10:00')).toContain('10:00');
  });
  it('suggests the next Monday after Friday or weekend, rather than moving a saved deadline', () => {
    expect(nextWorkingTime(now)).toBe('2026-12-14T10:00');
    expect(nextWorkingTime(new Date('2026-12-13T12:00:00+05:30'))).toBe('2026-12-14T10:00');
  });
  it('rejects impossible dates but accepts leap days', () => {
    expect(isDateOnly('2026-02-30')).toBe(false); expect(isDateOnly('2028-02-29')).toBe(true);
  });
  it('requires customer name, a plausible mobile and email', () => {
    const form = validForm(); form.customerName = ''; form.mobile = '123'; form.email = 'invalid';
    expect(Object.keys(validateBookingStep(form, 1, now))).toEqual(expect.arrayContaining(['customerName', 'mobile', 'email']));
  });
  it('requires a compatible variant and colour', () => {
    const form = validForm(); form.variant = 'Not a variant'; form.colour = '';
    expect(validateBookingStep(form, 2, now)).toHaveProperty('variant');
    expect(validateBookingStep(form, 2, now)).toHaveProperty('colour');
  });
  it('accepts undecided delivery and no payment but requires an owner and future next action', () => {
    expect(validateBookingStep(validForm(), 3, now)).toEqual({});
    const invalid = { ...validForm(), actionOwnerId: '', actionDueAt: '2026-12-11T11:00' };
    expect(validateBookingStep(invalid, 3, now)).toHaveProperty('actionOwnerId');
    expect(validateBookingStep(invalid, 3, now)).toHaveProperty('actionDueAt');
  });
  it('validates optional payment without inventing verification or a delivery promise', () => {
    const form = { ...validForm(), paymentEnabled: true, paymentAmount: '11000', paymentMethod: 'Cash', paymentDate: '2026-12-11' };
    expect(validateBookingStep(form, 3, now)).toEqual({});
    const saved = createBooking(form, createDemoState(now).records, now);
    expect(saved.payment?.amount).toBe(11000); expect(saved.confirmedPromise).toBeUndefined(); expect(saved.state).toBe('Recorded');
    expect(saved.dependencies.find(item => item.name === 'Payment verification')?.state).toBe('Unknown');
    expect(validateBookingStep({ ...form, paymentAmount: '-1' }, 3, now)).toHaveProperty('paymentAmount');
    expect(validateBookingStep({ ...form, paymentDate: '2026-12-12' }, 3, now)).toHaveProperty('paymentDate');
  });
  it('records a tentative proposal separately and allocates a unique next number', () => {
    const records = createDemoState(now).records;
    const saved = createBooking({ ...validForm(), tentativeDate: '2026-12-18' }, records, now);
    expect(saved.number).toBe('BKG-2026-00101'); expect(saved.tentativeDate).toBe('2026-12-18');
    expect(saved.confirmedPromise).toBeUndefined(); expect(saved.requestedDate).toBeUndefined();
    expect(createBooking(validForm(), [...records, saved], now).number).toBe('BKG-2026-00102');
  });
  it('rejects midnight rollover input rather than silently moving its deadline', () => {
    expect(validateBookingStep({ ...validForm(), actionDueAt: '2026-12-14T24:00' }, 3, now)).toHaveProperty('actionDueAt');
  });
  it('suggests assistance from the answers and preserves the need to establish delivery', () => {
    expect(suggestAction({ funding: 'Finance needed', exchange: 'Yes', deliveryChoice: 'undecided' })).toContain('finance discussion and establish delivery');
    expect(suggestAction({ funding: 'Self-funded', exchange: 'Yes', deliveryChoice: 'date' })).toBe('Arrange exchange discussion');
  });
});
describe('Explainable queue and follow-up actions', () => {
  it('never describes a requested or tentative date as an overdue dealer promise', () => {
    const row = { ...record(), requestedDate: '2026-12-10', tentativeDate: '2026-12-10' };
    const reasons = getBookingAttention(row, now).reasons.join(' ');
    expect(reasons).toContain('Customer request'); expect(reasons).not.toContain('Confirmed delivery overdue');
  });
  it('ranks an overdue confirmed delivery before a follow-up and uses number as a stable tie-break', () => {
    const late = { ...record(), id: 'late', number: 'BKG-2026-00001', confirmedPromise: { date: '2026-12-10', source: 'Demo logistics', updatedAt: now.toISOString() } };
    const followup = { ...record(), id: 'followup', nextAction: { title: 'Update', ownerId: 'sales-1', dueAt: '2026-12-10T10:00' } };
    expect(sortBookings([followup, late], 'attention', now)[0].id).toBe('late');
    expect(sortBookings([{ ...late, number: 'BKG-2026-00002' }, late], 'attention', now)[0].number).toBe('BKG-2026-00001');
  });
  it('flags unknown dependency information inside the three-day window', () => {
    const row = { ...record(), confirmedPromise: { date: '2026-12-14', source: 'Demo logistics', updatedAt: now.toISOString() } };
    expect(getBookingAttention(row, now).priority).toBe(2);
    expect(getBookingAttention({ ...row, confirmedPromise: { ...row.confirmedPromise, date: '2026-12-15' } }, now).priority).toBe(7);
  });
  it('does not generate active attention for delivered or cancelled bookings', () => {
    for (const state of ['Delivered', 'Cancelled'] as const) expect(getBookingAttention({ ...record(), state }, now)).toMatchObject({ priority: 8, group: 'Completed', reasons: [state] });
  });
  it('completes only the follow-up and preserves operational information and its age', () => {
    const original = record(); const updated = completeBookingFollowup(original, now);
    expect(updated.nextAction).toBeUndefined(); expect(original.nextAction).toBeDefined();
    expect(updated.dependencies).toEqual(original.dependencies); expect(updated.confirmedPromise).toEqual(original.confirmedPromise);
    expect(getBookingAttention(updated, now).reasons).toContain('Next action not planned');
    expect(planBookingFollowup(updated, { title: 'New update', ownerId: 'sales-2', dueAt: '2026-12-14T10:00' }, now).dependencies).toEqual(original.dependencies);
  });
  it('prevents planning a past action or editing terminal follow-ups', () => {
    expect(() => planBookingFollowup(record(), { title: 'Update', ownerId: 'sales-1', dueAt: '2026-12-10T10:00' }, now)).toThrow();
    expect(() => planBookingFollowup({ ...record(), state: 'Delivered' }, { title: 'Update', ownerId: 'sales-1', dueAt: '2026-12-14T10:00' }, now)).toThrow();
  });
  it('keeps all 100 records available and filters complete data before paging', () => {
    const records = createDemoState(now).records;
    expect(filterBookings(records, 'all', '', emptyBookingFilters, now, 'sales-1')).toHaveLength(100);
    const mine = filterBookings(records, 'mine', '', emptyBookingFilters, now, 'sales-1');
    expect(mine.length).toBeGreaterThan(0); expect(mine.every(row => row.salespersonId === 'sales-1')).toBe(true);
    expect(filterBookings(records, 'all', records[70].email, emptyBookingFilters, now, 'sales-1').map(row => row.id)).toContain(records[70].id);
    const sorted = sortBookings(records, 'attention', now);
    expect(new Set(Array.from({ length: 4 }, (_, i) => sorted.slice(i * 25, i * 25 + 25)).flat().map(row => row.id)).size).toBe(100);
  });
  it('sorts newest bookings by their actual instant across timezone offsets', () => {
    const earlier = { ...record(), id: 'earlier', createdAt: '2026-12-11T06:00:00Z' };
    const later = { ...record(), id: 'later', createdAt: '2026-12-11T12:00:00+05:30' };
    expect(sortBookings([earlier, later], 'newest', now)[0].id).toBe('later');
  });
  it('keeps requested-date and confirmed-date filters distinct', () => {
    const row = { ...record(), requestedDate: '2026-12-12' };
    const filter = { ...emptyBookingFilters, from: '2026-12-12', to: '2026-12-12' };
    expect(filterBookings([row], 'all', '', filter, now, 'sales-1')).toHaveLength(1);
    expect(filterBookings([row], 'all', '', { ...filter, dateBasis: 'confirmed' }, now, 'sales-1')).toHaveLength(0);
  });
});
