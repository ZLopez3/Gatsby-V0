import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// Guard: Only allow in development
if (process.env.NODE_ENV === "production") {
  // This route should not be accessible in production
}

/**
 * GET /api/dev/orchestrator-config - Get orchestrator configuration
 */
export async function GET(request: NextRequest) {
  // Guard: Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 })
  }

  try {
    // Ensure the AppConfig row exists via upsert
    const config = await prisma.appConfig.upsert({
      where: { id: "global" },
      update: {},
      create: { id: "global", orchestratorEnabled: false, orchestratorScheduleMinutes: 15 },
    })

    return NextResponse.json({
      orchestratorEnabled: config.orchestratorEnabled,
      orchestratorScheduleMinutes: config.orchestratorScheduleMinutes ?? 15,
    })
  } catch (error) {
    console.error("[Dev Orchestrator Config] Error:", error)
    const errorMsg = error instanceof Error ? error.message : String(error)
    
    // If table doesn't exist, return default value with helpful message
    if (errorMsg.includes("does not exist") || errorMsg.includes("P2021")) {
      return NextResponse.json({
        orchestratorEnabled: false,
        warning: "app_config table does not exist. Please run the migration: prisma/migrations/add_app_config.sql",
      })
    }
    
    return NextResponse.json(
      {
        error: "Failed to fetch orchestrator config",
        details: errorMsg,
      },
      { status: 500 }
    )
  }
}

/**
 * POST /api/dev/orchestrator-config - Update orchestrator configuration
 */
export async function POST(request: NextRequest) {
  // Guard: Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 })
  }

  try {
    const { orchestratorEnabled, orchestratorScheduleMinutes } = await request.json()

    if (orchestratorEnabled !== undefined && typeof orchestratorEnabled !== "boolean") {
      return NextResponse.json(
        { error: "orchestratorEnabled must be a boolean" },
        { status: 400 }
      )
    }

    if (orchestratorScheduleMinutes !== undefined && typeof orchestratorScheduleMinutes !== "number") {
      return NextResponse.json(
        { error: "orchestratorScheduleMinutes must be a number" },
        { status: 400 }
      )
    }

    const updateData: any = {}
    if (orchestratorEnabled !== undefined) {
      updateData.orchestratorEnabled = orchestratorEnabled
    }
    if (orchestratorScheduleMinutes !== undefined) {
      updateData.orchestratorScheduleMinutes = orchestratorScheduleMinutes
    }

    const updated = await prisma.appConfig.upsert({
      where: { id: "global" },
      update: updateData,
      create: { 
        id: "global", 
        orchestratorEnabled: orchestratorEnabled ?? false,
        orchestratorScheduleMinutes: orchestratorScheduleMinutes ?? 15,
      },
    })

    return NextResponse.json({
      orchestratorEnabled: updated.orchestratorEnabled,
      orchestratorScheduleMinutes: updated.orchestratorScheduleMinutes ?? 15,
    })
  } catch (error) {
    console.error("[Dev Orchestrator Config] Error:", error)
    const errorMsg = error instanceof Error ? error.message : String(error)
    
    // If table doesn't exist, return helpful error
    if (errorMsg.includes("does not exist") || errorMsg.includes("P2021")) {
      return NextResponse.json(
        {
          error: "app_config table does not exist",
          details: "Please run the migration: prisma/migrations/add_app_config.sql",
        },
        { status: 500 }
      )
    }
    
    return NextResponse.json(
      {
        error: "Failed to update orchestrator config",
        details: errorMsg,
      },
      { status: 500 }
    )
  }
}

