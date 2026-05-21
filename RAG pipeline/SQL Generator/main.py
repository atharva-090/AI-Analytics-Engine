"""
NL-to-SQL Entity Resolver Service
Run with: uvicorn main:app --reload --port 8000

Install dependencies:
pip install fastapi uvicorn rapidfuzz sentence-transformers numpy pydantic
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from rapidfuzz import fuzz, process
import json
import numpy as np
from sentence_transformers import SentenceTransformer
import logging

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Entity Resolver API")

# CORS middleware for n8n
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variables
schema_index = None
embedding_model = None
entity_embeddings = None
metric_embeddings = None

# Pydantic models
class SchemaTable(BaseModel):
    table_name: str
    columns: List[Dict[str, Any]]
    primary_keys: List[str]
    foreign_keys: List[Dict[str, Any]]

class SchemaInput(BaseModel):
    tables: List[SchemaTable]

class EntityResolutionRequest(BaseModel):
    ast: Dict[str, Any]
    top_k: int = 3

class EntityResolutionResponse(BaseModel):
    resolved_ast: Dict[str, Any]
    resolution_details: Dict[str, Any]
    confidence_scores: Dict[str, float]


class SchemaIndexer:
    """Indexes database schema for fast entity resolution"""
    
    def __init__(self, schema_data: Dict):
        self.schema = schema_data
        self.tables = {}
        self.columns = {}
        self.metrics = {}
        self.aliases = {}
        self.relationships = []
        
        self._build_index()
    
    def _build_index(self):
        """Build searchable index from schema"""
        for table_info in self.schema['tables']:
            table_name = table_info['table_name']
            
            # Index table
            self.tables[table_name] = {
                'columns': {},
                'primary_keys': table_info.get('primary_keys', []),
                'foreign_keys': table_info.get('foreign_keys', [])
            }
            
            # Index columns
            for col in table_info['columns']:
                col_name = col['name']
                self.columns[f"{table_name}.{col_name}"] = {
                    'table': table_name,
                    'column': col_name,
                    'type': col['type'],
                    'nullable': col.get('nullable', True)
                }
                
                self.tables[table_name]['columns'][col_name] = col
                
                # Identify potential metrics (numeric columns)
                if col['type'] in ['numeric', 'integer', 'bigint', 'real', 'double precision']:
                    self.metrics[f"{table_name}.{col_name}"] = {
                        'table': table_name,
                        'column': col_name,
                        'type': col['type']
                    }
            
            # Index relationships
            for fk in table_info.get('foreign_keys', []):
                self.relationships.append({
                    'from_table': table_name,
                    'from_column': fk['source_column'],
                    'to_table': fk['target_table'],
                    'to_column': fk['target_column']
                })
        
        logger.info(f"Indexed {len(self.tables)} tables, {len(self.columns)} columns, {len(self.metrics)} metrics")
    
    def get_all_table_names(self) -> List[str]:
        return list(self.tables.keys())
    
    def get_all_column_names(self) -> List[str]:
        return list(self.columns.keys())
    
    def get_all_metric_names(self) -> List[str]:
        return list(self.metrics.keys())
    
    def get_table_info(self, table_name: str) -> Optional[Dict]:
        return self.tables.get(table_name)
    
    def find_join_path(self, table1: str, table2: str) -> Optional[Dict]:
        """Find how to join two tables"""
        for rel in self.relationships:
            if (rel['from_table'] == table1 and rel['to_table'] == table2):
                return rel
            elif (rel['from_table'] == table2 and rel['to_table'] == table1):
                return {
                    'from_table': rel['to_table'],
                    'from_column': rel['to_column'],
                    'to_table': rel['from_table'],
                    'to_column': rel['from_column']
                }
        return None


class EntityResolver:
    """Resolves natural language entities to database schema"""
    
    def __init__(self, indexer: SchemaIndexer, model: SentenceTransformer):
        self.indexer = indexer
        self.model = model
        self.table_embeddings = None
        self.column_embeddings = None
        self.metric_embeddings = None
        self._precompute_embeddings()
    
    def _precompute_embeddings(self):
        """Precompute embeddings for all schema entities"""
        logger.info("Precomputing embeddings...")
        
        # Table embeddings
        table_names = self.indexer.get_all_table_names()
        self.table_embeddings = {
            name: self.model.encode(name.replace('_', ' '))
            for name in table_names
        }
        
        # Column embeddings
        column_names = self.indexer.get_all_column_names()
        self.column_embeddings = {
            name: self.model.encode(name.split('.')[-1].replace('_', ' '))
            for name in column_names
        }
        
        # Metric embeddings
        metric_names = self.indexer.get_all_metric_names()
        self.metric_embeddings = {
            name: self.model.encode(name.split('.')[-1].replace('_', ' '))
            for name in metric_names
        }
        
        logger.info("Embeddings precomputed!")
    
    def resolve_entity(self, entity_name: str, top_k: int = 3) -> List[Dict]:
        """Resolve entity name to table using fuzzy + semantic matching"""
        
        # Fuzzy matching
        fuzzy_matches = process.extract(
            entity_name,
            self.indexer.get_all_table_names(),
            scorer=fuzz.ratio,
            limit=top_k
        )
        
        # Semantic matching
        entity_emb = self.model.encode(entity_name.replace('_', ' '))
        semantic_scores = {}
        
        for table_name, table_emb in self.table_embeddings.items():
            similarity = np.dot(entity_emb, table_emb) / (
                np.linalg.norm(entity_emb) * np.linalg.norm(table_emb)
            )
            semantic_scores[table_name] = float(similarity)
        
        # Combine scores
        combined_results = []
        for table_name, fuzzy_score, _ in fuzzy_matches:
            semantic_score = semantic_scores.get(table_name, 0)
            combined_score = (fuzzy_score / 100 * 0.6) + (semantic_score * 0.4)  # Weighted average
            
            combined_results.append({
                'table': table_name,
                'fuzzy_score': fuzzy_score,
                'semantic_score': semantic_score * 100,
                'combined_score': combined_score * 100,
                'confidence': 'high' if combined_score > 0.75 else 'medium' if combined_score > 0.5 else 'low'
            })
        
        return sorted(combined_results, key=lambda x: x['combined_score'], reverse=True)[:top_k]
    
    def resolve_metric(self, metric_name: str, table_context: Optional[str] = None, top_k: int = 3) -> List[Dict]:
        """Resolve metric name to column"""
        
        # Filter by table context if provided
        search_space = self.indexer.get_all_metric_names()
        if table_context:
            search_space = [m for m in search_space if m.startswith(f"{table_context}.")]
        
        if not search_space:
            search_space = self.indexer.get_all_metric_names()
        
        # Fuzzy matching
        fuzzy_matches = process.extract(
            metric_name,
            search_space,
            scorer=fuzz.ratio,
            limit=top_k
        )
        
        # Semantic matching
        metric_emb = self.model.encode(metric_name.replace('_', ' '))
        semantic_scores = {}
        
        for metric_full_name in search_space:
            metric_embedding = self.metric_embeddings.get(metric_full_name)
            if metric_embedding is not None:
                similarity = np.dot(metric_emb, metric_embedding) / (
                    np.linalg.norm(metric_emb) * np.linalg.norm(metric_embedding)
                )
                semantic_scores[metric_full_name] = float(similarity)
        
        # Combine scores
        combined_results = []
        for metric_full_name, fuzzy_score, _ in fuzzy_matches:
            semantic_score = semantic_scores.get(metric_full_name, 0)
            combined_score = (fuzzy_score / 100 * 0.6) + (semantic_score * 0.4)
            
            table, column = metric_full_name.split('.')
            combined_results.append({
                'table': table,
                'column': column,
                'full_name': metric_full_name,
                'fuzzy_score': fuzzy_score,
                'semantic_score': semantic_score * 100,
                'combined_score': combined_score * 100,
                'confidence': 'high' if combined_score > 0.75 else 'medium' if combined_score > 0.5 else 'low'
            })
        
        return sorted(combined_results, key=lambda x: x['combined_score'], reverse=True)[:top_k]


# API Endpoints

@app.post("/initialize-schema")
async def initialize_schema(schema_input: SchemaInput):
    """Initialize the schema index (call this once at startup)"""
    global schema_index, embedding_model, entity_embeddings
    
    try:
        # Convert to dict format
        schema_dict = {
            'tables': [table.dict() for table in schema_input.tables]
        }
        
        # Initialize indexer
        schema_index = SchemaIndexer(schema_dict)
        
        # Initialize embedding model (first time might download model)
        if embedding_model is None:
            logger.info("Loading embedding model...")
            embedding_model = SentenceTransformer('all-MiniLM-L6-v2')
        
        # Initialize resolver
        entity_resolver = EntityResolver(schema_index, embedding_model)
        
        # Store globally
        globals()['entity_resolver'] = entity_resolver
        
        return {
            "status": "success",
            "message": "Schema initialized successfully",
            "stats": {
                "tables": len(schema_index.tables),
                "columns": len(schema_index.columns),
                "metrics": len(schema_index.metrics),
                "relationships": len(schema_index.relationships)
            }
        }
    except Exception as e:
        logger.error(f"Error initializing schema: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/resolve-entities", response_model=EntityResolutionResponse)
async def resolve_entities(request: EntityResolutionRequest):
    """Resolve entities in the AST to actual database schema"""
    
    if schema_index is None:
        raise HTTPException(status_code=400, detail="Schema not initialized. Call /initialize-schema first")
    
    try:
        resolver = globals().get('entity_resolver')
        ast = request.ast.copy()
        resolution_details = {}
        confidence_scores = {}
        
        # Resolve main entity (table)
        if 'entity' in ast:
            entity_results = resolver.resolve_entity(ast['entity'], top_k=request.top_k)
            resolution_details['entity'] = entity_results
            
            if entity_results:
                best_match = entity_results[0]
                ast['resolved_entity'] = {
                    'table': best_match['table'],
                    'confidence': best_match['combined_score']
                }
                confidence_scores['entity'] = best_match['combined_score']
        
        # Resolve metrics
        if 'metrics' in ast and ast['metrics']:
            resolved_metrics = []
            table_context = ast.get('resolved_entity', {}).get('table')
            
            for metric in ast['metrics']:
                metric_results = resolver.resolve_metric(metric, table_context, top_k=request.top_k)
                resolution_details[f'metric_{metric}'] = metric_results
                
                if metric_results:
                    best_match = metric_results[0]
                    resolved_metrics.append({
                        'original': metric,
                        'table': best_match['table'],
                        'column': best_match['column'],
                        'confidence': best_match['combined_score']
                    })
                    confidence_scores[f'metric_{metric}'] = best_match['combined_score']
            
            ast['resolved_metrics'] = resolved_metrics
        
        # Resolve sort.by if present
        if 'sort' in ast and 'by' in ast['sort']:
            sort_by = ast['sort']['by']
            table_context = ast.get('resolved_entity', {}).get('table')
            sort_results = resolver.resolve_metric(sort_by, table_context, top_k=request.top_k)
            resolution_details[f'sort_by_{sort_by}'] = sort_results
            
            if sort_results:
                best_match = sort_results[0]
                ast['sort']['resolved_by'] = {
                    'table': best_match['table'],
                    'column': best_match['column'],
                    'confidence': best_match['combined_score']
                }
                confidence_scores[f'sort_by'] = best_match['combined_score']
        
        return EntityResolutionResponse(
            resolved_ast=ast,
            resolution_details=resolution_details,
            confidence_scores=confidence_scores
        )
        
    except Exception as e:
        logger.error(f"Error resolving entities: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "schema_initialized": schema_index is not None,
        "model_loaded": embedding_model is not None
    }


@app.get("/schema-stats")
async def get_schema_stats():
    """Get schema statistics"""
    if schema_index is None:
        raise HTTPException(status_code=400, detail="Schema not initialized")
    
    return {
        "tables": len(schema_index.tables),
        "columns": len(schema_index.columns),
        "metrics": len(schema_index.metrics),
        "relationships": len(schema_index.relationships),
        "table_names": schema_index.get_all_table_names()
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)