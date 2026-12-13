-- Retain all preceding schema and data. Expressions match the allowlisted query paths.
CREATE INDEX opportunities_business_customer ON opportunities(dealer_id,outlet_id,customer_id,is_current,eligibility,lifecycle,opportunity_type,due_date,id);
CREATE INDEX opportunities_business_vehicle ON opportunities(dealer_id,outlet_id,vehicle_id,is_current,opportunity_type,id);
CREATE INDEX opportunities_business_milestone ON opportunities(dealer_id,outlet_id,json_extract(data,'$.milestoneId'),is_current,due_date,id);
CREATE INDEX service_history_chronological ON service_history(dealer_id,vehicle_id,completed_at DESC,id DESC);
CREATE INDEX contracts_expiry_query ON customer_contracts(dealer_id,outlet_id,valid_through,vehicle_id,id);
CREATE INDEX signals_business_customer ON relationship_signals(dealer_id,outlet_id,customer_id,is_current,code);
