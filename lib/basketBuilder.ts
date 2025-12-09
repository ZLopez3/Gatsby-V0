import { prisma } from "@/lib/prisma";
import { ASSET_UNIVERSE, AssetUniverseEntry } from "./assetUniverse";
import type { RiskTolerance, TimeHorizon } from "./types";

// Asset basket size limits
const MAX_ASSETS_PER_STRATEGY = 10; // MVP cap; can be increased later
const MIN_ASSETS_PER_STRATEGY = 3;  // ensure each basket has at least 3, if possible

// Risk bucket thresholds (configurable)
const RISK_BUCKET_THRESHOLDS = {
  LOW: 3,    // risk_score <= 3 → LOW
  MEDIUM: 7, // 4-7 → MEDIUM, >= 8 → HIGH
};

// Time horizon mapping (enum to days)
const HORIZON_DAYS_MAP: Record<TimeHorizon, number> = {
  SHORT: 90,
  MEDIUM: 365,
  LONG: 1095,
};

// Risk tolerance to risk bucket mapping
const RISK_TOLERANCE_TO_BUCKET: Record<RiskTolerance, "LOW" | "MEDIUM" | "HIGH"> = {
  LOW: "LOW",
  MEDIUM: "MEDIUM",
  HIGH: "HIGH",
};

interface AssetAllocation {
  symbol: string;
  name: string;
  type: string;
  allocation: number;
}

/**
 * Derive risk bucket from strategy risk_score
 */
function deriveRiskBucket(riskScore: number | null, userRiskTolerance?: RiskTolerance): "LOW" | "MEDIUM" | "HIGH" {
  if (riskScore !== null && riskScore !== undefined) {
    if (riskScore <= RISK_BUCKET_THRESHOLDS.LOW) {
      return "LOW";
    } else if (riskScore <= RISK_BUCKET_THRESHOLDS.MEDIUM) {
      return "MEDIUM";
    } else {
      return "HIGH";
    }
  }
  
  // Fallback to user's risk tolerance
  if (userRiskTolerance) {
    return RISK_TOLERANCE_TO_BUCKET[userRiskTolerance];
  }
  
  // Default to MEDIUM if nothing is available
  return "MEDIUM";
}

/**
 * Derive effective horizon in days
 */
function deriveEffectiveHorizon(
  investmentHorizonDays: number | null,
  userTimeHorizon?: TimeHorizon
): number {
  if (investmentHorizonDays !== null && investmentHorizonDays !== undefined) {
    return investmentHorizonDays;
  }
  
  if (userTimeHorizon) {
    return HORIZON_DAYS_MAP[userTimeHorizon];
  }
  
  // Default to MEDIUM (365 days)
  return HORIZON_DAYS_MAP.MEDIUM;
}

/**
 * Select assets based on risk bucket and horizon
 */
function selectAssetsForRiskBucket(
  riskBucket: "LOW" | "MEDIUM" | "HIGH",
  effectiveHorizonDays: number
): AssetUniverseEntry[] {
  // Filter assets by horizon requirement
  const horizonFiltered = ASSET_UNIVERSE.filter(
    (asset) => effectiveHorizonDays >= asset.minHorizonDays
  );

  // For very short horizons (< 90 days), bias to liquid mega caps / ETFs
  if (effectiveHorizonDays < 90) {
    const shortHorizonAssets = horizonFiltered.filter(
      (asset) => asset.symbol === "SPY" || asset.symbol === "AAPL"
    );
    // Apply cap even for short horizons
    return shortHorizonAssets
      .sort((a, b) => a.symbol.localeCompare(b.symbol))
      .slice(0, MAX_ASSETS_PER_STRATEGY);
  }

  // Select based on risk bucket
  let selected: AssetUniverseEntry[];
  switch (riskBucket) {
    case "LOW":
      // Prefer LOW or MEDIUM risk, avoid HIGH
      selected = horizonFiltered.filter(
        (asset) => asset.riskBucket === "LOW" || asset.riskBucket === "MEDIUM"
      );
      break;
    
    case "MEDIUM":
      // Blend LOW + MEDIUM + some HIGH (but avoid DOGEUSD unless explicitly allowed)
      selected = horizonFiltered.filter(
        (asset) => asset.symbol !== "DOGEUSD"
      );
      break;
    
    case "HIGH":
      // Allow HIGH riskBucket assets heavily, optionally keep small ballast
      selected = horizonFiltered;
      break;
    
    default:
      selected = horizonFiltered.filter((asset) => asset.riskBucket === "MEDIUM");
  }

  // If we have fewer than MIN_ASSETS_PER_STRATEGY, try to backfill from slightly looser criteria
  if (selected.length < MIN_ASSETS_PER_STRATEGY && riskBucket === "LOW") {
    // For LOW risk, allow some MEDIUM risk assets if needed
    const backfill = horizonFiltered.filter(
      (asset) => asset.riskBucket === "MEDIUM" && !selected.find((s) => s.symbol === asset.symbol)
    );
    selected = [...selected, ...backfill];
  } else if (selected.length < MIN_ASSETS_PER_STRATEGY && riskBucket === "MEDIUM") {
    // For MEDIUM risk, allow some HIGH risk assets (except DOGEUSD) if needed
    const backfill = horizonFiltered.filter(
      (asset) => asset.riskBucket === "HIGH" && asset.symbol !== "DOGEUSD" && !selected.find((s) => s.symbol === asset.symbol)
    );
    selected = [...selected, ...backfill];
  }

  // Apply MAX_ASSETS_PER_STRATEGY cap: sort deterministically by symbol, then take first N
  const capped = selected
    .sort((a, b) => a.symbol.localeCompare(b.symbol))
    .slice(0, MAX_ASSETS_PER_STRATEGY);

  // Log warning if we ended up with fewer than MIN_ASSETS_PER_STRATEGY
  if (capped.length < MIN_ASSETS_PER_STRATEGY && selected.length > 0) {
    console.warn(
      `[basketBuilder] Only ${capped.length} assets selected (target: ${MIN_ASSETS_PER_STRATEGY}), ` +
      `for riskBucket: ${riskBucket}, horizon: ${effectiveHorizonDays} days`
    );
  }

  return capped;
}

/**
 * Assign allocations based on risk bucket
 */
function assignAllocations(
  selectedAssets: AssetUniverseEntry[],
  riskBucket: "LOW" | "MEDIUM" | "HIGH"
): AssetAllocation[] {
  // Define allocation templates for each risk bucket
  const allocationTemplates: Record<
    "LOW" | "MEDIUM" | "HIGH",
    Array<{ symbol: string; allocation: number }>
  > = {
    LOW: [
      { symbol: "SPY", allocation: 50 },
      { symbol: "AAPL", allocation: 30 },
      { symbol: "GDX", allocation: 20 },
    ],
    MEDIUM: [
      { symbol: "SPY", allocation: 35 },
      { symbol: "AAPL", allocation: 25 },
      { symbol: "TSLA", allocation: 20 },
      { symbol: "BTCUSD", allocation: 20 },
    ],
    HIGH: [
      { symbol: "BTCUSD", allocation: 30 },
      { symbol: "ETHUSD", allocation: 25 },
      { symbol: "TSLA", allocation: 25 },
      { symbol: "DOGEUSD", allocation: 20 },
    ],
  };

  const template = allocationTemplates[riskBucket];
  const allocations: AssetAllocation[] = [];

  // Map template to actual selected assets
  for (const templateItem of template) {
    const asset = selectedAssets.find((a) => a.symbol === templateItem.symbol);
    if (asset) {
      allocations.push({
        symbol: asset.symbol,
        name: asset.name,
        type: asset.type === "STOCK" ? "Stock" : asset.type === "ETF" ? "ETF" : "Crypto",
        allocation: templateItem.allocation,
      });
    }
  }

  // If we don't have enough assets from template, distribute remaining among selected
  if (allocations.length === 0 && selectedAssets.length > 0) {
    // Fallback: equal distribution
    const equalAllocation = 100 / selectedAssets.length;
    for (const asset of selectedAssets.slice(0, 5)) {
      allocations.push({
        symbol: asset.symbol,
        name: asset.name,
        type: asset.type === "STOCK" ? "Stock" : asset.type === "ETF" ? "ETF" : "Crypto",
        allocation: Math.round(equalAllocation * 10) / 10, // Round to 1 decimal
      });
    }
    // Adjust last item to sum to 100
    const sum = allocations.reduce((acc, a) => acc + a.allocation, 0);
    if (allocations.length > 0) {
      allocations[allocations.length - 1].allocation += 100 - sum;
    }
  } else if (allocations.length > 0) {
    // Ensure allocations sum to 100 (handle rounding)
    const sum = allocations.reduce((acc, a) => acc + a.allocation, 0);
    if (Math.abs(sum - 100) > 0.1 && allocations.length > 0) {
      allocations[allocations.length - 1].allocation += 100 - sum;
    }
  }

  return allocations;
}

/**
 * Build default asset basket for a strategy
 */
export async function buildDefaultAssetBasketForStrategy(strategyId: string): Promise<void> {
  // Fetch strategy with user relation
  const strategy = await prisma.strategy.findUnique({
    where: { id: strategyId },
    include: { user: true },
  });

  if (!strategy) {
    throw new Error(`Strategy not found: ${strategyId}`);
  }

  // 1) Derive risk bucket from risk_score or user profile
  const riskBucket = deriveRiskBucket(
    strategy.riskScore,
    strategy.user.riskTolerance as RiskTolerance | undefined
  );

  // 2) Derive horizon bucket from investment_horizon_days or user.time_horizon
  // Type assertion needed due to Prisma type inference limitations
  const investmentHorizonDays = (strategy as any).investmentHorizonDays as number | null | undefined;
  const effectiveHorizonDays = deriveEffectiveHorizon(
    investmentHorizonDays ?? null,
    strategy.user.timeHorizon as TimeHorizon | undefined
  );

  // 3) Select assets from ASSET_UNIVERSE according to these buckets
  const selectedAssets = selectAssetsForRiskBucket(riskBucket, effectiveHorizonDays);

  if (selectedAssets.length === 0) {
    console.warn(
      `No assets selected for strategy ${strategyId} (riskBucket: ${riskBucket}, horizon: ${effectiveHorizonDays} days)`
    );
    return;
  }

  // 4) Assign target allocations that sum to 100
  const allocations = assignAllocations(selectedAssets, riskBucket);

  if (allocations.length === 0) {
    console.warn(`No allocations generated for strategy ${strategyId}`);
    return;
  }

  // 5) Persist to strategy_assets table
  // Delete existing assets first (idempotent)
  // Type assertion needed due to Prisma client type inference
  await (prisma as any).strategyAsset.deleteMany({
    where: { strategyId: strategy.id },
  });

  // Create new assets
  await (prisma as any).strategyAsset.createMany({
    data: allocations.map((alloc) => ({
      strategyId: strategy.id,
      symbol: alloc.symbol,
      name: alloc.name,
      type: alloc.type,
      allocation: alloc.allocation,
    })),
  });

  console.log(
    `Built asset basket for strategy ${strategyId}: ${allocations.length} assets (riskBucket: ${riskBucket}, horizon: ${effectiveHorizonDays} days)`
  );
}

