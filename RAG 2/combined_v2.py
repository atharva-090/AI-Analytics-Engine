"""
DataLens RAG 2.0 - Combined Service
Runs both query matching and schema services on a single port.

Run:
    uvicorn combined_service:app --host 0.0.0.0 --port 8001 --reload
"""

import os
import re
import json
import time
import logging
from typing import List, Dict, Any, Optional
from datetime import datetime

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import psycopg2
from psycopg2.pool import ThreadedConnectionPool
from psycopg2.extras import RealDictCursor, Json
from psycopg2.extensions import register_adapter, AsIs
from openai import OpenAI
from neo4j import GraphDatabase
from dotenv import load_dotenv

load_dotenv()

# ============================================
# Configuration
# ============================================
RAG_DB_URL = os.getenv("RAG_DB_URL")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "text-embedding-3-small")
EMBEDDING_DIM = int(os.getenv("EMBEDDING_DIM", "1536"))

# Neo4j Configuration
NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "")
NEO4J_DATABASE = os.getenv("NEO4J_DATABASE", "neo4j")

EXACT_MATCH_THRESHOLD = float(os.getenv("EXACT_MATCH_THRESHOLD", "0.92"))
GOOD_MATCH_THRESHOLD = float(os.getenv("GOOD_MATCH_THRESHOLD", "0.85"))
MIN_MATCH_THRESHOLD = float(os.getenv("MIN_MATCH_THRESHOLD", "0.75"))

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("datalens_service")

# Note: We handle vector conversion manually in queries instead of using a global adapter
# This avoids conflicts with TEXT[] arrays


# ============================================
# Initialize clients
# ============================================
openai_client = None
if OPENAI_API_KEY:
    openai_client = OpenAI(api_key=OPENAI_API_KEY)
    logger.info("OpenAI client initialized")

db_pool = None
if RAG_DB_URL:
    try:
        db_pool = ThreadedConnectionPool(2, 20, dsn=RAG_DB_URL)
        logger.info("Database pool created (2-20 connections)")
    except Exception as e:
        logger.error(f"Failed to create database pool: {e}")

# Neo4j driver
neo4j_driver = None
if NEO4J_URI and NEO4J_PASSWORD:
    try:
        neo4j_driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASSWORD))
        logger.info("Neo4j driver initialized")
    except Exception as e:
        logger.error(f"Failed to create Neo4j driver: {e}")

# ============================================
# Pydantic Models
# ============================================
class MatchQueryRequest(BaseModel):
    customer_id: str
    query: str
    top_k: int = 10

class MiniSchemaRequest(BaseModel):
    customer_id: str
    tables: List[str]

class StoreQuestionsRequest(BaseModel):
    customer_id: str
    questions: List[Dict[str, Any]]
    intent_type: Optional[str] = None  # SINGLE_METRIC, ENTITY_DETAILS, COLLECTION_OVERVIEW

class LogQueryRequest(BaseModel):
    customer_id: str
    user_query: str
    matched_question_id: Optional[int] = None
    match_score: Optional[float] = None
    was_cache_hit: bool
    generated_sql: Optional[str] = None
    total_time_ms: int

class SearchQuestionsRequest(BaseModel):
    """Request model for searching questions by intent type."""
    customer_id: str
    query: str
    intent_type: str  # SINGLE_METRIC, ENTITY_DETAILS, COLLECTION_OVERVIEW
    top_k: int = 8  # Number of questions to return (default 8)
    # Metadata filters (optional)
    entity_type: Optional[str] = None  # employee, branch, customer, product, etc.
    aggregation_type: Optional[str] = None  # single_value, grouped, ranked
    requires_join: Optional[bool] = None  # True/False

# ============================================
# Helper Functions
# ============================================
def get_embedding(text: str) -> List[float]:
    if not openai_client:
        raise HTTPException(status_code=503, detail="OpenAI not configured")
    try:
        response = openai_client.embeddings.create(model=EMBEDDING_MODEL, input=text)
        return response.data[0].embedding
    except Exception as e:
        logger.error(f"Embedding failed: {e}")
        raise HTTPException(status_code=503, detail="Embedding generation failed")

def extract_parameters(query: str, parameters: List[Dict]) -> Dict[str, Any]:
    extracted = {}
    for param in parameters:
        name = param.get("name")
        pattern = param.get("extract_pattern")
        default = param.get("default")
        param_type = param.get("type", "string")
        
        if pattern:
            match = re.search(pattern, query, re.IGNORECASE)
            if match:
                value = match.group(1) if match.groups() else match.group(0)
                if param_type == "integer":
                    try:
                        value = int(value)
                    except:
                        value = default
                extracted[name] = value
            elif default is not None:
                extracted[name] = default
        elif default is not None:
            extracted[name] = default
    return extracted

def apply_parameters(sql_template: str, params: Dict[str, Any]) -> str:
    sql = sql_template
    for name, value in params.items():
        sql = sql.replace("{" + name + "}", str(value))
    return sql

# ============================================
# FastAPI App
# ============================================
app = FastAPI(title="DataLens Combined Service", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {
        "status": "healthy",
        "database": db_pool is not None,
        "openai": openai_client is not None,
        "timestamp": datetime.now().isoformat()
    }


@app.post("/match-query")
def match_query(request: MatchQueryRequest):
    """Main endpoint: Match user query against pre-computed questions."""
    start_time = time.time()
    
    # Generate embedding
    query_embedding = get_embedding(request.query)
    
    # Search similar questions
    conn = db_pool.getconn()
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        # Convert embedding to vector string
        embedding_str = "[" + ",".join(map(str, query_embedding)) + "]"
        cur.execute("""
            SELECT id, canonical_question, sql_template, parameters, tables_used,
                   1 - (question_embedding <=> %s::vector) AS similarity
            FROM precomputed_questions
            WHERE customer_id = %s
            ORDER BY question_embedding <=> %s::vector
            LIMIT %s
        """, (embedding_str, request.customer_id, embedding_str, request.top_k))
        results = [dict(r) for r in cur.fetchall()]
        cur.close()
    finally:
        db_pool.putconn(conn)
    
    if not results:
        return {
            "match_found": False,
            "match_type": "none",
            "results": [],
            "extracted_params": {},
            "final_sql": None,
            "timing_ms": int((time.time() - start_time) * 1000)
        }
    
    top_result = results[0]
    top_score = top_result["similarity"]
    
    if top_score >= EXACT_MATCH_THRESHOLD:
        match_type = "exact"
    elif top_score >= GOOD_MATCH_THRESHOLD:
        match_type = "good"
    elif top_score >= MIN_MATCH_THRESHOLD:
        match_type = "partial"
    else:
        match_type = "none"
    
    extracted_params = {}
    final_sql = None
    
    if match_type in ["exact", "good"]:
        parameters = top_result.get("parameters") or []
        extracted_params = extract_parameters(request.query, parameters)
        final_sql = apply_parameters(top_result["sql_template"], extracted_params)
        
        # Increment hit count
        conn = db_pool.getconn()
        try:
            cur = conn.cursor()
            cur.execute("UPDATE precomputed_questions SET hit_count = hit_count + 1, last_hit_at = NOW() WHERE id = %s", (top_result["id"],))
            conn.commit()
            cur.close()
        finally:
            db_pool.putconn(conn)
    
    return {
        "match_found": match_type in ["exact", "good"],
        "match_type": match_type,
        "results": results,
        "extracted_params": extracted_params,
        "final_sql": final_sql,
        "timing_ms": int((time.time() - start_time) * 1000)
    }


@app.post("/get-mini-schema")
def get_mini_schema(request: MiniSchemaRequest):
    """Get compact schema for specific tables (used in fallback)."""
    conn = db_pool.getconn()
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        cur.execute("SELECT schema_json FROM customer_schemas WHERE customer_id = %s", (request.customer_id,))
        result = cur.fetchone()
        cur.close()
        
        if not result:
            raise HTTPException(status_code=404, detail="Customer not found")
        
        full_schema = result["schema_json"]
        tables_data = full_schema.get("tables", [])
        relationships = full_schema.get("relationships", [])
        
        filtered_tables = [t for t in tables_data if t["table_name"] in request.tables]
        filtered_rels = [r for r in relationships if r["from_table"] in request.tables and r["to_table"] in request.tables]
        
        schema_parts = []
        for table in filtered_tables:
            cols = [f"{c['name']} ({c['type']})" + (" PK" if c.get("is_primary_key") else "") for c in table.get("columns", [])]
            schema_parts.append(f"TABLE {table['table_name']}:\n  " + ", ".join(cols))
        
        if filtered_rels:
            rel_strs = [f"{r['from_table']}.{r['from_column']} → {r['to_table']}.{r['to_column']}" for r in filtered_rels]
            schema_parts.append("RELATIONSHIPS:\n  " + "\n  ".join(rel_strs))
        
        return {"customer_id": request.customer_id, "tables": request.tables, "schema": "\n\n".join(schema_parts)}
    finally:
        db_pool.putconn(conn)


@app.post("/store-schema")
def store_schema(schema: Dict[str, Any]):
    """Store customer schema (called from build_db_memory.py)."""
    customer_id = schema.get("customer_id")
    if not customer_id:
        raise HTTPException(status_code=400, detail="customer_id required")
    
    conn = db_pool.getconn()
    try:
        cur = conn.cursor()
        cur.execute("""
            INSERT INTO customer_schemas (customer_id, database_name, schema_json, table_count, relationship_count)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (customer_id) DO UPDATE SET
                database_name = EXCLUDED.database_name,
                schema_json = EXCLUDED.schema_json,
                table_count = EXCLUDED.table_count,
                relationship_count = EXCLUDED.relationship_count,
                updated_at = NOW(),
                questions_generated = FALSE
            RETURNING id
        """, (customer_id, schema.get("database_name"), Json(schema), schema.get("table_count", 0), schema.get("relationship_count", 0)))
        conn.commit()
        cur.close()
        return {"success": True, "customer_id": customer_id}
    finally:
        db_pool.putconn(conn)


@app.post("/store-questions")
def store_questions(request: StoreQuestionsRequest):
    """Store generated questions from n8n workflow."""
    conn = db_pool.getconn()
    stored_count = 0
    
    # Validate intent_type if provided
    valid_intent_types = ['SINGLE_METRIC', 'ENTITY_DETAILS', 'COLLECTION_OVERVIEW']
    intent_type = request.intent_type
    if intent_type and intent_type not in valid_intent_types:
        raise HTTPException(status_code=400, detail=f"Invalid intent_type. Must be one of: {valid_intent_types}")
    
    try:
        cur = conn.cursor()
        for q in request.questions:
            all_text = q.get("canonical_question", "") + " " + " ".join(q.get("variations", []))
            embedding = get_embedding(all_text)
            
            # Convert embedding to vector string manually
            embedding_str = "[" + ",".join(map(str, embedding)) + "]"
            
            # Convert arrays to PostgreSQL array format
            variations = q.get("variations", [])
            tables_used = q.get("tables_used", [])
            
            # Use question-level intent_type if provided, otherwise use request-level
            question_intent_type = q.get("intent_type", intent_type)
            
            # Extract metadata (new field)
            metadata = q.get("metadata", {})
            
            cur.execute("""
                INSERT INTO precomputed_questions 
                (customer_id, canonical_question, variations, sql_template, question_embedding, query_type, tables_used, parameters, intent_type, metadata)
                VALUES (%s, %s, %s, %s, %s::vector, %s, %s, %s, %s, %s)
            """, (
                request.customer_id,
                q.get("canonical_question"),
                variations,
                q.get("sql"),
                embedding_str,
                q.get("query_type"),
                tables_used,
                Json(q.get("parameters", [])),
                question_intent_type,
                Json(metadata)  # Store metadata as JSONB
            ))
            stored_count += 1
        
        conn.commit()
        cur.close()
        
        # Mark questions as generated
        cur = conn.cursor()
        cur.execute("UPDATE customer_schemas SET questions_generated = TRUE, updated_at = NOW() WHERE customer_id = %s", (request.customer_id,))
        conn.commit()
        cur.close()
        
        return {"success": True, "stored_count": stored_count, "intent_type": intent_type}
    finally:
        db_pool.putconn(conn)


@app.post("/log-query")
def log_query(request: LogQueryRequest):
    """Log query for analytics."""
    conn = db_pool.getconn()
    try:
        cur = conn.cursor()
        cur.execute("""
            INSERT INTO query_logs (customer_id, user_query, matched_question_id, match_score, was_cache_hit, generated_sql, total_time_ms)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """, (request.customer_id, request.user_query, request.matched_question_id, request.match_score, request.was_cache_hit, request.generated_sql, request.total_time_ms))
        conn.commit()
        cur.close()
        return {"success": True}
    finally:
        db_pool.putconn(conn)


@app.get("/stats/{customer_id}")
def get_stats(customer_id: str):
    """Get statistics for a customer."""
    conn = db_pool.getconn()
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        
        cur.execute("SELECT COUNT(*) as count FROM precomputed_questions WHERE customer_id = %s", (customer_id,))
        question_count = cur.fetchone()["count"]
        
        cur.execute("""
            SELECT COUNT(*) as total, SUM(CASE WHEN was_cache_hit THEN 1 ELSE 0 END) as hits, AVG(total_time_ms) as avg_ms
            FROM query_logs WHERE customer_id = %s
        """, (customer_id,))
        stats = cur.fetchone()
        
        cur.close()
        
        hit_rate = (stats["hits"] or 0) / stats["total"] * 100 if stats["total"] else 0
        
        return {
            "customer_id": customer_id,
            "question_count": question_count,
            "total_queries": stats["total"] or 0,
            "cache_hit_rate": round(hit_rate, 2),
            "avg_response_time_ms": round(stats["avg_ms"] or 0, 2)
        }
    finally:
        db_pool.putconn(conn)


@app.get("/entity-types/{customer_id}")
def get_entity_types_for_customer(customer_id: str):
    """Get all unique entity types for a customer from their question metadata."""
    conn = db_pool.getconn()
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        
        # Explicit mapping of entity_type to expected primary_table
        entity_table_map = {
            'employee': 'employees',
            'customer': 'customers',
            'branch': 'branches',
            'product': 'products',
            'category': 'categories',
            'order': 'orders',
            'supplier': 'suppliers',
            'region': 'regions'
        }
        
        # Get all entity types
        cur.execute("""
            SELECT DISTINCT metadata->>'entity_type' as entity_type
            FROM precomputed_questions
            WHERE customer_id = %s
              AND metadata->>'entity_type' IS NOT NULL
              AND metadata->>'entity_type' != 'unknown'
              AND metadata->>'entity_type' != ''
        """, (customer_id,))
        
        results = cur.fetchall()
        cur.close()
        
        if not results:
            return {"customer_id": customer_id, "entity_types": {}, "count": 0}
        
        entity_keywords = {}
        variations = {
            'employee': ['staff', 'worker', 'hire', 'salary', 'commission', 'personnel', 'team member'],
            'customer': ['buyer', 'client', 'member', 'loyalty', 'shopper', 'patron'],
            'branch': ['store', 'location', 'flagship', 'outlet', 'shop'],
            'product': ['item', 'sku', 'inventory', 'merchandise', 'goods'],
            'category': ['subcategory', 'type', 'classification', 'parent category'],
            'order': ['purchase', 'transaction', 'sale', 'invoice'],
            'supplier': ['vendor', 'provider', 'wholesaler'],
            'region': ['area', 'territory', 'zone', 'district']
        }
        
        for row in results:
            entity_type = row['entity_type']
            
            # Use explicit mapping for primary_table
            primary_table = entity_table_map.get(entity_type, entity_type + 's')
            
            keywords = [entity_type, primary_table]
            if entity_type in variations:
                keywords.extend(variations[entity_type])
            
            entity_keywords[entity_type] = {
                "keywords": keywords, 
                "primary_table": primary_table
            }
        
        return {"customer_id": customer_id, "entity_types": entity_keywords, "count": len(entity_keywords)}
    finally:
        db_pool.putconn(conn)


@app.get("/schema-tables/{customer_id}")
def get_schema_tables(customer_id: str):
    """
    Get all table names from the customer's database schema.
    This is used by the question generator to validate extracted table names.
    
    Returns a list of table names from the stored schema JSON.
    """
    conn = db_pool.getconn()
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        
        # Get schema JSON from customer_schemas table
        cur.execute("""
            SELECT schema_json
            FROM customer_schemas
            WHERE customer_id = %s
        """, (customer_id,))
        
        result = cur.fetchone()
        cur.close()
        
        if not result or not result['schema_json']:
            logger.warning(f"No schema found for customer {customer_id}")
            return {
                "customer_id": customer_id,
                "tables": [],
                "count": 0
            }
        
        schema_json = result['schema_json']
        
        # Extract table names from schema JSON
        # Schema structure: {"tables": [{"table_name": "table1", ...}, {"table_name": "table2", ...}]}
        tables = schema_json.get('tables', [])
        table_names = [table['table_name'] for table in tables if 'table_name' in table]
        
        logger.info(f"Found {len(table_names)} tables for customer {customer_id}")
        
        return {
            "customer_id": customer_id,
            "tables": table_names,
            "count": len(table_names)
        }
    
    except Exception as e:
        logger.error(f"Error getting schema tables: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        db_pool.putconn(conn)


# ============================================
# Search Questions by Intent Type
# ============================================

@app.post("/search-questions")
def search_questions(request: SearchQuestionsRequest):
    """
    Search precomputed questions by intent type using vector similarity.
    Returns top-k questions matching the query filtered by intent_type and optional metadata.
    
    Response format matches n8n PGVector Store output:
    [
        {
            "document": {
                "pageContent": "What is the total revenue?",
                "metadata": 123  # question id
            },
            "score": 0.85
        }
    ]
    """
    start_time = time.time()
    
    # Validate intent_type
    valid_intent_types = ['SINGLE_METRIC', 'ENTITY_DETAILS', 'COLLECTION_OVERVIEW']
    if request.intent_type not in valid_intent_types:
        raise HTTPException(
            status_code=400, 
            detail=f"Invalid intent_type. Must be one of: {valid_intent_types}"
        )
    
    # Generate embedding for the query
    query_embedding = get_embedding(request.query)
    embedding_str = "[" + ",".join(map(str, query_embedding)) + "]"
    
    # Build metadata filters dynamically
    metadata_conditions = []
    params = [embedding_str, request.customer_id, request.intent_type, embedding_str, request.top_k]
    
    if request.entity_type:
        metadata_conditions.append("metadata->>'entity_type' = %s")
        params.insert(3, request.entity_type)  # Insert before top_k
    
    if request.aggregation_type:
        metadata_conditions.append("metadata->>'aggregation_type' = %s")
        params.insert(3, request.aggregation_type)
    
    if request.requires_join is not None:
        metadata_conditions.append("(metadata->>'requires_join')::boolean = %s")
        params.insert(3, request.requires_join)
    
    # Build WHERE clause
    where_clause = "customer_id = %s AND intent_type = %s"
    if metadata_conditions:
        where_clause += " AND " + " AND ".join(metadata_conditions)
    
    # Adjust parameter positions for the query
    # We need: embedding_str, customer_id, intent_type, [metadata filters...], embedding_str, top_k
    query_params = [embedding_str, request.customer_id, request.intent_type]
    
    if request.entity_type:
        query_params.append(request.entity_type)
    if request.aggregation_type:
        query_params.append(request.aggregation_type)
    if request.requires_join is not None:
        query_params.append(request.requires_join)
    
    query_params.extend([embedding_str, request.top_k])
    
    # Search similar questions filtered by intent_type and metadata
    conn = db_pool.getconn()
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        query = f"""
            SELECT 
                id,
                canonical_question,
                question_embedding <=> %s::vector AS distance
            FROM precomputed_questions
            WHERE {where_clause}
            ORDER BY question_embedding <=> %s::vector
            LIMIT %s
        """
        
        cur.execute(query, query_params)
        
        results = cur.fetchall()
        cur.close()
    finally:
        db_pool.putconn(conn)
    
    # Format response to match n8n PGVector Store output
    formatted_results = []
    for row in results:
        formatted_results.append({
            "document": {
                "pageContent": row["canonical_question"],
                "metadata": row["id"]
            },
            "score": float(row["distance"])  # Lower is better (cosine distance)
        })
    
    logger.info(f"Search questions: found {len(formatted_results)} results for intent_type={request.intent_type}")
    
    return formatted_results


# ============================================
# Neo4j Schema Sync & RAG Retrieval
# ============================================

class SyncNeo4jRequest(BaseModel):
    customer_id: str

class RetrieveTablesRequest(BaseModel):
    customer_id: str
    query: str
    expand_relationships: bool = True
    top_k: int = 5


@app.post("/sync-neo4j")
def sync_schema_to_neo4j(request: SyncNeo4jRequest):
    """Sync customer schema to Neo4j + pre-compute table embeddings in pgvector."""
    
    # Get customer schema from postgres
    conn = db_pool.getconn()
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        cur.execute("SELECT schema_json FROM customer_schemas WHERE customer_id = %s", (request.customer_id,))
        result = cur.fetchone()
        cur.close()
        
        if not result:
            raise HTTPException(status_code=404, detail="Customer not found")
        
        schema = result["schema_json"]
    finally:
        db_pool.putconn(conn)
    
    tables = schema.get("tables", [])
    relationships = schema.get("relationships", [])
    customer_id = request.customer_id
    
    # Step 1: Sync to Neo4j (if available)
    if neo4j_driver:
        with neo4j_driver.session(database=NEO4J_DATABASE) as session:
            session.run("MATCH (n {customer_id: $cid}) DETACH DELETE n", {"cid": customer_id})
            
            for table in tables:
                session.run("""
                    CREATE (t:Table {customer_id: $cid, name: $name, column_count: $col_count})
                """, {"cid": customer_id, "name": table["table_name"], "col_count": len(table.get("columns", []))})
            
            for rel in relationships:
                session.run("""
                    MATCH (t1:Table {customer_id: $cid, name: $from_table})
                    MATCH (t2:Table {customer_id: $cid, name: $to_table})
                    CREATE (t1)-[:FK_TO {from_col: $from_col, to_col: $to_col}]->(t2)
                """, {
                    "cid": customer_id,
                    "from_table": rel["from_table"],
                    "to_table": rel["to_table"],
                    "from_col": rel["from_column"],
                    "to_col": rel["to_column"]
                })
        logger.info(f"Synced to Neo4j: {len(tables)} tables, {len(relationships)} relationships")
    
    # Step 2: Pre-compute and store table embeddings in pgvector (using UPSERT)
    conn = db_pool.getconn()
    try:
        cur = conn.cursor()
        
        for table in tables:
            cols = ", ".join([c["name"] for c in table.get("columns", [])])
            description = f"Table {table['table_name']} with columns: {cols}"
            
            embedding = get_embedding(description)
            embedding_str = "[" + ",".join(map(str, embedding)) + "]"
            
            # UPSERT: Insert or update if exists
            cur.execute("""
                INSERT INTO table_embeddings (customer_id, table_name, description, embedding)
                VALUES (%s, %s, %s, %s::vector)
                ON CONFLICT (customer_id, table_name) 
                DO UPDATE SET description = EXCLUDED.description, embedding = EXCLUDED.embedding
            """, (customer_id, table["table_name"], description, embedding_str))
        
        conn.commit()
        cur.close()
        logger.info(f"Stored {len(tables)} table embeddings in pgvector")
    finally:
        db_pool.putconn(conn)
    
    return {
        "success": True,
        "customer_id": customer_id,
        "tables_synced": len(tables),
        "relationships_synced": len(relationships),
        "embeddings_stored": len(tables)
    }


@app.post("/retrieve-tables")
def retrieve_relevant_tables(request: RetrieveTablesRequest):
    """
    RAG endpoint: Find relevant tables for a query.
    Uses pre-computed pgvector embeddings + Neo4j for FK expansion.
    FAST: ~100-200ms instead of 13s!
    """
    start_time = time.time()
    
    # Step 1: Embed the query (only 1 embedding call!)
    query_embedding = get_embedding(request.query)
    embedding_str = "[" + ",".join(map(str, query_embedding)) + "]"
    
    # Step 2: Vector search in pgvector (pre-computed embeddings)
    conn = db_pool.getconn()
    try:
        cur = conn.cursor(cursor_factory=RealDictCursor)
        cur.execute("""
            SELECT table_name, 1 - (embedding <=> %s::vector) AS similarity
            FROM table_embeddings
            WHERE customer_id = %s
            ORDER BY embedding <=> %s::vector
            LIMIT %s
        """, (embedding_str, request.customer_id, embedding_str, request.top_k))
        results = cur.fetchall()
        cur.close()
    finally:
        db_pool.putconn(conn)
    
    top_tables = [r["table_name"] for r in results]
    
    # Step 3: Expand with Neo4j FK relationships
    expanded_tables = set(top_tables)
    
    if request.expand_relationships and neo4j_driver and top_tables:
        with neo4j_driver.session(database=NEO4J_DATABASE) as session:
            for table in top_tables:
                result = session.run("""
                    MATCH (t:Table {customer_id: $cid, name: $table})-[:FK_TO]-(related:Table)
                    RETURN DISTINCT related.name AS name
                    LIMIT 5
                """, {"cid": request.customer_id, "table": table})
                
                for record in result:
                    expanded_tables.add(record["name"])
    
    final_tables = list(expanded_tables)
    
    return {
        "customer_id": request.customer_id,
        "query": request.query,
        "tables": final_tables,
        "initial_matches": top_tables,
        "count": len(final_tables),
        "timing_ms": int((time.time() - start_time) * 1000)
    }


@app.on_event("shutdown")
def shutdown():
    """Cleanup on shutdown."""
    if neo4j_driver:
        neo4j_driver.close()
    if db_pool:
        db_pool.closeall()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
