#!/bin/bash
# Script to run the strategy lineage migration
# This loads .env.local and runs the SQL migration

set -e

# Load environment variables from .env.local
if [ -f .env.local ]; then
  export $(cat .env.local | grep -v '^#' | xargs)
fi

# Check if DATABASE_URL is set
if [ -z "$DATABASE_URL" ]; then
  echo "Error: DATABASE_URL not found in .env.local"
  exit 1
fi

# Run the migration SQL file
echo "Running strategy lineage migration..."
psql "$DATABASE_URL" -f prisma/migrations/add_strategy_lineage.sql

echo "Migration completed successfully!"

