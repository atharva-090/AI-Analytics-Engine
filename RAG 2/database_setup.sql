-- ============================================
-- DataLens RAG 2.0 - Database Setup
-- Run this on your PostgreSQL database
-- ============================================

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================
-- 1. Customer Schemas Table
-- Stores the schema for each customer's allowed tables
-- ============================================
CREATE TABLE IF NOT EXISTS customer_schemas (
    id SERIAL PRIMARY KEY,
    customer_id VARCHAR(100) UNIQUE NOT NULL,
    database_name VARCHAR(100) NOT NULL,
    schema_json JSONB NOT NULL,
    table_count INTEGER DEFAULT 0,
    relationship_count INTEGER DEFAULT 0,
    questions_generated BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_customer_schemas_customer_id ON customer_schemas(customer_id);

-- ============================================
-- 2. Precomputed Questions Table
-- Stores all generated Q&A pairs with embeddings
-- ============================================
CREATE TABLE IF NOT EXISTS precomputed_questions (
    id SERIAL PRIMARY KEY,
    customer_id VARCHAR(100) NOT NULL,
    
    -- Question data
    canonical_question TEXT NOT NULL,
    variations TEXT[] DEFAULT '{}',
    sql_template TEXT NOT NULL,
    
    -- Embedding for semantic search (1536 for OpenAI, 384 for MiniLM)
    question_embedding vector(1536),
    
    -- Metadata
    query_type VARCHAR(50),  -- count, aggregation, join, top_n, distribution
    tables_used TEXT[] DEFAULT '{}',
    parameters JSONB DEFAULT '[]',
    
    -- Stats
    hit_count INTEGER DEFAULT 0,
    last_hit_at TIMESTAMP,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW(),
    
    CONSTRAINT fk_customer
        FOREIGN KEY(customer_id) 
        REFERENCES customer_schemas(customer_id)
        ON DELETE CASCADE
);

-- Index for fast vector search per customer
CREATE INDEX idx_precomputed_customer ON precomputed_questions(customer_id);

-- Vector index for similarity search (IVFFlat for speed)
CREATE INDEX idx_precomputed_embedding ON precomputed_questions 
USING ivfflat (question_embedding vector_cosine_ops)
WITH (lists = 100);

-- ============================================
-- 3. Query Logs Table
-- Tracks all user queries for learning
-- ============================================
CREATE TABLE IF NOT EXISTS query_logs (
    id SERIAL PRIMARY KEY,
    customer_id VARCHAR(100) NOT NULL,
    
    -- Query data
    user_query TEXT NOT NULL,
    user_query_embedding vector(1536),
    
    -- Match results
    matched_question_id INTEGER REFERENCES precomputed_questions(id),
    match_score FLOAT,
    was_cache_hit BOOLEAN DEFAULT FALSE,
    
    -- Generated SQL (if cache miss)
    generated_sql TEXT,
    
    -- Performance
    total_time_ms INTEGER,
    embedding_time_ms INTEGER,
    search_time_ms INTEGER,
    generation_time_ms INTEGER,
    
    -- Timestamps
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_query_logs_customer ON query_logs(customer_id);
CREATE INDEX idx_query_logs_created ON query_logs(created_at DESC);

-- ============================================
-- 4. Cache Miss Patterns Table
-- Tracks repeated cache misses for learning
-- ============================================
CREATE TABLE IF NOT EXISTS cache_miss_patterns (
    id SERIAL PRIMARY KEY,
    customer_id VARCHAR(100) NOT NULL,
    
    -- Pattern data
    query_pattern TEXT NOT NULL,
    query_embedding vector(1536),
    occurrence_count INTEGER DEFAULT 1,
    
    -- Sample queries that matched this pattern
    sample_queries TEXT[] DEFAULT '{}',
    
    -- Status
    promoted_to_precomputed BOOLEAN DEFAULT FALSE,
    promoted_question_id INTEGER REFERENCES precomputed_questions(id),
    
    -- Timestamps
    first_seen_at TIMESTAMP DEFAULT NOW(),
    last_seen_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_cache_miss_customer ON cache_miss_patterns(customer_id);

-- ============================================
-- 5. Helper Functions
-- ============================================

-- Function to search similar questions
CREATE OR REPLACE FUNCTION search_similar_questions(
    p_customer_id VARCHAR(100),
    p_query_embedding vector(1536),
    p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
    id INTEGER,
    canonical_question TEXT,
    sql_template TEXT,
    parameters JSONB,
    tables_used TEXT[],
    similarity FLOAT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        pq.id,
        pq.canonical_question,
        pq.sql_template,
        pq.parameters,
        pq.tables_used,
        1 - (pq.question_embedding <=> p_query_embedding) AS similarity
    FROM precomputed_questions pq
    WHERE pq.customer_id = p_customer_id
    ORDER BY pq.question_embedding <=> p_query_embedding
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Function to increment hit count
CREATE OR REPLACE FUNCTION increment_hit_count(p_question_id INTEGER)
RETURNS VOID AS $$
BEGIN
    UPDATE precomputed_questions
    SET hit_count = hit_count + 1,
        last_hit_at = NOW()
    WHERE id = p_question_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 6. Sample Data (for testing)
-- ============================================

-- Insert a test customer
-- INSERT INTO customer_schemas (customer_id, database_name, schema_json, table_count)
-- VALUES ('test_customer', 'retail_analytics', '{"tables": []}', 0);

COMMENT ON TABLE customer_schemas IS 'Stores database schema for each customer';
COMMENT ON TABLE precomputed_questions IS 'Pre-generated Q&A pairs with embeddings for fast matching';
COMMENT ON TABLE query_logs IS 'Logs all user queries for analytics and learning';
COMMENT ON TABLE cache_miss_patterns IS 'Tracks repeated cache misses to identify new questions to add';
