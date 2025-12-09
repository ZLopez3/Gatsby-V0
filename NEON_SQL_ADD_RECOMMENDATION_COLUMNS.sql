-- Add missing columns to strategy_recommendations table
-- Paste this into Neon SQL Editor and run it

-- Add current_leverage column
ALTER TABLE "strategy_recommendations" 
  ADD COLUMN IF NOT EXISTS "current_leverage" DOUBLE PRECISION;

-- Add suggested_leverage column
ALTER TABLE "strategy_recommendations" 
  ADD COLUMN IF NOT EXISTS "suggested_leverage" DOUBLE PRECISION;

