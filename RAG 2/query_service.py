"""
DataLens RAG 2.0 - Query Service
FastAPI service for runtime query matching and SQL generation.

Endpoints:
- POST /match-query - Find matching pre-computed questions
- POST /store-questions - Store generated questions from n8n
- POST /log-query - Log query for analytics
- GET /health - Health check

Run:
    uvicorn query_service:app --host 0.0.0.0 --port 8001 --reload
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
from dotenv import load_dotenv

load_dotenv()

# ============================================
# Configuration
# ============================================
RAG_DB_URL = os.getenv("RAG_DB_URL")  # postgresql://user:pass@host:port/ragdb
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "text-embedding-3-small")
EMBEDDING_DIM = int(os.getenv("EMBEDDING_DIM", "1536"))

# Thresholds
EXACT_MATCH_THRESHOLD = float(os.getenv("EXACT_MATCH_THRESHOLD", "0.92"))
GOOD_MATCH_THRESHOLD = float(os.getenv("GOOD_MATCH_THRESHOLD", "0.85"))
MIN_MATCH_THRESHOLD = float(os.getenv("MIN_MATCH_THRESHOLD", "0.75"))

# ============================================
# Logging
# ============================================
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("query_service")

# ============================================
# OpenAI Client
# ============================================
openai_client = None
if OPENAI_API_KEY:
    openai_client = OpenAI(api_key=OPENAI_API_KEY)
    logger.info("OpenAI client initialized")
else:
    logger.warning("OPENAI_API_KEY not set - embeddings will fail")

# ============================================
# pgvector adapter
# ============================================
def adapt_list_to_vector(lst):
    vec_text = "[" + ",".join(map(lambda x: repr(float(x)), lst)) + "]"
    return AsIs(f"'{vec_text}'::vector")

register_adapter(list, adapt_list_to_vector)

# ============================================
# Database Pool
# ============================================
db_pool = None
if RAG_DB_URL:
    try:
        db_pool = ThreadedConnectionPool(1, 10, dsn=RAG_DB_URL)
        logger.info("Database pool created")
    except Exception as e:
        logger.error(f"Failed to create database pool: {e}")

# ============================================
# Pydantic Models
# ============================================
class MatchQueryRequest(BaseModel):
    customer_id: str
    query: str
    top_k: int = 10

class MatchResult(BaseModel):
    id: int
    canonical_question: str
    sql_template: str
    parameters: List[Dict]
    tables_used: List[str]
    similarity: float
    match_type: str  # exact, good, partial, none

class MatchQueryResponse(BaseModel):
    match_found: bool
    match_type: str
    results: List[MatchResult]
    extracted_params: Dict[str, Any]
    final_sql: Optional[str]
    timing_ms: int

class StoreQuestionsRequest(BaseModel):
    customer_id: str
    questions: List[Dict[str, Any]]

class LogQueryRequest(BaseModel):
    customer_id: str
    user_query: str
    matched_question_id: Optional[int]
    match_score: Optional[float]
    was_cache_hit: bool
    generated_sql: Optional[str]
    total_time_ms: int

# ============================================
# Helper Functions
# ============================================
def get_embedding(text: str) -> List[float]:
    """Generate embedding for text using OpenAI"""
    if not openai_client:
        raise HTTPException(status_code=503, detail="OpenAI not configured")
    
    try:
        response = openai_client.embeddings.create(
            model=EMBEDDING_MODEL,
            input=text
        )
        return response.data[0].embedding
    except Exception as e:
        logger.error(f"Embedding generation failed: {e}")
        raise HTTPException(status_code=503, detail="Embedding generation failed")


def extract_parameters(query: str, parameters: List[Dict]) -> Dict[str, Any]:
    """Extract parameter values from user query using regex patterns"""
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
                # Convert to appropriate type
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
    """Replace parameter placeholders in SQL template"""
    sql = sql_template
    for name, value in params.items():
        placeholder = "{" + name + "}"
        sql = sql.replace(placeholder, str(value))
    return sql


def search_similar_questions(
    customer_id: str, 
    query_embedding: List[float], 
    top_k: int = 10
) -> List[Dict]:
    """Search for similar pre-computed questions"""
    if not db_pool:
        raise HTTPException(status_code=503, detail="Database not configured")
    
    conn = None
    try:
        conn = db_pool.getconn()
        cur = conn.cursor(cursor_factory=RealDictCursor)
        
        cur.execute("""
            SELECT 
                id,
                canonical_question,
                sql_template,
                parameters,
                tables_used,
                1 - (question_embedding <=> %s) AS similarity
            FROM precomputed_questions
            WHERE customer_id = %s
            ORDER BY question_embedding <=> %s
            LIMIT %s
        """, (query_embedding, customer_id, query_embedding, top_k))
        
        results = cur.fetchall()
        cur.close()
        return [dict(r) for r in results]
        
    except Exception as e:
        logger.error(f"Search failed: {e}")
        raise HTTPException(status_code=500, detail="Search failed")
    finally:
        if conn:
            db_pool.putconn(conn)


def increment_hit_count(question_id: int):
    """Increment hit count for a question"""
    if not db_pool:
        return
    
    conn = None
    try:
        conn = db_pool.getconn()
        cur = conn.cursor()
        cur.execute("""
            UPDATE precomputed_questions
            SET hit_count = hit_count + 1, last_hit_at = NOW()
            WHERE id = %s
        """, (question_id,))
        conn.commit()
        cur.close()
    except Exception as e:
        logger.error(f"Failed to increment hit count: {e}")
    finally:
        if conn:
            db_pool.putconn(conn)



# ============================================
# FastAPI App
# ============================================
app = FastAPI(
    title="DataLens Query Service",
    description="Runtime query matching and SQL generation",
    version="2.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "database": db_pool is not None,
        "openai": openai_client is not None,
        "timestamp": datetime.now().isoformat()
    }


@app.post("/match-query", response_model=MatchQueryResponse)
def match_query(request: MatchQueryRequest):
    """
    Main endpoint: Match user query against pre-computed questions.
    Returns best matching SQL or indicates cache miss.
    """
    start_time = time.time()
    
    # Step 1: Generate embedding for user query
    embed_start = time.time()
    query_embedding = get_embedding(request.query)
    embed_time = int((time.time() - embed_start) * 1000)
    logger.info(f"Embedding generated in {embed_time}ms")
    
    # Step 2: Search for similar questions
    search_start = time.time()
    results = search_similar_questions(
        request.customer_id, 
        query_embedding, 
        request.top_k
    )
    search_time = int((time.time() - search_start) * 1000)
    logger.info(f"Search completed in {search_time}ms, found {len(results)} results")
    
    if not results:
        return MatchQueryResponse(
            match_found=False,
            match_type="none",
            results=[],
            extracted_params={},
            final_sql=None,
            timing_ms=int((time.time() - start_time) * 1000)
        )
    
    # Step 3: Determine match quality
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
    
    # Step 4: Extract parameters and build final SQL
    extracted_params = {}
    final_sql = None
    
    if match_type in ["exact", "good"]:
        # Use the top result
        parameters = top_result.get("parameters") or []
        extracted_params = extract_parameters(request.query, parameters)
        final_sql = apply_parameters(top_result["sql_template"], extracted_params)
        
        # Increment hit count async (fire and forget)
        increment_hit_count(top_result["id"])
    
    # Step 5: Format results
    formatted_results = []
    for r in results:
        formatted_results.append(MatchResult(
            id=r["id"],
            canonical_question=r["canonical_question"],
            sql_template=r["sql_template"],
            parameters=r.get("parameters") or [],
            tables_used=r.get("tables_used") or [],
            similarity=round(r["similarity"], 4),
            match_type="exact" if r["similarity"] >= EXACT_MATCH_THRESHOLD 
                       else "good" if r["similarity"] >= GOOD_MATCH_THRESHOLD
                       else "partial" if r["similarity"] >= MIN_MATCH_THRESHOLD
                       else "none"
        ))
    
    total_time = int((time.time() - start_time) * 1000)
    logger.info(f"Match query completed in {total_time}ms, match_type={match_type}")
    
    return MatchQueryResponse(
        match_found=match_type in ["exact", "good"],
        match_type=match_type,
        results=formatted_results,
        extracted_params=extracted_params,
        final_sql=final_sql,
        timing_ms=total_time
    )


@app.post("/store-questions")
def store_questions(request: StoreQuestionsRequest):
    """
    Store generated questions from n8n workflow.
    Called after question generation completes.
    """
    if not db_pool:
        raise HTTPException(status_code=503, detail="Database not configured")
    
    conn = None
    stored_count = 0
    errors = []
    
    try:
        conn = db_pool.getconn()
        cur = conn.cursor()
        
        for q in request.questions:
            try:
                # Generate embedding for canonical question + variations
                all_text = q.get("canonical_question", "")
                variations = q.get("variations", [])
                if variations:
                    all_text += " " + " ".join(variations)
                
                embedding = get_embedding(all_text)
                
                # Insert into database
                cur.execute("""
                    INSERT INTO precomputed_questions 
                    (customer_id, canonical_question, variations, sql_template, 
                     question_embedding, query_type, tables_used, parameters)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING id
                """, (
                    request.customer_id,
                    q.get("canonical_question"),
                    q.get("variations", []),
                    q.get("sql"),
                    embedding,
                    q.get("query_type"),
                    q.get("tables_used", []),
                    Json(q.get("parameters", []))
                ))
                
                stored_count += 1
                
            except Exception as e:
                errors.append(f"Failed to store question: {str(e)[:100]}")
                logger.error(f"Failed to store question: {e}")
        
        conn.commit()
        cur.close()
        
        # Update customer schema to mark questions as generated
        cur = conn.cursor()
        cur.execute("""
            UPDATE customer_schemas 
            SET questions_generated = TRUE, updated_at = NOW()
            WHERE customer_id = %s
        """, (request.customer_id,))
        conn.commit()
        cur.close()
        
        logger.info(f"Stored {stored_count} questions for customer {request.customer_id}")
        
        return {
            "success": True,
            "stored_count": stored_count,
            "errors": errors if errors else None
        }
        
    except Exception as e:
        logger.error(f"Store questions failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn:
            db_pool.putconn(conn)


@app.post("/store-schema")
def store_schema(schema: Dict[str, Any]):
    """
    Store customer schema (called from build_db_memory.py via n8n).
    """
    if not db_pool:
        raise HTTPException(status_code=503, detail="Database not configured")
    
    customer_id = schema.get("customer_id")
    if not customer_id:
        raise HTTPException(status_code=400, detail="customer_id required")
    
    conn = None
    try:
        conn = db_pool.getconn()
        cur = conn.cursor()
        
        # Upsert customer schema
        cur.execute("""
            INSERT INTO customer_schemas 
            (customer_id, database_name, schema_json, table_count, relationship_count)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (customer_id) DO UPDATE SET
                database_name = EXCLUDED.database_name,
                schema_json = EXCLUDED.schema_json,
                table_count = EXCLUDED.table_count,
                relationship_count = EXCLUDED.relationship_count,
                updated_at = NOW(),
                questions_generated = FALSE
            RETURNING id
        """, (
            customer_id,
            schema.get("database_name"),
            Json(schema),
            schema.get("table_count", 0),
            schema.get("relationship_count", 0)
        ))
        
        conn.commit()
        cur.close()
        
        logger.info(f"Stored schema for customer {customer_id}")
        
        return {
            "success": True,
            "customer_id": customer_id,
            "table_count": schema.get("table_count", 0)
        }
        
    except Exception as e:
        logger.error(f"Store schema failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn:
            db_pool.putconn(conn)


@app.post("/log-query")
def log_query(request: LogQueryRequest):
    """Log a query for analytics and learning"""
    if not db_pool:
        return {"success": False, "reason": "Database not configured"}
    
    conn = None
    try:
        conn = db_pool.getconn()
        cur = conn.cursor()
        
        cur.execute("""
            INSERT INTO query_logs 
            (customer_id, user_query, matched_question_id, match_score, 
             was_cache_hit, generated_sql, total_time_ms)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """, (
            request.customer_id,
            request.user_query,
            request.matched_question_id,
            request.match_score,
            request.was_cache_hit,
            request.generated_sql,
            request.total_time_ms
        ))
        
        conn.commit()
        cur.close()
        
        return {"success": True}
        
    except Exception as e:
        logger.error(f"Log query failed: {e}")
        return {"success": False, "reason": str(e)}
    finally:
        if conn:
            db_pool.putconn(conn)


@app.get("/stats/{customer_id}")
def get_stats(customer_id: str):
    """Get statistics for a customer"""
    if not db_pool:
        raise HTTPException(status_code=503, detail="Database not configured")
    
    conn = None
    try:
        conn = db_pool.getconn()
        cur = conn.cursor(cursor_factory=RealDictCursor)
        
        # Get question count
        cur.execute("""
            SELECT COUNT(*) as question_count 
            FROM precomputed_questions 
            WHERE customer_id = %s
        """, (customer_id,))
        question_count = cur.fetchone()["question_count"]
        
        # Get query stats
        cur.execute("""
            SELECT 
                COUNT(*) as total_queries,
                SUM(CASE WHEN was_cache_hit THEN 1 ELSE 0 END) as cache_hits,
                AVG(total_time_ms) as avg_time_ms
            FROM query_logs 
            WHERE customer_id = %s
        """, (customer_id,))
        query_stats = cur.fetchone()
        
        # Get top questions
        cur.execute("""
            SELECT canonical_question, hit_count
            FROM precomputed_questions
            WHERE customer_id = %s
            ORDER BY hit_count DESC
            LIMIT 10
        """, (customer_id,))
        top_questions = cur.fetchall()
        
        cur.close()
        
        cache_hit_rate = 0
        if query_stats["total_queries"] and query_stats["total_queries"] > 0:
            cache_hit_rate = (query_stats["cache_hits"] or 0) / query_stats["total_queries"] * 100
        
        return {
            "customer_id": customer_id,
            "question_count": question_count,
            "total_queries": query_stats["total_queries"] or 0,
            "cache_hit_rate": round(cache_hit_rate, 2),
            "avg_response_time_ms": round(query_stats["avg_time_ms"] or 0, 2),
            "top_questions": [dict(q) for q in top_questions]
        }
        
    except Exception as e:
        logger.error(f"Get stats failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn:
            db_pool.putconn(conn)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
