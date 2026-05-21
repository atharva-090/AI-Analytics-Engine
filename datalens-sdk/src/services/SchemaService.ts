/**
 * SchemaService - Fetches and builds semantic schema from PostgreSQL metadata
 */

import { Pool, PoolConfig } from 'pg';
import type {
  SemanticSchema,
  TableSchema,
  ColumnSchema,
  Relationship,
  TableConfig,
  DataLensConfig,
} from '../types';

export class DatabaseConnectionError extends Error {
  constructor(message: string) {
    super(`DataLens initialization failed: Could not connect to database - ${message}`);
    this.name = 'DatabaseConnectionError';
  }
}

/**
 * Raw column metadata from information_schema
 */
interface RawColumnMetadata {
  table_name: string;
  column_name: string;
  data_type: string;
  is_nullable: string;
  column_default: string | null;
  udt_name: string;
}

/**
 * Raw constraint metadata from information_schema
 */
interface RawConstraintMetadata {
  table_name: string;
  column_name: string;
  constraint_type: string;
}

/**
 * Raw foreign key metadata from pg_constraint
 */
interface RawForeignKeyMetadata {
  constraint_name: string;
  table_name: string;
  column_name: string;
  foreign_table_name: string;
  foreign_column_name: string;
}

/**
 * Raw enum values from pg_enum
 */
interface RawEnumValue {
  enum_name: string;
  enum_value: string;
}

/**
 * Creates a PostgreSQL connection pool from database config
 */
export function createDatabasePool(dbConfig: DataLensConfig['database']): Pool {
  const poolConfig: PoolConfig = {
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  };

  return new Pool(poolConfig);
}

/**
 * Fetches column metadata from information_schema for whitelisted tables
 */
export async function fetchColumnMetadata(
  pool: Pool,
  tableNames: string[]
): Promise<RawColumnMetadata[]> {
  if (tableNames.length === 0) {
    return [];
  }

  const query = `
    SELECT 
      table_name,
      column_name,
      data_type,
      is_nullable,
      column_default,
      udt_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = ANY($1)
    ORDER BY table_name, ordinal_position;
  `;

  const result = await pool.query<RawColumnMetadata>(query, [tableNames]);
  return result.rows;
}

/**
 * Fetches constraint metadata (primary keys) from information_schema
 */
export async function fetchConstraintMetadata(
  pool: Pool,
  tableNames: string[]
): Promise<RawConstraintMetadata[]> {
  if (tableNames.length === 0) {
    return [];
  }

  const query = `
    SELECT 
      tc.table_name,
      kcu.column_name,
      tc.constraint_type
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    WHERE tc.table_schema = 'public'
      AND tc.table_name = ANY($1)
      AND tc.constraint_type IN ('PRIMARY KEY', 'UNIQUE');
  `;

  const result = await pool.query<RawConstraintMetadata>(query, [tableNames]);
  return result.rows;
}

/**
 * Fetches foreign key metadata from pg_constraint
 */
export async function fetchForeignKeyMetadata(
  pool: Pool,
  tableNames: string[]
): Promise<RawForeignKeyMetadata[]> {
  if (tableNames.length === 0) {
    return [];
  }

  const query = `
    SELECT
      con.conname AS constraint_name,
      att.relname AS table_name,
      col.attname AS column_name,
      ref_att.relname AS foreign_table_name,
      ref_col.attname AS foreign_column_name
    FROM pg_constraint con
    JOIN pg_class att ON con.conrelid = att.oid
    JOIN pg_attribute col ON col.attrelid = con.conrelid AND col.attnum = ANY(con.conkey)
    JOIN pg_class ref_att ON con.confrelid = ref_att.oid
    JOIN pg_attribute ref_col ON ref_col.attrelid = con.confrelid AND ref_col.attnum = ANY(con.confkey)
    JOIN pg_namespace ns ON att.relnamespace = ns.oid
    WHERE con.contype = 'f'
      AND ns.nspname = 'public'
      AND att.relname = ANY($1);
  `;

  const result = await pool.query<RawForeignKeyMetadata>(query, [tableNames]);
  return result.rows;
}

/**
 * Fetches enum values for enum types used in the tables
 */
export async function fetchEnumValues(
  pool: Pool,
  enumTypes: string[]
): Promise<Map<string, string[]>> {
  if (enumTypes.length === 0) {
    return new Map();
  }

  const query = `
    SELECT
      t.typname AS enum_name,
      e.enumlabel AS enum_value
    FROM pg_type t
    JOIN pg_enum e ON t.oid = e.enumtypid
    WHERE t.typname = ANY($1)
    ORDER BY t.typname, e.enumsortorder;
  `;

  const result = await pool.query<RawEnumValue>(query, [enumTypes]);
  
  const enumMap = new Map<string, string[]>();
  for (const row of result.rows) {
    if (!enumMap.has(row.enum_name)) {
      enumMap.set(row.enum_name, []);
    }
    enumMap.get(row.enum_name)!.push(row.enum_value);
  }

  return enumMap;
}

/**
 * Builds a map of primary key columns for each table
 */
export function buildPrimaryKeyMap(
  constraints: RawConstraintMetadata[]
): Map<string, Set<string>> {
  const pkMap = new Map<string, Set<string>>();

  for (const constraint of constraints) {
    if (constraint.constraint_type === 'PRIMARY KEY') {
      if (!pkMap.has(constraint.table_name)) {
        pkMap.set(constraint.table_name, new Set());
      }
      pkMap.get(constraint.table_name)!.add(constraint.column_name);
    }
  }

  return pkMap;
}

/**
 * Builds a map of foreign key columns for each table
 */
export function buildForeignKeyMap(
  foreignKeys: RawForeignKeyMetadata[]
): Map<string, Map<string, { table: string; column: string }>> {
  const fkMap = new Map<string, Map<string, { table: string; column: string }>>();

  for (const fk of foreignKeys) {
    if (!fkMap.has(fk.table_name)) {
      fkMap.set(fk.table_name, new Map());
    }
    fkMap.get(fk.table_name)!.set(fk.column_name, {
      table: fk.foreign_table_name,
      column: fk.foreign_column_name,
    });
  }

  return fkMap;
}

/**
 * Builds relationships from foreign key metadata
 */
export function buildRelationships(
  foreignKeys: RawForeignKeyMetadata[]
): Relationship[] {
  const relationships: Relationship[] = [];

  for (const fk of foreignKeys) {
    relationships.push({
      name: fk.constraint_name,
      from: {
        table: fk.table_name,
        column: fk.column_name,
      },
      to: {
        table: fk.foreign_table_name,
        column: fk.foreign_column_name,
      },
      type: 'many-to-one', // Default assumption for foreign keys
      description: `${fk.table_name}.${fk.column_name} references ${fk.foreign_table_name}.${fk.foreign_column_name}`,
    });
  }

  return relationships;
}

/**
 * Finds the description for a column from the table config
 */
export function findColumnDescription(
  tableName: string,
  columnName: string,
  tableConfigs: TableConfig[]
): string {
  const tableConfig = tableConfigs.find((t) => t.name === tableName);
  if (!tableConfig || !tableConfig.columns) {
    return '';
  }

  const columnConfig = tableConfig.columns.find((c) => c.name === columnName);
  return columnConfig?.description || '';
}

/**
 * Builds column schemas from raw metadata
 */
export function buildColumnSchemas(
  tableName: string,
  columns: RawColumnMetadata[],
  primaryKeyMap: Map<string, Set<string>>,
  foreignKeyMap: Map<string, Map<string, { table: string; column: string }>>,
  enumMap: Map<string, string[]>,
  tableConfigs: TableConfig[]
): ColumnSchema[] {
  const tableColumns = columns.filter((col) => col.table_name === tableName);
  const tablePrimaryKeys = primaryKeyMap.get(tableName) || new Set();
  const tableForeignKeys = foreignKeyMap.get(tableName) || new Map();

  return tableColumns.map((col) => {
    const isPrimaryKey = tablePrimaryKeys.has(col.column_name);
    const foreignKeyRef = tableForeignKeys.get(col.column_name);
    const isForeignKey = !!foreignKeyRef;
    const enumValues = enumMap.get(col.udt_name);

    const columnSchema: ColumnSchema = {
      name: col.column_name,
      type: col.data_type,
      isPrimaryKey,
      isForeignKey,
      isNullable: col.is_nullable === 'YES',
      description: findColumnDescription(tableName, col.column_name, tableConfigs),
    };

    if (enumValues) {
      columnSchema.enumValues = enumValues;
    }

    if (foreignKeyRef) {
      columnSchema.references = foreignKeyRef;
    }

    return columnSchema;
  });
}

/**
 * Builds table schemas from raw metadata
 */
export function buildTableSchemas(
  tableConfigs: TableConfig[],
  columns: RawColumnMetadata[],
  primaryKeyMap: Map<string, Set<string>>,
  foreignKeyMap: Map<string, Map<string, { table: string; column: string }>>,
  enumMap: Map<string, string[]>
): TableSchema[] {
  return tableConfigs.map((tableConfig) => {
    const columnSchemas = buildColumnSchemas(
      tableConfig.name,
      columns,
      primaryKeyMap,
      foreignKeyMap,
      enumMap,
      tableConfigs
    );

    return {
      name: tableConfig.name,
      description: tableConfig.description,
      columns: columnSchemas,
    };
  });
}

/**
 * Fetches PostgreSQL metadata and builds semantic schema
 */
export async function fetchSemanticSchema(
  pool: Pool,
  tableConfigs: TableConfig[]
): Promise<SemanticSchema> {
  const tableNames = tableConfigs.map((t) => t.name);

  try {
    // Fetch all metadata in parallel
    const [columns, constraints, foreignKeys] = await Promise.all([
      fetchColumnMetadata(pool, tableNames),
      fetchConstraintMetadata(pool, tableNames),
      fetchForeignKeyMetadata(pool, tableNames),
    ]);

    // Extract unique enum types from columns
    const enumTypes = [...new Set(
      columns
        .filter((col) => col.data_type === 'USER-DEFINED')
        .map((col) => col.udt_name)
    )];

    // Fetch enum values if any exist
    const enumMap = await fetchEnumValues(pool, enumTypes);

    // Build lookup maps
    const primaryKeyMap = buildPrimaryKeyMap(constraints);
    const foreignKeyMap = buildForeignKeyMap(foreignKeys);

    // Build table schemas
    const tables = buildTableSchemas(
      tableConfigs,
      columns,
      primaryKeyMap,
      foreignKeyMap,
      enumMap
    );

    // Build relationships
    const relationships = buildRelationships(foreignKeys);

    return {
      dialect: 'postgresql',
      tables,
      relationships,
    };
  } catch (error) {
    throw new DatabaseConnectionError((error as Error).message);
  }
}
