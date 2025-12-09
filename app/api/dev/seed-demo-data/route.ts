import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"

// Guard: Only allow in development
if (process.env.NODE_ENV === "production") {
  // This route should not be accessible in production
}

// Helper: Generate random number in range
function randomBetween(min: number, max: number): number {
  return Math.random() * (max - min) + min
}

// Helper: Generate random integer in range
function randomIntBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

// Helper: Generate normal-ish distribution around mean
function normalish(mean: number, stdDev: number): number {
  // Simple Box-Muller approximation
  const u1 = Math.random()
  const u2 = Math.random()
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
  return mean + z * stdDev
}

// Helper: Get performance parameters based on risk tolerance
function getPerformanceParams(riskTolerance: "LOW" | "MEDIUM" | "HIGH") {
  switch (riskTolerance) {
    case "LOW":
      return {
        netReturnMean: 0.05,
        netReturnStdDev: 0.02,
        maxDrawdownMin: 0.05,
        maxDrawdownMax: 0.12,
      }
    case "MEDIUM":
      return {
        netReturnMean: 0.15,
        netReturnStdDev: 0.05,
        maxDrawdownMin: 0.10,
        maxDrawdownMax: 0.20,
      }
    case "HIGH":
      return {
        netReturnMean: 0.30,
        netReturnStdDev: 0.10,
        maxDrawdownMin: 0.15,
        maxDrawdownMax: 0.30,
      }
  }
}

// POST /api/dev/seed-demo-data - Seed demo data for development
export async function POST(request: NextRequest) {
  // Guard: Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const reset = searchParams.get("reset") === "true"

    let usersCreated = 0
    let strategiesCreated = 0
    let snapshotsCreated = 0

    // Step 1: Optionally wipe existing demo data
    if (reset) {
      console.log("[Dev Seed] Resetting demo data...")
      
      // Delete in order to respect foreign key constraints
      await sql`
        DELETE FROM strategy_lineage_entries 
        WHERE strategy_id IN (
          SELECT id FROM strategies WHERE user_id IN (
            SELECT id FROM users WHERE email LIKE 'demo+%@gatsby.app'
          )
        )
      `
      
      await sql`
        DELETE FROM strategy_recommendations 
        WHERE strategy_id IN (
          SELECT id FROM strategies WHERE user_id IN (
            SELECT id FROM users WHERE email LIKE 'demo+%@gatsby.app'
          )
        )
      `
      
      await sql`
        DELETE FROM strategy_performance_snapshots 
        WHERE strategy_id IN (
          SELECT id FROM strategies WHERE user_id IN (
            SELECT id FROM users WHERE email LIKE 'demo+%@gatsby.app'
          )
        )
      `
      
      await sql`
        DELETE FROM strategies 
        WHERE user_id IN (
          SELECT id FROM users WHERE email LIKE 'demo+%@gatsby.app'
        )
      `
      
      await sql`
        DELETE FROM users 
        WHERE email LIKE 'demo+%@gatsby.app'
      `
      
      console.log("[Dev Seed] Demo data reset complete")
    }

    // Step 2: Create users with varied profiles
    const riskTolerances: Array<"LOW" | "MEDIUM" | "HIGH"> = ["LOW", "MEDIUM", "HIGH"]
    const timeHorizons: Array<"SHORT" | "MEDIUM" | "LONG"> = ["SHORT", "MEDIUM", "LONG"]
    
    const users: Array<{ id: string; email: string; riskTolerance: string; timeHorizon: string }> = []
    
    let userCounter = 1
    for (const riskTolerance of riskTolerances) {
      for (const timeHorizon of timeHorizons) {
        const email = `demo+${riskTolerance.toLowerCase()}_${timeHorizon.toLowerCase()}_${userCounter}@gatsby.app`
        
        // Check if user already exists
        const existingUser = await sql`
          SELECT id, email, risk_tolerance, time_horizon 
          FROM users 
          WHERE email = ${email}
        `
        
        let userId: string
        if (existingUser.length > 0) {
          // User exists, update it
          userId = existingUser[0].id
          await sql`
            UPDATE users 
            SET risk_tolerance = ${riskTolerance}, time_horizon = ${timeHorizon}
            WHERE id = ${userId}
          `
        } else {
          // Create new user with generated UUID
          // Note: created_at and updated_at should have defaults, but we set them explicitly to be safe
          userId = crypto.randomUUID()
          const now = new Date()
          // Use PostgreSQL NOW() function for timestamps
          await sql`
            INSERT INTO users (id, email, risk_tolerance, time_horizon, created_at, updated_at)
            VALUES (${userId}, ${email}, ${riskTolerance}, ${timeHorizon}, NOW(), NOW())
          `
        }
        
        const userResult = await sql`
          SELECT id, email, risk_tolerance, time_horizon 
          FROM users 
          WHERE id = ${userId}
        `
        
        users.push({
          id: userResult[0].id,
          email: userResult[0].email,
          riskTolerance: userResult[0].risk_tolerance,
          timeHorizon: userResult[0].time_horizon,
        })
        usersCreated++
        userCounter++
      }
    }

    // Step 3: Create 2-4 strategies per user with varied parameters
    const strategyNames = [
      "Conservative Growth",
      "Balanced Portfolio",
      "Aggressive Momentum",
      "Steady Income",
    ]
    
    const indicatorBundles = ["trend_follow", "mean_reversion", "momentum", "breakout"]
    const timeframesOptions = [["4h", "1d"], ["1d"], ["1d", "1w"], ["4h"]]

    for (const user of users) {
      const numStrategies = randomIntBetween(2, 4)
      
      for (let i = 0; i < numStrategies; i++) {
        const strategyName = `${strategyNames[i % strategyNames.length]} ${i + 1}`
        const leverageEnabled = Math.random() > 0.5
        const leverage = leverageEnabled ? randomBetween(1.0, 3.0) : 1.0
        
        // Vary capital and horizon
        const capitalOptions = [5000, 10000, 25000, 50000, 100000]
        const capitalAtRisk = capitalOptions[randomIntBetween(0, capitalOptions.length - 1)]
        
        const horizonOptions = [30, 90, 180, 365, 730]
        const investmentHorizonDays = horizonOptions[randomIntBetween(0, horizonOptions.length - 1)]
        
        // Vary strategy parameters
        const stopLossPct = randomBetween(0.02, 0.08)
        const takeProfitPct = randomBetween(0.04, 0.15)
        const positionSizePct = randomBetween(0.01, 0.05)
        
        // Map to risk score based on parameters
        const riskScore = Math.min(10, Math.max(1, Math.round(
          (stopLossPct * 100) + (leverage * 2) + (positionSizePct * 100)
        )))
        
        const maxDrawdownTarget = randomBetween(0.10, 0.25)
        const indicatorBundle = indicatorBundles[randomIntBetween(0, indicatorBundles.length - 1)]
        const timeframes = timeframesOptions[randomIntBetween(0, timeframesOptions.length - 1)]

        const strategyId = crypto.randomUUID()
        
        await sql`
          INSERT INTO strategies (
            id, user_id, name, is_active, risk_score, max_drawdown_target,
            timeframes, indicator_bundle, take_profit_pct, stop_loss_pct,
            position_size_pct, leverage, leverage_enabled,
            investment_horizon_days, capital_at_risk, version,
            created_at, updated_at
          ) VALUES (
            ${strategyId},
            ${user.id},
            ${strategyName},
            true,
            ${riskScore},
            ${maxDrawdownTarget},
            ${timeframes},
            ${indicatorBundle},
            ${takeProfitPct},
            ${stopLossPct},
            ${positionSizePct},
            ${leverage},
            ${leverageEnabled},
            ${investmentHorizonDays},
            ${capitalAtRisk},
            1,
            NOW(),
            NOW()
          )
        `
        
        strategiesCreated++

        // Step 4: Generate multiple synthetic performance snapshots over time
        // Create snapshots for the last 60 days, with weekly snapshots
        const perfParams = getPerformanceParams(user.riskTolerance as "LOW" | "MEDIUM" | "HIGH")
        const numSnapshots = 8 // 8 weeks of data
        const daysPerSnapshot = 7 // Weekly snapshots
        
        for (let i = 0; i < numSnapshots; i++) {
          // Generate net return with some randomness and trend
          // Add slight trend over time for more realistic data
          const trendFactor = 1 + (i * 0.01) // Slight upward trend
          let netReturn = normalish(perfParams.netReturnMean * trendFactor, perfParams.netReturnStdDev)
          // Ensure it's within reasonable bounds
          netReturn = Math.max(-0.5, Math.min(1.0, netReturn))
          
          const maxDrawdown = randomBetween(perfParams.maxDrawdownMin, perfParams.maxDrawdownMax)
          const winRate = randomBetween(0.3, 0.7)
          const tradesCount = randomIntBetween(10, 200)
          const volatility = randomBetween(0.1, 0.4)
          
          // Calculate risk-adjusted score
          const riskAdjustedScore = netReturn / (maxDrawdown + 0.0001)
          
          // Create snapshot for this period
          const windowEnd = new Date()
          windowEnd.setDate(windowEnd.getDate() - (i * daysPerSnapshot))
          const windowStart = new Date(windowEnd)
          windowStart.setDate(windowStart.getDate() - daysPerSnapshot)
          
          const snapshotId = crypto.randomUUID()

          await sql`
            INSERT INTO strategy_performance_snapshots (
              id, strategy_id, window_start, window_end, net_return, volatility,
              max_drawdown, win_rate, trades_count, risk_adjusted_score, created_at
            ) VALUES (
              ${snapshotId},
              ${strategyId},
              ${windowStart.toISOString()},
              ${windowEnd.toISOString()},
              ${netReturn},
              ${volatility},
              ${maxDrawdown},
              ${winRate},
              ${tradesCount},
              ${riskAdjustedScore},
              NOW()
            )
          `
          
          snapshotsCreated++
        }

        // Step 5: Generate assets for this strategy
        const assetTemplates = [
          { symbol: "BTCUSD", name: "Bitcoin / U.S. dollar", type: "Crypto", baseAllocation: 0.25 },
          { symbol: "ETHUSD", name: "Ethereum / U.S. dollar", type: "Crypto", baseAllocation: 0.20 },
          { symbol: "SOLUSD", name: "Solana / U.S. dollar", type: "Crypto", baseAllocation: 0.15 },
          { symbol: "DOGEUSD", name: "Dogecoin / U.S. dollar", type: "Crypto", baseAllocation: 0.10 },
          { symbol: "AAPL", name: "Apple Inc.", type: "Stock", baseAllocation: 0.12 },
          { symbol: "TSLA", name: "Tesla Inc.", type: "Stock", baseAllocation: 0.10 },
          { symbol: "SPY", name: "SPDR S&P 500 ETF", type: "ETF", baseAllocation: 0.08 },
        ]

        // Select 3-5 random assets for each strategy
        const numAssets = randomIntBetween(3, 5)
        const selectedAssets = assetTemplates
          .sort(() => Math.random() - 0.5)
          .slice(0, numAssets)

        // Normalize allocations to sum to 100%
        const totalAllocation = selectedAssets.reduce((sum, asset) => sum + asset.baseAllocation, 0)
        
        for (const assetTemplate of selectedAssets) {
          const normalizedAllocation = (assetTemplate.baseAllocation / totalAllocation) * 100
          const assetId = crypto.randomUUID()

          await sql`
            INSERT INTO strategy_assets (
              id, strategy_id, symbol, name, type, allocation, created_at, updated_at
            ) VALUES (
              ${assetId},
              ${strategyId},
              ${assetTemplate.symbol},
              ${assetTemplate.name},
              ${assetTemplate.type},
              ${normalizedAllocation},
              NOW(),
              NOW()
            )
          `
        }
      }
    }

    // Step 5: Trigger the learner job by making an internal request
    let learnerResult = null
    try {
      // Use the internal API URL - in Next.js, we can use the absolute URL or relative
      // For server-side, we need to construct the full URL
      const protocol = request.headers.get("x-forwarded-proto") || "http"
      const host = request.headers.get("host") || "localhost:3000"
      const learnerUrl = `${protocol}://${host}/api/jobs/learner/run`
      
      const learnerResponse = await fetch(learnerUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      })
      
      if (learnerResponse.ok) {
        learnerResult = await learnerResponse.json()
      } else {
        const errorText = await learnerResponse.text()
        learnerResult = { error: `Learner job failed: ${errorText}` }
      }
    } catch (learnerError) {
      console.error("[Dev Seed] Error running learner job:", learnerError)
      learnerResult = { 
        error: "Failed to run learner job",
        details: learnerError instanceof Error ? learnerError.message : String(learnerError)
      }
    }

    // Step 6: Return summary
    return NextResponse.json({
      ok: true,
      usersCreated,
      strategiesCreated,
      snapshotsCreated,
      learnerResult,
    })
  } catch (error) {
    console.error("[Dev Seed] Error seeding demo data:", error)
    return NextResponse.json(
      {
        ok: false,
        error: "Failed to seed demo data",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}

