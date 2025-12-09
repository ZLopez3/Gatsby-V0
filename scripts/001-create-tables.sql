-- Create enums
CREATE TYPE "RiskTolerance" AS ENUM ('LOW', 'MEDIUM', 'HIGH');
CREATE TYPE "TimeHorizon" AS ENUM ('SHORT', 'MEDIUM', 'LONG');
CREATE TYPE "RecommendationStatus" AS ENUM ('PENDING', 'APPLIED', 'DISMISSED');

-- Create users table
CREATE TABLE "users" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "riskTolerance" "RiskTolerance" NOT NULL DEFAULT 'MEDIUM',
    "timeHorizon" "TimeHorizon" NOT NULL DEFAULT 'MEDIUM',

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- Create strategies table
CREATE TABLE "strategies" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "riskScore" INTEGER NOT NULL,
    "maxDrawdownTarget" DOUBLE PRECISION NOT NULL,
    "timeframes" TEXT[] NOT NULL,
    "indicatorBundle" TEXT NOT NULL,
    "takeProfitPct" DOUBLE PRECISION NOT NULL,
    "stopLossPct" DOUBLE PRECISION NOT NULL,
    "positionSizePct" DOUBLE PRECISION NOT NULL,
    "leverage" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "strategies_pkey" PRIMARY KEY ("id")
);

-- Create strategy_performance_snapshots table
CREATE TABLE "strategy_performance_snapshots" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "strategyId" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "windowEnd" TIMESTAMP(3) NOT NULL,
    "netReturn" DOUBLE PRECISION NOT NULL,
    "volatility" DOUBLE PRECISION,
    "maxDrawdown" DOUBLE PRECISION NOT NULL,
    "winRate" DOUBLE PRECISION NOT NULL,
    "tradesCount" INTEGER NOT NULL,
    "riskAdjustedScore" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "strategy_performance_snapshots_pkey" PRIMARY KEY ("id")
);

-- Create strategy_recommendations table
CREATE TABLE "strategy_recommendations" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "strategyId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "currentStopLossPct" DOUBLE PRECISION,
    "suggestedStopLossPct" DOUBLE PRECISION,
    "currentTakeProfitPct" DOUBLE PRECISION,
    "suggestedTakeProfitPct" DOUBLE PRECISION,
    "currentPositionSizePct" DOUBLE PRECISION,
    "suggestedPositionSizePct" DOUBLE PRECISION,
    "sourceBucket" TEXT,
    "upliftEstimatePct" DOUBLE PRECISION,
    "status" "RecommendationStatus" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "strategy_recommendations_pkey" PRIMARY KEY ("id")
);

-- Create unique index on users email
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- Add foreign key constraints
ALTER TABLE "strategies" ADD CONSTRAINT "strategies_userId_fkey" 
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "strategy_performance_snapshots" ADD CONSTRAINT "strategy_performance_snapshots_strategyId_fkey" 
    FOREIGN KEY ("strategyId") REFERENCES "strategies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "strategy_recommendations" ADD CONSTRAINT "strategy_recommendations_strategyId_fkey" 
    FOREIGN KEY ("strategyId") REFERENCES "strategies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Create indexes for better query performance
CREATE INDEX "strategies_userId_idx" ON "strategies"("userId");
CREATE INDEX "strategies_isActive_idx" ON "strategies"("isActive");
CREATE INDEX "strategy_performance_snapshots_strategyId_idx" ON "strategy_performance_snapshots"("strategyId");
CREATE INDEX "strategy_performance_snapshots_windowEnd_idx" ON "strategy_performance_snapshots"("windowEnd");
CREATE INDEX "strategy_recommendations_strategyId_idx" ON "strategy_recommendations"("strategyId");
CREATE INDEX "strategy_recommendations_status_idx" ON "strategy_recommendations"("status");
