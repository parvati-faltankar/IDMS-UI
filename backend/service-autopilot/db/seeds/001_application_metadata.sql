-- Synthetic application identity only; no customer or CRM domain data.
INSERT INTO application_metadata (app_id, display_name, created_at, updated_at)
VALUES ('service-autopilot', 'Service Autopilot', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
ON CONFLICT (app_id) DO NOTHING;
