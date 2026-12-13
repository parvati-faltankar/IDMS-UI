CREATE TABLE contract_products (dealer_id TEXT NOT NULL REFERENCES dealers(id), id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0), family TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(dealer_id,id,version)) STRICT;
CREATE TABLE customer_contracts (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 product_id TEXT NOT NULL, product_version INTEGER NOT NULL, valid_through TEXT NOT NULL, record_version INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id), FOREIGN KEY(dealer_id,product_id,product_version) REFERENCES contract_products(dealer_id,id,version)) STRICT;
CREATE INDEX contracts_vehicle ON customer_contracts(dealer_id,vehicle_id,valid_through,id);
CREATE TABLE coverage_checks (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, vehicle_id TEXT NOT NULL, family TEXT NOT NULL, checked_on TEXT NOT NULL, record_version INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id), FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)) STRICT;
CREATE INDEX coverage_vehicle ON coverage_checks(dealer_id,vehicle_id,family,checked_on DESC,id);
CREATE TABLE parts_master (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL REFERENCES dealers(id), record_version INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id)) STRICT;
CREATE TABLE parts_stock (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, part_id TEXT NOT NULL, available INTEGER NOT NULL CHECK(available>=0), record_version INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,outlet_id,part_id), FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,part_id) REFERENCES parts_master(dealer_id,id)) STRICT;
CREATE TABLE future_advice (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL, source_history_id TEXT, part_id TEXT, deferral_reason TEXT NOT NULL, record_version INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id,source_history_id) REFERENCES service_history(dealer_id,vehicle_id,id), FOREIGN KEY(dealer_id,part_id) REFERENCES parts_master(dealer_id,id)) STRICT;
CREATE INDEX advice_vehicle ON future_advice(dealer_id,vehicle_id,id);
CREATE INDEX advice_stock ON future_advice(dealer_id,outlet_id,part_id,deferral_reason,vehicle_id);
CREATE TABLE complaints (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT, record_version INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id)) STRICT;
CREATE INDEX complaints_customer ON complaints(dealer_id,outlet_id,customer_id,id);
CREATE TABLE commercial_rules (dealer_id TEXT NOT NULL REFERENCES dealers(id), id TEXT NOT NULL, version INTEGER NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('ADVICE','RELATIONSHIP')), data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(dealer_id,id,version)) STRICT;

-- Rebuild parent AND both children in one migration transaction, with foreign keys left enabled.
-- No legacy parent rename: that would rewrite existing child references to a soon-to-be-dropped name.
CREATE TABLE opportunities_new (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL, ownership_id TEXT NOT NULL,
 opportunity_type TEXT NOT NULL CHECK(opportunity_type IN ('SERVICE','CONTRACT','FUTURE_ADVICE')), subtype TEXT NOT NULL,
 cycle_key TEXT NOT NULL, policy_id TEXT, policy_version INTEGER, product_id TEXT, product_version INTEGER,
 due_date TEXT, timing TEXT NOT NULL, entitlement TEXT NOT NULL, eligibility TEXT NOT NULL, communication TEXT NOT NULL, assigned_cre_id TEXT, lifecycle TEXT NOT NULL,
 is_current INTEGER NOT NULL CHECK(is_current IN (0,1)), record_version INTEGER NOT NULL CHECK(record_version>0), created_at TEXT NOT NULL, evaluated_at TEXT NOT NULL, updated_at TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 CHECK((opportunity_type='SERVICE' AND subtype IN ('FREE','PAID') AND policy_id IS NOT NULL AND policy_version IS NOT NULL AND product_id IS NULL AND product_version IS NULL)
 OR (opportunity_type='CONTRACT' AND subtype IN ('NEW_ENROLMENT','RENEWAL','RECOVERY') AND policy_id IS NULL AND policy_version IS NULL AND product_id IS NOT NULL AND product_version IS NOT NULL)
 OR (opportunity_type='FUTURE_ADVICE' AND subtype='REASSESSMENT' AND policy_id IS NULL AND policy_version IS NULL AND product_id IS NULL AND product_version IS NULL)),
 UNIQUE(dealer_id,id), UNIQUE(dealer_id,vehicle_id,opportunity_type,cycle_key),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id), FOREIGN KEY(dealer_id,ownership_id) REFERENCES ownerships(dealer_id,id),
 FOREIGN KEY(dealer_id,policy_id,policy_version) REFERENCES service_policies(dealer_id,id,version), FOREIGN KEY(dealer_id,product_id,product_version) REFERENCES contract_products(dealer_id,id,version), FOREIGN KEY(dealer_id,assigned_cre_id) REFERENCES employees(dealer_id,id)) STRICT;
INSERT INTO opportunities_new (id,dealer_id,outlet_id,customer_id,vehicle_id,ownership_id,opportunity_type,subtype,cycle_key,policy_id,policy_version,due_date,timing,entitlement,eligibility,communication,assigned_cre_id,lifecycle,is_current,record_version,created_at,evaluated_at,updated_at,data)
 SELECT id,dealer_id,outlet_id,customer_id,vehicle_id,ownership_id,opportunity_type,subtype,cycle_key,policy_id,policy_version,due_date,timing,entitlement,json_extract(data,'$.eligibility'),json_extract(data,'$.communication'),json_extract(data,'$.assignedCreId'),lifecycle,is_current,record_version,created_at,evaluated_at,updated_at,data FROM opportunities;
CREATE TABLE opportunity_evaluations_new (opportunity_id TEXT NOT NULL, business_date TEXT NOT NULL, policy_version INTEGER, rule_key TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(opportunity_id,business_date,rule_key), FOREIGN KEY(opportunity_id) REFERENCES opportunities_new(id)) STRICT;
INSERT INTO opportunity_evaluations_new SELECT opportunity_id,business_date,policy_version,'SERVICE:'||policy_version,data FROM opportunity_evaluations;
CREATE TABLE opportunity_dispositions_new (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, opportunity_id TEXT NOT NULL, customer_id TEXT NOT NULL, ownership_id TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), FOREIGN KEY(dealer_id,opportunity_id) REFERENCES opportunities_new(dealer_id,id), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,ownership_id) REFERENCES ownerships(dealer_id,id)) STRICT;
INSERT INTO opportunity_dispositions_new SELECT * FROM opportunity_dispositions;
DROP TABLE opportunity_evaluations;
DROP TABLE opportunity_dispositions;
DROP TABLE opportunities;
ALTER TABLE opportunities_new RENAME TO opportunities;
ALTER TABLE opportunity_evaluations_new RENAME TO opportunity_evaluations;
ALTER TABLE opportunity_dispositions_new RENAME TO opportunity_dispositions;
CREATE UNIQUE INDEX one_current_service_opportunity ON opportunities(dealer_id,vehicle_id,opportunity_type) WHERE is_current=1 AND opportunity_type='SERVICE';
CREATE INDEX opportunities_query ON opportunities(dealer_id,outlet_id,is_current,opportunity_type,subtype,timing,lifecycle,due_date,id);
CREATE INDEX opportunities_customer ON opportunities(dealer_id,customer_id,is_current,due_date,id);
CREATE INDEX opportunities_eligibility ON opportunities(dealer_id,outlet_id,eligibility,communication,assigned_cre_id,is_current);
CREATE INDEX dispositions_opportunity ON opportunity_dispositions(dealer_id,opportunity_id);
CREATE TABLE relationship_signals (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT, code TEXT NOT NULL, is_current INTEGER NOT NULL CHECK(is_current IN (0,1)), data TEXT NOT NULL CHECK(json_valid(data)), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id), FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)) STRICT;
CREATE INDEX relationship_customer ON relationship_signals(dealer_id,outlet_id,customer_id,is_current,code);
CREATE TABLE customer_opportunity_summaries (customer_id TEXT NOT NULL, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, priority_band INTEGER, outreach_allowed INTEGER NOT NULL CHECK(outreach_allowed IN (0,1)), data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(dealer_id,outlet_id,customer_id), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)) STRICT;
CREATE INDEX summaries_priority ON customer_opportunity_summaries(dealer_id,outlet_id,priority_band,customer_id);
CREATE TABLE reevaluation_queue (dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, vehicle_id TEXT NOT NULL, reason TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(dealer_id,outlet_id,vehicle_id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id), FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)) STRICT;
