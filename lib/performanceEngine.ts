import { prisma } from "@/lib/prisma";
import { Price, StrategyAsset } from "@prisma/client";
import { subDays, startOfDay } from "date-fns";

export interface PortfolioMetrics {
  windowStart: Date;
  windowEnd: Date;
  netReturn: number;
  volatility: number;
  maxDrawdown: number;
  winRate: number;
  tradesCount: number;
  riskAdjustedScore: number;
}

/**
 * Compute portfolio metrics from price data
 * Exported for use in other modules
 */
export function computePortfolioMetricsFromPrices(
  priceSeriesBySymbol: Record<string, Price[]>,
  allocations: Record<string, number>, // weights as 0-1, should sum to 1.0
  windowDays: number
): PortfolioMetrics | null {
  // Build a sorted list of unique timestamps across all symbols
  const allTimestamps = new Set<number>();
  for (const prices of Object.values(priceSeriesBySymbol)) {
    for (const price of prices) {
      allTimestamps.add(price.timestamp.getTime());
    }
  }

  if (allTimestamps.size < 5) {
    return null; // Not enough data
  }

  const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => a - b);
  const startTime = sortedTimestamps[0];
  const endTime = sortedTimestamps[sortedTimestamps.length - 1];

  // Sort prices by timestamp for each symbol
  for (const symbol in priceSeriesBySymbol) {
    priceSeriesBySymbol[symbol].sort(
      (a, b) => a.timestamp.getTime() - b.timestamp.getTime()
    );
  }

  // Compute daily returns per symbol
  // CRITICAL FIX: Only calculate returns between consecutive prices to avoid
  // treating multi-day gaps as single-day returns (which causes massive inflation)
  const returnsBySymbol: Record<string, number[]> = {};
  const timestamps: Date[] = [];

  // Build unified timeline
  for (let i = 1; i < sortedTimestamps.length; i++) {
    const t = sortedTimestamps[i];
    const date = new Date(t);
    timestamps.push(date);
  }

  // For each symbol, calculate returns only between consecutive prices
  for (const symbol in priceSeriesBySymbol) {
    const prices = priceSeriesBySymbol[symbol];
    if (prices.length < 2) {
      returnsBySymbol[symbol] = new Array(timestamps.length).fill(0);
      continue;
    }

    // Sort prices by timestamp
    prices.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    
    // Build a map of timestamp -> price for quick lookup
    const priceMap = new Map<number, number>();
    for (const price of prices) {
      priceMap.set(price.timestamp.getTime(), price.close);
    }

    // Calculate returns for the unified timeline
    const symbolReturns: number[] = [];
    
    for (let i = 0; i < timestamps.length; i++) {
      const t = timestamps[i].getTime();
      const tPrev = i === 0 ? sortedTimestamps[0] : timestamps[i - 1].getTime();
      
      const priceToday = priceMap.get(t);
      const priceYesterday = priceMap.get(tPrev);
      
      // Only calculate return if we have both prices AND they are consecutive
      // (within 2 days to account for weekends/holidays)
      if (priceToday && priceYesterday) {
        const daysDiff = (t - tPrev) / (1000 * 60 * 60 * 24);
        if (daysDiff <= 2) {
          const dailyReturn = priceToday / priceYesterday - 1;
          // Sanity check: cap extreme returns to prevent data corruption issues
          // If a return is > 10 (1000%) or < -0.9 (-90%), something is wrong
          if (dailyReturn > 10 || dailyReturn < -0.9) {
            console.warn(
              `[Performance Engine] Extreme return detected for ${symbol}: ${(dailyReturn * 100).toFixed(2)}% ` +
              `(price: ${priceYesterday} -> ${priceToday}, days: ${daysDiff.toFixed(1)})`
            );
            symbolReturns.push(0); // Use 0 return instead of extreme value
          } else {
            symbolReturns.push(dailyReturn);
          }
        } else {
          // Gap is too large - don't calculate return across the gap
          symbolReturns.push(0);
        }
      } else {
        // Missing price data - use 0 return
        symbolReturns.push(0);
      }
    }
    
    returnsBySymbol[symbol] = symbolReturns;
  }

  // Normalize allocations to sum to 1.0
  const totalAllocation = Object.values(allocations).reduce(
    (sum, w) => sum + w,
    0
  );
  const normalizedAllocations: Record<string, number> = {};
  for (const symbol in allocations) {
    normalizedAllocations[symbol] =
      totalAllocation > 0 ? allocations[symbol] / totalAllocation : 0;
  }

  // Compute daily portfolio returns
  const portfolioReturns: number[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    let portfolioReturn = 0;
    for (const symbol in normalizedAllocations) {
      const weight = normalizedAllocations[symbol];
      const symbolReturn = returnsBySymbol[symbol]?.[i] || 0;
      portfolioReturn += weight * symbolReturn;
    }
    portfolioReturns.push(portfolioReturn);
  }

  if (portfolioReturns.length < 2) {
    return null; // Not enough data
  }

  // Compute NAV time series
  const navs: number[] = [1.0];
  for (const ret of portfolioReturns) {
    navs.push(navs[navs.length - 1] * (1 + ret));
  }

  // Compute metrics
  const windowStart = new Date(startTime);
  const windowEnd = new Date(endTime);

  // Net return
  const netReturn = navs[navs.length - 1] / navs[0] - 1;

  // Volatility (standard deviation of daily returns)
  const meanReturn =
    portfolioReturns.reduce((sum, r) => sum + r, 0) /
    portfolioReturns.length;
  const variance =
    portfolioReturns.reduce(
      (sum, r) => sum + Math.pow(r - meanReturn, 2),
      0
    ) / portfolioReturns.length;
  const volatility = Math.sqrt(variance);

  // Max drawdown
  let peakNav = navs[0];
  let maxDrawdown = 0;
  for (const nav of navs) {
    if (nav > peakNav) {
      peakNav = nav;
    }
    const drawdown = (peakNav - nav) / peakNav;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }
  }

  // Win rate (fraction of positive returns)
  const positiveReturns = portfolioReturns.filter((r) => r > 0).length;
  const winRate =
    portfolioReturns.length > 0
      ? positiveReturns / portfolioReturns.length
      : 0;

  // Trades count (approximate as number of days)
  const tradesCount = portfolioReturns.length;

  // Risk-adjusted score
  const riskAdjustedScore = netReturn / (maxDrawdown + 0.0001);

  return {
    windowStart,
    windowEnd,
    netReturn,
    volatility,
    maxDrawdown,
    winRate,
    tradesCount,
    riskAdjustedScore,
  };
}

/**
 * Compute performance snapshots for all active strategies
 */
export async function computePerformanceSnapshotsForAllStrategies(
  windowDays = 30,
  timeframe = "1d"
): Promise<{
  strategiesProcessed: number;
  snapshotsCreated: number;
  strategiesSkipped: number;
}> {
  // Fetch all active strategies
  const strategies = await prisma.strategy.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
    },
  });

  let strategiesProcessed = 0;
  let snapshotsCreated = 0;
  let strategiesSkipped = 0;

  const since = subDays(new Date(), windowDays);

  for (const strategy of strategies) {
    try {
      // Fetch strategy assets
      const strategyAssets = await prisma.strategyAsset.findMany({
        where: { strategyId: strategy.id },
        select: {
          symbol: true,
          allocation: true,
        },
      });

      if (strategyAssets.length === 0) {
        strategiesSkipped++;
        console.log(
          `[Performance Engine] Skipping strategy ${strategy.id} (${strategy.name}): no assets`
        );
        continue;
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
      const prices = await prisma.price.findMany({
        where: {
          symbol: { in: symbols },
          timeframe,
          timestamp: { gte: since },
        },
        orderBy: { timestamp: "asc" },
      });

      // Group by symbol
      const priceSeriesBySymbol: Record<string, Price[]> = {};
      for (const price of prices) {
        if (!priceSeriesBySymbol[price.symbol]) {
          priceSeriesBySymbol[price.symbol] = [];
        }
        priceSeriesBySymbol[price.symbol].push(price);
      }

      // Compute metrics
      const metrics = computePortfolioMetricsFromPrices(
        priceSeriesBySymbol,
        allocations,
        windowDays
      );

      if (!metrics) {
        strategiesSkipped++;
        console.log(
          `[Performance Engine] Skipping strategy ${strategy.id} (${strategy.name}): insufficient price data`
        );
        continue;
      }

      // Create snapshot
      await prisma.strategyPerformanceSnapshot.create({
        data: {
          strategyId: strategy.id,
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

      snapshotsCreated++;
      strategiesProcessed++;
      console.log(
        `[Performance Engine] Created snapshot for strategy ${strategy.id} (${strategy.name})`
      );
    } catch (error) {
      console.error(
        `[Performance Engine] Error processing strategy ${strategy.id}:`,
        error
      );
      strategiesSkipped++;
    }
  }

  return {
    strategiesProcessed,
    snapshotsCreated,
    strategiesSkipped,
  };
}

