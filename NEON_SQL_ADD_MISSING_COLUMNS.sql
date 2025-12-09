-- Add all missing columns to strategies table
-- Paste this into Neon SQL Editor and run it

-- Add leverage_enabled column
ALTER TABLE "strategies" 
  ADD COLUMN IF NOT EXISTS "leverage_enabled" BOOLEAN NOT NULL DEFAULT false;

-- Add investment_horizon_days column
ALTER TABLE "strategies" 
  ADD COLUMN IF NOT EXISTS "investment_horizon_days" INTEGER;

-- Add capital_at_risk column
ALTER TABLE "strategies" 
  ADD COLUMN IF NOT EXISTS "capital_at_risk" DOUBLE PRECISION;

-- Update existing strategies: set leverage_enabled = true where leverage > 1.0
UPDATE "strategies" 
SET "leverage_enabled" = true 
WHERE "leverage" > 1.0 AND ("leverage_enabled" IS NULL OR "leverage_enabled" = false);

