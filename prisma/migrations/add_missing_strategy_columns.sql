-- Migration: Add leverage_enabled column to strategies table
-- Database uses snake_case column names

-- Add leverage_enabled column if it doesn't exist
ALTER TABLE "strategies" 
  ADD COLUMN IF NOT EXISTS "leverage_enabled" BOOLEAN NOT NULL DEFAULT false;

-- Update existing strategies: set leverage_enabled based on leverage > 1.0
UPDATE "strategies" 
SET "leverage_enabled" = true 
WHERE "leverage" > 1.0 AND ("leverage_enabled" IS NULL OR "leverage_enabled" = false);

