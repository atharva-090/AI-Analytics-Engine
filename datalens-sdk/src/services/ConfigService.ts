/**
 * ConfigService - Handles SDK configuration from environment variables and config files
 */

import type { DataLensConfig, TableConfig } from '../types';
import * as fs from 'fs';
import * as path from 'path';

export const REQUIRED_ENV_VARS = [
  'DATALENS_DB_HOST',
  'DATALENS_DB_PORT',
  'DATALENS_DB_USER',
  'DATALENS_DB_PASSWORD',
  'DATALENS_DB_NAME',
] as const;

export type RequiredEnvVar = (typeof REQUIRED_ENV_VARS)[number];

export class MissingEnvVarsError extends Error {
  public readonly missingVars: string[];

  constructor(missingVars: string[]) {
    const msg = 'DataLens initialization failed: Missing environment variables: ' + missingVars.join(', ');
    super(msg);
    this.name = 'MissingEnvVarsError';
    this.missingVars = missingVars;
  }
}

export function readEnvVars(
  env: Record<string, string | undefined> = process.env
): Record<RequiredEnvVar, string | undefined> {
  return {
    DATALENS_DB_HOST: env.DATALENS_DB_HOST,
    DATALENS_DB_PORT: env.DATALENS_DB_PORT,
    DATALENS_DB_USER: env.DATALENS_DB_USER,
    DATALENS_DB_PASSWORD: env.DATALENS_DB_PASSWORD,
    DATALENS_DB_NAME: env.DATALENS_DB_NAME,
  };
}

export function validateEnvVars(
  envVars: Record<RequiredEnvVar, string | undefined>
): asserts envVars is Record<RequiredEnvVar, string> {
  const missingVars: string[] = [];
  for (const varName of REQUIRED_ENV_VARS) {
    if (!envVars[varName]) {
      missingVars.push(varName);
    }
  }
  if (missingVars.length > 0) {
    throw new MissingEnvVarsError(missingVars);
  }
}

export function getDatabaseConfigFromEnv(
  env: Record<string, string | undefined> = process.env
): DataLensConfig['database'] {
  const envVars = readEnvVars(env);
  validateEnvVars(envVars);
  return {
    host: envVars.DATALENS_DB_HOST,
    port: parseInt(envVars.DATALENS_DB_PORT, 10),
    user: envVars.DATALENS_DB_USER,
    password: envVars.DATALENS_DB_PASSWORD,
    database: envVars.DATALENS_DB_NAME,
  };
}

// Config file parsing errors
export class ConfigFileError extends Error {
  constructor(message: string) {
    super(`DataLens initialization failed: ${message}`);
    this.name = 'ConfigFileError';
  }
}

export class TableWhitelistValidationError extends Error {
  public readonly validationErrors: string[];

  constructor(validationErrors: string[]) {
    const msg = 'Invalid table whitelist configuration: ' + validationErrors.join('; ');
    super(msg);
    this.name = 'TableWhitelistValidationError';
    this.validationErrors = validationErrors;
  }
}

/**
 * Validates a single column configuration object
 */
export function validateColumnConfig(column: unknown, tableIndex: number, columnIndex: number): string[] {
  const errors: string[] = [];
  const prefix = `tables[${tableIndex}].columns[${columnIndex}]`;

  if (typeof column !== 'object' || column === null) {
    errors.push(`${prefix} must be an object`);
    return errors;
  }

  const col = column as Record<string, unknown>;

  if (typeof col.name !== 'string' || col.name.trim() === '') {
    errors.push(`${prefix}.name must be a non-empty string`);
  }

  if (typeof col.description !== 'string') {
    errors.push(`${prefix}.description must be a string`);
  }

  return errors;
}


/**
 * Validates a single table configuration object
 */
export function validateTableConfig(table: unknown, index: number): string[] {
  const errors: string[] = [];
  const prefix = `tables[${index}]`;

  if (typeof table !== 'object' || table === null) {
    errors.push(`${prefix} must be an object`);
    return errors;
  }

  const tbl = table as Record<string, unknown>;

  if (typeof tbl.name !== 'string' || tbl.name.trim() === '') {
    errors.push(`${prefix}.name must be a non-empty string`);
  }

  if (typeof tbl.description !== 'string') {
    errors.push(`${prefix}.description must be a string`);
  }

  // columns is optional, but if present must be an array
  if (tbl.columns !== undefined) {
    if (!Array.isArray(tbl.columns)) {
      errors.push(`${prefix}.columns must be an array if provided`);
    } else {
      tbl.columns.forEach((col, colIndex) => {
        errors.push(...validateColumnConfig(col, index, colIndex));
      });
    }
  }

  return errors;
}

/**
 * Validates the table whitelist structure
 * Returns an array of validation error messages, empty if valid
 */
export function validateTableWhitelist(tables: unknown): string[] {
  const errors: string[] = [];

  if (!Array.isArray(tables)) {
    errors.push('tables must be an array');
    return errors;
  }

  if (tables.length === 0) {
    errors.push('tables array must contain at least one table');
    return errors;
  }

  tables.forEach((table, index) => {
    errors.push(...validateTableConfig(table, index));
  });

  return errors;
}


/**
 * Parses and validates a config object (already parsed JSON)
 */
export function parseConfigObject(config: unknown): TableConfig[] {
  if (typeof config !== 'object' || config === null) {
    throw new ConfigFileError('Config must be an object');
  }

  const configObj = config as Record<string, unknown>;

  if (!('tables' in configObj)) {
    throw new ConfigFileError('Config must contain a "tables" property');
  }

  const validationErrors = validateTableWhitelist(configObj.tables);
  if (validationErrors.length > 0) {
    throw new TableWhitelistValidationError(validationErrors);
  }

  return configObj.tables as TableConfig[];
}

/**
 * Reads and parses the datalens.config.json file
 * @param configPath - Path to the config file (defaults to datalens.config.json in current directory)
 */
export function readConfigFile(configPath?: string): TableConfig[] {
  const filePath = configPath ?? path.resolve(process.cwd(), 'datalens.config.json');

  let fileContent: string;
  try {
    fileContent = fs.readFileSync(filePath, 'utf-8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new ConfigFileError(`Could not read datalens.config.json: File not found at ${filePath}`);
    }
    throw new ConfigFileError(`Could not read datalens.config.json: ${(err as Error).message}`);
  }

  let parsedConfig: unknown;
  try {
    parsedConfig = JSON.parse(fileContent);
  } catch (err) {
    throw new ConfigFileError(`Could not parse datalens.config.json: Invalid JSON - ${(err as Error).message}`);
  }

  return parseConfigObject(parsedConfig);
}

/**
 * Checks if a table name is in the whitelist
 * @param tableName - The name of the table to check
 * @param whitelist - Array of whitelisted table configurations
 * @returns true if the table is whitelisted, false otherwise
 */
export function isTableWhitelisted(tableName: string, whitelist: TableConfig[]): boolean {
  return whitelist.some((table) => table.name === tableName);
}

/**
 * Filters a list of table names to only include whitelisted tables
 * @param tableNames - Array of table names to filter
 * @param whitelist - Array of whitelisted table configurations
 * @returns Array of table names that are in the whitelist
 */
export function filterWhitelistedTables(tableNames: string[], whitelist: TableConfig[]): string[] {
  return tableNames.filter((tableName) => isTableWhitelisted(tableName, whitelist));
}

/**
 * Gets the whitelist as a Set of table names for efficient lookup
 * @param whitelist - Array of whitelisted table configurations
 * @returns Set of whitelisted table names
 */
export function getWhitelistedTableNames(whitelist: TableConfig[]): Set<string> {
  return new Set(whitelist.map((table) => table.name));
}

/**
 * Gets the full DataLens configuration from environment variables and config file
 */
export function getDataLensConfig(
  env: Record<string, string | undefined> = process.env,
  configPath?: string
): DataLensConfig {
  const database = getDatabaseConfigFromEnv(env);
  const tables = readConfigFile(configPath);

  return {
    database,
    tables,
  };
}