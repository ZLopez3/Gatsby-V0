# End-to-End Audit: Strategy Current Value Calculation

## Issue
- Individual strategies sum to: **$40,171.15**
- Home page shows: **$39,846.00**
- **Difference: $325.15**

## Step-by-Step Flow Audit

### 1. Strategy Creation
**File:** `app/strategies/create/page.tsx`
- User enters `capitalAtRisk` (default: "1000")
- Parsed: `parseFloat(capitalAtRisk.replace(/[$,]/g, ""))`
- Sent to API: `capitalAtRisk: capitalAtRiskNum`

**File:** `app/api/strategies/route.ts`
- Receives `capitalAtRisk` from questionnaire
- Stores in DB: `capital_at_risk` column
- **Value stored:** Whatever user entered (or null if not provided)

### 2. Strategy Detail Page Calculation
**File:** `app/strategies/[strategyId]/page.tsx`

**Step 2a: Get Strategy Data**
- Line 171: `getStrategy(strategyId)` → Returns strategy with `capital_at_risk`
- Line 532: `const baseValue = strategy?.capital_at_risk ?? 23000`
- **CRITICAL:** Uses **23000 as fallback** if `capital_at_risk` is null/undefined

**Step 2b: Fetch Price Data**
- Lines 204-208: Gets date range from performance snapshots:
  ```typescript
  const sortedPerf = [...performanceData].sort((a, b) => 
    new Date(a.window_end).getTime() - new Date(b.window_end).getTime()
  )
  const startDate = new Date(sortedPerf[0].window_start)
  const endDate = new Date(sortedPerf[sortedPerf.length - 1].window_end)
  ```
- Line 220: Fetches prices via `/api/prices/${symbol}?timeframe=1d&startDate=${startDate}&endDate=${endDate}`
- Returns: `{ prices: Array<{ timestamp: string, close: number }> }`

**Step 2c: Calculate Cumulative Return**
- Lines 247-289: Calculates `portfolioCumulativeReturn` from price data
- Line 282: `portfolioCumulativeReturn = (1 + portfolioCumulativeReturn) * (1 + portfolioReturn) - 1`
- Line 285: Stores as percentage: `cumulativeReturn: portfolioCumulativeReturn * 100`

**Step 2d: Calculate Current Value**
- Line 533: `latestStrategyReturn = strategyReturns[strategyReturns.length - 1].cumulativeReturn / 100`
- Line 538: `currentPortfolioValue = baseValue * (1 + latestStrategyReturn)`
- **Formula:** `capital_at_risk (or 23000) * (1 + cumulativeReturn)`

### 3. Backend Portfolio Calculation
**File:** `lib/strategyCurrentValue.ts`

**Step 3a: Get Strategy**
- Line 15-20: Fetches strategy from DB
- Line 23: `const capitalAtRisk = (strategy as any).capitalAtRisk ?? 23000`
- **FIXED:** Now matches frontend fallback of 23000

**Step 3b: Get Date Range**
- Lines 47-67: Gets snapshots, sorts by `windowEnd`, uses first `windowStart` and last `windowEnd`
- **Matches frontend logic**

**Step 3c: Fetch Prices**
- Lines 71-86: Fetches prices directly from Prisma (not via API)
- **Potential issue:** Frontend uses `/api/prices/${symbol}` which might have different logic

**Step 3d: Calculate Cumulative Return**
- Lines 115-163: Same calculation logic as frontend
- **Should match exactly**

**Step 3e: Calculate Current Value**
- Line 166: `currentValue = capitalAtRisk * (1 + portfolioCumulativeReturn)`
- **Formula matches frontend**

### 4. Potential Discrepancies

#### Issue 1: Price Fetching Method
- **Frontend:** Uses `/api/prices/${symbol}` API endpoint
- **Backend:** Uses `prisma.price.findMany()` directly
- **Impact:** Could return different price data if API has filtering/transformation

#### Issue 2: Date Range Calculation
- **Frontend:** Sorts by `window_end`, uses first `window_start` and last `window_end`
- **Backend:** Same logic (fixed)
- **Status:** Should match now

#### Issue 3: Capital At Risk Fallback
- **Frontend:** `capital_at_risk ?? 23000`
- **Backend:** `capitalAtRisk ?? 23000` (just fixed)
- **Status:** Should match now

#### Issue 4: Price Data Format
- **Frontend:** Prices from API have `timestamp: string`
- **Backend:** Prices from Prisma have `timestamp: Date`
- **Impact:** Date comparison might differ slightly

#### Issue 5: Price Matching Logic
- **Frontend:** `Math.abs(new Date(p.timestamp).getTime() - t) < 12 * 60 * 60 * 1000`
- **Backend:** `Math.abs(p.timestamp.getTime() - t) < 12 * 60 * 60 * 1000`
- **Impact:** Should be same, but string vs Date conversion might cause issues

## Recommended Fixes

1. **Use same price fetching method:** Make backend use the same `/api/prices` endpoint or ensure Prisma query matches exactly
2. **Add detailed logging:** Log each strategy's calculation with intermediate values
3. **Compare price data:** Log the actual prices used in both frontend and backend
4. **Verify date ranges:** Log the exact date ranges used for each strategy


