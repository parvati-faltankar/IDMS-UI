import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { mkdtempSync, copyFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import type * as C from '@service-autopilot/contracts';
import { MetadataStore } from '../dist/database.js';
import { SqliteCrmRepository } from '../dist/repositories/crmRepository.js';
import { CommercialCoordinator } from '../dist/services/commercialCoordinator.js';
import { CrmService } from '../dist/services/crmService.js';
import { EngagementService } from '../dist/services/engagementService.js';
import { seedSynthetic, customerId, vehicleId } from '../dist/seeds/functionalSeed.js';
import { seedCommercial } from '../dist/seeds/commercialSeed.js';
import { DomainError, customerSchema, doNotDisturbSchema } from '../dist/domain/validation.js';
import { communication } from '../dist/domain/serviceEngine.js';
import { createApp } from '../dist/app.js';
import { engagementSchema, bookingSchema, followUpSchema, calendarPolicySchema } from '../dist/domain/engagementValidation.js';
const scope = { dealerId: 'demo-dealer', outletId: 'demo-outlet' };
const clock = { today: () => '2026-12-10', now: () => '2026-12-10T03:30:00.000Z', timezone: 'Asia/Kolkata' };
const root = mkdtempSync(join(tmpdir(), 'service-autopilot-p04-tests-'));
const basePath = join(root, 'base.sqlite'), base = new MetadataStore(basePath); base.migrate();
const baseCore = new SqliteCrmRepository(base.connection, scope); seedSynthetic(baseCore, clock.today());
const baseCoordinator = new CommercialCoordinator(baseCore, clock); seedCommercial(baseCoordinator.repository, clock); new CrmService(baseCore, clock, baseCoordinator).generateBatch();
new EngagementService(baseCore, clock).initialize(); base.connection.exec('PRAGMA wal_checkpoint(TRUNCATE)'); base.close();
after(() => { assert.ok(root.startsWith(tmpdir()) && root.includes('service-autopilot-p04-tests-')); rmSync(root, { recursive: true, force: true }); });
let serial = 0;
function fixture() {
  const path = join(root, `test-${++serial}.sqlite`); copyFileSync(basePath, path); const store = new MetadataStore(path);
  const core = new SqliteCrmRepository(store.connection, scope), coordinator = new CommercialCoordinator(core, clock), service = new EngagementService(core, clock);
  return { path, store, core, coordinator, service, close: () => store.close() };
}
type Fixture = ReturnType<typeof fixture>;
const paidId = 'opp_c4f924a269d9c784cbff6930', rsaId = 'opp_29d6c803c26b653a2c27f490', brakeId = 'opp_408da7588d9a08fd0e43bfa7';
function command(x: Fixture, index = 7): C.ReviewedEngagement {
  const ctx = x.service.draftContext(customerId(index), vehicleId(index));
  return { ...scope, idempotencyKey: `test-command-${++serial}`, actorId: 'demo-cre-1', customerId: customerId(index), vehicleId: vehicleId(index), ownershipId: ctx.ownershipId,
    sourceFingerprint: ctx.sourceFingerprint, humanApproved: true, classification: 'customer_initiated', classificationEvidence: 'Synthetic customer initiated this call for this service request.',
    channel: 'call', purpose: 'service', status: 'connected', occurredAt: ctx.operationalNow,
    response: 'I can bring my vehicle on Saturday at 2 PM. I want the paid service. I do not want RSA today. Please leave the brake discussion for later.', notes: '', dispositions: [], followUp: null, booking: null };
}
function slot(x: Fixture, time = '14:00', date = '2026-12-12') { return x.service.calendar(date, '2026-12-13', 'demo-cre-1').slots.find(s => s.startsAt === new Date(`${date}T${time}:00+05:30`).toISOString())!; }
function booking(x: Fixture, slotTime = '14:00'): C.BookingInput { const s = slot(x, slotTime); return { serviceType: 'PAID', concerns: '', date: s.date, slotId: s.id, expectedSlotVersion: s.recordVersion,
  pickupRequired: false, dropRequired: false, transportInstructions: '', opportunityIds: [], customerAccepted: true, acceptanceEvidence: 'Customer explicitly accepts paid service, Saturday 2 PM, self-drop.' }; }
function op(x: Fixture, id = paidId): C.UnifiedOpportunity { return JSON.parse(String(x.store.connection.prepare('SELECT data FROM opportunities WHERE id=?').get(id)?.data)) as C.UnifiedOpportunity; }
function outcome(x: Fixture, id: string, result: C.ReviewedOutcome): C.OpportunityAction { return { opportunityId: id, expectedVersion: op(x, id).recordVersion, outcome: result, evidence: 'Actual synthetic customer response reviewed for this opportunity.', permanentScope: 'none', callbackAgreed: false }; }
function callback(_x: Fixture): C.FollowUpInput { return { type: 'CALLBACK', purpose: 'callback', assignedCreId: 'demo-cre-1', dueAt: '2026-12-11T04:30:00.000Z', commitmentEvidence: 'Customer explicitly agreed tomorrow at 10 AM.', notes: '', opportunityIds: [paidId] }; }
function expectFailure(action: () => unknown, code?: string) { assert.throws(action, (e: unknown) => e instanceof DomainError && (!code || e.code === code)); }
function count(x: Fixture, table: string) { return Number(x.store.connection.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n); }
function snapshot(x: Fixture) { return Object.fromEntries(['customer_interactions', 'interaction_opportunities', 'follow_up_tasks', 'appointments', 'appointment_history', 'operational_audit_events', 'command_receipts', 'opportunity_dispositions', 'opportunities', 'appointment_slots', 'customer_opportunity_summaries'].map(t => [t, x.store.connection.prepare(`SELECT * FROM ${t} ORDER BY 1`).all()])); }

test('P04 flagship atomic reviewed interaction preserves unmentioned brake and second vehicle; no conversion or revenue', () => {
  const x = fixture(); try {
    const original = x.coordinator.repository.customerOpportunities(customerId(7)); const before = original.filter(o => o.id !== paidId && o.id !== rsaId);
    const v = command(x); v.dispositions = [outcome(x, paidId, 'accepted'), outcome(x, rsaId, 'declined')]; v.booking = { ...booking(x), opportunityIds: [paidId] };
    const result = x.service.save(v); assert.equal(result.appointment?.status, 'CONFIRMED'); assert.equal(result.appointment?.startsAt, '2026-12-12T08:30:00.000Z');
    assert.equal(op(x, paidId).lifecycle, 'IN_PROGRESS'); assert.equal(op(x, rsaId).lifecycle, 'DECLINED');
    for (const other of before) assert.deepEqual(op(x, other.id), other);
    assert.equal(op(x, brakeId).lifecycle, 'OPEN'); assert.equal(count(x, 'opportunity_dispositions'), 2); assert.equal(count(x, 'command_receipts'), 1);
    assert.ok(count(x, 'operational_audit_events') >= 4); assert.equal(slot(x).occupied, 1); assert.equal(result.task, null);
    assert.equal(count(x, 'service_history'), 47); assert.deepEqual(x.store.connection.prepare('PRAGMA foreign_key_check').all(), []);
    const activity = x.service.activity(v.customerId, v.vehicleId); assert.equal(activity.interactions[0]!.id, result.interaction.id); assert.equal(activity.appointments[0]!.id, result.appointment!.id);
    assert.ok(!x.coordinator.repository.customerOpportunities(customerId(7)).some(o => [paidId, rsaId].includes(o.id) && o.lifecycle === 'COMPLETED'));
  } finally { x.close(); }
});
const invalidFields: [string, (v: C.ReviewedEngagement) => void][] = [
  ['required customer missing', v => { delete (v as Partial<C.ReviewedEngagement>).customerId; }], ['null actor', v => Object.assign(v, { actorId: null })],
  ['empty actor', v => { v.actorId = ''; }], ['whitespace customer', v => { v.customerId = '   '; }], ['invalid ID', v => { v.vehicleId = '../unsafe'; }],
  ['invalid channel', v => Object.assign(v, { channel: 'telegram' })], ['invalid purpose', v => Object.assign(v, { purpose: 'sales' })], ['invalid status', v => Object.assign(v, { status: 'done' })],
  ['empty response', v => { v.response = ''; }], ['whitespace response', v => { v.response = '   '; }], ['null response', v => Object.assign(v, { response: null })],
  ['response 2001', v => { v.response = 'a'.repeat(2001); }], ['notes 2001', v => { v.notes = 'a'.repeat(2001); }], ['missing approval', v => Object.assign(v, { humanApproved: false })],
  ['missing inbound classification evidence', v => { v.classificationEvidence = ' '; }], ['null occurredAt', v => Object.assign(v, { occurredAt: null })], ['invalid occurredAt', v => { v.occurredAt = '2026-02-30'; }],
  ['future interaction', v => { v.occurredAt = '2026-12-11T00:00:00Z'; }], ['incorrect dealer', v => { v.dealerId = 'other'; }], ['incorrect outlet', v => { v.outletId = 'other'; }],
  ['missing ownership', v => { v.ownershipId = null; }], ['unverified ownership reference', v => { v.ownershipId = 'not-current'; }], ['different customer vehicle', v => { v.vehicleId = vehicleId(1); }],
];
for (const [name, mutate] of invalidFields) test(`P04 field ${name}`, () => { const x = fixture(); try { const v = command(x); mutate(v); const before = snapshot(x); expectFailure(() => x.service.save(v)); assert.deepEqual(snapshot(x), before); } finally { x.close(); } });
test('P04 minimum and maximum response/notes and trimming boundaries', () => { const x = fixture(); try { for (const value of [' a ', 'a'.repeat(2000)]) { const v = command(x); v.response = value; v.notes = 'n'.repeat(2000); const r = x.service.save(v); assert.equal(r.interaction.response, value.trim()); assert.equal(r.interaction.notes.length, 2000); } } finally { x.close(); } });
test('P04 inactive CRE and non-CRE fail server validation', () => { const x = fixture(); try { for (const patch of [{ active: false }, { role: 'MANAGER' }]) { const actor = x.core.referenceData().employees[0]!; x.core.saveEmployee({ ...actor, ...patch }); expectFailure(() => x.service.save(command(x)), 'ACTIVE_CRE_REQUIRED'); x.core.saveEmployee({ ...actor, active: true, role: 'CRE' }); } } finally { x.close(); } });
test('P04 source fingerprint rejects source edits inside transaction', () => { const x = fixture(); try { const v = command(x), profile = x.core.profile(v.customerId); x.core.saveCustomer({ ...profile, customer: { ...profile.customer, sourceVersion: 'new-source' } }); expectFailure(() => x.service.save(v), 'OPERATIONAL_CONFLICT'); assert.equal(count(x, 'customer_interactions'), 0); } finally { x.close(); } });
for (const state of ['denied', 'unknown'] as const) test(`P04 ${state} purpose consent rejects outbound but classified inbound/internal records grant no new permission`, () => { const x = fixture(); try {
  const p = x.core.profile(customerId(7)); x.core.saveCustomer({ ...p, permissions: p.permissions.map(item => ({ ...item, permission: state })) });
  const v = command(x); v.classification = 'outbound'; expectFailure(() => x.service.save(v), 'CONTACT_NOT_PERMITTED');
  const incoming = command(x); x.service.save(incoming); const internal = command(x); internal.classification = 'internal_review'; x.service.save(internal);
  assert.deepEqual(x.core.profile(p.customer.id).permissions.map(p => p.permission), p.permissions.map(() => state));
} finally { x.close(); } });
test('P04 no permission records cannot authorize outbound', () => { const x = fixture(); try { x.store.connection.prepare('DELETE FROM contact_permissions WHERE customer_id=?').run(customerId(7)); const v = command(x); v.classification = 'outbound'; expectFailure(() => x.service.save(v), 'CONTACT_NOT_PERMITTED'); } finally { x.close(); } });
test('P04 outbound purpose/channel gates remain independent', () => { const x = fixture(); try {
 const v = command(x); v.classification = 'outbound'; v.channel = 'email'; expectFailure(() => x.service.save(v), 'CONTACT_NOT_PERMITTED');
 for(const index of [6,10]){
  const profile=x.core.profile(customerId(index));x.store.connection.prepare('DELETE FROM contact_permissions WHERE customer_id=?').run(profile.customer.id);
  x.core.saveCustomer({...profile,customer:{...profile.customer,status:'active',preferredChannel:'call'},permissions:['service','promotion'].map(purpose=>({id:`p04-permit-${index}-${purpose}`,customerId:profile.customer.id,contactId:null,channel:'call' as const,purpose:purpose as 'service'|'promotion',permission:'allowed' as const,source:'Explicit synthetic test permission',recordedAt:'2026-12-10T00:00:00Z'}))});
  const outbound=command(x,index);outbound.classification='outbound';outbound.purpose=index===6?'service':'promotion';expectFailure(()=>x.service.save(outbound),index===6?'INTERNAL_SAFETY_REVIEW_REQUIRED':'COMPLAINT_RECOVERY_FIRST');
 }
} finally { x.close(); } });
test('P04 same-customer cross-vehicle, cross-customer links and duplicate dispositions reject', () => { const x = fixture(); try {
  for (const id of [x.coordinator.repository.customerOpportunities(customerId(7)).find(o => o.vehicleId === vehicleId(47))!.id, x.coordinator.repository.customerOpportunities(customerId(1))[0]!.id]) { const v = command(x); v.dispositions = [outcome(x, id, 'accepted')]; expectFailure(() => x.service.save(v), 'OPPORTUNITY_CONTEXT_MISMATCH'); }
  const v = command(x); v.dispositions = [outcome(x, paidId, 'accepted'), outcome(x, paidId, 'declined')]; expectFailure(() => x.service.save(v), 'VALIDATION_ERROR');
} finally { x.close(); } });
test('P04 stale opportunity version and invalid conversational completed outcome reject', () => { const x = fixture(); try { const v = command(x); v.dispositions = [outcome(x, paidId, 'accepted')]; v.dispositions[0]!.expectedVersion++; expectFailure(() => x.service.save(v), 'OPERATIONAL_CONFLICT'); Object.assign(v.dispositions[0]!, { expectedVersion: op(x).recordVersion, outcome: 'COMPLETED' }); expectFailure(() => x.service.save(v), 'VALIDATION_ERROR'); } finally { x.close(); } });
test('P04 discussed, unchanged and deferred without agreed callback preserve commercial record exactly', () => { const x = fixture(); try { for (const result of ['discussed', 'unchanged', 'deferred'] as const) { const before = op(x), v = command(x); v.dispositions = [outcome(x, paidId, result)]; x.service.save(v); assert.deepEqual(op(x), before); assert.equal(count(x, 'follow_up_tasks'), 0); } } finally { x.close(); } });
test('P04 explicit permanent decline persists P02 scope and cannot be overwritten by acceptance', () => { const x = fixture(); try { const v = command(x); v.dispositions = [{ ...outcome(x, paidId, 'declined'), permanentScope: 'customer_vehicle' }]; x.service.save(v); const record = JSON.parse(String(x.store.connection.prepare('SELECT data FROM opportunity_dispositions').get()?.data)) as C.Disposition; assert.equal(record.permanentScope, 'customer_vehicle'); const next = command(x); next.dispositions = [outcome(x, paidId, 'accepted')]; expectFailure(() => x.service.save(next)); } finally { x.close(); }
 const y=fixture();try{for(const id of [paidId,rsaId]){for(const result of ['declined','accepted']as const){const v=command(y);v.dispositions=[outcome(y,id,result)];y.service.save(v);}assert.equal(op(y,id).lifecycle,'IN_PROGRESS');assert.ok(!op(y,id).suppressionReasons.includes('PRESERVED_HUMAN_DECLINE'));new CrmService(y.core,clock,y.coordinator).reevaluateVehicle(vehicleId(7));assert.equal(op(y,id).lifecycle,'IN_PROGRESS');}}finally{y.close();}
});
test('P04 permanent scope on acceptance and missing evidence reject', () => { const x = fixture(); try { const v = command(x); v.dispositions = [{ ...outcome(x, paidId, 'accepted'), permanentScope: 'vehicle' }]; expectFailure(() => x.service.save(v), 'VALIDATION_ERROR'); v.dispositions = [{ ...outcome(x, paidId, 'declined'), evidence: '  ' }]; expectFailure(() => x.service.save(v), 'VALIDATION_ERROR'); } finally { x.close(); } });
test('P04 missing conditional agreed callback fields reject; agreed deferral persists task and DEFERRED', () => { const x = fixture(); try { const v = command(x); v.dispositions = [{ ...outcome(x, paidId, 'deferred'), callbackAgreed: true }]; expectFailure(() => x.service.save(v), 'VALIDATION_ERROR'); v.followUp = callback(x); const r = x.service.save(v); assert.equal(r.task?.status, 'OPEN'); assert.equal(op(x).lifecycle, 'DEFERRED'); assert.equal(r.task?.opportunityIds[0], paidId); } finally { x.close(); } });
for (const dueAt of ['2026-12-09T00:00:00Z', '2026-12-10T03:30:00Z', 'not-a-date']) test(`P04 callback invalid/past boundary ${dueAt}`, () => { const x = fixture(); try { const v = command(x); v.followUp = { ...callback(x), dueAt }; expectFailure(() => x.service.save(v)); } finally { x.close(); } });
test('P04 non-connected and internal review cannot assert accepted intent, booking or customer commitment', () => { const x = fixture(); try { for (const patch of [{ status: 'no_answer' }, { classification: 'internal_review' }]) { const v = command(x); Object.assign(v, patch); v.booking = booking(x); expectFailure(() => x.service.save(v), 'VALIDATION_ERROR'); } } finally { x.close(); } });
const badBookings: [string, (b: C.BookingInput, x: Fixture) => void][] = [
  ['explicit acceptance required', b => { b.customerAccepted = false; }], ['evidence required', b => { b.acceptanceEvidence = ' '; }], ['concerns 1001', b => { b.concerns = 'x'.repeat(1001); }],
  ['past appointment date', b => { b.date = '2026-12-09'; }], ['invalid calendar date', b => { b.date = '2026-02-30'; }], ['outside horizon', b => { b.date = '2026-12-24'; }],
  ['stale slot', b => { b.expectedSlotVersion++; }], ['closed slot', (b, x) => { Object.assign(b, booking(x, '11:00')); }], ['missing slot ID', b => { b.slotId = ''; }],
  ['unknown slot ID', b => { b.slotId = 'unknown'; }], ['pickup without instructions', b => { b.pickupRequired = true; }], ['unsupported transport', b => { b.dropRequired = true; b.transportInstructions = 'Customer address'; }],
  ['transport length 501', b => { b.transportInstructions = 'x'.repeat(501); }], ['free entitlement unavailable', b => { b.serviceType = 'FREE'; }], ['contract linkage invalid', b => { b.opportunityIds = [rsaId]; }],
  ['cross-vehicle linked opportunity', (b, x) => { b.opportunityIds = [x.coordinator.repository.customerOpportunities(customerId(7)).find(o => o.vehicleId === vehicleId(47))!.id]; }],
];
for (const [name, mutate] of badBookings) test(`P04 booking ${name} rolls back intended interaction/dispositions/tasks/audit`, () => { const x = fixture(); try { const v = command(x); v.booking = booking(x); mutate(v.booking, x); v.dispositions = [outcome(x, paidId, 'accepted')]; v.followUp = callback(x); const before = snapshot(x); expectFailure(() => x.service.save(v)); assert.deepEqual(snapshot(x), before); } finally { x.close(); } });
test('P04 concerns 1000 and acceptance/cancellation evidence 500 accepted, 501 rejected', () => { const x = fixture(); try { const v = command(x); v.booking = { ...booking(x), concerns: 'x'.repeat(1000), acceptanceEvidence: 'e'.repeat(500) }; const a = x.service.save(v).appointment!; const c = { ...scope, actorId: v.actorId, idempotencyKey: 'cancel-boundary', expectedVersion: 1, action: 'CANCELLED', evidence: 'e'.repeat(501), booking: null, sourceFingerprint: null }; expectFailure(() => x.service.transitionAppointment(a.id, c), 'VALIDATION_ERROR'); c.evidence = 'e'.repeat(500); x.service.transitionAppointment(a.id, c); } finally { x.close(); } });
test('P04 full slot and duplicate active vehicle booking conflict; retry is idempotent and changed payload fails', () => { const x = fixture(); try {
  const v = command(x); v.booking = booking(x); const first = x.service.save(v); const again = x.service.save(JSON.parse(JSON.stringify(v))); assert.equal(again.replayed, true); assert.equal(again.interaction.id, first.interaction.id); assert.equal(slot(x).occupied, 1);
  expectFailure(() => x.service.save({ ...v, notes: 'changed' }), 'IDEMPOTENCY_KEY_REUSED');
  const duplicate = command(x); duplicate.booking = booking(x); expectFailure(() => x.service.save(duplicate), 'OPERATIONAL_CONFLICT');
  const second = command(x, 1); second.booking = booking(x); x.service.save(second); assert.equal(slot(x).remaining, 0);
  const third = command(x, 2); third.booking = booking(x); const before = snapshot(x); expectFailure(() => x.service.save(third), 'OPERATIONAL_CONFLICT'); assert.deepEqual(snapshot(x), before);
} finally { x.close(); } });
test('P04 rescheduling releases source and reserves target atomically; cancel restores capacity and terminal actions reject', () => { const x = fixture(); try {
  const v = command(x); v.booking = booking(x); const a = x.service.save(v).appointment!;
  const action = { ...scope, actorId: v.actorId, idempotencyKey: 'reschedule-1', expectedVersion: 1, action: 'RESCHEDULED', evidence: 'Customer requests a new slot.', booking: booking(x, '15:00'), sourceFingerprint: x.service.draftContext(v.customerId, v.vehicleId).sourceFingerprint };
  const r = x.service.transitionAppointment(a.id, action); assert.equal(r.appointment.status, 'RESCHEDULED'); assert.equal(slot(x).occupied, 0); assert.equal(slot(x, '15:00').occupied, 1); assert.equal(r.replacement?.replacesAppointmentId, a.id);
  const before = snapshot(x); expectFailure(() => x.service.transitionAppointment(a.id, { ...action, idempotencyKey: 'reschedule-2' }), 'OPERATIONAL_CONFLICT'); assert.deepEqual(snapshot(x), before);
  const cancel = { ...scope, actorId: v.actorId, idempotencyKey: 'cancel-1', expectedVersion: 1, action: 'CANCELLED', evidence: 'Customer explicitly cancelled.', booking: null, sourceFingerprint: null };
  x.service.transitionAppointment(r.replacement!.id, cancel); assert.equal(slot(x, '15:00').occupied, 0); expectFailure(() => x.service.transitionAppointment(r.replacement!.id, { ...cancel, idempotencyKey: 'cancel-again', expectedVersion: 2 }), 'INVALID_APPOINTMENT_TRANSITION');
} finally { x.close(); } });
test('P04 failed reschedule rolls back release, history and all audit', () => { const x = fixture(); try { const v = command(x); v.booking = booking(x); const a = x.service.save(v).appointment!; const before = snapshot(x); expectFailure(() => x.service.transitionAppointment(a.id, { ...scope, actorId: v.actorId, idempotencyKey: 'reschedule-closed', expectedVersion: 1, action: 'RESCHEDULED', evidence: 'Renewed explicit request.', booking: booking(x, '11:00'), sourceFingerprint: x.service.draftContext(v.customerId, v.vehicleId).sourceFingerprint }), 'OPERATIONAL_CONFLICT'); assert.deepEqual(snapshot(x), before); } finally { x.close(); } });
test('P04 appointment operational completion never completes an opportunity and no-show adds a signal only', () => { const x = fixture(); try {
  const v = command(x); v.booking = booking(x); v.dispositions = [outcome(x, paidId, 'accepted')]; const a = x.service.save(v).appointment!; const advanced = { ...clock, today: () => '2026-12-13' }; const service = new EngagementService(x.core, advanced);
  const common = { ...scope, actorId: v.actorId, expectedVersion: 1, evidence: 'Synthetic operational evidence.', booking: null, sourceFingerprint: null };
  expectFailure(() => x.service.transitionAppointment(a.id, { ...common, action: 'ARRIVED', idempotencyKey: 'early' }), 'APPOINTMENT_NOT_DUE');
  service.transitionAppointment(a.id, { ...common, action: 'ARRIVED', idempotencyKey: 'arrive' }); service.transitionAppointment(a.id, { ...common, expectedVersion: 2, action: 'COMPLETED', idempotencyKey: 'complete' }); assert.equal(op(x).lifecycle, 'IN_PROGRESS'); assert.equal(count(x, 'service_history'), 47);
  const v2 = command(x, 1); v2.booking = booking(x); const a2 = x.service.save(v2).appointment!; const leads = count(x, 'opportunities'); service.transitionAppointment(a2.id, { ...common, action: 'NO_SHOW', idempotencyKey: 'no-show' }); assert.equal(count(x, 'opportunities'), leads); assert.ok(new CommercialCoordinator(x.core, advanced).repository.summary(customerId(1))!.signals.some(s => s.code === 'NO_SHOW'));
} finally { x.close(); } });
test('P04 task explicit lifecycle, future callback hold and due priority subject to permission', () => { const x = fixture(); try {
  const v = command(x); v.followUp = callback(x); const task = x.service.save(v).task!; assert.equal(x.service.activity(v.customerId, v.vehicleId).tasks[0]!.status, 'OPEN');
  const summary = x.coordinator.repository.summary(v.customerId)!; assert.ok(summary.contactRestrictions.includes('FUTURE_CALLBACK_HOLD')); assert.equal(summary.outreachAllowed, false);
  const outbound = command(x); outbound.classification = 'outbound'; expectFailure(() => x.service.save(outbound), 'FUTURE_CALLBACK_HOLD');
  const nextClock = { ...clock, today: () => '2026-12-12' }; const co = new CommercialCoordinator(x.core, nextClock); const due = co.reevaluateCustomer(v.customerId)!; assert.equal(due.priorityBand, 2); assert.ok(due.priorityEvidence.includes(`task:${task.id}`));
  const c = { ...scope, actorId: v.actorId, idempotencyKey: 'task-cancel', expectedVersion: 1, action: 'CANCELLED', evidence: '' }; expectFailure(() => x.service.transitionTask(task.id, c), 'VALIDATION_ERROR');
  c.evidence = 'Customer withdraws callback commitment.'; const result = x.service.transitionTask(task.id, c); assert.equal(result.task.status, 'CANCELLED'); expectFailure(() => x.service.transitionTask(task.id, { ...c, idempotencyKey: 'again', expectedVersion: 2 }), 'INVALID_TASK_TRANSITION');
  assert.ok(!x.coordinator.repository.summary(v.customerId)!.contactRestrictions.includes('FUTURE_CALLBACK_HOLD'));
  const another=command(x);another.followUp=callback(x);const next=x.service.save(another).task!;const completion=x.service.transitionTask(next.id,{...c,idempotencyKey:'task-complete',action:'COMPLETED',expectedVersion:1,evidence:'Callback explicitly completed; customer response recorded separately.'});assert.equal(completion.task.status,'COMPLETED');expectFailure(()=>x.service.transitionTask(next.id,{...c,idempotencyKey:'task-stale',expectedVersion:1}),'OPERATIONAL_CONFLICT');
} finally { x.close(); } });
test('P04 fatigue uses actual recorded outbound attempts, holds next attempt, creates no lead', () => { const x = fixture(); try { const initial = count(x, 'opportunities'); for (let i = 0; i < 3; i++) { const v = command(x); v.classification = 'outbound'; v.status = 'no_answer'; v.response = ''; x.service.save(v); } const next = command(x); next.classification = 'outbound'; expectFailure(() => x.service.save(next), 'SYNTHETIC_CONTACT_FATIGUE'); assert.ok(x.coordinator.repository.summary(customerId(7))!.signals.some(s => s.code === 'CONTACT_FATIGUE')); assert.equal(count(x, 'opportunities'), initial); } finally { x.close(); } });
test('P04 restart persists interaction/task/booking/history/receipts and calendar counts', () => { const x = fixture(); try { const v = command(x); v.booking = booking(x); v.followUp = callback(x); const before = x.service.save(v); x.store.close(); const reopened = new MetadataStore(x.path); try { reopened.migrate(); const core = new SqliteCrmRepository(reopened.connection, scope), service = new EngagementService(core, clock); const activity = service.activity(v.customerId, v.vehicleId); assert.equal(activity.interactions[0]!.id, before.interaction.id); assert.equal(activity.tasks[0]!.id, before.task!.id); assert.equal(activity.appointments[0]!.id, before.appointment!.id); assert.equal(service.save(v).replayed, true); assert.equal(service.calendar('2026-12-12', '2026-12-13', v.actorId).slots.find(s => s.id === before.appointment!.slotId)!.occupied, 1); } finally { reopened.close(); } } finally { x.close(); } });
test('P04 concurrent independent SQLite workers compete for final available place; exactly one wins', async () => { const x = fixture(); try {
  const first = command(x, 1); first.booking = booking(x); x.service.save(first);
  const candidates = [command(x, 7), command(x, 2)]; for (const v of candidates) v.booking = booking(x);
  const run = (command: C.ReviewedEngagement) => new Promise<{ ok: boolean; status?: number }>((resolve, reject) => { const w = new Worker(new URL('./engagementRaceWorker.js', import.meta.url), { workerData: { path: x.path, command } }); w.once('message', resolve); w.once('error', reject); w.once('exit', code => { if (code) reject(new Error(`Worker exit ${code}`)); }); });
  const results = await Promise.all(candidates.map(run)); assert.equal(results.filter(r => r.ok).length, 1); assert.equal(results.filter(r => r.status === 409).length, 1); assert.equal(slot(x).occupied, 2); assert.equal(count(x, 'appointments'), 2); assert.equal(count(x, 'customer_interactions'), 2); assert.deepEqual(x.store.connection.prepare('PRAGMA foreign_key_check').all(), []);
} finally { x.close(); } });
test('P04 actual API returns structured conflicts and rejects legacy bypass; full flagship response is persisted', async () => { const x = fixture(); const server = createApp(x.store, { scope, clock }).listen(0, '127.0.0.1'); await once(server, 'listening'); try {
  const addr = server.address(); assert.ok(addr && typeof addr !== 'string'); const base = `http://127.0.0.1:${addr.port}/api/service-autopilot/v1`;
  const post = (path: string, body: unknown) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await post(`/opportunities/${paidId}/dispositions`, { id: 'bypass', opportunityId: paidId, lifecycle: 'COMPLETED' })).status, 400);
  const v = command(x); v.booking = booking(x); v.dispositions = [outcome(x, paidId, 'accepted'), outcome(x, rsaId, 'declined')];
  const response = await post('/operations/engagements', v); assert.equal(response.status, 201); const saved = await response.json() as C.EngagementResult; assert.equal(saved.appointment!.status, 'CONFIRMED');
  const stale = command(x, 2); stale.booking = { ...booking(x), expectedSlotVersion: 1 }; const conflict = await post('/operations/engagements', stale); assert.equal(conflict.status, 409); const details = await conflict.json() as C.ApiErrorResponse; assert.equal(details.error.conflict!.resource, 'slot'); assert.ok(details.error.requestId);
  const activity = await fetch(base + `/operations/activity?customerId=${v.customerId}&vehicleId=${v.vehicleId}`); assert.equal(activity.status, 200); assert.equal((await activity.json() as C.ActivityResult).appointments[0]!.id, saved.appointment!.id);
} finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); x.close(); } });
test('P04 migration 007 preserves every P03 table row and original migration checksums on populated copy', () => { const x = fixture(); try { const v = new MetadataStore(join(root, `p03-copy-${++serial}.sqlite`)); try { v.migrate('006'); const core = new SqliteCrmRepository(v.connection, scope); seedSynthetic(core, clock.today()); const co = new CommercialCoordinator(core, clock); seedCommercial(co.repository, clock); new CrmService(core, clock, co).generateBatch();
  const tables = v.connection.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name<>'schema_migrations' ORDER BY name").all().map(t => String(t.name));
  const rows = () => tables.map(t => v.connection.prepare(`SELECT * FROM ${t} ORDER BY 1`).all()); const before = rows(); const ledger = v.connection.prepare('SELECT version,checksum FROM schema_migrations ORDER BY version').all(); v.migrate(); assert.deepEqual(rows(), before); assert.deepEqual(v.connection.prepare("SELECT version,checksum FROM schema_migrations WHERE version<='006' ORDER BY version").all(), ledger); assert.deepEqual(v.connection.prepare('PRAGMA foreign_key_check').all(), []); assert.ok(readFileSync(new URL('../db/migrations/007_engagement.sql', import.meta.url), 'utf8').includes('CREATE TABLE command_receipts'));
} finally { v.close(); } } finally { x.close(); } });
test('P04 all required command fields reject missing, null and wrong types; all enum values are bounded',()=>{const x=fixture();try{
 const valid=command(x) as unknown as Record<string,unknown>;
 for(const field of ['dealerId','outletId','idempotencyKey','actorId','customerId','vehicleId','ownershipId','sourceFingerprint','humanApproved','classification','channel','purpose','status','occurredAt']){
  const missing={...valid};delete missing[field];assert.equal(engagementSchema.safeParse(missing).success,false,field+' missing');
  for(const bad of [null,{},[],42])assert.equal(engagementSchema.safeParse({...valid,[field]:bad}).success,false,field+' invalid type');
 }
 for(const field of ['idempotencyKey','actorId','customerId','sourceFingerprint','classification','channel','purpose','status','occurredAt'])for(const bad of ['','   ','INVALID/ENUM'])assert.equal(engagementSchema.safeParse({...valid,[field]:bad}).success,false,field+' blank/enum');
 const optional={...valid};for(const key of ['notes','followUp','booking','dispositions'])delete optional[key];assert.equal(engagementSchema.safeParse(optional).success,true);
 assert.equal(engagementSchema.safeParse({...valid,extra:'not supported'}).success,false);
 for(const key of ['actorId','customerId','idempotencyKey']){assert.equal(engagementSchema.safeParse({...valid,[key]:'x'.repeat(100)}).success,true);assert.equal(engagementSchema.safeParse({...valid,[key]:'x'.repeat(101)}).success,false);}
 assert.equal(engagementSchema.safeParse({...valid,classificationEvidence:'x'.repeat(500)}).success,true);assert.equal(engagementSchema.safeParse({...valid,classificationEvidence:'x'.repeat(501)}).success,false);
 const row=outcome(x,paidId,'discussed');assert.equal(engagementSchema.safeParse({...valid,dispositions:[{...row,evidence:'x'.repeat(500)}]}).success,true);assert.equal(engagementSchema.safeParse({...valid,dispositions:[{...row,evidence:'x'.repeat(501)}]}).success,false);
}finally{x.close();}});
test('P04 booking/task field boundaries cover required values, enums, booleans, safe versions, IDs and every text maximum',()=>{const x=fixture();try{
 const b=booking(x) as unknown as Record<string,unknown>,f=callback(x) as unknown as Record<string,unknown>;
 for(const key of ['serviceType','date','slotId','expectedSlotVersion','customerAccepted','acceptanceEvidence']){const missing={...b};delete missing[key];assert.equal(bookingSchema.safeParse(missing).success,false,key+' missing');assert.equal(bookingSchema.safeParse({...b,[key]:null}).success,false,key+' null');}
 for(const bad of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1,'1'])assert.equal(bookingSchema.safeParse({...b,expectedSlotVersion:bad}).success,false);
 for(const key of ['pickupRequired','dropRequired'])for(const bad of [null,'false',0])assert.equal(bookingSchema.safeParse({...b,[key]:bad}).success,false);
 for(const key of ['type','purpose','assignedCreId','dueAt','commitmentEvidence']){const missing={...f};delete missing[key];assert.equal(followUpSchema.safeParse(missing).success,false,key+' missing');for(const bad of [null,'','   '])assert.equal(followUpSchema.safeParse({...f,[key]:bad}).success,false,key+' blank/null');}
 for(const [schema,record,key,max]of [[bookingSchema,b,'concerns',1000],[bookingSchema,b,'transportInstructions',500],[bookingSchema,b,'acceptanceEvidence',500],[followUpSchema,f,'commitmentEvidence',500],[followUpSchema,f,'notes',2000]]as const){assert.equal(schema.safeParse({...record,[key]:'x'.repeat(max)}).success,true,key+' max');assert.equal(schema.safeParse({...record,[key]:'x'.repeat(max+1)}).success,false,key+' max+1');}
 assert.equal(bookingSchema.safeParse({...b,opportunityIds:['id','id']}).success,false);assert.equal(followUpSchema.safeParse({...f,opportunityIds:Array.from({length:31},(_,i)=>'op'+i)}).success,false);
}finally{x.close();}});
test('P04 horizon inclusive last day, past instant, break/Sunday absence and invalid free entitlement boundaries',()=>{const x=fixture();try{
 const final=x.service.calendar('2026-12-23','2026-12-24','demo-cre-1').slots.find(s=>s.active)!;const v=command(x);v.booking={...booking(x),date:final.date,slotId:final.id,expectedSlotVersion:final.recordVersion};x.service.save(v);
 const today=x.service.calendar('2026-12-10','2026-12-11','demo-cre-1').slots.find(s=>s.startsAt===clock.now())!;const past=command(x,1);past.booking={...booking(x),date:today.date,slotId:today.id,expectedSlotVersion:today.recordVersion};expectFailure(()=>x.service.save(past),'BOOKING_DATE_OUT_OF_RANGE');
 assert.equal(x.service.calendar('2026-12-13','2026-12-14','demo-cre-1').slots.length,0);assert.ok(!slot(x,'14:00').closureReason);assert.ok(!x.service.calendar('2026-12-12','2026-12-13','demo-cre-1').slots.some(s=>s.startsAt==='2026-12-12T07:30:00.000Z'));
 const unknown=command(x,1);const ctx=x.core.context(vehicleId(1),clock.today());const reading=ctx.readings[0]!;x.store.connection.prepare('DELETE FROM odometer_observations WHERE vehicle_id=?').run(vehicleId(1));assert.ok(reading);unknown.sourceFingerprint=x.service.draftContext(unknown.customerId,unknown.vehicleId).sourceFingerprint;unknown.booking={...booking(x),serviceType:'FREE'};expectFailure(()=>x.service.save(unknown),'FREE_ENTITLEMENT_REQUIRED');
}finally{x.close();}});
test('P04 configuration validates hours/capacity, versions, persists closures and rejects changing booked inventory',()=>{const x=fixture();try{
 const ctx=x.service.context();for(const patch of [{capacity:0},{opensAt:'25:99'},{breakFrom:'18:00'},{operatingDays:[1,1]}])assert.equal(calendarPolicySchema.safeParse({...ctx.policy,...patch}).success,false);
 const c={...scope,actorId:'demo-cre-1',idempotencyKey:'config1',expectedVersion:ctx.calendarVersion,policy:{...ctx.policy,capacity:3,closures:[...ctx.policy.closures,{date:'2026-12-14',time:null,reason:'Synthetic closure'}]}};x.service.configureCalendar(c);assert.equal(slot(x).capacity,3);assert.ok(x.service.calendar('2026-12-14','2026-12-15','demo-cre-1').slots.every(s=>!s.active&&s.remaining===0));expectFailure(()=>x.service.configureCalendar({...c,idempotencyKey:'stale-config'}),'OPERATIONAL_CONFLICT');
 const v=command(x);v.booking=booking(x);x.service.save(v);expectFailure(()=>x.service.configureCalendar({...c,idempotencyKey:'config2',expectedVersion:2}),'CONFIGURATION_HAS_BOOKINGS');
}finally{x.close();}});
test('P04 unverified current ownership and verified terminal outcomes cannot be bypassed',()=>{const x=fixture();try{
 const v=command(x);const ctx=x.core.context(v.vehicleId!,clock.today());x.store.connection.prepare("UPDATE ownerships SET verification='unverified',data=json_set(data,'$.verification','unverified') WHERE id=?").run(ctx.ownership!.id);expectFailure(()=>x.service.save(v),'CURRENT_OWNERSHIP_REQUIRED');
}finally{x.close();}const y=fixture();try{const value=op(y);y.core.recordDisposition({id:'source-verified-terminal',opportunityId:value.id,customerId:value.customerId,ownershipId:value.ownershipId,lifecycle:'COMPLETED',permanentScope:'none',verification:'verified',evidence:'Verified historical source outcome',recordedAt:clock.now()});new CrmService(y.core,clock,y.coordinator).reevaluateVehicle(value.vehicleId);const v=command(y);v.dispositions=[outcome(y,paidId,'accepted')];expectFailure(()=>y.service.save(v),'INVALID_LIFECYCLE_TRANSITION');}finally{y.close();}});
test('P04 historical interaction retains its original owner after an exclusive transfer; stale operational actions reject',()=>{const x=fixture();try{
 const v=command(x);const saved=x.service.save(v);const old=x.core.context(v.vehicleId!,clock.today()).ownership!;
 x.core.saveOwnership({...old,endsOn:'2026-12-11'});x.core.saveOwnership({...old,id:'p04-transfer',customerId:customerId(1),startsOn:'2026-12-11',endsOn:null,sourceEvidence:'Explicit verified synthetic transfer'});
 const later=new EngagementService(x.core,{...clock,today:()=> '2026-12-12'});assert.equal(later.activity(v.customerId,v.vehicleId).interactions[0]!.ownershipId,saved.interaction.ownershipId);expectFailure(()=>later.save({...v,idempotencyKey:'new-old-owner'}),'CURRENT_OWNERSHIP_REQUIRED');
}finally{x.close();}});
test('Customer v2 schema accepts customers with and without personal/contactPreference; DND input rules', () => {
  const x = fixture(); try {
    const plain = x.core.profile(customerId(10)).customer; assert.equal(plain.personal, undefined); assert.equal(plain.contactPreference, undefined);
    assert.equal(customerSchema.safeParse(plain).success, true);
    const seeded = x.core.profile(customerId(1)).customer; assert.equal(seeded.displayName, 'Synthetic Asha 000001'); assert.ok(seeded.personal && seeded.personal.gender === 'female');
    assert.equal(customerSchema.safeParse({ ...seeded, contactPreference: null }).success, true);
    assert.equal(customerSchema.safeParse({ ...seeded, personal: null }).success, true);
    assert.equal(customerSchema.safeParse({ ...seeded, personal: { ...seeded.personal, feedback: [{ date: '2026-11-01', score: 11, jobCardNumber: null }] } }).success, false);
    assert.equal(customerSchema.safeParse({ ...seeded, personal: { ...seeded.personal, extra: true } }).success, false);
    const entry = { doNotDisturb: true, reason: 'asked_not_to_call', remark: '', recordedBy: 'demo-cre-1', recordedAt: clock.now() };
    assert.equal(customerSchema.safeParse({ ...seeded, contactPreference: { ...entry, previousPermissions: x.core.profile(customerId(1)).permissions, history: [entry] } }).success, true);
    const dnd = (value: object) => doNotDisturbSchema.safeParse({ enabled: true, actorId: 'demo-cre-1', reason: 'sold_vehicle', remark: '', ...value }).success;
    assert.equal(dnd({}), true); assert.equal(dnd({ reason: null }), false); assert.equal(dnd({ reason: 'other' }), false); assert.equal(dnd({ reason: 'other', remark: 'Requested by email' }), true);
    assert.equal(dnd({ enabled: false, reason: null }), true); assert.equal(dnd({ enabled: false, reason: null, remark: 'x'.repeat(501) }), false);
  } finally { x.close(); }
});
test('Customer v2 Do-not-disturb denies every channel/purpose, blocks outbound contact and restores the exact permission snapshot', async () => {
  const x = fixture(); const server = createApp(x.store, { scope, clock }).listen(0, '127.0.0.1'); await once(server, 'listening'); try {
    const addr = server.address(); assert.ok(addr && typeof addr !== 'string'); const base = `http://127.0.0.1:${addr.port}/api/service-autopilot/v1`;
    const post = (id: string, body: unknown) => fetch(`${base}/customers/${id}/do-not-disturb`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const db = x.store.connection; const rows = (id: string) => db.prepare('SELECT * FROM contact_permissions WHERE customer_id=? ORDER BY id').all(id);
    const allowed = customerId(1), empty = customerId(7);
    db.prepare('DELETE FROM contact_permissions WHERE customer_id=?').run(empty); // a customer with no permission rows at all
    assert.equal(rows(empty).length, 0); assert.ok(rows(allowed).length > 0);
    assert.equal(x.service.contactPolicy(allowed, vehicleId(1), 'service', 'call').allowed, true);
    const beforeRows = rows(allowed), beforePermissions = x.core.profile(allowed).permissions;
    // (f) reason required to enable, remark required for "other"; (e) actor must be an active CRE of this outlet.
    assert.equal((await post(allowed, { enabled: true, actorId: 'demo-cre-1', reason: null, remark: '' })).status, 400);
    assert.equal((await post(allowed, { enabled: true, actorId: 'demo-cre-1', reason: 'other', remark: '' })).status, 400);
    x.core.saveEmployee({ ...scope, id: 'demo-cre-inactive', code: 'SYN-CRE-X', name: 'Inactive CRE', role: 'CRE', active: false });
    x.core.saveEmployee({ ...scope, id: 'demo-manager', code: 'SYN-MGR', name: 'Manager', role: 'MANAGER', active: true });
    for (const actorId of ['unknown-actor', 'demo-cre-inactive', 'demo-manager']) {
      const rejected = await post(allowed, { enabled: true, actorId, reason: 'asked_not_to_call', remark: '' }); assert.equal(rejected.status, 422);
      assert.equal(((await rejected.json()) as C.ApiErrorResponse).error.code, 'ACTIVE_CRE_REQUIRED');
    }
    assert.equal((await post('missing-customer', { enabled: true, actorId: 'demo-cre-1', reason: 'asked_not_to_call', remark: '' })).status, 404);
    assert.deepEqual(rows(allowed), beforeRows);
    // (b) enabling denies every pair, including a customer with no prior permission rows.
    for (const id of [allowed, empty]) {
      const response = await post(id, { enabled: true, actorId: 'demo-cre-1', reason: 'asked_not_to_call', remark: 'Customer asked on the phone' }); assert.equal(response.status, 200);
      const saved = await response.json() as C.Customer; assert.equal(saved.id, id); assert.equal(saved.updatedAt, clock.now());
      assert.equal(saved.contactPreference?.doNotDisturb, true); assert.equal(saved.contactPreference?.reason, 'asked_not_to_call'); assert.equal(saved.contactPreference?.recordedBy, 'demo-cre-1');
      assert.equal(saved.contactPreference?.history.length, 1); assert.equal(saved.contactPreference?.history[0]?.remark, 'Customer asked on the phone');
      const after = x.core.profile(id); assert.deepEqual(after.customer, saved);
      assert.ok(after.permissions.length >= 24 && after.permissions.every((item) => item.permission === 'denied'));
      for (const channel of ['call', 'sms', 'whatsapp', 'email', 'ivr', 'in_person']) for (const purpose of ['service', 'promotion', 'recovery', 'callback'])
        assert.ok(after.permissions.some((item) => item.contactId === null && item.channel === channel && item.purpose === purpose && item.permission === 'denied' && item.source === 'do-not-disturb'));
      assert.equal(communication({ profile: after } as C.VehicleContext, clock.today(), clock.timezone, 'service').state, 'DENIED');
      assert.equal(Number(db.prepare('SELECT outreach_allowed FROM customer_opportunity_summaries WHERE customer_id=?').get(id)?.outreach_allowed ?? 0), 0);
      assert.equal(Number(db.prepare("SELECT count(*) AS n FROM opportunities WHERE customer_id=? AND is_current=1 AND json_extract(data,'$.communication')='ALLOWED'").get(id)?.n), 0);
    }
    assert.deepEqual(x.core.profile(allowed).customer.contactPreference?.previousPermissions, beforePermissions);
    assert.deepEqual(x.core.profile(empty).customer.contactPreference?.previousPermissions, []);
    assert.equal((await post(allowed, { enabled: true, actorId: 'demo-cre-1', reason: 'sold_vehicle', remark: '' })).status, 409);
    // (c) the engagement contact gate rejects outbound work under DND.
    assert.deepEqual(x.service.contactPolicy(allowed, vehicleId(1), 'service', 'call'), { allowed: false, reason: 'CONTACT_NOT_PERMITTED' });
    const outbound = command(x, 1); outbound.classification = 'outbound'; outbound.classificationEvidence = 'Synthetic outbound reminder call placed by the CRE.';
    expectFailure(() => x.service.save(outbound), 'CONTACT_NOT_PERMITTED');
    // (d) clearing restores the exact rows and removes the DND-created ones.
    for (const [id, expected] of [[allowed, beforeRows], [empty, []]] as const) {
      const response = await post(id, { enabled: false, actorId: 'demo-cre-2', reason: null, remark: 'Customer called to allow reminders' }); assert.equal(response.status, 200);
      const saved = await response.json() as C.Customer;
      assert.deepEqual(rows(id), expected);
      assert.equal(saved.contactPreference?.doNotDisturb, false); assert.equal(saved.contactPreference?.reason, null); assert.deepEqual(saved.contactPreference?.previousPermissions, []);
      assert.deepEqual(saved.contactPreference?.history.map((item) => [item.doNotDisturb, item.recordedBy]), [[false, 'demo-cre-2'], [true, 'demo-cre-1']]);
    }
    assert.deepEqual(x.core.profile(allowed).permissions, beforePermissions);
    assert.equal(x.service.contactPolicy(allowed, vehicleId(1), 'service', 'call').allowed, true);
    assert.equal((await post(allowed, { enabled: false, actorId: 'demo-cre-1', reason: null, remark: '' })).status, 409);
  } finally { server.close(); x.close(); }
});
