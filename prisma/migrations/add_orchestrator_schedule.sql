-- Add orchestrator_schedule_minutes column to app_config table
ALTER TABLE app_config
ADD COLUMN IF NOT EXISTS orchestrator_schedule_minutes INTEGER DEFAULT 15;

COMMENT ON COLUMN app_config.orchestrator_schedule_minutes IS 'Orchestrator run schedule in minutes (e.g., 15 = every 15 minutes). Used for documentation and external cron configuration.';

-- Update existing rows to have default value
UPDATE app_config
SET orchestrator_schedule_minutes = 15
WHERE orchestrator_schedule_minutes IS NULL;

