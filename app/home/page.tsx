"use client"

import { useState, useEffect, useMemo } from "react"
import { MobileShell } from "@/components/mobile-shell"
import { ChevronRight, Loader2 } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts"
import Image from "next/image"
import { getPortfolioValue, type PortfolioValue } from "@/lib/api"

const timeFilters = ["1D", "1W", "1M", "3M", "6M", "1Y", "Max"]

export default function HomePage() {
  const [selectedFilter, setSelectedFilter] = useState("Max")
  const [portfolioValue, setPortfolioValue] = useState<PortfolioValue | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchPortfolioValue() {
      try {
        setIsLoading(true)
        console.log("[Home] Fetching portfolio value...")
        const data = await getPortfolioValue()
        console.log("[Home] Portfolio value loaded:", data)
        setPortfolioValue(data)
        setError(null)
      } catch (err) {
        console.error("[Home] Error fetching portfolio value:", err)
        setError(err instanceof Error ? err.message : "Failed to load portfolio value")
      } finally {
        setIsLoading(false)
      }
    }
    fetchPortfolioValue()
  }, [])

  // Calculate derived metrics from portfolio value
  const performance = useMemo(() => {
    if (!portfolioValue || portfolioValue.timeSeries.length === 0) {
      return null
    }

    const timeSeries = portfolioValue.timeSeries
    const currentValue = portfolioValue.totalValue

    // Get inception year from API response
    const inceptionYear = portfolioValue.inceptionYear ?? new Date().getFullYear()

    // Filter chart data based on selected time filter (date-based, same as strategy detail page)
    const now = new Date().getTime()
    const filterChartData = (data: typeof timeSeries, filter: string) => {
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
      return data.filter((point) => (point.dateValue || 0) >= cutoffTime)
    }
    
    const filteredChartData = filterChartData(timeSeries, selectedFilter)
    
    // Calculate change based on filtered data (not the full time series)
    const filteredInitialValue = filteredChartData.length > 0 ? filteredChartData[0]?.value ?? currentValue : currentValue
    const change = filteredInitialValue > 0 ? (currentValue - filteredInitialValue) / filteredInitialValue : 0
    const changeAmount = currentValue - filteredInitialValue

    // Calculate overall ROI (based on full time series for "Max" filter)
    const overallROI = timeSeries.length > 0 
      ? (timeSeries[0]?.value ?? currentValue) > 0 
        ? (currentValue - (timeSeries[0]?.value ?? currentValue)) / (timeSeries[0]?.value ?? currentValue)
        : 0
      : 0

    // Calculate 1Y range (last 12 months or all data if less)
    const oneYearData = timeSeries.slice(-12)
    const oneYearValues = oneYearData.map((d) => d.value)
    const oneYearMin = oneYearValues.length > 0 ? Math.min(...oneYearValues) : 0
    const oneYearMax = oneYearValues.length > 0 ? Math.max(...oneYearValues) : 0

    // Calculate period performance (1M, 3M) using index-based approach
    // Assuming daily data points, approximate 1M = ~30 points, 3M = ~90 points
    const oneMonthIndex = Math.max(0, timeSeries.length - 30)
    const threeMonthIndex = Math.max(0, timeSeries.length - 90)

    const oneMonthAgoValue = timeSeries[oneMonthIndex]?.value ?? filteredInitialValue
    const threeMonthsAgoValue = timeSeries[threeMonthIndex]?.value ?? filteredInitialValue

    const oneMonthChange = oneMonthAgoValue > 0 ? (currentValue - oneMonthAgoValue) / oneMonthAgoValue : 0
    const threeMonthChange = threeMonthsAgoValue > 0 ? (currentValue - threeMonthsAgoValue) / threeMonthsAgoValue : 0

    return {
      currentValue,
      change,
      changeAmount,
      inceptionYear,
      overallROI,
      oneYearRange: { min: oneYearMin, max: oneYearMax },
      periodPerformance: {
        "1M": { change: oneMonthChange, aarg: 0 }, // AARG calculation would require more complex logic
        "3M": { change: threeMonthChange, aarg: 0 },
      },
      chartData: filteredChartData,
      lastUpdated: timeSeries.length > 0 ? new Date().toISOString() : null,
    }
  }, [portfolioValue, selectedFilter])

  // Format currency
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value)
  }

  // Format percentage
  const formatPercent = (value: number) => {
    const sign = value >= 0 ? "+" : ""
    return `${sign}${(value * 100).toFixed(2)}%`
  }

  if (isLoading) {
    return (
      <MobileShell>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </MobileShell>
    )
  }

  if (error || !portfolioValue || !performance) {
    return (
      <MobileShell>
        <div className="text-center py-12">
          <p className="text-destructive text-sm mb-4">{error || "Failed to load portfolio value"}</p>
        </div>
      </MobileShell>
    )
  }

  return (
    <MobileShell>
      <div className="space-y-6">
        {/* Page Title */}
        <h1 className="text-2xl font-semibold text-foreground">Performance Overview</h1>

        {/* Portfolio Value */}
        <div>
          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-bold text-foreground">{formatCurrency(performance.currentValue ?? 0)}</span>
            <span className={`text-sm font-medium ${(performance.change ?? 0) >= 0 ? "text-success" : "text-destructive"}`}>
              {(performance.change ?? 0) >= 0 ? "↑" : "↓"}
              {formatPercent(performance.change ?? 0)}
            </span>
            <span className={`text-sm ${(performance.changeAmount ?? 0) >= 0 ? "text-success" : "text-destructive"}`}>
              {(performance.changeAmount ?? 0) >= 0 ? "+" : ""}
              {formatCurrency(Math.abs(performance.changeAmount ?? 0))} {selectedFilter}
            </span>
          </div>
          <p className="text-muted-foreground text-sm mt-1">
            Index Value in USD - Last Updated {performance.lastUpdated 
              ? new Date(performance.lastUpdated).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
              : "Never"}
          </p>
        </div>

        {/* Time Filters */}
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

        {/* Chart */}
        {performance.chartData.length > 0 && (
          <>
            <div className="h-64 -mx-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={performance.chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#666", fontSize: 10 }}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#666", fontSize: 10 }}
                    tickFormatter={(value) => `${(value / 1000).toFixed(0)},000`}
                    domain={["dataMin - 5000", "dataMax + 5000"]}
                    orientation="right"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1a1a1a",
                      border: "1px solid #333",
                      borderRadius: "8px",
                    }}
                    labelStyle={{ color: "#fff" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#8b5cf6"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, fill: "#8b5cf6" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
             
            {/* Current Value Badge */}
            <div className="flex justify-end -mt-8 mr-2">
              <span className="bg-primary text-primary-foreground text-xs px-2 py-1 rounded">
                {performance.currentValue?.toLocaleString("en-US", { maximumFractionDigits: 0 }) ?? "0"}
              </span>
            </div>
          </>
        )}
        
        <div className="flex items-center gap-3 p-3 rounded-xl" style={{ backgroundColor: "#38374D" }}>
          <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0">
            <Image
              src="/illustrations/notification-image.png"
              alt="Financial insight"
              width={40}
              height={40}
              className="w-full h-full object-cover"
            />
          </div>
          <p className="flex-1 text-white text-sm leading-snug">
            {"Let's check out your Financial Insight for the month of June!"}
          </p>
          <ChevronRight className="w-5 h-5 flex-shrink-0" style={{ color: "#786EFF" }} />
        </div>

        {/* Stats */}
        <div className="space-y-3">
          <div className="flex justify-between py-3 border-b border-border">
            <span className="text-muted-foreground">Inception Year</span>
            <span className="text-foreground font-medium">{performance.inceptionYear}</span>
          </div>
          <div className="flex justify-between py-3 border-b border-border">
            <span className="text-muted-foreground">Overall Strategy ROI</span>
            <span className={`font-medium ${performance.overallROI >= 0 ? "text-success" : "text-destructive"}`}>
              {formatPercent(performance.overallROI)}
            </span>
          </div>
          <div className="flex justify-between py-3 border-b border-border">
            <span className="text-muted-foreground">1Y Range</span>
            <span className="text-foreground font-medium">
              {formatCurrency(performance.oneYearRange.min)} - {formatCurrency(performance.oneYearRange.max)}
            </span>
          </div>
        </div>

        {/* Period Performance */}
        <div className="mt-6">
          <div className="grid grid-cols-3 gap-4 text-sm mb-3">
            <div />
            <div className="text-right text-muted-foreground">%CHG</div>
            <div className="text-right text-muted-foreground">AARG</div>
          </div>
          <div className="grid grid-cols-3 gap-4 py-3 border-b border-border">
            <span className="text-foreground font-medium">1M</span>
            <span className={`text-right ${performance.periodPerformance["1M"].change >= 0 ? "text-success" : "text-destructive"}`}>
              {formatPercent(performance.periodPerformance["1M"].change)}
            </span>
            <span className={`text-right ${performance.periodPerformance["1M"].aarg >= 0 ? "text-success" : "text-destructive"}`}>
              {formatPercent(performance.periodPerformance["1M"].aarg)}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-4 py-3 border-b border-border">
            <span className="text-foreground font-medium">3M</span>
            <span className={`text-right ${performance.periodPerformance["3M"].change >= 0 ? "text-success" : "text-destructive"}`}>
              {formatPercent(performance.periodPerformance["3M"].change)}
            </span>
            <span className={`text-right ${performance.periodPerformance["3M"].aarg >= 0 ? "text-success" : "text-destructive"}`}>
              {formatPercent(performance.periodPerformance["3M"].aarg)}
            </span>
          </div>
        </div>
      </div>
    </MobileShell>
  )
}
