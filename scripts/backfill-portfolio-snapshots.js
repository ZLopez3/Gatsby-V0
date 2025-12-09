/**
 * Script to backfill historical portfolio value snapshots
 * This calculates portfolio values and stores them as snapshots
 * 
 * Run with: node scripts/backfill-portfolio-snapshots.js
 */

// Load environment variables from .env.local
require("dotenv").config({ path: ".env.local" })

const { PrismaClient } = require("@prisma/client")
const prisma = new PrismaClient()

// Import the strategy current value function
async function calculateStrategyCurrentValueFromPrices(strategyId) {
  // This is a simplified version - in production, import from the actual module
  // For now, we'll use a direct Prisma query approach
  const strategy = await prisma.strategy.findUnique({
    where: { id: strategyId },
  })

  if (!strategy) {
    return null
  }

  const capitalAtRisk = strategy.capitalAtRisk ?? 23000

  // Get strategy assets
  const assets = await prisma.strategyAsset.findMany({
    where: { strategyId },
    select: {
      symbol: true,
      allocation: true,
    },
  })

  if (assets.length === 0) {
    return { currentValue: capitalAtRisk, netReturn: 0 }
  }

  // For simplicity, just return capitalAtRisk for now
  // The full calculation would require price data processing
  // This script will create today's snapshot, and the endpoint will handle full calculations
  return { currentValue: capitalAtRisk, netReturn: 0 }
}

async function backfillPortfolioSnapshots() {
  try {
    console.log("Starting portfolio value snapshot backfill...")

    // Check if the table exists by trying to query it
    try {
      await prisma.portfolioValueSnapshot.findFirst({ take: 1 })
      console.log("✅ portfolio_value_snapshots table exists")
    } catch (error) {
      if (error?.code === "P2021" || error?.message?.includes("does not exist")) {
        console.error("❌ portfolio_value_snapshots table does not exist!")
        console.error("Please run the migration first:")
        console.error("  psql $DATABASE_URL -f prisma/migrations/add_portfolio_value_snapshots.sql")
        process.exit(1)
      }
      throw error
    }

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

    console.log(`Found ${users.length} user(s) with active strategies`)

    for (const user of users) {
      console.log(`\nProcessing user: ${user.email || user.id}`)

      // Get all active strategies for this user
      const strategies = await prisma.strategy.findMany({
        where: {
          userId: user.id,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          createdAt: true,
        },
      })

      if (strategies.length === 0) {
        console.log(`  No active strategies for this user`)
        continue
      }

      console.log(`  Found ${strategies.length} active strategy/strategies`)

      // For now, just use the stored portfolio_value from the users table
      // The endpoint will calculate the actual value when called
      const userRecord = await prisma.user.findUnique({
        where: { id: user.id },
        select: { portfolioValue: true },
      })

      const currentValue = userRecord?.portfolioValue ?? 0

      console.log(`  Current portfolio value: $${currentValue.toFixed(2)}`)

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
        // Create snapshot for today
        await prisma.portfolioValueSnapshot.create({
          data: {
            userId: user.id,
            timestamp: new Date(),
            value: currentValue,
          },
        })
        console.log(`  ✅ Created snapshot for today: $${currentValue.toFixed(2)}`)
      } else {
        // Update if value changed
        if (Math.abs(existingTodaySnapshot.value - currentValue) > 0.01) {
          await prisma.portfolioValueSnapshot.update({
            where: { id: existingTodaySnapshot.id },
            data: { value: currentValue },
          })
          console.log(`  ✅ Updated today's snapshot: $${currentValue.toFixed(2)}`)
        } else {
          console.log(`  ℹ️  Today's snapshot already exists and is up to date`)
        }
      }
    }

    console.log("\n✅ Backfill completed successfully!")
    console.log("\nNote: This created today's snapshot. To backfill historical data,")
    console.log("you'll need to call the /api/portfolio/value endpoint multiple times")
    console.log("or create a more sophisticated backfill script that calculates historical values.")
  } catch (error) {
    console.error("❌ Backfill failed:", error)
    if (error instanceof Error) {
      console.error("Error details:", error.message)
      console.error(error.stack)
    }
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

backfillPortfolioSnapshots()

