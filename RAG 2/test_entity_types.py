"""
Test script for the new get-entity-types endpoint
Run this to verify entity types are being extracted correctly
"""

import requests
import json

BASE_URL = "http://127.0.0.1:8001"
CUSTOMER_ID = "customer_002"

def test_get_entity_types():
    """Test the get-entity-types endpoint"""
    
    print("=" * 70)
    print("Testing GET /get-entity-types/{customer_id}")
    print("=" * 70)
    
    url = f"{BASE_URL}/get-entity-types/{CUSTOMER_ID}"
    
    try:
        response = requests.get(url)
        
        print(f"\nStatus Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            
            print(f"\n✅ Success!")
            print(f"Customer ID: {data['customer_id']}")
            print(f"Entity Types Found: {data['count']}")
            print("\n" + "=" * 70)
            print("ENTITY TYPES & KEYWORDS:")
            print("=" * 70)
            
            for entity_type, config in data['entity_types'].items():
                print(f"\n📌 {entity_type.upper()}")
                print(f"   Primary Table: {config['primary_table']}")
                print(f"   Keywords: {', '.join(config['keywords'][:10])}")
                if len(config['keywords']) > 10:
                    print(f"   ... and {len(config['keywords']) - 10} more")
            
            print("\n" + "=" * 70)
            print("USAGE IN INTENT AGENT:")
            print("=" * 70)
            print("""
This data will be passed to the Intent Agent like this:

Available entity types:
{
  "employee": {
    "keywords": ["employee", "staff", "worker", ...],
    "primary_table": "employees"
  },
  "customer": {
    "keywords": ["customer", "buyer", "client", ...],
    "primary_table": "customers"
  }
}

The Intent Agent will match user queries against these keywords.
            """)
            
            # Show example matching
            print("\n" + "=" * 70)
            print("EXAMPLE MATCHING:")
            print("=" * 70)
            
            test_queries = [
                "Tell me about John Smith employee",
                "Show me Manhattan branch sales",
                "How many customers do we have",
                "What products are low in stock"
            ]
            
            for query in test_queries:
                print(f"\nQuery: '{query}'")
                matched = []
                for entity_type, config in data['entity_types'].items():
                    for keyword in config['keywords']:
                        if keyword.lower() in query.lower():
                            matched.append(entity_type)
                            break
                
                if matched:
                    print(f"  → Matched: {matched[0]}")
                else:
                    print(f"  → No match")
            
            return True
            
        else:
            print(f"\n❌ Error: {response.status_code}")
            print(f"Response: {response.text}")
            return False
            
    except requests.exceptions.ConnectionError:
        print("\n❌ Cannot connect to backend!")
        print("Make sure the backend is running:")
        print("  uvicorn combined_service:app --host 0.0.0.0 --port 8001 --reload")
        return False
    except Exception as e:
        print(f"\n❌ Error: {e}")
        return False


def test_health():
    """Test if backend is running"""
    try:
        response = requests.get(f"{BASE_URL}/health")
        if response.status_code == 200:
            print("✅ Backend is healthy")
            return True
        else:
            print("❌ Backend returned error")
            return False
    except:
        print("❌ Backend is not running")
        return False


if __name__ == "__main__":
    print("\n" + "=" * 70)
    print("ENTITY TYPES ENDPOINT TEST")
    print("=" * 70)
    
    print("\n1. Checking backend health...")
    if not test_health():
        print("\nPlease start the backend first:")
        print("  cd 'RAG 2'")
        print("  uvicorn combined_service:app --host 0.0.0.0 --port 8001 --reload")
        exit(1)
    
    print("\n2. Testing entity types endpoint...")
    success = test_get_entity_types()
    
    if success:
        print("\n" + "=" * 70)
        print("✅ ALL TESTS PASSED!")
        print("=" * 70)
        print("\nNext steps:")
        print("1. Add 'Fetch Entity Types' node in your n8n workflow")
        print("2. Update Intent Agent to use dynamic entity types")
        print("3. Test the full flow")
    else:
        print("\n" + "=" * 70)
        print("❌ TESTS FAILED")
        print("=" * 70)
        print("\nTroubleshooting:")
        print("1. Make sure questions have been generated with metadata")
        print("2. Check database: SELECT DISTINCT metadata->>'entity_type' FROM precomputed_questions;")
        print("3. Check backend logs for errors")
