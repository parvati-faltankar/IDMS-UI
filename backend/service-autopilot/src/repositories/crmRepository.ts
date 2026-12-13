import {applyDemoRevenueEstimate} from '../seeds/demoRevenueEstimates.js';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type * as C from '@service-autopilot/contracts';
import * as V from '../domain/validation.js';
import { businessDate, type BusinessClock, evaluateVehicle, isQualifying } from '../domain/serviceEngine.js';
import { unifiedOpportunitySchema } from '../domain/commercialValidation.js';

export interface CrmRepository {
  transaction<T>(action: () => T): T;
  context(vehicleId: string, asOf: string): C.VehicleContext;
  vehicleIds(after: string, limit: number): string[];
  saveEvaluation(vehicleId: string, result: C.VehicleEvaluation, clock: BusinessClock): C.Opportunity | null;
  customers(query: V.CustomerQuery, asOf: string): C.Page<C.CustomerRow>;
  opportunities(query: V.OpportunityQuery): C.Page<C.UnifiedOpportunityRow>;
}
type Table = 'dealers' | 'outlets' | 'employees' | 'customers' | 'customer_contacts' | 'customer_addresses' | 'contact_permissions' | 'oems' | 'models' | 'variants' | 'vehicles' | 'ownerships' | 'odometer_observations' | 'service_history' | 'milestone_transitions' | 'policy_assignments' | 'opportunities' | 'opportunity_dispositions';
export const normalizeName = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
export const normalizeIdentity = (value: string | null) => (value ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();
const normalizedContact = (value: string | null) => normalizeIdentity(value).toLowerCase();
const json = (value: unknown) => JSON.stringify(value);
function decode<T>(row: Record<string, unknown> | undefined, schema: z.ZodType<T>): T {
  if (!row || typeof row.data !== 'string') throw new V.DomainError(404, 'NOT_FOUND', 'Record not found in the configured scope.');
  const value: unknown = JSON.parse(row.data);
  return schema.parse(value);
}
const likePrefix = (value: string) => value.replace(/[\\%_]/g, '\\$&') + '%';

export class SqliteCrmRepository implements CrmRepository {
  private depth = 0;
  private readonly generalizedSchema: boolean;
  constructor(readonly db: DatabaseSync, readonly scope: C.Scope) { this.generalizedSchema=this.db.prepare('PRAGMA table_info(opportunity_evaluations)').all().some(row=>row.name==='rule_key'); }

  transaction<T>(action: () => T): T {
    const depth = this.depth++;
    this.db.exec(depth ? `SAVEPOINT crm_${depth}` : 'BEGIN IMMEDIATE');
    try { const result = action(); this.db.exec(depth ? `RELEASE crm_${depth}` : 'COMMIT'); return result; }
    catch (error) { this.db.exec(depth ? `ROLLBACK TO crm_${depth}` : 'ROLLBACK'); if (depth) this.db.exec(`RELEASE crm_${depth}`); throw error; }
    finally { this.depth--; }
  }
  assertScope(value: C.Scope): void {
    if (value.dealerId !== this.scope.dealerId || value.outletId !== this.scope.outletId) throw new V.DomainError(403, 'SCOPE_MISMATCH', 'Only the configured synthetic dealer/outlet is accessible.');
  }
  private persist(table: Table, value: { id: string }, columns: Record<string, SQLInputValue>): void {
    const existing = this.db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(value.id);
    if (existing && existing.dealer_id !== undefined && existing.dealer_id !== this.scope.dealerId) throw new V.DomainError(403, 'SCOPE_MISMATCH', 'Record belongs to a different dealer.');
    if (existing && existing.outlet_id !== undefined && existing.outlet_id !== this.scope.outletId) throw new V.DomainError(403, 'SCOPE_MISMATCH', 'Record belongs to a different outlet.');
    if (existing && table !== 'opportunities' && ((existing.customer_id !== undefined && columns.customer_id !== undefined && existing.customer_id !== columns.customer_id)
      || (existing.vehicle_id !== undefined && columns.vehicle_id !== undefined && existing.vehicle_id !== columns.vehicle_id))) throw new V.DomainError(409, 'IMMUTABLE_RECORD_CONTEXT', 'Use a new stable ID instead of reassigning historical record context.');
    const values = { id: value.id, ...columns, data: json(value) };
    const keys = Object.keys(values);
    this.db.prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')}) ON CONFLICT(id) DO UPDATE SET ${keys.filter((key) => key !== 'id').map((key) => `${key}=excluded.${key}`).join(',')}`).run(...Object.values(values));
  }
  private one<T>(table: Table, id: string, schema: z.ZodType<T>, outletScoped = false): T {
    return decode(this.db.prepare(`SELECT data FROM ${table} WHERE id=? AND dealer_id=?${outletScoped ? ' AND outlet_id=?' : ''}`).get(...(outletScoped ? [id, this.scope.dealerId, this.scope.outletId] : [id, this.scope.dealerId])), schema);
  }
  private many<T>(table: Table, column: string, value: string, schema: z.ZodType<T>): T[] {
    return this.db.prepare(`SELECT data FROM ${table} WHERE dealer_id=? AND ${column}=? ORDER BY id`).all(this.scope.dealerId, value).map((row) => decode(row, schema));
  }
  private vehicle(id: string) { return this.one('vehicles', id, V.vehicleSchema, true); }
  profile(id: string): C.CustomerProfile {
    return { customer: this.one('customers', id, V.customerSchema, true), contacts: this.many('customer_contacts', 'customer_id', id, V.contactSchema),
      addresses: this.many('customer_addresses', 'customer_id', id, V.addressSchema), permissions: this.many('contact_permissions', 'customer_id', id, V.permissionSchema) };
  }
  saveOrganization(dealer: C.Organization, outlet: C.Outlet): void {
    const d = V.validate(V.organizationSchema, dealer); const o = V.validate(V.outletSchema, outlet);
    if (d.id !== this.scope.dealerId || o.id !== this.scope.outletId || o.dealerId !== d.id) throw new V.DomainError(403, 'SCOPE_MISMATCH', 'Synthetic organization scope mismatch.');
    this.persist('dealers', d, { code: d.code }); this.persist('outlets', o, { dealer_id: d.id, code: o.code });
  }
  saveEmployee(input: C.Employee): C.Employee {
    const value = V.validate(V.employeeSchema, input); this.assertScope(value);
    this.persist('employees', value, { dealer_id: value.dealerId, outlet_id: value.outletId, code: value.code }); return value;
  }
  saveCatalog(kind: 'oem' | 'model' | 'variant', input: C.CatalogItem | C.Model | C.Variant): void {
    if (kind === 'oem') { const item = V.validate(V.oemSchema, input); this.persist('oems', item, { dealer_id: this.scope.dealerId, code: item.code }); }
    if (kind === 'model') { const item = V.validate(V.modelSchema, input); this.persist('models', item, { dealer_id: this.scope.dealerId, code: item.code, oem_id: item.oemId }); }
    if (kind === 'variant') { const item = V.validate(V.variantSchema, input); this.persist('variants', item, { dealer_id: this.scope.dealerId, code: item.code, oem_id: item.oemId, model_id: item.modelId }); }
  }
  saveCustomer(input: C.CustomerProfile): C.CustomerProfile {
    const value = V.validate(V.profileSchema, input); this.assertScope(value.customer);
    if (value.customer.assignedCreId) {
      const employee = this.one('employees', value.customer.assignedCreId, V.employeeSchema, true);
      if (!employee.active) throw new V.DomainError(409, 'INACTIVE_CRE', 'Assigned CRE must be active.');
    }
    return this.transaction(() => {
      const c = value.customer;
      this.persist('customers', c, { dealer_id: c.dealerId, outlet_id: c.outletId, display_name: c.displayName, normalized_name: normalizeName(c.displayName), assigned_cre_id: c.assignedCreId, status: c.status });
      for (const item of [...value.contacts, ...value.addresses, ...value.permissions]) if (item.customerId !== c.id) throw new V.DomainError(400, 'CUSTOMER_REFERENCE_MISMATCH', 'Child records must reference their customer.');
      for (const item of value.contacts) {
        this.persist('customer_contacts', item, { dealer_id: c.dealerId, customer_id: c.id, normalized_mobile: normalizedContact(item.mobile), normalized_alternate: normalizedContact(item.alternateMobile), normalized_telephone: normalizedContact(item.telephone), normalized_email: (item.email ?? '').trim().toLowerCase() });
      }
      for (const item of value.addresses) this.persist('customer_addresses', item, { dealer_id: c.dealerId, customer_id: c.id });
      for (const item of value.permissions) this.persist('contact_permissions', item, { dealer_id: c.dealerId, customer_id: c.id, contact_id: item.contactId, channel: item.channel, purpose: item.purpose, permission: item.permission, recorded_at: item.recordedAt });
      return this.profile(c.id);
    });
  }
  /** Sets or clears Do-not-disturb in one transaction. Enabling snapshots every permission row and denies all channel/purpose pairs; clearing restores the snapshot exactly. */
  setDoNotDisturb(customerId: string, input: unknown, clock: BusinessClock): C.Customer {
    const value = V.validate(V.doNotDisturbSchema, input);
    return this.transaction(() => {
      const actor = this.db.prepare('SELECT data FROM employees WHERE dealer_id=? AND outlet_id=? AND id=?').get(this.scope.dealerId, this.scope.outletId, value.actorId);
      const employee = actor ? decode(actor, V.employeeSchema) : null;
      // Same actor rule as reviewed engagement saves: an active CRE of this outlet.
      if (!employee || !employee.active || employee.role.toUpperCase() !== 'CRE') throw new V.DomainError(422, 'ACTIVE_CRE_REQUIRED', 'Select an active synthetic CRE from this outlet.');
      const profile = this.profile(customerId); const customer = profile.customer; const current = customer.contactPreference ?? null;
      if (value.enabled && current?.doNotDisturb) throw new V.DomainError(409, 'DO_NOT_DISTURB_ALREADY_ON', 'Do-not-disturb is already on for this customer.');
      if (!value.enabled && !current?.doNotDisturb) throw new V.DomainError(409, 'DO_NOT_DISTURB_NOT_ON', 'Do-not-disturb is not on for this customer.');
      const recordedAt = clock.now();
      // Denials must be effective on the business date even when the wall clock runs ahead of it.
      const endOfBusinessDay = new Date(`${clock.today()}T23:59:59.999+05:30`).toISOString();
      const effectiveAt = recordedAt < endOfBusinessDay ? recordedAt : endOfBusinessDay;
      const reason = value.enabled ? value.reason : null;
      const entry: C.ContactPreferenceEntry = { doNotDisturb: value.enabled, reason, remark: value.remark, recordedBy: employee.id, recordedAt };
      const history = [entry, ...(current?.history ?? [])].slice(0, 20);
      const writePermission = (item: C.Permission) => this.persist('contact_permissions', item, { dealer_id: this.scope.dealerId, customer_id: customer.id, contact_id: item.contactId, channel: item.channel, purpose: item.purpose, permission: item.permission, recorded_at: item.recordedAt });
      let contactPreference: C.ContactPreference;
      if (value.enabled) {
        const previousPermissions = profile.permissions;
        for (const item of previousPermissions) writePermission({ ...item, permission: 'denied', source: 'do-not-disturb', recordedAt: effectiveAt });
        for (const channel of ['call', 'sms', 'whatsapp', 'email', 'ivr', 'in_person'] as const) for (const purpose of ['service', 'promotion', 'recovery', 'callback'] as const)
          writePermission({ id: `${customer.id}-dnd-${channel}-${purpose}`, customerId: customer.id, contactId: null, channel, purpose, permission: 'denied', source: 'do-not-disturb', recordedAt: effectiveAt });
        contactPreference = { ...entry, previousPermissions, history };
      } else {
        this.db.prepare('DELETE FROM contact_permissions WHERE dealer_id=? AND customer_id=?').run(this.scope.dealerId, customer.id);
        for (const item of current?.previousPermissions ?? []) writePermission(item);
        contactPreference = { ...entry, previousPermissions: [], history };
      }
      const updated = V.validate(V.customerSchema, { ...customer, contactPreference, updatedAt: recordedAt });
      this.persist('customers', updated, { dealer_id: updated.dealerId, outlet_id: updated.outletId, display_name: updated.displayName, normalized_name: normalizeName(updated.displayName), assigned_cre_id: updated.assignedCreId, status: updated.status });
      return updated;
    });
  }
  saveVehicle(input: C.Vehicle): C.Vehicle {
    const value = V.validate(V.vehicleSchema, input); this.assertScope(value);
    if (!normalizeIdentity(value.chassis)) throw new V.DomainError(400, 'INVALID_CHASSIS_IDENTITY', 'Chassis identity must contain meaningful letters or digits; no universal length is imposed.');
    const previous = this.db.prepare('SELECT chassis_normalized,verification FROM vehicles WHERE dealer_id=? AND id=?').get(this.scope.dealerId, value.id);
    if (previous?.verification === 'verified' && value.verification === 'verified' && previous.chassis_normalized !== normalizeIdentity(value.chassis)) throw new V.DomainError(409, 'IDENTITY_REVIEW_REQUIRED', 'Changing an established verified chassis requires identity review.');
    if (value.externalReference && value.verification === 'verified' && this.db.prepare("SELECT id FROM vehicles WHERE dealer_id=? AND external_reference=? AND id<>? AND verification='verified'").get(this.scope.dealerId, value.externalReference, value.id)) throw new V.DomainError(409, 'IDENTITY_REVIEW_REQUIRED', 'Conflicting verified external identities require review.');
    if (value.sellingDealerId && value.sellingDealerId !== this.scope.dealerId) throw new V.DomainError(403, 'SCOPE_MISMATCH', 'Unknown selling dealer.');
    if (value.sellingOutletId && value.sellingOutletId !== this.scope.outletId) throw new V.DomainError(403, 'SCOPE_MISMATCH', 'Unknown selling outlet.');
    const conflict = this.db.prepare("SELECT id FROM vehicles WHERE dealer_id=? AND chassis_normalized=? AND verification='verified' AND id<>?").get(this.scope.dealerId, normalizeIdentity(value.chassis), value.id);
    if (value.verification === 'verified' && conflict) throw new V.DomainError(409, 'IDENTITY_REVIEW_REQUIRED', 'Conflicting verified chassis identities require review.');
    this.persist('vehicles', value, { dealer_id: value.dealerId, outlet_id: value.outletId, registration_normalized: normalizeIdentity(value.registration), chassis_normalized: normalizeIdentity(value.chassis), external_reference: value.externalReference, oem_id: value.oemId, model_id: value.modelId, variant_id: value.variantId, verification: value.verification });
    return value;
  }
  saveOwnership(input: C.Ownership): C.Ownership {
    const value = V.validate(V.ownershipSchema, input); this.assertScope(value); this.vehicle(value.vehicleId); this.profile(value.customerId);
    this.persist('ownerships', value, { dealer_id: value.dealerId, outlet_id: value.outletId, customer_id: value.customerId, vehicle_id: value.vehicleId, starts_on: value.startsOn, ends_on: value.endsOn, verification: value.verification }); return value;
  }
  saveReading(input: C.Odometer): C.Odometer {
    const value = V.validate(V.odometerSchema, input); this.vehicle(value.vehicleId);
    const existing = this.many('odometer_observations', 'vehicle_id', value.vehicleId, V.odometerSchema).filter((item) => item.id !== value.id && item.verification === 'verified');
    if (value.correctionReference && !existing.some((item) => item.id === value.correctionReference && item.recordedAt <= value.recordedAt)) throw new V.DomainError(409, 'INVALID_CORRECTION_REFERENCE', 'Correction must reference an earlier verified observation on this vehicle.');
    if (value.verification === 'verified') {
      const before = existing.filter((item) => item.recordedAt <= value.recordedAt).sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];
      const after = existing.filter((item) => item.recordedAt >= value.recordedAt).sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))[0];
      if ((before && value.km < before.km && !value.correctionReference) || (after && value.km > after.km && !after.correctionReference)) throw new V.DomainError(409, 'ODOMETER_REGRESSION', 'Decreasing verified readings require correction/reset evidence.');
    }
    this.persist('odometer_observations', value, { dealer_id: this.scope.dealerId, vehicle_id: value.vehicleId, km: value.km, recorded_at: value.recordedAt, verification: value.verification, correction_reference: value.correctionReference }); return value;
  }
  policy(id: string, version: number): C.ServicePolicy {
    return decode(this.db.prepare('SELECT data FROM service_policies WHERE dealer_id=? AND id=? AND version=?').get(this.scope.dealerId, id, version), V.policySchema);
  }
  savePolicy(input: C.ServicePolicy): C.ServicePolicy {
    const value = V.validate(V.policySchema, input);
    this.one('oems', value.oemId, V.oemSchema);
    if (value.modelId && this.one('models', value.modelId, V.modelSchema).oemId !== value.oemId) throw new V.DomainError(409, 'POLICY_APPLICABILITY_MISMATCH', 'Model does not belong to this OEM.');
    if (value.variantId) { const variant = this.one('variants', value.variantId, V.variantSchema); if (variant.oemId !== value.oemId || (value.modelId && variant.modelId !== value.modelId)) throw new V.DomainError(409, 'POLICY_APPLICABILITY_MISMATCH', 'Variant does not match policy applicability.'); }
    const existing = this.db.prepare('SELECT data FROM service_policies WHERE dealer_id=? AND id=? AND version=?').get(this.scope.dealerId, value.id, value.version);
    if (existing) { if (existing.data !== json(value)) throw new V.DomainError(409, 'POLICY_VERSION_IMMUTABLE', 'Create a new explicit policy version instead of editing an existing version.'); return value; }
    return this.transaction(() => {
      this.db.prepare('INSERT INTO service_policies VALUES (?,?,?,?,?,?,?,?,?)').run(value.id, this.scope.dealerId, value.version, value.oemId, value.modelId, value.variantId, value.effectiveFrom, value.effectiveTo, json(value));
      for (const milestone of value.milestones) this.db.prepare('INSERT INTO service_milestones VALUES (?,?,?,?,?,?)').run(this.scope.dealerId, value.id, value.version, milestone.id, milestone.sequence, json(milestone));
      return value;
    });
  }
  assignPolicy(input: C.PolicyAssignment): C.PolicyAssignment {
    const value = V.validate(V.assignmentSchema, input); const vehicle = this.vehicle(value.vehicleId); const policy = this.policy(value.policyId, value.policyVersion);
    const anchor = policy.applicabilityAnchor === 'purchase' ? vehicle.purchaseDate : policy.applicabilityAnchor === 'delivery' ? vehicle.deliveryDate : vehicle.invoiceDate;
    if (policy.status !== 'active' || policy.oemId !== vehicle.oemId || (policy.modelId && policy.modelId !== vehicle.modelId) || (policy.variantId && policy.variantId !== vehicle.variantId)
      || !anchor || anchor < policy.effectiveFrom || (policy.effectiveTo && anchor >= policy.effectiveTo)) throw new V.DomainError(409, 'POLICY_ASSIGNMENT_INCOMPATIBLE', 'Policy applicability or effective anchor does not match this vehicle.');
    return this.transaction(() => {
      const assignments = this.many('policy_assignments', 'vehicle_id', vehicle.id, V.assignmentSchema);
      const same = assignments.find((item) => item.id === value.id);
      if (same) { if (json(same) !== json(value)) throw new V.DomainError(409, 'ASSIGNMENT_IMMUTABLE', 'Create an explicit new assignment.'); return same; }
      for (const old of assignments.filter((item) => !item.endsOn)) {
        if (old.startsOn >= value.startsOn) throw new V.DomainError(409, 'ASSIGNMENT_DATE_CONFLICT', 'A new assignment must start after the previous assignment.');
        const closed = { ...old, endsOn: value.startsOn };
        this.persist('policy_assignments', closed, { dealer_id: this.scope.dealerId, vehicle_id: old.vehicleId, policy_id: old.policyId, policy_version: old.policyVersion, starts_on: old.startsOn, ends_on: closed.endsOn });
      }
      this.persist('policy_assignments', value, { dealer_id: this.scope.dealerId, vehicle_id: value.vehicleId, policy_id: value.policyId, policy_version: value.policyVersion, starts_on: value.startsOn, ends_on: value.endsOn }); return value;
    });
  }
  saveHistory(input: C.ServiceHistory): C.ServiceHistory {
    const value = V.validate(V.historySchema, input); this.assertScope(value); this.vehicle(value.vehicleId); this.profile(value.customerId);
    const on = businessDate(value.openedAt);
    const owner = this.many('ownerships', 'vehicle_id', value.vehicleId, V.ownershipSchema).find((item) => item.customerId === value.customerId && item.verification === 'verified' && item.startsOn <= on && (!item.endsOn || on < item.endsOn));
    if (value.verification === 'verified' && !owner) throw new V.DomainError(409, 'SERVICE_CUSTOMER_OWNERSHIP_MISMATCH', 'Verified service must retain the customer who owned the vehicle on that business date.');
    if (value.policyId && value.policyVersion) {
      const policy = this.policy(value.policyId, value.policyVersion);
      if (value.milestoneId && !policy.milestones.some((item) => item.id === value.milestoneId)) throw new V.DomainError(409, 'HISTORY_MILESTONE_MISMATCH', 'Unknown policy milestone.');
    }
    this.persist('service_history', value, { dealer_id: value.dealerId, outlet_id: value.outletId, vehicle_id: value.vehicleId, customer_id: value.customerId, external_job_card_id: value.externalJobCardId,
      completed_at: value.completedAt, status: value.status, verification: value.verification, qualifying: Number(value.qualifying), policy_id: value.policyId, policy_version: value.policyVersion,
      milestone_id: value.milestoneId, location: value.location, invoice_paise: value.invoicePaise }); return value;
  }
  saveTransition(input: C.MilestoneTransition): C.MilestoneTransition {
    const value = V.validate(V.transitionSchema, input); this.vehicle(value.vehicleId);
    const policy = this.policy(value.policyId, value.policyVersion); const ordered = [...policy.milestones].sort((a, b) => a.sequence - b.sequence);
    const from = ordered.findIndex((item) => item.id === value.fromMilestoneId);
    const next = ordered[from + 1];
    if (from < 0 || ordered[from]?.serviceType !== 'FREE' || (value.action === 'ADVANCE' && (!next || next.id !== value.toMilestoneId)) || (value.action === 'TERMINATE' && value.toMilestoneId !== null)) throw new V.DomainError(409, 'INVALID_MILESTONE_TRANSITION', 'Transitions must explicitly advance one policy milestone or terminate.');
    if (value.verification === 'verified' && !value.authorized) throw new V.DomainError(409, 'TRANSITION_NOT_AUTHORIZED', 'Verified transitions require explicit policy authorization.');
    if (value.action === 'ADVANCE' && next?.serviceType === 'PAID') {
      const anchor = this.many('service_history', 'vehicle_id', value.vehicleId, V.historySchema).find((item) => item.id === value.anchorHistoryId);
      if (!anchor || !isQualifying(anchor, next, value.effectiveOn, 'Asia/Kolkata')) throw new V.DomainError(409, 'PAID_TRANSITION_ANCHOR_REQUIRED', 'Advancement to paid recurrence requires a verified qualifying maintenance anchor.');
    }
    this.persist('milestone_transitions', value, { dealer_id: this.scope.dealerId, vehicle_id: value.vehicleId, policy_id: value.policyId, policy_version: value.policyVersion, from_milestone_id: value.fromMilestoneId, anchor_history_id: value.anchorHistoryId }); return value;
  }
  context(vehicleId: string, asOf: string): C.VehicleContext {
    const vehicle = this.vehicle(vehicleId);
    const ownerships = this.many('ownerships', 'vehicle_id', vehicleId, V.ownershipSchema);
    const ownership = ownerships.find((item) => item.verification === 'verified' && item.startsOn <= asOf && (!item.endsOn || item.endsOn > asOf)) ?? null;
    const assignment = this.many('policy_assignments', 'vehicle_id', vehicleId, V.assignmentSchema).find((item) => item.startsOn <= asOf && (!item.endsOn || item.endsOn > asOf)) ?? null;
    return { vehicle, ownership, ownerships, profile: ownership ? this.profile(ownership.customerId) : null,
      assignment, policy: assignment ? this.policy(assignment.policyId, assignment.policyVersion) : null,
      readings: this.many('odometer_observations', 'vehicle_id', vehicleId, V.odometerSchema), history: this.many('service_history', 'vehicle_id', vehicleId, V.historySchema),
      transitions: this.many('milestone_transitions', 'vehicle_id', vehicleId, V.transitionSchema) };
  }
  vehicleIds(after: string, limit: number): string[] {
    return this.db.prepare('SELECT id FROM vehicles WHERE dealer_id=? AND outlet_id=? AND id>? ORDER BY id LIMIT ?').all(this.scope.dealerId, this.scope.outletId, after, limit).map((row) => z.string().parse(row.id));
  }
  private saveOpportunity(value: C.Opportunity): void {
    this.persist('opportunities', V.opportunitySchema.parse(value), { dealer_id: value.dealerId, outlet_id: value.outletId, customer_id: value.customerId, vehicle_id: value.vehicleId, ownership_id: value.ownershipId,
      opportunity_type: value.opportunityType, subtype: value.subtype, cycle_key: value.cycleKey, policy_id: value.policyId, policy_version: value.policyVersion,
      due_date: value.dueDate, timing: value.timing, entitlement: value.entitlement, lifecycle: value.lifecycle, is_current: Number(value.current), record_version: value.recordVersion,
      created_at: value.createdAt, evaluated_at: value.evaluatedAt, updated_at: value.updatedAt,
      ...(this.generalizedSchema?{eligibility:value.eligibility,communication:value.communication,assigned_cre_id:value.assignedCreId}:{}) });
    if(this.generalizedSchema)this.db.prepare('INSERT INTO opportunity_evaluations(opportunity_id,business_date,policy_version,rule_key,data) VALUES (?,?,?,?,?) ON CONFLICT(opportunity_id,business_date,rule_key) DO UPDATE SET data=excluded.data').run(value.id,value.businessDate,value.policyVersion,`SERVICE:${value.policyVersion}`,json(value));
    else this.db.prepare('INSERT INTO opportunity_evaluations VALUES (?,?,?,?) ON CONFLICT(opportunity_id,business_date,policy_version) DO UPDATE SET data=excluded.data').run(value.id, value.businessDate, value.policyVersion, json(value));
  }
  saveEvaluation(vehicleId: string, result: C.VehicleEvaluation, clock: BusinessClock): C.Opportunity | null {
    return this.transaction(() => {
      const existing = this.db.prepare("SELECT data FROM opportunities WHERE dealer_id=? AND vehicle_id=? AND opportunity_type='SERVICE' ORDER BY id").all(this.scope.dealerId,vehicleId).map(row=>decode(row,V.opportunitySchema)); const evaluation = result.current; const now = clock.now();
      for (const old of existing.filter((item) => item.current && item.cycleKey !== evaluation?.cycleKey)) {
        const terminal = old.lifecycle === 'COMPLETED' || old.lifecycle === 'DECLINED';
        const lifecycle: C.Lifecycle = terminal ? old.lifecycle : result.completedMilestoneIds.includes(old.milestoneId) ? 'COMPLETED' : result.terminated ? 'TERMINATED' : evaluation ? 'SUPERSEDED' : 'SUPPRESSED';
        this.saveOpportunity({ ...old, current: false, lifecycle, suppressionReasons: result.suppressionReasons, recordVersion: old.recordVersion + 1, evaluatedAt: now, updatedAt: now, businessDate: clock.today() });
      }
      if (!evaluation) return null;
      const old = existing.find((item) => item.cycleKey === evaluation.cycleKey);
      const dispositions = this.db.prepare("SELECT d.data FROM opportunity_dispositions d JOIN opportunities o ON o.id=d.opportunity_id AND o.dealer_id=d.dealer_id WHERE d.dealer_id=? AND o.vehicle_id=? AND o.opportunity_type='SERVICE'").all(this.scope.dealerId, vehicleId).map((row) => decode(row, V.dispositionSchema));
      const applies = dispositions.filter((item) => item.permanentScope === 'vehicle' || (item.customerId === evaluation.customerId && (item.permanentScope === 'customer_vehicle' || (item.opportunityId === old?.id && item.ownershipId === evaluation.ownershipId))))
        .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt) || a.id.localeCompare(b.id));
      const human = applies.filter((item) => item.lifecycle === 'DECLINED' && item.permanentScope !== 'none').at(-1) ?? applies.at(-1);
      const lifecycle = old?.lifecycle === 'COMPLETED' ? 'COMPLETED' : human?.lifecycle ?? evaluation.lifecycle;
      const id = old?.id ?? `opp_${createHash('sha256').update(`${this.scope.dealerId}:${evaluation.cycleKey}`).digest('hex').slice(0, 24)}`;
      const value: C.Opportunity = { ...evaluation, ...this.scope, id, lifecycle, opportunityType: 'SERVICE', subtype: evaluation.serviceType,
        sourceType: evaluation.serviceType === 'FREE' ? 'SERVICE_POLICY' : 'SERVICE_HISTORY', current: lifecycle !== 'COMPLETED',
        createdAt: old?.createdAt ?? now, evaluatedAt: now, updatedAt: now, recordVersion: (old?.recordVersion ?? 0) + 1, businessDate: clock.today() };
      // A verified terminal business outcome keeps its original identity/owner and interaction context.
      const persisted = applyDemoRevenueEstimate(old?.lifecycle === 'COMPLETED' ? { ...old, current: false, evaluatedAt: now, updatedAt: now, recordVersion: old.recordVersion + 1 } : value);
      this.saveOpportunity(persisted);
      return persisted;
    });
  }
  recordDisposition(input: C.Disposition): C.Disposition {
    const value = V.validate(V.dispositionSchema, input); const opportunity = this.one('opportunities', value.opportunityId, unifiedOpportunitySchema, true);
    if (value.customerId !== opportunity.customerId || value.ownershipId !== opportunity.ownershipId) throw new V.DomainError(409, 'DISPOSITION_OWNER_MISMATCH', 'Human interactions must retain their actual customer/ownership context.');
    this.persist('opportunity_dispositions', value, { dealer_id: this.scope.dealerId, opportunity_id: value.opportunityId, customer_id: value.customerId, ownership_id: value.ownershipId }); return value;
  }
  customers(query: V.CustomerQuery, asOf: string): C.Page<C.CustomerRow> {
    const where = `c.dealer_id=? AND c.outlet_id=? AND (?='' OR c.normalized_name LIKE ? ESCAPE '\\' OR EXISTS(SELECT 1 FROM customer_contacts t WHERE t.dealer_id=c.dealer_id AND t.customer_id=c.id AND (t.normalized_mobile LIKE ? ESCAPE '\\' OR t.normalized_alternate LIKE ? ESCAPE '\\' OR t.normalized_telephone LIKE ? ESCAPE '\\' OR t.normalized_email LIKE ? ESCAPE '\\')) OR EXISTS(SELECT 1 FROM ownerships o JOIN vehicles v ON v.id=o.vehicle_id AND v.dealer_id=o.dealer_id WHERE o.customer_id=c.id AND o.dealer_id=c.dealer_id AND o.verification='verified' AND o.starts_on<=? AND (o.ends_on IS NULL OR o.ends_on>?) AND (v.registration_normalized LIKE ? ESCAPE '\\' OR v.chassis_normalized LIKE ? ESCAPE '\\')))`;
    const params: SQLInputValue[] = [this.scope.dealerId, this.scope.outletId, query.q, likePrefix(normalizeName(query.q)), likePrefix(normalizedContact(query.q)), likePrefix(normalizedContact(query.q)), likePrefix(normalizedContact(query.q)), likePrefix(query.q.toLowerCase()), asOf, asOf, likePrefix(normalizeIdentity(query.q)), likePrefix(normalizeIdentity(query.q))];
    const total = Number(this.db.prepare(`SELECT count(*) AS count FROM customers c WHERE ${where}`).get(...params)?.count ?? 0);
    const items = this.db.prepare(`SELECT c.data,(SELECT count(*) FROM ownerships o WHERE o.dealer_id=c.dealer_id AND o.customer_id=c.id AND o.verification='verified' AND o.starts_on<=? AND (o.ends_on IS NULL OR o.ends_on>?)) AS vehicle_count FROM customers c WHERE ${where} ORDER BY c.normalized_name ${query.sort === 'name_desc' ? 'DESC' : 'ASC'}, c.id ASC LIMIT ? OFFSET ?`).all(asOf, asOf, ...params, query.pageSize, (query.page - 1) * query.pageSize)
      .map((row) => ({ customer: decode(row, V.customerSchema), vehicleCount: Number(row.vehicle_count) }));
    return { items, total, page: query.page, pageSize: query.pageSize };
  }
  vehicles(query: V.VehicleQuery): C.Page<C.Vehicle> {
    const term = normalizeIdentity(query.q);
    const parameters: SQLInputValue[] = [this.scope.dealerId, this.scope.outletId, query.q, likePrefix(term), likePrefix(term)];
    const where = "dealer_id=? AND outlet_id=? AND (?='' OR registration_normalized LIKE ? ESCAPE '\\' OR chassis_normalized LIKE ? ESCAPE '\\')";
    const total = Number(this.db.prepare(`SELECT count(*) AS count FROM vehicles WHERE ${where}`).get(...parameters)?.count ?? 0);
    const items = this.db.prepare(`SELECT data FROM vehicles WHERE ${where} ORDER BY registration_normalized ${query.sort === 'registration_desc' ? 'DESC' : 'ASC'},id ASC LIMIT ? OFFSET ?`).all(...parameters, query.pageSize, (query.page - 1) * query.pageSize).map((row) => decode(row, V.vehicleSchema));
    return { items, total, page: query.page, pageSize: query.pageSize };
  }
  customerDetail(id: string, asOf: string): C.CustomerDetail {
    const profile = this.profile(id); const ownerships = this.many('ownerships', 'customer_id', id, V.ownershipSchema);
    if (ownerships.length > 100) throw new V.DomainError(409, 'DETAIL_TOO_LARGE', 'Use paginated vehicle search for this customer.');
    return { ...profile, vehicles: ownerships.map((ownership) => { const context = this.context(ownership.vehicleId, asOf);
      return { vehicle: context.vehicle, modelName: this.one('models', context.vehicle.modelId, V.modelSchema).name, ownership, current: context.ownership?.id === ownership.id ? evaluateVehicle(context, asOf).current : null, history: context.history.slice(-100) }; }) };
  }
  private opportunityWhere(query: V.OpportunityQuery): { sql: string; params: SQLInputValue[] } {
    const clauses = ['o.dealer_id=?', 'o.outlet_id=?']; const params: SQLInputValue[] = [this.scope.dealerId, this.scope.outletId];
    if (query.currentOnly) clauses.push('o.is_current=1');
    if(query.serviceType)clauses.push("o.opportunity_type='SERVICE'");
    for(const [column,value]of [['opportunity_type',query.opportunityType],['subtype',query.subtype],['vehicle_id',query.vehicleId],['assigned_cre_id',query.creId],['eligibility',query.eligibility],['communication',query.communication]]as const)if(value){clauses.push(`o.${column}=?`);params.push(value);}
    for (const [column, value] of [['subtype', query.serviceType], ['timing', query.timing], ['lifecycle', query.lifecycle], ['customer_id', query.customerId]] as const) if (value) { clauses.push(`o.${column}=?`); params.push(value); }
    if (query.dueFrom) { clauses.push('o.due_date>=?'); params.push(query.dueFrom); }
    if (query.dueTo) { clauses.push('o.due_date<?'); params.push(query.dueTo); }
    if (query.q) { clauses.push("(c.normalized_name LIKE ? ESCAPE '\\' OR v.registration_normalized LIKE ? ESCAPE '\\' OR v.chassis_normalized LIKE ? ESCAPE '\\')"); params.push(likePrefix(normalizeName(query.q)), likePrefix(normalizeIdentity(query.q)), likePrefix(normalizeIdentity(query.q))); }
    return { sql: clauses.join(' AND '), params };
  }
  opportunities(query: V.OpportunityQuery): C.Page<C.UnifiedOpportunityRow> {
    const { sql, params } = this.opportunityWhere(query);
    const from = 'opportunities o JOIN customers c ON c.id=o.customer_id AND c.dealer_id=o.dealer_id JOIN vehicles v ON v.id=o.vehicle_id AND v.dealer_id=o.dealer_id';
    const total = Number(this.db.prepare(`SELECT count(*) AS count FROM ${from} WHERE ${sql}`).get(...params)?.count ?? 0);
    const items = this.db.prepare(`SELECT o.data,v.data AS vehicle_data,c.display_name,m.data AS model_data FROM ${from} JOIN models m ON m.id=v.model_id AND m.dealer_id=v.dealer_id WHERE ${sql} ORDER BY o.due_date IS NULL,o.due_date ${query.sort === 'due_desc' ? 'DESC' : 'ASC'},o.id ASC LIMIT ? OFFSET ?`).all(...params, query.pageSize, (query.page - 1) * query.pageSize).map((row) => ({ ...decode(row, unifiedOpportunitySchema), registration: decode({ data: row.vehicle_data }, V.vehicleSchema).registration, modelName: decode({ data: row.model_data }, V.modelSchema).name, customerName: z.string().parse(row.display_name) }));
    return { items, total, page: query.page, pageSize: query.pageSize };
  }
  aggregates(query: V.OpportunityQuery): C.AggregateCounts {
    const { sql, params } = this.opportunityWhere(query); const timing: C.AggregateCounts['timing'] = { OVERDUE: 0, DUE: 0, UPCOMING: 0, NOT_DUE: 0, UNKNOWN: 0,EVENT_READY:0 };
    let free=0;let paid=0;let contract=0;let futureAdvice=0;let actionable=0;let review=0;let suppressed=0;let monitoring=0;let knownEstimatedValuePaise=0;let unknownValueCount=0;
    const groups = this.db.prepare(`SELECT o.opportunity_type,o.subtype,o.timing,o.lifecycle,o.eligibility,count(*) AS count,sum(COALESCE(json_extract(o.data,'$.estimatedValuePaise'),0)) AS known_value,sum(CASE WHEN json_extract(o.data,'$.estimatedValuePaise') IS NULL THEN 1 ELSE 0 END) AS unknown_value FROM opportunities o JOIN customers c ON c.id=o.customer_id AND c.dealer_id=o.dealer_id JOIN vehicles v ON v.id=o.vehicle_id AND v.dealer_id=o.dealer_id WHERE ${sql} GROUP BY o.opportunity_type,o.subtype,o.timing,o.lifecycle,o.eligibility`).all(...params);
    for(const group of groups){const state=z.enum(['OVERDUE','DUE','UPCOMING','NOT_DUE','UNKNOWN','EVENT_READY']).parse(group.timing);timing[state]=(timing[state]??0)+Number(group.count);if(group.opportunity_type==='SERVICE'){if(group.subtype==='FREE')free+=Number(group.count);else paid+=Number(group.count);}else if(group.opportunity_type==='CONTRACT')contract+=Number(group.count);else futureAdvice+=Number(group.count);if(group.lifecycle==='REVIEW')review+=Number(group.count);if(['SUPPRESSED','DECLINED'].includes(String(group.lifecycle)))suppressed+=Number(group.count);if(group.lifecycle==='MONITORING')monitoring+=Number(group.count);if(group.eligibility==='ELIGIBLE'&&['OPEN','IN_PROGRESS','DEFERRED'].includes(String(group.lifecycle))){actionable+=Number(group.count);knownEstimatedValuePaise+=Number(group.known_value);unknownValueCount+=Number(group.unknown_value);}}
    const count = (table: 'customers' | 'vehicles') => Number(this.db.prepare(`SELECT count(*) AS count FROM ${table} WHERE dealer_id=? AND outlet_id=?`).get(this.scope.dealerId, this.scope.outletId)?.count ?? 0);
    const revenue = Number(this.db.prepare("SELECT COALESCE(sum(invoice_paise),0) AS amount FROM service_history WHERE dealer_id=? AND outlet_id=? AND location='LOCAL' AND status='COMPLETED' AND verification='verified' AND json_extract(data,'$.invoiceReference') IS NOT NULL").get(this.scope.dealerId, this.scope.outletId)?.amount ?? 0);
    return { customers: count('customers'), vehicles: count('vehicles'), opportunities: free+paid+contract+futureAdvice,free,paid,service:free+paid,contract,futureAdvice,actionable,review,suppressed,monitoring,knownEstimatedValuePaise,unknownValueCount,timing, localRealizedRevenuePaise: revenue, currency: 'INR' };
  }
  referenceData() {
    return { employees: this.db.prepare('SELECT data FROM employees WHERE dealer_id=? AND outlet_id=? ORDER BY id').all(this.scope.dealerId, this.scope.outletId).map((row) => decode(row, V.employeeSchema)),
      oems: this.many('oems', 'dealer_id', this.scope.dealerId, V.oemSchema), models: this.many('models', 'dealer_id', this.scope.dealerId, V.modelSchema), variants: this.many('variants', 'dealer_id', this.scope.dealerId, V.variantSchema),
      policies: this.db.prepare('SELECT data FROM service_policies WHERE dealer_id=? ORDER BY id,version').all(this.scope.dealerId).map((row) => decode(row, V.policySchema)) };
  }
}
