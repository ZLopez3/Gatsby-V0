import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET /api/strategies/:strategyId/lineage - Get lineage entries for a strategy
export async function GET(request: NextRequest, { params }: { params: Promise<{ strategyId: string }> }) {
  try {
    const { strategyId } = await params

    const entries = await prisma.strategyLineageEntry.findMany({
      where: {
        strategyId,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        createdAt: true,
        versionBefore: true,
        versionAfter: true,
        changes: true,
        sourceBucket: true,
        upliftEstimatePct: true,
        recommendationId: true,
      },
    })

    // Transform to snake_case to match TypeScript interface
    const transformedEntries = entries.map((entry) => ({
      id: entry.id,
      strategy_id: strategyId,
      created_at: entry.createdAt instanceof Date 
        ? entry.createdAt.toISOString() 
        : typeof entry.createdAt === 'string' 
          ? entry.createdAt 
          : new Date(entry.createdAt).toISOString(),
      version_before: entry.versionBefore,
      version_after: entry.versionAfter,
      changes: entry.changes,
      recommendation_id: entry.recommendationId,
      source_bucket: entry.sourceBucket,
      uplift_estimate_pct: entry.upliftEstimatePct,
      performance_snapshot_id: null, // Not selected, but included for type compatibility
    }))

    return NextResponse.json({ entries: transformedEntries })
  } catch (error) {
    console.error("Error fetching strategy lineage:", error)
    const errorMessage = error instanceof Error ? error.message : "Unknown error"
    const errorDetails = error instanceof Error ? error.stack : String(error)
    console.error("Error details:", errorDetails)
    
    // If the table doesn't exist yet, return empty array instead of error
    // This allows the frontend to work while migrations are pending
    if (errorMessage.includes("does not exist") || errorMessage.includes("relation") || errorMessage.includes("table")) {
      console.warn("Strategy lineage table does not exist yet. Returning empty array. Please run migration: prisma/migrations/add_strategy_lineage.sql")
      return NextResponse.json({ entries: [] })
    }
    
    return NextResponse.json(
      { 
        error: "Failed to fetch strategy lineage",
        details: process.env.NODE_ENV === "development" ? errorMessage : undefined
      },
      { status: 500 }
    )
  }
}

