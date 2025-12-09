import { prisma } from "@/lib/prisma";

/**
 * Get the latest performance snapshot for a strategy
 * Uses the same ordering logic as the strategy detail page API
 * Orders by windowEnd DESC to get the most recent snapshot
 */
export async function getLatestPerformanceSnapshotForStrategy(
  strategyId: string
) {
  return prisma.strategyPerformanceSnapshot.findFirst({
    where: { strategyId },
    orderBy: { windowEnd: "desc" }, // Most recent first, matching /api/strategies/[strategyId]/performance?latest=true
  });
}

/**
 * Calculate current strategy value from capitalAtRisk and latest snapshot
 * This matches the formula used on the strategy detail page
 */
export function calculateStrategyCurrentValue(
  capitalAtRisk: number | null | undefined,
  netReturn: number | null | undefined
): number {
  const capital = capitalAtRisk ?? 0;
  const returnValue = netReturn ?? 0; // If no snapshot, netReturn = 0 (NAV = 1.0)
  const nav = 1 + returnValue; // NAV = 1 + netReturn
  return capital * nav;
}


