import { subDays, startOfDay } from "date-fns";
import { prisma } from "@/lib/prisma";
import { ASSET_UNIVERSE } from "@/lib/assetUniverse";

type Timeframe = "1d";

interface GeneratePriceSeriesParams {
  symbol: string;
  timeframe: Timeframe;
  days: number; // how many days back from today
  basePrice?: number; // starting price hint
  volatility?: number; // e.g. 0.02 = 2% daily vol
  source?: string; // e.g. "DEV_SYNTHETIC"
}

/**
 * Get default base price for a symbol based on Asset Universe
 */
function getDefaultBasePrice(symbol: string): number {
  const symbolUpper = symbol.toUpperCase();
  
  // First, try to find the symbol in Asset Universe
  const asset = ASSET_UNIVERSE.find((a) => a.symbol.toUpperCase() === symbolUpper);
  
  if (asset) {
    // Use asset type and risk bucket to determine reasonable base price
    switch (asset.type) {
      case "CRYPTO":
        // Crypto prices vary widely, use risk bucket as guide
        switch (asset.riskBucket) {
          case "HIGH":
            // Major cryptos (BTC, ETH) vs smaller ones
            if (symbolUpper.includes("BTC")) return 60_000;
            if (symbolUpper.includes("ETH")) return 3_000;
            if (symbolUpper.includes("SOL")) return 150;
            if (symbolUpper.includes("DOGE")) return 0.10;
            if (symbolUpper.includes("ADA")) return 0.50;
            if (symbolUpper.includes("XRP")) return 0.60;
            if (symbolUpper.includes("MATIC")) return 0.80;
            return 100; // fallback for unknown crypto
          default:
            return 1_000;
        }
      case "STOCK":
        // Stock prices based on risk bucket
        switch (asset.riskBucket) {
          case "LOW":
            return 150; // Defensive stocks like JNJ
          case "MEDIUM":
            return 200; // Most large-cap stocks
          case "HIGH":
            return 300; // Growth/volatile stocks
          default:
            return 200;
        }
      case "ETF":
        // ETF prices vary, use risk bucket
        switch (asset.riskBucket) {
          case "LOW":
            return 400; // SPY, GLD, VOO, DIA
          case "MEDIUM":
            return 200; // QQQ, GDX, IWM
          case "HIGH":
            return 100;
          default:
            return 300;
        }
      case "INDEX":
        // Index proxies (like SPX using SPY)
        return 450;
      default:
        return 100;
    }
  }
  
  // Legacy support for old crypto symbols (normalize them)
  const legacyMap: Record<string, number> = {
    BTC: 60_000,
    ETH: 3_000,
    SOL: 150,
    DOGE: 0.10,
  };
  if (legacyMap[symbolUpper]) {
    return legacyMap[symbolUpper];
  }
  
  // Fallback to 100 if unknown
  return 100;
}

/**
 * Get default volatility for a symbol based on Asset Universe risk bucket
 */
function getDefaultVolatility(symbol: string): number {
  const symbolUpper = symbol.toUpperCase();
  
  // First, try to find the symbol in Asset Universe
  const asset = ASSET_UNIVERSE.find((a) => a.symbol.toUpperCase() === symbolUpper);
  
  if (asset) {
    // Use risk bucket directly to determine volatility
    switch (asset.riskBucket) {
      case "LOW":
        return 0.02; // 2% daily vol (SPY, GLD, JNJ, VOO, DIA)
      case "MEDIUM":
        return 0.03; // 3% daily vol (most stocks, QQQ, GDX)
      case "HIGH":
        return 0.06; // 6% daily vol (crypto, TSLA, NVDA, META)
      default:
        return 0.03; // Default to medium
    }
  }
  
  // Legacy support: check if it's a crypto symbol (old format)
  const legacyCrypto = ["BTC", "ETH", "SOL", "DOGE"];
  if (legacyCrypto.includes(symbolUpper) || symbolUpper.includes("USD")) {
    return 0.06; // 6% daily vol for crypto
  }
  
  // Default medium volatility for unknown symbols
  return 0.03;
}

/**
 * Generate a random number from a normal distribution (Box-Muller transform)
 */
function randomNormal(mean: number = 0, stdDev: number = 1): number {
  const u1 = Math.random();
  const u2 = Math.random();
  const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return z0 * stdDev + mean;
}

/**
 * Generate and store a price series for a symbol
 */
export async function generateAndStorePriceSeries(
  params: GeneratePriceSeriesParams
): Promise<number> {
  const {
    symbol,
    timeframe,
    days,
    basePrice,
    volatility,
    source = "DEV_SYNTHETIC",
  } = params;

  // Determine base price and volatility
  const startPrice = basePrice ?? getDefaultBasePrice(symbol);
  const dailyVol = volatility ?? getDefaultVolatility(symbol);

  // Compute date range (from today - days to today)
  const today = new Date();
  const startDate = subDays(today, days);
  
  // Generate price path
  let currentPrice = startPrice;
  const bars: Array<{
    symbol: string;
    timeframe: string;
    timestamp: Date;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
    source: string;
  }> = [];

  // Generate one bar per day
  for (let i = 0; i < days; i++) {
    const barDate = subDays(today, days - i - 1);
    const barTimestamp = startOfDay(barDate);

    // Generate daily return (normal distribution with mean 0, std = volatility)
    const dailyReturn = randomNormal(0, dailyVol);
    
    // Calculate OHLC
    const open = i === 0 ? startPrice : bars[i - 1].close;
    const close = open * (1 + dailyReturn);
    
    // High and low are around the open/close range with some randomness
    const priceRange = Math.abs(close - open);
    const high = Math.max(open, close) + priceRange * (0.3 + Math.random() * 0.2);
    const low = Math.min(open, close) - priceRange * (0.3 + Math.random() * 0.2);
    
    // Volume: random plausible number (scaled by price)
    const baseVolume = 1_000_000;
    const volume = baseVolume * (0.5 + Math.random()) * (currentPrice / 100);

    bars.push({
      symbol,
      timeframe,
      timestamp: barTimestamp,
      open: Math.round(open * 100) / 100, // round to 2 decimals
      high: Math.round(high * 100) / 100,
      low: Math.round(low * 100) / 100,
      close: Math.round(close * 100) / 100,
      volume: Math.round(volume),
      source,
    });

    currentPrice = close;
  }

  // Insert bars into database (respecting unique constraint)
  // Use createMany with skipDuplicates for efficiency
  try {
    const result = await prisma.price.createMany({
      data: bars.map((bar) => ({
        symbol: bar.symbol,
        timeframe: bar.timeframe,
        timestamp: bar.timestamp,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        volume: bar.volume,
        source: bar.source,
      })),
      skipDuplicates: true, // Skip if (symbol, timeframe, timestamp) already exists
    });

    return result.count;
  } catch (error) {
    console.error(`Error creating prices for ${symbol}:`, error);
    // Fallback: try individual inserts
    let createdCount = 0;
    for (const bar of bars) {
      try {
        await prisma.price.create({
          data: {
            symbol: bar.symbol,
            timeframe: bar.timeframe,
            timestamp: bar.timestamp,
            open: bar.open,
            high: bar.high,
            low: bar.low,
            close: bar.close,
            volume: bar.volume,
            source: bar.source,
          },
        });
        createdCount++;
      } catch (err) {
        // Skip duplicates or other errors
        if (err instanceof Error && err.message.includes("Unique constraint")) {
          // Duplicate, skip
          continue;
        }
        console.error(
          `Error creating price for ${bar.symbol} at ${bar.timestamp}:`,
          err
        );
      }
    }
    return createdCount;
  }
}

