import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  sendWebhookRequest,
  sendPhase1Request,
  sendPhase2Request,
  replaceSqlParameters,
  executeSqlQueries,
  BackendUnreachableError,
  InvalidResponseError,
  type GeneratedQuery,
} from './QueryService';
import type { SemanticSchema, DataLensTheme, ChatMessage } from '../types';
import type { Pool } from 'pg';

// Mock fetch globally
global.fetch = vi.fn();

describe('QueryService - n8n Webhook Client', () => {
  const mockTheme: DataLensTheme = {
    primaryColor: '#3B82F6',
    secondaryColor: '#10B981',
    backgroundColor: '#FFFFFF',
    textColor: '#1F2937',
  };

  const mockSchema: SemanticSchema = {
    dialect: 'postgresql',
    tables: [
      {
        name: 'users',
        description: 'User accounts',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimaryKey: true,
            isForeignKey: false,
            isNullable: false,
            description: 'User ID',
          },
        ],
      },
    ],
    relationships: [],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('sendWebhookRequest', () => {
    it('should send POST request with correct headers', async () => {
      const mockResponse = { stepStatus: 1, queries: [] };
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const payload = {
        stepStatus: 0 as const,
        userQuery: 'test query',
        chatHistory: [],
        databaseSchema: mockSchema,
        userTheme: mockTheme,
      };

      await sendWebhookRequest(payload);

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:5678/webhook/3cb86f0a-4d25-4671-abb1-5e7aa208d71b',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        }
      );
    });

    it('should return parsed JSON response', async () => {
      const mockResponse = { stepStatus: 1, queries: [] };
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await sendWebhookRequest({
        stepStatus: 0 as const,
        userQuery: 'test',
        chatHistory: [],
        databaseSchema: mockSchema,
        userTheme: mockTheme,
      });

      expect(result).toEqual(mockResponse);
    });

    it('should throw BackendUnreachableError when response is not ok', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      await expect(
        sendWebhookRequest({
          stepStatus: 0 as const,
          userQuery: 'test',
          chatHistory: [],
          databaseSchema: mockSchema,
          userTheme: mockTheme,
        })
      ).rejects.toThrow(BackendUnreachableError);
    });

    it('should throw InvalidResponseError when JSON parsing fails', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => {
          throw new SyntaxError('Invalid JSON');
        },
      });

      await expect(
        sendWebhookRequest({
          stepStatus: 0 as const,
          userQuery: 'test',
          chatHistory: [],
          databaseSchema: mockSchema,
          userTheme: mockTheme,
        })
      ).rejects.toThrow(InvalidResponseError);
    });

    it('should throw BackendUnreachableError on network error', async () => {
      (global.fetch as any).mockRejectedValueOnce(new Error('Network error'));

      await expect(
        sendWebhookRequest({
          stepStatus: 0 as const,
          userQuery: 'test',
          chatHistory: [],
          databaseSchema: mockSchema,
          userTheme: mockTheme,
        })
      ).rejects.toThrow(BackendUnreachableError);
    });
  });

  describe('sendPhase1Request', () => {
    it('should construct Phase 1 request with correct structure', async () => {
      const mockResponse = { stepStatus: 1, queries: [] };
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const chatHistory: ChatMessage[] = [
        {
          id: '1',
          role: 'user',
          content: 'previous query',
          timestamp: new Date(),
        },
      ];

      await sendPhase1Request('test query', chatHistory, mockSchema, mockTheme);

      const callArgs = (global.fetch as any).mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body);

      expect(requestBody.stepStatus).toBe(0);
      expect(requestBody.userQuery).toBe('test query');
      expect(requestBody.chatHistory).toHaveLength(1);
      expect(requestBody.chatHistory[0].id).toBe('1');
      expect(requestBody.chatHistory[0].role).toBe('user');
      expect(requestBody.chatHistory[0].content).toBe('previous query');
      expect(requestBody.databaseSchema).toEqual(mockSchema);
      expect(requestBody.userTheme).toEqual(mockTheme);
    });
  });

  describe('sendPhase2Request', () => {
    it('should construct Phase 2 request with correct structure', async () => {
      const mockResponse = { stepStatus: 0, dashboard: { layout: {}, visuals: [] } };
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const queryResults = [
        {
          questionIndex: 0,
          question: 'test question',
          sql: 'SELECT * FROM users',
          columns: ['id', 'name'],
          data: [{ id: 1, name: 'John' }],
        },
      ];

      await sendPhase2Request('original query', queryResults, mockTheme);

      const callArgs = (global.fetch as any).mock.calls[0];
      const requestBody = JSON.parse(callArgs[1].body);

      expect(requestBody).toEqual({
        stepStatus: 1,
        originalQuery: 'original query',
        queryResults,
        userTheme: mockTheme,
      });
    });
  });

  describe('replaceSqlParameters', () => {
    it('should replace numeric parameter placeholders', () => {
      const sql = 'SELECT * FROM sales WHERE branch_id = :branch_id';
      const context = { branch_id: 123 };
      
      const result = replaceSqlParameters(sql, context);
      
      expect(result).toBe('SELECT * FROM sales WHERE branch_id = 123');
    });

    it('should replace string parameter placeholders with quotes', () => {
      const sql = 'SELECT * FROM users WHERE region = :region';
      const context = { region: 'north' };
      
      const result = replaceSqlParameters(sql, context);
      
      expect(result).toBe("SELECT * FROM users WHERE region = 'north'");
    });

    it('should replace multiple placeholders', () => {
      const sql = 'SELECT * FROM sales WHERE branch_id = :branch_id AND user_id = :user_id';
      const context = { branch_id: 123, user_id: 456 };
      
      const result = replaceSqlParameters(sql, context);
      
      expect(result).toBe('SELECT * FROM sales WHERE branch_id = 123 AND user_id = 456');
    });

    it('should replace mixed string and numeric placeholders', () => {
      const sql = 'SELECT * FROM sales WHERE branch_id = :branch_id AND region = :region';
      const context = { branch_id: 123, region: 'north' };
      
      const result = replaceSqlParameters(sql, context);
      
      expect(result).toBe("SELECT * FROM sales WHERE branch_id = 123 AND region = 'north'");
    });

    it('should leave unreplaced placeholders when context value is missing', () => {
      const sql = 'SELECT * FROM sales WHERE branch_id = :branch_id AND user_id = :user_id';
      const context = { branch_id: 123 };
      
      const result = replaceSqlParameters(sql, context);
      
      expect(result).toBe('SELECT * FROM sales WHERE branch_id = 123 AND user_id = :user_id');
    });

    it('should handle SQL with no placeholders', () => {
      const sql = 'SELECT * FROM users';
      const context = { branch_id: 123 };
      
      const result = replaceSqlParameters(sql, context);
      
      expect(result).toBe('SELECT * FROM users');
    });

    it('should handle empty context', () => {
      const sql = 'SELECT * FROM sales WHERE branch_id = :branch_id';
      const context = {};
      
      const result = replaceSqlParameters(sql, context);
      
      expect(result).toBe('SELECT * FROM sales WHERE branch_id = :branch_id');
    });

    it('should replace same placeholder multiple times', () => {
      const sql = 'SELECT * FROM sales WHERE branch_id = :branch_id OR backup_branch = :branch_id';
      const context = { branch_id: 123 };
      
      const result = replaceSqlParameters(sql, context);
      
      expect(result).toBe('SELECT * FROM sales WHERE branch_id = 123 OR backup_branch = 123');
    });
  });

  describe('executeSqlQueries', () => {
    it('should execute queries and return results with data', async () => {
      const mockPool = {
        query: vi.fn().mockResolvedValue({
          rows: [{ id: 1, name: 'John' }, { id: 2, name: 'Jane' }],
          fields: [
            { name: 'id' },
            { name: 'name' },
          ],
        }),
      } as unknown as Pool;

      const queries: GeneratedQuery[] = [
        {
          questionIndex: 0,
          question: 'List all users',
          sql: 'SELECT id, name FROM users',
          columns: ['id', 'name'],
          visualType: 'chart',
          priority: 1,
        },
      ];

      const results = await executeSqlQueries(mockPool, queries);

      expect(results).toHaveLength(1);
      expect(results[0]).toEqual({
        questionIndex: 0,
        question: 'List all users',
        sql: 'SELECT id, name FROM users',
        columns: ['id', 'name'],
        data: [{ id: 1, name: 'John' }, { id: 2, name: 'Jane' }],
      });
      expect(mockPool.query).toHaveBeenCalledWith('SELECT id, name FROM users');
    });

    it('should execute multiple queries in sequence', async () => {
      const mockPool = {
        query: vi.fn()
          .mockResolvedValueOnce({
            rows: [{ total: 100 }],
            fields: [{ name: 'total' }],
          })
          .mockResolvedValueOnce({
            rows: [{ count: 50 }],
            fields: [{ name: 'count' }],
          }),
      } as unknown as Pool;

      const queries: GeneratedQuery[] = [
        {
          questionIndex: 0,
          question: 'Total sales',
          sql: 'SELECT SUM(amount) as total FROM sales',
          columns: ['total'],
          visualType: 'card',
          priority: 1,
        },
        {
          questionIndex: 1,
          question: 'User count',
          sql: 'SELECT COUNT(*) as count FROM users',
          columns: ['count'],
          visualType: 'card',
          priority: 2,
        },
      ];

      const results = await executeSqlQueries(mockPool, queries);

      expect(results).toHaveLength(2);
      expect(results[0].data).toEqual([{ total: 100 }]);
      expect(results[1].data).toEqual([{ count: 50 }]);
      expect(mockPool.query).toHaveBeenCalledTimes(2);
    });

    it('should capture error when query fails', async () => {
      const mockPool = {
        query: vi.fn().mockRejectedValue(new Error('syntax error at or near "FORM"')),
      } as unknown as Pool;

      const queries: GeneratedQuery[] = [
        {
          questionIndex: 0,
          question: 'Invalid query',
          sql: 'SELECT * FORM users',
          columns: ['id', 'name'],
          visualType: 'chart',
          priority: 1,
        },
      ];

      const results = await executeSqlQueries(mockPool, queries);

      expect(results).toHaveLength(1);
      expect(results[0]).toEqual({
        questionIndex: 0,
        question: 'Invalid query',
        sql: 'SELECT * FORM users',
        columns: ['id', 'name'],
        data: [],
        error: 'syntax error at or near "FORM"',
      });
    });

    it('should continue executing remaining queries after one fails', async () => {
      const mockPool = {
        query: vi.fn()
          .mockRejectedValueOnce(new Error('table "invalid" does not exist'))
          .mockResolvedValueOnce({
            rows: [{ count: 10 }],
            fields: [{ name: 'count' }],
          }),
      } as unknown as Pool;

      const queries: GeneratedQuery[] = [
        {
          questionIndex: 0,
          question: 'Invalid table',
          sql: 'SELECT * FROM invalid',
          columns: ['id'],
          visualType: 'chart',
          priority: 1,
        },
        {
          questionIndex: 1,
          question: 'Valid query',
          sql: 'SELECT COUNT(*) as count FROM users',
          columns: ['count'],
          visualType: 'card',
          priority: 2,
        },
      ];

      const results = await executeSqlQueries(mockPool, queries);

      expect(results).toHaveLength(2);
      expect(results[0].error).toBe('table "invalid" does not exist');
      expect(results[0].data).toEqual([]);
      expect(results[1].data).toEqual([{ count: 10 }]);
      expect(results[1].error).toBeUndefined();
    });

    it('should handle empty result set', async () => {
      const mockPool = {
        query: vi.fn().mockResolvedValue({
          rows: [],
          fields: [{ name: 'id' }, { name: 'name' }],
        }),
      } as unknown as Pool;

      const queries: GeneratedQuery[] = [
        {
          questionIndex: 0,
          question: 'No results',
          sql: 'SELECT id, name FROM users WHERE id = 999',
          columns: ['id', 'name'],
          visualType: 'chart',
          priority: 1,
        },
      ];

      const results = await executeSqlQueries(mockPool, queries);

      expect(results).toHaveLength(1);
      expect(results[0].data).toEqual([]);
      expect(results[0].error).toBeUndefined();
    });

    it('should extract column names from query result fields', async () => {
      const mockPool = {
        query: vi.fn().mockResolvedValue({
          rows: [{ user_id: 1, user_name: 'John', email: 'john@example.com' }],
          fields: [
            { name: 'user_id' },
            { name: 'user_name' },
            { name: 'email' },
          ],
        }),
      } as unknown as Pool;

      const queries: GeneratedQuery[] = [
        {
          questionIndex: 0,
          question: 'User details',
          sql: 'SELECT user_id, user_name, email FROM users',
          columns: ['user_id', 'user_name', 'email'],
          visualType: 'chart',
          priority: 1,
        },
      ];

      const results = await executeSqlQueries(mockPool, queries);

      expect(results[0].columns).toEqual(['user_id', 'user_name', 'email']);
    });
  });
});
