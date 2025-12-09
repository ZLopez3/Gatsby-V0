#!/usr/bin/env node
/**
 * Script to run the strategy lineage migration
 * Usage: node scripts/run-lineage-migration.js
 */

import { neon } from "@neondatabase/serverless"
import { readFileSync } from "fs"
import { fileURLToPath } from "url"
import { dirname, join } from "path"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Load .env.local
import { config } from "dotenv"
config({ path: ".env.local" })

const DATABASE_URL = process.env.DATABASE_URL

if (!DATABASE_URL) {
  console.error("Error: DATABASE_URL not found in .env.local")
  process.exit(1)
}

async function runMigration() {
  try {
    const sql = neon(DATABASE_URL)
    const migrationSQL = readFileSync(
      join(__dirname, "../prisma/migrations/add_strategy_lineage.sql"),
      "utf-8"
    )

    console.log("Running strategy lineage migration...")
    
    // Split by semicolons and execute each statement
    const statements = migrationSQL
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith("--"))

    for (const statement of statements) {
      if (statement.length > 0) {
        await sql(statement)
      }
    }

    console.log("✅ Migration completed successfully!")
  } catch (error) {
    console.error("❌ Migration failed:", error)
    process.exit(1)
  }
}

runMigration()

