import { readFileSync } from "fs"
import { join } from "path"
import { config } from "dotenv"
import { neon } from "@neondatabase/serverless"

// Load environment variables from .env.local
config({ path: ".env.local" })

const DATABASE_URL = process.env.DATABASE_URL

if (!DATABASE_URL) {
  console.error("Error: DATABASE_URL not found in .env.local")
  process.exit(1)
}

async function runMigration() {
  try {
    const neonSql = neon(DATABASE_URL)
    
    console.log("Running portfolio value snapshots migration...")
    
    const migrationSQL = readFileSync(
      join(__dirname, "../prisma/migrations/add_portfolio_value_snapshots.sql"),
      "utf-8"
    )

    // Split by semicolons and execute each statement
    // Filter out comments and empty statements
    const statements = migrationSQL
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith("--"))

    for (const statement of statements) {
      if (statement.length > 0) {
        const preview = statement.substring(0, 80).replace(/\s+/g, " ")
        console.log(`Executing: ${preview}...`)
        await neonSql.query(statement)
      }
    }

    console.log("✅ Migration completed successfully!")
    console.log("The portfolio_value_snapshots table has been created.")
    process.exit(0)
  } catch (error) {
    console.error("❌ Migration failed:", error)
    if (error instanceof Error) {
      console.error("Error details:", error.message)
    }
    process.exit(1)
  }
}

runMigration()

