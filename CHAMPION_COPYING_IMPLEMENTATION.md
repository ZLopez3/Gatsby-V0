# Champion Copying Learner V1 - Implementation Summary

## Overview
This document summarizes the implementation of the "Champion Copying" multi-agent learning loop for the Gatsby app. The learner identifies top-performing strategies within similar risk/horizon/capital clusters and generates recommendations for underperforming strategies to adjust their parameters toward champion averages.

## Files Changed

### 1. Database Schema & Migrations
- **`prisma/schema.prisma`**
  - Added `leverageEnabled: Boolean` to Strategy model
  - Added `investmentHorizonDays: Int?` to Strategy model
  - Added `capitalAtRisk: Float?` to Strategy model
  - Added `currentLeverage: Float?` and `suggestedLeverage: Float?` to StrategyRecommendation model

- **`prisma/migrations/add_champion_copying_fields.sql`**
  - Migration script to add new columns to `strategies` and `strategy_recommendations` tables
  - Sets `leverage_enabled` based on existing `leverage > 1.0` for backward compatibility

### 2. Type Definitions
- **`lib/types.ts`**
  - Updated `Strategy` interface with new fields: `leverage_enabled`, `investment_horizon_days`, `capital_at_risk`
  - Updated `StrategyRecommendation` interface with `current_leverage`, `suggested_leverage`
  - Updated `StrategyQuestionnaire` interface with optional `capitalAtRisk` and `investmentHorizonDays`

### 3. API Endpoints
- **`app/api/strategies/route.ts`**
  - Updated `mapQuestionnaireToGenome()` to derive `investmentHorizonDays` from `timeHorizon` enum
  - Updated strategy creation to store `leverageEnabled`, `investmentHorizonDays`, and `capitalAtRisk`
  - Maps `timeHorizon` enum to days: SHORT=90, MEDIUM=365, LONG=1095

- **`app/api/jobs/learner/run/route.ts`** (Complete rewrite)
  - Implements new clustering logic based on risk + horizon + capital
  - Identifies champions (top 20% by riskAdjustedScore) in each cluster
  - Generates recommendations with bounded parameter adjustments
  - Filters by recent snapshots (last 30 days) and minimum trades (>= 10)

- **`app/api/recommendations/[id]/apply/route.ts`**
  - Updated to apply leverage adjustments when recommendations include them

### 4. Frontend (Minor Update)
- **`app/strategies/create/page.tsx`**
  - Updated to send `capitalAtRisk` and `investmentHorizonDays` in strategy creation payload
  - Maps investment horizon slider (0-100) to days: <33=90, <66=365, >=66=1095

## Clustering Rules

Strategies are clustered using a three-dimensional key:
```
RISK_{riskTolerance}_HORIZON_{horizonBucket}_CAPITAL_{capitalBucket}
```

### Risk Tolerance
- Source: `User.riskTolerance` enum (LOW, MEDIUM, HIGH)
- Used directly from the user's profile

### Investment Horizon Buckets
- **SHORT**: ≤ 90 days
- **MEDIUM**: > 90 && ≤ 365 days
- **LONG**: > 365 days
- Source: `Strategy.investmentHorizonDays`

### Capital at Risk Buckets
- **SMALL**: < $10,000
- **MEDIUM**: ≥ $10,000 && < $50,000
- **LARGE**: ≥ $50,000
- Source: `Strategy.capitalAtRisk`

### Cluster Filtering
- Clusters with fewer than 3 strategies are skipped
- Strategies must have:
  - Recent performance snapshot (within last 30 days)
  - At least 10 trades (`MIN_TRADES = 10`)
  - Valid `riskAdjustedScore`

## Champion Identification

1. Strategies in each cluster are sorted by `riskAdjustedScore` (descending)
2. Top 20% are identified as "champions" (`CHAMPION_PERCENTILE = 0.2`)
3. Minimum of 1 champion per cluster (even if cluster is small)
4. Champion averages are computed for:
   - `stopLossPct`
   - `takeProfitPct`
   - `positionSizePct`
   - `leverage` (only for strategies with `leverageEnabled = true`)

## Recommendation Generation

### Parameter Adjustments
For each non-champion strategy, suggested values are computed using bounded adjustments:

- **ALPHA = 0.3**: Move 30% of the way toward champion average
- **MAX_STEP_PCT = 0.02**: Maximum 2 percentage-point change for pct fields
- **MAX_STEP_LEVERAGE = 0.5**: Maximum 0.5 change for leverage
- **MIN_CHANGE_THRESHOLD = 0.0005**: Minimum change required to create recommendation

Formula:
```typescript
delta = championAvg - current
adjustment = ALPHA * delta
clampedAdjustment = clamp(adjustment, -MAX_STEP, +MAX_STEP)
suggested = current + clampedAdjustment
```

### Recommendation Fields
- `currentStopLossPct` / `suggestedStopLossPct`
- `currentTakeProfitPct` / `suggestedTakeProfitPct`
- `currentPositionSizePct` / `suggestedPositionSizePct`
- `currentLeverage` / `suggestedLeverage` (only if leverage enabled)
- `sourceBucket`: Cluster key string
- `upliftEstimatePct`: Estimated improvement (champion avg score - current score)

### Recommendation Management
- If a PENDING recommendation already exists for a strategy, it is marked as DISMISSED and a new one is created
- Only creates recommendations if at least one parameter has a meaningful change (> MIN_CHANGE_THRESHOLD)

## Constants & Configuration

```typescript
MIN_TRADES = 10                    // Minimum trades required
MIN_CLUSTER_SIZE = 3               // Minimum strategies per cluster
CHAMPION_PERCENTILE = 0.2          // Top 20% are champions
ALPHA = 0.3                        // 30% toward champion average
MAX_STEP_PCT = 0.02                // Max 2pp change for percentages
MAX_STEP_LEVERAGE = 0.5            // Max 0.5 change for leverage
RECENT_WINDOW_DAYS = 30            // Only consider last 30 days
MIN_CHANGE_THRESHOLD = 0.0005     // Minimum change to recommend
```

## API Response Format

The learner job endpoint (`POST /api/jobs/learner/run`) returns:

```json
{
  "ok": true,
  "clustersProcessed": 5,
  "recommendationsCreated": 12,
  "championsIdentified": 8,
  "strategiesProcessed": 40,
  "strategiesFiltered": 10
}
```

## Assumptions & TODOs

### Assumptions
1. **Risk-adjusted score formula**: Assumes `riskAdjustedScore` is already computed and stored in snapshots. The formula should be: `netReturn / (maxDrawdown + 0.0001)`
2. **Default values**: Strategies without `investmentHorizonDays` or `capitalAtRisk` default to MEDIUM buckets
3. **Leverage**: Only strategies with `leverageEnabled = true` are considered for leverage adjustments
4. **Backward compatibility**: Existing strategies without new fields will use defaults (MEDIUM buckets)

### TODOs / Future Enhancements
1. **Performance snapshot creation**: Ensure `riskAdjustedScore` is always computed when creating snapshots
2. **Frontend integration**: UI to display and apply recommendations (separate step)
3. **Testing**: Add unit tests for clustering logic and recommendation generation
4. **Monitoring**: Add metrics/logging for recommendation acceptance rates
5. **A/B testing**: Track whether applied recommendations actually improve performance
6. **Dynamic thresholds**: Consider making ALPHA, MAX_STEP, etc. configurable per cluster or strategy type

## Testing Notes

To test the learner job:
1. Ensure database migration has been run: `add_champion_copying_fields.sql`
2. Create test strategies with varying risk/horizon/capital combinations
3. Create performance snapshots with varying `riskAdjustedScore` values
4. Call `POST /api/jobs/learner/run`
5. Verify:
   - Clusters are formed correctly
   - Champions are identified (top 20%)
   - Recommendations are created for non-champions
   - No recommendations for strategies without enough trades or recent snapshots

## Risk-Adjusted Score

The learner relies on `riskAdjustedScore` being present in performance snapshots. Ensure that when creating snapshots, this field is computed as:

```typescript
riskAdjustedScore = netReturn / (maxDrawdown + 0.0001)
```

This formula rewards high returns while penalizing high drawdowns, providing a balanced metric for comparing strategies.
