import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import type * as C from '@service-autopilot/contracts';
import { MetadataStore } from '../dist/database.js';
import { SqliteCrmRepository } from '../dist/repositories/crmRepository.js';
import { CrmService } from '../dist/services/crmService.js';
import { demoClock, addDays, evaluateVehicle, businessDate } from '../dist/domain/serviceEngine.js';
import * as V from '../dist/domain/validation.js';
import { seedSynthetic, generateVehiclePlans, vehicleId, customerId } from '../dist/seeds/functionalSeed.js';
import { createApp } from '../dist/app.js';

const asOf = '2026-12-10';
const scope = { dealerId: 'demo-dealer', outletId: 'demo-outlet' };
function fixture() {
  const directory = mkdtempSync(join(tmpdir(), 'service-autopilot-p01-test-')); const path = join(directory, 'test.sqlite');
  const store = new MetadataStore(path); store.migrate(); const repository = new SqliteCrmRepository(store.connection, scope);
  seedSynthetic(repository, asOf); const service = new CrmService(repository, demoClock(asOf));
  return { directory, path, store, repository, service, close() {
    store.close(); assert.ok(resolve(directory).startsWith(resolve(tmpdir())) && directory.includes('service-autopilot-p01-test-'));
    rmSync(directory, { recursive: true, force: true });
  } };
}
const source = fixture(); after(() => source.close());
function context(age = 5, km: number | null = 100, policy2 = false): C.VehicleContext {
  const value = structuredClone(source.repository.context(vehicleId(policy2 ? 3 : 1), asOf));
  value.vehicle.purchaseDate = addDays(asOf, -age); value.vehicle.deliveryDate = addDays(value.vehicle.purchaseDate, 3);
  value.history = []; value.transitions = [];
  if (km === null) value.readings = [];
  else { const reading = value.readings[0]; assert.ok(reading); value.readings = [{ ...reading, km, recordedAt: `${asOf}T06:00:00Z` }]; }
  return value;
}
function current(value: C.VehicleContext): C.ServiceEvaluation { const result = evaluateVehicle(value, asOf).current; assert.ok(result); return result; }
function history(value: C.VehicleContext, milestoneIndex: number, patch: Partial<C.ServiceHistory> = {}): C.ServiceHistory {
  const milestone = value.policy?.milestones[milestoneIndex]; assert.ok(milestone); assert.ok(value.ownership); assert.ok(value.policy); assert.ok(value.vehicle.purchaseDate);
  return V.historySchema.parse({ ...scope, id: `test-history-${milestoneIndex}`, externalJobCardId: `TEST-JC-${milestoneIndex}`, jobCardNumber: `TEST-JC-${milestoneIndex}`, vehicleId: value.vehicle.id, customerId: value.ownership.customerId,
    openedAt: `${addDays(value.vehicle.purchaseDate, milestone.targetDays ?? 0)}T05:00:00Z`, completedAt: `${addDays(value.vehicle.purchaseDate, milestone.targetDays ?? 0)}T06:00:00Z`,
    category: 'maintenance', maintenanceType: 'FREE_MAINTENANCE', policyId: value.policy.id, policyVersion: value.policy.version, milestoneId: milestone.id,
    odometerKm: milestone.targetKm, status: 'COMPLETED', qualifying: true, location: 'LOCAL', concerns: '', workPerformed: 'Synthetic verified test maintenance', currency: 'INR', sourceReference: 'TEST-VERIFIED', verification: 'verified', ...patch });
}

test('01 F1 date threshold uses purchase date rather than delivery date', () => { const value = context(30, 100); assert.equal(current(value).timing, 'DUE'); assert.equal(current(value).dueDate, asOf); });
test('02 F1 mileage threshold establishes due with an earlier purchase age', () => { assert.equal(current(context(5, 750)).timing, 'DUE'); });
test('03 upcoming date reminder includes its lower boundary', () => { assert.equal(current(context(20, 100)).timing, 'UPCOMING'); });
test('04 upcoming mileage reminder includes its lower boundary', () => { assert.equal(current(context(5, 450)).timing, 'UPCOMING'); });
test('05 exact due boundary is not overdue', () => { assert.equal(current(context(30, 750)).timing, 'DUE'); });
test('06 strictly exceeded date or mileage is overdue', () => { assert.equal(current(context(31, 100)).timing, 'OVERDUE'); assert.equal(current(context(5, 751)).timing, 'OVERDUE'); });
test('07 exact free entitlement maxima remain inclusive', () => { assert.equal(current(context(45, 1000)).entitlement, 'ELIGIBLE'); });
test('08 exceeded date maximum expires benefit, not maintenance need', () => { const value = current(context(46, 500)); assert.equal(value.entitlement, 'EXPIRED'); assert.equal(value.actionClass, 'RECOVERY_REVIEW'); assert.equal(value.timing, 'OVERDUE'); });
test('09 exceeded mileage maximum expires benefit', () => { assert.equal(current(context(40, 1001)).entitlement, 'EXPIRED'); });
test('10 missing odometer is not zero and date-established urgency survives', () => { assert.equal(current(context(5, null)).timing, 'UNKNOWN'); const value = current(context(30, null)); assert.equal(value.timing, 'DUE'); assert.equal(value.entitlement, 'REVIEW_REQUIRED'); assert.ok(value.missingInformation.includes('ODOMETER_MISSING')); });
test('11 stale odometer is unknown evidence and preserves known date urgency', () => { const value = context(31, 500); const reading = value.readings[0]; assert.ok(reading); reading.recordedAt = `${addDays(asOf, -31)}T06:00:00Z`; const result = current(value); assert.equal(result.timing, 'OVERDUE'); assert.ok(result.missingInformation.includes('ODOMETER_STALE')); assert.equal(result.entitlement, 'REVIEW_REQUIRED'); });
test('12 odometer regression is rejected; explicit reset is retained as uncertainty', () => {
  const value = fixture(); try { const original = value.repository.context(vehicleId(1), asOf).readings[0]; assert.ok(original);
    assert.throws(() => value.repository.saveReading({ ...original, id: 'regression', km: 100, recordedAt: `${asOf}T06:00:00Z` }), /Decreasing/);
    value.repository.saveReading({ ...original, id: 'reset', km: 100, recordedAt: `${asOf}T06:00:00Z`, correctionReference: original.id, correctionKind: 'reset', correctionReason: 'Verified synthetic reset evidence' });
    assert.ok(current(value.repository.context(vehicleId(1), asOf)).missingInformation.includes('ODOMETER_RESET_REQUIRES_RECONCILIATION'));
  } finally { value.close(); }
});
test('13 completed verified F1 advances to F2', () => { const value = context(100, 2800); value.history = [history(value, 0)]; assert.equal(current(value).milestoneLabel, 'F2'); });
test('14 completed verified F2 advances to F3', () => { const value = context(220, 5900); value.history = [history(value, 0), history(value, 1)]; assert.equal(current(value).milestoneLabel, 'F3'); });
test('15 five-milestone policy progresses to F4 and F5 without engine enums', () => { const value = context(390, 11800, true); value.history = [0, 1, 2].map((index) => history(value, index)); assert.equal(current(value).milestoneLabel, 'F4'); value.history.push(history(value, 3)); assert.equal(current(value).milestoneLabel, 'F5'); });
test('16 missed F1 is not skipped; verified policy-authorized transition advances it', () => {
  const value = context(100, 2000); assert.equal(current(value).milestoneLabel, 'F1'); assert.equal(current(value).entitlement, 'EXPIRED');
  assert.ok(value.policy); const first = value.policy.milestones[0]; const second = value.policy.milestones[1]; assert.ok(first && second);
  value.transitions = [{ id: 'test-transition', vehicleId: value.vehicle.id, policyId: value.policy.id, policyVersion: 1, fromMilestoneId: first.id, toMilestoneId: second.id, action: 'ADVANCE', effectiveOn: asOf, verification: 'unverified', authorized: true, sourceEvidence: 'Synthetic review', anchorHistoryId: null }];
  assert.equal(current(value).milestoneLabel, 'F1'); value.transitions[0]!.verification = 'verified'; assert.equal(current(value).milestoneLabel, 'F2');
});
test('17 final free completion transitions to actual paid date and mileage anchors', () => { const value = context(400, 10000); value.history = [0, 1, 2].map((index) => history(value, index)); const result = current(value); assert.equal(result.serviceType, 'PAID'); assert.equal(result.dueDate, addDays(value.history[2]!.completedAt!.slice(0, 10), 90)); assert.equal(result.dueKm, 9000); assert.equal(result.entitlement, 'NOT_APPLICABLE'); });
test('18 nonqualifying/open/cancelled/unverified recent service does not reset recurrence', () => { const value = context(400, 10000); value.history = [0, 1, 2].map((index) => history(value, index)); const initial = current(value); for (const patch of [{ qualifying: false }, { status: 'OPEN' as const }, { status: 'CANCELLED' as const }, { verification: 'unverified' as const }]) { const candidate = history(value, 2, { id: 'recent', openedAt: `${asOf}T05:00:00Z`, completedAt: `${asOf}T06:00:00Z`, maintenanceType: 'PERIODIC', milestoneId: null, ...patch }); value.history.push(candidate); assert.equal(current(value).cycleKey, initial.cycleKey); value.history.pop(); } });
test('19 verified external maintenance satisfies milestones but never creates local revenue', () => {
  const value = fixture(); try { const original = value.repository.aggregates(V.opportunityQuery.parse({})).localRealizedRevenuePaise;
    const ctx = context(100, 2800); const external = history(ctx, 0, { id: 'external-test', externalJobCardId: 'EXTERNAL-TEST', location: 'EXTERNAL', invoicePaise: 999999, invoiceReference: 'EXTERNAL-INVOICE' });
    // Use the seeded vehicle ownership interval and a service date on/after purchase for persistence.
    const persistedContext = value.repository.context(vehicleId(1), asOf); const record = history(persistedContext, 0, { ...external, openedAt: `${asOf}T05:00:00Z`, completedAt: `${asOf}T06:00:00Z` });
    value.repository.saveHistory(record); assert.equal(value.repository.aggregates(V.opportunityQuery.parse({})).localRealizedRevenuePaise, original);
    ctx.history = [external]; assert.equal(current(ctx).milestoneLabel, 'F2');
  } finally { value.close(); }
});
test('20 inactive customers and exclusive ownership transfers restrict new opportunities without moving human history', () => {
  const ctx = context(30, 500); assert.ok(ctx.profile); ctx.profile.customer.status = 'inactive'; assert.equal(current(ctx).lifecycle, 'SUPPRESSED');
  const value = fixture(); try { const old = value.service.reevaluateVehicle(vehicleId(1)); assert.ok(old);
    value.repository.recordDisposition({ id: 'old-owner-decline', opportunityId: old.id, customerId: old.customerId, ownershipId: old.ownershipId, lifecycle: 'DECLINED', permanentScope: 'customer_vehicle', verification: 'verified', evidence: 'Synthetic previous-owner interaction', recordedAt: `${asOf}T06:00:00Z` });
    const ownership = value.repository.context(vehicleId(1), asOf).ownership; assert.ok(ownership);
    value.repository.transaction(() => { value.repository.saveOwnership({ ...ownership, endsOn: asOf }); value.repository.saveOwnership({ ...ownership, id: 'verified-transfer', customerId: customerId(2), startsOn: asOf, endsOn: null }); });
    const next = value.service.reevaluateVehicle(vehicleId(1)); assert.ok(next); assert.equal(next.customerId, customerId(2)); assert.notEqual(next.lifecycle, 'DECLINED');
    const interaction = value.store.connection.prepare('SELECT customer_id,ownership_id FROM opportunity_dispositions WHERE id=?').get('old-owner-decline'); assert.equal(interaction?.customer_id, old.customerId); assert.equal(interaction?.ownership_id, old.ownershipId);
    assert.throws(() => value.repository.saveOwnership({ ...ownership, id: 'overlap', endsOn: null }), /OVERLAP/);
  } finally { value.close(); }
});
test('21 missing contact permission is UNKNOWN rather than allowed; denied communication does not remove maintenance need', () => { const value = context(30, 750); assert.ok(value.profile); value.profile.permissions = []; assert.equal(current(value).communication, 'UNKNOWN'); assert.equal(current(value).eligibility, 'ELIGIBLE'); const contact = value.profile.contacts[0]; assert.ok(contact); value.profile.permissions.push({ id: 'denial', customerId: value.profile.customer.id, contactId: contact.id, channel: 'call', purpose: 'service', permission: 'denied', source: 'test', recordedAt: `${asOf}T00:00:00Z` }); assert.equal(current(value).communication, 'DENIED'); assert.equal(current(value).timing, 'DUE'); });
test('22 multiple vehicles per customer remain independent canonical records', () => { const value = source.repository.customerDetail(customerId(1), asOf); assert.equal(value.vehicles.length, 2); assert.notEqual(value.vehicles[0]?.vehicle.id, value.vehicles[1]?.vehicle.id); });
test('23 repeated bounded generation is idempotent and preserves human dispositions', () => { const value = fixture(); try { value.service.generateBatch(); const first = value.repository.opportunities(V.opportunityQuery.parse({ pageSize: 100 })); value.service.generateBatch(); const second = value.repository.opportunities(V.opportunityQuery.parse({ pageSize: 100 })); assert.equal(second.total, first.total); assert.deepEqual(second.items.map((item) => item.id), first.items.map((item) => item.id)); const op = first.items[0]; assert.ok(op); value.repository.recordDisposition({ id: 'defer', opportunityId: op.id, customerId: op.customerId, ownershipId: op.ownershipId, lifecycle: 'DEFERRED', permanentScope: 'none', verification: 'verified', evidence: 'Synthetic human deferral', recordedAt: `${asOf}T00:00:00Z` }); assert.equal(value.service.reevaluateVehicle(op.vehicleId)?.lifecycle, 'DEFERRED'); } finally { value.close(); } });
test('24 publishing does not migrate assignments; explicit policy version change retains stable opportunity identity', () => { const value = fixture(); try { const old = value.service.reevaluateVehicle(vehicleId(1)); assert.ok(old); const ctx = value.repository.context(vehicleId(1), asOf); assert.ok(ctx.policy); const next = { ...ctx.policy, version: 2, name: 'Synthetic version two' }; value.repository.savePolicy(next); assert.equal(value.repository.context(vehicleId(1), asOf).policy?.version, 1); value.repository.assignPolicy({ id: 'explicit-v2', vehicleId: vehicleId(1), policyId: next.id, policyVersion: 2, startsOn: asOf, endsOn: null, sourceEvidence: 'Explicit synthetic reassignment' }); const op = value.service.reevaluateVehicle(vehicleId(1)); assert.equal(op?.id, old.id); assert.equal(op?.policyVersion, 2); assert.equal(value.repository.opportunities(V.opportunityQuery.parse({ customerId: customerId(1), pageSize: 100 })).items.filter((item) => item.vehicleId === vehicleId(1)).length, 1); } finally { value.close(); } });
test('25 database close/reopen preserves domain rows and generated opportunities without reseeding', () => { const value = fixture(); try { value.service.generateBatch(); const count = value.repository.opportunities(V.opportunityQuery.parse({})).total; value.store.close(); const reopened = new MetadataStore(value.path); try { reopened.migrate(); const repo = new SqliteCrmRepository(reopened.connection, scope); assert.equal(repo.customers(V.customerQuery.parse({}), asOf).total, 40); assert.equal(repo.opportunities(V.opportunityQuery.parse({})).total, count); } finally { reopened.close(); } } finally { value.close(); } });
test('26 pagination is bounded and deterministically ordered', () => { const q = V.customerQuery.parse({ pageSize: 10 }); const a = source.repository.customers(q, asOf); const b = source.repository.customers({ ...q, page: 2 }, asOf); assert.equal(a.total, 40); assert.equal(a.items.length, 10); assert.equal(new Set([...a.items, ...b.items].map((item) => item.customer.id)).size, 20); assert.deepEqual(source.repository.customers(q, asOf).items, a.items); assert.throws(() => V.customerQuery.parse({ pageSize: 101 })); assert.throws(() => V.customerQuery.parse({ page: 0 })); });
test('27 aggregates reconcile across the complete filtered population and exclusive due-date intervals', () => { const value = fixture(); try { value.service.generateBatch(); for (const filter of [{}, { serviceType: 'FREE' }, { timing: 'OVERDUE' }, { dueFrom: '2026-12-01', dueTo: '2027-01-01' }]) { const q = V.opportunityQuery.parse({ ...filter, pageSize: 1 }); const page = value.repository.opportunities(q); const counts = value.repository.aggregates(q); assert.equal(counts.opportunities, page.total); assert.equal(counts.free + counts.paid, page.total); assert.equal(Object.values(counts.timing).reduce((a, b) => a + b, 0), page.total); } } finally { value.close(); } });
test('28 invalid and cross-scope API requests return structured errors; valid requests retrieve actual paginated records', async () => { const value = fixture(); const server = createApp(value.store, { scope, clock: demoClock(asOf) }).listen(0, '127.0.0.1'); try { await once(server, 'listening'); const address = server.address(); assert.ok(address && typeof address !== 'string'); const base = `http://127.0.0.1:${address.port}/api/service-autopilot/v1`; for (const path of ['/customers?pageSize=101', '/customers?dealerId=arbitrary', '/opportunities?timing=INVALID', '/aggregates?dueFrom=2026-12-10&dueTo=2026-12-01']) { const response = await fetch(base + path); assert.equal(response.status, 400); assert.match(await response.text(), /VALIDATION_ERROR/); } const denied = await fetch(`${base}/vehicles/${vehicleId(1)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...value.repository.context(vehicleId(1), asOf).vehicle, dealerId: 'other-dealer' }) }); assert.equal(denied.status, 403); const response = await fetch(`${base}/customers?pageSize=2`); assert.equal(response.status, 200); const json: unknown = await response.json(); assert.equal(typeof json, 'object'); const batch = await fetch(`${base}/opportunities/evaluate-batch`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); assert.equal(batch.status, 200); assert.equal((await fetch(`${base}/opportunities`)).status, 200); } finally { await new Promise<void>((done, reject) => server.close((error) => error ? reject(error) : done())); value.close(); } });
test('29 foreign keys, verified identity uniqueness and policy validation constraints are enforced', () => { const value = fixture(); try { const vehicle = value.repository.context(vehicleId(1), asOf).vehicle; assert.throws(() => value.repository.saveVehicle({ ...vehicle, id: 'duplicate-verified', externalReference: 'different-ref' }), /require review/); assert.throws(() => value.repository.saveOwnership({ ...scope, id: 'missing-customer', customerId: 'missing', vehicleId: vehicle.id, startsOn: asOf, endsOn: null, verification: 'verified', relationship: 'owner', sourceEvidence: 'test' })); assert.throws(() => value.store.connection.prepare('INSERT INTO customer_addresses VALUES (?,?,?,?)').run('broken', scope.dealerId, 'missing', '{}'), /FOREIGN KEY/); const policy = value.repository.context(vehicle.id, asOf).policy; assert.ok(policy); assert.throws(() => V.policySchema.parse({ ...policy, milestones: [policy.milestones[0], policy.milestones[0]] })); assert.throws(() => value.repository.assignPolicy({ id: 'wrong-policy', vehicleId: vehicle.id, policyId: 'SP-DEMO-2', policyVersion: 1, startsOn: asOf, endsOn: null, sourceEvidence: 'test' }), /does not match/); } finally { value.close(); } });
test('30 functional seed is explicit/idempotent and does not overwrite edits', () => { const value = fixture(); try { const profile = value.repository.profile(customerId(1)); profile.customer.displayName = 'Synthetic user-edited name'; value.repository.saveCustomer(profile); assert.equal(seedSynthetic(value.repository, asOf).seeded, false); assert.equal(value.repository.profile(customerId(1)).customer.displayName, 'Synthetic user-edited name'); } finally { value.close(); } });
test('additional: verified termination retains its explicit policy evidence', () => { const value = context(100, 1000); assert.ok(value.policy); value.transitions = [{ id: 'terminate', vehicleId: value.vehicle.id, policyId: value.policy.id, policyVersion: 1, fromMilestoneId: value.policy.milestones[0]!.id, toMilestoneId: null, action: 'TERMINATE', effectiveOn: asOf, verification: 'verified', authorized: true, sourceEvidence: 'Synthetic termination authority', anchorHistoryId: null }]; assert.equal(evaluateVehicle(value, asOf).terminated, true); assert.equal(evaluateVehicle(value, asOf).current, null); });
test('additional: one current paid cycle supersedes its previous anchor and retains historical due dates', () => { const value = fixture(); try { const paidId = value.repository.vehicleIds('', 100).find((id) => value.service.reevaluateVehicle(id)?.serviceType === 'PAID'); assert.ok(paidId); const old = value.service.reevaluateVehicle(paidId); assert.ok(old); const ctx = value.repository.context(paidId, asOf); assert.ok(ctx.ownership); const record = history(ctx, 0, { id: 'new-paid-anchor', externalJobCardId: 'NEW-PAID-ANCHOR', milestoneId: null, maintenanceType: 'PERIODIC', openedAt: `${asOf}T05:00:00Z`, completedAt: `${asOf}T06:00:00Z`, odometerKm: ctx.readings[0]?.km ?? 15000 }); value.repository.saveHistory(record); const next = value.service.reevaluateVehicle(paidId); assert.ok(next); assert.notEqual(next.id, old.id); const all = value.repository.opportunities(V.opportunityQuery.parse({ currentOnly: 'false', pageSize: 100 })); const oldStored = all.items.find((item) => item.id === old.id); assert.equal(oldStored?.current, false); assert.equal(oldStored?.dueDate, old.dueDate); assert.equal(all.items.filter((item) => item.vehicleId === paidId && item.current).length, 1); } finally { value.close(); } });
test('additional: timezone boundaries use the synthetic outlet business date', () => { assert.equal(businessDate('2026-12-09T20:00:00Z'), '2026-12-10'); assert.equal(businessDate('2026-12-09T18:00:00Z'), '2026-12-09'); });
test('additional: missing date evidence preserves known mileage urgency, and known date expiry overrides missing mileage', () => {
  const value = context(5, 750); value.vehicle.purchaseDate = null; assert.equal(current(value).timing, 'DUE'); assert.equal(current(value).entitlement, 'REVIEW_REQUIRED');
  assert.equal(current(context(46, null)).entitlement, 'EXPIRED');
});
test('additional: conflicting/unknown contact evidence is never upgraded to allowed', () => {
  const value = context(30, 750); assert.ok(value.profile); const original = value.profile.permissions[0]; assert.ok(original);
  value.profile.permissions = [{ ...original, id: 'allow', permission: 'allowed' }, { ...original, id: 'unknown', permission: 'unknown' }];
  assert.equal(current(value).communication, 'UNKNOWN'); value.profile.permissions.push({ ...original, id: 'denial', permission: 'denied' }); assert.equal(current(value).communication, 'DENIED');
});
test('additional: terminal/permanent decline scope survives subsequent regeneration and no service record is inferred from contact', () => {
  const value = fixture(); try {
    const op = value.service.reevaluateVehicle(vehicleId(1)); assert.ok(op);
    value.repository.recordDisposition({ id: 'permanent-vehicle-decline', opportunityId: op.id, customerId: op.customerId, ownershipId: op.ownershipId, lifecycle: 'DECLINED', permanentScope: 'vehicle', verification: 'verified', evidence: 'Synthetic permanent vehicle scope', recordedAt: '2026-12-09T06:00:00Z' });
    value.repository.recordDisposition({ id: 'later-contact', opportunityId: op.id, customerId: op.customerId, ownershipId: op.ownershipId, lifecycle: 'IN_PROGRESS', permanentScope: 'none', verification: 'verified', evidence: 'Contact is not maintenance', recordedAt: '2026-12-10T06:00:00Z' });
    assert.equal(value.service.reevaluateVehicle(vehicleId(1))?.lifecycle, 'DECLINED');
    assert.equal(value.repository.context(vehicleId(1), asOf).history.length, 0);
  } finally { value.close(); }
});
test('additional: minimum windows, contradictory intervals and unverified/future completion evidence are respected', () => {
  const value = context(10, 100); assert.ok(value.policy); const first = value.policy.milestones[0]; assert.ok(first); first.earliestDays = 15;
  assert.equal(current(value).eligibility, 'INELIGIBLE'); first.earliestDays = null;
  assert.throws(() => V.milestoneSchema.parse({ ...first, maxDays: 20 }));
  value.history = [history(value, 0, { completedAt: '2026-12-20T06:00:00Z', openedAt: '2026-12-20T05:00:00Z' })];
  assert.equal(current(value).milestoneLabel, 'F1'); value.history = [history(value, 0, { verification: 'unverified', completedAt: '2026-12-09T06:00:00Z', openedAt: '2026-12-09T05:00:00Z' })]; assert.equal(current(value).milestoneLabel, 'F1');
});
test('additional: authorized advancement to paid recurrence requires a real verified qualifying anchor', () => {
  const value = context(400, 8500); assert.ok(value.policy); const lastFree = value.policy.milestones[2]; const paid = value.policy.milestones[3]; assert.ok(lastFree && paid);
  value.history = [history(value, 0), history(value, 1)];
  value.transitions = [{ id: 'advance-to-paid', vehicleId: value.vehicle.id, policyId: value.policy.id, policyVersion: 1, fromMilestoneId: lastFree.id, toMilestoneId: paid.id, action: 'ADVANCE', effectiveOn: asOf, verification: 'verified', authorized: true, sourceEvidence: 'Verified synthetic missed-service authorization', anchorHistoryId: 'verified-external-anchor' }];
  assert.equal(current(value).serviceType, 'FREE');
  value.history.push(history(value, 0, { id: 'verified-external-anchor', milestoneId: null, maintenanceType: 'PERIODIC', location: 'EXTERNAL', openedAt: '2026-11-20T05:00:00Z', completedAt: '2026-11-20T06:00:00Z', odometerKm: 8000 }));
  const evaluated = current(value); assert.equal(evaluated.serviceType, 'PAID'); assert.equal(evaluated.dueDate, '2027-02-18'); assert.equal(evaluated.dueKm, 11000);
});
test('additional: contact/registration search normalizes display values and shared numbers do not merge customers', () => {
  const value = fixture(); try {
    const profile = value.repository.profile(customerId(1)); const contact = profile.contacts[0]; assert.ok(contact); contact.telephone = 'DEMO (OFFICE)-001'; value.repository.saveCustomer(profile);
    assert.equal(value.repository.customers(V.customerQuery.parse({ q: 'demooffice001' }), asOf).items[0]?.customer.id, customerId(1));
    const shared = value.repository.customers(V.customerQuery.parse({ q: 'DEMO-SHARED-FAMILY-CONTACT', pageSize: 100 }), asOf); assert.ok(shared.total > 1);
    const registration = value.repository.customers(V.customerQuery.parse({ q: 'demo-r000001' }), asOf); assert.equal(registration.items[0]?.customer.id, customerId(1));
    assert.equal(value.repository.customers(V.customerQuery.parse({ q: "' OR 1=1 --" }), asOf).total, 0);
  } finally { value.close(); }
});
test('additional: verified terminal disposition remains terminal without inventing maintenance completion', () => {
  const value = fixture(); try {
    const op = value.service.reevaluateVehicle(vehicleId(1)); assert.ok(op);
    value.repository.recordDisposition({ id: 'verified-terminal', opportunityId: op.id, customerId: op.customerId, ownershipId: op.ownershipId, lifecycle: 'COMPLETED', permanentScope: 'none', verification: 'verified', evidence: 'Synthetic verified terminal outcome', recordedAt: '2026-12-10T06:00:00Z' });
    const first = value.service.reevaluateVehicle(vehicleId(1)); const second = value.service.reevaluateVehicle(vehicleId(1));
    assert.equal(first?.lifecycle, 'COMPLETED'); assert.equal(second?.lifecycle, 'COMPLETED'); assert.equal(second?.current, false); assert.equal(second?.customerId, op.customerId);
    assert.equal(value.repository.context(vehicleId(1), asOf).history.length, 0);
    assert.equal(current(value.repository.context(vehicleId(1), asOf)).milestoneLabel, 'F1');
  } finally { value.close(); }
});

test('vehicle recalls and software updates are optional, strict and seeded deterministically', () => {
  const plans = [...generateVehiclePlans(40, 55, scope, asOf)];
  const base = plans[0]!.vehicle;
  const recall = { id: 'r1', code: 'R-1', name: 'Test recall', severity: 'safety-critical', issuedOn: '2026-07-12', description: 'Inspect.', status: 'open',
    parts: [{ name: 'Part', partNumber: 'P-1', qty: 1, action: 'replace' }], labour: [{ name: 'Labour', code: 'L-1', hours: 0.5 }] };
  const update = { id: 'u1', ecuType: 'EMS', currentVersion: 'v1', nextVersion: 'v2', description: 'Flash.', status: 'pending' };
  assert.ok(V.vehicleSchema.safeParse(base).success);
  assert.ok(V.vehicleSchema.safeParse({ ...base, recalls: [recall], softwareUpdates: [update] }).success);
  assert.ok(!V.vehicleSchema.safeParse({ ...base, recalls: [{ ...recall, severity: 'cosmetic' }] }).success);
  assert.ok(!V.vehicleSchema.safeParse({ ...base, recalls: [{ ...recall, extra: 1 }] }).success);
  assert.ok(!V.vehicleSchema.safeParse({ ...base, softwareUpdates: [{ ...update, status: 'unknown' }] }).success);
  assert.ok(!V.vehicleSchema.safeParse({ ...base, softwareUpdates: [{ ...update, extra: 1 }] }).success);
  const withRecalls = plans.filter((plan) => plan.vehicle.recalls?.length), withUpdates = plans.filter((plan) => plan.vehicle.softwareUpdates?.length);
  assert.ok(withRecalls.length >= 5 && withRecalls.length < 20, `recall vehicles: ${withRecalls.length}`);
  assert.ok(withUpdates.length >= 8 && withUpdates.length < 20, `update vehicles: ${withUpdates.length}`);
  assert.ok(withRecalls.some((plan) => plan.vehicle.recalls?.some((item) => item.severity === 'safety-critical' && item.status === 'open')));
  assert.ok(withUpdates.some((plan) => plan.vehicle.softwareUpdates?.some((item) => item.status === 'pending')));
  assert.ok(plans.every((plan) => (plan.vehicle.recalls ?? []).every((item) => item.issuedOn < asOf)));
  assert.deepEqual([...generateVehiclePlans(40, 55, scope, asOf)].map((plan) => [plan.vehicle.recalls, plan.vehicle.softwareUpdates]), plans.map((plan) => [plan.vehicle.recalls, plan.vehicle.softwareUpdates]));
});
