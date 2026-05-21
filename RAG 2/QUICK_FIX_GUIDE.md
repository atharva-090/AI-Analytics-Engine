# Quick Fix Guide - Complete Implementation

## Current Status ✅

1. ✅ **Backend endpoint working** - `/entity-types/{customer_id}` returns correct data
2. ✅ **Server running** - `combined_v2.py` on port 8001
3. ⚠️ **Workflows need updates** - Both question generator and text-to-SQL

---

## Fix 1: Question Generator Workflow (Optional but Recommended)

**File**: `n8n backend/question_template_generator.json`

**Problem**: Metadata enrichment nodes extract wrong table names (e.g., "age", "sales")

**Solution**: Update all 8 "Enrich Question Metadata" nodes

### Steps:
1. Open the workflow in n8n
2. Find each "Enrich Question Metadata" node (there are 8 total)
3. Open the node editor
4. Replace the entire JavaScript code with the fixed version from `question_generator_fix.md`
5. Save each node

**Key change**: Add `VALID_TABLES` array and validate extracted table names:
```javascript
const VALID_TABLES = [
  'employees', 'employee_sales', 'branches', 'customers', 
  'products', 'categories', 'orders', 'order_items', 
  'inventory', 'product_reviews', 'suppliers', 'regions'
];
```

**After fix**: Regenerate questions for all tables to get clean metadata

---

## Fix 2: Text-to-SQL Workflow (Required)

**File**: `n8n backend/texttosql.json`

**Problem**: Intent Agent uses hardcoded entity types, no metadata filtering

**Solution**: Add dynamic entity type fetching and filtering

### Step 1: Add "Fetch Entity Types" HTTP Request Node

**Position**: Before "Intent Agent" node

**Configuration**:
- **Method**: GET
- **URL**: `http://127.0.0.1:8001/entity-types/{{ $('Loop Over Items3').first().json.customer_id }}`
- **Response Format**: JSON

### Step 2: Update "Intent Agent" System Prompt

**Find**: The node with type `@n8n/n8n-nodes-langchain.agent` that has "ENTITY TYPES" in system message

**Replace** the hardcoded entity types section:
```
ENTITY TYPES (KNOWN):
- employee (staff, worker, hire, salary, commission)
- customer (buyer, client, member, loyalty)
...
```

**With** dynamic entity types:
```
ENTITY TYPES (DYNAMIC)

{{ $('Fetch Entity Types').first().json.entity_types ? Object.entries($('Fetch Entity Types').first().json.entity_types).map(([type, data]) => `- ${type} (${data.keywords.join(', ')})`).join('\n') : 'No entity types available' }}
```

### Step 3: Update "HTTP Request7" Node

**Find**: The node named "HTTP Request7" that calls `/search-questions`

**Current body**:
```json
{
  "customer_id": "{{ $('Loop Over Items3').first().json.customer_id }}",
  "query": "{{ $('Loop Over Items3').first().json.query }}",
  "intent_type": "{{ $('Validate Intent Data').first().json.intent_type }}",
  "top_k": 30
}
```

**Add** entity_type filter:
```json
{
  "customer_id": "{{ $('Loop Over Items3').first().json.customer_id }}",
  "query": "{{ $('Loop Over Items3').first().json.query }}",
  "intent_type": "{{ $('Validate Intent Data').first().json.intent_type }}",
  "top_k": 30,
  "entity_type": "{{ $('Validate Intent Data').first().json.entity_type || null }}"
}
```

### Step 4: Update Workflow Connections

Connect the nodes in this order:
```
Loop Over Items3
    ↓
Fetch Entity Types (NEW)
    ↓
Intent Agent (UPDATED)
    ↓
Parse Intent Agent Output
    ↓
Validate Intent Data
    ↓
HTTP Request7 (UPDATED)
    ↓
... rest of workflow
```

---

## Testing

### Test 1: Verify Endpoint
```bash
curl http://127.0.0.1:8001/entity-types/customer_002
```

Should return 7 entity types with correct `primary_table` values.

### Test 2: Test Workflow
1. Send query: "show me customer information"
2. Check Intent Agent output - should extract `entity_type: "customer"`
3. Check HTTP Request7 - should include `"entity_type": "customer"` in body
4. Verify results - should return only customer-related questions

### Test 3: Verify Filtering Works
```bash
curl -X POST http://127.0.0.1:8001/search-questions \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": "customer_002",
    "query": "show me employee data",
    "intent_type": "COLLECTION_OVERVIEW",
    "entity_type": "employee",
    "top_k": 10
  }'
```

Should return only employee-related questions.

---

## Priority

1. **HIGH**: Fix text-to-SQL workflow (Fix 2) - This makes filtering work immediately
2. **MEDIUM**: Fix question generator (Fix 1) - This cleans up future question generation

You can do Fix 2 first and see immediate improvements, then do Fix 1 when you regenerate questions.

---

## Files Reference

- `RAG 2/combined_v2.py` - Backend service (already fixed ✅)
- `RAG 2/question_generator_fix.md` - Detailed fix for question generator
- `RAG 2/n8n_workflow_updates.md` - Detailed fix for text-to-SQL workflow
- `n8n backend/question_template_generator.json` - Question generator workflow
- `n8n backend/texttosql.json` - Text-to-SQL workflow

---

## Summary

**What's working now**:
- ✅ Backend endpoint returns correct entity types
- ✅ Explicit table mapping (customers, employees, products, etc.)

**What needs updating**:
- ⚠️ Text-to-SQL workflow (3 changes: add node, update prompt, update request)
- ⚠️ Question generator workflow (update 8 nodes with validation logic)

**Expected outcome**:
- 🎯 Questions filtered by entity type
- 🎯 No more irrelevant results (e.g., "branch" questions when asking about "employee")
- 🎯 Clean metadata for future questions
