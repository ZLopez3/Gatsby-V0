-- Migration: Add fields for Champion Copying learner v1
-- Adds investmentHorizonDays, capitalAtRisk, leverageEnabled to strategies
-- Adds currentLeverage, suggestedLeverage to strategy_recommendations

-- Add new columns to strategies table
ALTER TABLE "strategies" 
  ADD COLUMN IF NOT EXISTS "leverage_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "investment_horizon_days" INTEGER,
  ADD COLUMN IF NOT EXISTS "capital_at_risk" DOUBLE PRECISION;

-- Add new columns to strategy_recommendations table
ALTER TABLE "strategy_recommendations"
  ADD COLUMN IF NOT EXISTS "current_leverage" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "suggested_leverage" DOUBLE PRECISION;

-- Update existing strategies: set leverage_enabled based on leverage > 1.0
UPDATE "strategies" 
SET "leverage_enabled" = true 
WHERE "leverage" > 1.0;

