import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import type { StrategyPerformanceSnapshot } from "@/lib/types"
import { getLatestPerformanceSnapshotForStrategy } from "@/lib/performanceHelpers"

// POST /api/strategies/:strategyId/performance - Add performance snapshot
export async function POST(request: NextRequest, { params }: { params: Promise<{ strategyId: string }> }) {
  try {
    const { strategyId } = await params
    const body = await request.json()

    const { windowStart, windowEnd, netReturn, maxDrawdown, winRate, tradesCount, volatility } = body

    // Validate required fields
    if (
      windowStart === undefined ||
      windowEnd === undefined ||
      netReturn === undefined ||
      maxDrawdown === undefined ||
      winRate === undefined ||
      tradesCount === undefined
    ) {
      return NextResponse.json(
        { error: "windowStart, windowEnd, netReturn, maxDrawdown, winRate, and tradesCount are required" },
        { status: 400 },
      )
    }

    // Compute risk-adjusted score: netReturn / (maxDrawdown + 0.0001)
    const riskAdjustedScore = netReturn / (maxDrawdown + 0.0001)

    const result = await sql`
      INSERT INTO strategy_performance_snapshots (
        strategy_id,
        window_start,
        window_end,
        net_return,
        volatility,
        max_drawdown,
        win_rate,
        trades_count,
        risk_adjusted_score
      ) VALUES (
        ${strategyId},
        ${windowStart},
        ${windowEnd},
        ${netReturn},
        ${volatility || null},
        ${maxDrawdown},
        ${winRate},
        ${tradesCount},
        ${riskAdjustedScore}
      )
      RETURNING *
    `

    return NextResponse.json(result[0] as StrategyPerformanceSnapshot, { status: 201 })
  } catch (error) {
    console.error("Error creating performance snapshot:", error)
    return NextResponse.json({ error: "Failed to create performance snapshot" }, { status: 500 })
  }
}

// GET /api/strategies/:strategyId/performance - Get performance history
export async function GET(request: NextRequest, { params }: { params: Promise<{ strategyId: string }> }) {
  try {
    const { strategyId } = await params
    const { searchParams } = new URL(request.url)
    const latest = searchParams.get("latest") === "true"

    if (latest) {
      // Return only the latest snapshot using the shared helper
      const snapshot = await getLatestPerformanceSnapshotForStrategy(strategyId)
      
      // Transform Prisma camelCase to snake_case to match frontend expectations
      if (snapshot) {
        const transformedSnapshot = {
          id: snapshot.id,
          strategy_id: snapshot.strategyId,
          window_start: snapshot.windowStart,
          window_end: snapshot.windowEnd,
          net_return: snapshot.netReturn,
          volatility: snapshot.volatility,
          max_drawdown: snapshot.maxDrawdown,
          win_rate: snapshot.winRate,
          trades_count: snapshot.tradesCount,
          risk_adjusted_score: snapshot.riskAdjustedScore,
          created_at: snapshot.createdAt,
        }
        return NextResponse.json({ snapshot: transformedSnapshot })
      }
      
      return NextResponse.json({ snapshot: null })
    }

    // Return all snapshots (for backward compatibility)
    const result = await sql`
      SELECT * FROM strategy_performance_snapshots 
      WHERE strategy_id = ${strategyId}
      ORDER BY window_end DESC
    `

    return NextResponse.json(result as StrategyPerformanceSnapshot[])
  } catch (error) {
    console.error("Error fetching performance snapshots:", error)
    return NextResponse.json({ error: "Failed to fetch performance snapshots" }, { status: 500 })
  }
}
