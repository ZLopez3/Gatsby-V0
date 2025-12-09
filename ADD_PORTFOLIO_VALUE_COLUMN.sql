-- Add portfolio_value column to users table
-- This column stores the last calculated portfolio value for each user

ALTER TABLE users
ADD COLUMN IF NOT EXISTS portfolio_value DOUBLE PRECISION DEFAULT 0;

-- Add comment to column
COMMENT ON COLUMN users.portfolio_value IS 'Last calculated total portfolio value (sum of all strategy currentValues)';

-- Update existing users to have 0 as default (or calculate if needed)
UPDATE users
SET portfolio_value = 0
WHERE portfolio_value IS NULL;


