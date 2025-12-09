import { prisma } from "@/lib/prisma";
import { Price } from "@prisma/client";
import { subDays } from "date-fns";

/**
 * NAV (Net Asset Value) time series point
 */
export interface NAVPoint {
  date: Date;
  nav: number; // NAV value (starts at 1.0)
}

/**
 * Strategy NAV calculation result
 */
export interface StrategyNAVResult {
  currentNAV: number; // Latest NAV (1.0 + cumulative return)
  navTimeSeries: NAVPoint[]; // Historical NAV points
  latestSnapshotDate: Date | null;
}

/**
 * Compute strategy NAV time series from price data
 * Returns NAV starting at 1.0 and evolving based on asset price movements
 */
export async function computeStrategyNAV(
  strategyId: string,
  windowDays: number = 30
): Promise<StrategyNAVResult | null> {
  try {
    // Fetch strategy with assets
    const strategy = await prisma.strategy.findUnique({
      where: { id: strategyId },
      select: {
        id: true,
        capitalAtRisk: true,
      },
    });

    if (!strategy) {
      return null;
    }

    // Fetch strategy assets
    const strategyAssets = await prisma.strategyAsset.findMany({
      where: { strategyId },
      select: {
        symbol: true,
        allocation: true,
      },
    });

    if (strategyAssets.length === 0) {
      // No assets, NAV stays at 1.0
      return {
        currentNAV: 1.0,
        navTimeSeries: [{ date: new Date(), nav: 1.0 }],
        latestSnapshotDate: null,
      };
    }

    // Normalize allocations
    const totalAllocation = strategyAssets.reduce(
      (sum, sa) => sum + sa.allocation,
      0
    );
    const allocations: Record<string, number> = {};
    for (const sa of strategyAssets) {
      allocations[sa.symbol] =
        totalAllocation > 0 ? sa.allocation / totalAllocation : 0;
    }

    // Get symbols
    const symbols = strategyAssets.map((sa) => sa.symbol);

    // Fetch prices for these symbols
    const since = subDays(new Date(), windowDays);
    const prices = await prisma.price.findMany({
      where: {
        symbol: { in: symbols },
        timeframe: "1d",
        timestamp: { gte: since },
      },
      orderBy: { timestamp: "asc" },
    });

    if (prices.length === 0) {
      // No price data, NAV stays at 1.0
      return {
        currentNAV: 1.0,
        navTimeSeries: [{ date: new Date(), nav: 1.0 }],
        latestSnapshotDate: null,
      };
    }

    // Group prices by symbol
    const priceSeriesBySymbol: Record<string, Price[]> = {};
    for (const price of prices) {
      if (!priceSeriesBySymbol[price.symbol]) {
        priceSeriesBySymbol[price.symbol] = [];
      }
      priceSeriesBySymbol[price.symbol].push(price);
    }

    // Build unified timeline
    const allTimestamps = new Set<number>();
    for (const priceList of Object.values(priceSeriesBySymbol)) {
      for (const price of priceList) {
        allTimestamps.add(price.timestamp.getTime());
      }
    }

    if (allTimestamps.size < 2) {
      return {
        currentNAV: 1.0,
        navTimeSeries: [{ date: new Date(), nav: 1.0 }],
        latestSnapshotDate: null,
      };
    }

    const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => a - b);

    // Sort prices by timestamp for each symbol
    for (const symbol in priceSeriesBySymbol) {
      priceSeriesBySymbol[symbol].sort(
        (a, b) => a.timestamp.getTime() - b.timestamp.getTime()
      );
    }

    // Build price map for quick lookup
    const priceMap = new Map<string, Map<number, number>>();
    for (const symbol in priceSeriesBySymbol) {
      const symbolMap = new Map<number, number>();
      for (const price of priceSeriesBySymbol[symbol]) {
        symbolMap.set(price.timestamp.getTime(), price.close);
      }
      priceMap.set(symbol, symbolMap);
    }

    // Calculate NAV time series
    const navTimeSeries: NAVPoint[] = [];
    let currentNAV = 1.0;

    // Add initial NAV point
    navTimeSeries.push({
      date: new Date(sortedTimestamps[0]),
      nav: 1.0,
    });

    // Calculate daily returns and compound NAV
    for (let i = 1; i < sortedTimestamps.length; i++) {
      const t = sortedTimestamps[i];
      const tPrev = sortedTimestamps[i - 1];
      const daysDiff = (t - tPrev) / (1000 * 60 * 60 * 24);

      // Only calculate if consecutive (within 2 days)
      if (daysDiff <= 2 && daysDiff > 0) {
        let portfolioReturn = 0;
        let hasData = false;

        // Calculate weighted portfolio return for this day
        for (const [symbol, weight] of Object.entries(allocations)) {
          const symbolPriceMap = priceMap.get(symbol);
          if (!symbolPriceMap) continue;

          const priceToday = symbolPriceMap.get(t);
          const priceYesterday = symbolPriceMap.get(tPrev);

          if (priceToday && priceYesterday && priceYesterday > 0) {
            const dailyReturn = (priceToday / priceYesterday) - 1;
            // Sanity check for extreme returns
            if (dailyReturn > 10 || dailyReturn < -0.9) {
              console.warn(
                `[Strategy NAV] Extreme return for ${symbol}: ${(dailyReturn * 100).toFixed(2)}%`
              );
              continue;
            }
            portfolioReturn += weight * dailyReturn;
            hasData = true;
          }
        }

        if (hasData) {
          // Compound NAV: NAV(t) = NAV(t-1) * (1 + return)
          currentNAV = currentNAV * (1 + portfolioReturn);
          navTimeSeries.push({
            date: new Date(t),
            nav: currentNAV,
          });
        }
      }
    }

    const latestSnapshotDate =
      navTimeSeries.length > 0
        ? navTimeSeries[navTimeSeries.length - 1].date
        : null;

    return {
      currentNAV: navTimeSeries.length > 0
        ? navTimeSeries[navTimeSeries.length - 1].nav
        : 1.0,
      navTimeSeries,
      latestSnapshotDate,
    };
  } catch (error) {
    console.error(`[Strategy NAV] Error computing NAV for strategy ${strategyId}:`, error);
    return null;
  }
}

/**
 * Ensure strategy has recent performance snapshots
 * If missing or too old, compute and store them
 */
export async function ensureStrategyPerformanceSnapshots(
  strategyId: string,
  windowDays: number = 30
): Promise<boolean> {
  try {
    // Check if strategy has recent snapshots
    const since = subDays(new Date(), windowDays);
    const recentSnapshot = await prisma.strategyPerformanceSnapshot.findFirst({
      where: {
        strategyId,
        windowEnd: { gte: since },
      },
      orderBy: { windowEnd: "desc" },
    });

    // If we have a recent snapshot, we're good
    if (recentSnapshot) {
      return true;
    }

    // No recent snapshot - compute one
    const strategy = await prisma.strategy.findUnique({
      where: { id: strategyId },
      select: {
        id: true,
        name: true,
      },
    });

    if (!strategy) {
      return false;
    }

    // Fetch strategy assets
    const strategyAssets = await prisma.strategyAsset.findMany({
      where: { strategyId },
      select: {
        symbol: true,
        allocation: true,
      },
    });

    if (strategyAssets.length === 0) {
      return false;
    }

    // Normalize allocations
    const totalAllocation = strategyAssets.reduce(
      (sum, sa) => sum + sa.allocation,
      0
    );
    const allocations: Record<string, number> = {};
    for (const sa of strategyAssets) {
      allocations[sa.symbol] =
        totalAllocation > 0 ? sa.allocation / totalAllocation : 0;
    }

    // Get symbols
    const symbols = strategyAssets.map((sa) => sa.symbol);

    // Fetch prices
    const prices = await prisma.price.findMany({
      where: {
        symbol: { in: symbols },
        timeframe: "1d",
        timestamp: { gte: since },
      },
      orderBy: { timestamp: "asc" },
    });

    if (prices.length < 5) {
      return false; // Not enough price data
    }

    // Group by symbol
    const priceSeriesBySymbol: Record<string, Price[]> = {};
    for (const price of prices) {
      if (!priceSeriesBySymbol[price.symbol]) {
        priceSeriesBySymbol[price.symbol] = [];
      }
      priceSeriesBySymbol[price.symbol].push(price);
    }

    // Use the performance engine to compute metrics
    const { computePortfolioMetricsFromPrices } = await import("./performanceEngine");

    // Compute metrics using the performance engine
    const metrics = computePortfolioMetricsFromPrices(
      priceSeriesBySymbol,
      allocations,
      windowDays
    );

    if (!metrics) {
      return false;
    }

    // Create snapshot
    await prisma.strategyPerformanceSnapshot.create({
      data: {
        strategyId,
        windowStart: metrics.windowStart,
        windowEnd: metrics.windowEnd,
        netReturn: metrics.netReturn,
        volatility: metrics.volatility,
        maxDrawdown: metrics.maxDrawdown,
        winRate: metrics.winRate,
        tradesCount: metrics.tradesCount,
        riskAdjustedScore: metrics.riskAdjustedScore,
      },
    });

    console.log(
      `[Strategy NAV] Created performance snapshot for strategy ${strategyId}`
    );
    return true;
  } catch (error) {
    console.error(
      `[Strategy NAV] Error ensuring snapshots for strategy ${strategyId}:`,
      error
    );
    return false;
  }
}

