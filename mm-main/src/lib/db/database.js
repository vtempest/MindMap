import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"
import * as schema from "./schema.js"

// Database connection
const connectionString =
  process.env.DATABASE_URL || "postgresql://qwksearch:qwksearch_password@localhost:5432/qwksearch"

// Create postgres client
const client = postgres(connectionString, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
})

// Create drizzle instance
export const db = drizzle(client, { schema })

// Export schema for use in other files
export { schema }

// Helper function to close connection
export const closeConnection = () => client.end()
