-- QwkSearch Database Schema
-- Initialize PostgreSQL database for C4 RealNews processing

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- URLs table - stores processed webpage data
CREATE TABLE urls (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    url TEXT UNIQUE NOT NULL,
    title TEXT,
    text_content TEXT,
    processed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    cache_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Keywords table - stores extracted keywords
CREATE TABLE keywords (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    keyword TEXT UNIQUE NOT NULL,
    frequency INTEGER DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- URL-Keyword relationships with relevance scores
CREATE TABLE url_keywords (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    url_id UUID REFERENCES urls(id) ON DELETE CASCADE,
    keyword_id UUID REFERENCES keywords(id) ON DELETE CASCADE,
    relevance_score FLOAT DEFAULT 0.0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(url_id, keyword_id)
);

-- Vector embeddings for UMAP clustering
CREATE TABLE keyword_embeddings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    keyword_id UUID REFERENCES keywords(id) ON DELETE CASCADE,
    embedding vector(384), -- Adjust dimension based on your embedding model
    umap_x FLOAT,
    umap_y FLOAT,
    cluster_id INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Processing jobs tracking
CREATE TABLE processing_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_type VARCHAR(50) NOT NULL, -- 'download', 'extract', 'embed', 'cluster'
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'running', 'completed', 'failed'
    progress FLOAT DEFAULT 0.0,
    total_items INTEGER DEFAULT 0,
    processed_items INTEGER DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Mind map cache
CREATE TABLE mind_maps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    keywords TEXT[] NOT NULL,
    graph_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '24 hours')
);

-- Indexes for performance
CREATE INDEX idx_urls_url ON urls(url);
CREATE INDEX idx_urls_processed_at ON urls(processed_at);
CREATE INDEX idx_urls_cache_timestamp ON urls(cache_timestamp);

CREATE INDEX idx_keywords_keyword ON keywords(keyword);
CREATE INDEX idx_keywords_frequency ON keywords(frequency DESC);

CREATE INDEX idx_url_keywords_url_id ON url_keywords(url_id);
CREATE INDEX idx_url_keywords_keyword_id ON url_keywords(keyword_id);
CREATE INDEX idx_url_keywords_relevance ON url_keywords(relevance_score DESC);

CREATE INDEX idx_keyword_embeddings_keyword_id ON keyword_embeddings(keyword_id);
CREATE INDEX idx_keyword_embeddings_cluster ON keyword_embeddings(cluster_id);

CREATE INDEX idx_processing_jobs_status ON processing_jobs(status);
CREATE INDEX idx_processing_jobs_type ON processing_jobs(job_type);

CREATE INDEX idx_mind_maps_keywords ON mind_maps USING GIN(keywords);
CREATE INDEX idx_mind_maps_expires ON mind_maps(expires_at);

-- Functions for updating timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for automatic timestamp updates
CREATE TRIGGER update_urls_updated_at
    BEFORE UPDATE ON urls
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_keywords_updated_at
    BEFORE UPDATE ON keywords
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Sample data for development
INSERT INTO keywords (keyword, frequency) VALUES
    ('artificial intelligence', 1247),
    ('machine learning', 892),
    ('climate change', 634),
    ('quantum computing', 567),
    ('renewable energy', 445),
    ('robotics', 334),
    ('sustainability', 298),
    ('technology', 256),
    ('research', 234),
    ('environment', 189);

-- Sample URLs
INSERT INTO urls (url, title, text_content) VALUES
    ('https://techcrunch.com/ai-breakthrough-2024', 'AI Breakthrough Transforms Research', 'Artificial intelligence has reached a new milestone with breakthrough algorithms that can process and analyze research data at unprecedented speeds...'),
    ('https://nature.com/climate-change-study', 'Climate Change Impact on Global Ecosystems', 'A comprehensive study reveals the far-reaching effects of climate change on biodiversity and ecosystem stability across different regions...'),
    ('https://arxiv.org/quantum-computing-advances', 'Quantum Computing Advances in Error Correction', 'Recent developments in quantum error correction have brought us closer to practical quantum computing applications...'),
    ('https://science.org/renewable-energy-breakthrough', 'Solar Panel Efficiency Reaches New Heights', 'Scientists have developed a new type of solar panel that achieves record-breaking efficiency rates...'),
    ('https://mit.edu/robotics-research', 'Autonomous Robots Learn Complex Tasks', 'MIT researchers have developed robots that can learn and adapt to complex tasks through advanced machine learning techniques...');
