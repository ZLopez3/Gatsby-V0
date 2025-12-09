import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import type { StrategyQuestionnaire, Strategy } from "@/lib/types"
import { buildDefaultAssetBasketForStrategy } from "@/lib/basketBuilder"
import { requireCurrentUser } from "@/lib/auth"

// Map questionnaire to strategy genome defaults
function mapQuestionnaireToGenome(q: StrategyQuestionnaire) {
  // Risk score mapping: LOW=2, MEDIUM=5, HIGH=8
  const riskScoreMap = { LOW: 2, MEDIUM: 5, HIGH: 8 }
  const riskScore = riskScoreMap[q.riskTolerance] || 5

  // Max drawdown based on risk tolerance
  const maxDrawdownMap = { LOW: 0.08, MEDIUM: 0.15, HIGH: 0.25 }
  const maxDrawdownTarget = maxDrawdownMap[q.riskTolerance] || 0.15

  // Timeframes based on time horizon
  const timeframesMap = {
    SHORT: ["1h", "4h"],
    MEDIUM: ["4h", "1d"],
    LONG: ["1d", "1w"],
  }
  const timeframes = timeframesMap[q.timeHorizon] || ["1d"]

  // Indicator bundle based on risk
  const indicatorMap = { LOW: "mean_reversion", MEDIUM: "trend_follow", HIGH: "momentum" }
  const indicatorBundle = indicatorMap[q.riskTolerance] || "trend_follow"

  // Take profit / stop loss based on risk
  const takeProfitMap = { LOW: 0.03, MEDIUM: 0.05, HIGH: 0.08 }
  const stopLossMap = { LOW: 0.02, MEDIUM: 0.03, HIGH: 0.04 }
  const takeProfitPct = takeProfitMap[q.riskTolerance] || 0.05
  const stopLossPct = stopLossMap[q.riskTolerance] || 0.03

  // Position size based on risk
  const positionSizeMap = { LOW: 0.01, MEDIUM: 0.02, HIGH: 0.04 }
  const positionSizePct = positionSizeMap[q.riskTolerance] || 0.02

  // Leverage
  const leverageMap = { none: 1.0, low: 1.5, high: 2.0 }
  const leverage = leverageMap[q.leverageComfort || "none"] || 1.0
  const leverageEnabled = leverage > 1.0

  // Investment horizon in days (map from enum to days)
  const horizonDaysMap = { SHORT: 90, MEDIUM: 365, LONG: 1095 }
  const investmentHorizonDays = q.investmentHorizonDays ?? horizonDaysMap[q.timeHorizon] ?? 365

  return {
    riskScore,
    maxDrawdownTarget,
    timeframes,
    indicatorBundle,
    takeProfitPct,
    stopLossPct,
    positionSizePct,
    leverage,
    leverageEnabled,
    investmentHorizonDays,
    capitalAtRisk: q.capitalAtRisk ?? null,
  }
}

// POST /api/strategies - Create a new strategy
export async function POST(request: NextRequest) {
  try {
    // Require authenticated user
    const user = await requireCurrentUser()

    const body: StrategyQuestionnaire = await request.json()

    if (!body.name) {
      return NextResponse.json({ error: "name is required" }, { status: 400 })
    }

    const genome = mapQuestionnaireToGenome(body)
    
    // Generate UUID for the strategy ID
    const strategyId = crypto.randomUUID()

    const result = await sql`
      INSERT INTO strategies (
        id,
        user_id,
        name,
        risk_score,
        max_drawdown_target,
        timeframes,
        indicator_bundle,
        take_profit_pct,
        stop_loss_pct,
        position_size_pct,
        leverage,
        leverage_enabled,
        investment_horizon_days,
        capital_at_risk,
        created_at,
        updated_at
      ) VALUES (
        ${strategyId},
        ${user.id},
        ${body.name},
        ${genome.riskScore},
        ${genome.maxDrawdownTarget},
        ${genome.timeframes},
        ${genome.indicatorBundle},
        ${genome.takeProfitPct},
        ${genome.stopLossPct},
        ${genome.positionSizePct},
        ${genome.leverage},
        ${genome.leverageEnabled},
        ${genome.investmentHorizonDays},
        ${genome.capitalAtRisk},
        NOW(),
        NOW()
      )
      RETURNING *
    `

    const strategy = result[0] as Strategy

    // Build default asset basket after strategy creation
    try {
      await buildDefaultAssetBasketForStrategy(strategy.id)
    } catch (basketError) {
      // Log error but don't fail strategy creation
      console.error(
        `Error building asset basket for strategy ${strategy.id}:`,
        basketError
      )
      // Continue - strategy creation succeeded, basket can be rebuilt later
    }

    return NextResponse.json(strategy, { status: 201 })
  } catch (error) {
    console.error("Error creating strategy:", error)
    
    // Handle authentication errors
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    const errorMessage = error instanceof Error ? error.message : "Failed to create strategy"
    return NextResponse.json(
      { error: "Failed to create strategy", details: errorMessage },
      { status: 500 }
    )
  }
}

// GET /api/strategies - List strategies for the current authenticated user
export async function GET(request: NextRequest) {
  try {
    // Require authenticated user - only show their own strategies
    const user = await requireCurrentUser()

    const result = await sql`
      SELECT * FROM strategies 
      WHERE user_id = ${user.id} 
      ORDER BY created_at DESC
    `

    return NextResponse.json(result as Strategy[])
  } catch (error) {
    console.error("Error fetching strategies:", error)
    
    // Handle authentication errors
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    return NextResponse.json({ error: "Failed to fetch strategies" }, { status: 500 })
  }
}
