"""
Enhance schema with sample values and enum constraints
This helps the AI generate more accurate SQL
"""
import psycopg2
from psycopg2.extras import RealDictCursor
import json
from dotenv import load_dotenv
import os

load_dotenv()

# Database connection
conn = psycopg2.connect(
    host=os.getenv('DB_HOST', 'localhost'),
    port=os.getenv('DB_PORT', '5432'),
    database=os.getenv('DB_NAME'),
    user=os.getenv('DB_USER'),
    password=os.getenv('DB_PASSWORD')
)

def get_sample_values(table_name, column_name, limit=10):
    """Get sample distinct values for a column"""
    try:
        with conn.cursor() as cur:
            # Get distinct values
            cur.execute(f"""
                SELECT DISTINCT {column_name}
                FROM {table_name}
                WHERE {column_name} IS NOT NULL
                LIMIT {limit}
            """)
            values = [row[0] for row in cur.fetchall()]
            return values
    except Exception as e:
        print(f"Error getting samples for {table_name}.{column_name}: {e}")
        return []

def enhance_schema(schema_file='schema_export.json', output_file='schema_enhanced.json'):
    """Add sample values to schema"""
    
    with open(schema_file, 'r') as f:
        schema = json.load(f)
    
    # Columns that should have sample values
    sample_columns = {
        'orders': ['order_status', 'payment_method', 'payment_status'],
        'customers': ['membership_tier', 'gender'],
        'employees': ['job_title', 'department'],
        'products': ['brand', 'color', 'size'],
        'categories': ['category_name'],
        'regions': ['region_name'],
    }
    
    for table in schema['tables']:
        table_name = table['table_name']
        
        if table_name in sample_columns:
            for column in table['columns']:
                col_name = column['name']
                
                if col_name in sample_columns[table_name]:
                    # Get sample values
                    samples = get_sample_values(table_name, col_name)
                    if samples:
                        column['sample_values'] = samples
                        print(f"✅ {table_name}.{col_name}: {samples}")
    
    # Save enhanced schema
    with open(output_file, 'w') as f:
        json.dump(schema, f, indent=2)
    
    print(f"\n✅ Enhanced schema saved to {output_file}")

if __name__ == '__main__':
    enhance_schema()
    conn.close()
