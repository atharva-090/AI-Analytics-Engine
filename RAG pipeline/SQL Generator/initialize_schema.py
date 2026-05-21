"""
Schema Initialization Script
Run this once to load your database schema into the entity resolver service
"""

import requests
import json

# Your schema data (paste your actual schema here)
SCHEMA_DATA = {
    "tables": [
        {
            "table_name": "customers",
            "columns": [
                {"name": "customer_id", "type": "integer", "nullable": False},
                {"name": "branch_id", "type": "integer", "nullable": True},
                {"name": "first_name", "type": "character varying", "nullable": False, "max_length": 100},
                {"name": "last_name", "type": "character varying", "nullable": False, "max_length": 100},
                {"name": "email", "type": "character varying", "nullable": False, "max_length": 150},
                {"name": "phone", "type": "character varying", "nullable": True, "max_length": 20},
                {"name": "date_of_birth", "type": "date", "nullable": True},
                {"name": "gender", "type": "character varying", "nullable": True, "max_length": 10},
                {"name": "address_line1", "type": "character varying", "nullable": True, "max_length": 200},
                {"name": "city", "type": "character varying", "nullable": True, "max_length": 100},
                {"name": "state", "type": "character varying", "nullable": True, "max_length": 100},
                {"name": "postal_code", "type": "character varying", "nullable": True, "max_length": 20},
                {"name": "loyalty_points", "type": "integer", "nullable": False},
                {"name": "membership_tier", "type": "character varying", "nullable": False, "max_length": 20},
                {"name": "total_spent", "type": "numeric", "nullable": False},
                {"name": "registration_date", "type": "date", "nullable": False},
                {"name": "last_purchase_date", "type": "date", "nullable": True},
                {"name": "is_active", "type": "boolean", "nullable": False},
                {"name": "created_at", "type": "timestamp without time zone", "nullable": False},
                {"name": "updated_at", "type": "timestamp without time zone", "nullable": False}
            ],
            "primary_keys": ["customer_id"],
            "foreign_keys": [
                {
                    "source_column": "branch_id",
                    "target_table": "branches",
                    "target_column": "branch_id",
                    "constraint_name": "customers_branch_id_fkey"
                }
            ]
        },
        {
            "table_name": "orders",
            "columns": [
                {"name": "order_id", "type": "integer", "nullable": False},
                {"name": "customer_id", "type": "integer", "nullable": False},
                {"name": "branch_id", "type": "integer", "nullable": False},
                {"name": "employee_id", "type": "integer", "nullable": True},
                {"name": "order_date", "type": "timestamp without time zone", "nullable": False},
                {"name": "required_date", "type": "date", "nullable": True},
                {"name": "shipped_date", "type": "date", "nullable": True},
                {"name": "order_status", "type": "character varying", "nullable": False, "max_length": 30},
                {"name": "payment_method", "type": "character varying", "nullable": False, "max_length": 50},
                {"name": "payment_status", "type": "character varying", "nullable": False, "max_length": 30},
                {"name": "subtotal", "type": "numeric", "nullable": False},
                {"name": "tax_amount", "type": "numeric", "nullable": False},
                {"name": "discount_amount", "type": "numeric", "nullable": False},
                {"name": "shipping_cost", "type": "numeric", "nullable": False},
                {"name": "total_amount", "type": "numeric", "nullable": False},
                {"name": "shipping_address", "type": "text", "nullable": True},
                {"name": "notes", "type": "text", "nullable": True},
                {"name": "created_at", "type": "timestamp without time zone", "nullable": False},
                {"name": "updated_at", "type": "timestamp without time zone", "nullable": False}
            ],
            "primary_keys": ["order_id"],
            "foreign_keys": [
                {
                    "source_column": "customer_id",
                    "target_table": "customers",
                    "target_column": "customer_id",
                    "constraint_name": "orders_customer_id_fkey"
                },
                {
                    "source_column": "branch_id",
                    "target_table": "branches",
                    "target_column": "branch_id",
                    "constraint_name": "orders_branch_id_fkey"
                },
                {
                    "source_column": "employee_id",
                    "target_table": "employees",
                    "target_column": "employee_id",
                    "constraint_name": "orders_employee_id_fkey"
                }
            ]
        },
        {
            "table_name": "product_reviews",
            "columns": [
                {"name": "review_id", "type": "integer", "nullable": False},
                {"name": "product_id", "type": "integer", "nullable": False},
                {"name": "customer_id", "type": "integer", "nullable": False},
                {"name": "rating", "type": "integer", "nullable": False},
                {"name": "review_title", "type": "character varying", "nullable": True, "max_length": 200},
                {"name": "review_text", "type": "text", "nullable": True},
                {"name": "is_verified_purchase", "type": "boolean", "nullable": False},
                {"name": "helpful_votes", "type": "integer", "nullable": False},
                {"name": "review_date", "type": "date", "nullable": False},
                {"name": "is_approved", "type": "boolean", "nullable": False},
                {"name": "created_at", "type": "timestamp without time zone", "nullable": False},
                {"name": "updated_at", "type": "timestamp without time zone", "nullable": False}
            ],
            "primary_keys": ["review_id"],
            "foreign_keys": [
                {
                    "source_column": "product_id",
                    "target_table": "products",
                    "target_column": "product_id",
                    "constraint_name": "product_reviews_product_id_fkey"
                },
                {
                    "source_column": "customer_id",
                    "target_table": "customers",
                    "target_column": "customer_id",
                    "constraint_name": "product_reviews_customer_id_fkey"
                }
            ]
        },
        {
            "table_name": "employee_sales",
            "columns": [
                {"name": "sale_record_id", "type": "integer", "nullable": False},
                {"name": "employee_id", "type": "integer", "nullable": False},
                {"name": "branch_id", "type": "integer", "nullable": False},
                {"name": "sale_date", "type": "date", "nullable": False},
                {"name": "total_sales", "type": "numeric", "nullable": False},
                {"name": "total_orders", "type": "integer", "nullable": False},
                {"name": "total_items_sold", "type": "integer", "nullable": False},
                {"name": "commission_earned", "type": "numeric", "nullable": False},
                {"name": "target_amount", "type": "numeric", "nullable": True},
                {"name": "achievement_percent", "type": "numeric", "nullable": True},
                {"name": "created_at", "type": "timestamp without time zone", "nullable": False},
                {"name": "updated_at", "type": "timestamp without time zone", "nullable": False}
            ],
            "primary_keys": ["sale_record_id"],
            "foreign_keys": [
                {
                    "source_column": "employee_id",
                    "target_table": "employees",
                    "target_column": "employee_id",
                    "constraint_name": "employee_sales_employee_id_fkey"
                },
                {
                    "source_column": "branch_id",
                    "target_table": "branches",
                    "target_column": "branch_id",
                    "constraint_name": "employee_sales_branch_id_fkey"
                }
            ]
        },
        {
            "table_name": "employees",
            "columns": [
                {"name": "employee_id", "type": "integer", "nullable": False},
                {"name": "branch_id", "type": "integer", "nullable": False},
                {"name": "first_name", "type": "character varying", "nullable": False, "max_length": 100},
                {"name": "last_name", "type": "character varying", "nullable": False, "max_length": 100},
                {"name": "email", "type": "character varying", "nullable": False, "max_length": 150},
                {"name": "phone", "type": "character varying", "nullable": True, "max_length": 20},
                {"name": "hire_date", "type": "date", "nullable": False},
                {"name": "job_title", "type": "character varying", "nullable": False, "max_length": 100},
                {"name": "department", "type": "character varying", "nullable": False, "max_length": 100},
                {"name": "salary", "type": "numeric", "nullable": False},
                {"name": "commission_rate", "type": "numeric", "nullable": True},
                {"name": "manager_id", "type": "integer", "nullable": True},
                {"name": "is_active", "type": "boolean", "nullable": False},
                {"name": "created_at", "type": "timestamp without time zone", "nullable": False},
                {"name": "updated_at", "type": "timestamp without time zone", "nullable": False}
            ],
            "primary_keys": ["employee_id"],
            "foreign_keys": [
                {
                    "source_column": "branch_id",
                    "target_table": "branches",
                    "target_column": "branch_id",
                    "constraint_name": "employees_branch_id_fkey"
                },
                {
                    "source_column": "manager_id",
                    "target_table": "employees",
                    "target_column": "employee_id",
                    "constraint_name": "employees_manager_id_fkey"
                }
            ]
        }
    ]
}

def initialize_schema(base_url="http://localhost:8000"):
    """Initialize the schema in the entity resolver service"""
    
    print("🚀 Initializing schema...")
    print(f"Target URL: {base_url}/initialize-schema")
    
    try:
        response = requests.post(
            f"{base_url}/initialize-schema",
            json=SCHEMA_DATA,
            headers={"Content-Type": "application/json"}
        )
        
        if response.status_code == 200:
            result = response.json()
            print("✅ Schema initialized successfully!")
            print(f"📊 Stats:")
            print(f"   - Tables: {result['stats']['tables']}")
            print(f"   - Columns: {result['stats']['columns']}")
            print(f"   - Metrics: {result['stats']['metrics']}")
            print(f"   - Relationships: {result['stats']['relationships']}")
            return True
        else:
            print(f"❌ Error: {response.status_code}")
            print(response.text)
            return False
            
    except requests.exceptions.ConnectionError:
        print("❌ Could not connect to the service.")
        print("💡 Make sure the service is running: uvicorn main:app --reload --port 8000")
        return False
    except Exception as e:
        print(f"❌ Unexpected error: {str(e)}")
        return False


def test_entity_resolution(base_url="http://localhost:8000"):
    """Test the entity resolution with a sample AST"""
    
    print("\n🧪 Testing entity resolution...")
    
    test_ast = {
        "intent": "retrieve_top_records",
        "entity": "customers",
        "metrics": ["spending_amount"],
        "aggregation": "sum",
        "sort": {"by": "spending_amount", "order": "desc"},
        "limit": 3,
        "filters": [],
        "group_by": [],
        "joins": []
    }
    
    try:
        response = requests.post(
            f"{base_url}/resolve-entities",
            json={"ast": test_ast, "top_k": 3},
            headers={"Content-Type": "application/json"}
        )
        
        if response.status_code == 200:
            result = response.json()
            print("✅ Entity resolution successful!")
            print(f"📋 Resolved entity: {result['resolved_ast']['resolved_entity']}")
            print(f"📊 Confidence scores: {result['confidence_scores']}")
            return True
        else:
            print(f"❌ Error: {response.status_code}")
            print(response.text)
            return False
            
    except Exception as e:
        print(f"❌ Error during test: {str(e)}")
        return False


if __name__ == "__main__":
    print("=" * 60)
    print("Schema Initialization for NL-to-SQL Pipeline")
    print("=" * 60)
    
    # Initialize schema
    if initialize_schema():
        # Run test
        test_entity_resolution()
        
        print("\n" + "=" * 60)
        print("✨ Setup complete! You can now use the n8n workflow.")
        print("=" * 60)
    else:
        print("\n⚠️  Setup failed. Please check the errors above.")