-- Add auth_user_id column to users table
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "auth_user_id" TEXT;

-- Add name column if it doesn't exist
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "name" TEXT;

-- Create unique index on auth_user_id (after column is created)
CREATE UNIQUE INDEX IF NOT EXISTS "users_auth_user_id_key" ON "users"("auth_user_id");

