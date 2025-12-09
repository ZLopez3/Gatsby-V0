"use client"

import { MobileShell } from "@/components/mobile-shell"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Search, TrendingUp, TrendingDown } from "lucide-react"

const trendingAssets = [
  { symbol: "BTC", name: "Bitcoin", price: "$43,567.89", change: "+5.2%", positive: true },
  { symbol: "ETH", name: "Ethereum", price: "$2,345.67", change: "+3.1%", positive: true },
  { symbol: "AAPL", name: "Apple Inc.", price: "$178.45", change: "-0.8%", positive: false },
  { symbol: "NVDA", name: "NVIDIA", price: "$487.20", change: "+2.4%", positive: true },
]

const categories = [
  { name: "Crypto", count: 156 },
  { name: "Stocks", count: 892 },
  { name: "ETFs", count: 234 },
  { name: "NFTs", count: 78 },
]

export default function ExplorePage() {
  return (
    <MobileShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-foreground">Explore</h1>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search assets, strategies..." className="pl-10 bg-secondary border-0 rounded-xl" />
        </div>

        {/* Categories */}
        <div className="grid grid-cols-2 gap-3">
          {categories.map((category) => (
            <Card
              key={category.name}
              className="bg-card border-border p-4 hover:bg-secondary/50 transition-colors cursor-pointer"
            >
              <h3 className="text-foreground font-medium">{category.name}</h3>
              <p className="text-muted-foreground text-sm">{category.count} assets</p>
            </Card>
          ))}
        </div>

        {/* Trending */}
        <div>
          <h2 className="text-lg font-semibold text-foreground mb-4">Trending Today</h2>
          <div className="space-y-2">
            {trendingAssets.map((asset) => (
              <Card key={asset.symbol} className="bg-card border-border p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center">
                    <span className="text-foreground font-medium text-sm">{asset.symbol.slice(0, 2)}</span>
                  </div>
                  <div>
                    <p className="text-foreground font-medium">{asset.symbol}</p>
                    <p className="text-muted-foreground text-sm">{asset.name}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-foreground font-medium">{asset.price}</p>
                  <div className={`flex items-center gap-1 ${asset.positive ? "text-success" : "text-destructive"}`}>
                    {asset.positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    <span className="text-sm">{asset.change}</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </MobileShell>
  )
}
