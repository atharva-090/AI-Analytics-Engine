import { Pool } from 'pg';
import type { TableConfig, SemanticSchema, TableSchema, ColumnSchema, Relationship } from './types';

/**
 * Fetches semantic schema from PostgreSQL for whitelisted tables
 */
export async function fetchSemanticSchema(
  pool: Pool,
  tableConfigs: TableConfig[]
): Promise<SemanticSchema> {
  const tableNames = tableConfigs.map((t) => t.name);
  const configMap = new Map(tableConfigs.map((t) => [t.name, t]));

  // Fetch column information
  const columnsQuery = `
    SELECT 
      c.table_name,
      c.column_name,
      c.data_type,
      c.is_nullable,
      c.column_default,
      tc.constraint_type
    FROM information_schema.columns c
    LEFT JOIN information_schema.key_column_usage kcu 
      ON c.table_name = kcu.table_name 
      AND c.column_name = kcu.column_name
      AND c.table_schema = kcu.table_schema
    LEFT JOIN information_schema.table_constraints tc 
      ON kcu.constraint_name = tc.constraint_name
      AND kcu.table_schema = tc.table_schema
    WHERE c.table_schema = 'public'
      AND c.table_name = ANY($1)
    ORDER BY c.table_name, c.ordinal_position
  `;

  const columnsResult = await pool.query(columnsQuery, [tableNames]);

  // Fetch foreign key relationships
  const fkQuery = `
    SELECT
      tc.table_name AS from_table,
      kcu.column_name AS from_column,
      ccu.table_name AS to_table,
      ccu.column_name AS to_column,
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
      AND tc.table_name = ANY($1)
  `;

  const fkResult = await pool.query(fkQuery, [tableNames]);

  // Build foreign key lookup
  const fkMap = new Map<string, { table: string; column: string }>();
  for (const row of fkResult.rows) {
    fkMap.set(`${row.from_table}.${row.from_column}`, {
      table: row.to_table,
      column: row.to_column,
    });
  }

  // Build tables
  const tablesMap = new Map<string, TableSchema>();

  for (const row of columnsResult.rows) {
    const tableName = row.table_name;
    const config = configMap.get(tableName);
    const columnConfig = config?.columns?.find((c) => c.name === row.column_name);

    if (!tablesMap.has(tableName)) {
      tablesMap.set(tableName, {
        name: tableName,
        description: config?.description || '',
        columns: [],
      });
    }

    const table = tablesMap.get(tableName)!;
    const fkRef = fkMap.get(`${tableName}.${row.column_name}`);

    const column: ColumnSchema = {
      name: row.column_name,
      type: row.data_type,
      isPrimaryKey: row.constraint_type === 'PRIMARY KEY',
      isForeignKey: !!fkRef,
      isNullable: row.is_nullable === 'YES',
      description: columnConfig?.description || '',
      ...(fkRef && { references: fkRef }),
    };

    table.columns.push(column);
  }

  // Build relationships
  const relationships: Relationship[] = fkResult.rows.map((row) => ({
    name: row.constraint_name,
    from: { table: row.from_table, column: row.from_column },
    to: { table: row.to_table, column: row.to_column },
    type: 'many-to-one' as const,
    description: `${row.from_table}.${row.from_column} references ${row.to_table}.${row.to_column}`,
  }));

  return {
    dialect: 'postgresql',
    tables: Array.from(tablesMap.values()),
    relationships,
  };
}
