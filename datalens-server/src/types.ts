// Database Configuration
export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

// Schema Configuration
export interface TableConfig {
  name: string;
  description: string;
  columns?: ColumnConfig[];
}

export interface ColumnConfig {
  name: string;
  description: string;
}

// Semantic Schema (sent to n8n for SQL generation)
export interface SemanticSchema {
  dialect: 'postgresql';
  tables: TableSchema[];
  relationships: Relationship[];
}

export interface TableSchema {
  name: string;
  description: string;
  columns: ColumnSchema[];
}

export interface ColumnSchema {
  name: string;
  type: string;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  isNullable: boolean;
  description: string;
  references?: { table: string; column: string };
}

export interface Relationship {
  name: string;
  from: { table: string; column: string };
  to: { table: string; column: string };
  type: 'one-to-one' | 'one-to-many' | 'many-to-one' | 'many-to-many';
  description: string;
}

// Theme
export interface DataLensTheme {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  chartColors?: string[];  // Array of colors for chart series
  fontFamily?: string;     // Font family for charts
}

// Chat Message (from frontend)
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

// ============================================
// PHASE 1: Text to SQL (n8n texttosql workflow)
// ============================================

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

// ============================================
// SQL Execution & Data Shape Extraction
// ============================================

// Column info extracted from query result
export interface DataShapeColumn {
  name: string;
  type: 'string' | 'number' | 'date' | 'boolean';
}

// Data shape sent to n8n (NO actual data - privacy preserving)
export interface DataShape {
  columns: DataShapeColumn[];
  rowCount: number;
}

// Query result with actual data (kept in server, sent to frontend)
export interface QueryResult {
  questionIndex: number;
  question: string;
  sql: string;
  columns: DataShapeColumn[];
  data: Record<string, unknown>[];
  rowCount: number;
  error?: string;
}

// ============================================
// PHASE 2: Visualization Config (n8n viz workflow)
// ============================================

// Request to viz workflow - only dataShape, no actual data
export interface VizConfigRequest {
  requestId: string;
  customerId: string;
  queries: VizQueryInput[];
}

export interface VizQueryInput {
  questionIndex: number;
  question: string;
  sql: string;
  dataShape: DataShape;
}

// Response from viz workflow
export interface VizConfigResponse {
  requestId: string;
  customerId: string;
  success: boolean;
  totalQueries: number;
  visualizations: VisualizationConfig[];
  generatedAt: string;
}

export interface VisualizationConfig {
  questionIndex: number;
  question: string;
  sql: string;
  vizType: string;
  config: ChartConfig;
  metadata: {
    generatedAt: string;
    hasData: boolean;
    configVersion: string;
    aiUsed: boolean;
    aiDecision?: string;
    aiOptions?: string[];
  };
}

// Generic chart config - specific fields depend on chart type
export interface ChartConfig {
  type: string;
  variant?: string;
  title: string;
  [key: string]: unknown;
}

// ============================================
// Final Response to Frontend
// ============================================

export interface DashboardVisualization {
  questionIndex: number;
  question: string;
  vizType: string;
  config: ChartConfig;
  data: Record<string, unknown>[];
  columns: DataShapeColumn[];
  metadata: VisualizationConfig['metadata'];
}

export interface Dashboard {
  requestId: string;
  totalVisualizations: number;
  visualizations: DashboardVisualization[];
  generatedAt: string;
}

// ============================================
// Handler Configuration & API
// ============================================

export interface DataLensConfig {
  database: DatabaseConfig;
  schema: TableConfig[];
  n8nTextToSqlWebhook: string;  // texttosql.json workflow
  n8nVizConfigWebhook: string;  // currentvizwflow.json workflow
  customerId: string;
  theme?: Partial<DataLensTheme>;
}

// Request from frontend
export interface DataLensRequest {
  query: string;
  chatHistory: ChatMessage[];
  context: Record<string, string | number>;
}

// Response to frontend
export interface DataLensResponse {
  success: boolean;
  requestId?: string;
  dashboard?: Dashboard;
  error?: string;
}
