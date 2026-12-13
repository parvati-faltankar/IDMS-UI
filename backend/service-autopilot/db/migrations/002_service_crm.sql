-- Canonical documents are validated by Zod; relational projections enforce identity/scope and support bounded queries.
CREATE TABLE dealers (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, data TEXT NOT NULL CHECK(json_valid(data))) STRICT;
CREATE TABLE outlets (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL REFERENCES dealers(id), code TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), UNIQUE(dealer_id,code)) STRICT;
CREATE TABLE employees (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, code TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), UNIQUE(dealer_id,code),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id)) STRICT;
CREATE TABLE customers (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, display_name TEXT NOT NULL,
 normalized_name TEXT NOT NULL, assigned_cre_id TEXT, status TEXT NOT NULL CHECK(status IN ('active','inactive','review')),
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id),
 FOREIGN KEY(dealer_id,assigned_cre_id) REFERENCES employees(dealer_id,id)) STRICT;
CREATE INDEX customers_scope_name ON customers(dealer_id,outlet_id,normalized_name,id);
CREATE TABLE customer_contacts (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, customer_id TEXT NOT NULL,
 normalized_mobile TEXT NOT NULL, normalized_alternate TEXT NOT NULL, normalized_email TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,customer_id,id),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id)) STRICT;
CREATE INDEX contacts_mobile ON customer_contacts(dealer_id,normalized_mobile,customer_id);
CREATE INDEX contacts_alternate ON customer_contacts(dealer_id,normalized_alternate,customer_id);
CREATE INDEX contacts_email ON customer_contacts(dealer_id,normalized_email,customer_id);
CREATE TABLE customer_addresses (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, customer_id TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id)) STRICT;
CREATE TABLE contact_permissions (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, customer_id TEXT NOT NULL, contact_id TEXT,
 channel TEXT NOT NULL, purpose TEXT NOT NULL, permission TEXT NOT NULL CHECK(permission IN ('allowed','denied','unknown')),
 recorded_at TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id),
 FOREIGN KEY(dealer_id,customer_id,contact_id) REFERENCES customer_contacts(dealer_id,customer_id,id)) STRICT;
CREATE INDEX permissions_customer ON contact_permissions(dealer_id,customer_id,channel,purpose,recorded_at DESC);
CREATE TABLE oems (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL REFERENCES dealers(id), code TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), UNIQUE(dealer_id,code)) STRICT;
CREATE TABLE models (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, oem_id TEXT NOT NULL, code TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), UNIQUE(dealer_id,oem_id,id), UNIQUE(dealer_id,code),
 FOREIGN KEY(dealer_id,oem_id) REFERENCES oems(dealer_id,id)) STRICT;
CREATE TABLE variants (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, oem_id TEXT NOT NULL, model_id TEXT NOT NULL, code TEXT NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), UNIQUE(dealer_id,oem_id,model_id,id), UNIQUE(dealer_id,code),
 FOREIGN KEY(dealer_id,oem_id,model_id) REFERENCES models(dealer_id,oem_id,id)) STRICT;
CREATE TABLE vehicles (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL,
 registration_normalized TEXT NOT NULL, chassis_normalized TEXT NOT NULL, external_reference TEXT,
 oem_id TEXT NOT NULL, model_id TEXT NOT NULL, variant_id TEXT NOT NULL,
 verification TEXT NOT NULL CHECK(verification IN ('verified','unverified','review')), data TEXT NOT NULL CHECK(json_valid(data)),
 UNIQUE(dealer_id,id), FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id),
 FOREIGN KEY(dealer_id,oem_id,model_id,variant_id) REFERENCES variants(dealer_id,oem_id,model_id,id)) STRICT;
CREATE INDEX vehicles_scope ON vehicles(dealer_id,outlet_id,id);
CREATE INDEX vehicles_registration ON vehicles(dealer_id,registration_normalized,id);
CREATE INDEX vehicles_chassis ON vehicles(dealer_id,chassis_normalized,id);
CREATE UNIQUE INDEX vehicles_verified_chassis ON vehicles(dealer_id,chassis_normalized) WHERE verification='verified' AND chassis_normalized<>'';
CREATE UNIQUE INDEX vehicles_external ON vehicles(dealer_id,external_reference) WHERE external_reference IS NOT NULL;
CREATE TABLE ownerships (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 starts_on TEXT NOT NULL, ends_on TEXT, verification TEXT NOT NULL CHECK(verification IN ('verified','unverified','review')),
 data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,id), CHECK(ends_on IS NULL OR starts_on<ends_on),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id)) STRICT;
CREATE INDEX ownerships_current ON ownerships(dealer_id,vehicle_id,verification,starts_on,ends_on);
CREATE INDEX ownerships_customer ON ownerships(dealer_id,customer_id,starts_on,ends_on);
CREATE TRIGGER ownership_no_overlap_insert BEFORE INSERT ON ownerships WHEN NEW.verification='verified'
BEGIN SELECT RAISE(ABORT,'VERIFIED_OWNERSHIP_OVERLAP') WHERE EXISTS (SELECT 1 FROM ownerships x WHERE x.dealer_id=NEW.dealer_id AND x.vehicle_id=NEW.vehicle_id AND x.id<>NEW.id AND x.verification='verified' AND x.starts_on<COALESCE(NEW.ends_on,'9999-12-31') AND NEW.starts_on<COALESCE(x.ends_on,'9999-12-31')); END;
CREATE TRIGGER ownership_no_overlap_update BEFORE UPDATE ON ownerships WHEN NEW.verification='verified'
BEGIN SELECT RAISE(ABORT,'VERIFIED_OWNERSHIP_OVERLAP') WHERE EXISTS (SELECT 1 FROM ownerships x WHERE x.dealer_id=NEW.dealer_id AND x.vehicle_id=NEW.vehicle_id AND x.id<>NEW.id AND x.verification='verified' AND x.starts_on<COALESCE(NEW.ends_on,'9999-12-31') AND NEW.starts_on<COALESCE(x.ends_on,'9999-12-31')); END;
CREATE TABLE odometer_observations (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 km INTEGER NOT NULL CHECK(km>=0), recorded_at TEXT NOT NULL, verification TEXT NOT NULL,
 correction_reference TEXT, data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(dealer_id,vehicle_id,id),
 FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,vehicle_id,correction_reference) REFERENCES odometer_observations(dealer_id,vehicle_id,id)) STRICT;
CREATE INDEX odometer_current ON odometer_observations(dealer_id,vehicle_id,verification,recorded_at DESC,id);
CREATE TABLE service_policies (id TEXT NOT NULL, dealer_id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0),
 oem_id TEXT NOT NULL, model_id TEXT, variant_id TEXT, effective_from TEXT NOT NULL, effective_to TEXT,
 data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(dealer_id,id,version), CHECK(effective_to IS NULL OR effective_from<effective_to),
 FOREIGN KEY(dealer_id,oem_id) REFERENCES oems(dealer_id,id), FOREIGN KEY(dealer_id,model_id) REFERENCES models(dealer_id,id),
 FOREIGN KEY(dealer_id,variant_id) REFERENCES variants(dealer_id,id)) STRICT;
CREATE TABLE service_milestones (dealer_id TEXT NOT NULL, policy_id TEXT NOT NULL, policy_version INTEGER NOT NULL,
 id TEXT NOT NULL, sequence INTEGER NOT NULL CHECK(sequence>0), data TEXT NOT NULL CHECK(json_valid(data)),
 PRIMARY KEY(dealer_id,policy_id,policy_version,id), UNIQUE(dealer_id,policy_id,policy_version,sequence),
 FOREIGN KEY(dealer_id,policy_id,policy_version) REFERENCES service_policies(dealer_id,id,version)) STRICT;
CREATE TABLE policy_assignments (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 policy_id TEXT NOT NULL, policy_version INTEGER NOT NULL, starts_on TEXT NOT NULL, ends_on TEXT,
 data TEXT NOT NULL CHECK(json_valid(data)), CHECK(ends_on IS NULL OR starts_on<ends_on),
 FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,policy_id,policy_version) REFERENCES service_policies(dealer_id,id,version)) STRICT;
CREATE INDEX assignments_vehicle ON policy_assignments(dealer_id,vehicle_id,starts_on,ends_on);
CREATE TRIGGER assignment_no_overlap BEFORE INSERT ON policy_assignments
BEGIN SELECT RAISE(ABORT,'POLICY_ASSIGNMENT_OVERLAP') WHERE EXISTS (SELECT 1 FROM policy_assignments x WHERE x.dealer_id=NEW.dealer_id AND x.vehicle_id=NEW.vehicle_id AND x.id<>NEW.id AND x.starts_on<COALESCE(NEW.ends_on,'9999-12-31') AND NEW.starts_on<COALESCE(x.ends_on,'9999-12-31')); END;
CREATE TABLE service_history (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, vehicle_id TEXT NOT NULL, customer_id TEXT NOT NULL,
 external_job_card_id TEXT, completed_at TEXT, status TEXT NOT NULL, verification TEXT NOT NULL, qualifying INTEGER NOT NULL CHECK(qualifying IN (0,1)),
 policy_id TEXT, policy_version INTEGER, milestone_id TEXT, location TEXT NOT NULL CHECK(location IN ('LOCAL','EXTERNAL')),
 invoice_paise INTEGER CHECK(invoice_paise IS NULL OR invoice_paise>=0), data TEXT NOT NULL CHECK(json_valid(data)),
 UNIQUE(dealer_id,id), UNIQUE(dealer_id,vehicle_id,id),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id),
 FOREIGN KEY(dealer_id,policy_id,policy_version) REFERENCES service_policies(dealer_id,id,version),
 FOREIGN KEY(dealer_id,policy_id,policy_version,milestone_id) REFERENCES service_milestones(dealer_id,policy_id,policy_version,id)) STRICT;
CREATE UNIQUE INDEX history_external ON service_history(dealer_id,external_job_card_id) WHERE external_job_card_id IS NOT NULL;
CREATE INDEX history_vehicle_completion ON service_history(dealer_id,vehicle_id,completed_at DESC,id);
CREATE TABLE milestone_transitions (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
 policy_id TEXT NOT NULL, policy_version INTEGER NOT NULL, from_milestone_id TEXT NOT NULL, anchor_history_id TEXT,
 data TEXT NOT NULL CHECK(json_valid(data)), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id),
 FOREIGN KEY(dealer_id,policy_id,policy_version,from_milestone_id) REFERENCES service_milestones(dealer_id,policy_id,policy_version,id),
 FOREIGN KEY(dealer_id,vehicle_id,anchor_history_id) REFERENCES service_history(dealer_id,vehicle_id,id)) STRICT;
CREATE INDEX transitions_vehicle ON milestone_transitions(dealer_id,vehicle_id);
CREATE TABLE opportunities (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, customer_id TEXT NOT NULL, vehicle_id TEXT NOT NULL, ownership_id TEXT NOT NULL,
 opportunity_type TEXT NOT NULL CHECK(opportunity_type='SERVICE'), subtype TEXT NOT NULL CHECK(subtype IN ('FREE','PAID')), cycle_key TEXT NOT NULL,
 policy_id TEXT NOT NULL, policy_version INTEGER NOT NULL, due_date TEXT, timing TEXT NOT NULL, entitlement TEXT NOT NULL, lifecycle TEXT NOT NULL,
 is_current INTEGER NOT NULL CHECK(is_current IN (0,1)), record_version INTEGER NOT NULL CHECK(record_version>0),
 created_at TEXT NOT NULL, evaluated_at TEXT NOT NULL, updated_at TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 UNIQUE(dealer_id,id), UNIQUE(dealer_id,vehicle_id,opportunity_type,cycle_key),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id),
 FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id), FOREIGN KEY(dealer_id,ownership_id) REFERENCES ownerships(dealer_id,id),
 FOREIGN KEY(dealer_id,policy_id,policy_version) REFERENCES service_policies(dealer_id,id,version)) STRICT;
CREATE INDEX opportunities_query ON opportunities(dealer_id,outlet_id,is_current,subtype,timing,lifecycle,due_date,id);
CREATE INDEX opportunities_customer ON opportunities(dealer_id,customer_id,is_current,due_date,id);
CREATE TABLE opportunity_evaluations (opportunity_id TEXT NOT NULL, business_date TEXT NOT NULL, policy_version INTEGER NOT NULL,
 data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(opportunity_id,business_date,policy_version), FOREIGN KEY(opportunity_id) REFERENCES opportunities(id)) STRICT;
CREATE TABLE opportunity_dispositions (id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, opportunity_id TEXT NOT NULL,
 customer_id TEXT NOT NULL, ownership_id TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
 FOREIGN KEY(dealer_id,opportunity_id) REFERENCES opportunities(dealer_id,id), FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id),
 FOREIGN KEY(dealer_id,ownership_id) REFERENCES ownerships(dealer_id,id)) STRICT;
CREATE INDEX dispositions_opportunity ON opportunity_dispositions(dealer_id,opportunity_id);
CREATE TABLE synthetic_seed_runs (seed_key TEXT PRIMARY KEY, business_date TEXT NOT NULL, created_at TEXT NOT NULL) STRICT;
