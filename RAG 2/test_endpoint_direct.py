"""
Direct test of the entity types endpoint
This bypasses uvicorn to test the function directly
"""

import os
import sys
sys.path.insert(0, os.path.dirname(__file__))

from combined_service import get_entity_types_for_customer

# Test the function directly
try:
    result = get_entity_types_for_customer("customer_002")
    print("✅ Function works!")
    print(f"Result: {result}")
except Exception as e:
    print(f"❌ Error: {e}")
    import traceback
    traceback.print_exc()
