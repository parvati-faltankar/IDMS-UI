-- Additive P04 operations. P02 remains the sole commercial disposition store.
CREATE TABLE operational_calendar_config (
 dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, record_version INTEGER NOT NULL CHECK(record_version>0),
 data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(dealer_id,outlet_id),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)
) STRICT;
CREATE TABLE appointment_slots (
 id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, business_date TEXT NOT NULL,
 starts_at TEXT NOT NULL, ends_at TEXT NOT NULL CHECK(ends_at>starts_at), capacity INTEGER NOT NULL CHECK(capacity>0),
 occupied INTEGER NOT NULL DEFAULT 0 CHECK(occupied>=0 AND occupied<=capacity), active INTEGER NOT NULL CHECK(active IN (0,1)),
 closure_reason TEXT NOT NULL, record_version INTEGER NOT NULL DEFAULT 1 CHECK(record_version>0),
 UNIQUE(dealer_id,outlet_id,id), UNIQUE(dealer_id,outlet_id,starts_at),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)
) STRICT;
CREATE TABLE customer_interactions (
 id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL,
 vehicle_id TEXT, ownership_id TEXT, actor_id TEXT NOT NULL, occurred_at TEXT NOT NULL,
 classification TEXT NOT NULL CHECK(classification IN ('outbound','customer_initiated','internal_review')),
 record_version INTEGER NOT NULL CHECK(record_version>0), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,outlet_id,id),
 CHECK((vehicle_id IS NULL AND ownership_id IS NULL) OR (vehicle_id IS NOT NULL AND ownership_id IS NOT NULL)),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id),
 FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,ownership_id) REFERENCES ownerships(dealer_id,id),
 FOREIGN KEY(dealer_id,actor_id) REFERENCES employees(dealer_id,id)
) STRICT;
CREATE INDEX interactions_customer_time ON customer_interactions(dealer_id,outlet_id,customer_id,occurred_at DESC,id);
CREATE TABLE interaction_opportunities (
 interaction_id TEXT NOT NULL REFERENCES customer_interactions(id), opportunity_id TEXT NOT NULL REFERENCES opportunities(id),
 disposition_id TEXT REFERENCES opportunity_dispositions(id), outcome TEXT NOT NULL CHECK(outcome IN ('accepted','declined','deferred','discussed','unchanged')),
 PRIMARY KEY(interaction_id,opportunity_id)
) STRICT;
CREATE TABLE follow_up_tasks (
 id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT, ownership_id TEXT,
 interaction_id TEXT NOT NULL, actor_id TEXT NOT NULL, assigned_cre_id TEXT NOT NULL, due_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('OPEN','COMPLETED','CANCELLED')), record_version INTEGER NOT NULL CHECK(record_version>0),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 FOREIGN KEY(dealer_id,outlet_id,interaction_id) REFERENCES customer_interactions(dealer_id,outlet_id,id),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,ownership_id) REFERENCES ownerships(dealer_id,id), FOREIGN KEY(dealer_id,actor_id) REFERENCES employees(dealer_id,id),
 FOREIGN KEY(dealer_id,assigned_cre_id) REFERENCES employees(dealer_id,id)
) STRICT;
CREATE INDEX tasks_workload ON follow_up_tasks(dealer_id,outlet_id,assigned_cre_id,status,due_at,id);
CREATE TABLE task_opportunities (task_id TEXT NOT NULL REFERENCES follow_up_tasks(id), opportunity_id TEXT NOT NULL REFERENCES opportunities(id), PRIMARY KEY(task_id,opportunity_id)) STRICT;
CREATE TABLE appointments (
 id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 ownership_id TEXT NOT NULL, actor_id TEXT NOT NULL, interaction_id TEXT NOT NULL, slot_id TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('CONFIRMED','ARRIVED','COMPLETED','NO_SHOW','CANCELLED','RESCHEDULED')),
 record_version INTEGER NOT NULL CHECK(record_version>0), replaces_appointment_id TEXT REFERENCES appointments(id),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 FOREIGN KEY(dealer_id,outlet_id,slot_id) REFERENCES appointment_slots(dealer_id,outlet_id,id),
 FOREIGN KEY(dealer_id,outlet_id,interaction_id) REFERENCES customer_interactions(dealer_id,outlet_id,id),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,ownership_id) REFERENCES ownerships(dealer_id,id), FOREIGN KEY(dealer_id,actor_id) REFERENCES employees(dealer_id,id)
) STRICT;
CREATE UNIQUE INDEX appointment_active_vehicle ON appointments(dealer_id,vehicle_id) WHERE status IN ('CONFIRMED','ARRIVED');
CREATE INDEX appointments_calendar ON appointments(dealer_id,outlet_id,slot_id,status,actor_id);
CREATE TRIGGER appointment_reserve BEFORE INSERT ON appointments WHEN NEW.status IN ('CONFIRMED','ARRIVED') BEGIN
 SELECT RAISE(ABORT,'SLOT_CAPACITY_CONFLICT') WHERE NOT EXISTS (SELECT 1 FROM appointment_slots WHERE id=NEW.slot_id AND active=1 AND occupied<capacity);
 UPDATE appointment_slots SET occupied=occupied+1,record_version=record_version+1 WHERE id=NEW.slot_id;
END;
CREATE TRIGGER appointment_release AFTER UPDATE OF status ON appointments WHEN OLD.status IN ('CONFIRMED','ARRIVED') AND NEW.status NOT IN ('CONFIRMED','ARRIVED') BEGIN
 UPDATE appointment_slots SET occupied=occupied-1,record_version=record_version+1 WHERE id=OLD.slot_id;
END;
CREATE TRIGGER appointment_slot_immutable BEFORE UPDATE OF slot_id ON appointments WHEN NEW.slot_id<>OLD.slot_id BEGIN SELECT RAISE(ABORT,'USE_RESCHEDULE_COMMAND'); END;
CREATE TABLE appointment_opportunities (appointment_id TEXT NOT NULL REFERENCES appointments(id), opportunity_id TEXT NOT NULL REFERENCES opportunities(id), PRIMARY KEY(appointment_id,opportunity_id)) STRICT;
CREATE TABLE appointment_history (
 id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, appointment_id TEXT NOT NULL REFERENCES appointments(id),
 actor_id TEXT NOT NULL, occurred_at TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 FOREIGN KEY(dealer_id,actor_id) REFERENCES employees(dealer_id,id), FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)
) STRICT;
CREATE TABLE operational_audit_events (
 id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, actor_id TEXT NOT NULL, command_key TEXT NOT NULL,
 entity_id TEXT NOT NULL, action TEXT NOT NULL, occurred_at TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 FOREIGN KEY(dealer_id,actor_id) REFERENCES employees(dealer_id,id), FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)
) STRICT;
CREATE TABLE command_receipts (
 dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, idempotency_key TEXT NOT NULL, fingerprint TEXT NOT NULL,
 created_at TEXT NOT NULL, result TEXT NOT NULL CHECK(json_valid(result)), PRIMARY KEY(dealer_id,outlet_id,idempotency_key),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)
) STRICT;
