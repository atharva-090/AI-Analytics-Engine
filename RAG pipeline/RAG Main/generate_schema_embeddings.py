import os
import psycopg2
import openai
import json
from dotenv import load_dotenv

load_dotenv()

SOURCE_DB_URL = os.getenv("SOURCE_DB_URL")     # retail_test
PG_CONN = os.getenv("PG_CONN")                 # ragdb
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

openai.api_key = OPENAI_API_KEY

# --------------------------
# Connect to both DBs
# --------------------------
src_conn = psycopg2.connect(SOURCE_DB_URL)
src_cur = src_conn.cursor()

rag_conn = psycopg2.connect(PG_CONN)
rag_cur = rag_conn.cursor()

# --------------------------
# Embedding helper
# --------------------------
def embed(text: str):
    response = openai.embeddings.create(
        model="text-embedding-3-small",
        input=text
    )
    return response.data[0].embedding

def insert_embedding(entity_type, entity_name, description, metadata=None):
    rag_cur.execute("""
        INSERT INTO rag_embeddings (entity_type, entity_name, description_text, embedding, metadata)
        VALUES (%s, %s, %s, %s, %s)
    """, (
        entity_type,
        entity_name,
        description,
        embed(description),
        json.dumps(metadata or {})
    ))
    rag_conn.commit()
    print("Inserted:", entity_name)


# --------------------------
# 1. Extract all tables
# --------------------------
src_cur.execute("""
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
""")
tables = [row[0] for row in src_cur.fetchall()]

print(f"Found {len(tables)} tables")


# --------------------------
# 2. Insert table embeddings
# --------------------------
for table in tables:
    desc = f"Table '{table}' stores information related to {table.replace('_', ' ')}."
    insert_embedding(
        entity_type="table",
        entity_name=table,
        description=desc
    )


# --------------------------
# 3. Extract columns
# --------------------------
src_cur.execute("""
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
""")
columns = src_cur.fetchall()

print(f"Found {len(columns)} columns")


# --------------------------
# 4. Insert column embeddings
# --------------------------
for table, column, dtype in columns:
    desc = f"Column '{column}' in table '{table}' has data type {dtype}."
    insert_embedding(
        entity_type="column",
        entity_name=f"{table}.{column}",
        description=desc,
        metadata={"table": table, "column": column, "type": dtype}
    )


# --------------------------
# 5. Extract primary keys
# --------------------------
src_cur.execute("""
    SELECT
        kcu.table_name,
        kcu.column_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
    WHERE tc.constraint_type = 'PRIMARY KEY';
""")
pks = src_cur.fetchall()

print(f"Found {len(pks)} primary keys")


# --------------------------
# 6. Insert PK embeddings
# --------------------------
for table, column in pks:
    desc = f"Primary key on table '{table}' is column '{column}'."
    insert_embedding(
        entity_type="primary_key",
        entity_name=f"{table}.{column}",
        description=desc,
        metadata={"table": table, "column": column}
    )


# --------------------------
# 7. Extract foreign keys
# --------------------------
src_cur.execute("""
    SELECT
        tc.table_name AS source_table,
        kcu.column_name AS source_column,
        ccu.table_name AS target_table,
        ccu.column_name AS target_column
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage ccu
        ON ccu.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY';
""")
fks = src_cur.fetchall()

print(f"Found {len(fks)} foreign keys")


# --------------------------
# 8. Insert FK embeddings
# --------------------------
for src_table, src_col, tgt_table, tgt_col in fks:
    desc = (
        f"Foreign key: column '{src_col}' in table '{src_table}' "
        f"references column '{tgt_col}' in table '{tgt_table}'."
    )
    insert_embedding(
        entity_type="foreign_key",
        entity_name=f"{src_table}.{src_col} -> {tgt_table}.{tgt_col}",
        description=desc,
        metadata={
            "source_table": src_table,
            "source_column": src_col,
            "target_table": tgt_table,
            "target_column": tgt_col
        }
    )


print("\n🎉 ALL embeddings generated successfully!")
