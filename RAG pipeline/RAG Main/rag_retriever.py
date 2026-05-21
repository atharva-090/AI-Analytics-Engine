"""
RAG Retriever (synchronous)

- Uses OpenAI new client for embeddings (OpenAI v1+)
- Uses psycopg2 + pgvector for semantic search
- Uses neo4j driver for graph expansion (optional)
- Returns only table names (deduped, ordered)

Run:
  pip install fastapi uvicorn psycopg2-binary python-dotenv openai neo4j
  uvicorn rag_retriever:app --host 0.0.0.0 --port 8000
"""

import os
import json
import logging
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import psycopg2
from psycopg2 import pool
from psycopg2.extensions import register_adapter, AsIs
from psycopg2.extras import RealDictCursor
from neo4j import GraphDatabase
from neo4j.exceptions import Neo4jError
from openai import OpenAI

# ---------------------------
# Load env & config
# ---------------------------
load_dotenv()

PG_CONN = os.getenv("PG_CONN")  # e.g. postgresql://postgres:pw@localhost:5432/ragdb
NEO4J_URI = os.getenv("NEO4J_URI")  # e.g. neo4j://127.0.0.1:7687
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASS = os.getenv("NEO4J_PASS", "")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")  # set or leave blank for fallback
EMBED_DIM = int(os.getenv("EMBED_DIM", "1536"))
TOP_K = int(os.getenv("TOP_K", "50"))
RETURN_TOP = int(os.getenv("RETURN_TOP", "10"))
NEO4J_MAX_EXTRAS = int(os.getenv("NEO4J_MAX_EXTRAS", "20"))

# ---------------------------
# Logging
# ---------------------------
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("rag_retriever")

# ---------------------------
# OpenAI client (new API)
# ---------------------------
if OPENAI_API_KEY:
    client = OpenAI(api_key=OPENAI_API_KEY)
    logger.info("OpenAI client initialized.")
else:
    client = None
    logger.warning("OPENAI_API_KEY not set — using deterministic fallback embeddings (not semantic).")

# ---------------------------
# pgvector adapter for Python lists -> Postgres vector literal
# ---------------------------
def adapt_list_to_vector(lst):
    """Convert Python list to Postgres vector literal, e.g. '[0.1,0.2]'::vector"""
    # ensure numeric formatting (floats)
    vec_text = "[" + ",".join(map(lambda x: repr(float(x)), lst)) + "]"
    return AsIs(f"'{vec_text}'::vector")

register_adapter(list, adapt_list_to_vector)

# ---------------------------
# Postgres connection pool
# ---------------------------
if not PG_CONN:
    logger.error("PG_CONN is not configured in .env")
    raise RuntimeError("PG_CONN required")

try:
    pg_pool = pool.ThreadedConnectionPool(1, 8, dsn=PG_CONN)
    logger.info("Postgres connection pool created.")
except Exception as e:
    logger.exception("Failed to create Postgres pool.")
    raise

# ---------------------------
# Neo4j driver (optional)
# ---------------------------
neo_driver: Optional[GraphDatabase] = None
if NEO4J_URI and NEO4J_USER:
    try:
        neo_driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASS))
        logger.info("Neo4j driver initialized.")
    except Exception:
        logger.exception("Neo4j init failed — proceeding without Neo4j expansion.")
        neo_driver = None
else:
    logger.info("Neo4j not configured — graph expansion disabled.")

# ---------------------------
# Helpers
# ---------------------------
def embed_text(text: str) -> List[float]:
    """Return embedding vector (EMBED_DIM). Use OpenAI client if present."""
    text = text or ""
    if client:
        try:
            resp = client.embeddings.create(model="text-embedding-3-small", input=text)
            emb = resp.data[0].embedding
            if len(emb) != EMBED_DIM:
                logger.warning("Embedding dim mismatch: expected %d got %d", EMBED_DIM, len(emb))
            return emb
        except Exception as e:
            logger.exception("OpenAI embedding call failed.")
            raise HTTPException(status_code=503, detail="Embedding generation failed")
    # fallback deterministic vector (NOT recommended for production)
    logger.warning("Using fallback deterministic embedding — replace with real OpenAI key for semantic results.")
    s = sum(bytearray(text.encode("utf-8")))
    return [float(((s + i * 131) % 1000) / 1000.0) for i in range(EMBED_DIM)]

def semantic_search_pgvector(qvec: List[float], top_k: int = TOP_K) -> List[Dict[str, Any]]:
    """
    Query rag_embeddings table (assumes schema includes entity_type, entity_name, description_text, metadata, embedding)
    Uses L2 operator '<->' (vector <-> vector). The python list will be adapted to vector by our adapter.
    """
    conn = None
    try:
        conn = pg_pool.getconn()
        cur = conn.cursor(cursor_factory=RealDictCursor)
        sql = """
            SELECT entity_type, entity_name, description_text, metadata,
                   embedding <-> %s AS distance
            FROM rag_embeddings
            ORDER BY embedding <-> %s
            LIMIT %s;
        """
        # We pass qvec twice: once for distance column, once for order key
        cur.execute(sql, (qvec, qvec, top_k))
        rows = cur.fetchall()
        cur.close()
        results = []
        for r in rows:
            results.append({
                "entity_type": r["entity_type"],
                "entity_name": r["entity_name"],
                "description": r.get("description_text"),
                "metadata": r.get("metadata") or {},
                "distance": float(r.get("distance", 0.0))
            })
        return results
    except Exception:
        logger.exception("pgvector semantic search failed.")
        raise HTTPException(status_code=500, detail="Semantic search failed")
    finally:
        if conn:
            pg_pool.putconn(conn)

def extract_tables_from_docs(docs: List[Dict[str, Any]]) -> List[str]:
    """
    Extract candidate table names from embedding docs.
    Handles entity_type == table, column (table.col), foreign_key metadata, etc.
    Keeps first-seen order and dedupes.
    """
    seen = set()
    out = []
    for d in docs:
        et = (d.get("entity_type") or "").lower()
        name = d.get("entity_name") or ""
        meta = d.get("metadata") or {}
        candidate = None
        if et == "table":
            candidate = name
        elif et == "column":
            if "." in name:
                candidate = name.split(".", 1)[0]
            else:
                candidate = meta.get("table")
        elif et in ("foreign_key", "fk"):
            if meta.get("source_table"):
                candidate = meta.get("source_table")
            elif meta.get("target_table"):
                candidate = meta.get("target_table")
        else:
            # try to find table in metadata
            candidate = meta.get("table") or meta.get("source_table") or meta.get("target_table")
        if candidate:
            candidate = candidate.strip()
            if candidate and candidate not in seen:
                seen.add(candidate)
                out.append(candidate)
    return out

def neo4j_expand_tables(tables: List[str], max_extras: int = NEO4J_MAX_EXTRAS) -> List[str]:
    """
    For each table provided, find neighbor tables via FK relationships in Neo4j.
    Returns list of extra table names (unique, not repeating input).
    """
    if not neo_driver:
        return []
    extras = []
    seen = set(tables)
    try:
        with neo_driver.session() as session:
            for t in tables:
                cypher = (
                    "MATCH (tab:Table {name:$t})-[:HAS_COLUMN]->(:Column)-[:FK_TO]->(c2:Column)<-[:HAS_COLUMN]-(other:Table) "
                    "RETURN DISTINCT other.name AS name LIMIT $limit"
                )
                res = session.run(cypher, {"t": t, "limit": max_extras})
                for rec in res:
                    name = rec.get("name")
                    if name and name not in seen:
                        extras.append(name)
                        seen.add(name)
    except Neo4jError:
        logger.exception("Neo4j query failed during expansion.")
    except Exception:
        logger.exception("Unexpected error during Neo4j expansion.")
    return extras

# ---------------------------
# FastAPI app
# ---------------------------
app = FastAPI(title="RAG Retriever (tables only)", version="1.0")

class QueryIn(BaseModel):
    question: str
    expand_with_graph: Optional[bool] = False

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/retrieve_tables")
def retrieve_tables(payload: QueryIn):
    q = (payload.question or "").strip()
    if not q:
        raise HTTPException(status_code=400, detail="question is required")

    # 1) embed query
    try:
        qvec = embed_text(q)
    except HTTPException:
        raise
    except Exception:
        logger.exception("Embedding generation unexpected error.")
        raise HTTPException(status_code=500, detail="Embedding generation failed")

    # 2) pgvector semantic search
    try:
        docs = semantic_search_pgvector(qvec, TOP_K)
    except HTTPException:
        raise
    except Exception:
        logger.exception("Semantic search failed unexpectedly.")
        raise HTTPException(status_code=500, detail="Semantic search failed")

    # 3) extract tables
    candidate_tables = extract_tables_from_docs(docs)

    # 4) optional: expand via Neo4j
    if payload.expand_with_graph and candidate_tables:
        try:
            extras = neo4j_expand_tables(candidate_tables)
            for e in extras:
                if e not in candidate_tables:
                    candidate_tables.append(e)
        except Exception:
            logger.exception("Graph expansion failed; continuing without expansion.")

    # 5) finalize & return only table names (deduped, limited)
    final_tables = candidate_tables[:RETURN_TOP]
    return {"tables": final_tables, "count": len(final_tables)}

@app.on_event("shutdown")
def shutdown():
    try:
        if neo_driver:
            neo_driver.close()
        if pg_pool:
            pg_pool.closeall()
    except Exception:
        pass
"""
RAG Retriever (synchronous)

- Uses OpenAI new client for embeddings (OpenAI v1+)
- Uses psycopg2 + pgvector for semantic search
- Uses neo4j driver for graph expansion (optional)
- Returns only table names (deduped, ordered)

Run:
  pip install fastapi uvicorn psycopg2-binary python-dotenv openai neo4j
  uvicorn rag_retriever:app --host 0.0.0.0 --port 8000
"""

import os
import json
import logging
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import psycopg2
from psycopg2 import pool
from psycopg2.extensions import register_adapter, AsIs
from psycopg2.extras import RealDictCursor
from neo4j import GraphDatabase
from neo4j.exceptions import Neo4jError
from openai import OpenAI

# ---------------------------
# Load env & config
# ---------------------------
load_dotenv()

PG_CONN = os.getenv("PG_CONN")  # e.g. postgresql://postgres:pw@localhost:5432/ragdb
NEO4J_URI = os.getenv("NEO4J_URI")  # e.g. neo4j://127.0.0.1:7687
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASS = os.getenv("NEO4J_PASS", "")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")  # set or leave blank for fallback
EMBED_DIM = int(os.getenv("EMBED_DIM", "1536"))
TOP_K = int(os.getenv("TOP_K", "50"))
RETURN_TOP = int(os.getenv("RETURN_TOP", "5"))
NEO4J_MAX_EXTRAS = int(os.getenv("NEO4J_MAX_EXTRAS", "20"))

# ---------------------------
# Logging
# ---------------------------
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("rag_retriever")

# ---------------------------
# OpenAI client (new API)
# ---------------------------
if OPENAI_API_KEY:
    client = OpenAI(api_key=OPENAI_API_KEY)
    logger.info("OpenAI client initialized.")
else:
    client = None
    logger.warning("OPENAI_API_KEY not set — using deterministic fallback embeddings (not semantic).")

# ---------------------------
# pgvector adapter for Python lists -> Postgres vector literal
# ---------------------------
def adapt_list_to_vector(lst):
    """Convert Python list to Postgres vector literal, e.g. '[0.1,0.2]'::vector"""
    # ensure numeric formatting (floats)
    vec_text = "[" + ",".join(map(lambda x: repr(float(x)), lst)) + "]"
    return AsIs(f"'{vec_text}'::vector")

register_adapter(list, adapt_list_to_vector)

# ---------------------------
# Postgres connection pool
# ---------------------------
if not PG_CONN:
    logger.error("PG_CONN is not configured in .env")
    raise RuntimeError("PG_CONN required")

try:
    pg_pool = pool.ThreadedConnectionPool(1, 8, dsn=PG_CONN)
    logger.info("Postgres connection pool created.")
except Exception as e:
    logger.exception("Failed to create Postgres pool.")
    raise

# ---------------------------
# Neo4j driver (optional)
# ---------------------------
neo_driver: Optional[GraphDatabase] = None
if NEO4J_URI and NEO4J_USER:
    try:
        neo_driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASS))
        logger.info("Neo4j driver initialized.")
    except Exception:
        logger.exception("Neo4j init failed — proceeding without Neo4j expansion.")
        neo_driver = None
else:
    logger.info("Neo4j not configured — graph expansion disabled.")

# ---------------------------
# Helpers
# ---------------------------
def embed_text(text: str) -> List[float]:
    """Return embedding vector (EMBED_DIM). Use OpenAI client if present."""
    text = text or ""
    if client:
        try:
            resp = client.embeddings.create(model="text-embedding-3-small", input=text)
            emb = resp.data[0].embedding
            if len(emb) != EMBED_DIM:
                logger.warning("Embedding dim mismatch: expected %d got %d", EMBED_DIM, len(emb))
            return emb
        except Exception as e:
            logger.exception("OpenAI embedding call failed.")
            raise HTTPException(status_code=503, detail="Embedding generation failed")
    # fallback deterministic vector (NOT recommended for production)
    logger.warning("Using fallback deterministic embedding — replace with real OpenAI key for semantic results.")
    s = sum(bytearray(text.encode("utf-8")))
    return [float(((s + i * 131) % 1000) / 1000.0) for i in range(EMBED_DIM)]

def semantic_search_pgvector(qvec: List[float], top_k: int = TOP_K) -> List[Dict[str, Any]]:
    """
    Query rag_embeddings table (assumes schema includes entity_type, entity_name, description_text, metadata, embedding)
    Uses L2 operator '<->' (vector <-> vector). The python list will be adapted to vector by our adapter.
    """
    conn = None
    try:
        conn = pg_pool.getconn()
        cur = conn.cursor(cursor_factory=RealDictCursor)
        sql = """
            SELECT entity_type, entity_name, description_text, metadata,
                   embedding <-> %s AS distance
            FROM rag_embeddings
            ORDER BY embedding <-> %s
            LIMIT %s;
        """
        # We pass qvec twice: once for distance column, once for order key
        cur.execute(sql, (qvec, qvec, top_k))
        rows = cur.fetchall()
        cur.close()
        results = []
        for r in rows:
            results.append({
                "entity_type": r["entity_type"],
                "entity_name": r["entity_name"],
                "description": r.get("description_text"),
                "metadata": r.get("metadata") or {},
                "distance": float(r.get("distance", 0.0))
            })
        return results
    except Exception:
        logger.exception("pgvector semantic search failed.")
        raise HTTPException(status_code=500, detail="Semantic search failed")
    finally:
        if conn:
            pg_pool.putconn(conn)

def extract_tables_from_docs(docs: List[Dict[str, Any]]) -> List[str]:
    """
    Extract candidate table names from embedding docs.
    Handles entity_type == table, column (table.col), foreign_key metadata, etc.
    Keeps first-seen order and dedupes.
    """
    seen = set()
    out = []
    for d in docs:
        et = (d.get("entity_type") or "").lower()
        name = d.get("entity_name") or ""
        meta = d.get("metadata") or {}
        candidate = None
        if et == "table":
            candidate = name
        elif et == "column":
            if "." in name:
                candidate = name.split(".", 1)[0]
            else:
                candidate = meta.get("table")
        elif et in ("foreign_key", "fk"):
            if meta.get("source_table"):
                candidate = meta.get("source_table")
            elif meta.get("target_table"):
                candidate = meta.get("target_table")
        else:
            # try to find table in metadata
            candidate = meta.get("table") or meta.get("source_table") or meta.get("target_table")
        if candidate:
            candidate = candidate.strip()
            if candidate and candidate not in seen:
                seen.add(candidate)
                out.append(candidate)
    return out

def neo4j_expand_tables(tables: List[str], max_extras: int = NEO4J_MAX_EXTRAS) -> List[str]:
    """
    For each table provided, find neighbor tables via FK relationships in Neo4j.
    Returns list of extra table names (unique, not repeating input).
    """
    if not neo_driver:
        return []
    extras = []
    seen = set(tables)
    try:
        with neo_driver.session() as session:
            for t in tables:
                cypher = (
                    "MATCH (tab:Table {name:$t})-[:HAS_COLUMN]->(:Column)-[:FK_TO]->(c2:Column)<-[:HAS_COLUMN]-(other:Table) "
                    "RETURN DISTINCT other.name AS name LIMIT $limit"
                )
                res = session.run(cypher, {"t": t, "limit": max_extras})
                for rec in res:
                    name = rec.get("name")
                    if name and name not in seen:
                        extras.append(name)
                        seen.add(name)
    except Neo4jError:
        logger.exception("Neo4j query failed during expansion.")
    except Exception:
        logger.exception("Unexpected error during Neo4j expansion.")
    return extras

# ---------------------------
# FastAPI app
# ---------------------------
app = FastAPI(title="RAG Retriever (tables only)", version="1.0")

class QueryIn(BaseModel):
    question: str
    expand_with_graph: Optional[bool] = False

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/retrieve_tables")
def retrieve_tables(payload: QueryIn):
    q = (payload.question or "").strip()
    if not q:
        raise HTTPException(status_code=400, detail="question is required")

    # 1) embed query
    try:
        qvec = embed_text(q)
    except HTTPException:
        raise
    except Exception:
        logger.exception("Embedding generation unexpected error.")
        raise HTTPException(status_code=500, detail="Embedding generation failed")

    # 2) pgvector semantic search
    try:
        docs = semantic_search_pgvector(qvec, TOP_K)
    except HTTPException:
        raise
    except Exception:
        logger.exception("Semantic search failed unexpectedly.")
        raise HTTPException(status_code=500, detail="Semantic search failed")

    # 3) extract tables
    candidate_tables = extract_tables_from_docs(docs)

    # 4) optional: expand via Neo4j
    if payload.expand_with_graph and candidate_tables:
        try:
            extras = neo4j_expand_tables(candidate_tables)
            for e in extras:
                if e not in candidate_tables:
                    candidate_tables.append(e)
        except Exception:
            logger.exception("Graph expansion failed; continuing without expansion.")

    # 5) finalize & return only table names (deduped, limited)
    final_tables = candidate_tables[:RETURN_TOP]
    return {"tables": final_tables, "count": len(final_tables)}

@app.on_event("shutdown")
def shutdown():
    try:
        if neo_driver:
            neo_driver.close()
        if pg_pool:
            pg_pool.closeall()
    except Exception:
        pass