-- Add auth_user_id and name columns to users table
-- Run this in your Neon SQL editor

-- Step 1: Add auth_user_id column (if it doesn't exist)
ALTER TABLE "users" 
ADD COLUMN IF NOT EXISTS "auth_user_id" TEXT;

-- Step 2: Add name column (if it doesn't exist)
ALTER TABLE "users" 
ADD COLUMN IF NOT EXISTS "name" TEXT;

-- Step 3: Create unique index on auth_user_id (after column is created)
-- This ensures each Stack Auth user can only be linked to one Prisma user
CREATE UNIQUE INDEX IF NOT EXISTS "users_auth_user_id_key" 
ON "users"("auth_user_id");

-- Step 4: Verify the columns were added
-- You can run this to check:
SELECT 
  column_name, 
  data_type, 
  is_nullable
FROM information_schema.columns 
WHERE table_name = 'users' 
  AND column_name IN ('auth_user_id', 'name')
ORDER BY column_name;

