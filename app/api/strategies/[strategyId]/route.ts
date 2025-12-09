import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import type { Strategy } from "@/lib/types"
import { requireCurrentUser } from "@/lib/auth"

// GET /api/strategies/:strategyId - Get a strategy by ID (only if owned by current user)
export async function GET(request: NextRequest, { params }: { params: Promise<{ strategyId: string }> }) {
  try {
    const user = await requireCurrentUser()
    const { strategyId } = await params

    const result = await sql`
      SELECT * FROM strategies 
      WHERE id = ${strategyId} AND user_id = ${user.id}
    `

    if (result.length === 0) {
      return NextResponse.json({ error: "Strategy not found" }, { status: 404 })
    }

    return NextResponse.json(result[0] as Strategy)
  } catch (error) {
    console.error("Error fetching strategy:", error)
    
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    return NextResponse.json({ error: "Failed to fetch strategy" }, { status: 500 })
  }
}

// PATCH /api/strategies/:strategyId - Update a strategy (only if owned by current user)
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ strategyId: string }> }) {
  try {
    const user = await requireCurrentUser()
    const { strategyId } = await params
    const body = await request.json()

    // First verify the strategy belongs to the user
    const ownershipCheck = await sql`
      SELECT id FROM strategies 
      WHERE id = ${strategyId} AND user_id = ${user.id}
    `

    if (ownershipCheck.length === 0) {
      return NextResponse.json({ error: "Strategy not found" }, { status: 404 })
    }

    // Build dynamic update query
    const updates: string[] = []
    const values: unknown[] = []

    if (body.name !== undefined) {
      updates.push("name")
      values.push(body.name)
    }
    if (body.is_active !== undefined) {
      updates.push("is_active")
      values.push(body.is_active)
    }
    if (body.risk_score !== undefined) {
      updates.push("risk_score")
      values.push(body.risk_score)
    }
    if (body.max_drawdown_target !== undefined) {
      updates.push("max_drawdown_target")
      values.push(body.max_drawdown_target)
    }
    if (body.take_profit_pct !== undefined) {
      updates.push("take_profit_pct")
      values.push(body.take_profit_pct)
    }
    if (body.stop_loss_pct !== undefined) {
      updates.push("stop_loss_pct")
      values.push(body.stop_loss_pct)
    }
    if (body.position_size_pct !== undefined) {
      updates.push("position_size_pct")
      values.push(body.position_size_pct)
    }
    if (body.leverage !== undefined) {
      updates.push("leverage")
      values.push(body.leverage)
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 })
    }

    // Using raw SQL for dynamic updates
    const setClause = updates.map((field, i) => `"${field}" = $${i + 2}`).join(", ")
    const query = `
      UPDATE strategies 
      SET ${setClause}, updated_at = NOW() 
      WHERE id = $1 AND user_id = $${updates.length + 2}
      RETURNING *
    `

    const result = await sql.query(query, [strategyId, ...values, user.id])

    if (result.length === 0) {
      return NextResponse.json({ error: "Strategy not found" }, { status: 404 })
    }

    return NextResponse.json(result[0] as Strategy)
  } catch (error) {
    console.error("Error updating strategy:", error)
    
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    return NextResponse.json({ error: "Failed to update strategy" }, { status: 500 })
  }
}
