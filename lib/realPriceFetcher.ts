import { prisma } from "@/lib/prisma";
import { ASSET_UNIVERSE } from "@/lib/assetUniverse";

const TWELVEDATA_BASE_URL = "https://api.twelvedata.com";

/**
 * Normalize legacy crypto symbols to new internal format
 * Maps "BTC" -> "BTCUSD", "ETH" -> "ETHUSD", etc.
 * Returns the symbol as-is if it's already in the new format or not a crypto symbol
 */
function normalizeInternalSymbol(symbol: string): string {
  const symbolUpper = symbol.toUpperCase();
  
  // Legacy crypto symbol mappings
  const legacyCryptoMap: Record<string, string> = {
    "BTC": "BTCUSD",
    "ETH": "ETHUSD",
    "SOL": "SOLUSD",
    "DOGE": "DOGEUSD",
  };
  
  // If it's a legacy symbol, map it to the new format
  if (legacyCryptoMap[symbolUpper]) {
    return legacyCryptoMap[symbolUpper];
  }
  
  // Otherwise, check if it exists in asset universe (new format)
  const asset = ASSET_UNIVERSE.find((a) => a.symbol === symbolUpper);
  if (asset) {
    return asset.symbol;
  }
  
  // Default: return uppercase version
  return symbolUpper;
}

/**
 * Get external symbol for Twelve Data API from internal symbol
 * For crypto, maps "BTCUSD" -> "BTC/USD"
 * For indices, maps "SPX" -> "INDEXSP: .INX" (S&P 500 index)
 * For stocks/ETFs, returns the symbol as-is
 */
function getExternalSymbolFor(symbol: string): string {
  // First normalize the symbol to ensure we're using the new format
  const normalizedSymbol = normalizeInternalSymbol(symbol);
  
  const asset = ASSET_UNIVERSE.find((a) => a.symbol === normalizedSymbol);
  if (asset?.externalSymbol) {
    return asset.externalSymbol;
  }
  // Default: use the normalized symbol as-is (for stocks/ETFs)
  return normalizedSymbol;
}

interface OhlcBar {
  timestamp: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface RefreshPriceResult {
  symbols: string[];
  barsInserted: number;
  skipped: boolean;
}

/**
 * Refresh recent prices for all symbols used in strategy_assets
 * Uses Twelve Data API to fetch real price data
 */
export async function refreshRecentPricesForUniverse({
  daysFallback = 60,
  timeframe = "1d",
}: {
  daysFallback?: number;
  timeframe?: "1d";
}): Promise<RefreshPriceResult> {
  const apiKey = process.env.TWELVEDATA_API_KEY;

  if (!apiKey) {
    console.warn(
      "[realPriceFetcher] TWELVEDATA_API_KEY not set; skipping real price refresh."
    );
    return { symbols: [], barsInserted: 0, skipped: true };
  }

  // 1) Get distinct symbols from strategy_assets
  const strategyAssets = await prisma.strategyAsset.findMany({
    distinct: ["symbol"],
    select: { symbol: true },
  });

  const symbols = strategyAssets.map((s) => s.symbol);

  if (!symbols.length) {
    return { symbols: [], barsInserted: 0, skipped: false };
  }

  let totalBarsInserted = 0;

  for (const symbol of symbols) {
    const inserted = await refreshSymbolPrices(
      symbol,
      apiKey,
      daysFallback,
      timeframe
    );
    totalBarsInserted += inserted;
  }

  return {
    symbols,
    barsInserted: totalBarsInserted,
    skipped: false,
  };
}

/**
 * Refresh prices for a single symbol from Twelve Data
 * Exported for use in dev seed endpoints
 */
export async function refreshSymbolPrices(
  symbol: string,
  apiKey: string,
  daysFallback: number,
  timeframe: "1d"
): Promise<number> {
  // Normalize symbol first (handles legacy crypto symbols like "BTC" -> "BTCUSD")
  const normalizedSymbol = normalizeInternalSymbol(symbol);
  
  // 1) Find last timestamp we have for this symbol (using normalized symbol)
  const lastPrice = await prisma.price.findFirst({
    where: { symbol: normalizedSymbol, timeframe },
    orderBy: { timestamp: "desc" },
  });

  let startDate: string;
  if (lastPrice) {
    // Fetch from lastPrice.timestamp - 1 day to cover any gaps
    const from = new Date(lastPrice.timestamp);
    from.setDate(from.getDate() - 1);
    startDate = from.toISOString().slice(0, 10); // YYYY-MM-DD
  } else {
    // No data yet: backfill daysFallback days
    const from = new Date();
    from.setDate(from.getDate() - daysFallback);
    startDate = from.toISOString().slice(0, 10);
  }

  // 2) Call Twelve Data /time_series for this symbol, 1day candles
  // Map internal symbol to external symbol for Twelve Data (uses normalized symbol internally)
  const asset = ASSET_UNIVERSE.find((a) => a.symbol === normalizedSymbol);
  let externalSymbol = getExternalSymbolFor(normalizedSymbol);
  
  // For crypto, try alternative formats if the standard format fails
  // Some APIs might need "BTCUSD" instead of "BTC/USD" for time series
  // We'll try the standard format first, and if it fails, the error will indicate it needs a paid plan
  
  const url = `${TWELVEDATA_BASE_URL}/time_series?symbol=${encodeURIComponent(
    externalSymbol
  )}&interval=1day&start_date=${startDate}&apikey=${encodeURIComponent(
    apiKey
  )}`;

  console.log("[refreshSymbolPrices] Fetching Twelve Data for", {
    original: symbol,
    normalized: normalizedSymbol,
    external: externalSymbol,
    startDate,
    timeframe,
    url: url.replace(/apikey=[^&]+/, "apikey=***"), // Log URL without exposing API key
  });

  try {
    const res = await fetch(url);

    if (!res.ok) {
      console.error(
        `[refreshSymbolPrices] Failed to fetch prices for ${normalizedSymbol} (${externalSymbol}): ${res.status} ${res.statusText}`
      );
      return 0;
    }

    const json = await res.json();

    // Check for API errors
    if (json.status && json.status !== "ok") {
      const errorMsg = json.message || "Unknown error";
      const isCrypto = normalizedSymbol.includes("USD") && normalizedSymbol.length > 4;
      
      console.error(`[refreshSymbolPrices] API error for ${normalizedSymbol} (${externalSymbol}):`, {
        status: json.status,
        message: errorMsg,
        code: json.code,
        isCrypto,
        note: isCrypto ? "Crypto time series may require a paid Twelve Data plan" : undefined,
      });
      return 0;
    }

    // Handle case where API returns error message
    if (json.message) {
      const isCrypto = normalizedSymbol.includes("USD") && normalizedSymbol.length > 4;
      console.error(
        `[refreshSymbolPrices] API error message for ${normalizedSymbol} (${externalSymbol}):`,
        json.message,
        isCrypto ? "(Note: Crypto time series may require a paid Twelve Data plan)" : "",
        json
      );
      return 0;
    }

    // Check if response has meta field (Twelve Data includes this)
    if (json.meta) {
      console.log(`[refreshSymbolPrices] Response meta for ${normalizedSymbol} (${externalSymbol}):`, {
        symbol: json.meta.symbol,
        interval: json.meta.interval,
        currency: json.meta.currency_base,
        exchange: json.meta.exchange,
      });
    }

    const values = json.values as
      | Array<{
          datetime: string;
          open: string;
          high: string;
          low: string;
          close: string;
          volume?: string;
        }>
      | undefined;

    if (!values || !Array.isArray(values)) {
      console.warn(
        `[refreshSymbolPrices] No values array returned for ${normalizedSymbol} (${externalSymbol}). Response:`,
        JSON.stringify(json, null, 2)
      );
      return 0;
    }

    if (values.length === 0) {
      console.warn(
        `[refreshSymbolPrices] Empty values array for ${normalizedSymbol} (${externalSymbol})`
      );
      return 0;
    }

    // Map Twelve Data response to our Price model format
    // Store using normalized symbol to ensure consistency
    const rows = values
      .map((v) => {
        try {
          const ts = new Date(v.datetime); // Twelve Data uses ISO-like strings
          if (isNaN(ts.getTime())) {
            console.warn(
              `[refreshSymbolPrices] Invalid timestamp for ${normalizedSymbol}: ${v.datetime}`
            );
            return null;
          }

          return {
            symbol: normalizedSymbol, // Use normalized symbol for storage
            timeframe,
            timestamp: ts,
            open: parseFloat(v.open),
            high: parseFloat(v.high),
            low: parseFloat(v.low),
            close: parseFloat(v.close),
            volume: v.volume ? parseFloat(v.volume) : null,
            source: "TWELVE_DATA",
            createdAt: new Date(),
            updatedAt: new Date(),
          };
        } catch (error) {
          console.warn(
            `[refreshSymbolPrices] Error parsing price data for ${normalizedSymbol}:`,
            error
          );
          return null;
        }
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (!rows.length) {
      return 0;
    }

    // Insert into database with skipDuplicates
    const result = await prisma.price.createMany({
      data: rows,
      skipDuplicates: true,
    });

    console.log(
      `[refreshSymbolPrices] Inserted ${result.count} price bars for ${normalizedSymbol} (${externalSymbol})`
    );

    return result.count;
  } catch (error) {
    console.error(
      `[refreshSymbolPrices] Error fetching prices for ${normalizedSymbol}:`,
      error
    );
    return 0;
  }
}

/**
 * Ensure fresh prices (≤ maxAgeMinutes old) for a set of symbols
 * Fetches from Twelve Data if prices are stale or missing
 */
export async function ensureFreshPricesForSymbols(
  symbols: string[],
  options?: { maxAgeMinutes?: number; timeframe?: string }
): Promise<{ symbolsFetched: string[]; barsInserted: number }> {
  const apiKey = process.env.TWELVEDATA_API_KEY;
  const maxAgeMinutes = options?.maxAgeMinutes ?? 15;
  const timeframe = options?.timeframe ?? "1min";

  if (!apiKey) {
    console.warn(
      "[ensureFreshPricesForSymbols] TWELVEDATA_API_KEY not set; skipping price refresh."
    );
    return { symbolsFetched: [], barsInserted: 0 };
  }

  if (symbols.length === 0) {
    return { symbolsFetched: [], barsInserted: 0 };
  }

  const now = new Date();
  const maxAgeMs = maxAgeMinutes * 60 * 1000;
  const symbolsToFetch: string[] = [];
  let totalBarsInserted = 0;

  // Normalize all symbols to new format first
  const normalizedSymbols = symbols.map(normalizeInternalSymbol);
  const uniqueNormalizedSymbols = [...new Set(normalizedSymbols)];

  // Check each normalized symbol for freshness
  for (const normalizedSymbol of uniqueNormalizedSymbols) {
    const latest = await prisma.price.findFirst({
      where: { symbol: normalizedSymbol, timeframe },
      orderBy: { timestamp: "desc" },
    });

    const needsFetch =
      !latest || now.getTime() - latest.timestamp.getTime() > maxAgeMs;

    if (needsFetch) {
      symbolsToFetch.push(normalizedSymbol);
    }
  }

  // Fetch prices for symbols that need updating (using normalized symbols)
  for (const normalizedSymbol of symbolsToFetch) {
    const inserted = await fetchIntradayPrices(normalizedSymbol, apiKey, timeframe);
    totalBarsInserted += inserted;
  }

  return {
    symbolsFetched: symbolsToFetch,
    barsInserted: totalBarsInserted,
  };
}

/**
 * Fetch intraday prices for a symbol from Twelve Data
 */
async function fetchIntradayPrices(
  symbol: string,
  apiKey: string,
  timeframe: string
): Promise<number> {
  // Map our timeframe to Twelve Data interval
  const intervalMap: Record<string, string> = {
    "1min": "1min",
    "5min": "5min",
    "15min": "15min",
    "30min": "30min",
    "1h": "1hour",
    "1d": "1day",
  };

  const interval = intervalMap[timeframe] || "1min";
  const outputsize = timeframe === "1d" ? 2 : 30; // For daily, we only need 2 bars for 24h comparison

  // Map internal symbol to external symbol for Twelve Data
  const externalSymbol = getExternalSymbolFor(symbol);
  
  const url = `${TWELVEDATA_BASE_URL}/time_series?symbol=${encodeURIComponent(
    externalSymbol
  )}&interval=${interval}&outputsize=${outputsize}&apikey=${encodeURIComponent(
    apiKey
  )}`;

  console.log("[fetchIntradayPrices] Fetching Twelve Data for", {
    internal: symbol,
    external: externalSymbol,
    timeframe,
    interval,
    url: url.replace(/apikey=[^&]+/, "apikey=***"), // Log URL without exposing API key
  });

  try {
    const res = await fetch(url);

    if (!res.ok) {
      console.error(
        `[fetchIntradayPrices] Failed to fetch prices for ${symbol}: ${res.status}`
      );
      return 0;
    }

    const json = await res.json();

    // Enhanced error logging for debugging
    if (json.status && json.status !== "ok") {
      console.error(`[fetchIntradayPrices] API error for ${symbol} (${externalSymbol}):`, {
        status: json.status,
        message: json.message,
        code: json.code,
        fullResponse: json,
      });
      return 0;
    }

    if (json.message) {
      console.error(
        `[fetchIntradayPrices] API error message for ${symbol} (${externalSymbol}):`,
        json.message,
        json
      );
      return 0;
    }

    // Check if response has meta field (Twelve Data includes this)
    if (json.meta) {
      console.log(`[fetchIntradayPrices] Response meta for ${symbol} (${externalSymbol}):`, {
        symbol: json.meta.symbol,
        interval: json.meta.interval,
        currency: json.meta.currency_base,
        exchange: json.meta.exchange,
      });
    }

    const values = json.values as
      | Array<{
          datetime: string;
          open: string;
          high: string;
          low: string;
          close: string;
          volume?: string;
        }>
      | undefined;

    if (!values || !Array.isArray(values)) {
      console.warn(
        `[fetchIntradayPrices] No values array returned for ${symbol} (${externalSymbol}). Response:`,
        JSON.stringify(json, null, 2)
      );
      return 0;
    }

    if (values.length === 0) {
      console.warn(
        `[fetchIntradayPrices] Empty values array for ${symbol} (${externalSymbol})`
      );
      return 0;
    }

    // Map Twelve Data response to our Price model format
    const rows = values
      .map((v) => {
        try {
          const ts = new Date(v.datetime);
          if (isNaN(ts.getTime())) {
            console.warn(
              `[fetchIntradayPrices] Invalid timestamp for ${symbol}: ${v.datetime}`
            );
            return null;
          }

          return {
            symbol,
            timeframe,
            timestamp: ts,
            open: parseFloat(v.open),
            high: parseFloat(v.high),
            low: parseFloat(v.low),
            close: parseFloat(v.close),
            volume: v.volume ? parseFloat(v.volume) : null,
            source: "TWELVE_DATA",
            createdAt: new Date(),
            updatedAt: new Date(),
          };
        } catch (error) {
          console.warn(
            `[fetchIntradayPrices] Error parsing price data for ${symbol}:`,
            error
          );
          return null;
        }
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (!rows.length) {
      return 0;
    }

    // Insert into database with skipDuplicates
    const result = await prisma.price.createMany({
      data: rows,
      skipDuplicates: true,
    });

    console.log(
      `[fetchIntradayPrices] Inserted ${result.count} price bars for ${symbol} (${timeframe})`
    );

    return result.count;
  } catch (error) {
    console.error(
      `[fetchIntradayPrices] Error fetching prices for ${symbol}:`,
      error
    );
    return 0;
  }
}

/**
 * Get current price and 24h change percentage for a set of symbols
 * Uses daily timeframe ("1d") for 24h performance calculation
 */
export async function getCurrentAnd24hChangeForSymbols(
  symbols: string[]
): Promise<
  Record<string, { currentPrice: number | null; change24hPct: number }>
> {
  const result: Record<
    string,
    { currentPrice: number | null; change24hPct: number }
  > = {};

  if (symbols.length === 0) {
    return result;
  }

  // Normalize all symbols to new format first
  const normalizedSymbols = symbols.map(normalizeInternalSymbol);
  const uniqueNormalizedSymbols = [...new Set(normalizedSymbols)];

  // Ensure we have daily data for these symbols (at least 2 bars for 24h comparison)
  const apiKey = process.env.TWELVEDATA_API_KEY;
  if (apiKey) {
    for (const normalizedSymbol of uniqueNormalizedSymbols) {
      const dailyDataCount = await prisma.price.count({
        where: { symbol: normalizedSymbol, timeframe: "1d" },
      });

      if (dailyDataCount < 2) {
        console.log(
          `[getCurrentAnd24hChangeForSymbols] Fetching daily data for ${normalizedSymbol} (have ${dailyDataCount}, need at least 2)`
        );
        await fetchIntradayPrices(normalizedSymbol, apiKey, "1d");
      }
    }
  }

  // Query all daily prices for these normalized symbols
  const rows = await prisma.price.findMany({
    where: {
      symbol: { in: uniqueNormalizedSymbols },
      timeframe: "1d",
    },
    orderBy: { timestamp: "desc" },
  });

  // Group by symbol and find latest + previous (24h ago)
  // Map results back to original symbols (for backward compatibility)
  const symbolMap = new Map<string, string>();
  symbols.forEach((orig, idx) => {
    symbolMap.set(normalizedSymbols[idx], orig);
  });

  for (const originalSymbol of symbols) {
    const normalizedSymbol = normalizeInternalSymbol(originalSymbol);
    const symbolRows = rows
      .filter((r) => r.symbol === normalizedSymbol)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    if (symbolRows.length === 0) {
      result[originalSymbol] = { currentPrice: null, change24hPct: 0 };
      continue;
    }

    const latest = symbolRows[0];
    const previous = symbolRows.length > 1 ? symbolRows[1] : null;

    const currentPrice = latest.close;
    const change24hPct =
      previous && previous.close > 0
        ? (latest.close - previous.close) / previous.close
        : 0;

    result[originalSymbol] = { currentPrice, change24hPct };
  }

  return result;
}

