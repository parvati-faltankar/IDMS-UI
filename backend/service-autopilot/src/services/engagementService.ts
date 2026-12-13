import { createHash, randomUUID } from 'node:crypto';
import type { SQLInputValue } from 'node:sqlite';
import type * as C from '@service-autopilot/contracts';
import { SqliteCrmRepository } from '../repositories/crmRepository.js';
import { CommercialCoordinator } from './commercialCoordinator.js';
import { addDays, communication, evaluateVehicle, type BusinessClock } from '../domain/serviceEngine.js';
import { evaluateAdvice, evaluateContracts, unresolvedComplaint } from '../domain/commercialEngine.js';
import { unifiedOpportunitySchema } from '../domain/commercialValidation.js';
import * as V from '../domain/validation.js';
import * as E from '../domain/engagementValidation.js';
import {validateAiCommit} from '../ai/proposalValidity.js';

export const syntheticCalendarPolicy: C.CalendarPolicy = {
  operatingDays: [1, 2, 3, 4, 5, 6], opensAt: '09:00', closesAt: '17:00', breakFrom: '13:00', breakTo: '14:00',
  slotMinutes: 60, capacity: 2, horizonDays: 14, timezone: 'Asia/Kolkata', operationalTime: '09:00',
  closures: [{ date: '2026-12-12', time: '11:00', reason: 'Synthetic workshop closure for the flagship demonstration' }],
  transportSupported: false, fatigueWindowHours: 24, fatigueMaxAttempts: 3,
};
export class OperationalConflict extends V.DomainError {
  constructor(readonly conflict: NonNullable<C.ApiErrorResponse['error']['conflict']>) {
    super(409, 'OPERATIONAL_CONFLICT', conflict.reason);
  }
}
const encode = (v: unknown) => JSON.stringify(v);
const digest = (v: unknown) => createHash('sha256').update(encode(v)).digest('hex');
function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canonical(x)]));
  return v;
}
function decode<T>(row: Record<string, unknown> | undefined): T {
  if (!row || typeof row.data !== 'string') throw new V.DomainError(404, 'NOT_FOUND', 'Operational record not found in the configured outlet.');
  return JSON.parse(row.data) as T;
}
const fail = (code: string, message: string): never => { throw new V.DomainError(422, code, message); };
export class EngagementService {
  private readonly coordinator: CommercialCoordinator;
  constructor(readonly core: SqliteCrmRepository, readonly clock: BusinessClock) { this.coordinator = new CommercialCoordinator(core, clock); }
  private get db() { return this.core.db; }
  private get scope() { return this.core.scope; }
  private get scoped(): SQLInputValue[] { return [this.scope.dealerId, this.scope.outletId]; }
  private uid(prefix: string) { return `${prefix}_${randomUUID()}`; }
  private scopedRows<T>(table: 'customer_interactions' | 'follow_up_tasks' | 'appointments' | 'appointment_history', suffix: string, args: SQLInputValue[]): T[] {
    return this.db.prepare(`SELECT data FROM ${table} WHERE dealer_id=? AND outlet_id=? ${suffix}`).all(...this.scoped, ...args).map(row => decode<T>(row));
  }
  actor(id: string): C.Employee {
    const employee = V.employeeSchema.parse(decode<unknown>(this.db.prepare('SELECT data FROM employees WHERE dealer_id=? AND outlet_id=? AND id=?').get(...this.scoped, id)));
    if (!employee.active || employee.role.toUpperCase() !== 'CRE') fail('ACTIVE_CRE_REQUIRED', 'Select an active synthetic CRE from this outlet.');
    return employee;
  }
  policy(): C.CalendarPolicy {
    const row = this.db.prepare('SELECT data FROM operational_calendar_config WHERE dealer_id=? AND outlet_id=?').get(...this.scoped);
    return row ? E.calendarPolicySchema.parse(decode<unknown>(row)) : syntheticCalendarPolicy;
  }
  operationalNow(): string { return new Date(`${this.clock.today()}T${this.policy().operationalTime}:00+05:30`).toISOString(); }
  // Materialize actual persisted inventory. Existing slots/configuration are never reset by reads or restart.
  initialize(reconfigure = false): void {
    this.core.transaction(() => {
      this.db.prepare('INSERT OR IGNORE INTO operational_calendar_config VALUES (?,?,1,?)').run(...this.scoped, encode(syntheticCalendarPolicy));
      const p = this.policy();
      const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
      for (let offset = 0; offset < p.horizonDays; offset++) {
        const date = addDays(this.clock.today(), offset);
        if (!p.operatingDays.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) continue;
        for (let m = minutes(p.opensAt); m + p.slotMinutes <= minutes(p.closesAt); m += p.slotMinutes) {
          if (m < minutes(p.breakTo) && m + p.slotMinutes > minutes(p.breakFrom)) continue;
          const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
          const start = new Date(`${date}T${time}:00+05:30`).toISOString();
          const end = new Date(Date.parse(start) + p.slotMinutes * 60000).toISOString();
          const closure = p.closures.find(c => c.date === date && (c.time === null || c.time === time));
          const id = `slot_${digest([this.scope, start]).slice(0, 24)}`;
          this.db.prepare('INSERT OR IGNORE INTO appointment_slots VALUES (?,?,?,?,?,?,?,0,?,?,1)').run(id, ...this.scoped, date, start, end, p.capacity, closure ? 0 : 1, closure?.reason ?? '');
          if (reconfigure) this.db.prepare('UPDATE appointment_slots SET ends_at=?,capacity=?,active=?,closure_reason=?,record_version=record_version+1 WHERE id=? AND occupied=0 AND NOT EXISTS(SELECT 1 FROM appointments WHERE slot_id=?)').run(end,p.capacity,closure?0:1,closure?.reason??'',id,id);
        }
      }
    });
  }
  context(): C.OperationalContext {
    this.initialize();
    return { ...this.scope, synthetic: true, authentication: 'none', employees: this.core.referenceData().employees,
      policy: this.policy(), operationalNow: this.operationalNow(), businessDate: this.clock.today(),calendarVersion:Number(this.db.prepare('SELECT record_version FROM operational_calendar_config WHERE dealer_id=? AND outlet_id=?').get(...this.scoped)?.record_version) };
  }
  configureCalendar(input: unknown) {
    const v=V.validate(E.calendarConfigurationSchema,input);this.core.assertScope(v);
    return this.receipt(v.idempotencyKey,{type:'calendar_configuration',command:v},()=>{
      this.actor(v.actorId);
      const actual=Number(this.db.prepare('SELECT record_version FROM operational_calendar_config WHERE dealer_id=? AND outlet_id=?').get(...this.scoped)?.record_version??0);
      this.expected('calendar_configuration',this.scope.outletId,v.expectedVersion,actual);
      if(this.db.prepare('SELECT 1 FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id WHERE a.dealer_id=? AND a.outlet_id=? AND s.starts_at>=? LIMIT 1').get(...this.scoped,this.operationalNow()))fail('CONFIGURATION_HAS_BOOKINGS','Existing future appointment records must be reviewed before changing the operating configuration.');
      this.db.prepare('UPDATE operational_calendar_config SET record_version=record_version+1,data=? WHERE dealer_id=? AND outlet_id=?').run(encode(v.policy),...this.scoped);
      this.db.prepare("UPDATE appointment_slots SET active=0,closure_reason='Outside revised synthetic operating configuration',record_version=record_version+1 WHERE dealer_id=? AND outlet_id=? AND starts_at>=?").run(...this.scoped,this.operationalNow());
      this.initialize(true);this.audit(v.actorId,v.idempotencyKey,this.scope.outletId,'CALENDAR_CONFIGURED',v.policy);
      return{policy:v.policy,calendarVersion:actual+1};
    });
  }
  draftContext(customerId: string, vehicleId: string | null) {
    this.core.profile(customerId);
    const ownership = vehicleId ? this.owner(customerId, vehicleId) : null;
    const sources = vehicleId ? this.coordinator.repository.context(vehicleId, this.clock) : this.core.profile(customerId);
    const opportunityVersions = vehicleId ? this.db.prepare('SELECT id,record_version FROM opportunities WHERE dealer_id=? AND outlet_id=? AND customer_id=? AND vehicle_id=? ORDER BY id').all(...this.scoped, customerId, vehicleId) : [];
    return { sourceFingerprint: digest(canonical({ sources, opportunityVersions, businessDate: this.clock.today(), policy: this.policy() })),
      ownershipId: ownership?.id ?? null, operationalNow: this.operationalNow() };
  }
  private owner(customerId: string, vehicleId: string, ownershipId?: string | null) {
    const context = this.core.context(vehicleId, this.clock.today());
    const ownership = context.ownership;
    if (context.vehicle.verification !== 'verified' || context.vehicle.status !== 'active' || !ownership || ownership.customerId !== customerId
      || ownership.verification !== 'verified' || (ownershipId !== undefined && ownership.id !== ownershipId)) fail('CURRENT_OWNERSHIP_REQUIRED', 'Vehicle actions require the current verified customer/vehicle ownership.');
    return ownership!;
  }
  private checkSource(customerId: string, vehicleId: string | null, fingerprint: string) {
    if (this.draftContext(customerId, vehicleId).sourceFingerprint !== fingerprint) throw new OperationalConflict({ resource: 'source', id: vehicleId ?? customerId, reason: 'Source records changed. Refresh context and review the retained draft again.' });
  }
  private opportunity(id: string, customerId: string, vehicleId: string, ownershipId: string): C.UnifiedOpportunity {
    const row = this.db.prepare('SELECT data FROM opportunities WHERE dealer_id=? AND outlet_id=? AND id=?').get(...this.scoped, id);
    const op = unifiedOpportunitySchema.parse(decode<unknown>(row));
    if (op.customerId !== customerId || op.vehicleId !== vehicleId || op.ownershipId !== ownershipId) fail('OPPORTUNITY_CONTEXT_MISMATCH', 'Select opportunities for this customer, vehicle and ownership only.');
    return op;
  }
  private currentCandidate(op: C.UnifiedOpportunity): C.UnifiedOpportunity | C.ServiceEvaluation | undefined {
    const c = this.coordinator.repository.context(op.vehicleId, this.clock);
    if (op.opportunityType === 'SERVICE') return evaluateVehicle(c.vehicle, this.clock.today(), this.clock.timezone).current ?? undefined;
    return [...evaluateContracts(c, this.clock), ...evaluateAdvice(c, this.clock)].find(x => x.cycleKey === op.cycleKey);
  }
  private eligible(op: C.UnifiedOpportunity) {
    const candidate = this.currentCandidate(op);
    if (!op.current || !candidate || candidate.cycleKey !== op.cycleKey || candidate.eligibility !== 'ELIGIBLE' || ['COMPLETED', 'TERMINATED', 'SUPERSEDED', 'REVIEW', 'SUPPRESSED'].includes(op.lifecycle)
      || ['COMPLETED', 'TERMINATED', 'SUPERSEDED', 'REVIEW', 'SUPPRESSED', 'DECLINED'].includes(candidate.lifecycle)) fail('CURRENT_ELIGIBILITY_REQUIRED', 'Current source evidence does not support accepting or booking this opportunity.');
    const permanent = this.db.prepare("SELECT 1 FROM opportunity_dispositions d JOIN opportunities o ON o.id=d.opportunity_id AND o.dealer_id=d.dealer_id WHERE d.dealer_id=? AND o.vehicle_id=? AND o.opportunity_type=? AND json_extract(d.data,'$.lifecycle')='DECLINED' AND json_extract(d.data,'$.permanentScope')<>'none' AND (json_extract(d.data,'$.permanentScope')='vehicle' OR d.customer_id=?) AND (?='SERVICE' OR (?='CONTRACT' AND json_extract(o.data,'$.coverageFamily')=?) OR (?='FUTURE_ADVICE' AND json_extract(o.data,'$.sourceId')=?)) LIMIT 1")
      .get(this.scope.dealerId,op.vehicleId,op.opportunityType,op.customerId,op.opportunityType,op.opportunityType,op.opportunityType==='CONTRACT'?op.coverageFamily:null,op.opportunityType,op.sourceId);
    if (permanent || op.suppressionReasons.some(s => /PERMANENT/.test(s))) fail('PERMANENT_DECLINE_REVIEW', 'A permanent decline requires explicit source review before renewed acceptance.');
  }
  private expected(resource: string, id: string, expected: number, actual: number) {
    if (expected !== actual) throw new OperationalConflict({ resource, id, expectedVersion: expected, actualVersion: actual, reason: 'Record version changed. Refresh and confirm the reviewed action again.' });
  }
  private receipt<T>(key: string, payload: unknown, action: () => T): T & { replayed: boolean } {
    const fingerprint = digest(canonical(payload));
    return this.core.transaction(() => {
      const row = this.db.prepare('SELECT fingerprint,result FROM command_receipts WHERE dealer_id=? AND outlet_id=? AND idempotency_key=?').get(...this.scoped, key);
      if (row) {
        if (row.fingerprint !== fingerprint) throw new V.DomainError(409, 'IDEMPOTENCY_KEY_REUSED', 'The same command key cannot be reused with a changed payload.');
        return { ...JSON.parse(String(row.result)) as T, replayed: true };
      }
      const result = action();
      this.db.prepare('INSERT INTO command_receipts VALUES (?,?,?,?,?,?)').run(...this.scoped, key, fingerprint, this.clock.now(), encode(result));
      return { ...result, replayed: false };
    });
  }
  private audit(actorId: string, key: string, entityId: string, action: string, data: unknown) {
    this.db.prepare('INSERT INTO operational_audit_events VALUES (?,?,?,?,?,?,?,?,?)').run(this.uid('audit'), ...this.scoped, actorId, key, entityId, action, this.clock.now(), encode(data));
  }
  contactPolicy(customerId:string,vehicleId:string|null,purpose:C.EngagementPurpose,channel:C.Channel):{allowed:boolean;reason:string}{
    try{this.contactGate({classification:'outbound',customerId,vehicleId,purpose,channel});return{allowed:true,reason:'Purpose/channel and operational contact gates satisfied.'};}
    catch(e){if(e instanceof V.DomainError)return{allowed:false,reason:e.code};throw e;}
  }
  assessOpportunity(id:string,customerId:string,vehicleId:string,ownershipId:string){const opportunity=this.opportunity(id,customerId,vehicleId,ownershipId);try{this.eligible(opportunity);return{opportunity,eligible:true,reason:'Current source eligibility verified.'};}catch(e){if(e instanceof V.DomainError)return{opportunity,eligible:false,reason:e.code};throw e;}}
  private contactGate(v: Pick<C.ReviewedEngagement,'classification'|'customerId'|'vehicleId'|'purpose'|'channel'>) {
    if (v.classification !== 'outbound') return; // Evidence-classified inbound/internal records grant no future permission.
    const context = v.vehicleId ? this.core.context(v.vehicleId, this.clock.today()) : {
      profile: this.core.profile(v.customerId),
    } as C.VehicleContext;
    const permission = communication(context, this.clock.today(), this.clock.timezone, v.purpose);
    if (permission.state !== 'ALLOWED' || !permission.channels.includes(v.channel)) fail('CONTACT_NOT_PERMITTED', 'The selected channel and purpose require explicit current permission and a usable verified contact.');
    if (v.vehicleId) {
      const c = this.coordinator.repository.context(v.vehicleId, this.clock);
      if (evaluateAdvice(c, this.clock).some(o => o.actionClass === 'INTERNAL_ESCALATION') || c.complaints.some(c => c.severity === 'safety' && unresolvedComplaint(c, this.clock.today()))) fail('INTERNAL_SAFETY_REVIEW_REQUIRED', 'Recorded safety evidence requires internal technical review before optional outreach.');
      if (v.purpose === 'promotion' && c.complaints.some(c => unresolvedComplaint(c, this.clock.today()))) fail('COMPLAINT_RECOVERY_FIRST', 'Unresolved complaint recovery takes priority over optional promotion.');
    }
    const p = this.policy();
    const attempts = Number(this.db.prepare("SELECT count(*) AS n FROM customer_interactions WHERE dealer_id=? AND outlet_id=? AND customer_id=? AND classification='outbound' AND occurred_at>? AND occurred_at<=? AND json_extract(data,'$.status')<>'cancelled'")
      .get(...this.scoped, v.customerId, new Date(Date.parse(this.operationalNow()) - p.fatigueWindowHours * 3600000).toISOString(), this.operationalNow())?.n ?? 0);
    if (attempts >= p.fatigueMaxAttempts) fail('SYNTHETIC_CONTACT_FATIGUE', `Synthetic policy holds outbound attempts after ${p.fatigueMaxAttempts} attempts in ${p.fatigueWindowHours} hours. Internal review remains available.`);
    if (['service', 'promotion'].includes(v.purpose) && this.db.prepare("SELECT id FROM follow_up_tasks WHERE dealer_id=? AND outlet_id=? AND customer_id=? AND status='OPEN' AND due_at>? AND json_extract(data,'$.type')='CALLBACK' LIMIT 1").get(...this.scoped, v.customerId, this.operationalNow())) fail('FUTURE_CALLBACK_HOLD', 'An agreed future callback holds optional unsolicited commercial outreach until due or explicitly resolved.');
  }
  save(input: unknown): C.EngagementResult {
    const v: C.ReviewedEngagement = V.validate(E.engagementSchema, input);
    this.core.assertScope(v);
    return this.receipt(v.idempotencyKey, { type: 'engagement', command: v }, () => {
      this.actor(v.actorId); this.core.profile(v.customerId);
      if (v.vehicleId) this.owner(v.customerId, v.vehicleId, v.ownershipId);
      this.checkSource(v.customerId, v.vehicleId, v.sourceFingerprint);
      validateAiCommit(this.core,v);
      if (v.occurredAt > this.operationalNow()) fail('FUTURE_INTERACTION', 'Actual interaction time cannot be after the synthetic operational clock.');
      this.contactGate(v);
      const at = this.clock.now();
      const interaction: C.Interaction = { ...v, id: this.uid('interaction'), recordVersion: 1, createdAt: at, updatedAt: at };
      this.db.prepare('INSERT INTO customer_interactions VALUES (?,?,?,?,?,?,?,?,?,1,?,?,?)').run(interaction.id, ...this.scoped, v.customerId, v.vehicleId, v.ownershipId, v.actorId, v.occurredAt, v.classification, at, at, encode(interaction));
      if(v.aiProposalId)this.db.prepare('UPDATE ai_proposals SET committed_interaction_id=? WHERE id=?').run(interaction.id,v.aiProposalId);
      // Validate all links before changes, preserving every unmentioned opportunity and its version.
      for (const row of v.dispositions) {
        const op = this.opportunity(row.opportunityId, v.customerId, v.vehicleId!, v.ownershipId!);
        this.expected('opportunity', op.id, row.expectedVersion, op.recordVersion);
        if (!['unchanged', 'discussed'].includes(row.outcome) && (!op.current || ['COMPLETED', 'TERMINATED', 'SUPERSEDED'].includes(op.lifecycle))) fail('INVALID_LIFECYCLE_TRANSITION', 'A terminal or historical opportunity cannot receive a conversational lifecycle change.');
        if (row.outcome === 'accepted') {
          this.eligible(op);
          if (v.classification === 'outbound') {
            const purpose = op.opportunityType === 'CONTRACT' ? op.engagementPurpose : 'service';
            const gate = communication(this.core.context(op.vehicleId, this.clock.today()), this.clock.today(), this.clock.timezone, purpose);
            if (!gate.channels.includes(v.channel)) fail('OPPORTUNITY_PURPOSE_NOT_PERMITTED', 'Acceptance discussions require permission for this opportunity purpose and channel.');
          }
        }
      }
      let task: C.FollowUpTask | null = null;
      if (v.followUp) {
        const f = v.followUp; this.actor(f.assignedCreId);
        if (f.dueAt <= this.operationalNow()) fail('FUTURE_CALLBACK_REQUIRED', 'Agreed follow-up time must be in the future.');
        if (f.type === 'CALLBACK' && f.purpose !== 'callback') fail('CALLBACK_PURPOSE_REQUIRED', 'Customer callbacks use the callback purpose and its contact gates when due.');
        for (const id of f.opportunityIds) this.opportunity(id, v.customerId, v.vehicleId!, v.ownershipId!);
        task = { ...f, ...this.scope, id: this.uid('task'), customerId: v.customerId, vehicleId: v.vehicleId, ownershipId: v.ownershipId,
          interactionId: interaction.id, actorId: v.actorId, status: 'OPEN', resolutionEvidence: '', recordVersion: 1, createdAt: at, updatedAt: at };
        this.db.prepare('INSERT INTO follow_up_tasks VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?,?,?)').run(task.id, ...this.scoped, v.customerId, v.vehicleId, v.ownershipId, interaction.id, v.actorId, f.assignedCreId, f.dueAt, 'OPEN', at, at, encode(task));
        for (const id of f.opportunityIds) this.db.prepare('INSERT INTO task_opportunities VALUES (?,?)').run(task.id, id);
        this.audit(v.actorId, v.idempotencyKey, task.id, 'TASK_CREATED', task);
      }
      // Booking validation observes original versions, before the selected disposition updates.
      const appointment = v.booking ? this.book(v.booking, v.customerId, v.vehicleId!, v.ownershipId!, v.actorId, interaction.id, v.idempotencyKey, null) : null;
      for (const row of v.dispositions) {
        const op = this.opportunity(row.opportunityId, v.customerId, v.vehicleId!, v.ownershipId!);
        const lifecycle = row.outcome === 'accepted' ? 'IN_PROGRESS' : row.outcome === 'declined' ? 'DECLINED' : row.outcome === 'deferred' && row.callbackAgreed ? 'DEFERRED' : null;
        let dispositionId: string | null = null;
        if (lifecycle) {
          // Actual recording time + a database sequence gives deterministic order even when two saves share a clock tick.
          const sequence=Number(this.db.prepare('SELECT COALESCE(max(rowid),0)+1 AS next FROM opportunity_dispositions').get()?.next);
          dispositionId = `zdisposition_${String(sequence).padStart(20,'0')}_${randomUUID()}`;
          this.core.recordDisposition({ id: dispositionId, opportunityId: op.id, customerId: v.customerId, ownershipId: v.ownershipId!,
            lifecycle, permanentScope: row.permanentScope, verification: 'verified', evidence: row.evidence, recordedAt: at });
          const acceptedSource=lifecycle==='IN_PROGRESS'?this.currentCandidate(op):undefined;
          const updated: C.UnifiedOpportunity = { ...op, lifecycle, recordVersion: op.recordVersion + 1, updatedAt: at,
            ...(lifecycle === 'DECLINED' ? { communication: 'DENIED' as const, allowedChannels: [], suppressionReasons: [...op.suppressionReasons, 'PRESERVED_HUMAN_DECLINE'] } : acceptedSource?{communication:acceptedSource.communication,allowedChannels:acceptedSource.allowedChannels,suppressionReasons:acceptedSource.suppressionReasons}:{}) };
          this.db.prepare('UPDATE opportunities SET lifecycle=?,communication=?,record_version=?,updated_at=?,data=? WHERE id=? AND record_version=?')
            .run(updated.lifecycle, updated.communication, updated.recordVersion, at, encode(updated), op.id, op.recordVersion);
          this.audit(v.actorId, v.idempotencyKey, op.id, `OPPORTUNITY_${row.outcome.toUpperCase()}`, { before: op, after: updated, dispositionId });
        }
        this.db.prepare('INSERT INTO interaction_opportunities VALUES (?,?,?,?)').run(interaction.id, op.id, dispositionId, row.outcome);
      }
      this.audit(v.actorId, v.idempotencyKey, interaction.id, 'INTERACTION_RECORDED', interaction);
      this.coordinator.reevaluateCustomer(v.customerId);
      return { interaction, task, appointment };
    });
  }
  private slot(id: string): C.AppointmentSlot {
    const r = this.db.prepare('SELECT * FROM appointment_slots WHERE dealer_id=? AND outlet_id=? AND id=?').get(...this.scoped, id);
    if (!r) throw new V.DomainError(404, 'SLOT_NOT_FOUND', 'No persisted slot exists in this outlet.');
    return { ...this.scope, id: String(r.id), date: String(r.business_date), startsAt: String(r.starts_at), endsAt: String(r.ends_at),
      capacity: Number(r.capacity), occupied: Number(r.occupied), remaining: r.active === 1 ? Number(r.capacity) - Number(r.occupied) : 0, active: r.active === 1,
      closureReason: String(r.closure_reason), recordVersion: Number(r.record_version) };
  }
  private book(b: C.BookingInput, customerId: string, vehicleId: string, ownershipId: string, actorId: string, interactionId: string, key: string, replaces: string | null): C.Appointment {
    this.owner(customerId, vehicleId, ownershipId);
    const slot = this.slot(b.slotId); this.expected('slot', slot.id, b.expectedSlotVersion, slot.recordVersion);
    if (b.date !== slot.date || b.date < this.clock.today() || b.date >= addDays(this.clock.today(), this.policy().horizonDays) || slot.startsAt <= this.operationalNow()) fail('BOOKING_DATE_OUT_OF_RANGE', 'Select a future operating slot within the 14 civil-day horizon including today.');
    if (!slot.active || slot.remaining <= 0) throw new OperationalConflict({ resource: 'slot', id: slot.id, actualVersion: slot.recordVersion, remaining: slot.remaining, reason: slot.closureReason || 'This slot is full. Refresh availability and explicitly confirm a new choice.' });
    if (b.pickupRequired || b.dropRequired) fail('TRANSPORT_UNSUPPORTED', 'Pickup/drop transport is unsupported. Use an explicitly accepted self-drop booking.');
    if (this.db.prepare("SELECT id FROM appointments WHERE dealer_id=? AND vehicle_id=? AND status IN ('CONFIRMED','ARRIVED')").get(this.scope.dealerId, vehicleId)) throw new OperationalConflict({ resource: 'vehicle', id: vehicleId, reason: 'This vehicle already has an active appointment. Reschedule or cancel that record explicitly.' });
    const opportunities = b.opportunityIds.map(id => this.opportunity(id, customerId, vehicleId, ownershipId));
    for (const op of opportunities) { if (op.opportunityType === 'CONTRACT') fail('CONTRACT_NOT_SERVICE', 'Contract purchase cannot be linked as a service appointment.'); this.eligible(op); }
    const service = evaluateVehicle(this.core.context(vehicleId, this.clock.today()), this.clock.today(), this.clock.timezone).current;
    if (b.serviceType === 'FREE' && (!service || service.serviceType !== 'FREE' || service.entitlement !== 'ELIGIBLE' || service.eligibility !== 'ELIGIBLE')) fail('FREE_ENTITLEMENT_REQUIRED', 'Free service requires verified current entitlement. Review or explicitly accept an appropriate alternative.');
    if (opportunities.some(o => o.opportunityType === 'SERVICE' && ((b.serviceType === 'FREE' && o.serviceType !== 'FREE') || (b.serviceType === 'PAID' && o.serviceType !== 'PAID')))) fail('SERVICE_TYPE_MISMATCH', 'Linked service opportunity must match the accepted service type.');
    const at = this.clock.now();
    const a: C.Appointment = { ...b, ...this.scope, id: this.uid('appointment'), customerId, vehicleId, ownershipId, actorId, interactionId,
      status: 'CONFIRMED', recordVersion: 1, startsAt: slot.startsAt, endsAt: slot.endsAt, createdAt: at, updatedAt: at, resolutionEvidence: '', replacesAppointmentId: replaces };
    this.db.prepare('INSERT INTO appointments VALUES (?,?,?,?,?,?,?,?,?,?,1,?,?,?,?)').run(a.id, ...this.scoped, customerId, vehicleId, ownershipId, actorId, interactionId, slot.id, a.status, replaces, at, at, encode(a));
    for (const id of b.opportunityIds) this.db.prepare('INSERT INTO appointment_opportunities VALUES (?,?)').run(a.id, id);
    this.history(a, actorId, null, b.acceptanceEvidence, replaces);
    this.audit(actorId, key, a.id, 'APPOINTMENT_CONFIRMED', a);
    return a;
  }
  private history(a: C.Appointment, actorId: string, from: C.AppointmentStatus | null, evidence: string, related: string | null) {
    const event: C.AppointmentEvent = { id: this.uid('appointment_event'), appointmentId: a.id, actorId, fromStatus: from,
      toStatus: a.status, evidence, occurredAt: this.clock.now(), relatedAppointmentId: related };
    this.db.prepare('INSERT INTO appointment_history VALUES (?,?,?,?,?,?,?)').run(event.id, ...this.scoped, a.id, actorId, event.occurredAt, encode(event));
  }
  transitionAppointment(id: string, input: unknown) {
    const v = V.validate(E.appointmentCommandSchema, input); this.core.assertScope(v);
    return this.receipt(v.idempotencyKey, { type: 'appointment', id, command: v }, () => {
      this.actor(v.actorId);
      const old = this.scopedRows<C.Appointment>('appointments', 'AND id=?', [id])[0];
      if (!old) throw new V.DomainError(404, 'NOT_FOUND', 'Appointment not found.');
      this.expected('appointment', id, v.expectedVersion, old.recordVersion);
      const allowed: Record<C.AppointmentStatus, C.AppointmentStatus[]> = { CONFIRMED: ['ARRIVED', 'NO_SHOW', 'CANCELLED', 'RESCHEDULED'], ARRIVED: ['COMPLETED', 'CANCELLED'], COMPLETED: [], NO_SHOW: [], CANCELLED: [], RESCHEDULED: [] };
      if (!allowed[old.status].includes(v.action)) fail('INVALID_APPOINTMENT_TRANSITION', 'This transition is not allowed from the current appointment status.');
      if ((v.action === 'NO_SHOW' && this.operationalNow() < old.endsAt) || (['ARRIVED', 'COMPLETED'].includes(v.action) && this.operationalNow() < old.startsAt)) fail('APPOINTMENT_NOT_DUE', 'The operational clock has not reached this appointment.');
      if (v.action !== 'CANCELLED') this.owner(old.customerId, old.vehicleId, old.ownershipId);
      if (v.action === 'RESCHEDULED') {
        this.checkSource(old.customerId, old.vehicleId, v.sourceFingerprint!);
        if (v.booking!.slotId === old.slotId) fail('SAME_RESCHEDULE_SLOT', 'Select a different target slot.');
      }
      const updated: C.Appointment = { ...old, status: v.action, recordVersion: old.recordVersion + 1, updatedAt: this.clock.now(), resolutionEvidence: v.evidence };
      this.db.prepare('UPDATE appointments SET status=?,record_version=?,updated_at=?,data=? WHERE id=?').run(updated.status, updated.recordVersion, updated.updatedAt, encode(updated), id);
      const replacement = v.action === 'RESCHEDULED' ? this.book(v.booking!, old.customerId, old.vehicleId, old.ownershipId, v.actorId, old.interactionId, v.idempotencyKey, old.id) : null;
      this.history(updated, v.actorId, old.status, v.evidence, replacement?.id ?? null);
      this.audit(v.actorId, v.idempotencyKey, id, `APPOINTMENT_${v.action}`, { before: old, after: updated, replacement });
      this.coordinator.reevaluateCustomer(old.customerId);
      return { appointment: updated, replacement };
    });
  }
  transitionTask(id: string, input: unknown) {
    const v = V.validate(E.taskCommandSchema, input); this.core.assertScope(v);
    return this.receipt(v.idempotencyKey, { type: 'task', id, command: v }, () => {
      this.actor(v.actorId); const old = this.scopedRows<C.FollowUpTask>('follow_up_tasks', 'AND id=?', [id])[0];
      if (!old) throw new V.DomainError(404, 'NOT_FOUND', 'Task not found.');
      this.expected('task', id, v.expectedVersion, old.recordVersion);
      if (old.status !== 'OPEN') fail('INVALID_TASK_TRANSITION', 'Only an open task may be explicitly completed or cancelled.');
      if (v.action === 'COMPLETED' && old.vehicleId) this.owner(old.customerId, old.vehicleId, old.ownershipId);
      const task: C.FollowUpTask = { ...old, status: v.action, recordVersion: old.recordVersion + 1, resolutionEvidence: v.evidence, updatedAt: this.clock.now() };
      this.db.prepare('UPDATE follow_up_tasks SET status=?,record_version=?,updated_at=?,data=? WHERE id=?').run(task.status, task.recordVersion, task.updatedAt, encode(task), id);
      this.audit(v.actorId, v.idempotencyKey, id, `TASK_${v.action}`, { before: old, after: task }); this.coordinator.reevaluateCustomer(old.customerId);
      return { task };
    });
  }
  activity(customerId: string, vehicleId: string | null): C.ActivityResult {
    this.core.profile(customerId);
    const suffix = `AND customer_id=? ${vehicleId ? 'AND vehicle_id=?' : ''}`;
    const args = vehicleId ? [customerId, vehicleId] : [customerId];
    const interactions = this.scopedRows<C.Interaction>('customer_interactions', suffix + ' ORDER BY occurred_at DESC,id DESC LIMIT 101', args);
    const tasks = this.scopedRows<C.FollowUpTask>('follow_up_tasks', suffix + ' ORDER BY due_at,id LIMIT 101', args);
    const appointments = this.scopedRows<C.Appointment>('appointments', suffix + ' ORDER BY created_at DESC,id DESC LIMIT 101', args);
    const history = this.scopedRows<C.AppointmentEvent>('appointment_history', `AND appointment_id IN (SELECT id FROM appointments WHERE dealer_id=? AND outlet_id=? ${suffix}) ORDER BY occurred_at DESC,id DESC LIMIT 201`, [...this.scoped, ...args]);
    if (interactions.length > 100 || tasks.length > 100 || appointments.length > 100 || history.length > 200) throw new V.DomainError(409, 'ACTIVITY_REQUIRES_PAGINATION', 'Activity exceeds this bounded contextual view. A paginated operational history is required.');
    return { interactions, tasks, appointments, history, nextCommitment: tasks.find(t => t.status === 'OPEN' && t.type === 'CALLBACK') ?? null, limitations: ['Local synthetic role simulation; no authenticated authorization.', 'Appointment completion is operational only; it creates no verified conversion or revenue.'] };
  }
  calendar(from: string, to: string, actorId: string,ensureInventory=true): C.CalendarResult {
    this.actor(actorId); if(ensureInventory)this.initialize();
    if (from >= to || to > addDays(from, 7)) fail('CALENDAR_RANGE', 'Select a day or at most seven civil days, with an exclusive end.');
    const start = new Date(`${from}T00:00:00+05:30`).toISOString(), end = new Date(`${to}T00:00:00+05:30`).toISOString();
    const slots = this.db.prepare('SELECT id FROM appointment_slots WHERE dealer_id=? AND outlet_id=? AND business_date>=? AND business_date<? ORDER BY starts_at').all(...this.scoped, from, to).map(r => this.slot(String(r.id)));
    const appointments = this.scopedRows<C.Appointment>('appointments', 'AND actor_id=? AND slot_id IN (SELECT id FROM appointment_slots WHERE business_date>=? AND business_date<?) ORDER BY created_at,id LIMIT 501', [actorId, from, to]);
    const tasks = this.scopedRows<C.FollowUpTask>('follow_up_tasks', 'AND assigned_cre_id=? AND due_at>=? AND due_at<? ORDER BY due_at,id LIMIT 501', [actorId, start, end]);
    const overdue = this.scopedRows<C.FollowUpTask>('follow_up_tasks', "AND assigned_cre_id=? AND status='OPEN' AND due_at<? ORDER BY due_at,id LIMIT 501", [actorId, this.operationalNow()]);
    if ([appointments, tasks, overdue].some(rows => rows.length > 500)) throw new V.DomainError(409, 'CALENDAR_REQUIRES_PAGINATION', 'Selected workload exceeds this bounded calendar view. Narrow the view.');
    return { from, to, actorId, operationalNow: this.operationalNow(), slots, appointments, tasks, overdue,
      limitations: ['Slot capacity is shared across all CREs; workload records use the selected demo CRE.', 'Pickup/drop transport unsupported; self-drop only.', 'Synthetic clock and contact-fatigue policy; no authenticated session or live outreach.'] };
  }
}
