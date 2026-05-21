import { Pool, FieldDef } from 'pg';
import { randomUUID } from 'crypto';
import { fetchSemanticSchema } from './schema';
import type {
  DataLensConfig,
  DataLensRequest,
  DataLensResponse,
  Phase1Request,
  Phase1Response,
  VizConfigRequest,
  VizConfigResponse,
  QueryResult,
  GeneratedQuery,
  DataLensTheme,
  SemanticSchema,
  DataShapeColumn,
  Dashboard,
  DashboardVisualization,
} from './types';

const defaultTheme: DataLensTheme = {
  primaryColor: '#3B82F6',
  secondaryColor: '#10B981',
  backgroundColor: '#FFFFFF',
  textColor: '#1F2937',
};

/**
 * Creates a DataLens request handler
 * Flow: Text→SQL → Execute → Extract DataShape → Get Viz Config → Return with Data
 */
export function createDataLensHandler(config: DataLensConfig) {
  const pool = new Pool(config.database);
  const theme = { ...defaultTheme, ...config.theme };
  let cachedSchema: SemanticSchema | null = null;

  /**
   * Main handler function - call this from your Express route
   */
  async function handleRequest(request: DataLensRequest): Promise<DataLensResponse> {
    const requestId = randomUUID();
    
    try {
      console.log(`\n${'='.repeat(60)}`);
      console.log(`📊 DataLens Request: ${requestId}`);
      console.log(`📝 Query: "${request.query}"`);
      console.log(`${'='.repeat(60)}\n`);

      // Step 1: Get or fetch schema
      if (!cachedSchema) {
        console.log('📋 Fetching database schema...');
        cachedSchema = await fetchSemanticSchema(pool, config.schema);
        console.log(`✅ Schema loaded: ${cachedSchema.tables.length} tables`);
      }

      // Step 2: Phase 1 - Text to SQL
      console.log('\n🔄 Phase 1: Generating SQL queries...');
      const phase1Response = await sendTextToSqlRequest(
        request.query,
        request.chatHistory,
        cachedSchema,
        theme,
        config.n8nTextToSqlWebhook
      );
      console.log(`✅ Generated ${phase1Response.queries.length} SQL queries`);

      // Step 3: Execute SQL queries
      console.log('\n🔄 Executing SQL queries...');
      const queryResults = await executeSqlQueries(
        pool,
        phase1Response.queries,
        request.context
      );
      console.log(`✅ Executed ${queryResults.length} queries`);

      // Step 4: Get visualization config (sends only dataShape, not actual data)
      console.log('\n🔄 Phase 2: Getting visualization config...');
      const vizResponse = await sendVizConfigRequest(
        requestId,
        config.customerId,
        queryResults,
        config.n8nVizConfigWebhook
      );
      console.log(`✅ Received viz config for ${vizResponse.visualizations.length} visualizations`);

      // Step 5: Combine viz config with actual data for frontend
      const dashboard = buildDashboard(requestId, queryResults, vizResponse);
      
      console.log(`\n✅ Dashboard ready: ${dashboard.totalVisualizations} visualizations`);
      console.log(`${'='.repeat(60)}\n`);

      return {
        success: true,
        requestId,
        dashboard,
      };
    } catch (error) {
      console.error('❌ DataLens error:', error);
      return {
        success: false,
        requestId,
        error: error instanceof Error ? error.message : 'An error occurred',
      };
    }
  }

  /**
   * Express middleware wrapper
   */
  function expressHandler() {
    return async (
      req: { body: DataLensRequest },
      res: { json: (data: DataLensResponse) => void }
    ) => {
      const response = await handleRequest(req.body);
      res.json(response);
    };
  }

  /**
   * Cleanup - call when shutting down
   */
  async function close() {
    await pool.end();
  }

  return {
    handleRequest,
    expressHandler,
    close,
  };
}


// ============================================
// PHASE 1: Text to SQL
// ============================================

/**
 * Send request to n8n text-to-sql workflow
 */
async function sendTextToSqlRequest(
  userQuery: string,
  chatHistory: DataLensRequest['chatHistory'],
  schema: SemanticSchema,
  theme: DataLensTheme,
  webhookUrl: string
): Promise<Phase1Response> {
  const payload: Phase1Request = {
    stepStatus: 0,
    userQuery,
    chatHistory,
    databaseSchema: schema,
    userTheme: theme,
  };

  console.log('  📤 Sending to:', webhookUrl);

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Text-to-SQL failed: ${response.status} - ${text}`);
  }

  const text = await response.text();
  if (!text) {
    throw new Error('Text-to-SQL returned empty response. Is the workflow active?');
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Text-to-SQL returned invalid JSON: ${text.slice(0, 200)}`);
  }
}

// ============================================
// SQL EXECUTION
// ============================================

/**
 * Map PostgreSQL types to simple types
 */
function mapPgType(pgType: string): DataShapeColumn['type'] {
  const typeMap: Record<string, DataShapeColumn['type']> = {
    // Numbers
    int2: 'number', int4: 'number', int8: 'number',
    float4: 'number', float8: 'number',
    numeric: 'number', decimal: 'number',
    money: 'number',
    // Strings
    varchar: 'string', char: 'string', text: 'string',
    name: 'string', uuid: 'string',
    // Dates
    date: 'date', timestamp: 'date', timestamptz: 'date',
    time: 'date', timetz: 'date',
    // Boolean
    bool: 'boolean',
  };
  
  // Handle array types and other variations
  const baseType = pgType.replace(/\[\]$/, '').toLowerCase();
  return typeMap[baseType] || 'string';
}

/**
 * Replace SQL parameter placeholders with actual values
 */
function replaceSqlParameters(
  sql: string,
  context: Record<string, string | number>
): string {
  let result = sql;
  const placeholderRegex = /:(\w+)/g;
  const matches = sql.matchAll(placeholderRegex);

  for (const match of matches) {
    const placeholder = match[0];
    const key = match[1];

    if (key in context) {
      const value = context[key];
      const replacement = typeof value === 'string' ? `'${value}'` : String(value);
      result = result.replace(placeholder, replacement);
    }
  }

  return result;
}

/**
 * Execute SQL queries against the database
 */
async function executeSqlQueries(
  pool: Pool,
  queries: GeneratedQuery[],
  context: Record<string, string | number>
): Promise<QueryResult[]> {
  const results: QueryResult[] = [];

  for (const query of queries) {
    try {
      const sql = replaceSqlParameters(query.sql, context);
      console.log(`  🔍 Q${query.questionIndex}: ${query.question}`);
      console.log(`     SQL: ${sql.slice(0, 100)}${sql.length > 100 ? '...' : ''}`);
      
      const queryResult = await pool.query(sql);
      
      // Extract column info with types
      const columns: DataShapeColumn[] = queryResult.fields.map((f: FieldDef) => ({
        name: f.name,
        type: mapPgType(f.dataTypeID.toString()), // pg returns dataTypeID as number
      }));

      // For better type detection, also check actual data
      if (queryResult.rows.length > 0) {
        const firstRow = queryResult.rows[0];
        columns.forEach((col, idx) => {
          const value = firstRow[col.name];
          if (value !== null && value !== undefined) {
            if (typeof value === 'number') col.type = 'number';
            else if (typeof value === 'boolean') col.type = 'boolean';
            else if (value instanceof Date) col.type = 'date';
          }
        });
      }

      console.log(`     ✅ ${queryResult.rows.length} rows × ${columns.length} cols`);

      results.push({
        questionIndex: query.questionIndex,
        question: query.question,
        sql: query.sql,
        columns,
        data: queryResult.rows,
        rowCount: queryResult.rows.length,
      });
    } catch (error) {
      console.log(`     ❌ Error: ${error instanceof Error ? error.message : error}`);
      results.push({
        questionIndex: query.questionIndex,
        question: query.question,
        sql: query.sql,
        columns: [],
        data: [],
        rowCount: 0,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return results;
}


// ============================================
// PHASE 2: Visualization Config
// ============================================

/**
 * Send dataShape to n8n viz workflow (NO actual data sent - privacy preserving)
 */
async function sendVizConfigRequest(
  requestId: string,
  customerId: string,
  queryResults: QueryResult[],
  webhookUrl: string
): Promise<VizConfigResponse> {
  // Build request with only dataShape - no actual data!
  const payload: VizConfigRequest = {
    requestId,
    customerId,
    queries: queryResults.map(result => ({
      questionIndex: result.questionIndex,
      question: result.question,
      sql: result.sql,
      dataShape: {
        columns: result.columns,
        rowCount: result.rowCount,
      },
    })),
  };

  console.log('  📤 Sending dataShape to:', webhookUrl);
  console.log('  📊 Queries:', payload.queries.map(q => 
    `Q${q.questionIndex}: ${q.dataShape.rowCount}×${q.dataShape.columns.length}`
  ).join(', '));

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Viz config failed: ${response.status} - ${text}`);
  }

  const text = await response.text();
  if (!text) {
    throw new Error('Viz config returned empty response. Is the workflow active?');
  }

  try {
    // Handle array response (n8n sometimes wraps in array)
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed[0] : parsed;
  } catch {
    throw new Error(`Viz config returned invalid JSON: ${text.slice(0, 200)}`);
  }
}

// ============================================
// BUILD FINAL DASHBOARD
// ============================================

/**
 * Combine viz config with actual data for frontend
 */
function buildDashboard(
  requestId: string,
  queryResults: QueryResult[],
  vizResponse: VizConfigResponse
): Dashboard {
  // Create lookup for query results by questionIndex
  const resultsMap = new Map(
    queryResults.map(r => [r.questionIndex, r])
  );

  // Combine viz config with actual data
  const visualizations: DashboardVisualization[] = vizResponse.visualizations.map(viz => {
    const result = resultsMap.get(viz.questionIndex);
    
    return {
      questionIndex: viz.questionIndex,
      question: viz.question,
      vizType: viz.vizType,
      config: viz.config,
      data: result?.data || [],
      columns: result?.columns || [],
      metadata: viz.metadata,
    };
  });

  // Sort by questionIndex
  visualizations.sort((a, b) => a.questionIndex - b.questionIndex);

  return {
    requestId,
    totalVisualizations: visualizations.length,
    visualizations,
    generatedAt: new Date().toISOString(),
  };
}
