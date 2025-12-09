-- Migration: Add strategy_lineage_entries table for tracking strategy evolution history

-- Create strategy_lineage_entries table
CREATE TABLE IF NOT EXISTS "strategy_lineage_entries" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "strategy_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version_before" INTEGER NOT NULL,
    "version_after" INTEGER NOT NULL,
    "changes" JSONB NOT NULL,
    "recommendation_id" TEXT,
    "source_bucket" TEXT,
    "uplift_estimate_pct" DOUBLE PRECISION,
    "performance_snapshot_id" TEXT,

    CONSTRAINT "strategy_lineage_entries_pkey" PRIMARY KEY ("id")
);

-- Add foreign key constraints
ALTER TABLE "strategy_lineage_entries" 
    ADD CONSTRAINT "strategy_lineage_entries_strategy_id_fkey" 
    FOREIGN KEY ("strategy_id") REFERENCES "strategies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "strategy_lineage_entries" 
    ADD CONSTRAINT "strategy_lineage_entries_recommendation_id_fkey" 
    FOREIGN KEY ("recommendation_id") REFERENCES "strategy_recommendations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "strategy_lineage_entries" 
    ADD CONSTRAINT "strategy_lineage_entries_performance_snapshot_id_fkey" 
    FOREIGN KEY ("performance_snapshot_id") REFERENCES "strategy_performance_snapshots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Create index on strategy_id for faster queries
CREATE INDEX IF NOT EXISTS "strategy_lineage_entries_strategy_id_idx" ON "strategy_lineage_entries"("strategy_id");

-- Create index on created_at for faster sorting
CREATE INDEX IF NOT EXISTS "strategy_lineage_entries_created_at_idx" ON "strategy_lineage_entries"("created_at" DESC);

