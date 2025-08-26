export default {
  schema: "./src/lib/db/schema.js",
  out: "./drizzle",
  driver: "pg",
  dbCredentials: {
    connectionString: process.env.DATABASE_URL || "postgresql://qwksearch:qwksearch_password@localhost:5432/qwksearch",
  },
  verbose: true,
  strict: true,
}
