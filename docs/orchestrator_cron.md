# Orchestrator Scheduling

The orchestrator is a server-side maintenance job that keeps portfolio data fresh by:
- Refreshing prices for all symbols in active strategies (intraday + daily)
- Recomputing performance snapshots for all active strategies
- Running the learner job to update champions and recommendations
- Updating portfolio value snapshots for all users

## Endpoint

**POST `/api/jobs/orchestrator/run`**

This endpoint:
- Does **not** require user authentication (server-side job)
- Respects `AppConfig.orchestratorEnabled` flag
- Returns detailed results about each step of the pipeline

## Configuration

The orchestrator can be configured from the `/dev` page:
- **Orchestrator Enabled**: Toggle to enable/disable the orchestrator
- **Schedule (minutes)**: How often the orchestrator should run (e.g., 15 = every 15 minutes)

The schedule value is stored in `AppConfig.orchestratorScheduleMinutes` and is used for documentation purposes. You should configure your external cron/scheduler to match this value.

## Recommended Schedule

### Every 15 minutes (Near-real-time)
- **Best for**: Active trading, frequent updates
- **Twelve Data API usage**: Higher (more API calls)
- **Vercel Cron**: `*/15 * * * *` (every 15 minutes)

### Every hour (Balanced)
- **Best for**: Most use cases, balanced API usage
- **Twelve Data API usage**: Moderate
- **Vercel Cron**: `0 * * * *` (at the top of every hour)

### Every 4 hours (Lower usage)
- **Best for**: Lower API usage, less frequent updates
- **Twelve Data API usage**: Lower
- **Vercel Cron**: `0 */4 * * *` (every 4 hours)

## Vercel Cron Configuration

If deploying on Vercel, add a cron job in `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/jobs/orchestrator/run",
      "schedule": "*/15 * * * *"
    }
  ]
}
```

**Important**: Update the `schedule` value to match the `orchestratorScheduleMinutes` configured in your `/dev` page.

### Cron Schedule Examples

- `*/15 * * * *` - Every 15 minutes
- `0 * * * *` - Every hour (at :00)
- `0 */4 * * *` - Every 4 hours
- `0 0 * * *` - Once per day (midnight UTC)
- `0 0,12 * * *` - Twice per day (midnight and noon UTC)

## What the Orchestrator Does

When called, the orchestrator:

1. **Collects all unique symbols** from active strategies
2. **Refreshes intraday prices** (1min timeframe) for symbols that are older than `maxPriceAgeMinutes` (default: 15 minutes)
3. **Refreshes daily prices** (1d timeframe) for all portfolio symbols to ensure historical data is up-to-date
4. **Recomputes performance snapshots** for all active strategies using the latest price data
5. **Runs the learner job** to:
   - Cluster strategies by risk tolerance, investment horizon, and capital at risk
   - Identify champions (top 20% performers) in each cluster
   - Generate recommendations for non-champions
6. **Updates portfolio value snapshots** for all users with active strategies

## Response Format

```json
{
  "ok": true,
  "orchestratorEnabled": true,
  "intraday": {
    "symbolsFetched": ["AAPL", "MSFT", "BTCUSD"],
    "barsInserted": 45
  },
  "daily": {
    "symbols": ["AAPL", "MSFT", "BTCUSD"],
    "barsInserted": 120,
    "skipped": false
  },
  "performance": {
    "strategiesProcessed": 5,
    "snapshotsCreated": 5,
    "strategiesSkipped": 0
  },
  "learner": {
    "clustersProcessed": 3,
    "championsIdentified": 2,
    "recommendationsCreated": 3,
    "strategiesProcessed": 5,
    "strategiesFiltered": 0
  },
  "portfolioSnapshots": {
    "usersUpdated": 2,
    "snapshotsCreated": 1
  }
}
```

## Error Handling

If the orchestrator is disabled:
```json
{
  "ok": false,
  "reason": "orchestrator_disabled"
}
```

If an error occurs:
```json
{
  "ok": false,
  "error": "Failed to run orchestrator",
  "details": "Error message here"
}
```

## Testing

You can test the orchestrator manually from the `/dev` page:
1. Enable "Orchestrator Enabled"
2. Set your desired schedule (e.g., 15 minutes)
3. Click "Run Orchestrator Now"
4. Check the results in the JSON output

## Notes

- The orchestrator uses the same symbol mapping logic as the rest of the app (internal symbols like `BTCUSD` → external symbols like `BTC/USD` for Twelve Data)
- Prices are only refreshed if they're older than the `maxPriceAgeMinutes` threshold, reducing unnecessary API calls
- The orchestrator respects rate limits by using existing price refresh logic that handles delays
- Portfolio value snapshots are created/updated for today, building historical data over time

