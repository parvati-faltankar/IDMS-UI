ALTER TABLE customer_contacts ADD COLUMN normalized_telephone TEXT NOT NULL DEFAULT '';
UPDATE customer_contacts SET normalized_telephone=lower(replace(replace(replace(replace(replace(replace(COALESCE(json_extract(data,'$.telephone'),''),'+',''),' ',''),'(',''),')',''),'-',''),'.',''));
CREATE INDEX contacts_telephone ON customer_contacts(dealer_id,normalized_telephone,customer_id);
CREATE INDEX history_outlet_verification ON service_history(dealer_id,outlet_id,status,verification,location);
