import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import type { StrategyRecommendation } from "@/lib/types"
import { requireCurrentUser } from "@/lib/auth"

// GET /api/recommendations/pending - Get all pending recommendations for current user's strategies
export async function GET(request: NextRequest) {
  try {
    const user = await requireCurrentUser()

    const result = await sql`
      SELECT sr.id, sr.strategy_id, sr.created_at, sr.title, sr.description, sr.status
      FROM strategy_recommendations sr
      JOIN strategies s ON s.id = sr.strategy_id
      WHERE sr.status = 'PENDING' AND s.user_id = ${user.id}
      ORDER BY sr.created_at DESC
    `

    return NextResponse.json(result as StrategyRecommendation[])
  } catch (error) {
    console.error("Error fetching pending recommendations:", error)
    
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    return NextResponse.json({ error: "Failed to fetch pending recommendations" }, { status: 500 })
  }
}


