"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { MobileShell } from "@/components/mobile-shell"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowDownToLine, ArrowUpFromLine, DollarSign, Plus, ChevronRight, Eye, EyeOff, Wallet, Loader2 } from "lucide-react"
import { getAssets, type Assets } from "@/lib/api"

export default function AssetsPage() {
  const [showBalance, setShowBalance] = useState(true)
  const [assets, setAssets] = useState<Assets | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchAssets() {
      try {
        setIsLoading(true)
        console.log("[Assets] Fetching assets...")
        const data = await getAssets()
        console.log("[Assets] Assets loaded:", data)
        setAssets(data)
        setError(null)
      } catch (err) {
        console.error("[Assets] Error fetching assets:", err)
        setError(err instanceof Error ? err.message : "Failed to load assets")
      } finally {
        setIsLoading(false)
      }
    }
    fetchAssets()
  }, [])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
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

  if (error || !assets) {
    return (
      <MobileShell>
        <div className="text-center py-12">
          <p className="text-destructive text-sm mb-4">{error || "Failed to load assets"}</p>
        </div>
      </MobileShell>
    )
  }

  return (
    <MobileShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-foreground">Wallet</h1>

        {/* Balance Card */}
        <Card className="bg-card border-border p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-muted-foreground text-xs uppercase tracking-wide">YOUR BALANCE</span>
          </div>
          <div className="flex items-center gap-2 mb-6">
            <span className="text-4xl font-bold text-foreground">
              {showBalance ? formatCurrency(assets.balance) : "••••••"}
            </span>
            <button onClick={() => setShowBalance(!showBalance)} className="p-1">
              {showBalance ? (
                <Eye className="w-5 h-5 text-muted-foreground" />
              ) : (
                <EyeOff className="w-5 h-5 text-muted-foreground" />
              )}
            </button>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-4 gap-4">
            <button className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
                <ArrowDownToLine className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="text-foreground text-xs">Transfer</span>
            </button>
            <button className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
                <ArrowUpFromLine className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="text-foreground text-xs">Withdraw</span>
            </button>
            <button className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="text-foreground text-xs">Invest</span>
            </button>
            <button className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
                <Plus className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="text-foreground text-xs">Fund</span>
            </button>
          </div>
        </Card>

        {/* Accounts Section */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">Accounts</h2>
            <Button variant="default" size="sm" className="rounded-full gap-1 bg-primary">
              <Plus className="w-4 h-4" />
              Account
            </Button>
          </div>

          <div className="space-y-2">
            {assets.accounts.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">No accounts found</div>
            ) : (
              assets.accounts.map((account) => (
                <div key={account.id} className="flex items-center justify-between py-3 border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg overflow-hidden flex items-center justify-center bg-white">
                      <Image
                        src={account.logo || "/placeholder.svg"}
                        alt={account.name}
                        width={40}
                        height={40}
                        className="object-contain"
                      />
                    </div>
                    <div>
                      <p className="text-foreground font-medium">{account.name}</p>
                      {account.ending && (
                        <p className="text-muted-foreground text-sm">Account Ending ....{account.ending}</p>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Wallets Section */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">Wallets</h2>
            <Button variant="default" size="sm" className="rounded-full gap-1 bg-primary">
              <Plus className="w-4 h-4" />
              Wallet
            </Button>
          </div>

          <div className="space-y-2">
            {assets.wallets.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">No wallets found</div>
            ) : (
              assets.wallets.map((wallet) => (
                <div key={wallet.id} className="flex items-center justify-between py-3 border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center">
                      {wallet.logo ? (
                        <span className="text-white font-semibold text-xs">{wallet.logo}</span>
                      ) : (
                        <Wallet className="w-5 h-5 text-white" />
                      )}
                    </div>
                    <div>
                      <p className="text-foreground font-medium">{wallet.name}</p>
                      {wallet.description && (
                        <p className="text-muted-foreground text-sm">{wallet.description}</p>
                      )}
                    </div>
                  </div>
                  {wallet.balance !== undefined && (
                    <span className="text-foreground font-medium">{formatCurrency(wallet.balance)}</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Exchanges Section */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">Exchanges</h2>
            <Button variant="default" size="sm" className="rounded-full bg-primary">
              Transfer
            </Button>
          </div>

          <div className="space-y-2">
            {assets.exchanges.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">No exchanges found</div>
            ) : (
              assets.exchanges.map((exchange) => (
                <div key={exchange.id} className="flex items-center justify-between py-3 border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-900 flex items-center justify-center">
                      {exchange.logo ? (
                        <span className="text-white font-semibold text-xs italic">{exchange.logo}</span>
                      ) : (
                        <span className="text-white font-semibold text-xs italic">
                          {exchange.name.split(" ")[0]}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-foreground font-medium">{exchange.name}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </MobileShell>
  )
}
