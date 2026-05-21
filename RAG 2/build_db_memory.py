"""
DataLens - Build DB Memory Script
Extracts schema from PostgreSQL and sends to n8n for question generation.

Usage:
    python build_db_memory.py

This script:
1. Connects to your PostgreSQL database
2. Extracts schema for allowed tables only
3. Extracts columns, primary keys, foreign keys
4. Sends structured JSON to n8n webhook for processing
"""

import os
import sys
import json
import psycopg2
import requests
from dotenv import load_dotenv
from datetime import datetime

load_dotenv()

# ============================================
# Configuration
# ============================================
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_NAME = os.getenv("DB_NAME", "")
ALLOWED_TABLES = os.getenv("ALLOWED_TABLES", "").split(",")
N8N_WEBHOOK_URL = os.getenv("N8N_WEBHOOK_URL", "")
CUSTOMER_ID = os.getenv("CUSTOMER_ID", "default_customer")

# Clean up table names
ALLOWED_TABLES = [t.strip() for t in ALLOWED_TABLES if t.strip()]


def connect_db():
    """Connect to PostgreSQL database"""
    try:
        conn = psycopg2.connect(
            host=DB_HOST,
            port=DB_PORT,
            user=DB_USER,
            password=DB_PASSWORD,
            database=DB_NAME
        )
        print(f"✅ Connected to database: {DB_NAME}")
        return conn
    except Exception as e:
        print(f"❌ Database connection failed: {e}")
        sys.exit(1)


def get_table_columns(cursor, table_name):
    """Get all columns for a table with their types"""
    cursor.execute("""
        SELECT 
            column_name,
            data_type,
            is_nullable,
            column_default,
            character_maximum_length
        FROM information_schema.columns
        WHERE table_schema = 'public' 
        AND table_name = %s
        ORDER BY ordinal_position
    """, (table_name,))
    
    columns = []
    for row in cursor.fetchall():
        col = {
            "name": row[0],
            "type": row[1],
            "nullable": row[2] == "YES",
            "default": row[3],
        }
        if row[4]:  # max length for varchar
            col["max_length"] = row[4]
        columns.append(col)
    
    return columns


def get_primary_keys(cursor, table_name):
    """Get primary key columns for a table"""
    cursor.execute("""
        SELECT kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
        WHERE tc.constraint_type = 'PRIMARY KEY'
        AND tc.table_schema = 'public'
        AND tc.table_name = %s
    """, (table_name,))
    
    return [row[0] for row in cursor.fetchall()]


def get_foreign_keys(cursor, table_name):
    """Get foreign key relationships for a table"""
    cursor.execute("""
        SELECT
            kcu.column_name AS source_column,
            ccu.table_name AS target_table,
            ccu.column_name AS target_column,
            tc.constraint_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage ccu
            ON ccu.constraint_name = tc.constraint_name
            AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'public'
        AND tc.table_name = %s
    """, (table_name,))
    
    fks = []
    for row in cursor.fetchall():
        fks.append({
            "source_column": row[0],
            "target_table": row[1],
            "target_column": row[2],
            "constraint_name": row[3]
        })
    
    return fks


def extract_schema():
    """Extract complete schema for allowed tables"""
    conn = connect_db()
    cursor = conn.cursor()
    
    print(f"\n📋 Extracting schema for {len(ALLOWED_TABLES)} tables...")
    
    schema = {
        "customer_id": CUSTOMER_ID,
        "database_name": DB_NAME,
        "extracted_at": datetime.now().isoformat(),
        "tables": [],
        "relationships": []
    }
    
    for table_name in ALLOWED_TABLES:
        print(f"  → Processing table: {table_name}")
        
        # Get columns
        columns = get_table_columns(cursor, table_name)
        if not columns:
            print(f"    ⚠️  Table '{table_name}' not found or has no columns, skipping...")
            continue
        
        # Get primary keys
        primary_keys = get_primary_keys(cursor, table_name)
        
        # Get foreign keys
        foreign_keys = get_foreign_keys(cursor, table_name)
        
        # Mark primary key columns
        for col in columns:
            col["is_primary_key"] = col["name"] in primary_keys
            col["is_foreign_key"] = any(fk["source_column"] == col["name"] for fk in foreign_keys)
        
        table_info = {
            "table_name": table_name,
            "columns": columns,
            "primary_keys": primary_keys,
            "foreign_keys": foreign_keys,
            "column_count": len(columns)
        }
        
        schema["tables"].append(table_info)
        
        # Add to relationships list
        for fk in foreign_keys:
            # Only add if target table is also in allowed tables
            if fk["target_table"] in ALLOWED_TABLES:
                schema["relationships"].append({
                    "from_table": table_name,
                    "from_column": fk["source_column"],
                    "to_table": fk["target_table"],
                    "to_column": fk["target_column"],
                    "relationship_type": "many-to-one"  # FK typically means many-to-one
                })
    
    cursor.close()
    conn.close()
    
    schema["table_count"] = len(schema["tables"])
    schema["relationship_count"] = len(schema["relationships"])
    
    return schema


def save_schema_locally(schema, filename="schema_export.json"):
    """Save schema to local JSON file for reference"""
    with open(filename, "w") as f:
        json.dump(schema, f, indent=2)
    print(f"\n💾 Schema saved locally to: {filename}")


def send_to_n8n(schema):
    """Send schema to n8n webhook for processing"""
    if not N8N_WEBHOOK_URL:
        print("❌ N8N_WEBHOOK_URL not configured in .env")
        return False
    
    print(f"\n🚀 Sending schema to n8n webhook...")
    print(f"   URL: {N8N_WEBHOOK_URL}")
    
    try:
        response = requests.post(
            N8N_WEBHOOK_URL,
            json=schema,
            headers={"Content-Type": "application/json"},
            timeout=30
        )
        
        if response.status_code == 200:
            print(f"✅ Successfully sent to n8n!")
            print(f"   Response: {response.text[:200]}...")
            return True
        else:
            print(f"❌ n8n returned status {response.status_code}")
            print(f"   Response: {response.text}")
            return False
            
    except requests.exceptions.ConnectionError:
        print("❌ Could not connect to n8n. Is it running?")
        return False
    except Exception as e:
        print(f"❌ Error sending to n8n: {e}")
        return False


def print_summary(schema):
    """Print a summary of extracted schema"""
    print("\n" + "="*60)
    print("📊 SCHEMA EXTRACTION SUMMARY")
    print("="*60)
    print(f"Customer ID:    {schema['customer_id']}")
    print(f"Database:       {schema['database_name']}")
    print(f"Tables:         {schema['table_count']}")
    print(f"Relationships:  {schema['relationship_count']}")
    print("-"*60)
    
    print("\n📋 Tables extracted:")
    for table in schema["tables"]:
        pk_count = len(table["primary_keys"])
        fk_count = len(table["foreign_keys"])
        print(f"   • {table['table_name']}: {table['column_count']} columns, {pk_count} PK, {fk_count} FK")
    
    if schema["relationships"]:
        print("\n🔗 Relationships:")
        for rel in schema["relationships"]:
            print(f"   • {rel['from_table']}.{rel['from_column']} → {rel['to_table']}.{rel['to_column']}")
    
    print("="*60)


def main():
    """Main entry point"""
    print("\n" + "="*60)
    print("🔮 DataLens - Build DB Memory")
    print("="*60)
    
    # Validate configuration
    if not ALLOWED_TABLES:
        print("❌ No tables configured in ALLOWED_TABLES")
        sys.exit(1)
    
    if not DB_NAME:
        print("❌ DB_NAME not configured in .env")
        sys.exit(1)
    
    print(f"\n📌 Configuration:")
    print(f"   Database: {DB_HOST}:{DB_PORT}/{DB_NAME}")
    print(f"   Allowed tables: {len(ALLOWED_TABLES)}")
    print(f"   Customer ID: {CUSTOMER_ID}")
    
    # Extract schema
    schema = extract_schema()
    
    # Print summary
    print_summary(schema)
    
    # Save locally
    save_schema_locally(schema)
    
    # Send to n8n
    print("\n" + "-"*60)
    success = send_to_n8n(schema)
    
    if success:
        print("\n✨ DB Memory build initiated!")
        print("   Check your n8n workflow for question generation progress.")
    else:
        print("\n⚠️  Schema extracted but not sent to n8n.")
        print("   You can manually import schema_export.json")
    
    print("\n")


if __name__ == "__main__":
    main()
