import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireCurrentUser } from "@/lib/auth"
import {
  ensureFreshPricesForSymbols,
  getCurrentAnd24hChangeForSymbols,
} from "@/lib/realPriceFetcher"

// GET /api/strategies/:strategyId/assets - Get assets for a strategy (only if owned by current user)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ strategyId: string }> }
) {
  try {
    const user = await requireCurrentUser()
    const { strategyId } = await params

    // Verify strategy ownership
    const strategy = await prisma.strategy.findFirst({
      where: {
        id: strategyId,
        userId: user.id,
      },
    })

    if (!strategy) {
      return NextResponse.json({ error: "Strategy not found" }, { status: 404 })
    }

    // Check if strategyAsset model exists (table might not be created yet)
    if (!prisma.strategyAsset) {
      console.warn("StrategyAsset model not found in Prisma client. Please run: npx prisma generate")
      return NextResponse.json({ assets: [] })
    }

    const assets = await prisma.strategyAsset.findMany({
      where: {
        strategyId,
      },
      orderBy: {
        allocation: "desc", // Sort by allocation descending
      },
      select: {
        id: true,
        strategyId: true,
        symbol: true,
        name: true,
        type: true,
        allocation: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    // Extract unique symbols
    const symbols = [...new Set(assets.map((asset) => asset.symbol))]

    // Ensure fresh prices (≤ 15 minutes old) for intraday data
    await ensureFreshPricesForSymbols(symbols, {
      maxAgeMinutes: 15,
      timeframe: "1min",
    })

    // Get current price and 24h change for all symbols
    const priceInfo = await getCurrentAnd24hChangeForSymbols(symbols)

    // Enrich assets with price data
    const assetsWithPriceData = assets.map((asset) => {
      const info = priceInfo[asset.symbol] || {
        currentPrice: null,
        change24hPct: 0,
      }

      return {
        ...asset,
        currentPrice: info.currentPrice,
        change24hPct: info.change24hPct,
      }
    })

    return NextResponse.json({ assets: assetsWithPriceData })
  } catch (error) {
    console.error("Error fetching strategy assets:", error)
    
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    const errorMessage = error instanceof Error ? error.message : "Unknown error"
    
    // If table doesn't exist, return empty array instead of error
    if (errorMessage.includes("does not exist") || errorMessage.includes("relation") || errorMessage.includes("table")) {
      console.warn("Strategy assets table does not exist yet. Please run migration: NEON_SQL_ADD_STRATEGY_ASSETS.sql")
      return NextResponse.json({ assets: [] })
    }
    
    return NextResponse.json(
      {
        error: "Failed to fetch strategy assets",
        details: process.env.NODE_ENV === "development" ? errorMessage : undefined,
      },
      { status: 500 }
    )
  }
}

