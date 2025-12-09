import sql from "@/lib/db"
import type { Strategy } from "@/lib/types"

// Constants for champion copying algorithm
const MIN_TRADES = 10
const MIN_CLUSTER_SIZE = 3
const CHAMPION_PERCENTILE = 0.2 // Top 20% are champions
const ALPHA = 0.3 // Move 30% toward champion average
const MAX_STEP_PCT = 0.02 // Max 2 percentage-point change for pct fields
const MAX_STEP_LEVERAGE = 0.5 // Max 0.5 change for leverage
const RECENT_WINDOW_DAYS = 30 // Only consider snapshots from last 30 days
const MIN_CHANGE_THRESHOLD = 0.0005 // Minimum change to create recommendation

interface StrategyWithPerformance extends Strategy {
  user_risk_tolerance: string // "LOW" | "MEDIUM" | "HIGH"
  latest_net_return: number | null
  latest_max_drawdown: number | null
  latest_win_rate: number | null
  latest_trades_count: number | null
  latest_risk_adjusted_score: number | null
  latest_window_end: Date | null
}

interface ChampionAverages {
  avgStopLossPct: number
  avgTakeProfitPct: number
  avgPositionSizePct: number
  avgLeverage: number
  avgRiskAdjustedScore: number
  leverageEnabledCount: number
}

export interface LearnerJobResult {
  ok: boolean
  clustersProcessed: number
  championsIdentified: number
  recommendationsCreated: number
  strategiesProcessed: number
  strategiesFiltered: number
}

/**
 * Bucket investment horizon days into SHORT, MEDIUM, LONG
 */
function getHorizonBucket(days: number | null): "SHORT" | "MEDIUM" | "LONG" {
  if (days === null) return "MEDIUM" // Default
  if (days <= 90) return "SHORT"
  if (days <= 365) return "MEDIUM"
  return "LONG"
}

/**
 * Bucket capital at risk into SMALL, MEDIUM, LARGE
 */
function getCapitalBucket(capital: number | null): "SMALL" | "MEDIUM" | "LARGE" {
  if (capital === null) return "MEDIUM" // Default
  if (capital < 10_000) return "SMALL"
  if (capital < 50_000) return "MEDIUM"
  return "LARGE"
}

/**
 * Generate cluster key from risk tolerance, horizon, and capital buckets
 */
function getClusterKey(
  riskTolerance: string,
  horizonBucket: "SHORT" | "MEDIUM" | "LONG",
  capitalBucket: "SMALL" | "MEDIUM" | "LARGE",
): string {
  return `RISK_${riskTolerance}_HORIZON_${horizonBucket}_CAPITAL_${capitalBucket}`
}

/**
 * Compute bounded adjustment toward champion average
 * Moves ALPHA (30%) of the way toward champion, clamped by MAX_STEP
 */
function computeBoundedAdjustment(
  current: number,
  championAvg: number,
  maxStep: number,
): number {
  const delta = championAvg - current
  const adjustment = ALPHA * delta
  const clampedAdjustment = Math.max(-maxStep, Math.min(maxStep, adjustment))
  return current + clampedAdjustment
}

/**
 * Calculate champion averages for a cluster
 */
function calculateChampionAverages(champions: StrategyWithPerformance[]): ChampionAverages {
  const avgStopLossPct =
    champions.reduce((sum, c) => sum + c.stop_loss_pct, 0) / champions.length
  const avgTakeProfitPct =
    champions.reduce((sum, c) => sum + c.take_profit_pct, 0) / champions.length
  const avgPositionSizePct =
    champions.reduce((sum, c) => sum + c.position_size_pct, 0) / champions.length

  // Only average leverage for strategies with leverage enabled
  const leverageEnabledStrategies = champions.filter((c) => c.leverage_enabled)
  const leverageEnabledCount = leverageEnabledStrategies.length
  const avgLeverage =
    leverageEnabledCount > 0
      ? leverageEnabledStrategies.reduce((sum, c) => sum + c.leverage, 0) / leverageEnabledCount
      : 1.0

  const avgRiskAdjustedScore =
    champions.reduce((sum, c) => sum + (c.latest_risk_adjusted_score ?? 0), 0) / champions.length

  return {
    avgStopLossPct,
    avgTakeProfitPct,
    avgPositionSizePct,
    avgLeverage,
    avgRiskAdjustedScore,
    leverageEnabledCount,
  }
}

/**
 * Generate human-readable recommendation title and description
 */
function generateRecommendationText(
  strategy: StrategyWithPerformance,
  championAvgs: ChampionAverages,
  suggestedStopLoss: number | null,
  suggestedTakeProfit: number | null,
  suggestedPositionSize: number | null,
  suggestedLeverage: number | null,
): { title: string; description: string } {
  const adjustments: string[] = []

  if (suggestedStopLoss !== null) {
    const change = suggestedStopLoss < strategy.stop_loss_pct ? "tighten" : "loosen"
    adjustments.push(
      `${change} stop-loss from ${(strategy.stop_loss_pct * 100).toFixed(1)}% to ${(suggestedStopLoss * 100).toFixed(1)}%`,
    )
  }

  if (suggestedTakeProfit !== null) {
    const change = suggestedTakeProfit > strategy.take_profit_pct ? "increase" : "reduce"
    adjustments.push(
      `${change} take-profit from ${(strategy.take_profit_pct * 100).toFixed(1)}% to ${(suggestedTakeProfit * 100).toFixed(1)}%`,
    )
  }

  if (suggestedPositionSize !== null) {
    const change = suggestedPositionSize > strategy.position_size_pct ? "increase" : "reduce"
    adjustments.push(
      `${change} position size from ${(strategy.position_size_pct * 100).toFixed(1)}% to ${(suggestedPositionSize * 100).toFixed(1)}%`,
    )
  }

  if (suggestedLeverage !== null && strategy.leverage_enabled) {
    const change = suggestedLeverage > strategy.leverage ? "increase" : "reduce"
    adjustments.push(
      `${change} leverage from ${strategy.leverage.toFixed(1)}x to ${suggestedLeverage.toFixed(1)}x`,
    )
  }

  let title = "Optimize your strategy parameters"
  if (adjustments.length === 1) {
    if (suggestedStopLoss !== null) {
      title = suggestedStopLoss < strategy.stop_loss_pct ? "Tighten your stop-loss" : "Adjust your stop-loss"
    } else if (suggestedTakeProfit !== null) {
      title = "Optimize your take-profit target"
    } else if (suggestedPositionSize !== null) {
      title = "Adjust your position sizing"
    } else if (suggestedLeverage !== null) {
      title = "Optimize your leverage"
    }
  } else if (adjustments.length > 1) {
    title = "Tighten your risk and optimize parameters"
  }

  const description = `Within your risk profile and investment horizon, top-performing strategies over the last ${RECENT_WINDOW_DAYS} days are using different parameter settings. Based on their performance, we recommend: ${adjustments.join(", ")}. This should improve your risk-adjusted returns.`

  return { title, description }
}

/**
 * Execute the Champion Copying learner job
 * 
 * This job:
 * 1. Loads all active strategies with their User (for riskTolerance) and latest performance snapshot
 * 2. Filters by recent snapshots (last 30 days) and minimum trades (>= 10)
 * 3. Clusters strategies by risk tolerance + investment horizon + capital at risk
 * 4. Identifies champions (top 20% by riskAdjustedScore) in each cluster
 * 5. Generates recommendations for non-champions with bounded parameter adjustments
 */
export async function runLearnerJob(): Promise<LearnerJobResult> {
  const results = {
    clustersProcessed: 0,
    championsIdentified: 0,
    recommendationsCreated: 0,
    strategiesProcessed: 0,
    strategiesFiltered: 0,
  }

  // Step 1: Load all active strategies with their User and latest performance snapshot
  // Only consider snapshots from the last 30 days
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - RECENT_WINDOW_DAYS)

  const strategiesWithPerformance = (await sql`
    SELECT 
      s.*,
      u.risk_tolerance as user_risk_tolerance,
      perf.net_return as latest_net_return,
      perf.max_drawdown as latest_max_drawdown,
      perf.win_rate as latest_win_rate,
      perf.trades_count as latest_trades_count,
      perf.risk_adjusted_score as latest_risk_adjusted_score,
      perf.window_end as latest_window_end
    FROM strategies s
    INNER JOIN users u ON s.user_id = u.id
    LEFT JOIN LATERAL (
      SELECT * FROM strategy_performance_snapshots sps
      WHERE sps.strategy_id = s.id
        AND sps.window_end >= ${cutoffDate}
      ORDER BY sps.window_end DESC
      LIMIT 1
    ) perf ON true
    WHERE s.is_active = true
  `) as StrategyWithPerformance[]

  // Step 2: Filter strategies
  // - Must have a recent snapshot
  // - Must have at least MIN_TRADES trades
  // - Must have a valid riskAdjustedScore
  const qualifiedStrategies = strategiesWithPerformance.filter((s) => {
    return (
      s.latest_trades_count !== null &&
      s.latest_trades_count >= MIN_TRADES &&
      s.latest_risk_adjusted_score !== null &&
      s.latest_window_end !== null
    )
  })

  results.strategiesFiltered = strategiesWithPerformance.length - qualifiedStrategies.length
  results.strategiesProcessed = qualifiedStrategies.length

  // Step 3: Cluster strategies by risk + horizon + capital
  const clusters: Record<string, StrategyWithPerformance[]> = {}

  for (const strategy of qualifiedStrategies) {
    const horizonBucket = getHorizonBucket(strategy.investment_horizon_days)
    const capitalBucket = getCapitalBucket(strategy.capital_at_risk)
    const clusterKey = getClusterKey(
      strategy.user_risk_tolerance,
      horizonBucket,
      capitalBucket,
    )

    if (!clusters[clusterKey]) {
      clusters[clusterKey] = []
    }
    clusters[clusterKey].push(strategy)
  }

  // Step 4: Process each cluster
  for (const [clusterKey, strategies] of Object.entries(clusters)) {
    // Skip clusters that are too small
    if (strategies.length < MIN_CLUSTER_SIZE) {
      continue
    }

    results.clustersProcessed++

    // Sort by risk-adjusted score descending
    strategies.sort((a, b) => {
      const scoreA = a.latest_risk_adjusted_score ?? 0
      const scoreB = b.latest_risk_adjusted_score ?? 0
      return scoreB - scoreA
    })

    // Identify champions (top 20%)
    const championCount = Math.max(1, Math.ceil(strategies.length * CHAMPION_PERCENTILE))
    const champions = strategies.slice(0, championCount)
    const nonChampions = strategies.slice(championCount)

    results.championsIdentified += champions.length

    // Calculate champion averages
    const championAvgs = calculateChampionAverages(champions)

    // Step 5: Generate recommendations for non-champions
    for (const strategy of nonChampions) {
      // Check if there's already a pending recommendation
      const existingRec = await sql`
        SELECT id FROM strategy_recommendations 
        WHERE strategy_id = ${strategy.id} AND status = 'PENDING'
        LIMIT 1
      `

      // If pending recommendation exists, mark it as DISMISSED and create a new one
      if (existingRec.length > 0) {
        await sql`
          UPDATE strategy_recommendations
          SET status = 'DISMISSED'
          WHERE strategy_id = ${strategy.id} AND status = 'PENDING'
        `
      }

      // Compute suggested values with bounded adjustments
      const suggestedStopLossPct = computeBoundedAdjustment(
        strategy.stop_loss_pct,
        championAvgs.avgStopLossPct,
        MAX_STEP_PCT,
      )
      const suggestedTakeProfitPct = computeBoundedAdjustment(
        strategy.take_profit_pct,
        championAvgs.avgTakeProfitPct,
        MAX_STEP_PCT,
      )
      const suggestedPositionSizePct = computeBoundedAdjustment(
        strategy.position_size_pct,
        championAvgs.avgPositionSizePct,
        MAX_STEP_PCT,
      )

      // Only adjust leverage if strategy has leverage enabled
      let suggestedLeverage: number | null = null
      if (strategy.leverage_enabled && championAvgs.leverageEnabledCount > 0) {
        suggestedLeverage = computeBoundedAdjustment(
          strategy.leverage,
          championAvgs.avgLeverage,
          MAX_STEP_LEVERAGE,
        )
      }

      // Check if any adjustment is significant enough
      const stopLossDiff = Math.abs(suggestedStopLossPct - strategy.stop_loss_pct)
      const takeProfitDiff = Math.abs(suggestedTakeProfitPct - strategy.take_profit_pct)
      const positionSizeDiff = Math.abs(suggestedPositionSizePct - strategy.position_size_pct)
      const leverageDiff =
        suggestedLeverage !== null ? Math.abs(suggestedLeverage - strategy.leverage) : 0

      if (
        stopLossDiff < MIN_CHANGE_THRESHOLD &&
        takeProfitDiff < MIN_CHANGE_THRESHOLD &&
        positionSizeDiff < MIN_CHANGE_THRESHOLD &&
        leverageDiff < MIN_CHANGE_THRESHOLD
      ) {
        continue // No significant adjustment needed
      }

      // Calculate uplift estimate
      const currentScore = strategy.latest_risk_adjusted_score ?? 0
      const upliftEstimatePct = Math.max(0, championAvgs.avgRiskAdjustedScore - currentScore)

      // Generate title and description
      const { title, description } = generateRecommendationText(
        strategy,
        championAvgs,
        stopLossDiff >= MIN_CHANGE_THRESHOLD ? suggestedStopLossPct : null,
        takeProfitDiff >= MIN_CHANGE_THRESHOLD ? suggestedTakeProfitPct : null,
        positionSizeDiff >= MIN_CHANGE_THRESHOLD ? suggestedPositionSizePct : null,
        leverageDiff >= MIN_CHANGE_THRESHOLD ? suggestedLeverage : null,
      )

      // Create recommendation
      const recommendationId = crypto.randomUUID()
      await sql`
        INSERT INTO strategy_recommendations (
          id,
          strategy_id,
          title,
          description,
          current_stop_loss_pct,
          suggested_stop_loss_pct,
          current_take_profit_pct,
          suggested_take_profit_pct,
          current_position_size_pct,
          suggested_position_size_pct,
          current_leverage,
          suggested_leverage,
          source_bucket,
          uplift_estimate_pct,
          status
        ) VALUES (
          ${recommendationId},
          ${strategy.id},
          ${title},
          ${description},
          ${strategy.stop_loss_pct},
          ${stopLossDiff >= MIN_CHANGE_THRESHOLD ? suggestedStopLossPct : null},
          ${strategy.take_profit_pct},
          ${takeProfitDiff >= MIN_CHANGE_THRESHOLD ? suggestedTakeProfitPct : null},
          ${strategy.position_size_pct},
          ${positionSizeDiff >= MIN_CHANGE_THRESHOLD ? suggestedPositionSizePct : null},
          ${strategy.leverage_enabled ? strategy.leverage : null},
          ${leverageDiff >= MIN_CHANGE_THRESHOLD ? suggestedLeverage : null},
          ${clusterKey},
          ${upliftEstimatePct},
          'PENDING'
        )
      `

      results.recommendationsCreated++
    }
  }

  // Log summary
  console.log("[Learner Job] Summary:", {
    clustersProcessed: results.clustersProcessed,
    championsIdentified: results.championsIdentified,
    recommendationsCreated: results.recommendationsCreated,
    strategiesProcessed: results.strategiesProcessed,
    strategiesFiltered: results.strategiesFiltered,
  })

  return {
    ok: true,
    ...results,
  }
}


