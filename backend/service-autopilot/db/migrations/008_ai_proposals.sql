-- Minimal local provenance; no raw prompts, transcripts, contacts, credentials or hidden model reasoning.
CREATE TABLE ai_runs (
 id TEXT PRIMARY KEY, dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL, actor_id TEXT NOT NULL,
 mode TEXT NOT NULL CHECK(mode IN ('planning','interpretation','business')), provider TEXT NOT NULL CHECK(provider IN ('anthropic','test')),
 model TEXT, outcome TEXT NOT NULL CHECK(outcome IN ('completed','fallback','cancelled')), created_at TEXT NOT NULL, completed_at TEXT NOT NULL,
 duration_ms INTEGER NOT NULL CHECK(duration_ms>=0), input_tokens INTEGER NOT NULL CHECK(input_tokens>=0), output_tokens INTEGER NOT NULL CHECK(output_tokens>=0),
 tool_calls INTEGER NOT NULL CHECK(tool_calls BETWEEN 0 AND 8), rounds INTEGER NOT NULL CHECK(rounds BETWEEN 0 AND 6),
 error_code TEXT, trace TEXT NOT NULL CHECK(json_valid(trace)),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,actor_id) REFERENCES employees(dealer_id,id)
) STRICT;
CREATE TABLE ai_proposals (
 id TEXT PRIMARY KEY, run_id TEXT NOT NULL REFERENCES ai_runs(id), dealer_id TEXT NOT NULL, outlet_id TEXT NOT NULL,
 actor_id TEXT NOT NULL, customer_id TEXT, vehicle_id TEXT, created_at TEXT NOT NULL, expires_at TEXT NOT NULL CHECK(expires_at>created_at),
 source_fingerprint TEXT, operational_fingerprint TEXT NOT NULL, opportunity_ids TEXT NOT NULL CHECK(json_valid(opportunity_ids)),
 slot_ids TEXT NOT NULL CHECK(json_valid(slot_ids)), data TEXT NOT NULL CHECK(json_valid(data)),
 committed_interaction_id TEXT UNIQUE REFERENCES customer_interactions(id),
 FOREIGN KEY(dealer_id,outlet_id) REFERENCES outlets(dealer_id,id), FOREIGN KEY(dealer_id,actor_id) REFERENCES employees(dealer_id,id),
 FOREIGN KEY(dealer_id,customer_id) REFERENCES customers(dealer_id,id), FOREIGN KEY(dealer_id,vehicle_id) REFERENCES vehicles(dealer_id,id)
) STRICT;
CREATE INDEX ai_proposals_scope_expiry ON ai_proposals(dealer_id,outlet_id,expires_at,id);
