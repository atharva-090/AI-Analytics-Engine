import os
import psycopg2
from neo4j import GraphDatabase
from dotenv import load_dotenv

load_dotenv()

SOURCE_DB_URL = os.getenv("SOURCE_DB_URL")  # retail_analytics
NEO4J_URI = os.getenv("NEO4J_URI")
NEO4J_USER = os.getenv("NEO4J_USER")
NEO4J_PASS = os.getenv("NEO4J_PASS")

# -------------------------
# Connect to Postgres
# -------------------------
pg_conn = psycopg2.connect(SOURCE_DB_URL)
pg_cur = pg_conn.cursor()

# -------------------------
# Connect to Neo4j
# -------------------------
driver = GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASS))


def run_neo4j(query, params=None):
    with driver.session() as session:
        session.run(query, params or {})


# -------------------------
# Clear existing graph
# -------------------------
run_neo4j("MATCH (n) DETACH DELETE n")
print("Cleared old Neo4j graph ✔")

# -------------------------
# Load tables
# -------------------------
pg_cur.execute("""
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
""")
tables = [row[0] for row in pg_cur.fetchall()]

print(f"Found {len(tables)} tables")

for table in tables:
    run_neo4j(
        "CREATE (:Table {name:$name})",
        {"name": table}
    )

print("Created Table nodes ✔")

# -------------------------
# Load columns
# -------------------------
pg_cur.execute("""
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
""")
columns = pg_cur.fetchall()

for table, column, dtype in columns:
    run_neo4j("""
        MATCH (t:Table {name:$table})
        CREATE (c:Column {name:$column, type:$dtype})
        CREATE (t)-[:HAS_COLUMN]->(c)
    """, {"table": table, "column": column, "dtype": dtype})

print("Created Column nodes and HAS_COLUMN relationships ✔")

# -------------------------
# Primary keys
# -------------------------
pg_cur.execute("""
    SELECT kcu.table_name, kcu.column_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
    WHERE tc.constraint_type = 'PRIMARY KEY'
""")
pks = pg_cur.fetchall()

for table, column in pks:
    run_neo4j("""
        MATCH (t:Table {name:$table})-[:HAS_COLUMN]->(c:Column {name:$column})
        SET c.is_primary_key = true
    """, {"table": table, "column": column})

print("Set primary keys ✔")

# -------------------------
# Foreign keys
# -------------------------
pg_cur.execute("""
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
    WHERE tc.constraint_type = 'FOREIGN KEY'
""")
fks = pg_cur.fetchall()

for src_table, src_col, tgt_table, tgt_col in fks:
    run_neo4j("""
        MATCH (src_t:Table {name:$src_table})-[:HAS_COLUMN]->(src_c:Column {name:$src_col})
        MATCH (tgt_t:Table {name:$tgt_table})-[:HAS_COLUMN]->(tgt_c:Column {name:$tgt_col})
        CREATE (src_c)-[:FK_TO]->(tgt_c)
    """, {"src_table": src_table, "src_col": src_col, "tgt_table": tgt_table, "tgt_col": tgt_col})

print("Created foreign key relationships ✔")
print("\n🎉 Neo4j schema graph sync complete!")
