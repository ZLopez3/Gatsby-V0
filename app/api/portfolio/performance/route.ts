import { type NextRequest, NextResponse } from "next/server"
import sql from "@/lib/db"
import { prisma } from "@/lib/prisma"
import { requireCurrentUser } from "@/lib/auth"

// GET /api/portfolio/performance - Get aggregated portfolio performance
// Calculates values from actual asset prices, not snapshots
export async function GET(request: NextRequest) {
  try {
    // Get current authenticated user
    const user = await requireCurrentUser()

    // Get all active strategies for the user with capital_at_risk
    const strategies = await sql`
      SELECT id, name, created_at, capital_at_risk 
      FROM strategies 
      WHERE user_id = ${user.id} AND is_active = true
      ORDER BY created_at ASC
    `

    if (strategies.length === 0) {
      // Return empty portfolio data
      return NextResponse.json({
        currentValue: 0,
        change: 0,
        changeAmount: 0,
        inceptionYear: new Date().getFullYear(),
        overallROI: 0,
        oneYearRange: { min: 0, max: 0 },
        periodPerformance: {
          "1M": { change: 0, aarg: 0 },
          "3M": { change: 0, aarg: 0 },
        },
        chartData: [],
        lastUpdated: null,
      })
    }

    // Calculate aggregate initial value (sum of all capital_at_risk)
    let aggregateInitialValue = 0
    for (const strategy of strategies) {
      aggregateInitialValue += strategy.capital_at_risk ?? 0
    }

    // Get all strategy assets
    const strategyAssetsData = await sql`
      SELECT 
        sa.strategy_id,
        sa.symbol,
        sa.allocation,
        s.capital_at_risk
      FROM strategy_assets sa
      JOIN strategies s ON s.id = sa.strategy_id
      WHERE s.user_id = ${user.id} AND s.is_active = true
    `

    // Group assets by strategy
    const strategyAssets = new Map<string, Array<{ symbol: string; allocation: number; capitalAtRisk: number }>>()
    for (const row of strategyAssetsData) {
      const strategyId = row.strategy_id
      if (!strategyAssets.has(strategyId)) {
        strategyAssets.set(strategyId, [])
      }
      strategyAssets.get(strategyId)!.push({
        symbol: row.symbol,
        allocation: row.allocation,
        capitalAtRisk: row.capital_at_risk ?? 0,
      })
    }

    // Get oldest strategy for inception year
    const oldestStrategy = strategies[0]
    const inceptionYear = oldestStrategy
      ? new Date(oldestStrategy.created_at).getFullYear()
      : new Date().getFullYear()

    // Determine date range: from oldest strategy creation to now
    const startDate = oldestStrategy
      ? new Date(oldestStrategy.created_at)
      : new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) // Default to 1 year ago
    const endDate = new Date()

    // Get all unique symbols across all strategies
    const allSymbols = new Set<string>()
    for (const assets of strategyAssets.values()) {
      for (const asset of assets) {
        allSymbols.add(asset.symbol)
      }
    }

    // Fetch price data for all symbols
    const prices = await prisma.price.findMany({
      where: {
        symbol: { in: Array.from(allSymbols) },
        timeframe: "1d",
        timestamp: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: {
        timestamp: "asc",
      },
      select: {
        symbol: true,
        timestamp: true,
        close: true,
      },
    })

    // Group prices by symbol and sort by timestamp
    const pricesBySymbol = new Map<string, Array<{ timestamp: Date; close: number }>>()
    for (const price of prices) {
      if (!pricesBySymbol.has(price.symbol)) {
        pricesBySymbol.set(price.symbol, [])
      }
      pricesBySymbol.get(price.symbol)!.push({
        timestamp: price.timestamp,
        close: price.close,
      })
    }
    
    // Sort prices by timestamp for each symbol
    for (const [symbol, priceList] of pricesBySymbol.entries()) {
      priceList.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
    }
    
    // Debug: log price data availability
    // Get timestamps for debug logging
    const debugTimestamps = new Set<number>()
    for (const priceList of pricesBySymbol.values()) {
      for (const price of priceList) {
        debugTimestamps.add(price.timestamp.getTime())
      }
    }
    const sortedDebugTimestamps = Array.from(debugTimestamps).sort((a, b) => a - b)
    
    console.log("[Portfolio Performance] Price data summary:", {
      totalPrices: prices.length,
      symbolsWithPrices: Array.from(pricesBySymbol.keys()),
      pricesPerSymbol: Object.fromEntries(
        Array.from(pricesBySymbol.entries()).map(([sym, prices]) => [sym, prices.length])
      ),
      dateRange: sortedDebugTimestamps.length > 0 ? {
        start: new Date(sortedDebugTimestamps[0]).toISOString(),
        end: new Date(sortedDebugTimestamps[sortedDebugTimestamps.length - 1]).toISOString(),
        totalTimestamps: sortedDebugTimestamps.length,
      } : null,
    })

    // Calculate each strategy's cumulative returns separately (like strategy detail page)
    // Then combine them for the aggregate portfolio value
    const strategyCumulativeReturns = new Map<string, number>()
    const strategyValueHistory = new Map<string, Array<{ timestamp: number; value: number }>>()
    
    // Initialize
    for (const strategy of strategies) {
      strategyCumulativeReturns.set(strategy.id, 0)
      strategyValueHistory.set(strategy.id, [])
    }

    // For each strategy, calculate its returns over time
    for (const strategy of strategies) {
      const strategyId = strategy.id
      const capitalAtRisk = strategy.capital_at_risk ?? 0
      const assets = strategyAssets.get(strategyId) || []

      if (assets.length === 0) {
        // No assets, value stays at capital_at_risk
        strategyValueHistory.get(strategyId)!.push({
          timestamp: startDate.getTime(),
          value: capitalAtRisk,
        })
        continue
      }

      const totalAllocation = assets.reduce((sum, a) => sum + a.allocation, 0)
      if (totalAllocation === 0) {
        strategyValueHistory.get(strategyId)!.push({
          timestamp: startDate.getTime(),
          value: capitalAtRisk,
        })
        continue
      }

      // Build unified timeline from this strategy's asset prices
      const strategyTimestamps = new Set<number>()
      for (const asset of assets) {
        const symbolPrices = pricesBySymbol.get(asset.symbol) || []
        for (const price of symbolPrices) {
          strategyTimestamps.add(price.timestamp.getTime())
        }
      }
      const sortedStrategyTimestamps = Array.from(strategyTimestamps).sort((a, b) => a - b)

      if (sortedStrategyTimestamps.length === 0) {
        // No price data, use capital_at_risk
        strategyValueHistory.get(strategyId)!.push({
          timestamp: startDate.getTime(),
          value: capitalAtRisk,
        })
        continue
      }

      // Calculate cumulative returns for this strategy (same logic as strategy detail page)
      let cumulativeReturn = 0
      const allocations: Record<string, number> = {}
      for (const asset of assets) {
        allocations[asset.symbol] = asset.allocation / totalAllocation
      }

      // Add initial value
      strategyValueHistory.get(strategyId)!.push({
        timestamp: sortedStrategyTimestamps[0],
        value: capitalAtRisk,
      })

      // Calculate returns for each day
      for (let i = 1; i < sortedStrategyTimestamps.length; i++) {
        const t = sortedStrategyTimestamps[i]
        const tPrev = sortedStrategyTimestamps[i - 1]
        const daysDiff = (t - tPrev) / (1000 * 60 * 60 * 24)

        // Only calculate if consecutive (within 2 days)
        if (daysDiff <= 2) {
          let portfolioReturn = 0
          let hasData = false

          // Calculate weighted portfolio return for this day
          for (const [symbol, weight] of Object.entries(allocations)) {
            const prices = pricesBySymbol.get(symbol) || []
            if (!prices || prices.length < 2) continue

            const priceToday = prices.find((p) => 
              Math.abs(p.timestamp.getTime() - t) < 12 * 60 * 60 * 1000
            )
            const priceYesterday = prices.find((p) => 
              Math.abs(p.timestamp.getTime() - tPrev) < 12 * 60 * 60 * 1000
            )

            if (priceToday && priceYesterday && priceYesterday.close > 0) {
              const dailyReturn = (priceToday.close / priceYesterday.close) - 1
              // Sanity check
              if (dailyReturn > 10 || dailyReturn < -0.9) {
                console.warn(`[Portfolio Performance] Extreme return for ${symbol}: ${(dailyReturn * 100).toFixed(2)}%`)
                continue
              }
              portfolioReturn += weight * dailyReturn
              hasData = true
            }
          }

          if (hasData) {
            // Compound the cumulative return (same as strategy detail page)
            cumulativeReturn = (1 + cumulativeReturn) * (1 + portfolioReturn) - 1
            const strategyValue = capitalAtRisk * (1 + cumulativeReturn)
            strategyValueHistory.get(strategyId)!.push({
              timestamp: t,
              value: strategyValue,
            })
          }
        }
      }

      // Store final cumulative return
      strategyCumulativeReturns.set(strategyId, cumulativeReturn)
    }

    // Combine all strategy timelines into aggregate portfolio timeline
    const allTimestamps = new Set<number>()
    for (const history of strategyValueHistory.values()) {
      for (const point of history) {
        allTimestamps.add(point.timestamp)
      }
    }
    const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => a - b)

    // Build chart data by summing strategy values at each timestamp
    const chartData: Array<{ date: string; value: number }> = []
    let latestTimestamp: Date | null = null

    for (const timestamp of sortedTimestamps) {
      const date = new Date(timestamp)
      let aggregateValueAtDate = 0

      // Sum all strategy values at this timestamp
      for (const strategy of strategies) {
        const strategyId = strategy.id
        const history = strategyValueHistory.get(strategyId) || []
        
        // Find the most recent value for this strategy up to this timestamp
        let strategyValue = strategy.capital_at_risk ?? 0
        for (let i = history.length - 1; i >= 0; i--) {
          if (history[i].timestamp <= timestamp) {
            strategyValue = history[i].value
            break
          }
        }
        
        aggregateValueAtDate += strategyValue
      }

      // Format date for chart
      const dateFormatted = date.toLocaleDateString("en-US", {
        month: "short",
        year: "2-digit",
      })

      // Only add if date is different from last entry
      if (chartData.length === 0 || chartData[chartData.length - 1].date !== dateFormatted) {
        chartData.push({
          date: dateFormatted,
          value: Math.round(aggregateValueAtDate),
        })
      } else {
        // Update last entry with latest value
        chartData[chartData.length - 1].value = Math.round(aggregateValueAtDate)
      }

      latestTimestamp = date
    }

    // If no chart data, add initial point
    if (chartData.length === 0 && aggregateInitialValue > 0) {
      const now = new Date()
      chartData.push({
        date: now.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
        value: Math.round(aggregateInitialValue),
      })
      latestTimestamp = now
    }

    // Calculate current value directly from latest cumulative returns (most accurate)
    // This sums up each strategy's current value based on their cumulative returns
    let finalCurrentValue = 0
    const strategyCurrentValues: Array<{ id: string; name: string; capitalAtRisk: number; cumulativeReturn: number; currentValue: number }> = []
    
    for (const strategy of strategies) {
      const strategyId = strategy.id
      const capitalAtRisk = strategy.capital_at_risk ?? 0
      const assets = strategyAssets.get(strategyId) || []

      if (assets.length === 0) {
        finalCurrentValue += capitalAtRisk
        strategyCurrentValues.push({
          id: strategyId,
          name: strategy.name,
          capitalAtRisk,
          cumulativeReturn: 0,
          currentValue: capitalAtRisk,
        })
        continue
      }

      const totalAllocation = assets.reduce((sum, a) => sum + a.allocation, 0)
      if (totalAllocation === 0) {
        finalCurrentValue += capitalAtRisk
        strategyCurrentValues.push({
          id: strategyId,
          name: strategy.name,
          capitalAtRisk,
          cumulativeReturn: 0,
          currentValue: capitalAtRisk,
        })
        continue
      }

      // Get the latest cumulative return for this strategy (after processing all timestamps)
      const cumulativeReturn = strategyCumulativeReturns.get(strategyId) || 0
      const strategyCurrentValue = capitalAtRisk * (1 + cumulativeReturn)
      finalCurrentValue += strategyCurrentValue
      
      strategyCurrentValues.push({
        id: strategyId,
        name: strategy.name,
        capitalAtRisk,
        cumulativeReturn,
        currentValue: strategyCurrentValue,
      })
    }

    // Debug logging
    console.log("[Portfolio Performance] Final calculation:", {
      strategiesCount: strategies.length,
      aggregateInitialValue,
      finalCurrentValue,
      chartDataLength: chartData.length,
      chartLastValue: chartData.length > 0 ? chartData[chartData.length - 1].value : null,
      strategyValues: strategyCurrentValues,
      sumCheck: strategyCurrentValues.reduce((sum, s) => sum + s.currentValue, 0),
    })

    // Calculate overall change
    const overallChange = aggregateInitialValue > 0 
      ? (finalCurrentValue - aggregateInitialValue) / aggregateInitialValue 
      : 0

    // Calculate period performance (1M, 3M)
    const lastValue = chartData.length > 0 ? chartData[chartData.length - 1].value : aggregateInitialValue
    const oneMonthAgo = new Date()
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1)
    const threeMonthsAgo = new Date()
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3)

    // Find closest chart data points to 1M and 3M ago
    let oneMonthAgoValue = aggregateInitialValue
    let threeMonthsAgoValue = aggregateInitialValue
    
    for (let i = chartData.length - 1; i >= 0; i--) {
      const chartDate = new Date(chartData[i].date)
      if (chartDate <= oneMonthAgo && oneMonthAgoValue === aggregateInitialValue) {
        oneMonthAgoValue = chartData[i].value
      }
      if (chartDate <= threeMonthsAgo && threeMonthsAgoValue === aggregateInitialValue) {
        threeMonthsAgoValue = chartData[i].value
        break
      }
    }

    const oneMonthChange = oneMonthAgoValue > 0 ? (lastValue - oneMonthAgoValue) / oneMonthAgoValue : 0
    const threeMonthChange = threeMonthsAgoValue > 0 ? (lastValue - threeMonthsAgoValue) / threeMonthsAgoValue : 0

    // Calculate 1Y range
    const oneYearAgo = new Date()
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1)
    const oneYearData = chartData.filter(d => {
      const chartDate = new Date(d.date)
      return chartDate >= oneYearAgo
    })
    const oneYearValues = oneYearData.map(d => d.value)
    const oneYearMin = oneYearValues.length > 0 ? Math.min(...oneYearValues) : 0
    const oneYearMax = oneYearValues.length > 0 ? Math.max(...oneYearValues) : finalCurrentValue

    // Calculate overall ROI (average return per period)
    let totalReturn = 0
    if (chartData.length > 1) {
      for (let i = 1; i < chartData.length; i++) {
        const prevValue = chartData[i - 1].value
        const currValue = chartData[i].value
        if (prevValue > 0) {
          totalReturn += (currValue - prevValue) / prevValue
        }
      }
    }
    const overallROI = chartData.length > 1 ? totalReturn / (chartData.length - 1) : 0

    return NextResponse.json({
      currentValue: finalCurrentValue,
      change: overallChange,
      changeAmount: Math.round(finalCurrentValue - aggregateInitialValue),
      inceptionYear,
      overallROI,
      oneYearRange: {
        min: oneYearMin,
        max: oneYearMax,
      },
      periodPerformance: {
        "1M": {
          change: oneMonthChange,
          aarg: oneMonthChange * 12, // Annualized (approximate)
        },
        "3M": {
          change: threeMonthChange,
          aarg: threeMonthChange * 4, // Annualized (approximate)
        },
      },
      chartData: chartData.length > 0 ? chartData : [],
      lastUpdated: latestTimestamp ? latestTimestamp.toISOString() : null,
    })
  } catch (error) {
    console.error("Error fetching portfolio performance:", error)
    
    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    return NextResponse.json({ error: "Failed to fetch portfolio performance" }, { status: 500 })
  }
}
