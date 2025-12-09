import { type NextRequest, NextResponse } from "next/server"
import { computePerformanceSnapshotsForAllStrategies } from "@/lib/performanceEngine"

// POST /api/dev/compute-performance - Compute performance snapshots from prices
export async function POST(request: NextRequest) {
  // Guard: Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const windowDays = parseInt(searchParams.get("windowDays") || "30", 10)
    const timeframe = searchParams.get("timeframe") || "1d"

    const result = await computePerformanceSnapshotsForAllStrategies(
      windowDays,
      timeframe
    )

    return NextResponse.json({
      ok: true,
      windowDays,
      timeframe,
      strategiesProcessed: result.strategiesProcessed,
      snapshotsCreated: result.snapshotsCreated,
      strategiesSkipped: result.strategiesSkipped,
    })
  } catch (error) {
    console.error("[Dev Compute Performance] Error:", error)
    return NextResponse.json(
      {
        ok: false,
        error: "Failed to compute performance",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}


