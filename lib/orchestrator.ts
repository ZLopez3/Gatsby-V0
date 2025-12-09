/**
 * Centralized orchestrator pipeline
 * 
 * This orchestrator:
 * 1. Collects all unique symbols from active strategies
 * 2. Refreshes prices (intraday and daily) for all portfolio symbols
 * 3. Recomputes performance snapshots for all active strategies
 * 4. Runs the learner job to update champions and recommendations
 * 5. Updates portfolio value snapshots
 */

import { prisma } from "@/lib/prisma";
import { ensureFreshPricesForSymbols, refreshRecentPricesForUniverse } from "@/lib/realPriceFetcher";
import { computePerformanceSnapshotsForAllStrategies } from "@/lib/performanceEngine";
import { runLearnerJob } from "@/lib/learnerJob";
import { calculateStrategyCurrentValueFromPrices } from "@/lib/strategyCurrentValue";

export interface OrchestratorOptions {
  maxPriceAgeMinutes?: number;
  intradayTimeframe?: string;
  performanceWindowDays?: number;
  refreshDailyPrices?: boolean;
  updatePortfolioSnapshots?: boolean;
}

export interface OrchestratorResult {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  intraday?: {
    symbolsFetched: string[];
    barsInserted: number;
  };
  daily?: {
    symbols: string[];
    barsInserted: number;
    skipped: boolean;
  };
  performance?: {
    strategiesProcessed: number;
    snapshotsCreated: number;
    strategiesSkipped: number;
  };
  learner?: {
    clustersProcessed: number;
    championsIdentified: number;
    recommendationsCreated: number;
    strategiesProcessed: number;
    strategiesFiltered: number;
  };
  portfolioSnapshots?: {
    usersUpdated: number;
    snapshotsCreated: number;
  };
  error?: string;
}

/**
 * Run the complete orchestrator pipeline
 */
export async function runOrchestratorPipeline(
  options?: OrchestratorOptions
): Promise<OrchestratorResult> {
  const {
    maxPriceAgeMinutes = 15,
    intradayTimeframe = "1min",
    performanceWindowDays = 30,
    refreshDailyPrices = true,
    updatePortfolioSnapshots = true,
  } = options || {};

  try {
    console.log("[Orchestrator] Starting pipeline...");

    // Step 1: Collect all unique symbols from active strategies
    const strategyAssets = await prisma.strategyAsset.findMany({
      where: {
        strategy: {
          isActive: true,
        },
      },
      select: { symbol: true },
      distinct: ["symbol"],
    });

    const symbols = strategyAssets.map((a) => a.symbol);

    // Guard: if no symbols, short-circuit
    if (symbols.length === 0) {
      console.log("[Orchestrator] No symbols found in active strategies");
      return {
        ok: true,
        skipped: true,
        reason: "no_symbols",
      };
    }

    console.log(`[Orchestrator] Found ${symbols.length} unique symbols in active strategies`);

    // Step 2: Ensure fresh intraday prices for "current" feel
    console.log("[Orchestrator] Refreshing intraday prices...");
    const intradayResult = await ensureFreshPricesForSymbols(symbols, {
      maxAgeMinutes: maxPriceAgeMinutes,
      timeframe: intradayTimeframe,
    });

    console.log(
      `[Orchestrator] Intraday: fetched ${intradayResult.symbolsFetched.length} symbols, inserted ${intradayResult.barsInserted} bars`
    );

    // Step 3: Ensure daily bars are up-to-date for performance calculations
    let dailyResult = { symbols: [] as string[], barsInserted: 0, skipped: false };
    if (refreshDailyPrices) {
      console.log("[Orchestrator] Refreshing daily prices...");
      dailyResult = await refreshRecentPricesForUniverse({
        daysFallback: 60,
        timeframe: "1d",
      });
      console.log(
        `[Orchestrator] Daily: processed ${dailyResult.symbols.length} symbols, inserted ${dailyResult.barsInserted} bars`
      );
    }

    // Step 4: Recompute performance snapshots for all active strategies
    console.log("[Orchestrator] Computing performance snapshots...");
    const performanceResult = await computePerformanceSnapshotsForAllStrategies(
      performanceWindowDays,
      "1d"
    );
    console.log(
      `[Orchestrator] Performance: processed ${performanceResult.strategiesProcessed} strategies, created ${performanceResult.snapshotsCreated} snapshots`
    );

    // Step 5: Run the learner job across all strategies
    console.log("[Orchestrator] Running learner job...");
    const learnerResult = await runLearnerJob();
    console.log(
      `[Orchestrator] Learner: processed ${learnerResult.clustersProcessed} clusters, identified ${learnerResult.championsIdentified} champions, created ${learnerResult.recommendationsCreated} recommendations`
    );

    // Step 6: Update portfolio value snapshots for all users
    let portfolioSnapshotsResult = { usersUpdated: 0, snapshotsCreated: 0 };
    if (updatePortfolioSnapshots) {
      console.log("[Orchestrator] Updating portfolio value snapshots...");
      
      // Get all users with active strategies
      const users = await prisma.user.findMany({
        where: {
          strategies: {
            some: {
              isActive: true,
            },
          },
        },
        select: {
          id: true,
        },
      });

      for (const user of users) {
        // Get all active strategies for this user
        const strategies = await prisma.strategy.findMany({
          where: {
            userId: user.id,
            isActive: true,
          },
          select: {
            id: true,
          },
        });

        if (strategies.length === 0) continue;

        // Calculate current portfolio value
        let totalValue = 0;
        for (const strategy of strategies) {
          const result = await calculateStrategyCurrentValueFromPrices(strategy.id);
          const currentValue = result?.currentValue ?? 0;
          const roundedValue = Math.round(currentValue * 100) / 100;
          totalValue += roundedValue;
        }

        const roundedTotalValue = Math.round(totalValue * 100) / 100;

        // Update user's portfolio_value column
        await prisma.user.update({
          where: { id: user.id },
          data: { portfolioValue: roundedTotalValue },
        });

        // Create/update snapshot for today
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const existingTodaySnapshot = await prisma.portfolioValueSnapshot.findFirst({
          where: {
            userId: user.id,
            timestamp: {
              gte: today,
              lt: new Date(today.getTime() + 24 * 60 * 60 * 1000),
            },
          },
        });

        if (!existingTodaySnapshot) {
          await prisma.portfolioValueSnapshot.create({
            data: {
              userId: user.id,
              timestamp: new Date(),
              value: roundedTotalValue,
            },
          });
          portfolioSnapshotsResult.snapshotsCreated++;
        } else if (Math.abs(existingTodaySnapshot.value - roundedTotalValue) > 0.01) {
          await prisma.portfolioValueSnapshot.update({
            where: { id: existingTodaySnapshot.id },
            data: { value: roundedTotalValue },
          });
        }

        portfolioSnapshotsResult.usersUpdated++;
      }

      console.log(
        `[Orchestrator] Portfolio snapshots: updated ${portfolioSnapshotsResult.usersUpdated} users, created ${portfolioSnapshotsResult.snapshotsCreated} new snapshots`
      );
    }

    console.log("[Orchestrator] Pipeline completed successfully");

    return {
      ok: true,
      intraday: intradayResult,
      daily: dailyResult,
      performance: performanceResult,
      learner: learnerResult,
      portfolioSnapshots: portfolioSnapshotsResult,
    };
  } catch (error) {
    console.error("[Orchestrator] Pipeline error:", error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

