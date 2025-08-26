#!/usr/bin/env node

import { migrate } from "drizzle-orm/postgres-js/migrator"
import { db, closeConnection } from "../src/lib/db/database.js"

async function main() {
  console.log("🚀 Running database migrations...")

  try {
    await migrate(db, { migrationsFolder: "./drizzle" })
    console.log("✅ Migrations completed successfully!")
  } catch (error) {
    console.error("❌ Migration failed:", error)
    process.exit(1)
  } finally {
    await closeConnection()
  }
}

main()
