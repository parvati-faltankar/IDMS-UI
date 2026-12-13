import type { CalendarPolicy, OperationalRelationshipExtension, Scope } from '@service-autopilot/contracts';
import type { DatabaseSync } from 'node:sqlite';
import type { BusinessClock } from '../domain/serviceEngine.js';

export function operationalRelationship(db: DatabaseSync, scope: Scope, customerId: string, clock: BusinessClock): OperationalRelationshipExtension {
  const empty: OperationalRelationshipExtension = { verifiedDueCommitments: [] };
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='follow_up_tasks'").get()) return empty;
  const args = [scope.dealerId, scope.outletId, customerId];
  const row = db.prepare('SELECT data FROM operational_calendar_config WHERE dealer_id=? AND outlet_id=?').get(scope.dealerId, scope.outletId);
  if (!row) return empty;
  const p = JSON.parse(String(row.data)) as CalendarPolicy;
  const now = new Date(`${clock.today()}T${p.operationalTime}:00+05:30`).toISOString();
  // Current verified ownership is still enforced by the engine; old-owner tasks never authorize contact.
  const tasks = db.prepare("SELECT t.id,t.due_at FROM follow_up_tasks t WHERE t.dealer_id=? AND t.outlet_id=? AND t.customer_id=? AND t.status='OPEN' AND json_extract(t.data,'$.type')='CALLBACK' AND (t.vehicle_id IS NULL OR EXISTS(SELECT 1 FROM ownerships o WHERE o.id=t.ownership_id AND o.customer_id=t.customer_id AND o.vehicle_id=t.vehicle_id AND o.verification='verified' AND o.starts_on<=? AND (o.ends_on IS NULL OR o.ends_on>?))) ORDER BY t.due_at,t.id").all(...args, clock.today(), clock.today());
  const attempts = db.prepare("SELECT id FROM customer_interactions WHERE dealer_id=? AND outlet_id=? AND customer_id=? AND classification='outbound' AND occurred_at>? AND occurred_at<=? AND json_extract(data,'$.status')<>'cancelled' ORDER BY occurred_at,id").all(...args, new Date(Date.parse(now) - p.fatigueWindowHours * 3600000).toISOString(), now);
  const noShows = db.prepare("SELECT id,vehicle_id FROM appointments WHERE dealer_id=? AND outlet_id=? AND customer_id=? AND status='NO_SHOW' ORDER BY id").all(...args);
  return { verifiedDueCommitments: tasks.filter(t => String(t.due_at) <= now).map(t => ({ id: String(t.id), customerId, dueOn: clock.today(), evidence: `task:${String(t.id)}` })),
    futureCallbackIds: tasks.filter(t => String(t.due_at) > now).map(t => String(t.id)), noShows: noShows.map(a => ({ id: String(a.id), vehicleId: String(a.vehicle_id) })),
    fatigueInteractionIds: attempts.length >= p.fatigueMaxAttempts ? attempts.map(i => String(i.id)) : [] };
}
