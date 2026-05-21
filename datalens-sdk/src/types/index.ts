// Theme Types
export interface DataLensTheme {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
}

// Configuration Types
export interface DataLensConfig {
  database: {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
  };
  tables: TableConfig[];
}

export interface TableConfig {
  name: string;
  description: string;
  columns?: ColumnConfig[];
}

export interface ColumnConfig {
  name: string;
  description: string;
}

// Schema Types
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
  enumValues?: string[];
  references?: { table: string; column: string };
}

export interface Relationship {
  name: string;
  from: { table: string; column: string };
  to: { table: string; column: string };
  type: 'one-to-one' | 'one-to-many' | 'many-to-one' | 'many-to-many';
  description: string;
}


// Dashboard Types
export interface Dashboard {
  layout: LayoutMetadata;
  visuals: Visual[];
}

export interface LayoutMetadata {
  total_rows: number;
  total_visualizations: number;
  card_groups: number;
  chart_count: number;
  text_count: number;
  layout_flow: string;
}

export type Visual = CardVisual | ChartVisual | TextVisual;

export interface BaseVisual {
  query_id: string;
  question: string;
  display_type: 'card' | 'chart' | 'text';
  priority: number;
  screen_percentage: number;
  row: number;
  position_in_row: number;
  group_id: string | null;
}

export interface CardVisual extends BaseVisual {
  display_type: 'card';
  type: 'card';
  title: string;
  value: string;
  subtitle?: string;
  icon: string;
  trend: 'up' | 'down' | 'neutral';
  color: string;
}

export interface ChartVisual extends BaseVisual {
  display_type: 'chart';
  type: 'chart';
  chartType: 'bar' | 'line' | 'pie';
  title: string;
  option: Record<string, unknown>; // ECharts configuration
}

export interface TextVisual extends BaseVisual {
  display_type: 'text';
  type: 'text';
  title?: string;
  content: string;
}

// Chat Types
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  dashboard?: Dashboard;
  isLoading?: boolean;
  error?: string;
}
