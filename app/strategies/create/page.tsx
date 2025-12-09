"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { MobileShell } from "@/components/mobile-shell"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { createStrategy } from "@/lib/api"
import type { StrategyQuestionnaire } from "@/lib/types"
import { X, ArrowRight, Info, Loader2 } from "lucide-react"

type Step = "risk" | "management" | "alignment"

const assetClasses = ["Crypto", "Bonds", "ETFs", "Individual Stocks", "Gold", "NFTs"]

// Generate a random 3-word strategy name
function generateRandomStrategyName(): string {
  const adjectives = [
    "Dynamic", "Adaptive", "Strategic", "Intelligent", "Optimized", "Advanced",
    "Precision", "Elite", "Progressive", "Innovative", "Robust", "Agile",
    "Smart", "Efficient", "Balanced", "Focused", "Growth", "Momentum",
    "Value", "Quality", "Stable", "Secure", "Rapid", "Steady"
  ]
  
  const nouns = [
    "Portfolio", "Strategy", "Fund", "Allocation", "Approach", "Method",
    "System", "Model", "Plan", "Framework", "Solution", "Program",
    "Initiative", "Venture", "Investment", "Asset", "Position", "Holdings"
  ]
  
  const descriptors = [
    "Plus", "Pro", "Elite", "Premium", "Advanced", "Max",
    "Ultra", "Prime", "Select", "Core", "Edge", "Prime",
    "Alpha", "Beta", "Gamma", "Delta", "Omega", "Nexus"
  ]
  
  const randomAdjective = adjectives[Math.floor(Math.random() * adjectives.length)]
  const randomNoun = nouns[Math.floor(Math.random() * nouns.length)]
  const randomDescriptor = descriptors[Math.floor(Math.random() * descriptors.length)]
  
  return `${randomAdjective} ${randomNoun} ${randomDescriptor}`
}

export default function CreateStrategyPage() {
  const router = useRouter()
  const { toast } = useToast()
  const [step, setStep] = useState<Step>("risk")
  const [strategyName, setStrategyName] = useState(() => generateRandomStrategyName())
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Risk step
  const [riskTolerance, setRiskTolerance] = useState<"Low" | "Med" | "High">("High")
  const [investmentHorizon, setInvestmentHorizon] = useState([46]) // Default to 1Y (value 33-49 shows "1Y")
  const [capitalAtRisk, setCapitalAtRisk] = useState("1000")

  // Management step
  const [lossThreshold, setLossThreshold] = useState([64])
  const [profitLockThreshold, setProfitLockThreshold] = useState("20%")
  const [marketSensitivity, setMarketSensitivity] = useState<"High" | "Med" | "Low">("Med")
  const [investmentConcentration, setInvestmentConcentration] = useState<"Balanced" | "Focused">("Balanced")
  const [selectedAssets, setSelectedAssets] = useState(["Crypto", "Bonds", "ETFs", "Individual Stocks", "Gold", "NFTs"])
  const [leverageEnabled, setLeverageEnabled] = useState(false)
  const [esgEnabled, setEsgEnabled] = useState(false)

  const handleNext = () => {
    if (step === "risk") setStep("management")
    else if (step === "management") setStep("alignment")
  }

  const handleCreate = async () => {
    if (isSubmitting) return

    setIsSubmitting(true)

    try {
      // Map investment horizon slider (0-100) to days
      const horizonValue = investmentHorizon[0]
      const investmentHorizonDays = horizonValue < 33 ? 90 : horizonValue < 66 ? 365 : 1095
      
      // Parse capital at risk (remove $ and commas, convert to number)
      const parsed = parseFloat(capitalAtRisk.replace(/[$,]/g, ""))
      const capitalAtRiskNum = isNaN(parsed) ? undefined : parsed

      const payload: StrategyQuestionnaire = {
        // userId is no longer needed - API route will get it from authenticated user
        name: strategyName,
        riskTolerance: (riskTolerance === "Low" ? "LOW" : riskTolerance === "Med" ? "MEDIUM" : "HIGH") as "LOW" | "MEDIUM" | "HIGH",
        timeHorizon: (horizonValue < 33 ? "SHORT" : horizonValue < 66 ? "MEDIUM" : "LONG") as "SHORT" | "MEDIUM" | "LONG",
        leverageComfort: (leverageEnabled ? "high" : "none") as "none" | "low" | "high",
        capitalAtRisk: capitalAtRiskNum,
        investmentHorizonDays,
      }
      
      console.log("[CreateStrategy] Creating strategy with payload:", payload)
      const strategy = await createStrategy(payload)
      console.log("[CreateStrategy] Strategy created successfully:", strategy)

      // Success - navigate to the newly created strategy detail page
      toast({
        title: "Strategy created successfully",
        description: `"${strategyName}" has been created.`,
      })

      // Navigate to the newly created strategy detail page
      router.push(`/strategies/${strategy.id}`)
    } catch (error) {
      console.error("[CreateStrategy] Error creating strategy:", error)
      toast({
        variant: "destructive",
        title: "Failed to create strategy",
        description: error instanceof Error ? error.message : "An unexpected error occurred. Please try again.",
      })
      setIsSubmitting(false)
    }
  }

  const toggleAsset = (asset: string) => {
    setSelectedAssets((prev) => (prev.includes(asset) ? prev.filter((a) => a !== asset) : [...prev, asset]))
  }

  // Convert investment horizon slider value to human-readable format
  // Slider value 0-100 maps to: < 33 = 90 days (SHORT), < 66 = 365 days (MEDIUM), >= 66 = 1095 days (LONG)
  const getInvestmentHorizonLabel = (value: number): string => {
    // More granular mapping for better UX
    if (value < 5) return "1W"
    if (value < 10) return "1M"
    if (value < 20) return "3M"
    if (value < 33) return "6M"
    if (value < 50) return "1Y"
    if (value < 60) return "2Y"
    if (value < 75) return "3Y"
    if (value < 90) return "5Y"
    return "10Y+"
  }

  const renderRiskStep = () => (
    <div className="space-y-6">
      <div>
        <img
          src="/illustrations/Strategy_Image_1.png"
          alt="Risk Assessment"
          className="w-full h-32 object-cover rounded-xl bg-gradient-to-r from-blue-100 to-purple-100"
        />
      </div>

      <div>
        <h2 className="text-xl font-semibold text-foreground mb-6">Risk</h2>

        {/* Risk Tolerance */}
        <div className="mb-6">
          <div className="flex items-center gap-1 mb-2">
            <Label className="text-sm text-foreground">Risk Tolerance</Label>
            <Info className="w-3 h-3 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-xs mb-3">How would you rate your risk tolerance?</p>
          <div className="flex gap-2">
            {(["Low", "Med", "High"] as const).map((level) => (
              <Button
                key={level}
                variant={riskTolerance === level ? "default" : "outline"}
                size="sm"
                onClick={() => setRiskTolerance(level)}
                className={`flex-1 rounded-full ${riskTolerance === level ? "bg-primary" : ""}`}
              >
                {level}
              </Button>
            ))}
          </div>
        </div>

        {/* Investment Horizon */}
        <div className="mb-6">
          <div className="flex items-center gap-1 mb-2">
            <Label className="text-sm text-foreground">Investment Horizon</Label>
            <Info className="w-3 h-3 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-xs mb-3">
            What is the expected timeframe for exposing assets to risk?
          </p>
          <div className="flex justify-between text-xs text-muted-foreground mb-2">
            <span>1W</span>
            <span className="text-primary">{getInvestmentHorizonLabel(investmentHorizon[0])}</span>
            <span>10+ Years</span>
          </div>
          <Slider
            value={investmentHorizon}
            onValueChange={setInvestmentHorizon}
            min={0}
            max={100}
            step={1}
            className="w-full"
          />
        </div>

        {/* Capital at Risk */}
        <div className="mb-6">
          <div className="flex items-center gap-1 mb-2">
            <Label className="text-sm text-foreground">Capital at Risk</Label>
            <Info className="w-3 h-3 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-xs mb-3">What amount of capital are you willing to risk?</p>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
            <Input
              type="text"
              value={capitalAtRisk}
              onChange={(e) => setCapitalAtRisk(e.target.value)}
              className="pl-7 bg-transparent border-border"
            />
          </div>
        </div>
      </div>
    </div>
  )

  const renderManagementStep = () => (
    <div className="space-y-6">
      <div>
        <img
          src="/illustrations/Strategy_Image_2.png"
          alt="Management Factors"
          className="w-full h-32 object-cover rounded-xl bg-gradient-to-r from-blue-100 to-purple-100"
        />
        <p className="text-center text-muted-foreground mt-2">
          Excellent! Now {"let's"} adjust the asset management factors.
        </p>
      </div>

      <div>
        <h2 className="text-xl font-semibold text-foreground mb-6">Management Factors</h2>

        {/* Loss Threshold */}
        <div className="mb-6">
          <div className="flex items-center gap-1 mb-2">
            <Label className="text-sm text-foreground">Loss Threshold</Label>
            <Info className="w-3 h-3 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-xs mb-3">
            Set the maximum acceptable loss on an asset before the AI should execute a sell order.
          </p>
          <div className="flex justify-between text-xs text-muted-foreground mb-2">
            <span>0%</span>
            <span className="text-primary">{lossThreshold[0]}%</span>
            <span>100%</span>
          </div>
          <Slider value={lossThreshold} onValueChange={setLossThreshold} max={100} step={1} className="w-full" />
        </div>

        {/* Profit-Lock Threshold */}
        <div className="mb-6">
          <div className="flex items-center gap-1 mb-2">
            <Label className="text-sm text-foreground">Profit-Lock Threshold</Label>
            <Info className="w-3 h-3 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-xs mb-3">
            Set the threshold for profits that are secured by selling part or all of your position.
          </p>
          <Input
            type="text"
            value={profitLockThreshold}
            onChange={(e) => setProfitLockThreshold(e.target.value)}
            className="bg-transparent border-border"
          />
        </div>

        {/* Market Sensitivity */}
        <div className="mb-6">
          <div className="flex items-center gap-1 mb-2">
            <Label className="text-sm text-foreground">Market Sensitivity</Label>
            <Info className="w-3 h-3 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-xs mb-3">
            Determines how quickly the AI should react to market changes
          </p>
          <div className="flex gap-2">
            {(["High", "Med", "Low"] as const).map((level) => (
              <Button
                key={level}
                variant={marketSensitivity === level ? "default" : "outline"}
                size="sm"
                onClick={() => setMarketSensitivity(level)}
                className={`flex-1 rounded-full ${marketSensitivity === level ? "bg-primary" : ""}`}
              >
                {level}
              </Button>
            ))}
          </div>
        </div>

        {/* Investment Concentration */}
        <div className="mb-6">
          <div className="flex items-center gap-1 mb-2">
            <Label className="text-sm text-foreground">Investment Concentration</Label>
            <Info className="w-3 h-3 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-xs mb-3">
            Indicates whether you prefer a broad range of assets or a focused position.
          </p>
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                checked={investmentConcentration === "Balanced"}
                onChange={() => setInvestmentConcentration("Balanced")}
                className="w-4 h-4 text-primary"
              />
              <span className="text-foreground">Balanced</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                checked={investmentConcentration === "Focused"}
                onChange={() => setInvestmentConcentration("Focused")}
                className="w-4 h-4 text-primary"
              />
              <span className="text-foreground">Focused</span>
            </label>
          </div>
        </div>

        {/* Asset Classes */}
        <div className="mb-6">
          <div className="flex items-center gap-1 mb-2">
            <Label className="text-sm text-foreground">Asset Classes</Label>
            <Info className="w-3 h-3 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-xs mb-3">Define which asset classes are available for trade.</p>
          <div className="flex flex-wrap gap-2">
            {assetClasses.map((asset) => (
              <Badge
                key={asset}
                variant={selectedAssets.includes(asset) ? "default" : "outline"}
                className={`cursor-pointer px-3 py-1 ${selectedAssets.includes(asset) ? "bg-primary" : ""}`}
                onClick={() => toggleAsset(asset)}
              >
                {asset}
                {selectedAssets.includes(asset) && <X className="w-3 h-3 ml-1" />}
              </Badge>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1">
                <Label className="text-sm text-foreground">Leverage Use</Label>
                <Info className="w-3 h-3 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-xs">
                Specifies whether to use leveraged positions to boost gains. (involves risk)
              </p>
            </div>
            <Switch checked={leverageEnabled} onCheckedChange={setLeverageEnabled} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1">
                <Label className="text-sm text-foreground">
                  Environmental, Social, and Governance (ESG) Preference
                </Label>
                <Info className="w-3 h-3 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground text-xs">
                Indicates that you would like to prioritize investments in ESG-compliant assets.
              </p>
            </div>
            <Switch checked={esgEnabled} onCheckedChange={setEsgEnabled} />
          </div>
        </div>
      </div>
    </div>
  )

  const renderAlignmentStep = () => (
    <div className="space-y-6">
      <div>
        <img
          src="/illustrations/Strategy_Image_3.png"
          alt="Strategy Alignment"
          className="w-full h-32 object-cover rounded-xl bg-gradient-to-r from-blue-100 to-purple-100"
        />
        <p className="text-center text-muted-foreground mt-2">
          Perfect! {"Let's"} ensure that this strategy aligns with your goals.
        </p>
      </div>

      <div>
        <h2 className="text-xl font-semibold text-foreground mb-6">Alignment</h2>

        {/* Dynamic Management */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="flex items-center gap-1">
              <Label className="text-sm text-foreground">Dynamic Management</Label>
              <Info className="w-3 h-3 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground text-xs">
              AI will automatically rebalance and provide regular updates via notification on risk.
            </p>
          </div>
          <Switch defaultChecked />
        </div>

        {/* Strategy Alignment Card */}
        <Card className="bg-card border-border p-4 mb-6">
          <h3 className="text-foreground font-medium mb-4">Strategy Alignment</h3>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Portfolio Diversification Impact</span>
              <span className="text-cyan-400">Increase</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Risk Assessment</span>
              <span className="text-yellow-400">Low</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Historical Data Match</span>
              <span className="text-red-400">High</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Capital Exposure</span>
              <span className="text-cyan-400">Low</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">AI Confidence</span>
              <span className="text-foreground font-medium">88.9%</span>
            </div>
          </div>
        </Card>

        {/* Parameters Card */}
        <Card className="bg-card border-border p-4">
          <h3 className="text-foreground font-medium mb-4">Parameters</h3>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Initial Capital</span>
              <span className="text-foreground">12,000.00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Investment Time</span>
              <span className="text-foreground">1 year</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Evaluation Metric</span>
              <span className="text-foreground">Return / S&P 500</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Risk/Reward Ratio</span>
              <span className="text-foreground">33%/ 66%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Target Annual Growth Rate</span>
              <span className="text-foreground">~24%</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )

  return (
    <MobileShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-foreground">Create Strategy</h1>
          <button onClick={() => router.back()} className="p-2">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Strategy Name Input */}
        <div>
          <Label htmlFor="strategy-name" className="text-sm text-foreground mb-2 block">
            Strategy Name
          </Label>
          <Input
            id="strategy-name"
            type="text"
            value={strategyName}
            onChange={(e) => setStrategyName(e.target.value)}
            placeholder="Enter strategy name"
            className="bg-transparent border-border"
            maxLength={100}
          />
          <p className="text-muted-foreground text-xs mt-1">
            Give your strategy a memorable name
          </p>
        </div>

        {/* Step indicator text */}
        <p className="text-muted-foreground">
          {step === "risk" && "Let's start by gathering some information about you!"}
          {step === "management" && "Excellent! Now let's adjust the asset management factors."}
          {step === "alignment" && "Perfect! Let's ensure that this strategy aligns with your goals."}
        </p>

        {/* Step Content */}
        {step === "risk" && renderRiskStep()}
        {step === "management" && renderManagementStep()}
        {step === "alignment" && renderAlignmentStep()}

        {/* Continue/Create Button */}
        <Button
          onClick={step === "alignment" ? handleCreate : handleNext}
          disabled={isSubmitting || (step === "alignment" && !strategyName.trim())}
          className="w-full bg-transparent border border-foreground/20 text-foreground hover:bg-secondary rounded-full gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Creating...
            </>
          ) : (
            <>
              {step === "alignment" ? "Create Strategy" : "Continue"}
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </Button>
      </div>
    </MobileShell>
  )
}
