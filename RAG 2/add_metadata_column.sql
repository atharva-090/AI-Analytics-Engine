-- Add metadata column to precomputed_questions table
-- Run this migration before storing new questions with metadata

-- Add metadata column (JSONB for flexible filtering)
ALTER TABLE precomputed_questions 
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Create GIN index for fast JSONB queries
CREATE INDEX IF NOT EXISTS idx_questions_metadata 
ON precomputed_questions USING GIN (metadata);

-- Create specific indexes for common metadata filters
CREATE INDEX IF NOT EXISTS idx_questions_entity_type 
ON precomputed_questions ((metadata->>'entity_type'));

CREATE INDEX IF NOT EXISTS idx_questions_aggregation_type 
ON precomputed_questions ((metadata->>'aggregation_type'));

-- Verify the column was added
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'precomputed_questions' 
  AND column_name = 'metadata';

-- Show sample metadata structure (after questions are stored)
-- SELECT id, canonical_question, metadata 
-- FROM precomputed_questions 
-- LIMIT 5;
