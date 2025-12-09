"use client"

import { use, useState, useEffect } from "react"
import Link from "next/link"
import { MobileShell } from "@/components/mobile-shell"
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ChevronLeft, Download, Loader2, MoreVertical, Hexagon, Pencil, SlidersHorizontal, GitBranch } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, PieChart, Pie, Cell } from "recharts"
import { getStrategy, getStrategyPerformance, getLatestStrategyPerformance, getStrategyRecommendation, applyRecommendation, dismissRecommendation, getStrategyLineage, getStrategyAssets, updateStrategy } from "@/lib/api"
import type { Strategy, StrategyPerformanceSnapshot, StrategyRecommendation, StrategyLineageEntry, StrategyAsset } from "@/lib/types"

const timeFilters = ["1D", "1W", "1M", "3M", "6M", "1Y", "Max"]

// Mock transactions data - in production, this would come from an API
const mockTransactions = [
  {
    id: 1,
    type: "BTC Purchase",
    amount: "1.0002 BTC",
    date: "Feb, 21 2023",
    value: "$23,023.98",
    transactionId: "1879468911",
    wallet: "Phantom",
    timeExecuted: "10:45:11",
    orderFee: "$130.98",
    decisionFactors: {
      technicalAnalysis: {
        rsi: "< 30.5",
        macd: "+Cross",
        riskRewardRatio: "High",
        assetPerformance: "Strong",
        sectorPerformance: "Bullish",
      },
      marketAnalysis: {
        marketVolatility: "High",
        peerActivity: "Increasing",
        newsSentiment: "Positive",
        googleTrends: "+ 5.67%",
      },
      macroeconomicIndicators: {
        liquidity: "Moderate",
        unemployment: "2.62%",
        moneySupply: "21.22T",
        inflation: "3.04%",
      },
      strategyAlignment: {
        portfolioDiversificationImpact: "Increase",
        riskAssessment: "Low",
        historicalDataMatch: "High",
        aiConfidence: "88.9%",
      },
    },
  },
  {
    id: 2,
    type: "ETH Purchase",
    amount: "5.2341 ETH",
    date: "Feb, 15 2023",
    value: "$8,234.56",
    transactionId: "1879468912",
    wallet: "Phantom",
    timeExecuted: "14:23:45",
    orderFee: "$45.20",
    decisionFactors: {
      technicalAnalysis: {
        rsi: "< 35.2",
        macd: "+Cross",
        riskRewardRatio: "Medium",
        assetPerformance: "Moderate",
        sectorPerformance: "Neutral",
      },
      marketAnalysis: {
        marketVolatility: "Moderate",
        peerActivity: "Stable",
        newsSentiment: "Neutral",
        googleTrends: "+ 2.34%",
      },
      macroeconomicIndicators: {
        liquidity: "High",
        unemployment: "2.62%",
        moneySupply: "21.22T",
        inflation: "3.04%",
      },
      strategyAlignment: {
        portfolioDiversificationImpact: "Neutral",
        riskAssessment: "Medium",
        historicalDataMatch: "Medium",
        aiConfidence: "75.3%",
      },
    },
  },
]

export default function StrategyDetailPage({ params }: { params: Promise<{ strategyId: string }> }) {
  const { strategyId } = use(params)
  const [selectedFilter, setSelectedFilter] = useState("Max")
  const [strategy, setStrategy] = useState<Strategy | null>(null)
  const [performance, setPerformance] = useState<StrategyPerformanceSnapshot[]>([])
  const [latestPerformance, setLatestPerformance] = useState<StrategyPerformanceSnapshot | null>(null)
  const [isPerformanceLoading, setIsPerformanceLoading] = useState(false)
  const [performanceError, setPerformanceError] = useState<string | null>(null)
  const [recommendation, setRecommendation] = useState<StrategyRecommendation | null>(null)
  const [lineageEntries, setLineageEntries] = useState<StrategyLineageEntry[]>([])
  const [assets, setAssets] = useState<StrategyAsset[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isLineageLoading, setIsLineageLoading] = useState(false)
  const [lineageError, setLineageError] = useState<string | null>(null)
  const [isApplying, setIsApplying] = useState(false)
  const [isDismissing, setIsDismissing] = useState(false)
  const [expandedTransactionId, setExpandedTransactionId] = useState<number | null>(null)
  const [isEvolutionDrawerOpen, setIsEvolutionDrawerOpen] = useState(false)
  const [selectedAssetType, setSelectedAssetType] = useState<string | null>(null)
  const [isEditingName, setIsEditingName] = useState(false)
  const [editedName, setEditedName] = useState("")
  const [isSavingName, setIsSavingName] = useState(false)
  const [sp500Data, setSp500Data] = useState<Array<{ date: Date; cumulativeReturn: number }>>([])
  const [strategyReturns, setStrategyReturns] = useState<Array<{ date: Date; cumulativeReturn: number }>>([])

  const toggleTransaction = (id: number) => {
    setExpandedTransactionId(expandedTransactionId === id ? null : id)
  }

  const handleStartEditingName = () => {
    if (strategy) {
      setEditedName(strategy.name)
      setIsEditingName(true)
    }
  }

  const handleCancelEditingName = () => {
    setIsEditingName(false)
    setEditedName("")
  }

  const handleSaveName = async () => {
    if (!strategy || !editedName.trim()) {
      return
    }

    if (editedName.trim() === strategy.name) {
      setIsEditingName(false)
      return
    }

    try {
      setIsSavingName(true)
      const updatedStrategy = await updateStrategy(strategy.id, {
        name: editedName.trim(),
      })
      setStrategy(updatedStrategy)
      setIsEditingName(false)
      setEditedName("")
    } catch (err) {
      console.error("[StrategyDetail] Error updating strategy name:", err)
      setError(err instanceof Error ? err.message : "Failed to update strategy name")
    } finally {
      setIsSavingName(false)
    }
  }

  useEffect(() => {
    async function fetchData() {
      try {
        setIsLoading(true)
        console.log("[StrategyDetail] Fetching strategy data for:", strategyId)
        const [strategyData, performanceData, latestPerformanceData, recommendationData, lineageData, assetsData] = await Promise.all([
          getStrategy(strategyId),
          getStrategyPerformance(strategyId),
          getLatestStrategyPerformance(strategyId).catch((err) => {
            console.error("[StrategyDetail] Error fetching latest performance:", err)
            return null
          }),
          getStrategyRecommendation(strategyId),
          getStrategyLineage(strategyId).catch((err) => {
            console.error("[StrategyDetail] Error fetching lineage:", err)
            return []
          }),
          getStrategyAssets(strategyId).catch((err) => {
            console.error("[StrategyDetail] Error fetching assets:", err)
            return []
          }),
        ])
        console.log("[StrategyDetail] Strategy loaded:", strategyData)
        console.log("[StrategyDetail] Performance loaded:", performanceData)
        console.log("[StrategyDetail] Latest performance loaded:", latestPerformanceData)
        console.log("[StrategyDetail] Recommendation loaded:", recommendationData)
        console.log("[StrategyDetail] Lineage loaded:", lineageData)
        console.log("[StrategyDetail] Assets loaded:", assetsData)
        setStrategy(strategyData)
        setPerformance(performanceData)
        setLatestPerformance(latestPerformanceData)
        setRecommendation(recommendationData)
        setLineageEntries(lineageData)
        setAssets(assetsData)
        setError(null)

        // Fetch price data for strategy assets and S&P 500 for the same period as performance snapshots
        if (performanceData.length > 0 && assetsData.length > 0) {
          try {
            const sortedPerf = [...performanceData].sort((a, b) => 
              new Date(a.window_end).getTime() - new Date(b.window_end).getTime()
            )
            const startDate = new Date(sortedPerf[0].window_start)
            const endDate = new Date(sortedPerf[sortedPerf.length - 1].window_end)
            
            // Fetch price data for all strategy assets
            const strategySymbols = assetsData.map((a: any) => a.symbol)
            const totalAllocation = assetsData.reduce((sum: number, a: any) => sum + a.allocation, 0)
            const allocations: Record<string, number> = {}
            assetsData.forEach((asset: any) => {
              allocations[asset.symbol] = totalAllocation > 0 ? asset.allocation / totalAllocation : 0
            })
            
            // Fetch prices for all strategy assets in parallel
            const assetPricePromises = strategySymbols.map((symbol: string) =>
              fetch(`/api/prices/${symbol}?timeframe=1d&startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`)
                .then(res => res.ok ? res.json() : { prices: [] })
                .then(data => ({ symbol, prices: data.prices || [] }))
                .catch(() => ({ symbol, prices: [] }))
            )
            
            const assetPrices = await Promise.all(assetPricePromises)
            
            // Calculate portfolio cumulative returns from actual price data
            const priceMap = new Map<string, Array<{ timestamp: string; close: number }>>()
            assetPrices.forEach(({ symbol, prices }) => {
              if (prices.length > 0) {
                priceMap.set(symbol, prices.sort((a: any, b: any) => 
                  new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
                ))
              }
            })
            
            // Build unified timeline from all asset prices
            const allTimestamps = new Set<number>()
            priceMap.forEach((prices) => {
              prices.forEach((p) => {
                allTimestamps.add(new Date(p.timestamp).getTime())
              })
            })
            const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => a - b)
            
            // Calculate daily portfolio returns
            let portfolioCumulativeReturn = 0
            const strategyReturns: Array<{ date: Date; cumulativeReturn: number }> = []
            
            for (let i = 1; i < sortedTimestamps.length; i++) {
              const t = sortedTimestamps[i]
              const tPrev = sortedTimestamps[i - 1]
              const daysDiff = (t - tPrev) / (1000 * 60 * 60 * 24)
              
              // Only calculate if consecutive (within 2 days)
              if (daysDiff <= 2) {
                let portfolioReturn = 0
                let hasData = false
                
                // Calculate weighted portfolio return for this day
                for (const [symbol, weight] of Object.entries(allocations)) {
                  const prices = priceMap.get(symbol)
                  if (!prices || prices.length < 2) continue
                  
                  const priceToday = prices.find((p) => Math.abs(new Date(p.timestamp).getTime() - t) < 12 * 60 * 60 * 1000)
                  const priceYesterday = prices.find((p) => Math.abs(new Date(p.timestamp).getTime() - tPrev) < 12 * 60 * 60 * 1000)
                  
                  if (priceToday && priceYesterday) {
                    const dailyReturn = (priceToday.close / priceYesterday.close) - 1
                    // Sanity check
                    if (dailyReturn > 10 || dailyReturn < -0.9) {
                      console.warn(`[StrategyDetail] Extreme return for ${symbol}: ${(dailyReturn * 100).toFixed(2)}%`)
                      continue
                    }
                    portfolioReturn += weight * dailyReturn
                    hasData = true
                  }
                }
                
                if (hasData) {
                  portfolioCumulativeReturn = (1 + portfolioCumulativeReturn) * (1 + portfolioReturn) - 1
                  strategyReturns.push({
                    date: new Date(t),
                    cumulativeReturn: portfolioCumulativeReturn * 100, // Convert to percentage
                  })
                }
              }
            }
            
            setStrategyReturns(strategyReturns)
            
            // Fetch S&P 500 Index data (using actual index, not ETF)
            // The prices API will automatically fetch if missing
            const sp500Response = await fetch(
              `/api/prices/SPX?timeframe=1d&startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`
            )
            if (sp500Response.ok) {
              const sp500Result = await sp500Response.json()
              const sp500Prices = sp500Result.prices || []
              
              console.log(`[StrategyDetail] Fetched ${sp500Prices.length} SPX prices for date range ${startDate.toISOString()} to ${endDate.toISOString()}`)
              if (sp500Prices.length > 0) {
                console.log(`[StrategyDetail] SPX price range: ${sp500Prices[0].timestamp} to ${sp500Prices[sp500Prices.length - 1].timestamp}`)
                console.log(`[StrategyDetail] SPX first price: ${sp500Prices[0].close}, last price: ${sp500Prices[sp500Prices.length - 1].close}`)
              }
              
              // Calculate cumulative returns for S&P 500 Index (compounding daily returns, same as strategy)
              // CRITICAL FIX: Only calculate returns between consecutive prices to avoid
              // treating multi-day gaps as single-day returns (which causes massive inflation)
              if (sp500Prices.length > 1) {
                let cumulativeReturn = 0
                const sp500Returns = sp500Prices.map((price: { timestamp: string; close: number }, index: number) => {
                  if (index === 0) {
                    // First day: no return yet
                    return {
                      date: new Date(price.timestamp),
                      cumulativeReturn: 0,
                    }
                  }
                  
                  // Check if prices are consecutive (within 2 days to account for weekends/holidays)
                  const priceDate = new Date(price.timestamp)
                  const prevPriceDate = new Date(sp500Prices[index - 1].timestamp)
                  const daysDiff = (priceDate.getTime() - prevPriceDate.getTime()) / (1000 * 60 * 60 * 24)
                  
                  let dailyReturn = 0
                  if (daysDiff <= 2) {
                    // Calculate daily return only if prices are consecutive
                    dailyReturn = (price.close / sp500Prices[index - 1].close) - 1
                    
                    // Sanity check: cap extreme returns to prevent data corruption issues
                    // If a return is > 10 (1000%) or < -0.9 (-90%), something is wrong
                    if (dailyReturn > 10 || dailyReturn < -0.9) {
                      console.warn(
                        `[StrategyDetail] Extreme SPY return detected: ${(dailyReturn * 100).toFixed(2)}% ` +
                        `(price: ${sp500Prices[index - 1].close} -> ${price.close}, days: ${daysDiff.toFixed(1)})`
                      )
                      dailyReturn = 0 // Use 0 return instead of extreme value
                    }
                  } else {
                    // Gap is too large - don't calculate return across the gap
                    // This prevents treating a 7-day return as a 1-day return
                    dailyReturn = 0
                  }
                  
                  // Compound: (1 + cumulative) * (1 + daily) - 1
                  cumulativeReturn = (1 + cumulativeReturn) * (1 + dailyReturn) - 1
                  return {
                    date: new Date(price.timestamp),
                    cumulativeReturn: cumulativeReturn * 100, // Convert to percentage
                  }
                })
                console.log(`[StrategyDetail] SPX returns calculated: ${sp500Returns.length} data points, final cumulative return: ${(sp500Returns[sp500Returns.length - 1]?.cumulativeReturn || 0).toFixed(2)}%`)
                setSp500Data(sp500Returns)
              } else {
                console.warn(`[StrategyDetail] SPX prices array too short (${sp500Prices.length}), cannot calculate returns`)
              }
            } else {
              console.warn(`[StrategyDetail] SPX fetch failed: ${sp500Response.status} ${sp500Response.statusText}`)
            }
          } catch (sp500Err) {
            console.error("[StrategyDetail] Error fetching SPX data:", sp500Err)
            // Continue without SPY data - chart will show placeholder
          }
        }
      } catch (err) {
        console.error("[StrategyDetail] Error fetching strategy data:", err)
        setError(err instanceof Error ? err.message : "Failed to load strategy")
      } finally {
        setIsLoading(false)
      }
    }
    fetchData()
  }, [strategyId])

  const handleApply = async () => {
    if (!recommendation) return

    try {
      setIsApplying(true)
      console.log("[StrategyDetail] Applying recommendation:", recommendation.id)
      const updatedStrategy = await applyRecommendation(recommendation.id)
      console.log("[StrategyDetail] Recommendation applied, updated strategy:", updatedStrategy)
      
      // Refetch strategy to show updated params
      const refreshedStrategy = await getStrategy(strategyId)
      setStrategy(refreshedStrategy)
      
      // Refetch recommendation (should now be APPLIED or null)
      const refreshedRecommendation = await getStrategyRecommendation(strategyId)
      setRecommendation(refreshedRecommendation)
      
      // Refetch lineage to show the new entry
      try {
        const refreshedLineage = await getStrategyLineage(strategyId)
        setLineageEntries(refreshedLineage)
        console.log("[StrategyDetail] Lineage refreshed:", refreshedLineage)
      } catch (err) {
        console.error("[StrategyDetail] Error refreshing lineage:", err)
        setLineageError("Failed to refresh evolution history")
      }
    } catch (err) {
      console.error("[StrategyDetail] Error applying recommendation:", err)
      setError(err instanceof Error ? err.message : "Failed to apply recommendation")
    } finally {
      setIsApplying(false)
    }
  }

  const handleDismiss = async () => {
    if (!recommendation) return

    try {
      setIsDismissing(true)
      console.log("[StrategyDetail] Dismissing recommendation:", recommendation.id)
      await dismissRecommendation(recommendation.id)
      console.log("[StrategyDetail] Recommendation dismissed")
      
      // Clear the recommendation from state
      setRecommendation(null)
    } catch (err) {
      console.error("[StrategyDetail] Error dismissing recommendation:", err)
      setError(err instanceof Error ? err.message : "Failed to dismiss recommendation")
    } finally {
      setIsDismissing(false)
    }
  }

  // Transform performance data for chart
  // Use actual price-based cumulative returns instead of compounding overlapping window returns
  const sortedPerformance = [...performance].sort((a, b) => {
    const dateA = new Date(a.window_end).getTime()
    const dateB = new Date(b.window_end).getTime()
    return dateA - dateB
  })

  // Build chart data from strategy returns and SPY returns, matched to snapshot dates
  const chartData = sortedPerformance.map((snapshot) => {
    const snapshotDate = new Date(snapshot.window_end)
    
    // Find matching strategy return for this date
    let strategyValue = 0
    if (strategyReturns.length > 0) {
      const closestStrategy = strategyReturns.reduce((closest, current) => {
        const currentTime = current.date.getTime()
        const snapshotTime = snapshotDate.getTime()
        const closestTime = closest.date.getTime()
        
        // Prefer dates that are <= snapshotDate
        if (currentTime <= snapshotTime && closestTime > snapshotTime) {
          return current
        }
        if (closestTime <= snapshotTime && currentTime > snapshotTime) {
          return closest
        }
        // If both on same side, pick closer
        const currentDiff = Math.abs(currentTime - snapshotTime)
        const closestDiff = Math.abs(closestTime - snapshotTime)
        return currentDiff < closestDiff ? current : closest
      })
      
      const daysDiff = Math.abs(closestStrategy.date.getTime() - snapshotDate.getTime()) / (1000 * 60 * 60 * 24)
      if (daysDiff <= 3) {
        strategyValue = closestStrategy.cumulativeReturn
      }
    }
    
    // Find matching SPY data for this date
    let sp500Value = 0
    if (sp500Data.length > 0) {
      const closestSp500 = sp500Data.reduce((closest, current) => {
        const currentTime = current.date.getTime()
        const snapshotTime = snapshotDate.getTime()
        const closestTime = closest.date.getTime()
        
        if (currentTime <= snapshotTime && closestTime > snapshotTime) {
          return current
        }
        if (closestTime <= snapshotTime && currentTime > snapshotTime) {
          return closest
        }
        const currentDiff = Math.abs(currentTime - snapshotTime)
        const closestDiff = Math.abs(closestTime - snapshotTime)
        return currentDiff < closestDiff ? current : closest
      })
      
      const daysDiff = Math.abs(closestSp500.date.getTime() - snapshotDate.getTime()) / (1000 * 60 * 60 * 24)
      if (daysDiff <= 3) {
        sp500Value = closestSp500.cumulativeReturn
      }
    }
    
    return {
      date: snapshotDate.toLocaleDateString("en-US", { 
        month: "short", 
        day: "numeric",
        year: "2-digit" 
      }),
      dateValue: snapshotDate.getTime(),
      strategy: parseFloat(strategyValue.toFixed(2)),
      sp500: parseFloat(sp500Value.toFixed(2)),
      netReturn: snapshot.net_return,
    }
  })

  // Filter chart data based on selected time filter
  const now = new Date().getTime()
  const filterChartData = (data: typeof chartData, filter: string) => {
    if (filter === "Max") return data
    
    let daysBack = 0
    switch (filter) {
      case "1D":
        daysBack = 1
        break
      case "1W":
        daysBack = 7
        break
      case "1M":
        daysBack = 30
        break
      case "3M":
        daysBack = 90
        break
      case "6M":
        daysBack = 180
        break
      case "1Y":
        daysBack = 365
        break
      default:
        return data
    }
    
    const cutoffTime = now - (daysBack * 24 * 60 * 60 * 1000)
    return data.filter((point) => point.dateValue >= cutoffTime)
  }
  
  const filteredChartData = filterChartData(chartData, selectedFilter)

  // Calculate current value based on actual cumulative returns from price data
  // Use capital_at_risk as the base value, or fallback to 23000 if not set
  const baseValue = strategy?.capital_at_risk ?? 23000
  const latestStrategyReturn = strategyReturns.length > 0 
    ? strategyReturns[strategyReturns.length - 1].cumulativeReturn / 100 // Convert from percentage to decimal
    : 0
  
  const currentPortfolioValue = strategy
    ? baseValue * (1 + latestStrategyReturn)
    : 0
  
  const currentValue = strategy
    ? `$${currentPortfolioValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : "$0.00"

  // Latest return is the most recent cumulative return
  const latestReturn = latestStrategyReturn !== 0 
    ? (latestStrategyReturn * 100).toFixed(2) 
    : (sortedPerformance.length > 0 ? (sortedPerformance[sortedPerformance.length - 1].net_return * 100).toFixed(2) : "0.00")

  // Group assets by type and calculate totals
  const assetsByType = assets.reduce((acc, asset) => {
    const type = asset.type
    if (!acc[type]) {
      acc[type] = { assets: [], totalAllocation: 0 }
    }
    acc[type].assets.push(asset)
    acc[type].totalAllocation += asset.allocation
    return acc
  }, {} as Record<string, { assets: StrategyAsset[]; totalAllocation: number }>)

  const assetTypes = Object.keys(assetsByType)
  const totalAllocation = assets.reduce((sum, asset) => sum + asset.allocation, 0)

  // Set default selected type to first type if not set
  useEffect(() => {
    if (!selectedAssetType && assetTypes.length > 0) {
      setSelectedAssetType(assetTypes[0])
    }
  }, [assets.length, selectedAssetType])

  // Get selected type data
  const selectedTypeData = selectedAssetType ? assetsByType[selectedAssetType] : null
  const selectedTypePercentage = selectedTypeData
    ? ((selectedTypeData.totalAllocation / totalAllocation) * 100).toFixed(0)
    : "0"
  const selectedTypeAssets = selectedTypeData ? selectedTypeData.assets : []

  // Prepare pie chart data
  const pieData = selectedTypeData
    ? [
        { name: selectedAssetType, value: parseFloat(selectedTypePercentage), fill: "#786EFF" },
        { name: "Other", value: 100 - parseFloat(selectedTypePercentage), fill: "#2d2d2d" },
      ]
    : []


  return (
    <MobileShell>
      <div className="space-y-6">
        {/* Back Button */}
        <Link
          href="/strategies"
          className="inline-flex items-center text-foreground hover:text-muted-foreground transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </Link>

        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        )}

        {/* Error State */}
        {error && !isLoading && (
          <div className="text-center py-12">
            <p className="text-destructive text-sm mb-4">{error}</p>
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
              Retry
            </Button>
          </div>
        )}

        {/* Strategy Content */}
        {strategy && !isLoading && !error && (
          <>
            {/* Strategy Title */}
            <div>
              <div className="flex items-center justify-between gap-2">
                {isEditingName ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={editedName}
                      onChange={(e) => setEditedName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleSaveName()
                        } else if (e.key === "Escape") {
                          handleCancelEditingName()
                        }
                      }}
                      autoFocus
                      className="flex-1 text-2xl font-semibold text-foreground bg-transparent border-b-2 border-primary focus:outline-none focus:border-primary pb-1"
                      disabled={isSavingName}
                      maxLength={100}
                      inputMode="text"
                    />
                    <Button
                      size="sm"
                      onClick={handleSaveName}
                      disabled={isSavingName || !editedName.trim()}
                      className="h-8 px-3"
                    >
                      {isSavingName ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        "Save"
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleCancelEditingName}
                      disabled={isSavingName}
                      className="h-8 px-3"
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 flex-1">
                    <h1 className="text-2xl font-semibold text-foreground">{strategy.name}</h1>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleStartEditingName}
                      className="h-6 w-6 p-0 -ml-1"
                      aria-label="Edit strategy name"
                    >
                      <Pencil className="w-4 h-4 text-muted-foreground " />
                    </Button>
                  </div>
                )}
                <Drawer 
                  open={isEvolutionDrawerOpen} 
                  onOpenChange={(open) => {
                    setIsEvolutionDrawerOpen(open)
                    // Refresh lineage when drawer opens
                    if (open && !isLineageLoading) {
                      setIsLineageLoading(true)
                      setLineageError(null)
                      getStrategyLineage(strategyId)
                        .then((data) => {
                          setLineageEntries(data)
                          console.log("[StrategyDetail] Lineage refreshed on drawer open:", data)
                        })
                        .catch((err) => {
                          console.error("[StrategyDetail] Error refreshing lineage:", err)
                          setLineageError("Failed to load evolution history")
                        })
                        .finally(() => {
                          setIsLineageLoading(false)
                        })
                    }
                  }}
                >
                  <DrawerTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-9 w-9 p-0 border-2 border-primary rounded-md"
                      aria-label="View strategy evolution"
                    >
                      <GitBranch className="w-5 h-5 text-primary" />
                    </Button>
                  </DrawerTrigger>
                  <DrawerContent>
                    <DrawerHeader>
                      <DrawerTitle>Strategy Evolution</DrawerTitle>
                    </DrawerHeader>
                    <div className="px-4 pb-6 max-h-[70vh] overflow-y-auto">
                      {isLineageLoading && (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                          <span className="ml-2 text-sm text-muted-foreground">Loading evolution history…</span>
                        </div>
                      )}
                      
                      {lineageError && (
                        <Card className="bg-card border-border p-4">
                          <p className="text-destructive text-sm">{lineageError}</p>
                        </Card>
                      )}
                      
                      {!isLineageLoading && !lineageError && lineageEntries.length === 0 && (
                        <Card className="bg-card border-border p-4">
                          <p className="text-sm text-muted-foreground text-center">
                            No evolution history yet. Gatsby will log changes as your strategy learns over time.
                          </p>
                        </Card>
                      )}
                      
                      {!isLineageLoading && !lineageError && lineageEntries.length > 0 && (
                        <div className="space-y-3">
                          {lineageEntries.map((entry) => {
                            // Safely parse and format date
                            let formattedDate = "Invalid date"
                            try {
                              const dateValue = entry.created_at
                              const date = dateValue instanceof Date 
                                ? dateValue 
                                : typeof dateValue === 'string' 
                                  ? new Date(dateValue) 
                                  : new Date(String(dateValue))
                              
                              if (!isNaN(date.getTime())) {
                                formattedDate = date.toLocaleDateString("en-US", { 
                                  month: "long", 
                                  day: "numeric", 
                                  year: "numeric",
                                  hour: "numeric",
                                  minute: "2-digit"
                                })
                              } else {
                                console.warn("Invalid date value:", dateValue)
                              }
                            } catch (e) {
                              console.error("Error formatting date:", e, entry.created_at)
                            }
                            
                            return (
                              <Card key={entry.id} className="bg-card border-border">
                                <CardHeader>
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="text-sm font-medium text-foreground">
                                        Auto-tune applied (v{entry.version_before} → v{entry.version_after})
                                      </p>
                                      <p className="text-xs text-muted-foreground mt-1">
                                        {formattedDate} • {entry.source_bucket ?? "Cluster optimization"}
                                      </p>
                                    </div>
                                    {entry.uplift_estimate_pct != null && (
                                      <Badge className="bg-primary text-primary-foreground">
                                        Est. +{(entry.uplift_estimate_pct * 100).toFixed(1)}% uplift
                                      </Badge>
                                    )}
                                  </div>
                                </CardHeader>
                                <CardContent>
                                  <dl className="grid grid-cols-1 gap-2 text-sm">
                                    {entry.changes?.stopLossPct && (
                                      <div className="flex justify-between">
                                        <dt className="text-muted-foreground">Stop-loss</dt>
                                        <dd className="text-foreground font-medium">
                                          {(entry.changes.stopLossPct.from * 100).toFixed(1)}% → {(entry.changes.stopLossPct.to * 100).toFixed(1)}%
                                        </dd>
                                      </div>
                                    )}
                                    {entry.changes?.takeProfitPct && (
                                      <div className="flex justify-between">
                                        <dt className="text-muted-foreground">Take-profit</dt>
                                        <dd className="text-foreground font-medium">
                                          {(entry.changes.takeProfitPct.from * 100).toFixed(1)}% → {(entry.changes.takeProfitPct.to * 100).toFixed(1)}%
                                        </dd>
                                      </div>
                                    )}
                                    {entry.changes?.positionSizePct && (
                                      <div className="flex justify-between">
                                        <dt className="text-muted-foreground">Position size</dt>
                                        <dd className="text-foreground font-medium">
                                          {(entry.changes.positionSizePct.from * 100).toFixed(1)}% → {(entry.changes.positionSizePct.to * 100).toFixed(1)}%
                                        </dd>
                                      </div>
                                    )}
                                    {entry.changes?.leverage && (
                                      <div className="flex justify-between">
                                        <dt className="text-muted-foreground">Leverage</dt>
                                        <dd className="text-foreground font-medium">
                                          {entry.changes.leverage.from.toFixed(2)}x → {entry.changes.leverage.to.toFixed(2)}x
                                        </dd>
                                      </div>
                                    )}
                                  </dl>
                                </CardContent>
                              </Card>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </DrawerContent>
                </Drawer>
              </div>
              <div className="flex items-baseline gap-3 mt-2">
                <span className="text-3xl font-bold text-foreground">{currentValue}</span>
                <span className={`text-sm font-medium ${parseFloat(latestReturn) >= 0 ? "text-success" : "text-destructive"}`}>
                  {parseFloat(latestReturn) >= 0 ? "↑" : "↓"}
                  {Math.abs(parseFloat(latestReturn))}%
                </span>
              </div>
              <p className="text-muted-foreground text-sm mt-1">
                Index Value in USD - Last Updated {new Date(strategy.updated_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
              </p>
            </div>

            {/* Gatsby Suggestion Card */}
            {recommendation && recommendation.status === "PENDING" ? (
              <Card className="bg-card border-border p-4 space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">Gatsby Suggestion</h3>
                  <p className="text-muted-foreground text-sm">{recommendation.description}</p>
                </div>

                {/* Parameter Changes */}
                {(recommendation.current_stop_loss_pct !== null || 
                  recommendation.current_take_profit_pct !== null || 
                  recommendation.current_position_size_pct !== null || 
                  recommendation.current_leverage !== null) && (
                  <div className="space-y-2">
                    {recommendation.current_stop_loss_pct !== null && recommendation.suggested_stop_loss_pct !== null && (
                      <div className="flex justify-between items-center py-2 border-b border-border">
                        <span className="text-muted-foreground text-sm">Stop-loss</span>
                        <span className="text-foreground text-sm font-medium">
                          {(recommendation.current_stop_loss_pct * 100).toFixed(2)}% → {(recommendation.suggested_stop_loss_pct * 100).toFixed(2)}%
                        </span>
                      </div>
                    )}
                    {recommendation.current_take_profit_pct !== null && recommendation.suggested_take_profit_pct !== null && (
                      <div className="flex justify-between items-center py-2 border-b border-border">
                        <span className="text-muted-foreground text-sm">Take-profit</span>
                        <span className="text-foreground text-sm font-medium">
                          {(recommendation.current_take_profit_pct * 100).toFixed(2)}% → {(recommendation.suggested_take_profit_pct * 100).toFixed(2)}%
                        </span>
                      </div>
                    )}
                    {recommendation.current_position_size_pct !== null && recommendation.suggested_position_size_pct !== null && (
                      <div className="flex justify-between items-center py-2 border-b border-border">
                        <span className="text-muted-foreground text-sm">Position size</span>
                        <span className="text-foreground text-sm font-medium">
                          {(recommendation.current_position_size_pct * 100).toFixed(2)}% → {(recommendation.suggested_position_size_pct * 100).toFixed(2)}%
                        </span>
                      </div>
                    )}
                    {recommendation.current_leverage !== null && recommendation.suggested_leverage !== null && (
                      <div className="flex justify-between items-center py-2">
                        <span className="text-muted-foreground text-sm">Leverage</span>
                        <span className="text-foreground text-sm font-medium">
                          {recommendation.current_leverage.toFixed(2)}x → {recommendation.suggested_leverage.toFixed(2)}x
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Uplift Estimate */}
                {recommendation.uplift_estimate_pct !== null && (
                  <p className="text-sm text-muted-foreground">
                    Estimated improvement: ~{(recommendation.uplift_estimate_pct * 100).toFixed(1)}% vs current cluster average.
                  </p>
                )}

                {/* Action Buttons */}
                <div className="flex gap-2 pt-2">
                  <Button 
                    onClick={handleApply} 
                    disabled={isApplying || isDismissing}
                    className="flex-1"
                  >
                    {isApplying ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Applying...
                      </>
                    ) : (
                      "Apply Auto-Tune"
                    )}
                  </Button>
                  <Button 
                    variant="ghost" 
                    onClick={handleDismiss} 
                    disabled={isApplying || isDismissing}
                  >
                    {isDismissing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Dismissing...
                      </>
                    ) : (
                      "Dismiss"
                    )}
                  </Button>
                </div>
              </Card>
            ) : (
              <Card className="bg-card border-border p-4">
                <p className="text-muted-foreground text-sm text-center">
                  Gatsby is monitoring similar strategies in your risk profile. No optimization suggestions at this time.
                </p>
              </Card>
            )}


        {/* Time Filters */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {timeFilters.map((filter) => (
              <button
                key={filter}
                onClick={() => setSelectedFilter(filter)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  selectedFilter === filter
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {filter}
              </button>
            ))}
          </div>

        </div>

            {/* Chart */}
            {filteredChartData.length > 0 ? (
              <>
                <div className="w-full h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart 
                      data={filteredChartData} 
                      margin={{ top: 10, right: 30, left: 0, bottom: 20 }}
                    >
                      <XAxis
                        dataKey="date"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#999", fontSize: 11 }}
                        interval={Math.max(0, Math.floor(filteredChartData.length / 4))}
                        angle={-45}
                        textAnchor="end"
                        height={60}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#999", fontSize: 11 }}
                        tickFormatter={(value) => `${value}%`}
                        orientation="right"
                        domain={['auto', 'auto']}
                        width={50}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#1a1a1a",
                          border: "1px solid #333",
                          borderRadius: "8px",
                          padding: "8px 12px",
                        }}
                        labelStyle={{ color: "#fff", marginBottom: "4px" }}
                        formatter={(value: number, name: string) => {
                          if (name === "strategy" || name === strategy?.name) {
                            return [`${value.toFixed(2)}%`, strategy?.name || "Strategy"]
                          }
                          if (name === "sp500" || name === "S&P 500") {
                            return [`${value.toFixed(2)}%`, "S&P 500"]
                          }
                          return [`${value.toFixed(2)}%`, name]
                        }}
                      />
                      {/* S&P 500 line - dashed yellow */}
                      <Line
                        type="monotone"
                        dataKey="sp500"
                        stroke="#eab308"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={false}
                        name="S&P 500"
                      />
                      {/* Strategy line - solid purple */}
                      <Line 
                        type="monotone" 
                        dataKey="strategy" 
                        stroke="#786EFF" 
                        strokeWidth={2} 
                        dot={false}
                        name={strategy?.name || "Strategy"}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Legend and Badges */}
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-yellow-500" />
                      <span className="text-muted-foreground">S&P 500</span>
                      <Badge variant="outline" className="border-yellow-500 text-yellow-500 text-xs">
                      {filteredChartData.length > 0 ? filteredChartData[filteredChartData.length - 1].sp500.toFixed(2) : "0.00"}%
                    </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-primary" />
                      <span className="text-muted-foreground">{strategy.name}</span>
                      <Badge className="bg-primary text-xs">
                      {filteredChartData.length > 0 ? filteredChartData[filteredChartData.length - 1].strategy.toFixed(2) : "0.00"}%
                    </Badge>
                    </div>
                  </div>

                </div>
              </>
            ) : (
              <div className="w-full h-64 flex items-center justify-center bg-secondary/30 rounded-lg">
                <p className="text-muted-foreground text-sm text-center px-4">
                  {chartData.length === 0 
                    ? "No performance data available yet. Run performance computation from the dev panel to generate chart data."
                    : `No data available for the selected ${selectedFilter} time period.`}
                </p>
              </div>
            )}

            {/* Assets Section */}
            {assets.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold text-foreground mb-4">Assets</h2>

                {/* Asset Type Selector - Horizontal Scrollable */}
                <div className="mb-6 overflow-x-auto -mx-4 px-4">
                  <div className="flex gap-2 min-w-max">
                    {assetTypes.map((type) => {
                      const isSelected = selectedAssetType === type
                      return (
                        <button
                          key={type}
                          onClick={() => setSelectedAssetType(type)}
                          className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : "text-primary/70 hover:text-primary"
                          }`}
                        >
                          {type}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Performance Summary with Pie Chart */}
                {selectedTypeData && (
                  <div className="flex flex-row space-x-10 mb-6">
                    {/* Pie Chart */}
                    <div className="relative w-[147px] h-[147px] flex-shrink-0 flex items-center justify-center align-middle">
                      <PieChart width={147} height={147}>
                        <Pie
                          data={pieData}
                      
                          innerRadius={46}
                          outerRadius={64}
                          startAngle={90}
                          endAngle={-270}
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.fill} />
                          ))}
                        </Pie>
                      </PieChart>
                      <div className="absolute pointer-events-none">
                        <p className="text-xl font-bold text-foreground text-center whitespace-nowrap">{selectedTypePercentage}%</p>
                      </div>
                    </div>

                    {/* Performance Metrics */}
                    <div className="flex-1 space-y-2">
                      <div>
                        <p className="text-muted-foreground text-xs mb-1">Today's Return</p>
                        <p className="text-success font-semibold">+12.4%</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground text-xs mb-1">Funds Allocated</p>
                        <p className="text-foreground font-semibold">
                          {selectedTypeData
                            ? `$${(currentPortfolioValue * (selectedTypeData.totalAllocation / 100)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : "$0.00"}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Asset List for Selected Type */}
                {selectedTypeAssets.length > 0 && (
                  <div className="space-y-0">
                    {selectedTypeAssets.map((asset) => {
                      const assetColors: Record<string, string> = {
                        BTCUSD: "bg-orange-500",
                        ETHUSD: "bg-blue-500",
                        SOLUSD: "bg-purple-500",
                        DOGEUSD: "bg-yellow-500",
                        // Legacy support for old symbols
                        BTC: "bg-orange-500",
                        ETH: "bg-blue-500",
                        SOL: "bg-purple-500",
                        DOGE: "bg-yellow-500",
                        AAPL: "bg-gray-500",
                        TSLA: "bg-red-500",
                        SPY: "bg-green-500",
                        GDX: "bg-yellow-600",
                      }
                      const iconBg = assetColors[asset.symbol] || "bg-primary"

                      // Get current price and 24h change
                      const currentPrice = asset.currentPrice ?? null
                      const change24hPct = asset.change24hPct ?? 0
                      const isUp = change24hPct >= 0

                      return (
                        <div
                          key={asset.id}
                          className="flex items-center gap-4 py-4 border-b border-border last:border-b-0"
                        >
                          {/* Asset Icon */}
                          <div className={`w-12 h-12 rounded-full ${iconBg} flex items-center justify-center flex-shrink-0`}>
                            <span className="text-white font-bold text-sm">
                              {asset.symbol.substring(0, asset.symbol.length > 4 ? 1 : 2)}
                            </span>
                          </div>

                          {/* Asset Info */}
                          <div className="flex-1 min-w-0">
                            <p className="text-foreground font-bold text-base mb-1">
                              {asset.symbol === "ETHUSD" ? "Ethereum" : 
                               asset.symbol === "SOLUSD" ? "Solana" : 
                               asset.symbol === "BTCUSD" ? "Bitcoin" : 
                               asset.symbol === "DOGEUSD" ? "Dogecoin" :
                               // Legacy support for old symbols
                               asset.symbol === "ETH" ? "Ethereum" : 
                               asset.symbol === "SOL" ? "Solana" : 
                               asset.symbol === "BTC" ? "Bitcoin" : 
                               asset.symbol === "DOGE" ? "Dogecoin" : 
                               asset.name}
                            </p>
                            <div className="flex items-center gap-2">
                              <p className="text-muted-foreground text-sm">
                                {asset.symbol === "ETHUSD" ? "ETH / U.S. dollar" :
                                 asset.symbol === "SOLUSD" ? "SOL / U.S. dollar" :
                                 asset.symbol === "BTCUSD" ? "Bitcoin / U.S. dollar" :
                                 asset.symbol === "DOGEUSD" ? "DOGE / U.S. dollar" :
                                 // Legacy support for old symbols
                                 asset.symbol === "ETH" ? "ETH / U.S. dollar" :
                                 asset.symbol === "SOL" ? "SOL / U.S. dollar" :
                                 asset.symbol === "BTC" ? "Bitcoin / U.S. dollar" :
                                 asset.symbol === "DOGE" ? "DOGE / U.S. dollar" :
                                 `${asset.symbol} / U.S. dollar`}
                              </p>
                              {currentPrice != null && (
                                <span className="text-sm text-muted-foreground">
                                  {currentPrice.toLocaleString("en-US", {
                                    style: "currency",
                                    currency: "USD",
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* 24h Change Percentage */}
                          <div className="flex-shrink-0 text-right">
                            <p className={`text-base font-semibold ${isUp ? "text-success" : "text-destructive"}`}>
                              {isUp ? "+" : ""}
                              {(change24hPct * 100).toFixed(2)}%
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Performance Section */}
            <Card>
              <CardHeader>
                <CardTitle>Performance (Last 30 Days)</CardTitle>
              </CardHeader>
              <CardContent>
                {isPerformanceLoading && (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-sm text-muted-foreground">Loading performance…</span>
                  </div>
                )}

                {performanceError && (
                  <p className="text-sm text-destructive text-center py-4">
                    Unable to load performance data.
                  </p>
                )}

                {!isPerformanceLoading && !performanceError && !latestPerformance && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No performance data yet. Run performance computation from the dev panel, or wait
                    for the next scheduled run.
                  </p>
                )}

                {latestPerformance && (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Net Return</div>
                      <div className={`font-medium text-lg ${latestPerformance.net_return >= 0 ? "text-success" : "text-destructive"}`}>
                        {(latestPerformance.net_return * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Max Drawdown</div>
                      <div className="font-medium text-lg text-destructive">
                        {(latestPerformance.max_drawdown * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Volatility</div>
                      <div className="font-medium text-lg">
                        {latestPerformance.volatility ? (latestPerformance.volatility * 100).toFixed(1) : "N/A"}%
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Win Rate</div>
                      <div className="font-medium text-lg">
                        {(latestPerformance.win_rate * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Trades (approx)</div>
                      <div className="font-medium text-lg">
                        {latestPerformance.trades_count}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">Risk-Adjusted Score</div>
                      <div className="font-medium text-lg">
                        {latestPerformance.risk_adjusted_score != null 
                          ? latestPerformance.risk_adjusted_score.toFixed(3)
                          : "N/A"}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Transactions Section */}
            <div>
              <h2 className="text-xl font-semibold text-foreground mb-4">Transactions</h2>

              {/* Filters */}
              <div className="flex items-center gap-2 mb-4">
                <Button variant="secondary" size="sm" className="rounded-full">
                  <SlidersHorizontal className="w-4 h-4" />
                </Button>
              </div>

              {/* Transaction List */}
              <div className="space-y-2">
                {mockTransactions.map((tx) => {
                  const isExpanded = expandedTransactionId === tx.id
                  return (
                    <div key={tx.id} className="border-b border-border">
                      {/* Transaction Header */}
                      <div className="flex items-center justify-between py-3">
                        <div>
                          <p className="text-foreground font-medium">{tx.type}</p>
                          <p className="text-muted-foreground text-sm">{tx.amount}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <p className="text-foreground text-sm">{tx.date}</p>
                            <p className="text-foreground font-medium">{tx.value}</p>
                          </div>
                          <button
                            onClick={() => toggleTransaction(tx.id)}
                            className="p-1 hover:bg-secondary/50 rounded transition-colors"
                          >
                            <MoreVertical className="w-4 h-4 text-muted-foreground" />
                          </button>
                        </div>
                      </div>

                      {/* Expanded Content */}
                      {isExpanded && (
                        <div className="pb-4 space-y-4">
                          {/* Transaction Details */}
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Transaction ID:</span>
                              <span className="text-foreground">{tx.transactionId}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Wallet:</span>
                              <span className="text-foreground">{tx.wallet}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Time Executed:</span>
                              <span className="text-foreground">{tx.timeExecuted}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Order Fee:</span>
                              <span className="text-foreground">{tx.orderFee}</span>
                            </div>
                          </div>

                          {/* Review Decision Factors */}
                          <div>
                            <h3 className="text-sm font-semibold text-foreground mb-3">Review Decision Factors</h3>

                            {/* Technical Analysis */}
                            <Card className="bg-card border-border p-4 mb-3">
                              <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wide">
                                Technical Analysis
                              </h4>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Relative Strength Index (RSI):</span>
                                  <span className="text-foreground">{tx.decisionFactors.technicalAnalysis.rsi}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Momentum (MACD 12/26):</span>
                                  <span className="text-foreground">{tx.decisionFactors.technicalAnalysis.macd}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Risk/Reward Ratio:</span>
                                  <Badge className="bg-primary text-primary-foreground text-xs">
                                    {tx.decisionFactors.technicalAnalysis.riskRewardRatio}
                                  </Badge>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Asset Performance:</span>
                                  <Badge variant="secondary" className="text-xs">
                                    {tx.decisionFactors.technicalAnalysis.assetPerformance}
                                  </Badge>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Sector Performance:</span>
                                  <Badge className="bg-primary text-primary-foreground text-xs">
                                    {tx.decisionFactors.technicalAnalysis.sectorPerformance}
                                  </Badge>
                                </div>
                              </div>
                            </Card>

                            {/* Market Analysis */}
                            <Card className="bg-card border-border p-4 mb-3">
                              <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wide">
                                Market Analysis
                              </h4>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Market Volatility:</span>
                                  <Badge className="bg-primary text-primary-foreground text-xs">
                                    {tx.decisionFactors.marketAnalysis.marketVolatility}
                                  </Badge>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Peer Activity:</span>
                                  <Badge className="bg-primary text-primary-foreground text-xs">
                                    {tx.decisionFactors.marketAnalysis.peerActivity}
                                  </Badge>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">News Sentiment:</span>
                                  <Badge className="bg-primary text-primary-foreground text-xs">
                                    {tx.decisionFactors.marketAnalysis.newsSentiment}
                                  </Badge>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Google Trends:</span>
                                  <span className="text-foreground">{tx.decisionFactors.marketAnalysis.googleTrends}</span>
                                </div>
                              </div>
                            </Card>

                            {/* Macroeconomic Indicators */}
                            <Card className="bg-card border-border p-4 mb-3">
                              <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wide">
                                Macroeconomic Indicators
                              </h4>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Liquidity:</span>
                                  <Badge className="bg-primary text-primary-foreground text-xs">
                                    {tx.decisionFactors.macroeconomicIndicators.liquidity}
                                  </Badge>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Unemployment:</span>
                                  <span className="text-foreground">
                                    {tx.decisionFactors.macroeconomicIndicators.unemployment}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Money Supply (USM2):</span>
                                  <span className="text-foreground">
                                    {tx.decisionFactors.macroeconomicIndicators.moneySupply}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Inflation:</span>
                                  <span className="text-foreground">
                                    {tx.decisionFactors.macroeconomicIndicators.inflation}
                                  </span>
                                </div>
                              </div>
                            </Card>

                            {/* Strategy Alignment */}
                            <Card className="bg-card border-border p-4 mb-3">
                              <h4 className="text-xs font-semibold text-foreground mb-3 uppercase tracking-wide">
                                Strategy Alignment
                              </h4>
                              <div className="space-y-2 text-sm">
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Portfolio Diversification Impact:</span>
                                  <Badge className="bg-primary text-primary-foreground text-xs">
                                    {tx.decisionFactors.strategyAlignment.portfolioDiversificationImpact}
                                  </Badge>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Risk Assessment:</span>
                                  <Badge variant="secondary" className="text-xs">
                                    {tx.decisionFactors.strategyAlignment.riskAssessment}
                                  </Badge>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Historical Data Match:</span>
                                  <Badge className="bg-primary text-primary-foreground text-xs">
                                    {tx.decisionFactors.strategyAlignment.historicalDataMatch}
                                  </Badge>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">AI Confidence:</span>
                                  <span className="text-foreground font-medium">
                                    {tx.decisionFactors.strategyAlignment.aiConfidence}
                                  </span>
                                </div>
                              </div>
                            </Card>

                            {/* Modify Settings Button */}
                            <div className="flex justify-center pt-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="rounded-full bg-transparent border-border gap-2"
                              >
                                <Pencil className="w-4 h-4" />
                                Modify Settings
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

          </>
        )}
      </div>
    </MobileShell>
  )
}
