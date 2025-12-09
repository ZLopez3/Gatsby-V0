-- Add strategy_assets table for tracking assets traded by strategies
-- Paste this into Neon SQL Editor and run it

CREATE TABLE IF NOT EXISTS "strategy_assets" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "strategy_id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "allocation" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "strategy_assets_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "strategy_assets"
    ADD CONSTRAINT "strategy_assets_strategy_id_fkey"
    FOREIGN KEY ("strategy_id") REFERENCES "strategies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "strategy_assets_strategy_id_idx" ON "strategy_assets"("strategy_id");
