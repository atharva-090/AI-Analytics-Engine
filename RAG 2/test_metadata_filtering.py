"""
Test script for metadata filtering functionality
Run after implementing metadata changes
"""

import requests
import json

BASE_URL = "http://127.0.0.1:8001"

def test_search_with_metadata():
    """Test search with entity_type filter"""
    
    print("=" * 60)
    print("TEST 1: Search WITHOUT metadata filter")
    print("=" * 60)
    
    response = requests.post(f"{BASE_URL}/search-questions", json={
        "customer_id": "customer_002",
        "query": "Tell me about John Smith employee",
        "intent_type": "ENTITY_DETAILS",
        "top_k": 5
    })
    
    print(f"Status: {response.status_code}")
    results = response.json()
    print(f"Results: {len(results)}")
    for i, r in enumerate(results[:3], 1):
        print(f"  {i}. {r['document']['pageContent'][:80]}...")
    
    print("\n" + "=" * 60)
    print("TEST 2: Search WITH entity_type=employee filter")
    print("=" * 60)
    
    response = requests.post(f"{BASE_URL}/search-questions", json={
        "customer_id": "customer_002",
        "query": "Tell me about John Smith employee",
        "intent_type": "ENTITY_DETAILS",
        "entity_type": "employee",  # ← Metadata filter
        "top_k": 5
    })
    
    print(f"Status: {response.status_code}")
    results = response.json()
    print(f"Results: {len(results)}")
    for i, r in enumerate(results[:3], 1):
        print(f"  {i}. {r['document']['pageContent'][:80]}...")
    
    print("\n" + "=" * 60)
    print("TEST 3: Search WITH entity_type=branch filter (should differ)")
    print("=" * 60)
    
    response = requests.post(f"{BASE_URL}/search-questions", json={
        "customer_id": "customer_002",
        "query": "Tell me about John Smith employee",
        "intent_type": "ENTITY_DETAILS",
        "entity_type": "branch",  # ← Different filter
        "top_k": 5
    })
    
    print(f"Status: {response.status_code}")
    results = response.json()
    print(f"Results: {len(results)}")
    for i, r in enumerate(results[:3], 1):
        print(f"  {i}. {r['document']['pageContent'][:80]}...")
    
    print("\n" + "=" * 60)
    print("TEST 4: Verify metadata in database")
    print("=" * 60)
    
    # This would require direct DB access, showing SQL instead
    print("""
Run this SQL to verify metadata:

SELECT 
  id,
  canonical_question,
  metadata->>'entity_type' as entity_type,
  metadata->>'primary_table' as primary_table,
  metadata->>'aggregation_type' as aggregation_type,
  metadata->>'requires_join' as requires_join
FROM precomputed_questions
WHERE customer_id = 'customer_002'
  AND metadata->>'entity_type' = 'employee'
LIMIT 5;
    """)

def test_store_with_metadata():
    """Test storing questions with metadata"""
    
    print("\n" + "=" * 60)
    print("TEST 5: Store question with metadata")
    print("=" * 60)
    
    test_question = {
        "customer_id": "customer_002",
        "intent_type": "ENTITY_DETAILS",
        "questions": [
            {
                "canonical_question": "What is the total sales for {entity}?",
                "variations": ["Sales for {entity}", "{entity} total sales"],
                "sql": "SELECT SUM(total) FROM sales WHERE employee = '{entity}' LIMIT 1;",
                "parameters": [],
                "query_type": "single_metric",
                "tables_used": ["sales"],
                "metadata": {
                    "entity_type": "employee",
                    "primary_table": "sales",
                    "related_tables": ["sales"],
                    "aggregation_type": "single_value",
                    "requires_join": False
                }
            }
        ]
    }
    
    response = requests.post(f"{BASE_URL}/store-questions", json=test_question)
    
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}")

if __name__ == "__main__":
    print("Testing Metadata Filtering Implementation")
    print("Make sure:")
    print("  1. Backend is running (uvicorn combined_service:app --port 8001)")
    print("  2. Database migration has been run (add_metadata_column.sql)")
    print("  3. Questions have been regenerated with metadata")
    print()
    
    try:
        # Test health first
        response = requests.get(f"{BASE_URL}/health")
        if response.status_code != 200:
            print("❌ Backend not responding!")
            exit(1)
        
        print("✅ Backend is healthy\n")
        
        # Run tests
        test_search_with_metadata()
        test_store_with_metadata()
        
        print("\n" + "=" * 60)
        print("✅ All tests completed!")
        print("=" * 60)
        
    except requests.exceptions.ConnectionError:
        print("❌ Cannot connect to backend. Is it running?")
        print("   Run: uvicorn combined_service:app --host 0.0.0.0 --port 8001 --reload")
    except Exception as e:
        print(f"❌ Error: {e}")
