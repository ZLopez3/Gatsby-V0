import { type NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { ASSET_UNIVERSE } from "@/lib/assetUniverse"
import { ensureFreshPricesForSymbols } from "@/lib/realPriceFetcher"

/**
 * Map legacy crypto symbols to new internal symbols
 * Handles both old format ("BTC") and new format ("BTCUSD")
 */
function normalizeSymbol(symbol: string): string {
  const symbolUpper = symbol.toUpperCase()
  
  // Legacy crypto symbol mappings
  const legacyCryptoMap: Record<string, string> = {
    "BTC": "BTCUSD",
    "ETH": "ETHUSD",
    "SOL": "SOLUSD",
    "DOGE": "DOGEUSD",
  }
  
  // If it's a legacy symbol, map it to the new format
  if (legacyCryptoMap[symbolUpper]) {
    return legacyCryptoMap[symbolUpper]
  }
  
  // Otherwise, check if it exists in asset universe (new format)
  const asset = ASSET_UNIVERSE.find((a) => a.symbol === symbolUpper)
  if (asset) {
    return asset.symbol
  }
  
  // Default: return uppercase version
  return symbolUpper
}

// GET /api/prices/:symbol - Get prices for a symbol within a date range
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ symbol: string }> }
) {
  try {
    const { symbol } = await params
    const { searchParams } = new URL(request.url)
    const timeframe = searchParams.get("timeframe") || "1d"
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "startDate and endDate query parameters are required" },
        { status: 400 }
      )
    }

    // Normalize symbol to handle legacy formats
    const normalizedSymbol = normalizeSymbol(symbol)
    
    console.log(`[Prices API] Symbol mapping: ${symbol} -> ${normalizedSymbol}`)

    // Check if we have prices for this symbol in the date range
    let prices = await prisma.price.findMany({
      where: {
        symbol: normalizedSymbol,
        timeframe,
        timestamp: {
          gte: new Date(startDate),
          lte: new Date(endDate),
        },
      },
      orderBy: {
        timestamp: "asc",
      },
      select: {
        timestamp: true,
        close: true,
      },
    })

    // If no prices found, try to fetch them (especially important for SPX which might not be in strategy assets)
    if (prices.length === 0) {
      console.log(`[Prices API] No prices found for ${normalizedSymbol}, attempting to fetch...`)
      try {
        // Ensure we have daily prices for this symbol
        await ensureFreshPricesForSymbols([normalizedSymbol], {
          maxAgeMinutes: 60 * 24, // Allow up to 24 hours old for daily data
          timeframe: timeframe === "1d" ? "1d" : "1min",
        })
        
        // Try fetching again
        prices = await prisma.price.findMany({
          where: {
            symbol: normalizedSymbol,
            timeframe,
            timestamp: {
              gte: new Date(startDate),
              lte: new Date(endDate),
            },
          },
          orderBy: {
            timestamp: "asc",
          },
          select: {
            timestamp: true,
            close: true,
          },
        })
        console.log(`[Prices API] After fetch attempt, found ${prices.length} prices for ${normalizedSymbol}`)
      } catch (fetchError) {
        console.error(`[Prices API] Error fetching prices for ${normalizedSymbol}:`, fetchError)
        // Continue with empty array if fetch fails
      }
    }

    return NextResponse.json({ prices })
  } catch (error) {
    console.error("Error fetching prices:", error)
    return NextResponse.json(
      { error: "Failed to fetch prices" },
      { status: 500 }
    )
  }
}


