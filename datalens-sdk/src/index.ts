// DataLens SDK - Main Entry Point
// AI-powered natural language analytics for React applications

// Provider
export { DataLensProvider, useDataLens, useDatabase } from './components/DataLensProvider';
export type { DataLensProviderProps } from './components/DataLensProvider';

// Chat Component
export { DataLensChat } from './components/DataLensChat';
export type { DataLensChatProps } from './components/DataLensChat';

// Visual Components
export { Text } from './components/Text';
export type { TextProps } from './components/Text';

// Types
export type {
  DataLensTheme,
  DataLensConfig,
  TableConfig,
  ColumnConfig,
  SemanticSchema,
  TableSchema,
  ColumnSchema,
  Relationship,
  Dashboard,
  Visual,
  CardVisual,
  ChartVisual,
  TextVisual,
  ChatMessage,
} from './types';
