import { pgTable, uuid, text, integer, real, timestamp, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core"
import { relations } from "drizzle-orm"

// URLs table - stores processed webpage data
export const urls = pgTable(
  "urls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    url: text("url").notNull().unique(),
    title: text("title"),
    textContent: text("text_content"),
    processedAt: timestamp("processed_at", { withTimezone: true }).defaultNow(),
    cacheTimestamp: timestamp("cache_timestamp", { withTimezone: true }).defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    urlIdx: index("idx_urls_url").on(table.url),
    processedAtIdx: index("idx_urls_processed_at").on(table.processedAt),
    cacheTimestampIdx: index("idx_urls_cache_timestamp").on(table.cacheTimestamp),
  }),
)

// Keywords table - stores extracted keywords
export const keywords = pgTable(
  "keywords",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    keyword: text("keyword").notNull().unique(),
    frequency: integer("frequency").default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    keywordIdx: index("idx_keywords_keyword").on(table.keyword),
    frequencyIdx: index("idx_keywords_frequency").on(table.frequency),
  }),
)

// URL-Keyword relationships with relevance scores
export const urlKeywords = pgTable(
  "url_keywords",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    urlId: uuid("url_id").references(() => urls.id, { onDelete: "cascade" }),
    keywordId: uuid("keyword_id").references(() => keywords.id, { onDelete: "cascade" }),
    relevanceScore: real("relevance_score").default(0.0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    urlIdIdx: index("idx_url_keywords_url_id").on(table.urlId),
    keywordIdIdx: index("idx_url_keywords_keyword_id").on(table.keywordId),
    relevanceIdx: index("idx_url_keywords_relevance").on(table.relevanceScore),
    uniqueUrlKeyword: uniqueIndex("unique_url_keyword").on(table.urlId, table.keywordId),
  }),
)

// Vector embeddings for UMAP clustering
export const keywordEmbeddings = pgTable(
  "keyword_embeddings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    keywordId: uuid("keyword_id").references(() => keywords.id, { onDelete: "cascade" }),
    embedding: text("embedding"), // Store as JSON string for now
    umapX: real("umap_x"),
    umapY: real("umap_y"),
    clusterId: integer("cluster_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    keywordIdIdx: index("idx_keyword_embeddings_keyword_id").on(table.keywordId),
    clusterIdx: index("idx_keyword_embeddings_cluster").on(table.clusterId),
  }),
)

// Processing jobs tracking
export const processingJobs = pgTable(
  "processing_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobType: text("job_type").notNull(), // 'download', 'extract', 'embed', 'cluster'
    status: text("status").default("pending"), // 'pending', 'running', 'completed', 'failed'
    progress: real("progress").default(0.0),
    totalItems: integer("total_items").default(0),
    processedItems: integer("processed_items").default(0),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    statusIdx: index("idx_processing_jobs_status").on(table.status),
    typeIdx: index("idx_processing_jobs_type").on(table.jobType),
  }),
)

// Mind map cache
export const mindMaps = pgTable(
  "mind_maps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    keywords: text("keywords").array().notNull(),
    graphData: jsonb("graph_data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).default(new Date(Date.now() + 24 * 60 * 60 * 1000)),
  },
  (table) => ({
    keywordsIdx: index("idx_mind_maps_keywords").on(table.keywords),
    expiresIdx: index("idx_mind_maps_expires").on(table.expiresAt),
  }),
)

// Relations
export const urlsRelations = relations(urls, ({ many }) => ({
  urlKeywords: many(urlKeywords),
}))

export const keywordsRelations = relations(keywords, ({ many, one }) => ({
  urlKeywords: many(urlKeywords),
  embedding: one(keywordEmbeddings),
}))

export const urlKeywordsRelations = relations(urlKeywords, ({ one }) => ({
  url: one(urls, {
    fields: [urlKeywords.urlId],
    references: [urls.id],
  }),
  keyword: one(keywords, {
    fields: [urlKeywords.keywordId],
    references: [keywords.id],
  }),
}))

export const keywordEmbeddingsRelations = relations(keywordEmbeddings, ({ one }) => ({
  keyword: one(keywords, {
    fields: [keywordEmbeddings.keywordId],
    references: [keywords.id],
  }),
}))
