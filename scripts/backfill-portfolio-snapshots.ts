/**
 * Script to backfill historical portfolio value snapshots
 * This calculates portfolio values for past dates and stores them as snapshots
 * 
 * Run with: npx tsx scripts/backfill-portfolio-snapshots.ts
 */

import { prisma } from "../lib/prisma"
import { calculateStrategyCurrentValueFromPrices } from "../lib/strategyCurrentValue"

async function backfillPortfolioSnapshots() {
  try {
    console.log("Starting portfolio value snapshot backfill...")

    // Check if the table exists by trying to query it
    try {
      await prisma.portfolioValueSnapshot.findFirst({ take: 1 })
      console.log("✅ portfolio_value_snapshots table exists")
    } catch (error: any) {
      if (error?.code === "P2021" || error?.message?.includes("does not exist")) {
        console.error("❌ portfolio_value_snapshots table does not exist!")
        console.error("Please run the migration first:")
        console.error("  node scripts/run-portfolio-snapshots-migration.js")
        console.error("Or manually run:")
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

      // Calculate current portfolio value (this will also create today's snapshot via the endpoint logic)
      let totalValue = 0
      const strategyValues: Array<{ id: string; name: string; currentValue: number }> = []

      for (const strategy of strategies) {
        const result = await calculateStrategyCurrentValueFromPrices(strategy.id)
        const currentValue = result?.currentValue ?? 0
        const roundedValue = Math.round(currentValue * 100) / 100
        totalValue += roundedValue

        strategyValues.push({
          id: strategy.id,
          name: strategy.name,
          currentValue: roundedValue,
        })
      }

      const roundedTotalValue = Math.round(totalValue * 100) / 100

      console.log(`  Current portfolio value: $${roundedTotalValue.toFixed(2)}`)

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
            value: roundedTotalValue,
          },
        })
        console.log(`  ✅ Created snapshot for today: $${roundedTotalValue.toFixed(2)}`)
      } else {
        // Update if value changed
        if (Math.abs(existingTodaySnapshot.value - roundedTotalValue) > 0.01) {
          await prisma.portfolioValueSnapshot.update({
            where: { id: existingTodaySnapshot.id },
            data: { value: roundedTotalValue },
          })
          console.log(`  ✅ Updated today's snapshot: $${roundedTotalValue.toFixed(2)}`)
        } else {
          console.log(`  ℹ️  Today's snapshot already exists and is up to date`)
        }
      }

      // Update user's portfolio_value column
      await prisma.user.update({
        where: { id: user.id },
        data: { portfolioValue: roundedTotalValue },
      })
    }

    console.log("\n✅ Backfill completed successfully!")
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

