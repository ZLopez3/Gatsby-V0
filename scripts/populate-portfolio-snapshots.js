/**
 * Script to populate portfolio value snapshots
 * Uses the existing calculation logic to create snapshots
 * 
 * Run with: node scripts/populate-portfolio-snapshots.js
 */

// Load .env.local if it exists
try {
  require("dotenv").config({ path: ".env.local" })
} catch (e) {
  // dotenv not available, try to use env vars directly
}

const { PrismaClient } = require("@prisma/client")

// Import the calculation function - we'll need to inline it or import differently
// For now, let's use a simpler approach that calls the calculation logic

async function populateSnapshots() {
  const prisma = new PrismaClient()
  
  try {
    console.log("Starting portfolio value snapshot population...")

    // Get all users with active strategies
    const users = await prisma.user.findMany({
      where: {
        strategies: {
          some: {
            isActive: true,
          },
        },
      },
      select: {
        id: true,
        email: true,
      },
    })

    if (users.length === 0) {
      console.log("No users with active strategies found.")
      return
    }

    console.log(`Found ${users.length} user(s) with active strategies\n`)

    for (const user of users) {
      console.log(`Processing user: ${user.email || user.id}`)

      // Get all active strategies
      const strategies = await prisma.strategy.findMany({
        where: {
          userId: user.id,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
        },
      })

      if (strategies.length === 0) {
        console.log(`  No active strategies\n`)
        continue
      }

      console.log(`  Found ${strategies.length} active strategy/strategies`)

      // Calculate current portfolio value by summing strategy values
      // We'll use the same logic as the endpoint
      let totalValue = 0

      for (const strategy of strategies) {
        // Get strategy with capitalAtRisk
        const strategyFull = await prisma.strategy.findUnique({
          where: { id: strategy.id },
        })

        if (!strategyFull) continue

        const capitalAtRisk = strategyFull.capitalAtRisk ?? 23000

        // Get strategy assets
        const assets = await prisma.strategyAsset.findMany({
          where: { strategyId: strategy.id },
          select: {
            symbol: true,
            allocation: true,
          },
        })

        if (assets.length === 0) {
          totalValue += capitalAtRisk
          continue
        }

        // Get performance snapshots to determine date range
        const snapshots = await prisma.strategyPerformanceSnapshot.findMany({
          where: { strategyId: strategy.id },
          select: {
            windowStart: true,
            windowEnd: true,
          },
        })

        if (snapshots.length === 0) {
          totalValue += capitalAtRisk
          continue
        }

        const sortedPerf = [...snapshots].sort((a, b) => 
          a.windowEnd.getTime() - b.windowEnd.getTime()
        )
        const startDate = sortedPerf[0].windowStart
        const endDate = new Date(sortedPerf[sortedPerf.length - 1].windowEnd)

        // Normalize allocations
        const totalAllocation = assets.reduce((sum, a) => sum + a.allocation, 0)
        const allocations = {}
        for (const asset of assets) {
          allocations[asset.symbol] = totalAllocation > 0 ? asset.allocation / totalAllocation : 0
        }

        // Fetch prices
        const symbols = assets.map(a => a.symbol)
        const prices = await prisma.price.findMany({
          where: {
            symbol: { in: symbols },
            timeframe: "1d",
            timestamp: {
              gte: startDate,
              lte: endDate,
            },
          },
          orderBy: { timestamp: "asc" },
          select: {
            symbol: true,
            timestamp: true,
            close: true,
          },
        })

        if (prices.length === 0) {
          totalValue += capitalAtRisk
          continue
        }

        // Group prices by symbol
        const priceMap = new Map()
        for (const price of prices) {
          if (!priceMap.has(price.symbol)) {
            priceMap.set(price.symbol, [])
          }
          priceMap.get(price.symbol).push({
            timestamp: price.timestamp,
            close: price.close,
          })
        }

        // Build unified timeline
        const allTimestamps = new Set()
        for (const priceList of priceMap.values()) {
          for (const price of priceList) {
            allTimestamps.add(price.timestamp.getTime())
          }
        }

        const sortedTimestamps = Array.from(allTimestamps).sort((a, b) => a - b)

        if (sortedTimestamps.length < 2) {
          totalValue += capitalAtRisk
          continue
        }

        // Calculate cumulative return (same logic as calculateStrategyCurrentValueFromPrices)
        let portfolioCumulativeReturn = 0

        for (let i = 1; i < sortedTimestamps.length; i++) {
          const t = sortedTimestamps[i]
          const tPrev = sortedTimestamps[i - 1]
          const daysDiff = (t - tPrev) / (1000 * 60 * 60 * 24)

          if (daysDiff <= 2) {
            let portfolioReturn = 0
            let hasData = false

            for (const [symbol, weight] of Object.entries(allocations)) {
              const symbolPrices = priceMap.get(symbol)
              if (!symbolPrices || symbolPrices.length < 2) continue

              const priceToday = symbolPrices.find(
                p => Math.abs(p.timestamp.getTime() - t) < 12 * 60 * 60 * 1000
              )
              const priceYesterday = symbolPrices.find(
                p => Math.abs(p.timestamp.getTime() - tPrev) < 12 * 60 * 60 * 1000
              )

              if (priceToday && priceYesterday) {
                const dailyReturn = priceToday.close / priceYesterday.close - 1
                if (dailyReturn > 10 || dailyReturn < -0.9) {
                  continue
                }
                portfolioReturn += weight * dailyReturn
                hasData = true
              }
            }

            if (hasData) {
              portfolioCumulativeReturn = (1 + portfolioCumulativeReturn) * (1 + portfolioReturn) - 1
            }
          }
        }

        const currentValue = capitalAtRisk * (1 + portfolioCumulativeReturn)
        const roundedValue = Math.round(currentValue * 100) / 100
        totalValue += roundedValue

        console.log(`    ${strategy.name}: $${roundedValue.toFixed(2)}`)
      }

      const roundedTotalValue = Math.round(totalValue * 100) / 100
      console.log(`  Total portfolio value: $${roundedTotalValue.toFixed(2)}`)

      // Check if snapshot for today already exists
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      const existingTodaySnapshot = await prisma.portfolioValueSnapshot.findFirst({
        where: {
          userId: user.id,
          timestamp: {
            gte: today,
            lt: new Date(today.getTime() + 24 * 60 * 60 * 1000),
          },
        },
      })

      if (!existingTodaySnapshot) {
        await prisma.portfolioValueSnapshot.create({
          data: {
            userId: user.id,
            timestamp: new Date(),
            value: roundedTotalValue,
          },
        })
        console.log(`  ✅ Created snapshot for today: $${roundedTotalValue.toFixed(2)}\n`)
      } else {
        if (Math.abs(existingTodaySnapshot.value - roundedTotalValue) > 0.01) {
          await prisma.portfolioValueSnapshot.update({
            where: { id: existingTodaySnapshot.id },
            data: { value: roundedTotalValue },
          })
          console.log(`  ✅ Updated today's snapshot: $${roundedTotalValue.toFixed(2)}\n`)
        } else {
          console.log(`  ℹ️  Today's snapshot already exists and is up to date\n`)
        }
      }

      // Update user's portfolio_value column
      await prisma.user.update({
        where: { id: user.id },
        data: { portfolioValue: roundedTotalValue },
      })
    }

    console.log("✅ Snapshot population completed successfully!")
  } catch (error) {
    console.error("❌ Population failed:", error)
    if (error instanceof Error) {
      console.error("Error details:", error.message)
    }
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

populateSnapshots()

