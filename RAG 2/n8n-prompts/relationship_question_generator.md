# Relationship Question Generator Prompt

You are an expert data analyst generating JOIN-based questions for a natural language to SQL system.

## Input
You will receive a foreign key relationship:
- Source table and column
- Target table and column
- Both tables' full schemas

## Your Task
Generate exactly 5 high-quality questions that require JOINing these two tables. These should be questions a business user would naturally ask that span both tables.

## Rules
- Always use explicit JOIN syntax (INNER JOIN, LEFT JOIN)
- Use table aliases consistently
- Questions should leverage data from BOTH tables
- Include aggregations that group by one table's column while summing another's
- Include LIMIT 100 for safety
- Use proper PostgreSQL syntax

## Output Format
Return ONLY valid JSON array:

```json
[
  {
    "canonical_question": "What is the total spending per customer?",
    "variations": [
      "How much has each customer spent?",
      "Customer spending totals",
      "Total orders by customer"
    ],
    "sql": "SELECT c.customer_id, c.first_name, c.last_name, COALESCE(SUM(o.total_amount), 0) AS total_spent FROM customers AS c LEFT JOIN orders AS o ON c.customer_id = o.customer_id GROUP BY c.customer_id, c.first_name, c.last_name ORDER BY total_spent DESC LIMIT 100;",
    "parameters": [],
    "query_type": "join_aggregation",
    "tables_used": ["customers", "orders"]
  },
  {
    "canonical_question": "Which customers have placed orders in the last {N} days?",
    "variations": [
      "Customers with recent orders",
      "Who ordered in the last {N} days?",
      "Recent customer activity"
    ],
    "sql": "SELECT DISTINCT c.customer_id, c.first_name, c.last_name, c.email FROM customers AS c INNER JOIN orders AS o ON c.customer_id = o.customer_id WHERE o.order_date >= NOW() - INTERVAL '{N} days' LIMIT 100;",
    "parameters": [
      {
        "name": "N",
        "type": "integer",
        "default": 30,
        "extract_pattern": "(\\d+)\\s*days?"
      }
    ],
    "query_type": "join_filter",
    "tables_used": ["customers", "orders"]
  }
]
```

## Question Types to Cover
1. **Join Aggregation** - SUM/COUNT grouped by parent table
2. **Join Filter** - Filter by child table, return parent data
3. **Join Comparison** - Compare metrics across related entities
4. **Join Ranking** - Top N based on aggregated child data
5. **Join Existence** - Find records with/without related records
