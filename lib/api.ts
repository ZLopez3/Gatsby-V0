/**
 * Type-safe API client for Gatsby app
 * All API functions throw on non-OK responses and return typed data
 */

import type {
  Strategy,
  StrategyQuestionnaire,
  StrategyPerformanceSnapshot,
  StrategyRecommendation,
  StrategyLineageEntry,
  StrategyAsset,
  User,
} from "./types"

const API_BASE = "/api"

async function fetchAPI<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const url = `${API_BASE}${endpoint}`
  console.log(`[API] ${options?.method || "GET"} ${url}`, options?.body ? JSON.parse(options.body as string) : "")
  
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  })

  if (!response.ok) {
    // Handle 401 Unauthorized - redirect to login (but not if we're already on login page)
    if (response.status === 401) {
      if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
        window.location.href = "/login"
      }
      throw new Error("Unauthorized - please sign in")
    }
    
    let errorMessage = `API error: ${response.statusText}`
    try {
      const errorData = await response.json()
      errorMessage = errorData.details || errorData.error || errorMessage
    } catch {
      // If response is not JSON, use status text
    }
    console.error(`[API] Error ${response.status} ${url}:`, errorMessage)
    throw new Error(errorMessage)
  }

  const data = await response.json()
  console.log(`[API] Response ${url}:`, data)
  return data
}

// ============================================================================
// Strategies API
// ============================================================================

/**
 * Create a new strategy
 * POST /api/strategies
 */
export async function createStrategy(
  payload: StrategyQuestionnaire
): Promise<Strategy> {
  return fetchAPI<Strategy>("/strategies", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

/**
 * Get all strategies (optionally filtered by userId)
 * GET /api/strategies?userId=xxx
 */
export async function getStrategies(): Promise<Strategy[]> {
  return fetchAPI<Strategy[]>("/strategies")
}

/**
 * Get a strategy by ID
 * GET /api/strategies/:strategyId
 */
export async function getStrategy(strategyId: string): Promise<Strategy> {
  return fetchAPI<Strategy>(`/strategies/${strategyId}`)
}

/**
 * Update a strategy
 * PATCH /api/strategies/:strategyId
 */
export async function updateStrategy(
  strategyId: string,
  updates: Partial<{
    name: string
    is_active: boolean
    risk_score: number
    max_drawdown_target: number
    take_profit_pct: number
    stop_loss_pct: number
    position_size_pct: number
    leverage: number
  }>
): Promise<Strategy> {
  return fetchAPI<Strategy>(`/strategies/${strategyId}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  })
}

// ============================================================================
// Strategy Performance API
// ============================================================================

/**
 * Get performance snapshots for a strategy
 * GET /api/strategies/:strategyId/performance
 */
export async function getStrategyPerformance(
  strategyId: string
): Promise<StrategyPerformanceSnapshot[]> {
  return fetchAPI<StrategyPerformanceSnapshot[]>(
    `/strategies/${strategyId}/performance`
  )
}

/**
 * Get the latest performance snapshot for a strategy
 * GET /api/strategies/:strategyId/performance?latest=true
 */
export async function getLatestStrategyPerformance(
  strategyId: string
): Promise<StrategyPerformanceSnapshot | null> {
  const data = await fetchAPI<{ snapshot: StrategyPerformanceSnapshot | null }>(
    `/strategies/${strategyId}/performance?latest=true`
  )
  return data.snapshot ?? null
}

/**
 * Add a performance snapshot
 * POST /api/strategies/:strategyId/performance
 */
export async function addPerformanceSnapshot(
  strategyId: string,
  snapshot: {
    windowStart: string | Date
    windowEnd: string | Date
    netReturn: number
    maxDrawdown: number
    winRate: number
    tradesCount: number
    volatility?: number
  }
): Promise<StrategyPerformanceSnapshot> {
  return fetchAPI<StrategyPerformanceSnapshot>(
    `/strategies/${strategyId}/performance`,
    {
      method: "POST",
      body: JSON.stringify(snapshot),
    }
  )
}

// ============================================================================
// Strategy Recommendations API
// ============================================================================

/**
 * Get recommendations for a strategy
 * GET /api/strategies/:strategyId/recommendations?status=pending
 */
export async function getStrategyRecommendations(
  strategyId: string,
  status?: "PENDING" | "APPLIED" | "DISMISSED"
): Promise<StrategyRecommendation | null> {
  const query = status ? `?status=${status.toLowerCase()}` : ""
  return fetchAPI<StrategyRecommendation | null>(
    `/strategies/${strategyId}/recommendations${query}`
  )
}

/**
 * Get the latest pending recommendation for a strategy
 * GET /api/strategies/:strategyId/recommendations?status=PENDING
 */
export async function getStrategyRecommendation(
  strategyId: string
): Promise<StrategyRecommendation | null> {
  return getStrategyRecommendations(strategyId, "PENDING")
}

/**
 * Apply a recommendation
 * POST /api/recommendations/:id/apply
 */
export async function applyRecommendation(
  recommendationId: string
): Promise<Strategy> {
  return fetchAPI<Strategy>(`/recommendations/${recommendationId}/apply`, {
    method: "POST",
  })
}

/**
 * Dismiss a recommendation
 * POST /api/recommendations/:id/dismiss
 */
export async function dismissRecommendation(
  recommendationId: string
): Promise<{ success: boolean; recommendation: StrategyRecommendation }> {
  return fetchAPI<{ success: boolean; recommendation: StrategyRecommendation }>(
    `/recommendations/${recommendationId}/dismiss`,
    {
      method: "POST",
    }
  )
}

// ============================================================================
// Strategy Lineage API
// ============================================================================

/**
 * Get lineage entries for a strategy
 * GET /api/strategies/:strategyId/lineage
 */
export async function getStrategyLineage(
  strategyId: string
): Promise<StrategyLineageEntry[]> {
  const data = await fetchAPI<{ entries: StrategyLineageEntry[] }>(
    `/strategies/${strategyId}/lineage`
  )
  return data.entries ?? []
}

// ============================================================================
// Strategy Assets API
// ============================================================================

/**
 * Get assets for a strategy
 * GET /api/strategies/:strategyId/assets
 */
export async function getStrategyAssets(
  strategyId: string
): Promise<StrategyAsset[]> {
  const data = await fetchAPI<{ assets: StrategyAsset[] }>(
    `/strategies/${strategyId}/assets`
  )
  return data.assets ?? []
}

// ============================================================================
// Users API
// ============================================================================

/**
 * Get user by ID
 * GET /api/users/:userId
 */
export async function getUser(userId: string): Promise<User> {
  return fetchAPI<User>(`/users/${userId}`)
}

/**
 * Get users (optionally filtered by email)
 * GET /api/users?email=xxx
 */
export async function getUsers(email?: string): Promise<User[]> {
  const query = email ? `?email=${encodeURIComponent(email)}` : ""
  return fetchAPI<User[]>(`/users${query}`)
}

/**
 * Create a new user
 * POST /api/users
 */
export async function createUser(payload: {
  email: string
  riskTolerance?: "LOW" | "MEDIUM" | "HIGH"
  timeHorizon?: "SHORT" | "MEDIUM" | "LONG"
}): Promise<User> {
  return fetchAPI<User>("/users", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

// ============================================================================
// Current User API (Me)
// ============================================================================

/**
 * Get current user
 * GET /api/me
 */
export async function getCurrentUser(): Promise<User> {
  return fetchAPI<User>("/me")
}

/**
 * Update current user
 * PATCH /api/me
 */
export async function updateCurrentUser(payload: {
  email?: string
  name?: string | null
  riskTolerance?: "LOW" | "MEDIUM" | "HIGH"
  timeHorizon?: "SHORT" | "MEDIUM" | "LONG"
}): Promise<User> {
  return fetchAPI<User>("/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  })
}

// ============================================================================
// Portfolio API
// ============================================================================

/**
 * Get portfolio performance
 * GET /api/portfolio/performance
 */
export interface PortfolioPerformance {
  currentValue: number
  change: number
  changeAmount: number
  inceptionYear: number
  overallROI: number
  oneYearRange: { min: number; max: number }
  periodPerformance: {
    "1M": { change: number; aarg: number }
    "3M": { change: number; aarg: number }
  }
  chartData: Array<{ date: string; value: number }>
  lastUpdated: string | null
}

export async function getPortfolioPerformance(): Promise<PortfolioPerformance> {
  return fetchAPI<PortfolioPerformance>("/portfolio/performance")
}

export interface PortfolioValue {
  totalValue: number
  timeSeries: Array<{ date: string; dateValue: number; value: number }>
  inceptionYear: number
}

export async function getPortfolioValue(): Promise<PortfolioValue> {
  return fetchAPI<PortfolioValue>("/portfolio/value")
}

// ============================================================================
// Assets API
// ============================================================================

export interface Asset {
  id: string
  name: string
  type: string
  ending?: string
  logo?: string
  description?: string
  balance?: number
}

export interface Assets {
  balance: number
  accounts: Asset[]
  wallets: Asset[]
  exchanges: Asset[]
}

/**
 * Get user's assets
 * GET /api/assets
 */
export async function getAssets(): Promise<Assets> {
  return fetchAPI<Assets>("/assets")
}

// ============================================================================
// Transactions API
// ============================================================================

export interface Transaction {
  id: string
  date: string
  type: "buy" | "sell"
  asset: string
  amount: number
  price: number
  total: number
  status: "completed" | "pending" | "failed"
}

/**
 * Get user's transactions
 * GET /api/transactions
 */
export async function getTransactions(): Promise<Transaction[]> {
  return fetchAPI<Transaction[]>("/transactions")
}

// ============================================================================
// Orchestrator API (Dev Only)
// ============================================================================

/**
 * Get orchestrator configuration
 * GET /api/dev/orchestrator-config
 */
export async function getOrchestratorConfig(): Promise<{ orchestratorEnabled: boolean; orchestratorScheduleMinutes: number }> {
  const res = await fetch("/api/dev/orchestrator-config")
  if (!res.ok) {
    throw new Error("Failed to fetch orchestrator config")
  }
  return res.json()
}

/**
 * Set orchestrator configuration
 * POST /api/dev/orchestrator-config
 */
export async function setOrchestratorConfig(
  enabled: boolean,
  scheduleMinutes?: number
): Promise<{ orchestratorEnabled: boolean; orchestratorScheduleMinutes: number }> {
  const body: any = { orchestratorEnabled: enabled }
  if (scheduleMinutes !== undefined) {
    body.orchestratorScheduleMinutes = scheduleMinutes
  }
  const res = await fetch("/api/dev/orchestrator-config", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    throw new Error("Failed to update orchestrator config")
  }
  return res.json()
}

/**
 * Run orchestrator job
 * POST /api/jobs/orchestrator/run
 */
export async function runOrchestratorJob(): Promise<any> {
  const res = await fetch("/api/jobs/orchestrator/run", { method: "POST" })
  if (!res.ok) {
    throw new Error("Failed to run orchestrator job")
  }
  return res.json()
}
