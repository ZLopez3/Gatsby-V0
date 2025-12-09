import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { buildDefaultAssetBasketForStrategy } from "@/lib/basketBuilder"

// POST /api/dev/rebuild-baskets - Rebuild asset baskets for all strategies
export async function POST(request: NextRequest) {
  // Guard: Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 })
  }

  try {
    const body = await request.json().catch(() => ({}))
    const userId = body.userId as string | undefined

    // Fetch strategies (optionally filtered by userId)
    const strategies = await prisma.strategy.findMany({
      where: userId ? { userId } : undefined,
      select: {
        id: true,
        name: true,
        userId: true,
      },
    })

    if (strategies.length === 0) {
      return NextResponse.json({
        ok: true,
        strategiesProcessed: 0,
        message: userId ? `No strategies found for user ${userId}` : "No strategies found",
      })
    }

    // Rebuild baskets for each strategy
    const results = await Promise.allSettled(
      strategies.map((strategy) => buildDefaultAssetBasketForStrategy(strategy.id))
    )

    // Count successes and failures
    const successful = results.filter((r) => r.status === "fulfilled").length
    const failed = results.filter((r) => r.status === "rejected").length

    // Log failures
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error(
          `Failed to rebuild basket for strategy ${strategies[index].id} (${strategies[index].name}):`,
          result.reason
        )
      }
    })

    return NextResponse.json({
      ok: true,
      strategiesProcessed: successful,
      strategiesTotal: strategies.length,
      strategiesFailed: failed,
      message: `Rebuilt baskets for ${successful} of ${strategies.length} strategies`,
    })
  } catch (error) {
    console.error("[Dev Rebuild Baskets] Error:", error)
    return NextResponse.json(
      {
        error: "Failed to rebuild baskets",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}


