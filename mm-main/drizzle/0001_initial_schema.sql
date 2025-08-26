-- Initial schema migration for QwkSearch
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- URLs table
CREATE TABLE IF NOT EXISTS "urls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"url" text NOT NULL,
	"title" text,
	"text_content" text,
	"processed_at" timestamp with time zone DEFAULT now(),
	"cache_timestamp" timestamp with time zone DEFAULT now(),
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "urls_url_unique" UNIQUE("url")
);

-- Keywords table
CREATE TABLE IF NOT EXISTS "keywords" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"keyword" text NOT NULL,
	"frequency" integer DEFAULT 1,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "keywords_keyword_unique" UNIQUE("keyword")
);

-- URL-Keywords relationship table
CREATE TABLE IF NOT EXISTS "url_keywords" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"url_id" uuid,
	"keyword_id" uuid,
	"relevance_score" real DEFAULT 0,
	"created_at" timestamp with time zone DEFAULT now()
);

-- Keyword embeddings table
CREATE TABLE IF NOT EXISTS "keyword_embeddings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"keyword_id" uuid,
	"embedding" text,
	"umap_x" real,
	"umap_y" real,
	"cluster_id" integer,
	"created_at" timestamp with time zone DEFAULT now()
);

-- Processing jobs table
CREATE TABLE IF NOT EXISTS "processing_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_type" text NOT NULL,
	"status" text DEFAULT 'pending',
	"progress" real DEFAULT 0,
	"total_items" integer DEFAULT 0,
	"processed_items" integer DEFAULT 0,
	"error_message" text,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now()
);

-- Mind maps cache table
CREATE TABLE IF NOT EXISTS "mind_maps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"keywords" text[] NOT NULL,
	"graph_data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"expires_at" timestamp with time zone DEFAULT (now() + interval '24 hours')
);

-- Foreign key constraints
DO $$ BEGIN
 ALTER TABLE "url_keywords" ADD CONSTRAINT "url_keywords_url_id_urls_id_fk" FOREIGN KEY ("url_id") REFERENCES "urls"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "url_keywords" ADD CONSTRAINT "url_keywords_keyword_id_keywords_id_fk" FOREIGN KEY ("keyword_id") REFERENCES "keywords"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
 ALTER TABLE "keyword_embeddings" ADD CONSTRAINT "keyword_embeddings_keyword_id_keywords_id_fk" FOREIGN KEY ("keyword_id") REFERENCES "keywords"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS "idx_urls_url" ON "urls" ("url");
CREATE INDEX IF NOT EXISTS "idx_urls_processed_at" ON "urls" ("processed_at");
CREATE INDEX IF NOT EXISTS "idx_urls_cache_timestamp" ON "urls" ("cache_timestamp");
CREATE INDEX IF NOT EXISTS "idx_keywords_keyword" ON "keywords" ("keyword");
CREATE INDEX IF NOT EXISTS "idx_keywords_frequency" ON "keywords" ("frequency");
CREATE INDEX IF NOT EXISTS "idx_url_keywords_url_id" ON "url_keywords" ("url_id");
CREATE INDEX IF NOT EXISTS "idx_url_keywords_keyword_id" ON "url_keywords" ("keyword_id");
CREATE INDEX IF NOT EXISTS "idx_url_keywords_relevance" ON "url_keywords" ("relevance_score");
CREATE UNIQUE INDEX IF NOT EXISTS "unique_url_keyword" ON "url_keywords" ("url_id","keyword_id");
CREATE INDEX IF NOT EXISTS "idx_keyword_embeddings_keyword_id" ON "keyword_embeddings" ("keyword_id");
CREATE INDEX IF NOT EXISTS "idx_keyword_embeddings_cluster" ON "keyword_embeddings" ("cluster_id");
CREATE INDEX IF NOT EXISTS "idx_processing_jobs_status" ON "processing_jobs" ("status");
CREATE INDEX IF NOT EXISTS "idx_processing_jobs_type" ON "processing_jobs" ("job_type");
CREATE INDEX IF NOT EXISTS "idx_mind_maps_keywords" ON "mind_maps" ("keywords");
CREATE INDEX IF NOT EXISTS "idx_mind_maps_expires" ON "mind_maps" ("expires_at");
