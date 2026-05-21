import type {
  SemanticSchema,
  DataLensTheme,
  ChatMessage,
  Dashboard,
} from '../types';
import type { Pool } from 'pg';

// Hardcoded n8n webhook URL
const N8N_WEBHOOK_URL =
  'http://localhost:5678/webhook/3cb86f0a-4d25-4671-abb1-5e7aa208d71b';

// Phase 1 Request/Response Types
export interface Phase1Request {
  stepStatus: 0;
  userQuery: string;
  chatHistory: ChatMessage[];
  databaseSchema: SemanticSchema;
  userTheme: DataLensTheme;
}

export interface GeneratedQuery {
  questionIndex: number;
  question: string;
  sql: string;
  columns: string[];
  visualType: 'card' | 'chart' | 'text';
  priority: number;
}

export interface Phase1Response {
  stepStatus: 1;
  queries: GeneratedQuery[];
}

// Phase 2 Request/Response Types
export interface QueryResult {
  questionIndex: number;
  question: string;
  sql: string;
  columns: string[];
  data: Record<string, any>[];
  error?: string;
}

export interface Phase2Request {
  stepStatus: 1;
  originalQuery: string;
  queryResults: QueryResult[];
  userTheme: DataLensTheme;
}

export interface Phase2Response {
  stepStatus: 0;
  dashboard: Dashboard;
}

// Error Classes
export class BackendUnreachableError extends Error {
  constructor(message: string = 'Unable to process your query. Please try again.') {
    super(message);
    this.name = 'BackendUnreachableError';
  }
}

export class InvalidResponseError extends Error {
  constructor(message: string = 'Received an invalid response. Please try again.') {
    super(message);
    this.name = 'InvalidResponseError';
  }
}

/**
 * Sends a POST request to the n8n webhook
 * @param payload - The request payload (Phase1Request or Phase2Request)
 * @returns The response from the webhook
 * @throws BackendUnreachableError if the request fails
 * @throws InvalidResponseError if the response is not valid JSON
 */
export async function sendWebhookRequest<T>(payload: Phase1Request | Phase2Request): Promise<T> {
  try {
    const response = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new BackendUnreachableError(
        `Webhook request failed with status ${response.status}`
      );
    }

    const data = await response.json();
    return data as T;
  } catch (error) {
    if (error instanceof BackendUnreachableError) {
      throw error;
    }
    
    if (error instanceof SyntaxError) {
      throw new InvalidResponseError();
    }

    // Network errors, timeouts, etc.
    throw new BackendUnreachableError();
  }
}

/**
 * Sends a Phase 1 request to the n8n backend
 * @param userQuery - The user's natural language query
 * @param chatHistory - Previous chat messages for context
 * @param databaseSchema - The semantic schema of the database
 * @param userTheme - The theme colors to use for visualizations
 * @returns Phase 1 response with generated SQL queries
 */
export async function sendPhase1Request(
  userQuery: string,
  chatHistory: ChatMessage[],
  databaseSchema: SemanticSchema,
  userTheme: DataLensTheme
): Promise<Phase1Response> {
  const payload: Phase1Request = {
    stepStatus: 0,
    userQuery,
    chatHistory,
    databaseSchema,
    userTheme,
  };

  return sendWebhookRequest<Phase1Response>(payload);
}

/**
 * Replaces parameter placeholders in SQL with actual context values
 * @param sql - SQL query with :placeholder tokens
 * @param context - User context object with key-value pairs
 * @returns SQL query with placeholders replaced by actual values
 * @example
 * replaceSqlParameters(
 *   "SELECT * FROM sales WHERE branch_id = :branch_id",
 *   { branch_id: 123 }
 * )
 * // Returns: "SELECT * FROM sales WHERE branch_id = 123"
 */
export function replaceSqlParameters(
  sql: string,
  context: Record<string, string | number>
): string {
  let result = sql;
  
  // Find all :placeholder tokens in the SQL
  const placeholderRegex = /:(\w+)/g;
  const matches = sql.matchAll(placeholderRegex);
  
  for (const match of matches) {
    const placeholder = match[0]; // e.g., ":branch_id"
    const key = match[1]; // e.g., "branch_id"
    
    if (key in context) {
      const value = context[key];
      // Handle string vs number values appropriately
      const replacement = typeof value === 'string' ? `'${value}'` : String(value);
      result = result.replace(placeholder, replacement);
    }
  }
  
  return result;
}

/**
 * Executes SQL queries against PostgreSQL and captures results and errors
 * @param pool - PostgreSQL connection pool
 * @param queries - Array of generated queries from Phase 1
 * @returns Array of QueryResult objects with data or error information
 * @example
 * const results = await executeSqlQueries(pool, [
 *   { questionIndex: 0, question: "Total sales", sql: "SELECT SUM(amount) FROM sales", ... }
 * ]);
 * // Returns: [{ questionIndex: 0, question: "Total sales", sql: "...", columns: [...], data: [...] }]
 */
export async function executeSqlQueries(
  pool: Pool,
  queries: GeneratedQuery[]
): Promise<QueryResult[]> {
  const results: QueryResult[] = [];

  for (const query of queries) {
    try {
      // Execute the SQL query
      const queryResult = await pool.query(query.sql);
      
      // Extract column names from the result
      const columns = queryResult.fields.map(field => field.name);
      
      // Build the QueryResult object with successful data
      results.push({
        questionIndex: query.questionIndex,
        question: query.question,
        sql: query.sql,
        columns: columns,
        data: queryResult.rows,
      });
    } catch (error) {
      // Capture the error and include it in the result
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      results.push({
        questionIndex: query.questionIndex,
        question: query.question,
        sql: query.sql,
        columns: query.columns,
        data: [],
        error: errorMessage,
      });
    }
  }

  return results;
}

/**
 * Sends a Phase 2 request to the n8n backend
 * @param originalQuery - The original user query
 * @param queryResults - Results from executing the SQL queries
 * @param userTheme - The theme colors to use for visualizations
 * @returns Phase 2 response with dashboard configuration
 */
export async function sendPhase2Request(
  originalQuery: string,
  queryResults: QueryResult[],
  userTheme: DataLensTheme
): Promise<Phase2Response> {
  const payload: Phase2Request = {
    stepStatus: 1,
    originalQuery,
    queryResults,
    userTheme,
  };

  return sendWebhookRequest<Phase2Response>(payload);
}
