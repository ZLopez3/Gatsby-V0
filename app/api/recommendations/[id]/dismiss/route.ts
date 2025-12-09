import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import { requireCurrentUser } from "@/lib/auth"

// POST /api/recommendations/:id/dismiss - Dismiss a recommendation (only if owned by current user)
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireCurrentUser()
    const { id } = await params

    // Verify the recommendation belongs to a strategy owned by the user
    const ownershipCheck = await sql`
      SELECT sr.id 
      FROM strategy_recommendations sr
      JOIN strategies s ON s.id = sr.strategy_id
      WHERE sr.id = ${id} AND s.user_id = ${user.id}
    `

    if (ownershipCheck.length === 0) {
      return NextResponse.json({ error: "Recommendation not found" }, { status: 404 })
    }

    const result = await sql`
      UPDATE strategy_recommendations 
      SET status = 'DISMISSED' 
      WHERE id = ${id}
      RETURNING *
    `

    if (result.length === 0) {
      return NextResponse.json({ error: "Recommendation not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, recommendation: result[0] })
  } catch (error) {
    console.error("Error dismissing recommendation:", error)
    
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    return NextResponse.json({ error: "Failed to dismiss recommendation" }, { status: 500 })
  }
}
