const { neon } = require("@neondatabase/serverless")
const { readFileSync } = require("fs")
const { join } = require("path")

// Try to load .env.local if it exists
try {
  const fs = require("fs")
  const path = require("path")
  const envPath = path.join(__dirname, "..", ".env.local")
  if (fs.existsSync(envPath)) {
    const envFile = fs.readFileSync(envPath, "utf-8")
    envFile.split("\n").forEach((line) => {
      const match = line.match(/^([^=:#]+)=(.*)$/)
      if (match) {
        const key = match[1].trim()
        const value = match[2].trim().replace(/^["']|["']$/g, "")
        if (!process.env[key]) {
          process.env[key] = value
        }
      }
    })
  }
} catch (e) {
  // Ignore if .env.local doesn't exist or can't be read
}

const DATABASE_URL = process.env.DATABASE_URL

if (!DATABASE_URL) {
  console.error("Error: DATABASE_URL not found in environment or .env.local")
  console.error("Please set DATABASE_URL in your environment or .env.local file")
  process.exit(1)
}

async function runMigration() {
  try {
    const sql = neon(DATABASE_URL)
    const migrationSQL = readFileSync(
      join(__dirname, "../prisma/migrations/add_auth_user_id/migration.sql"),
      "utf-8"
    )

    console.log("Adding auth_user_id and name columns to users table...")
    
    // Split by semicolons and execute each statement
    const statements = migrationSQL
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith("--"))

    for (const statement of statements) {
      if (statement.length > 0) {
        console.log(`Executing: ${statement.substring(0, 80)}...`)
        // Use sql.query for raw SQL execution
        await sql.query(statement)
      }
    }

    console.log("✅ Migration completed successfully!")
    console.log("The auth_user_id and name columns have been added to the users table.")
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

