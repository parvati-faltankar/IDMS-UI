-- P06: append-only verified integration evidence and commercial outcomes.
CREATE TABLE integration_events (
 event_id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL,
 event_type TEXT NOT NULL, source_system TEXT NOT NULL, source_entity_id TEXT NOT NULL,
 source_version INTEGER NOT NULL CHECK(source_version>0), occurred_at TEXT NOT NULL,
 fingerprint TEXT NOT NULL, processed_at TEXT NOT NULL, outcome TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), result TEXT NOT NULL CHECK(json_valid(result)),
 UNIQUE(dealer_id,outlet_id,source_system,source_entity_id,source_version),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)
) STRICT;
CREATE TABLE opportunity_conversions (
 id TEXT PRIMARY KEY, opportunity_id TEXT NOT NULL REFERENCES opportunities(id),
 customer_id TEXT NOT NULL REFERENCES customers(id), vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
 ownership_id TEXT NOT NULL REFERENCES ownerships(id), dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL,
 category TEXT NOT NULL CHECK(category IN ('SERVICE','CONTRACT','FUTURE_ADVICE')), subtype TEXT NOT NULL,
 source_event_id TEXT NOT NULL UNIQUE REFERENCES integration_events(event_id) DEFERRABLE INITIALLY DEFERRED,
 source_system TEXT NOT NULL, transaction_reference TEXT NOT NULL, source_entity_id TEXT NOT NULL,
 source_version INTEGER NOT NULL CHECK(source_version>0), fulfilled_at TEXT NOT NULL,
 verification_status TEXT NOT NULL CHECK(verification_status IN ('VERIFIED','REVERSED')),
 revenue_paise INTEGER CHECK(revenue_paise IS NULL OR revenue_paise>=0),
 contribution_paise INTEGER CHECK(contribution_paise IS NULL OR contribution_paise>=0),
 currency TEXT NOT NULL CHECK(currency='INR'), evidence TEXT NOT NULL,
 record_version INTEGER NOT NULL CHECK(record_version>0), created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 assigned_cre_id TEXT, data TEXT NOT NULL CHECK(json_valid(data)),
 UNIQUE(dealer_id,outlet_id,source_system,transaction_reference),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)
) STRICT;
CREATE UNIQUE INDEX conversion_active_opportunity ON opportunity_conversions(opportunity_id) WHERE verification_status='VERIFIED';
CREATE INDEX conversion_period ON opportunity_conversions(dealer_id,outlet_id,fulfilled_at,category,assigned_cre_id);
CREATE TABLE conversion_adjustments (
 id TEXT PRIMARY KEY, conversion_id TEXT NOT NULL REFERENCES opportunity_conversions(id),
 event_id TEXT NOT NULL UNIQUE REFERENCES integration_events(event_id) DEFERRABLE INITIALLY DEFERRED,
 action TEXT NOT NULL CHECK(action IN ('REVERSE','CORRECT')), occurred_at TEXT NOT NULL,
 evidence TEXT NOT NULL, before_data TEXT NOT NULL CHECK(json_valid(before_data)),
 after_data TEXT NOT NULL CHECK(json_valid(after_data))
) STRICT;
CREATE TABLE verified_paid_completions (
 history_id TEXT PRIMARY KEY REFERENCES service_history(id), event_id TEXT NOT NULL UNIQUE REFERENCES integration_events(event_id) DEFERRABLE INITIALLY DEFERRED,
 dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, vehicle_id TEXT NOT NULL, customer_id TEXT NOT NULL,
 completed_at TEXT NOT NULL, source_version INTEGER NOT NULL, active INTEGER NOT NULL CHECK(active IN (0,1))
) STRICT;
CREATE INDEX paid_completion_history ON verified_paid_completions(dealer_id,outlet_id,vehicle_id,completed_at);
CREATE TABLE growth_ai_runs (
 id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL,
 created_at TEXT NOT NULL, source_fingerprint TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data))
) STRICT;
