-- Add leverage_enabled column to strategies table
-- Paste this into Neon SQL Editor and run it

ALTER TABLE "strategies" 
  ADD COLUMN IF NOT EXISTS "leverage_enabled" BOOLEAN NOT NULL DEFAULT false;

-- Update existing strategies: set leverage_enabled = true where leverage > 1.0
UPDATE "strategies" 
SET "leverage_enabled" = true 
WHERE "leverage" > 1.0 AND ("leverage_enabled" IS NULL OR "leverage_enabled" = false);

