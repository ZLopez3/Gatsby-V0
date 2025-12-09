import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"

/**
 * POST /api/auth/sync-user
 * Explicitly syncs the current Stack Auth user to the Prisma database
 * This can be called after sign-in to ensure the user exists in the database
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    return NextResponse.json({ 
      success: true, 
      user: {
        id: user.id,
        email: user.email,
        authUserId: user.authUserId,
      }
    })
  } catch (error) {
    console.error("Error syncing user:", error)
    return NextResponse.json({ error: "Failed to sync user" }, { status: 500 })
  }
}

/**
 * GET /api/auth/sync-user
 * Same as POST, but allows GET requests for easier client-side calls
 */
export async function GET(request: NextRequest) {
  return POST(request)
}


