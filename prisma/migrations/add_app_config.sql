-- Migration: Add app_config table for global application configuration
CREATE TABLE IF NOT EXISTS "app_config" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "orchestrator_enabled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "app_config_pkey" PRIMARY KEY ("id")
);

