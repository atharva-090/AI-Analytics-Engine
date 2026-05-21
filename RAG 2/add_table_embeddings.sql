-- Add table for storing pre-computed table embeddings
CREATE TABLE IF NOT EXISTS table_embeddings (
    id SERIAL PRIMARY KEY,
    customer_id VARCHAR(100) NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    embedding vector(1536),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(customer_id, table_name)
);

-- Index for fast vector search
CREATE INDEX IF NOT EXISTS idx_table_embeddings_customer ON table_embeddings(customer_id);
CREATE INDEX IF NOT EXISTS idx_table_embeddings_vector ON table_embeddings 
USING ivfflat (embedding vector_cosine_ops) WITH (lists = 50);
