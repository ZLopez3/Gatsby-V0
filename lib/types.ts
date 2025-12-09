// Enums
export type RiskTolerance = "LOW" | "MEDIUM" | "HIGH"
export type TimeHorizon = "SHORT" | "MEDIUM" | "LONG"
export type RecommendationStatus = "PENDING" | "APPLIED" | "DISMISSED"

// User
export interface User {
  id: string
  email: string
  name?: string | null
  member_since: number
  created_at: Date
  updated_at: Date
  risk_tolerance: RiskTolerance
  time_horizon: TimeHorizon
}

// Strategy (the "strategy genome")
export interface Strategy {
  id: string
  user_id: string
  name: string
  is_active: boolean
  risk_score: number // 1-10
  max_drawdown_target: number // e.g. 0.15 for 15%
  timeframes: string[] // e.g. ["4h", "1d"]
  indicator_bundle: string // e.g. "trend_follow"
  take_profit_pct: number // e.g. 0.05 => 5%
  stop_loss_pct: number // e.g. 0.03 => 3%
  position_size_pct: number // e.g. 0.02 => 2%
  leverage: number // e.g. 1.0
  leverage_enabled: boolean
  investment_horizon_days: number | null // e.g. 90, 365, etc.
  capital_at_risk: number | null // e.g. 10000.0
  version: number
  created_at: Date
  updated_at: Date
}

// Performance snapshot
export interface StrategyPerformanceSnapshot {
  id: string
  strategy_id: string
  window_start: Date
  window_end: Date
  net_return: number // 0.12 => +12%
  volatility: number | null
  max_drawdown: number
  win_rate: number // 0-1
  trades_count: number
  risk_adjusted_score: number
  created_at: Date
}

// Recommendation
export interface StrategyRecommendation {
  id: string
  strategy_id: string
  created_at: Date
  title: string
  description: string
  current_stop_loss_pct: number | null
  suggested_stop_loss_pct: number | null
  current_take_profit_pct: number | null
  suggested_take_profit_pct: number | null
  current_position_size_pct: number | null
  suggested_position_size_pct: number | null
  current_leverage: number | null
  suggested_leverage: number | null
  source_bucket: string | null
  uplift_estimate_pct: number | null
  status: RecommendationStatus
}

// Strategy Lineage Entry - Tracks evolution history
export interface StrategyLineageEntry {
  id: string
  strategy_id: string
  created_at: Date
  version_before: number
  version_after: number
  changes: {
    stopLossPct?: { from: number; to: number }
    takeProfitPct?: { from: number; to: number }
    positionSizePct?: { from: number; to: number }
    leverage?: { from: number; to: number }
  }
  recommendation_id: string | null
  source_bucket: string | null
  uplift_estimate_pct: number | null
  performance_snapshot_id: string | null
}

// Strategy Asset - Assets being traded by a strategy
export interface StrategyAsset {
  id: string
  strategy_id: string
  symbol: string
  name: string
  type: string
  allocation: number
  performance_pct?: number // Optional performance percentage for display
  currentPrice?: number | null // Current market price (latest close)
  change24hPct?: number // 24h price change percentage (decimal, e.g. 0.05 = +5%)
  created_at: Date
  updated_at: Date
}

// Price - OHLCV price data for assets
export interface Price {
  id: string
  symbol: string // e.g. "AAPL", "SPY", "BTC"
  timeframe: string // e.g. "1d", "4h", "1h"
  timestamp: Date // start timestamp of the bar
  open: number
  high: number
  low: number
  close: number
  volume: number | null // optional volume
  source: string | null // optional data source identifier (e.g. "ALPHA_VANTAGE", "BINANCE", "MOCK")
  created_at: Date
  updated_at: Date
}

// Questionnaire payload for creating a strategy
export interface StrategyQuestionnaire {
  userId?: string // Optional - will be set by API route from authenticated user
  name: string
  riskTolerance: RiskTolerance // LOW, MEDIUM, HIGH
  timeHorizon: TimeHorizon // SHORT, MEDIUM, LONG
  preferredAssets?: string[] // e.g. ["crypto", "stocks", "etfs"]
  leverageComfort?: "none" | "low" | "high"
  capitalAtRisk?: number // e.g. 10000.0
  investmentHorizonDays?: number // e.g. 90, 365, etc.
}
