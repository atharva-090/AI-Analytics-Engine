// @datalens/server - Backend handler for DataLens
// Runs on client's server, connects to their database

export { createDataLensHandler } from './handler';
export { fetchSemanticSchema } from './schema';

export type {
  // Config
  DataLensConfig,
  DatabaseConfig,
  TableConfig,
  ColumnConfig,
  DataLensTheme,
  
  // Schema
  SemanticSchema,
  TableSchema,
  ColumnSchema,
  Relationship,
  
  // Request/Response
  DataLensRequest,
  DataLensResponse,
  
  // Dashboard
  Dashboard,
  DashboardVisualization,
  ChartConfig,
  
  // Internal types (for advanced usage)
  DataShape,
  DataShapeColumn,
  QueryResult,
  VisualizationConfig,
} from './types';
