import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { ASSET_UNIVERSE } from "@/lib/assetUniverse"
import { refreshRecentPricesForUniverse } from "@/lib/realPriceFetcher"

// POST /api/dev/seed-prices - Seed real price data from Twelve Data
export async function POST(request: NextRequest) {
  // Guard: Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const timeframe = (searchParams.get("timeframe") || "1d") as "1d"
    const days = parseInt(searchParams.get("days") || "90", 10)
    const reset = searchParams.get("reset") === "true"

    // Check if Twelve Data API key is available
    const apiKey = process.env.TWELVEDATA_API_KEY
    if (!apiKey) {
      return NextResponse.json({
        ok: false,
        error: "TWELVEDATA_API_KEY not set",
        message: "Please set TWELVEDATA_API_KEY environment variable to fetch real price data.",
      })
    }

    // Determine the set of symbols to seed
    // Seed prices for ALL symbols in the asset universe, not just those in strategy_assets
    // This ensures prices are available when strategies are rebuilt with new assets
    const symbols = ASSET_UNIVERSE.map((asset) => asset.symbol)

    if (symbols.length === 0) {
      return NextResponse.json({
        ok: false,
        error: "No symbols found",
        message: "Asset universe is empty.",
      })
    }

    // If reset=true, delete existing prices for these symbols and timeframe
    if (reset) {
      console.log(
        `[Dev Seed Prices] Resetting prices for ${symbols.length} symbols (timeframe: ${timeframe})...`
      )
      await prisma.price.deleteMany({
        where: {
          symbol: { in: symbols },
          timeframe,
        },
      })
      console.log("[Dev Seed Prices] Reset complete")
    }

    console.log(
      `[Dev Seed Prices] Fetching real price data for ${symbols.length} symbols (timeframe: ${timeframe}, days: ${days})...`
    )

    // Fetch real price data from Twelve Data for each symbol
    const { refreshSymbolPrices } = await import("@/lib/realPriceFetcher")
    const perSymbol: Record<string, number> = {}
    const errors: Record<string, string> = {}
    let totalBarsCreated = 0

    // Get asset info for better logging
    const assetMap = new Map(ASSET_UNIVERSE.map((a) => [a.symbol, a]))

    // Add delay between API calls to respect rate limits (8 seconds for free tier)
    const delayBetweenCalls = 8000; // 8 seconds in milliseconds

    for (let i = 0; i < symbols.length; i++) {
      const symbol = symbols[i]
      
      // Add delay before each call (except the first one)
      if (i > 0) {
        console.log(`[Dev Seed Prices] Waiting ${delayBetweenCalls / 1000}s before next API call...`)
        await new Promise((resolve) => setTimeout(resolve, delayBetweenCalls))
      }
      
      try {
        const asset = assetMap.get(symbol)
        const assetType = asset?.type || "UNKNOWN"
        
        console.log(
          `[Dev Seed Prices] [${i + 1}/${symbols.length}] Processing ${symbol} (${assetType})...`
        )
        
        // Fetch historical prices for this symbol
        const barsInserted = await refreshSymbolPrices(
          symbol,
          apiKey,
          days,
          timeframe
        )
        
        const count = await prisma.price.count({
          where: {
            symbol,
            timeframe,
          },
        })
        perSymbol[symbol] = count
        totalBarsCreated += barsInserted
        
        if (barsInserted > 0) {
          console.log(
            `[Dev Seed Prices] ✓ Successfully fetched ${barsInserted} bars for ${symbol} (${assetType}, total in DB: ${count})`
          )
        } else {
          // Provide more specific error message for crypto
          const errorMsg = assetType === "CRYPTO" 
            ? "No bars inserted - Crypto time series may require a paid Twelve Data plan (check API logs for details)"
            : "No bars inserted (check API response or rate limits)"
          
          console.warn(
            `[Dev Seed Prices] ⚠ No bars inserted for ${symbol} (${assetType}) - ${errorMsg}`
          )
          errors[symbol] = errorMsg
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error)
        console.error(`[Dev Seed Prices] ✗ Error fetching prices for ${symbol}:`, errorMsg)
        perSymbol[symbol] = 0
        errors[symbol] = errorMsg
      }
    }

    const successCount = Object.values(perSymbol).filter((count) => count > 0).length
    const errorCount = Object.keys(errors).length
    
    console.log(
      `[Dev Seed Prices] Completed: ${totalBarsCreated} total bars inserted for ${symbols.length} symbols (${successCount} succeeded, ${errorCount} failed)`
    )

    if (errorCount > 0) {
      console.log(`[Dev Seed Prices] Errors by symbol:`, errors)
    }

    return NextResponse.json({
      ok: true,
      symbols,
      timeframe,
      days,
      totalBarsCreated,
      perSymbol,
      errors: errorCount > 0 ? errors : undefined,
      successCount,
      errorCount,
      skipped: false,
      message: `Fetched price data for ${successCount}/${symbols.length} symbols (${totalBarsCreated} total bars inserted)`,
    })
  } catch (error) {
    console.error("[Dev Seed Prices] Error:", error)
    return NextResponse.json(
      {
        ok: false,
        error: "Failed to seed prices",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}

