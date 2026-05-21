# Metadata Filtering Implementation Guide

## Overview
This guide covers the implementation of metadata-based filtering for question retrieval to improve search accuracy.

## Problem
Vector search was returning irrelevant questions (e.g., "branch" questions when asking about "employee").

## Solution
Add metadata to each question during generation and filter by metadata during search.

---

## Implementation Steps

### ✅ Step 1: Question Generator (COMPLETED)
**File**: `n8n backend/question_template_generator.json`

Added "Enrich Question Metadata" node between each "Parse Questions" and "HTTP Request" node.

**Metadata Structure**:
```json
{
  "entity_type": "employee",
  "primary_table": "employees",
  "related_tables": ["employees", "employee_sales"],
  "aggregation_type": "grouped",
  "requires_join": false
}
```

**Test Output**:
```json
{
  "canonical_question": "What is the distribution of customer age groups?",
  "metadata": {
    "entity_type": "customer",
    "primary_table": "customers",
    "related_tables": ["customers"],
    "aggregation_type": "grouped",
    "requires_join": false
  }
}
```

---

### ✅ Step 2: Backend Database (COMPLETED)
**File**: `RAG 2/combined_service.py`

**Changes Made**:
1. Updated `store_questions()` to accept and store metadata
2. Updated `SearchQuestionsRequest` model to include optional metadata filters
3. Updated `search_questions()` endpoint to filter by metadata

**Migration Required**:
```bash
# Run this SQL migration
psql -U your_user -d your_database -f RAG 2/add_metadata_column.sql
```

---

### 🔄 Step 3: Update Text-to-SQL Workflow (NEXT)
**File**: `n8n backend/texttosql.json`

**Required Changes**:

#### 3.1 Extract Entity Type in Intent Agent
Update the "Intent & Entity Extractor" node to also extract entity_type:

```javascript
// Current output:
{
  "intent_type": "ENTITY_DETAILS",
  "entity_type": "",  // Currently empty
  "entity_value": "John Smith"
}

// Should output:
{
  "intent_type": "ENTITY_DETAILS",
  "entity_type": "employee",  // ← Extract this!
  "entity_value": "John Smith"
}
```

**Update the system prompt** to include entity type mapping:
```
Entity Type Mapping:
- "John Smith employee" → entity_type: "employee"
- "Manhattan branch" → entity_type: "branch"
- "Electronics category" → entity_type: "category"
- etc.
```

#### 3.2 Pass Metadata Filters to Search
Update the "HTTP Request7" node (search-questions endpoint):

**Current**:
```json
{
  "customer_id": "customer_002",
  "query": "{{ $('Loop Over Items3').first().json.query }}",
  "intent_type": "{{ $('Validate Intent Data').first().json.intent_type }}",
  "top_k": 8
}
```

**Updated**:
```json
{
  "customer_id": "customer_002",
  "query": "{{ $('Loop Over Items3').first().json.query }}",
  "intent_type": "{{ $('Validate Intent Data').first().json.intent_type }}",
  "entity_type": "{{ $('Validate Intent Data').first().json.entity_type }}",
  "top_k": 8
}
```

---

## Testing

### Test 1: Store Questions with Metadata
```bash
# Trigger question generation workflow
curl -X POST http://localhost:5678/webhook/datalens-onboard \
  -H "Content-Type: application/json" \
  -d @test_schema.json
```

**Expected**: Questions stored with metadata in database

### Test 2: Search with Entity Type Filter
```bash
curl -X POST http://127.0.0.1:8001/search-questions \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": "customer_002",
    "query": "Tell me about John Smith employee",
    "intent_type": "ENTITY_DETAILS",
    "entity_type": "employee",
    "top_k": 8
  }'
```

**Expected**: Only employee-related questions returned

### Test 3: Verify Metadata in Database
```sql
SELECT 
  id,
  canonical_question,
  metadata->>'entity_type' as entity_type,
  metadata->>'primary_table' as primary_table,
  metadata->>'aggregation_type' as aggregation_type
FROM precomputed_questions
WHERE customer_id = 'customer_002'
LIMIT 10;
```

---

## Metadata Field Reference

### entity_type
**Values**: `employee`, `branch`, `customer`, `product`, `category`, `order`, `supplier`, `region`

**Usage**: Primary filter to match question domain to user query

### primary_table
**Values**: Table name (e.g., `employees`, `customers`)

**Usage**: Identify which table the question primarily queries

### related_tables
**Values**: Array of table names

**Usage**: Identify multi-table queries, useful for JOIN detection

### aggregation_type
**Values**: `single_value`, `grouped`, `ranked`

**Usage**: 
- `single_value`: Returns one number (KPI cards)
- `grouped`: Returns multiple rows grouped by category
- `ranked`: Returns top-N results

### requires_join
**Values**: `true`, `false`

**Usage**: Filter for single-table vs multi-table queries

---

## Rollback Plan

If issues occur:

1. **Remove metadata filtering** from search endpoint:
```python
# In combined_service.py, revert to simple query:
cur.execute("""
    SELECT id, canonical_question, question_embedding <=> %s::vector AS distance
    FROM precomputed_questions
    WHERE customer_id = %s AND intent_type = %s
    ORDER BY question_embedding <=> %s::vector
    LIMIT %s
""", (embedding_str, customer_id, intent_type, embedding_str, top_k))
```

2. **Keep metadata column** (no harm, just unused)

3. **Regenerate questions** without metadata enrichment node

---

## Future Enhancements

### Phase 2: Additional Metadata
```json
{
  "time_dimension": true,
  "query_pattern": "trend_analysis",
  "business_domain": "hr",
  "complexity": "medium"
}
```

### Phase 3: Smart Routing
Use metadata to automatically suggest visualization types and query complexity warnings.

---

## Troubleshooting

### Issue: Questions not filtering correctly
**Check**:
1. Metadata is being stored: `SELECT metadata FROM precomputed_questions LIMIT 1;`
2. Entity type is being extracted: Check Intent Agent output
3. Filters are being passed: Check HTTP Request7 payload

### Issue: No results returned
**Check**:
1. Metadata values match exactly (case-sensitive)
2. Try without filters first to verify questions exist
3. Check logs: `tail -f logs/combined_service.log`

### Issue: Slow queries
**Check**:
1. Indexes exist: `\d precomputed_questions`
2. Analyze query plan: `EXPLAIN ANALYZE SELECT ...`
3. Consider reducing top_k value

---

## Summary

**What Changed**:
1. ✅ Questions now have metadata (entity_type, aggregation_type, etc.)
2. ✅ Backend stores and filters by metadata
3. 🔄 Text-to-SQL workflow needs to extract entity_type and pass it to search

**Expected Impact**:
- 🎯 More accurate question matching
- 🚀 Faster retrieval (fewer irrelevant results)
- 📊 Better analytics on question usage

**Next Steps**:
1. Run database migration
2. Update Intent Agent to extract entity_type
3. Update search request to include entity_type
4. Test with real queries
5. Monitor accuracy improvements
