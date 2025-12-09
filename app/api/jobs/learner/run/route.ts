import { type NextRequest, NextResponse } from "next/server"
import { runLearnerJob } from "@/lib/learnerJob"

/**
 * POST /api/jobs/learner/run - Execute the Champion Copying learner job
 * 
 * This job:
 * 1. Loads all active strategies with their User (for riskTolerance) and latest performance snapshot
 * 2. Filters by recent snapshots (last 30 days) and minimum trades (>= 10)
 * 3. Clusters strategies by risk tolerance + investment horizon + capital at risk
 * 4. Identifies champions (top 20% by riskAdjustedScore) in each cluster
 * 5. Generates recommendations for non-champions with bounded parameter adjustments
 */
export async function POST(request: NextRequest) {
  try {
    const result = await runLearnerJob()
    return NextResponse.json(result)
  } catch (error) {
    console.error("Error running learner job:", error)
    return NextResponse.json(
      { 
        ok: false,
        error: "Failed to run learner job", 
        details: error instanceof Error ? error.message : String(error) 
      },
      { status: 500 },
    )
  }
}
