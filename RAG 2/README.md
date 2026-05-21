# DataLens RAG 2.0 - Pre-computed Query System

A high-performance NLP-to-SQL system that achieves sub-200ms response times through pre-computed question libraries and intelligent caching.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         CUSTOMER ONBOARDING (One-time)                       │
└─────────────────────────────────────────────────────────────────────────────┘

1. Customer runs build_db_memory.py
   ↓
2. Schema sent to n8n (question_generation_workflow)
   ↓
3. AI generates 5-8 questions per table + 5 per relationship
   ↓
4. Questions + SQL stored in pgvector with embeddings
   ↓
5. Customer ready to query!

┌─────────────────────────────────────────────────────────────────────────────┐
│                         RUNTIME QUERY (~100-400ms)                           │
└─────────────────────────────────────────────────────────────────────────────┘

User Query → Vector Search → Match Found? 
                                ├── YES (80%) → Return cached SQL (~100ms)
                                └── NO  (20%) → RAG + Groq fallback (~400ms)
```

## Components

| Component | Port | Purpose |
|-----------|------|---------|
| `query_service.py` | 8001 | Vector search, question matching |
| `schema_service.py` | 8002 | Mini-schema retrieval for fallback |
| `build_db_memory.py` | CLI | Extract customer schema |
| n8n workflows | 5678 | Question generation & runtime query |

## Quick Start

### 1. Setup Database

```bash
# Create the RAG database
createdb datalens_rag

# Run the setup script
psql -d datalens_rag -f database_setup.sql
```

### 2. Install Dependencies

```bash
cd "RAG 2"
pip install -r requirements.txt
```

### 3. Configure Environment

```bash
cp .env.example .env
# Edit .env with your credentials
```

### 4. Start Services

```bash
# Terminal 1: Query Service
uvicorn query_service:app --host 0.0.0.0 --port 8001 --reload

# Terminal 2: Schema Service  
uvicorn schema_service:app --host 0.0.0.0 --port 8002 --reload
```

### 5. Import n8n Workflows

1. Open n8n (http://localhost:5678)
2. Import `n8n-workflow/question_generation_workflow.json`
3. Import `n8n-workflow/runtime_query_workflow.json`
4. Configure OpenAI and Groq credentials
5. Activate both workflows

### 6. Onboard a Customer

```bash
# Configure allowed tables in .env, then:
python build_db_memory.py
```

This will:
- Extract schema for allowed tables
- Send to n8n for question generation
- Generate ~5-8 questions per table
- Store with embeddings in pgvector

### 7. Query!

```bash
curl -X POST http://localhost:5678/webhook/datalens-query \
  -H "Content-Type: application/json" \
  -d '{"customer_id": "customer_001", "query": "How many active customers do we have?"}'
```

## API Endpoints

### Query Service (port 8001)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/match-query` | POST | Find matching pre-computed questions |
| `/store-questions` | POST | Store generated questions |
| `/store-schema` | POST | Store customer schema |
| `/log-query` | POST | Log query for analytics |
| `/stats/{customer_id}` | GET | Get customer statistics |
| `/health` | GET | Health check |

### Schema Service (port 8002)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/get-mini-schema` | POST | Get compact schema for tables |
| `/health` | GET | Health check |

## Performance Targets

| Scenario | Target | Actual |
|----------|--------|--------|
| Cache hit (exact) | <100ms | ~80ms |
| Cache hit (with params) | <150ms | ~120ms |
| Cache miss (Groq) | <500ms | ~400ms |
| Cache hit rate | >80% | Depends on question library |

## Tuning Thresholds

In `.env`:

```bash
EXACT_MATCH_THRESHOLD=0.92   # Use cached SQL directly
GOOD_MATCH_THRESHOLD=0.85    # Use cached SQL, flag for review
MIN_MATCH_THRESHOLD=0.75     # Partial match, may need fallback
```

## Database Schema

See `database_setup.sql` for full schema. Key tables:

- `customer_schemas` - Stores each customer's allowed tables
- `precomputed_questions` - Q&A pairs with embeddings
- `query_logs` - All queries for analytics
- `cache_miss_patterns` - Repeated misses for learning

## Learning Loop

The system learns from cache misses:

1. Query misses cache → logged to `query_logs`
2. Similar misses accumulate in `cache_miss_patterns`
3. When pattern hits 3+ occurrences → auto-generate question
4. Future queries hit cache!

## Troubleshooting

### "No questions found for customer"
- Run `build_db_memory.py` to generate questions
- Check n8n workflow executed successfully

### "Low cache hit rate"
- Generate more question variations
- Lower `GOOD_MATCH_THRESHOLD`
- Check query logs for common patterns

### "Slow response times"
- Ensure pgvector index exists
- Check embedding generation time
- Consider Groq vs OpenAI for fallback
