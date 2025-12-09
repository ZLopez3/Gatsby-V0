import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import type { User } from "@/lib/types"

// GET /api/users/:userId - Get user by ID
export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params

    const result = await sql`SELECT * FROM users WHERE id = ${userId}`

    if (result.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    return NextResponse.json(result[0] as User)
  } catch (error) {
    console.error("Error fetching user:", error)
    return NextResponse.json({ error: "Failed to fetch user" }, { status: 500 })
  }
}
