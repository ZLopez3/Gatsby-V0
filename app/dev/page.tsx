"use client"

import { useState, useEffect } from "react"
import { MobileShell } from "@/components/mobile-shell"
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"
import { getOrchestratorConfig, setOrchestratorConfig, runOrchestratorJob } from "@/lib/api"

interface DevStats {
  userCount: number
  strategyCount: number
  snapshotCount: number
  recommendationCount: number
  pendingRecommendationCount: number
  lineageEntryCount: number
  priceCount: number
  priceSymbolCount: number
  orchestratorEnabled: boolean
}

interface SeedResult {
  ok: boolean
  usersCreated?: number
  strategiesCreated?: number
  snapshotsCreated?: number
  learnerResult?: any
  error?: string
  details?: string
}

interface PriceSeedResult {
  ok: boolean
  symbols?: string[]
  timeframe?: string
  days?: number
  totalBarsCreated?: number
  perSymbol?: Record<string, number>
  error?: string
  message?: string
}

// Guard: Only show in development
if (process.env.NODE_ENV === "production") {
  // This page should not be accessible in production
}

export default function DevPage() {
  const [stats, setStats] = useState<DevStats | null>(null)
  const [isLoadingStats, setIsLoadingStats] = useState(true)
  const [isSeeding, setIsSeeding] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [isRunningLearner, setIsRunningLearner] = useState(false)
  const [isSeedingPrices, setIsSeedingPrices] = useState(false)
  const [isResettingPrices, setIsResettingPrices] = useState(false)
  const [isComputingPerformance, setIsComputingPerformance] = useState(false)
  const [seedResult, setSeedResult] = useState<SeedResult | null>(null)
  const [priceSeedResult, setPriceSeedResult] = useState<PriceSeedResult | null>(null)
  const [performanceResult, setPerformanceResult] = useState<any>(null)
  const [learnerResult, setLearnerResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [orchestratorEnabled, setOrchestratorEnabled] = useState<boolean>(false)
  const [orchestratorScheduleMinutes, setOrchestratorScheduleMinutes] = useState<number>(15)
  const [isUpdatingOrchestrator, setIsUpdatingOrchestrator] = useState(false)
  const [orchestratorResult, setOrchestratorResult] = useState<any | null>(null)

  const fetchStats = async () => {
    try {
      setIsLoadingStats(true)
      const response = await fetch("/api/dev/stats")
      if (!response.ok) {
        throw new Error("Failed to fetch stats")
      }
      const data = await response.json()
      setStats(data)
      // Update orchestrator state from stats
      if (data.orchestratorEnabled !== undefined) {
        setOrchestratorEnabled(data.orchestratorEnabled)
      }
    } catch (err) {
      console.error("Error fetching stats:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch stats")
    } finally {
      setIsLoadingStats(false)
    }
  }

  useEffect(() => {
    fetchStats()
    // Fetch orchestrator config on mount
    getOrchestratorConfig()
      .then((config) => {
        setOrchestratorEnabled(config.orchestratorEnabled)
        setOrchestratorScheduleMinutes(config.orchestratorScheduleMinutes ?? 15)
      })
      .catch((err) => {
        console.error("Error fetching orchestrator config:", err)
      })
  }, [])

  const handleSeedData = async (reset: boolean = false) => {
    try {
      if (reset) {
        setIsResetting(true)
      } else {
        setIsSeeding(true)
      }
      setError(null)
      setSeedResult(null)

      const url = reset ? "/api/dev/seed-demo-data?reset=true" : "/api/dev/seed-demo-data"
      const response = await fetch(url, {
        method: "POST",
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to seed data")
      }

      const result = await response.json()
      setSeedResult(result)

      // Refresh stats after seeding
      await fetchStats()
    } catch (err) {
      console.error("Error seeding data:", err)
      setError(err instanceof Error ? err.message : "Failed to seed data")
    } finally {
      setIsSeeding(false)
      setIsResetting(false)
    }
  }

  const handleRunLearner = async () => {
    try {
      setIsRunningLearner(true)
      setError(null)
      setLearnerResult(null)

      const response = await fetch("/api/jobs/learner/run", {
        method: "POST",
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to run learner job")
      }

      const result = await response.json()
      setLearnerResult(result)

      // Refresh stats after running learner
      await fetchStats()
    } catch (err) {
      console.error("Error running learner:", err)
      setError(err instanceof Error ? err.message : "Failed to run learner job")
    } finally {
      setIsRunningLearner(false)
    }
  }

  const handleSeedPrices = async (reset: boolean = false) => {
    try {
      if (reset) {
        setIsResettingPrices(true)
      } else {
        setIsSeedingPrices(true)
      }
      setError(null)
      setPriceSeedResult(null)

      const url = reset
        ? "/api/dev/seed-prices?reset=true"
        : "/api/dev/seed-prices"
      const response = await fetch(url, {
        method: "POST",
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to seed prices")
      }

      const result = await response.json()
      setPriceSeedResult(result)

      // Refresh stats after seeding
      await fetchStats()
    } catch (err) {
      console.error("Error seeding prices:", err)
      setError(err instanceof Error ? err.message : "Failed to seed prices")
    } finally {
      setIsSeedingPrices(false)
      setIsResettingPrices(false)
    }
  }

  const handleComputePerformance = async () => {
    try {
      setIsComputingPerformance(true)
      setError(null)
      setPerformanceResult(null)

      const response = await fetch("/api/dev/compute-performance", {
        method: "POST",
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to compute performance")
      }

      const result = await response.json()
      setPerformanceResult(result)

      // Refresh stats after computing
      await fetchStats()
    } catch (err) {
      console.error("Error computing performance:", err)
      setError(err instanceof Error ? err.message : "Failed to compute performance")
    } finally {
      setIsComputingPerformance(false)
    }
  }

  const handleRunOrchestrator = async () => {
    try {
      setIsUpdatingOrchestrator(true)
      setError(null)
      setOrchestratorResult(null)

      const result = await runOrchestratorJob()
      setOrchestratorResult(result)

      // Refresh stats after running orchestrator
      await fetchStats()
    } catch (err) {
      console.error("Error running orchestrator:", err)
      setError(err instanceof Error ? err.message : "Failed to run orchestrator job")
    } finally {
      setIsUpdatingOrchestrator(false)
    }
  }

  // Production guard
  if (process.env.NODE_ENV === "production") {
    return (
      <MobileShell>
        <div className="flex items-center justify-center min-h-screen">
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>Not Available</CardTitle>
              <CardDescription>This page is only available in development mode.</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </MobileShell>
    )
  }

  return (
    <MobileShell>
      <div className="space-y-6 p-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Dev Sandbox</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Development tools for seeding demo data and testing the system
          </p>
        </div>

        {/* Error Display */}
        {error && (
          <Card className="bg-destructive/10 border-destructive">
            <CardContent className="pt-6">
              <p className="text-destructive text-sm">{error}</p>
            </CardContent>
          </Card>
        )}

        {/* Dev Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Dev Actions</CardTitle>
            <CardDescription>Seed demo data and run jobs</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Button
                onClick={() => handleSeedData(false)}
                disabled={isSeeding || isResetting || isRunningLearner || isSeedingPrices || isResettingPrices}
                className="flex-1"
              >
                {isSeeding ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Seeding...
                  </>
                ) : (
                  "Seed Demo Data"
                )}
              </Button>
              <Button
                onClick={() => handleSeedData(true)}
                disabled={isSeeding || isResetting || isRunningLearner || isSeedingPrices || isResettingPrices}
                variant="outline"
                className="flex-1"
              >
                {isResetting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Resetting...
                  </>
                ) : (
                  "Seed (Reset)"
                )}
              </Button>
            </div>
            <Button
              onClick={handleRunLearner}
              disabled={isSeeding || isResetting || isRunningLearner || isSeedingPrices || isResettingPrices || isComputingPerformance}
              variant="secondary"
              className="w-full"
            >
              {isRunningLearner ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Running Learner...
                </>
              ) : (
                "Run Learner Job"
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Price Seeding */}
        <Card>
          <CardHeader>
            <CardTitle>Price Seeding</CardTitle>
            <CardDescription>
              Fetch real OHLCV price data from Twelve Data API for all assets in the Asset Universe.
              Requires TWELVEDATA_API_KEY environment variable.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <Button
                onClick={() => handleSeedPrices(false)}
                disabled={isSeeding || isResetting || isRunningLearner || isSeedingPrices || isResettingPrices || isComputingPerformance}
                className="w-full"
              >
                {isSeedingPrices ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Seeding...
                  </>
                ) : (
                  "Seed Prices (90d @ 1d)"
                )}
              </Button>
              <Button
                onClick={() => handleSeedPrices(true)}
                disabled={isSeeding || isResetting || isRunningLearner || isSeedingPrices || isResettingPrices || isComputingPerformance}
                variant="outline"
                className="w-full"
              >
                {isResettingPrices ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Resetting...
                  </>
                ) : (
                  "Reset & Seed Prices"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Performance Computation */}
        <Card>
          <CardHeader>
            <CardTitle>Performance Computation</CardTitle>
            <CardDescription>Compute performance snapshots from prices</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={handleComputePerformance}
              disabled={isSeeding || isResetting || isRunningLearner || isSeedingPrices || isResettingPrices || isComputingPerformance || isUpdatingOrchestrator}
              className="w-full"
            >
              {isComputingPerformance ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Computing...
                </>
              ) : (
                "Compute Performance (30d @ 1d)"
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Orchestrator */}
        <Card>
          <CardHeader>
            <CardTitle>Orchestrator</CardTitle>
            <CardDescription>Automated pipeline: performance computation + learner job</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm">Orchestrator Enabled</span>
              <Switch
                checked={orchestratorEnabled}
                onCheckedChange={async (checked) => {
                  setIsUpdatingOrchestrator(true)
                  try {
                    const result = await setOrchestratorConfig(checked, orchestratorScheduleMinutes)
                    setOrchestratorEnabled(result.orchestratorEnabled)
                    setOrchestratorScheduleMinutes(result.orchestratorScheduleMinutes)
                    await fetchStats()
                  } catch (err) {
                    console.error("Error updating orchestrator config:", err)
                    setError(err instanceof Error ? err.message : "Failed to update orchestrator config")
                  } finally {
                    setIsUpdatingOrchestrator(false)
                  }
                }}
                disabled={isUpdatingOrchestrator}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="orchestrator-schedule" className="text-sm">
                Schedule (minutes)
              </Label>
              <Input
                id="orchestrator-schedule"
                type="number"
                min="1"
                max="1440"
                value={orchestratorScheduleMinutes}
                onChange={(e) => {
                  const value = parseInt(e.target.value, 10)
                  if (!isNaN(value) && value > 0) {
                    setOrchestratorScheduleMinutes(value)
                  }
                }}
                onBlur={async () => {
                  setIsUpdatingOrchestrator(true)
                  try {
                    const result = await setOrchestratorConfig(orchestratorEnabled, orchestratorScheduleMinutes)
                    setOrchestratorScheduleMinutes(result.orchestratorScheduleMinutes)
                  } catch (err) {
                    console.error("Error updating orchestrator schedule:", err)
                    setError(err instanceof Error ? err.message : "Failed to update orchestrator schedule")
                  } finally {
                    setIsUpdatingOrchestrator(false)
                  }
                }}
                disabled={isUpdatingOrchestrator}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                How often the orchestrator should run (e.g., 15 = every 15 minutes). 
                Configure your cron job to match this schedule.
              </p>
            </div>
            <Button
              onClick={handleRunOrchestrator}
              disabled={!orchestratorEnabled || isSeeding || isResetting || isRunningLearner || isSeedingPrices || isResettingPrices || isComputingPerformance || isUpdatingOrchestrator}
              className="w-full"
            >
              {isUpdatingOrchestrator ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Running...
                </>
              ) : (
                "Run Orchestrator Now"
              )}
            </Button>
            {orchestratorResult && (
              <div className="mt-3">
                <pre className="text-xs bg-muted p-2 rounded overflow-auto">
                  {JSON.stringify(orchestratorResult, null, 2)}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Seed Result */}
        {seedResult && (
          <Card>
            <CardHeader>
              <CardTitle>Seed Result</CardTitle>
            </CardHeader>
            <CardContent>
              {seedResult.ok ? (
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Users Created:</span>
                    <span className="font-medium">{seedResult.usersCreated || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Strategies Created:</span>
                    <span className="font-medium">{seedResult.strategiesCreated || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Snapshots Created:</span>
                    <span className="font-medium">{seedResult.snapshotsCreated || 0}</span>
                  </div>
                  {seedResult.learnerResult && (
                    <div className="mt-4 pt-4 border-t">
                      <p className="text-muted-foreground mb-2">Learner Result:</p>
                      <pre className="text-xs bg-muted p-2 rounded overflow-auto">
                        {JSON.stringify(seedResult.learnerResult, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-destructive text-sm">
                  <p>Error: {seedResult.error}</p>
                  {seedResult.details && <p className="mt-1 text-xs">{seedResult.details}</p>}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Price Seed Result */}
        {priceSeedResult && (
          <Card>
            <CardHeader>
              <CardTitle>Price Seed Result</CardTitle>
            </CardHeader>
            <CardContent>
              {priceSeedResult.ok ? (
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Bars Created:</span>
                    <span className="font-medium">{priceSeedResult.totalBarsCreated || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Symbols:</span>
                    <span className="font-medium">{priceSeedResult.symbols?.length || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Timeframe:</span>
                    <span className="font-medium">{priceSeedResult.timeframe || "1d"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Days:</span>
                    <span className="font-medium">{priceSeedResult.days || 90}</span>
                  </div>
                  {priceSeedResult.perSymbol && Object.keys(priceSeedResult.perSymbol).length > 0 && (
                    <div className="mt-4 pt-4 border-t">
                      <p className="text-muted-foreground mb-2">Per Symbol:</p>
                      <div className="space-y-1">
                        {Object.entries(priceSeedResult.perSymbol).map(([symbol, count]) => (
                          <div key={symbol} className="flex justify-between text-xs">
                            <span>{symbol}:</span>
                            <span>{count} bars</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-destructive text-sm">
                  <p>Error: {priceSeedResult.error}</p>
                  {priceSeedResult.message && <p className="mt-1 text-xs">{priceSeedResult.message}</p>}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Performance Result */}
        {performanceResult && (
          <Card>
            <CardHeader>
              <CardTitle>Performance Computation Result</CardTitle>
            </CardHeader>
            <CardContent>
              {performanceResult.ok ? (
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Strategies Processed:</span>
                    <span className="font-medium">{performanceResult.strategiesProcessed || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Snapshots Created:</span>
                    <span className="font-medium">{performanceResult.snapshotsCreated || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Strategies Skipped:</span>
                    <span className="font-medium">{performanceResult.strategiesSkipped || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Window Days:</span>
                    <span className="font-medium">{performanceResult.windowDays || 30}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Timeframe:</span>
                    <span className="font-medium">{performanceResult.timeframe || "1d"}</span>
                  </div>
                </div>
              ) : (
                <div className="text-destructive text-sm">
                  <p>Error: {performanceResult.error}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Learner Result */}
        {learnerResult && (
          <Card>
            <CardHeader>
              <CardTitle>Learner Job Result</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-xs bg-muted p-2 rounded overflow-auto">
                {JSON.stringify(learnerResult, null, 2)}
              </pre>
            </CardContent>
          </Card>
        )}

        {/* Summary Stats */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Summary Stats</CardTitle>
                <CardDescription>Current database counts</CardDescription>
              </div>
              <Button
                onClick={fetchStats}
                disabled={isLoadingStats}
                variant="ghost"
                size="sm"
              >
                {isLoadingStats ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  "Refresh"
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {isLoadingStats ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : stats ? (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-muted-foreground text-sm">Users</p>
                  <p className="text-2xl font-semibold">{stats.userCount}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-sm">Strategies</p>
                  <p className="text-2xl font-semibold">{stats.strategyCount}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-sm">Snapshots</p>
                  <p className="text-2xl font-semibold">{stats.snapshotCount}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-sm">Recommendations</p>
                  <p className="text-2xl font-semibold">{stats.recommendationCount}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-sm">Pending Recommendations</p>
                  <p className="text-2xl font-semibold">{stats.pendingRecommendationCount}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-sm">Lineage Entries</p>
                  <p className="text-2xl font-semibold">{stats.lineageEntryCount}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-sm">Price Bars</p>
                  <p className="text-2xl font-semibold">{stats.priceCount}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-sm">Price Symbols</p>
                  <p className="text-2xl font-semibold">{stats.priceSymbolCount}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-sm">Orchestrator</p>
                  <p className="text-2xl font-semibold">{stats.orchestratorEnabled ? "Enabled" : "Disabled"}</p>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">Failed to load stats</p>
            )}
          </CardContent>
        </Card>
      </div>
    </MobileShell>
  )
}

