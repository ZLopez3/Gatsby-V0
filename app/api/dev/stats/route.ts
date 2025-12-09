import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import { prisma } from "@/lib/prisma"

// Guard: Only allow in development
if (process.env.NODE_ENV === "production") {
  // This route should not be accessible in production
}

// GET /api/dev/stats - Get development statistics
export async function GET(request: NextRequest) {
  // Guard: Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 })
  }

  try {
    // Get counts from database
    const [userCountResult, strategyCountResult, snapshotCountResult, recommendationCountResult, pendingRecommendationCountResult, lineageEntryCountResult] = await Promise.all([
      sql`SELECT COUNT(*) as count FROM users`,
      sql`SELECT COUNT(*) as count FROM strategies`,
      sql`SELECT COUNT(*) as count FROM strategy_performance_snapshots`,
      sql`SELECT COUNT(*) as count FROM strategy_recommendations`,
      sql`SELECT COUNT(*) as count FROM strategy_recommendations WHERE status = 'PENDING'`,
      sql`SELECT COUNT(*) as count FROM strategy_lineage_entries`,
    ])

    // Get price counts using Prisma
    const priceCount = await prisma.price.count()
    const distinctPriceSymbols = await prisma.price.groupBy({
      by: ["symbol"],
      _count: { symbol: true },
    })

    // Get orchestrator config (handle case where table doesn't exist yet)
    let orchestratorEnabled = false
    try {
      const config = await prisma.appConfig.findUnique({
        where: { id: "global" },
      })
      orchestratorEnabled = config?.orchestratorEnabled ?? false
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error)
      // If table doesn't exist, just use default value
      if (!errorMsg.includes("does not exist") && !errorMsg.includes("P2021")) {
        console.error("[Dev Stats] Error fetching orchestrator config:", error)
      }
    }

    return NextResponse.json({
      userCount: Number(userCountResult[0].count),
      strategyCount: Number(strategyCountResult[0].count),
      snapshotCount: Number(snapshotCountResult[0].count),
      recommendationCount: Number(recommendationCountResult[0].count),
      pendingRecommendationCount: Number(pendingRecommendationCountResult[0].count),
      lineageEntryCount: Number(lineageEntryCountResult[0].count),
      priceCount,
      priceSymbolCount: distinctPriceSymbols.length,
      orchestratorEnabled,
    })
  } catch (error) {
    console.error("[Dev Stats] Error fetching stats:", error)
    return NextResponse.json(
      {
        error: "Failed to fetch stats",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}

