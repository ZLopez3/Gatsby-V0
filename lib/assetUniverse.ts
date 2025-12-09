export type AssetType = "STOCK" | "ETF" | "CRYPTO" | "INDEX";

export interface AssetUniverseEntry {
  symbol: string; // internal symbol used across app (e.g. "BTCUSD", "AAPL")
  name: string;
  type: AssetType;
  // rough risk / volatility classification
  riskBucket: "LOW" | "MEDIUM" | "HIGH";
  // minimum recommended horizon in days
  minHorizonDays: number;
  // optional tags (e.g. "US_LARGE_CAP", "GOLD", "L1_CRYPTO")
  tags?: string[];
  // external symbol for Twelve Data API (e.g. "BTC/USD" for crypto, same as symbol for stocks/ETFs)
  externalSymbol?: string;
}

export const ASSET_UNIVERSE: AssetUniverseEntry[] = [
  // Indices - Note: SPX (S&P 500 index) requires paid plan on Twelve Data
  // Using SPY (SPDR S&P 500 ETF) as benchmark proxy instead
  {
    symbol: "SPX",
    name: "S&P 500 Index",
    type: "INDEX",
    riskBucket: "LOW",
    minHorizonDays: 90,
    tags: ["INDEX", "US_LARGE_CAP", "BENCHMARK"],
    externalSymbol: "SPY", // Use SPY ETF as proxy (SPX requires paid plan)
  },
  // ETFs
  {
    symbol: "SPY",
    name: "SPDR S&P 500 ETF",
    type: "ETF",
    riskBucket: "LOW",
    minHorizonDays: 90,
    tags: ["ETF", "US_LARGE_CAP", "CORE"],
  },
  {
    symbol: "QQQ",
    name: "Invesco QQQ Trust",
    type: "ETF",
    riskBucket: "MEDIUM",
    minHorizonDays: 90,
    tags: ["ETF", "US_TECH", "GROWTH"],
  },
  {
    symbol: "GLD",
    name: "SPDR Gold Shares",
    type: "ETF",
    riskBucket: "LOW",
    minHorizonDays: 90,
    tags: ["ETF", "GOLD"],
  },
  {
    symbol: "GDX",
    name: "VanEck Gold Miners ETF",
    type: "ETF",
    riskBucket: "MEDIUM",
    minHorizonDays: 90,
    tags: ["ETF", "GOLD_MINERS"],
  },
  // Large-cap stocks
  {
    symbol: "AAPL",
    name: "Apple Inc.",
    type: "STOCK",
    riskBucket: "MEDIUM",
    minHorizonDays: 90,
    tags: ["STOCK", "US_LARGE_CAP", "TECH"],
  },
  {
    symbol: "MSFT",
    name: "Microsoft Corp.",
    type: "STOCK",
    riskBucket: "MEDIUM",
    minHorizonDays: 90,
    tags: ["STOCK", "US_LARGE_CAP", "TECH"],
  },
  {
    symbol: "TSLA",
    name: "Tesla Inc.",
    type: "STOCK",
    riskBucket: "HIGH",
    minHorizonDays: 180,
    tags: ["STOCK", "GROWTH", "VOLATILE"],
  },
  {
    symbol: "NVDA",
    name: "NVIDIA Corp.",
    type: "STOCK",
    riskBucket: "HIGH",
    minHorizonDays: 180,
    tags: ["STOCK", "GROWTH", "AI"],
  },
  {
    symbol: "GOOGL",
    name: "Alphabet Inc. (Google)",
    type: "STOCK",
    riskBucket: "MEDIUM",
    minHorizonDays: 90,
    tags: ["STOCK", "US_LARGE_CAP", "TECH"],
  },
  {
    symbol: "AMZN",
    name: "Amazon.com Inc.",
    type: "STOCK",
    riskBucket: "MEDIUM",
    minHorizonDays: 90,
    tags: ["STOCK", "US_LARGE_CAP", "TECH", "RETAIL"],
  },
  {
    symbol: "META",
    name: "Meta Platforms Inc. (Facebook)",
    type: "STOCK",
    riskBucket: "HIGH",
    minHorizonDays: 180,
    tags: ["STOCK", "US_LARGE_CAP", "TECH", "SOCIAL_MEDIA"],
  },
  {
    symbol: "JPM",
    name: "JPMorgan Chase & Co.",
    type: "STOCK",
    riskBucket: "MEDIUM",
    minHorizonDays: 90,
    tags: ["STOCK", "US_LARGE_CAP", "FINANCIAL"],
  },
  {
    symbol: "JNJ",
    name: "Johnson & Johnson",
    type: "STOCK",
    riskBucket: "LOW",
    minHorizonDays: 90,
    tags: ["STOCK", "US_LARGE_CAP", "HEALTHCARE", "DEFENSIVE"],
  },
  {
    symbol: "VTI",
    name: "Vanguard Total Stock Market ETF",
    type: "ETF",
    riskBucket: "LOW",
    minHorizonDays: 90,
    tags: ["ETF", "US_TOTAL_MARKET", "DIVERSIFIED"],
  },
  {
    symbol: "VOO",
    name: "Vanguard S&P 500 ETF",
    type: "ETF",
    riskBucket: "LOW",
    minHorizonDays: 90,
    tags: ["ETF", "US_LARGE_CAP", "CORE"],
  },
  {
    symbol: "IWM",
    name: "iShares Russell 2000 ETF",
    type: "ETF",
    riskBucket: "MEDIUM",
    minHorizonDays: 90,
    tags: ["ETF", "US_SMALL_CAP", "GROWTH"],
  },
  {
    symbol: "DIA",
    name: "SPDR Dow Jones Industrial Average ETF",
    type: "ETF",
    riskBucket: "LOW",
    minHorizonDays: 90,
    tags: ["ETF", "US_LARGE_CAP", "DOW"],
  },
  // Crypto - internal symbols use "BTCUSD" format, external symbols use "BTC/USD" for Twelve Data
  {
    symbol: "BTCUSD",
    name: "Bitcoin / U.S. dollar",
    type: "CRYPTO",
    riskBucket: "HIGH",
    minHorizonDays: 180,
    tags: ["CRYPTO", "L1"],
    externalSymbol: "BTC/USD",
  },
  {
    symbol: "ETHUSD",
    name: "Ethereum / U.S. dollar",
    type: "CRYPTO",
    riskBucket: "HIGH",
    minHorizonDays: 180,
    tags: ["CRYPTO", "L1"],
    externalSymbol: "ETH/USD",
  },
  {
    symbol: "SOLUSD",
    name: "Solana / U.S. dollar",
    type: "CRYPTO",
    riskBucket: "HIGH",
    minHorizonDays: 180,
    tags: ["CRYPTO", "L1"],
    externalSymbol: "SOL/USD",
  },
  {
    symbol: "DOGEUSD",
    name: "Dogecoin / U.S. dollar",
    type: "CRYPTO",
    riskBucket: "HIGH",
    minHorizonDays: 180,
    tags: ["CRYPTO", "SPECULATIVE"],
    externalSymbol: "DOGE/USD",
  },
  {
    symbol: "ADAUSD",
    name: "Cardano / U.S. dollar",
    type: "CRYPTO",
    riskBucket: "HIGH",
    minHorizonDays: 180,
    tags: ["CRYPTO", "L1"],
    externalSymbol: "ADA/USD",
  },
  {
    symbol: "XRPUSD",
    name: "Ripple / U.S. dollar",
    type: "CRYPTO",
    riskBucket: "HIGH",
    minHorizonDays: 180,
    tags: ["CRYPTO", "PAYMENTS"],
    externalSymbol: "XRP/USD",
  },
  {
    symbol: "MATICUSD",
    name: "Polygon / U.S. dollar",
    type: "CRYPTO",
    riskBucket: "HIGH",
    minHorizonDays: 180,
    tags: ["CRYPTO", "L2", "SCALING"],
    externalSymbol: "MATIC/USD",
  },
];

