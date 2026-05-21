import { describe, it, expect } from 'vitest';
import {
  isTableWhitelisted,
  filterWhitelistedTables,
  getWhitelistedTableNames,
  validateTableWhitelist,
  validateTableConfig,
  validateColumnConfig,
  parseConfigObject,
  TableWhitelistValidationError,
  ConfigFileError,
} from './ConfigService';
import type { TableConfig } from '../types';

describe('ConfigService - Table Whitelist Validation', () => {
  const sampleWhitelist: TableConfig[] = [
    {
      name: 'users',
      description: 'User accounts',
      columns: [
        { name: 'id', description: 'User ID' },
        { name: 'email', description: 'User email' },
      ],
    },
    {
      name: 'orders',
      description: 'Customer orders',
    },
    {
      name: 'products',
      description: 'Product catalog',
    },
  ];

  describe('isTableWhitelisted', () => {
    it('should return true for whitelisted tables', () => {
      expect(isTableWhitelisted('users', sampleWhitelist)).toBe(true);
      expect(isTableWhitelisted('orders', sampleWhitelist)).toBe(true);
      expect(isTableWhitelisted('products', sampleWhitelist)).toBe(true);
    });

    it('should return false for non-whitelisted tables', () => {
      expect(isTableWhitelisted('admin_logs', sampleWhitelist)).toBe(false);
      expect(isTableWhitelisted('secrets', sampleWhitelist)).toBe(false);
      expect(isTableWhitelisted('internal_data', sampleWhitelist)).toBe(false);
    });

    it('should be case-sensitive', () => {
      expect(isTableWhitelisted('Users', sampleWhitelist)).toBe(false);
      expect(isTableWhitelisted('USERS', sampleWhitelist)).toBe(false);
    });

    it('should return false for empty whitelist', () => {
      expect(isTableWhitelisted('users', [])).toBe(false);
    });
  });

  describe('filterWhitelistedTables', () => {
    it('should filter out non-whitelisted tables', () => {
      const allTables = ['users', 'orders', 'admin_logs', 'products', 'secrets'];
      const filtered = filterWhitelistedTables(allTables, sampleWhitelist);
      expect(filtered).toEqual(['users', 'orders', 'products']);
    });

    it('should return empty array when no tables are whitelisted', () => {
      const allTables = ['admin_logs', 'secrets', 'internal_data'];
      const filtered = filterWhitelistedTables(allTables, sampleWhitelist);
      expect(filtered).toEqual([]);
    });

    it('should return all tables when all are whitelisted', () => {
      const allTables = ['users', 'orders', 'products'];
      const filtered = filterWhitelistedTables(allTables, sampleWhitelist);
      expect(filtered).toEqual(['users', 'orders', 'products']);
    });

    it('should handle empty input array', () => {
      const filtered = filterWhitelistedTables([], sampleWhitelist);
      expect(filtered).toEqual([]);
    });

    it('should preserve order of input tables', () => {
      const allTables = ['products', 'admin_logs', 'users', 'orders'];
      const filtered = filterWhitelistedTables(allTables, sampleWhitelist);
      expect(filtered).toEqual(['products', 'users', 'orders']);
    });
  });

  describe('getWhitelistedTableNames', () => {
    it('should return a Set of whitelisted table names', () => {
      const tableNames = getWhitelistedTableNames(sampleWhitelist);
      expect(tableNames).toBeInstanceOf(Set);
      expect(tableNames.size).toBe(3);
      expect(tableNames.has('users')).toBe(true);
      expect(tableNames.has('orders')).toBe(true);
      expect(tableNames.has('products')).toBe(true);
    });

    it('should return empty Set for empty whitelist', () => {
      const tableNames = getWhitelistedTableNames([]);
      expect(tableNames).toBeInstanceOf(Set);
      expect(tableNames.size).toBe(0);
    });

    it('should allow efficient lookup', () => {
      const tableNames = getWhitelistedTableNames(sampleWhitelist);
      expect(tableNames.has('users')).toBe(true);
      expect(tableNames.has('admin_logs')).toBe(false);
    });
  });

  describe('validateTableWhitelist', () => {
    it('should return empty array for valid whitelist', () => {
      const errors = validateTableWhitelist(sampleWhitelist);
      expect(errors).toEqual([]);
    });

    it('should return error if tables is not an array', () => {
      const errors = validateTableWhitelist({ tables: 'not an array' });
      expect(errors).toContain('tables must be an array');
    });

    it('should return error if tables array is empty', () => {
      const errors = validateTableWhitelist([]);
      expect(errors).toContain('tables array must contain at least one table');
    });

    it('should return error if table name is missing', () => {
      const invalidWhitelist = [{ description: 'Missing name' }];
      const errors = validateTableWhitelist(invalidWhitelist);
      expect(errors.some((e) => e.includes('name must be a non-empty string'))).toBe(true);
    });

    it('should return error if table description is missing', () => {
      const invalidWhitelist = [{ name: 'users' }];
      const errors = validateTableWhitelist(invalidWhitelist);
      expect(errors.some((e) => e.includes('description must be a string'))).toBe(true);
    });
  });

  describe('validateTableConfig', () => {
    it('should return empty array for valid table config', () => {
      const validTable = {
        name: 'users',
        description: 'User accounts',
      };
      const errors = validateTableConfig(validTable, 0);
      expect(errors).toEqual([]);
    });

    it('should validate table with columns', () => {
      const validTable = {
        name: 'users',
        description: 'User accounts',
        columns: [
          { name: 'id', description: 'User ID' },
          { name: 'email', description: 'Email address' },
        ],
      };
      const errors = validateTableConfig(validTable, 0);
      expect(errors).toEqual([]);
    });

    it('should return error if table is not an object', () => {
      const errors = validateTableConfig('not an object', 0);
      expect(errors).toContain('tables[0] must be an object');
    });

    it('should return error if name is empty string', () => {
      const invalidTable = { name: '', description: 'Test' };
      const errors = validateTableConfig(invalidTable, 0);
      expect(errors.some((e) => e.includes('name must be a non-empty string'))).toBe(true);
    });

    it('should return error if columns is not an array', () => {
      const invalidTable = {
        name: 'users',
        description: 'Test',
        columns: 'not an array',
      };
      const errors = validateTableConfig(invalidTable, 0);
      expect(errors.some((e) => e.includes('columns must be an array'))).toBe(true);
    });
  });

  describe('validateColumnConfig', () => {
    it('should return empty array for valid column config', () => {
      const validColumn = { name: 'id', description: 'User ID' };
      const errors = validateColumnConfig(validColumn, 0, 0);
      expect(errors).toEqual([]);
    });

    it('should return error if column is not an object', () => {
      const errors = validateColumnConfig('not an object', 0, 0);
      expect(errors).toContain('tables[0].columns[0] must be an object');
    });

    it('should return error if column name is missing', () => {
      const invalidColumn = { description: 'Test' };
      const errors = validateColumnConfig(invalidColumn, 0, 0);
      expect(errors.some((e) => e.includes('name must be a non-empty string'))).toBe(true);
    });

    it('should return error if column description is missing', () => {
      const invalidColumn = { name: 'id' };
      const errors = validateColumnConfig(invalidColumn, 0, 1);
      expect(errors.some((e) => e.includes('description must be a string'))).toBe(true);
    });
  });

  describe('parseConfigObject', () => {
    it('should parse valid config object', () => {
      const validConfig = {
        tables: [
          { name: 'users', description: 'User accounts' },
          { name: 'orders', description: 'Customer orders' },
        ],
      };
      const result = parseConfigObject(validConfig);
      expect(result).toEqual(validConfig.tables);
    });

    it('should throw ConfigFileError if config is not an object', () => {
      expect(() => parseConfigObject('not an object')).toThrow(ConfigFileError);
      expect(() => parseConfigObject('not an object')).toThrow('Config must be an object');
    });

    it('should throw ConfigFileError if tables property is missing', () => {
      expect(() => parseConfigObject({})).toThrow(ConfigFileError);
      expect(() => parseConfigObject({})).toThrow('Config must contain a "tables" property');
    });

    it('should throw TableWhitelistValidationError for invalid whitelist', () => {
      const invalidConfig = {
        tables: [{ name: 'users' }], // missing description
      };
      expect(() => parseConfigObject(invalidConfig)).toThrow(TableWhitelistValidationError);
    });
  });
});
