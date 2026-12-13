-- One current service evaluation per vehicle; historical cycles remain queryable.
CREATE UNIQUE INDEX one_current_service_opportunity ON opportunities(dealer_id,vehicle_id,opportunity_type) WHERE is_current=1;
CREATE TRIGGER assignment_no_overlap_update BEFORE UPDATE ON policy_assignments
BEGIN SELECT RAISE(ABORT,'POLICY_ASSIGNMENT_OVERLAP') WHERE EXISTS (SELECT 1 FROM policy_assignments x WHERE x.dealer_id=NEW.dealer_id AND x.vehicle_id=NEW.vehicle_id AND x.id<>NEW.id AND x.starts_on<COALESCE(NEW.ends_on,'9999-12-31') AND NEW.starts_on<COALESCE(x.ends_on,'9999-12-31')); END;
