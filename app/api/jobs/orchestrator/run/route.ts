import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { runOrchestratorPipeline } from "@/lib/orchestrator"

/**
 * POST /api/jobs/orchestrator/run - Orchestrate the full pipeline
 * 
 * This orchestrator:
 * 1. Checks if orchestrator is enabled (via AppConfig)
 * 2. Refreshes prices for all symbols in active strategies (intraday + daily)
 * 3. Recomputes performance snapshots for all active strategies
 * 4. Runs the learner job to update champions and recommendations
 * 5. Updates portfolio value snapshots for all users
 * 
 * This is a server-side maintenance job that does not require user authentication.
 * In production, this should be called by an external cron/scheduler (e.g., Vercel Cron).
 */
export async function POST(request: NextRequest) {
  try {
    // Step 1: Read AppConfig and ensure orchestrator is enabled
    let config
    try {
      config = await prisma.appConfig.upsert({
        where: { id: "global" },
        update: {},
        create: { id: "global", orchestratorEnabled: false },
      })
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error)
      // If table doesn't exist, return helpful error
      if (errorMsg.includes("does not exist") || errorMsg.includes("P2021")) {
        return NextResponse.json(
          {
            ok: false,
            error: "app_config table does not exist",
            details: "Please run the migration: node scripts/run-app-config-migration.js",
          },
          { status: 500 }
        )
      }
      throw error
    }

    if (!config.orchestratorEnabled) {
      return NextResponse.json(
        { ok: false, reason: "orchestrator_disabled" },
        { status: 200 }
      )
    }

    // Step 2: Run the complete orchestrator pipeline
    const result = await runOrchestratorPipeline({
      maxPriceAgeMinutes: 15,
      intradayTimeframe: "1min",
      performanceWindowDays: 30,
      refreshDailyPrices: true,
      updatePortfolioSnapshots: true,
    })

    if (!result.ok) {
      return NextResponse.json(result, { status: 500 })
    }

    // Return combined summary
    return NextResponse.json({
      ok: true,
      orchestratorEnabled: config.orchestratorEnabled,
      ...result,
    })
  } catch (error) {
    console.error("[Orchestrator] Error:", error)
    return NextResponse.json(
      {
        ok: false,
        error: "Failed to run orchestrator",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}

