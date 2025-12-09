-- Remove duplicate camelCase columns that were incorrectly added
-- The database should only have snake_case columns

ALTER TABLE "strategies" 
  DROP COLUMN IF EXISTS "indicatorBundle",
  DROP COLUMN IF EXISTS "maxDrawdownTarget",
  DROP COLUMN IF EXISTS "positionSizePct",
  DROP COLUMN IF EXISTS "riskScore",
  DROP COLUMN IF EXISTS "stopLossPct",
  DROP COLUMN IF EXISTS "takeProfitPct",
  DROP COLUMN IF EXISTS "updatedAt",
  DROP COLUMN IF EXISTS "userId";

ALTER TABLE "strategy_performance_snapshots"
  DROP COLUMN IF EXISTS "maxDrawdown",
  DROP COLUMN IF EXISTS "netReturn",
  DROP COLUMN IF EXISTS "riskAdjustedScore",
  DROP COLUMN IF EXISTS "strategyId",
  DROP COLUMN IF EXISTS "tradesCount",
  DROP COLUMN IF EXISTS "winRate",
  DROP COLUMN IF EXISTS "windowEnd",
  DROP COLUMN IF EXISTS "windowStart";

ALTER TABLE "strategy_recommendations"
  DROP COLUMN IF EXISTS "strategyId";

ALTER TABLE "users"
  DROP COLUMN IF EXISTS "updatedAt";


