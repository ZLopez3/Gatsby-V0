# Portfolio Value Implementation Summary

## Overview
Implemented NAV-based portfolio value calculation for the Home page, ensuring all missing performance data is computed and stored in the database.

## Schema Changes
**No database schema changes required.** The existing `strategy_performance_snapshots` table already stores `netReturn`, which can be used to derive NAV:
- `currentNAV = 1.0 + netReturn` (for the latest snapshot)
- Historical NAV is computed from price data when needed

## New Files Created

### 1. `lib/strategyNAV.ts`
Helper module for computing strategy NAV (Net Asset Value):
- **`computeStrategyNAV(strategyId, windowDays)`**: Computes NAV time series from price data
  - Returns `currentNAV` (latest NAV value, starts at 1.0)
  - Returns `navTimeSeries` (historical NAV points)
  - Handles missing price data gracefully (defaults to NAV 1.0)
  
- **`ensureStrategyPerformanceSnapshots(strategyId, windowDays)`**: Ensures strategy has recent performance snapshots
  - Checks if recent snapshots exist
  - If missing, computes and stores them using the performance engine
  - Reuses existing `computePortfolioMetricsFromPrices` function

### 2. `app/api/portfolio/value/route.ts`
New API endpoint: `GET /api/portfolio/value`

**Functionality:**
1. Authenticates user via `requireCurrentUser()`
2. Fetches all active strategies for the user
3. Ensures each strategy has performance snapshots (computes if missing)
4. Computes NAV for each strategy
5. Calculates portfolio value: `totalValue = Σ (capitalAtRisk × currentNAV)`
6. Builds portfolio time series by aggregating strategy NAVs over time
7. Returns:
   ```typescript
   {
     totalValue: number,
     timeSeries: Array<{ date: string, value: number }>,
     strategies: Array<{ id, name, capitalAtRisk, currentNAV, currentValue }>,
     inceptionYear: number
   }
   ```

**Key Features:**
- Automatically creates missing performance snapshots
- Handles edge cases (no strategies, missing price data, etc.)
- Efficient date-based aggregation for time series
- Returns inception year from oldest strategy

## Updated Files

### 1. `lib/performanceEngine.ts`
- **Exported `computePortfolioMetricsFromPrices`**: Made this function public so it can be reused in `strategyNAV.ts`

### 2. `lib/api.ts`
- **Added `PortfolioValue` interface**: Type definition for the new endpoint response
- **Added `getPortfolioValue()` function**: Client-side API function to fetch portfolio value

### 3. `app/home/page.tsx`
- **Replaced `/api/portfolio/performance` with `/api/portfolio/value`**: Now uses the new NAV-based endpoint
- **Updated data fetching**: Calls `getPortfolioValue()` instead of `getPortfolioPerformance()`
- **Derived metrics calculation**: Computes change, changeAmount, ROI, period performance from the portfolio value data
- **Time filter support**: Filters chart data based on selected time period (1M, 3M, 6M, 1Y, Max)
- **Index-based period calculations**: Uses data point indices instead of date parsing for period performance

## How It Works

### Strategy Value Calculation
For each strategy:
```
currentStrategyValue = capitalAtRisk × currentNAV
```
Where:
- `capitalAtRisk`: User-set initial investment
- `currentNAV`: Latest NAV (starts at 1.0, evolves based on asset price movements)

### Portfolio Value Calculation
```
totalPortfolioValue = Σ (strategy.capitalAtRisk × strategy.currentNAV)
```

### Portfolio Time Series
For each date `t` in the time series:
```
portfolioValueAt(t) = Σ (strategy.capitalAtRisk × strategyNAVAt(t))
```
Where `strategyNAVAt(t)` is the strategy's NAV at date `t`, computed from:
- Asset allocations (weights)
- Historical price data
- Daily returns compounded over time

### NAV Computation
NAV starts at 1.0 and compounds daily:
```
NAV(t) = NAV(t-1) × (1 + dailyPortfolioReturn)
```
Where `dailyPortfolioReturn` is the weighted average of asset returns:
```
dailyPortfolioReturn = Σ (allocation_weight × asset_daily_return)
```

## Data Persistence

**Performance Snapshots:**
- Automatically created when missing via `ensureStrategyPerformanceSnapshots()`
- Stored in `strategy_performance_snapshots` table
- Includes `netReturn`, `volatility`, `maxDrawdown`, `winRate`, etc.
- NAV can be derived: `currentNAV = 1.0 + netReturn`

**NAV Time Series:**
- Computed on-demand from price data
- Not persisted separately (can be recomputed from prices + allocations)
- Future optimization: Could cache NAV time series in a separate table

## Edge Cases Handled

1. **No strategies**: Returns `totalValue: 0`, empty `timeSeries`
2. **Missing price data**: Strategy defaults to NAV 1.0 (no change)
3. **No assets in strategy**: NAV stays at 1.0, value = `capitalAtRisk`
4. **Extreme returns**: Sanity checks cap returns at ±1000% to prevent data corruption
5. **Missing snapshots**: Automatically computed and stored
6. **Insufficient data**: Gracefully falls back to default values

## Testing

To verify the implementation:
1. Sign in as a user with multiple strategies
2. Navigate to Home page
3. Verify:
   - Total portfolio value = sum of (capitalAtRisk × currentNAV) for all strategies
   - Chart shows portfolio value evolution over time
   - Time filters (1M, 3M, 6M, 1Y, Max) work correctly
   - Period performance (1M, 3M) is calculated correctly

## Performance Considerations

- **Caching**: Performance snapshots are cached in the database, avoiding recomputation
- **Efficient queries**: Uses indexed queries on `strategyId`, `userId`, `timestamp`
- **Batch processing**: Processes all strategies in a single request
- **Date aggregation**: Efficiently builds time series by aggregating strategy NAVs

## Future Enhancements

1. **NAV caching**: Store NAV time series in a dedicated table for faster retrieval
2. **Incremental updates**: Only recompute NAV for dates since last snapshot
3. **Real-time updates**: WebSocket or polling for live price updates
4. **AARG calculation**: Implement proper Annualized Average Return Growth calculation
5. **Portfolio-level snapshots**: Cache aggregated portfolio snapshots for faster Home page loads


