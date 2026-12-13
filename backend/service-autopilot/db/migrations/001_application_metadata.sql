CREATE TABLE application_metadata (
  app_id TEXT PRIMARY KEY CHECK (app_id = 'service-autopilot'),
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 100),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
