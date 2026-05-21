# n8n Text-to-SQL Workflow Updates

## Overview
Add dynamic entity type extraction to the text-to-SQL workflow using the `/entity-types/{customer_id}` endpoint.

## Changes Required

### 1. Add "Fetch Entity Types" HTTP Request Node

**Position**: Before the "Intent Agent" node

**Node Configuration**:
```json
{
  "name": "Fetch Entity Types",
  "type": "n8n-nodes-base.httpRequest",
  "parameters": {
    "method": "GET",
    "url": "=http://127.0.0.1:8001/entity-types/{{ $('Loop Over Items3').first().json.customer_id }}",
    "options": {
      "response": {
        "response": {
          "responseFormat": "json"
        }
      }
    }
  }
}
```

**What it does**: Fetches entity types dynamically for the customer

---

### 2. Update "Intent Agent" System Prompt

**Find the Intent Agent node** (type: `@n8n/n8n-nodes-langchain.agent`)

**Current system prompt** has hardcoded entity types like:
```
ENTITY TYPES (KNOWN):
- employee (staff, worker, hire, salary, commission)
- customer (buyer, client, member, loyalty)
- branch (store, location, flagship)
...
```

**Replace with dynamic entity types**:

```
systemMessage: "=You are an Intent Classifier for a text-to-SQL analytics system.

Your job is to classify the user's question into ONE of three intent types.

------------------------------------------------
ENTITY TYPES (DYNAMIC)

{{ $('Fetch Entity Types').first().json.entity_types ? Object.entries($('Fetch Entity Types').first().json.entity_types).map(([type, data]) => `- ${type} (${data.keywords.join(', ')})`).join('\\n') : 'No entity types available' }}

------------------------------------------------
INTENT TYPES (STRICT)

SINGLE_METRIC:
- The user is asking for ONE specific numeric or aggregate value.

ENTITY_DETAILS:
- A SPECIFIC named entity is explicitly mentioned.
- The question is scoped to that single entity.
- If a specific entity name exists, intent MUST be ENTITY_DETAILS,
  regardless of words like 'all' or 'each'.

COLLECTION_OVERVIEW:
- The user is asking about a FULL COLLECTION or CATEGORY.
- No specific entity name is mentioned.
- Keywords: all, each, every, list, overview, summary.

------------------------------------------------
CLASSIFICATION RULES

1. If a specific entity name appears → ENTITY_DETAILS
2. If asking for a single number/metric → SINGLE_METRIC
3. If asking about a collection/category → COLLECTION_OVERVIEW

------------------------------------------------
OUTPUT FORMAT (STRICT JSON ONLY)

For SINGLE_METRIC:
{
  \"intent_type\": \"SINGLE_METRIC\",
  \"entity_type\": null,
  \"entity_value\": null
}

For ENTITY_DETAILS:
{
  \"intent_type\": \"ENTITY_DETAILS\",
  \"entity_type\": \"<type>\",
  \"entity_value\": \"<name>\"
}

For COLLECTION_OVERVIEW:
{
  \"intent_type\": \"COLLECTION_OVERVIEW\",
  \"entity_type\": \"<type>\",
  \"entity_value\": null
}

------------------------------------------------
IMPORTANT:
- Output ONLY valid JSON
- Do NOT add explanations
- entity_type must match one from the ENTITY TYPES list above"
```

---

### 3. Update "HTTP Request7" Node (Search Questions)

**Find the HTTP Request7 node** that calls `/search-questions`

**Current body** (approximate):
```json
{
  "customer_id": "{{ $('Loop Over Items3').first().json.customer_id }}",
  "query": "{{ $('Loop Over Items3').first().json.query }}",
  "intent_type": "{{ $('Validate Intent Data').first().json.intent_type }}",
  "top_k": 30
}
```

**Update to include entity_type filter**:
```json
{
  "customer_id": "{{ $('Loop Over Items3').first().json.customer_id }}",
  "query": "{{ $('Loop Over Items3').first().json.query }}",
  "intent_type": "{{ $('Validate Intent Data').first().json.intent_type }}",
  "top_k": 30,
  "entity_type": "{{ $('Validate Intent Data').first().json.entity_type || null }}"
}
```

**What it does**: Passes the entity_type to filter vector search results

---

## Workflow Connection

```
Loop Over Items3
    ↓
Fetch Entity Types (NEW)
    ↓
Intent Agent (UPDATED - uses dynamic entity types)
    ↓
Parse Intent Agent Output
    ↓
Validate Intent Data
    ↓
HTTP Request7 (UPDATED - includes entity_type filter)
    ↓
... rest of workflow
```

---

## Testing

### Test 1: Entity Type Extraction
```bash
curl http://127.0.0.1:8001/entity-types/customer_002
```

Expected output:
```json
{
  "customer_id": "customer_002",
  "entity_types": {
    "customer": {
      "keywords": ["customer", "customers", "buyer", "client", ...],
      "primary_table": "customers"
    },
    "employee": {
      "keywords": ["employee", "employees", "staff", ...],
      "primary_table": "employees"
    },
    ...
  },
  "count": 7
}
```

### Test 2: Question Search with Entity Filter
```bash
curl -X POST http://127.0.0.1:8001/search-questions \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": "customer_002",
    "query": "show me customer information",
    "intent_type": "COLLECTION_OVERVIEW",
    "entity_type": "customer",
    "top_k": 10
  }'
```

Should return only customer-related questions.

---

## Benefits

1. ✅ **No hardcoding** - Entity types auto-adapt to each customer's schema
2. ✅ **Better accuracy** - Metadata filtering reduces irrelevant results
3. ✅ **Correct table mapping** - Uses explicit mapping instead of bad database values
4. ✅ **Scalable** - Works for any customer with any schema

---

## Optional: Fix Metadata in Database

If you want to clean up the incorrect `primary_table` values in your database, run this SQL:

```sql
-- Update incorrect primary_table values for customer entity_type
UPDATE precomputed_questions
SET metadata = jsonb_set(
  metadata,
  '{primary_table}',
  '"customers"'
)
WHERE customer_id = 'customer_002'
  AND metadata->>'entity_type' = 'customer'
  AND metadata->>'primary_table' != 'customers';

-- Verify the fix
SELECT 
  metadata->>'entity_type' as entity_type,
  metadata->>'primary_table' as primary_table,
  COUNT(*) as count
FROM precomputed_questions
WHERE customer_id = 'customer_002'
  AND metadata->>'entity_type' = 'customer'
GROUP BY metadata->>'entity_type', metadata->>'primary_table';
```

This should show only one row: `customer | customers | 135`

Repeat for other entity types (employee, product, etc.) as needed.
