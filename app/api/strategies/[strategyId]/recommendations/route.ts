import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import type { StrategyRecommendation } from "@/lib/types"
import { requireCurrentUser } from "@/lib/auth"

// GET /api/strategies/:strategyId/recommendations?status=pending (only if owned by current user)
export async function GET(request: NextRequest, { params }: { params: Promise<{ strategyId: string }> }) {
  try {
    const user = await requireCurrentUser()
    const { strategyId } = await params
    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status")?.toUpperCase() || "PENDING"

    // Verify strategy ownership
    const strategyCheck = await sql`
      SELECT id FROM strategies 
      WHERE id = ${strategyId} AND user_id = ${user.id}
    `

    if (strategyCheck.length === 0) {
      return NextResponse.json({ error: "Strategy not found" }, { status: 404 })
    }

    const result = await sql`
      SELECT * FROM strategy_recommendations 
      WHERE strategy_id = ${strategyId} AND status = ${status}
      ORDER BY created_at DESC
      LIMIT 1
    `

    if (result.length === 0) {
      return NextResponse.json(null)
    }

    return NextResponse.json(result[0] as StrategyRecommendation)
  } catch (error) {
    console.error("Error fetching recommendations:", error)
    
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    return NextResponse.json({ error: "Failed to fetch recommendations" }, { status: 500 })
  }
}
