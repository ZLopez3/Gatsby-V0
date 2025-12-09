import { prisma } from "@/lib/prisma";

/**
 * Calculate strategy current value using price-based cumulative returns
 * This matches the exact calculation used on the strategy detail page
 * 
 * @param strategyId - The strategy ID
 * @returns Current value and net return, or null if calculation fails
 */
export async function calculateStrategyCurrentValueFromPrices(
  strategyId: string
): Promise<{ currentValue: number; netReturn: number } | null> {
  try {
    // Get strategy with capitalAtRisk
    const strategy = await prisma.strategy.findUnique({
      where: { id: strategyId },
    });

    if (!strategy) {
      return null;
    }

    // CRITICAL: Match strategy detail page fallback exactly
    // Strategy detail page uses: strategy?.capital_at_risk ?? 23000
    const capitalAtRisk = (strategy as any).capitalAtRisk ?? 23000;

    // Get strategy assets
    const assets = await (prisma as any).strategyAsset.findMany({
      where: { strategyId },
      select: {
        symbol: true,
        allocation: true,
      },
    });

    if (assets.length === 0) {
      return { currentValue: capitalAtRisk, netReturn: 0 };
    }

    // Normalize allocations
    const totalAllocation = assets.reduce((sum: number, a: { allocation: number }) => sum + a.allocation, 0);
    const allocations: Record<string, number> = {};
    for (const asset of assets) {
      allocations[asset.symbol] =
        totalAllocation > 0 ? asset.allocation / totalAllocation : 0;
    }

    // Get performance snapshots to determine date range (same as strategy detail page)
    const snapshots = await prisma.strategyPerformanceSnapshot.findMany({
      where: { strategyId },
      select: {
        windowStart: true,
        windowEnd: true,
      },
    });

    if (snapshots.length === 0) {
      return { currentValue: capitalAtRisk, netReturn: 0 };
    }

    // Use the EXACT same date range logic as strategy detail page
    // Frontend code (line 204-208):
    //   const sortedPerf = [...performanceData].sort((a, b) => 
    //     new Date(a.window_end).getTime() - new Date(b.window_end).getTime()
    //   )
    //   const startDate = new Date(sortedPerf[0].window_start)
    //   const endDate = new Date(sortedPerf[sortedPerf.length - 1].window_end)
    const sortedPerf = [...snapshots].sort((a, b) => 
      a.windowEnd.getTime() - b.windowEnd.getTime()
    );
    const startDate = sortedPerf[0].windowStart;
    // Frontend uses: new Date(sortedPerf[sortedPerf.length - 1].window_end)
    // This creates a NEW Date object, which might have different behavior
    // But we should use the exact same value
    const endDate = new Date(sortedPerf[sortedPerf.length - 1].windowEnd);

    // Fetch prices for all strategy assets
    // Frontend uses: fetch(`/api/prices/${symbol}?timeframe=1d&startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`)
    // We need to use the EXACT same query to get the same prices
    const symbols = assets.map((a: { symbol: string }) => a.symbol);
    
    // Use the same query as the API endpoint to ensure we get the same prices
    // The API endpoint uses: lte: new Date(endDate), so we need to match that exactly
    const prices = await (prisma as any).price.findMany({
      where: {
        symbol: { in: symbols },
        timeframe: "1d",
        timestamp: {
          gte: startDate,
          lte: endDate, // This should match the API endpoint's lte: new Date(endDate)
        },
      },
      orderBy: { timestamp: "asc" },
      select: {
        symbol: true,
        timestamp: true,
        close: true,
      },
    });

    if (prices.length === 0) {
      return { currentValue: capitalAtRisk, netReturn: 0 };
    }

    // Group prices by symbol
    const priceMap = new Map<
      string,
      Array<{ timestamp: Date; close: number }>
    >();
    for (const price of prices) {
      if (!priceMap.has(price.symbol)) {
        priceMap.set(price.symbol, []);
      }
      priceMap.get(price.symbol)!.push({
        timestamp: price.timestamp,
        close: price.close,
      });
    }

    // Build unified timeline
    const allTimestamps = new Set<number>();
    for (const priceList of priceMap.values()) {
      for (const price of priceList) {
        allTimestamps.add(price.timestamp.getTime());
      }
    }

    const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => a - b);

    if (sortedTimestamps.length < 2) {
      return { currentValue: capitalAtRisk, netReturn: 0 };
    }

    // Calculate cumulative return using same logic as strategy detail page
    let portfolioCumulativeReturn = 0;

    for (let i = 1; i < sortedTimestamps.length; i++) {
      const t = sortedTimestamps[i];
      const tPrev = sortedTimestamps[i - 1];
      const daysDiff = (t - tPrev) / (1000 * 60 * 60 * 24);

      // Only calculate if consecutive (within 2 days)
      // Frontend uses: if (daysDiff <= 2) - no explicit > 0 check needed since t > tPrev
      if (daysDiff <= 2) {
        let portfolioReturn = 0;
        let hasData = false;

        // Calculate weighted portfolio return for this day
        for (const [symbol, weight] of Object.entries(allocations)) {
          const symbolPrices = priceMap.get(symbol);
          if (!symbolPrices || symbolPrices.length < 2) continue;

          // Find prices at current and previous timestamps (within 12 hours)
          // EXACT same logic as strategy detail page (line 266-267)
          // Frontend uses: new Date(p.timestamp) because API returns string timestamps
          // Backend uses: p.timestamp directly because Prisma returns Date objects
          const priceToday = symbolPrices.find(
            (p) => Math.abs(p.timestamp.getTime() - t) < 12 * 60 * 60 * 1000
          );
          const priceYesterday = symbolPrices.find(
            (p) =>
              Math.abs(p.timestamp.getTime() - tPrev) < 12 * 60 * 60 * 1000
          );

          // EXACT same check as strategy detail page (line 269)
          if (priceToday && priceYesterday) {
            const dailyReturn = priceToday.close / priceYesterday.close - 1;
            // Sanity check for extreme returns (line 272-275)
            if (dailyReturn > 10 || dailyReturn < -0.9) {
              continue;
            }
            portfolioReturn += weight * dailyReturn;
            hasData = true;
          }
        }

        if (hasData) {
          // Compound cumulative return (same as strategy detail page)
          portfolioCumulativeReturn =
            (1 + portfolioCumulativeReturn) * (1 + portfolioReturn) - 1;
        }
      }
    }

    // Calculate current value: capitalAtRisk * (1 + cumulativeReturn)
    // Match strategy detail page exactly: baseValue * (1 + latestStrategyReturn)
    const currentValue = capitalAtRisk * (1 + portfolioCumulativeReturn);

    // Log first and last prices for each symbol to debug
    const priceDebug: Record<string, { first: string; last: string; count: number; firstPrice: number; lastPrice: number }> = {};
    for (const [symbol, priceList] of priceMap.entries()) {
      if (priceList.length > 0) {
        priceDebug[symbol] = {
          first: priceList[0].timestamp.toISOString(),
          last: priceList[priceList.length - 1].timestamp.toISOString(),
          count: priceList.length,
          firstPrice: priceList[0].close,
          lastPrice: priceList[priceList.length - 1].close,
        };
      }
    }

    // Log the exact calculation for debugging
    console.log(`[Strategy Current Value] Strategy ${strategyId}:`, {
      capitalAtRisk,
      portfolioCumulativeReturn: portfolioCumulativeReturn,
      portfolioCumulativeReturnPercent: (portfolioCumulativeReturn * 100).toFixed(2) + '%',
      currentValue: currentValue,
      currentValueFormatted: `$${currentValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      calculation: `$${capitalAtRisk} * (1 + ${portfolioCumulativeReturn.toFixed(6)}) = $${currentValue.toFixed(2)}`,
      priceDataPoints: prices.length,
      priceDebug,
      dateRange: {
        start: startDate.toISOString(),
        end: endDate.toISOString(),
      },
      symbols: symbols,
      allocations: allocations,
      sortedTimestampsCount: sortedTimestamps.length,
    });

    return {
      currentValue,
      netReturn: portfolioCumulativeReturn,
    };
  } catch (error) {
    console.error(
      `[Strategy Current Value] Error calculating for strategy ${strategyId}:`,
      error
    );
    return null;
  }
}

