/**
 * Script to add missing columns to strategies table
 * Uses the existing Neon database connection
 * 
 * Run with: npx tsx scripts/run-add-missing-columns.ts
 */

// Load environment variables from .env.local FIRST (before any imports that use env vars)
import { readFileSync } from "fs"
import { fileURLToPath } from "url"
import { dirname, join } from "path"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Load .env.local manually
try {
  const envFile = readFileSync(join(__dirname, "../.env.local"), "utf-8")
  envFile.split("\n").forEach((line) => {
    const trimmed = line.trim()
    if (trimmed && !trimmed.startsWith("#")) {
      const [key, ...valueParts] = trimmed.split("=")
      if (key && valueParts.length > 0) {
        const value = valueParts.join("=").replace(/^["']|["']$/g, "")
        process.env[key.trim()] = value.trim()
      }
    }
  })
  console.log("✅ Loaded environment variables from .env.local")
} catch (error) {
  console.warn("⚠️  Could not load .env.local, using existing environment variables")
}

async function runMigration() {
  try {
    // Now import the database module (after env vars are loaded)
    const { neon } = await import("@neondatabase/serverless")
    const neonSql = neon(process.env.DATABASE_URL!)
    
    console.log("Adding missing columns to strategies table...")
    
    const migrationSQL = readFileSync(
      join(__dirname, "../prisma/migrations/add_missing_strategy_columns.sql"),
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
        // Use sql.query for raw SQL execution
        await neonSql.query(statement)
      }
    }

    console.log("✅ Migration completed successfully!")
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

