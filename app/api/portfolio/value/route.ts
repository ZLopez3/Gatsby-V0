import { type NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateStrategyCurrentValueFromPrices } from "@/lib/strategyCurrentValue";

/**
 * GET /api/portfolio/value
 * Returns the stored portfolioValue from the database
 * This value is calculated and stored when strategies are updated
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireCurrentUser();

    // Get all active strategies
    const strategies = await prisma.strategy.findMany({
      where: {
        userId: user.id,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        createdAt: true,
      },
    });

    if (strategies.length === 0) {
      await prisma.user.update({
        where: { id: user.id },
        data: { portfolioValue: 0 },
      });
      return NextResponse.json({
        totalValue: 0,
        timeSeries: [],
        inceptionYear: new Date().getFullYear(),
      });
    }

    // Recalculate portfolio value by summing all strategy currentValues
    // This ensures we always have the latest calculated value
    let totalValue = 0;
    const strategyValues: Array<{ id: string; name: string; currentValue: number }> = [];

    for (const strategy of strategies) {
      // Calculate currentValue using the same function as frontend
      const result = await calculateStrategyCurrentValueFromPrices(strategy.id);
      const currentValue = result?.currentValue ?? 0;
      
      // Round to 2 decimal places to match frontend display
      const roundedValue = Math.round(currentValue * 100) / 100;
      totalValue += roundedValue;
      
      strategyValues.push({
        id: strategy.id,
        name: strategy.name,
        currentValue: roundedValue,
      });
    }

    // Try to get time series from stored snapshots first (much faster)
    const existingSnapshots = await prisma.portfolioValueSnapshot.findMany({
      where: { userId: user.id },
      orderBy: { timestamp: "asc" },
      select: {
        timestamp: true,
        value: true,
      },
    });

    let timeSeries: Array<{ date: string; value: number }> = [];

    // If we have snapshots, use them (fast path)
    if (existingSnapshots.length > 0) {
      console.log(`[Portfolio Value] Using ${existingSnapshots.length} stored snapshots`);
      timeSeries = existingSnapshots.map((snapshot) => {
        const snapshotDate = new Date(snapshot.timestamp);
        return {
          date: snapshotDate.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          dateValue: snapshotDate.getTime(), // Add timestamp for date-based filtering
          value: Math.round(snapshot.value),
        };
      });
    } else {
      // Fallback: Calculate time series on-the-fly (slow path, but works if snapshots don't exist yet)
      console.log(`[Portfolio Value] No snapshots found, calculating time series on-the-fly`);
      
      // Build time series by calculating portfolio value over time
      // For each strategy, calculate its value at each timestamp, then sum them
      const strategyValueHistory = new Map<string, Array<{ timestamp: number; value: number }>>();
    
    // Initialize history for each strategy
    for (const strategy of strategies) {
      strategyValueHistory.set(strategy.id, []);
    }

    // Calculate value history for each strategy
    for (const strategy of strategies) {
      const strategyId = strategy.id;
      
      // Get strategy details
      const strategyFull = await prisma.strategy.findUnique({
        where: { id: strategyId },
      });
      
      if (!strategyFull) continue;
      
      const capitalAtRisk = (strategyFull as any).capitalAtRisk ?? 23000;
      
      // Get strategy assets
      const assets = await (prisma as any).strategyAsset.findMany({
        where: { strategyId },
        select: {
          symbol: true,
          allocation: true,
        },
      });

      if (assets.length === 0) {
        // No assets, value stays at capital_at_risk
        const createdAt = new Date(strategyFull.createdAt).getTime();
        strategyValueHistory.get(strategyId)!.push({
          timestamp: createdAt,
          value: capitalAtRisk,
        });
        continue;
      }

      // Normalize allocations
      const totalAllocation = assets.reduce((sum: number, a: { allocation: number }) => sum + a.allocation, 0);
      const allocations: Record<string, number> = {};
      for (const asset of assets) {
        allocations[asset.symbol] = totalAllocation > 0 ? asset.allocation / totalAllocation : 0;
      }

      // Get performance snapshots to determine date range
      const snapshots = await prisma.strategyPerformanceSnapshot.findMany({
        where: { strategyId },
        select: {
          windowStart: true,
          windowEnd: true,
        },
      });

      if (snapshots.length === 0) {
        const createdAt = new Date(strategyFull.createdAt).getTime();
        strategyValueHistory.get(strategyId)!.push({
          timestamp: createdAt,
          value: capitalAtRisk,
        });
        continue;
      }

      const sortedPerf = [...snapshots].sort((a, b) => 
        a.windowEnd.getTime() - b.windowEnd.getTime()
      );
      const startDate = sortedPerf[0].windowStart;
      const endDate = new Date(sortedPerf[sortedPerf.length - 1].windowEnd);

      // Fetch prices for all strategy assets
      const symbols = assets.map((a: { symbol: string }) => a.symbol);
      const prices = await (prisma as any).price.findMany({
        where: {
          symbol: { in: symbols },
          timeframe: "1d",
          timestamp: {
            gte: startDate,
            lte: endDate,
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
        const createdAt = new Date(strategyFull.createdAt).getTime();
        strategyValueHistory.get(strategyId)!.push({
          timestamp: createdAt,
          value: capitalAtRisk,
        });
        continue;
      }

      // Group prices by symbol
      const priceMap = new Map<string, Array<{ timestamp: Date; close: number }>>();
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
        const createdAt = new Date(strategyFull.createdAt).getTime();
        strategyValueHistory.get(strategyId)!.push({
          timestamp: createdAt,
          value: capitalAtRisk,
        });
        continue;
      }

      // Calculate cumulative return over time (same logic as calculateStrategyCurrentValueFromPrices)
      let portfolioCumulativeReturn = 0;
      const valueHistory: Array<{ timestamp: number; value: number }> = [];

      // Add initial value
      valueHistory.push({
        timestamp: sortedTimestamps[0],
        value: capitalAtRisk,
      });

      // Calculate returns for each day
      for (let i = 1; i < sortedTimestamps.length; i++) {
        const t = sortedTimestamps[i];
        const tPrev = sortedTimestamps[i - 1];
        const daysDiff = (t - tPrev) / (1000 * 60 * 60 * 24);

        if (daysDiff <= 2) {
          let portfolioReturn = 0;
          let hasData = false;

          // Calculate weighted portfolio return for this day
          for (const [symbol, weight] of Object.entries(allocations)) {
            const symbolPrices = priceMap.get(symbol);
            if (!symbolPrices || symbolPrices.length < 2) continue;

            const priceToday = symbolPrices.find(
              (p) => Math.abs(p.timestamp.getTime() - t) < 12 * 60 * 60 * 1000
            );
            const priceYesterday = symbolPrices.find(
              (p) => Math.abs(p.timestamp.getTime() - tPrev) < 12 * 60 * 60 * 1000
            );

            if (priceToday && priceYesterday) {
              const dailyReturn = priceToday.close / priceYesterday.close - 1;
              if (dailyReturn > 10 || dailyReturn < -0.9) {
                continue;
              }
              portfolioReturn += weight * dailyReturn;
              hasData = true;
            }
          }

          if (hasData) {
            // Compound cumulative return
            portfolioCumulativeReturn = (1 + portfolioCumulativeReturn) * (1 + portfolioReturn) - 1;
          }

          // Calculate value at this timestamp
          const valueAtTimestamp = capitalAtRisk * (1 + portfolioCumulativeReturn);
          valueHistory.push({
            timestamp: t,
            value: valueAtTimestamp,
          });
        }
      }

      strategyValueHistory.set(strategyId, valueHistory);
    }

    // Combine all strategy timelines into aggregate portfolio timeline
    const allTimestamps = new Set<number>();
    for (const history of strategyValueHistory.values()) {
      for (const point of history) {
        allTimestamps.add(point.timestamp);
      }
    }
    const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => a - b);

      // Build chart data by summing strategy values at each timestamp
      const calculatedTimeSeries: Array<{ date: string; value: number }> = [];

      for (const timestamp of sortedTimestamps) {
      let aggregateValueAtDate = 0;

      // Sum all strategy values at this timestamp
      for (const strategy of strategies) {
        const strategyId = strategy.id;
        const history = strategyValueHistory.get(strategyId) || [];
        
        // Find the most recent value for this strategy up to this timestamp
        let strategyValue = 0;
        for (let i = history.length - 1; i >= 0; i--) {
          if (history[i].timestamp <= timestamp) {
            strategyValue = history[i].value;
            break;
          }
        }
        
        aggregateValueAtDate += strategyValue;
      }

      // Format date for chart
      const date = new Date(timestamp);
      const dateFormatted = date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

        // Only add if date is different from last entry (or first entry)
        if (calculatedTimeSeries.length === 0 || calculatedTimeSeries[calculatedTimeSeries.length - 1].date !== dateFormatted) {
          calculatedTimeSeries.push({
            date: dateFormatted,
            dateValue: timestamp, // Add timestamp for date-based filtering
            value: Math.round(aggregateValueAtDate),
          });
        } else {
          // Update last entry with latest value
          calculatedTimeSeries[calculatedTimeSeries.length - 1].value = Math.round(aggregateValueAtDate);
        }
      }

      // If no time series data, add at least the current value
      if (calculatedTimeSeries.length === 0) {
        const now = new Date();
        calculatedTimeSeries.push({
          date: now.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          dateValue: now.getTime(), // Add timestamp for date-based filtering
          value: Math.round(totalValue),
        });
      }

      timeSeries = calculatedTimeSeries;
    }

    // If still no time series data, add at least the current value
    if (timeSeries.length === 0) {
      const now = new Date();
      timeSeries.push({
        date: now.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        dateValue: now.getTime(), // Add timestamp for date-based filtering
        value: Math.round(totalValue),
      });
    }

    const inceptionYear = strategies[0]
      ? new Date(strategies[0].createdAt).getFullYear()
      : new Date().getFullYear();

    // Round totalValue to 2 decimal places
    const roundedTotalValue = Math.round(totalValue * 100) / 100;

    // Update user's portfolio_value in database with the calculated sum
    await prisma.user.update({
      where: { id: user.id },
      data: { portfolioValue: roundedTotalValue },
    });

    // Create/update portfolio value snapshot for today (if it doesn't exist or is outdated)
    // This allows the fast path to work on subsequent requests
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Start of today
    
    const existingTodaySnapshot = await prisma.portfolioValueSnapshot.findFirst({
      where: {
        userId: user.id,
        timestamp: {
          gte: today,
          lt: new Date(today.getTime() + 24 * 60 * 60 * 1000), // End of today
        },
      },
    });

    if (!existingTodaySnapshot) {
      // Create snapshot for today
      await prisma.portfolioValueSnapshot.create({
        data: {
          userId: user.id,
          timestamp: new Date(), // Current timestamp
          value: roundedTotalValue,
        },
      });
      console.log(`[Portfolio Value] Created snapshot for today: $${roundedTotalValue.toFixed(2)}`);
    } else if (Math.abs(existingTodaySnapshot.value - roundedTotalValue) > 0.01) {
      // Update if value changed significantly
      await prisma.portfolioValueSnapshot.update({
        where: { id: existingTodaySnapshot.id },
        data: { value: roundedTotalValue },
      });
      console.log(`[Portfolio Value] Updated today's snapshot: $${roundedTotalValue.toFixed(2)}`);
    }

    console.log(`[Portfolio Value] ========================================`);
    console.log(`[Portfolio Value] FINAL TOTAL: $${roundedTotalValue.toFixed(2)}`);
    console.log(`[Portfolio Value] Strategy Breakdown:`);
    strategyValues.forEach((s, idx) => {
      console.log(`  ${idx + 1}. ${s.name}: $${s.currentValue.toFixed(2)}`);
    });
    const manualSum = strategyValues.reduce((sum, s) => sum + s.currentValue, 0);
    console.log(`[Portfolio Value] Manual Sum: $${manualSum.toFixed(2)}`);
    console.log(`[Portfolio Value] Stored in DB: $${roundedTotalValue.toFixed(2)}`);
    console.log(`[Portfolio Value] ========================================`);

    return NextResponse.json({
      totalValue: roundedTotalValue,
      timeSeries,
      inceptionYear,
    });
  } catch (error) {
    console.error("[Portfolio Value] Error:", error);

    if (error instanceof Error && error.message === "Not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to fetch portfolio value" },
      { status: 500 }
    );
  }
}
