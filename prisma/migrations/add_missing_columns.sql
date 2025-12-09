-- Migration: Add missing columns with default values to preserve existing data

-- Add missing columns to strategies table
ALTER TABLE "strategies" 
  ADD COLUMN IF NOT EXISTS "indicatorBundle" TEXT DEFAULT 'trend_follow',
  ADD COLUMN IF NOT EXISTS "maxDrawdownTarget" DOUBLE PRECISION DEFAULT 0.15,
  ADD COLUMN IF NOT EXISTS "positionSizePct" DOUBLE PRECISION DEFAULT 0.02,
  ADD COLUMN IF NOT EXISTS "riskScore" INTEGER DEFAULT 5,
  ADD COLUMN IF NOT EXISTS "stopLossPct" DOUBLE PRECISION DEFAULT 0.03,
  ADD COLUMN IF NOT EXISTS "takeProfitPct" DOUBLE PRECISION DEFAULT 0.05,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "userId" TEXT;

-- Update userId for existing strategies (assuming they belong to first user or need manual assignment)
-- You may need to adjust this based on your actual data
UPDATE "strategies" SET "userId" = (SELECT "id" FROM "users" LIMIT 1) WHERE "userId" IS NULL;

-- Make userId NOT NULL after setting values
ALTER TABLE "strategies" ALTER COLUMN "userId" SET NOT NULL;

-- Add missing columns to strategy_performance_snapshots table
ALTER TABLE "strategy_performance_snapshots"
  ADD COLUMN IF NOT EXISTS "maxDrawdown" DOUBLE PRECISION DEFAULT 0.0,
  ADD COLUMN IF NOT EXISTS "netReturn" DOUBLE PRECISION DEFAULT 0.0,
  ADD COLUMN IF NOT EXISTS "riskAdjustedScore" DOUBLE PRECISION DEFAULT 0.0,
  ADD COLUMN IF NOT EXISTS "strategyId" TEXT,
  ADD COLUMN IF NOT EXISTS "tradesCount" INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "winRate" DOUBLE PRECISION DEFAULT 0.0,
  ADD COLUMN IF NOT EXISTS "windowEnd" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "windowStart" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;

-- Update strategyId for existing snapshots (link to first strategy if needed)
UPDATE "strategy_performance_snapshots" SET "strategyId" = (SELECT "id" FROM "strategies" LIMIT 1) WHERE "strategyId" IS NULL;

-- Make strategyId NOT NULL after setting values
ALTER TABLE "strategy_performance_snapshots" ALTER COLUMN "strategyId" SET NOT NULL;

-- Add missing columns to strategy_recommendations table
ALTER TABLE "strategy_recommendations"
  ADD COLUMN IF NOT EXISTS "strategyId" TEXT;

-- Update strategyId for existing recommendations
UPDATE "strategy_recommendations" SET "strategyId" = (SELECT "id" FROM "strategies" LIMIT 1) WHERE "strategyId" IS NULL;

-- Make strategyId NOT NULL after setting values
ALTER TABLE "strategy_recommendations" ALTER COLUMN "strategyId" SET NOT NULL;

-- Add missing column to users table
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;


