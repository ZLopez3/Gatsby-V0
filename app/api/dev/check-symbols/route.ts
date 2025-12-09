import { type NextRequest, NextResponse } from "next/server"
import { checkAllAssetUniverseSymbols, checkCandidateSymbols } from "@/lib/checkTwelveDataSymbols"
import { ASSET_UNIVERSE } from "@/lib/assetUniverse"

// GET /api/dev/check-symbols - Check which symbols are available on Twelve Data
export async function GET(request: NextRequest) {
  // Guard: Only allow in development
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const checkCandidates = searchParams.get("candidates") === "true"

    if (checkCandidates) {
      // Check some additional candidate symbols that might be available
      const candidates = [
        { symbol: "GOOGL", name: "Alphabet Inc." },
        { symbol: "AMZN", name: "Amazon.com Inc." },
        { symbol: "META", name: "Meta Platforms Inc." },
        { symbol: "VTI", name: "Vanguard Total Stock Market ETF" },
        { symbol: "VOO", name: "Vanguard S&P 500 ETF" },
        { symbol: "ADAUSD", externalSymbol: "ADA/USD", name: "Cardano" },
        { symbol: "XRPUSD", externalSymbol: "XRP/USD", name: "Ripple" },
      ]

      const results = await checkCandidateSymbols(candidates)
      return NextResponse.json({
        ok: true,
        type: "candidates",
        results,
        summary: {
          total: results.length,
          available: results.filter((r) => r.available).length,
          unavailable: results.filter((r) => !r.available).length,
        },
      })
    } else {
      // Check all symbols in Asset Universe
      const results = await checkAllAssetUniverseSymbols()

      // Group results
      const available = results.filter((r) => r.available)
      const unavailable = results.filter((r) => !r.available)

      return NextResponse.json({
        ok: true,
        type: "asset_universe",
        results,
        summary: {
          total: results.length,
          available: available.length,
          unavailable: unavailable.length,
        },
        available: available.map((r) => ({
          symbol: r.internalSymbol,
          externalSymbol: r.symbol,
        })),
        unavailable: unavailable.map((r) => ({
          symbol: r.internalSymbol,
          externalSymbol: r.symbol,
          error: r.error,
        })),
      })
    }
  } catch (error) {
    console.error("[Check Symbols] Error:", error)
    return NextResponse.json(
      {
        ok: false,
        error: "Failed to check symbols",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}

