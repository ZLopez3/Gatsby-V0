import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import type { User } from "@/lib/types"
import { requireCurrentUser } from "@/lib/auth"

// GET /api/me - Get current authenticated user
export async function GET(request: NextRequest) {
  try {
    const user = await requireCurrentUser()
    return NextResponse.json(user as User)
  } catch (error) {
    console.error("Error fetching current user:", error)
    
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    return NextResponse.json({ error: "Failed to fetch current user" }, { status: 500 })
  }
}

// PATCH /api/me - Update current authenticated user
export async function PATCH(request: NextRequest) {
  try {
    const user = await requireCurrentUser()
    const body = await request.json()

    // Build dynamic update query
    const updates: string[] = []
    const values: unknown[] = []

    if (body.email !== undefined) {
      updates.push("email")
      values.push(body.email)
    }
    if (body.name !== undefined) {
      updates.push("name")
      values.push(body.name)
    }
    if (body.riskTolerance !== undefined) {
      updates.push("risk_tolerance")
      values.push(body.riskTolerance)
    }
    if (body.timeHorizon !== undefined) {
      updates.push("time_horizon")
      values.push(body.timeHorizon)
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 })
    }

    // Using raw SQL for dynamic updates
    const setClause = updates.map((field, i) => `"${field}" = $${i + 2}`).join(", ")
    const query = `
      UPDATE users 
      SET ${setClause}, updated_at = NOW() 
      WHERE id = $1
      RETURNING *
    `

    const result = await sql.query(query, [user.id, ...values])

    if (result.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    return NextResponse.json(result[0] as User)
  } catch (error) {
    console.error("Error updating current user:", error)
    
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    return NextResponse.json({ error: "Failed to update current user" }, { status: 500 })
  }
}

