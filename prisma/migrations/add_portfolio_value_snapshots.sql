-- Add portfolio_value_snapshots table to track historical portfolio values
CREATE TABLE IF NOT EXISTS portfolio_value_snapshots (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
  value DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for efficient queries by user and timestamp
CREATE INDEX IF NOT EXISTS idx_portfolio_value_snapshots_user_timestamp 
  ON portfolio_value_snapshots(user_id, timestamp);

-- Add comment
COMMENT ON TABLE portfolio_value_snapshots IS 'Historical snapshots of total portfolio value over time for each user';

