-- Add member_since column to users table
-- Run this in your Neon SQL editor

-- Step 1: Add member_since column (if it doesn't exist)
ALTER TABLE "users" 
ADD COLUMN IF NOT EXISTS "member_since" INTEGER DEFAULT 2024;

-- Step 2: Backfill existing users with the year from their created_at timestamp
UPDATE "users" 
SET "member_since" = EXTRACT(YEAR FROM "created_at")
WHERE "member_since" IS NULL OR "member_since" = 2024;

-- Step 3: Verify the column was added
SELECT 
  column_name, 
  data_type, 
  column_default,
  is_nullable
FROM information_schema.columns 
WHERE table_name = 'users' 
  AND column_name = 'member_since';

