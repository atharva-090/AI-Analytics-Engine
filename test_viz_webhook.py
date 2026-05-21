"""
Test script to send realistic dataShape payloads to n8n visualization webhook.
Run: python test_viz_webhook.py
"""

import requests
import uuid
import json

WEBHOOK_URL = "http://localhost:5678/webhook-test/b07aec38-2667-4055-8735-6a04cebeca06"

# Test scenarios covering different visualization types
TEST_SCENARIOS = [
    {
        "name": "Single KPI - Total Revenue",
        "payload": {
            "requestId": str(uuid.uuid4()),
            "customerId": "customer_002",
            "queries": [
                {
                    "questionIndex": 0,
                    "question": "What is the total revenue?",
                    "sql": "SELECT SUM(amount) as total_revenue FROM orders",
                    "dataShape": {
                        "columns": [
                            {"name": "total_revenue", "type": "number"}
                        ],
                        "rowCount": 1
                    }
                }
            ]
        }
    },
    {
        "name": "Single Row Multiple Columns - Customer Stats",
        "payload": {
            "requestId": str(uuid.uuid4()),
            "customerId": "customer_002",
            "queries": [
                {
                    "questionIndex": 0,
                    "question": "Show me overall customer statistics",
                    "sql": "SELECT COUNT(*) as total_customers, AVG(lifetime_value) as avg_ltv, SUM(orders) as total_orders FROM customers",
                    "dataShape": {
                        "columns": [
                            {"name": "total_customers", "type": "number"},
                            {"name": "avg_ltv", "type": "number"},
                            {"name": "total_orders", "type": "number"}
                        ],
                        "rowCount": 1
                    }
                }
            ]
        }
    },
    {
        "name": "Bar/Pie Chart - Sales by Region (5 rows)",
        "payload": {
            "requestId": str(uuid.uuid4()),
            "customerId": "customer_002",
            "queries": [
                {
                    "questionIndex": 0,
                    "question": "Show me sales by region",
                    "sql": "SELECT region_name, SUM(amount) as total_sales FROM orders JOIN regions ON... GROUP BY region_name",
                    "dataShape": {
                        "columns": [
                            {"name": "region_name", "type": "string"},
                            {"name": "total_sales", "type": "number"}
                        ],
                        "rowCount": 5
                    }
                }
            ]
        }
    },
    {
        "name": "Multi-Bar Chart - Sales by Category and Month (6 rows, 3 cols)",
        "payload": {
            "requestId": str(uuid.uuid4()),
            "customerId": "customer_002",
            "queries": [
                {
                    "questionIndex": 0,
                    "question": "Compare sales by category over months",
                    "sql": "SELECT month, category_name, SUM(amount) as sales FROM...",
                    "dataShape": {
                        "columns": [
                            {"name": "month", "type": "string"},
                            {"name": "category_name", "type": "string"},
                            {"name": "sales", "type": "number"}
                        ],
                        "rowCount": 6
                    }
                }
            ]
        }
    },
    {
        "name": "Line Chart - Daily Sales Trend (30 rows)",
        "payload": {
            "requestId": str(uuid.uuid4()),
            "customerId": "customer_002",
            "queries": [
                {
                    "questionIndex": 0,
                    "question": "Show me daily sales for last month",
                    "sql": "SELECT date, SUM(amount) as daily_sales FROM orders WHERE... GROUP BY date",
                    "dataShape": {
                        "columns": [
                            {"name": "date", "type": "date"},
                            {"name": "daily_sales", "type": "number"}
                        ],
                        "rowCount": 30
                    }
                }
            ]
        }
    },
    {
        "name": "Multi-Line Chart - Revenue by Category Over Time (24 rows, 4 cols)",
        "payload": {
            "requestId": str(uuid.uuid4()),
            "customerId": "customer_002",
            "queries": [
                {
                    "questionIndex": 0,
                    "question": "Show revenue trends by category",
                    "sql": "SELECT month, electronics, clothing, food FROM monthly_category_sales",
                    "dataShape": {
                        "columns": [
                            {"name": "month", "type": "string"},
                            {"name": "electronics", "type": "number"},
                            {"name": "clothing", "type": "number"},
                            {"name": "food", "type": "number"}
                        ],
                        "rowCount": 24
                    }
                }
            ]
        }
    },
    {
        "name": "Table - Large Dataset (50+ rows)",
        "payload": {
            "requestId": str(uuid.uuid4()),
            "customerId": "customer_002",
            "queries": [
                {
                    "questionIndex": 0,
                    "question": "List all orders from last quarter",
                    "sql": "SELECT order_id, customer_name, product, amount, order_date FROM orders LIMIT 100",
                    "dataShape": {
                        "columns": [
                            {"name": "order_id", "type": "number"},
                            {"name": "customer_name", "type": "string"},
                            {"name": "product", "type": "string"},
                            {"name": "amount", "type": "number"},
                            {"name": "order_date", "type": "date"}
                        ],
                        "rowCount": 87
                    }
                }
            ]
        }
    },
    {
        "name": "Multiple Queries - Dashboard View",
        "payload": {
            "requestId": str(uuid.uuid4()),
            "customerId": "customer_002",
            "queries": [
                {
                    "questionIndex": 0,
                    "question": "Total revenue this month",
                    "sql": "SELECT SUM(amount) as revenue FROM orders WHERE...",
                    "dataShape": {
                        "columns": [{"name": "revenue", "type": "number"}],
                        "rowCount": 1
                    }
                },
                {
                    "questionIndex": 1,
                    "question": "Top 5 products by sales",
                    "sql": "SELECT product_name, sales FROM products ORDER BY sales DESC LIMIT 5",
                    "dataShape": {
                        "columns": [
                            {"name": "product_name", "type": "string"},
                            {"name": "sales", "type": "number"}
                        ],
                        "rowCount": 5
                    }
                },
                {
                    "questionIndex": 2,
                    "question": "Sales by region",
                    "sql": "SELECT region, total FROM regional_sales",
                    "dataShape": {
                        "columns": [
                            {"name": "region", "type": "string"},
                            {"name": "total", "type": "number"}
                        ],
                        "rowCount": 4
                    }
                }
            ]
        }
    }
]


def send_test(scenario):
    """Send a test payload to the webhook."""
    print(f"\n{'='*60}")
    print(f"Testing: {scenario['name']}")
    print(f"{'='*60}")
    
    payload = scenario["payload"]
    print(f"Request ID: {payload['requestId']}")
    print(f"Queries: {len(payload['queries'])}")
    
    for q in payload["queries"]:
        shape = q["dataShape"]
        print(f"  - Q{q['questionIndex']}: {shape['rowCount']} rows x {len(shape['columns'])} cols")
    
    try:
        response = requests.post(
            WEBHOOK_URL,
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        
        print(f"\nStatus: {response.status_code}")
        
        if response.status_code == 200:
            result = response.json()
            print(f"Response:\n{json.dumps(result, indent=2)}")
        else:
            print(f"Error: {response.text}")
            
    except requests.exceptions.ConnectionError:
        print("ERROR: Could not connect to n8n. Is it running?")
    except Exception as e:
        print(f"ERROR: {e}")


def main():
    print("=" * 60)
    print("n8n Visualization Webhook Tester")
    print("=" * 60)
    print(f"Webhook URL: {WEBHOOK_URL}")
    print(f"Total test scenarios: {len(TEST_SCENARIOS)}")
    
    print("\nSelect a test to run:")
    for i, scenario in enumerate(TEST_SCENARIOS):
        print(f"  {i + 1}. {scenario['name']}")
    print(f"  {len(TEST_SCENARIOS) + 1}. Run ALL tests")
    print("  0. Exit")
    
    while True:
        try:
            choice = input("\nEnter choice (0-{}): ".format(len(TEST_SCENARIOS) + 1))
            choice = int(choice)
            
            if choice == 0:
                print("Exiting...")
                break
            elif choice == len(TEST_SCENARIOS) + 1:
                for scenario in TEST_SCENARIOS:
                    send_test(scenario)
                    input("\nPress Enter for next test...")
            elif 1 <= choice <= len(TEST_SCENARIOS):
                send_test(TEST_SCENARIOS[choice - 1])
            else:
                print("Invalid choice")
        except ValueError:
            print("Please enter a number")
        except KeyboardInterrupt:
            print("\nExiting...")
            break


if __name__ == "__main__":
    main()
