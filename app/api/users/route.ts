import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import type { User } from "@/lib/types"

// POST /api/users - Create a new user
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    if (!body.email) {
      return NextResponse.json({ error: "email is required" }, { status: 400 })
    }

    const result = await sql`
      INSERT INTO users (email, risk_tolerance, time_horizon)
      VALUES (
        ${body.email},
        ${body.riskTolerance || "MEDIUM"},
        ${body.timeHorizon || "MEDIUM"}
      )
      RETURNING *
    `

    return NextResponse.json(result[0] as User, { status: 201 })
  } catch (error) {
    console.error("Error creating user:", error)
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 })
  }
}

// GET /api/users - List all users or get by email
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const email = searchParams.get("email")

    let result
    if (email) {
      result = await sql`SELECT * FROM users WHERE email = ${email}`
    } else {
      result = await sql`SELECT * FROM users ORDER BY created_at DESC`
    }

    return NextResponse.json(result as User[])
  } catch (error) {
    console.error("Error fetching users:", error)
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 })
  }
}
