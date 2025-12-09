/**
 * Helper script to check which symbols are available on Twelve Data free plan
 * Run this to verify which assets we can add to the Asset Universe
 */

import { ASSET_UNIVERSE } from "./assetUniverse";

const TWELVEDATA_BASE_URL = "https://api.twelvedata.com";

interface SymbolCheckResult {
  symbol: string;
  internalSymbol: string;
  available: boolean;
  error?: string;
  message?: string;
}

/**
 * Check if a symbol is available on Twelve Data
 */
async function checkSymbolAvailability(
  internalSymbol: string,
  externalSymbol: string
): Promise<SymbolCheckResult> {
  const apiKey = process.env.TWELVEDATA_API_KEY;

  if (!apiKey) {
    return {
      symbol: externalSymbol,
      internalSymbol,
      available: false,
      error: "TWELVEDATA_API_KEY not set",
    };
  }

  try {
    // Try to fetch a single day of data to check if symbol is available
    const url = `${TWELVEDATA_BASE_URL}/time_series?symbol=${encodeURIComponent(
      externalSymbol
    )}&interval=1day&outputsize=1&apikey=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url);
    const json = await res.json();

    if (json.status === "ok" && json.values && Array.isArray(json.values)) {
      return {
        symbol: externalSymbol,
        internalSymbol,
        available: true,
      };
    } else if (json.code === 404 || json.message?.includes("Grow plan")) {
      return {
        symbol: externalSymbol,
        internalSymbol,
        available: false,
        error: json.message || "Requires paid plan",
      };
    } else {
      return {
        symbol: externalSymbol,
        internalSymbol,
        available: false,
        error: json.message || "Unknown error",
      };
    }
  } catch (error) {
    return {
      symbol: externalSymbol,
      internalSymbol,
      available: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Check all symbols in Asset Universe for availability
 */
export async function checkAllAssetUniverseSymbols(): Promise<
  SymbolCheckResult[]
> {
  const results: SymbolCheckResult[] = [];

  for (const asset of ASSET_UNIVERSE) {
    const externalSymbol = asset.externalSymbol || asset.symbol;
    const result = await checkSymbolAvailability(asset.symbol, externalSymbol);
    results.push(result);

    // Delay to avoid rate limiting (free plan: 8 calls/minute = ~7.5 seconds between calls)
    // Wait 8 seconds between calls to stay safely under the limit
    await new Promise((resolve) => setTimeout(resolve, 8000));
  }

  return results;
}

/**
 * Check a list of candidate symbols for availability
 */
export async function checkCandidateSymbols(
  candidates: Array<{ symbol: string; externalSymbol?: string; name: string }>
): Promise<SymbolCheckResult[]> {
  const results: SymbolCheckResult[] = [];

  for (const candidate of candidates) {
    const externalSymbol = candidate.externalSymbol || candidate.symbol;
    const result = await checkSymbolAvailability(
      candidate.symbol,
      externalSymbol
    );
    results.push(result);

    // Delay to avoid rate limiting (free plan: 8 calls/minute = ~7.5 seconds between calls)
    // Wait 8 seconds between calls to stay safely under the limit
    await new Promise((resolve) => setTimeout(resolve, 8000));
  }

  return results;
}

