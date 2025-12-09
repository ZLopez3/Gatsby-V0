import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import { prisma } from "@/lib/prisma"
import type { Strategy, StrategyRecommendation } from "@/lib/types"
import { requireCurrentUser } from "@/lib/auth"

// POST /api/recommendations/:id/apply - Apply a recommendation (only if owned by current user)
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCurrentUser()
    const { id } = await params

    // Load the recommendation
    const recResult = await sql`
      SELECT * FROM strategy_recommendations WHERE id = ${id}
    `

    if (recResult.length === 0) {
      return NextResponse.json({ error: "Recommendation not found" }, { status: 404 })
    }

    const recommendation = recResult[0] as StrategyRecommendation

    if (recommendation.status !== "PENDING") {
      return NextResponse.json({ error: "Recommendation is not pending" }, { status: 400 })
    }

    // Load the associated strategy and verify ownership
    const strategyResult = await sql`
      SELECT * FROM strategies 
      WHERE id = ${recommendation.strategy_id} AND user_id = ${user.id}
    `

    if (strategyResult.length === 0) {
      return NextResponse.json({ error: "Strategy not found" }, { status: 404 })
    }

    const strategy = strategyResult[0] as Strategy

    // Capture current parameter values and version
    const versionBefore = strategy.version
    const currentStopLossPct = strategy.stop_loss_pct
    const currentTakeProfitPct = strategy.take_profit_pct
    const currentPositionSizePct = strategy.position_size_pct
    const currentLeverage = strategy.leverage

    // Update strategy with suggested values if they exist
    const newStopLossPct = recommendation.suggested_stop_loss_pct ?? strategy.stop_loss_pct
    const newTakeProfitPct = recommendation.suggested_take_profit_pct ?? strategy.take_profit_pct
    const newPositionSizePct = recommendation.suggested_position_size_pct ?? strategy.position_size_pct
    const newLeverage = recommendation.suggested_leverage ?? strategy.leverage
    const newLeverageEnabled = newLeverage > 1.0

    // Compute changes JSON object (only fields that actually changed)
    const changes: Record<string, { from: number; to: number }> = {}
    
    if (currentStopLossPct !== newStopLossPct && recommendation.suggested_stop_loss_pct != null) {
      changes.stopLossPct = { from: currentStopLossPct, to: newStopLossPct }
    }
    if (currentTakeProfitPct !== newTakeProfitPct && recommendation.suggested_take_profit_pct != null) {
      changes.takeProfitPct = { from: currentTakeProfitPct, to: newTakeProfitPct }
    }
    if (currentPositionSizePct !== newPositionSizePct && recommendation.suggested_position_size_pct != null) {
      changes.positionSizePct = { from: currentPositionSizePct, to: newPositionSizePct }
    }
    if (currentLeverage !== newLeverage && recommendation.suggested_leverage != null) {
      changes.leverage = { from: currentLeverage, to: newLeverage }
    }

    // Find the most recent performance snapshot for context
    const latestSnapshotResult = await sql`
      SELECT id FROM strategy_performance_snapshots 
      WHERE strategy_id = ${strategy.id}
      ORDER BY window_end DESC, created_at DESC
      LIMIT 1
    `
    const latestSnapshot = latestSnapshotResult.length > 0 ? latestSnapshotResult[0] : null

    // Update the strategy
    const updatedStrategy = await sql`
      UPDATE strategies 
      SET 
        stop_loss_pct = ${newStopLossPct},
        take_profit_pct = ${newTakeProfitPct},
        position_size_pct = ${newPositionSizePct},
        leverage = ${newLeverage},
        leverage_enabled = ${newLeverageEnabled},
        version = version + 1,
        updated_at = NOW()
      WHERE id = ${strategy.id}
      RETURNING *
    `

    const updatedStrategyData = updatedStrategy[0] as Strategy
    const versionAfter = updatedStrategyData.version

    // Mark recommendation as applied
    await sql`
      UPDATE strategy_recommendations 
      SET status = 'APPLIED' 
      WHERE id = ${id}
    `

    // Create lineage entry (if table exists)
    try {
      await prisma.strategyLineageEntry.create({
        data: {
          strategyId: strategy.id,
          versionBefore,
          versionAfter,
          changes: changes as any, // Prisma Json type
          recommendationId: recommendation.id,
          sourceBucket: recommendation.source_bucket ?? null,
          upliftEstimatePct: recommendation.uplift_estimate_pct ?? null,
          performanceSnapshotId: latestSnapshot?.id ?? null,
        },
      })
    } catch (lineageError) {
      // If lineage table doesn't exist, log warning but don't fail the apply operation
      const errorMsg = lineageError instanceof Error ? lineageError.message : String(lineageError)
      if (errorMsg.includes("does not exist") || errorMsg.includes("relation") || errorMsg.includes("table")) {
        console.warn("Strategy lineage table does not exist. Recommendation applied but lineage not tracked. Please run migration: prisma/migrations/add_strategy_lineage.sql")
      } else {
        // Re-throw if it's a different error
        throw lineageError
      }
    }

    return NextResponse.json(updatedStrategyData)
  } catch (error) {
    console.error("Error applying recommendation:", error)
    
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    const errorMessage = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json(
      { 
        error: "Failed to apply recommendation",
        details: process.env.NODE_ENV === "development" ? errorMessage : undefined
      },
      { status: 500 }
    )
  }
}
