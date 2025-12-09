-- Migration: Add prices table for OHLCV price data
CREATE TABLE IF NOT EXISTS "prices" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "symbol" TEXT NOT NULL,
    "timeframe" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "open" DOUBLE PRECISION NOT NULL,
    "high" DOUBLE PRECISION NOT NULL,
    "low" DOUBLE PRECISION NOT NULL,
    "close" DOUBLE PRECISION NOT NULL,
    "volume" DOUBLE PRECISION,
    "source" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "prices_pkey" PRIMARY KEY ("id")
);

-- Unique constraint to prevent duplicate bars
CREATE UNIQUE INDEX IF NOT EXISTS "prices_symbol_timeframe_timestamp_key" ON "prices"("symbol", "timeframe", "timestamp");

-- Index for fast querying by symbol, timeframe, and timestamp
CREATE INDEX IF NOT EXISTS "prices_symbol_timeframe_timestamp_idx" ON "prices"("symbol", "timeframe", "timestamp");

