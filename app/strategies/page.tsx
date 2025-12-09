"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { MobileShell } from "@/components/mobile-shell"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ChevronLeft, ChevronDown, SlidersHorizontal, Hexagon, Plus, Loader2 } from "lucide-react"
import Image from "next/image"
import { getStrategies } from "@/lib/api"
import type { Strategy } from "@/lib/types"

interface StrategyWithRecommendation extends Strategy {
  hasPendingRecommendation: boolean
}

export default function StrategiesPage() {
  const [strategies, setStrategies] = useState<StrategyWithRecommendation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchStrategies() {
      try {
        setIsLoading(true)
        console.log("[StrategiesList] Fetching strategies...")
        const data = await getStrategies()
        console.log("[StrategiesList] Strategies loaded:", data)
        
        // Fetch all pending recommendations at once
        const pendingRecommendationsResponse = await fetch("/api/recommendations/pending")
        let pendingRecommendationIds: Set<string> = new Set()
        
        if (pendingRecommendationsResponse.ok) {
          const pendingRecs = await pendingRecommendationsResponse.json()
          pendingRecs.forEach((rec: { strategy_id: string }) => {
            pendingRecommendationIds.add(rec.strategy_id)
          })
        }
        
        // Map strategies with recommendation status and sort automatically
        const strategiesWithRecommendations = data.map((strategy) => ({
          ...strategy,
          hasPendingRecommendation: pendingRecommendationIds.has(strategy.id),
        }))
        
        // Automatically sort: strategies with pending recommendations first
        const sorted = strategiesWithRecommendations.sort((a, b) => {
          if (a.hasPendingRecommendation && !b.hasPendingRecommendation) return -1
          if (!a.hasPendingRecommendation && b.hasPendingRecommendation) return 1
          return 0
        })
        
        setStrategies(sorted)
        setError(null)
      } catch (err) {
        console.error("[StrategiesList] Error fetching strategies:", err)
        setError(err instanceof Error ? err.message : "Failed to load strategies")
      } finally {
        setIsLoading(false)
      }
    }
    fetchStrategies()
  }, [])

  // Format date for display
  const formatDate = (date: Date | string) => {
    const d = typeof date === "string" ? new Date(date) : date
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  }

  // Calculate YTD return (placeholder - would need performance data)
  const calculateYTD = () => {
    // This would need actual performance data
    return "+247"
  }

  return (
    <MobileShell>
      <div className="space-y-6">
        {/* Hero Cards */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="relative bg-[#f5f5f0] aspect-square rounded-2xl overflow-hidden">
            <Image
              src="/illustrations/create-strategy.png"
              alt="Create Strategy"
              fill
              className="object-cover"
            />
            <Link 
              href="/strategies/create"
              className="absolute bottom-[15px] left-0 right-0 px-4 z-10"
            >
              <Button className="w-full bg-primary hover:bg-[#7167EF] text-primary-foreground rounded-full gap-1">
                <Plus className="w-4 h-4" />
                Create Strategy
              </Button>
            </Link>
          </Card>

          <Card className="relative bg-primary aspect-square rounded-2xl overflow-hidden">
            <Image
              src="/illustrations/manage-performance.png"
              alt="Manage Performance"
              fill
              className="object-cover"
            />
            <Link 
              href="/home"
              className="absolute bottom-[15px] left-0 right-0 px-4 z-10"
            >
              <Button className="w-full bg-primary hover:bg-[#7167EF] text-primary-foreground rounded-full">
                Manage Goals
              </Button>
            </Link>
          </Card>
        </div>

        {/* Strategies Section */}
        <div>
          <h2 className="text-xl font-semibold text-foreground mb-4">Strategies</h2>

          {/* Filters */}
          <div className="flex items-center gap-2 mb-4">
            <Button variant="secondary" size="sm" className="rounded-full">
              <SlidersHorizontal className="w-4 h-4" />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="sm" className="rounded-full gap-1">
                  All Types <ChevronDown className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem>All Types</DropdownMenuItem>
                <DropdownMenuItem>High Risk</DropdownMenuItem>
                <DropdownMenuItem>Moderate</DropdownMenuItem>
                <DropdownMenuItem>Low Risk</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="sm" className="rounded-full gap-1">
                  All Assets <ChevronDown className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem>All Assets</DropdownMenuItem>
                <DropdownMenuItem>Crypto</DropdownMenuItem>
                <DropdownMenuItem>NFTs</DropdownMenuItem>
                <DropdownMenuItem>ETFs</DropdownMenuItem>
                <DropdownMenuItem>Stocks</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* YTD Header */}
          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-3xl font-bold text-foreground">{calculateYTD()}</span>
            <span className="text-xl text-foreground">%</span>
            <span className="text-muted-foreground text-sm">YTD</span>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Error State */}
          {error && !isLoading && (
            <div className="text-center py-8">
              <p className="text-destructive text-sm">{error}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => window.location.reload()}
              >
                Retry
              </Button>
            </div>
          )}

          {/* Strategy List */}
          {!isLoading && !error && (
            <div className="space-y-0 -mx-4">
              {strategies.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm px-4">
                  No strategies found. Create your first strategy to get started.
                </div>
              ) : (
                strategies.map((strategy) => (
                  <Link
                    key={strategy.id}
                    href={`/strategies/${strategy.id}`}
                    className="relative grid grid-cols-[auto_1fr_auto] gap-4 items-center py-3 px-4 hover:bg-secondary/50 transition-colors corner rounded-lg block">
                    {/* Custom indicator for new recommendations - positioned absolutely flush to left */}
                    {strategy.hasPendingRecommendation && (
                      <div className="absolute left-0 top-0 bottom-0 flex items-center">
                         <svg className="w-4 h-4 text-primary" xmlns="http://www.w3.org/2000/svg" width="11" height="18" viewBox="0 0 11 18" fill="currentColor">
                            <path d="M5.46322 9L10.9256 17.9984V18H0V0H10.9256L5.46322 9Z"/>
                          </svg>
                      </div>
                    )}
                    {/* Hexagon icon */}
                    <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
                      
                      <Image
                        src="/botIcon.png"
                        alt="Bot Icon"
                        width={24}
                        height={24}
                        className="object-cover"
                      />
                    </div>
                    {/* Strategy name and date */}
                    <div>
                      <p className="text-foreground font-medium text-sm">{strategy.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {formatDate(strategy.created_at)}
                      </p>
                    </div>
                    {/* Active status indicator */}
                    <div
                      className={`w-3 h-3 rounded-full ${strategy.is_active ? "bg-primary" : "bg-primary/30"}`}
                    />
                  </Link>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </MobileShell>
  )
}

