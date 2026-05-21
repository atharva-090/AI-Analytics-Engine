"""
DataLens RAG 2.0 - Schema Service
Provides mini-schema retrieval for cache miss fallback.

Run alongside query_service.py or integrate into it.
"""

import os
import json
import logging
from typing import List, Dict, Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import psycopg2
from psycopg2.pool import ThreadedConnectionPool
from psycopg2.extras import RealDictCursor, Json
from dotenv import load_dotenv

load_dotenv()

RAG_DB_URL = os.getenv("RAG_DB_URL")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("schema_service")

# Database pool
db_pool = None
if RAG_DB_URL:
    try:
        db_pool = ThreadedConnectionPool(1, 5, dsn=RAG_DB_URL)
        logger.info("Schema service DB pool created")
    except Exception as e:
        logger.error(f"Failed to create DB pool: {e}")

class MiniSchemaRequest(BaseModel):
    customer_id: str
    tables: List[str]

app = FastAPI(title="DataLens Schema Service", version="1.0")


@app.post("/get-mini-schema")
def get_mini_schema(request: MiniSchemaRequest):
    """
    Get compact schema for specific tables.
    Used during cache miss fallback to provide context to LLM.
    """
    if not db_pool:
        raise HTTPException(status_code=503, detail="Database not configured")
    
    conn = None
    try:
        conn = db_pool.getconn()
        cur = conn.cursor(cursor_factory=RealDictCursor)
        
        # Get customer's full schema
        cur.execute("""
            SELECT schema_json 
            FROM customer_schemas 
            WHERE customer_id = %s
        """, (request.customer_id,))
        
        result = cur.fetchone()
        if not result:
            raise HTTPException(status_code=404, detail="Customer not found")
        
        full_schema = result["schema_json"]
        tables_data = full_schema.get("tables", [])
        relationships = full_schema.get("relationships", [])
        
        # Filter to requested tables
        filtered_tables = [t for t in tables_data if t["table_name"] in request.tables]
        
        # Filter relationships to only those between requested tables
        filtered_rels = [
            r for r in relationships 
            if r["from_table"] in request.tables and r["to_table"] in request.tables
        ]
        
        # Build compact schema string for LLM
        schema_parts = []
        for table in filtered_tables:
            cols = []
            for c in table.get("columns", []):
                col_str = f"{c['name']} ({c['type']})"
                if c.get("is_primary_key"):
                    col_str += " PK"
                if c.get("is_foreign_key"):
                    col_str += " FK"
                cols.append(col_str)
            
            schema_parts.append(f"TABLE {table['table_name']}:\n  " + ", ".join(cols))
        
        # Add relationships
        if filtered_rels:
            rel_strs = [f"{r['from_table']}.{r['from_column']} → {r['to_table']}.{r['to_column']}" 
                       for r in filtered_rels]
            schema_parts.append("RELATIONSHIPS:\n  " + "\n  ".join(rel_strs))
        
        cur.close()
        
        return {
            "customer_id": request.customer_id,
            "tables": request.tables,
            "table_count": len(filtered_tables),
            "schema": "\n\n".join(schema_parts),
            "relationships": filtered_rels
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get mini schema failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn:
            db_pool.putconn(conn)


@app.get("/health")
def health():
    return {"status": "healthy", "service": "schema_service"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8002)
