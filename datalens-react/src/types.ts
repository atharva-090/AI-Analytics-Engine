// Theme Types
export interface DataLensTheme {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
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
  option: Record<string, unknown>;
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

// API Types - what the frontend sends/receives from client's backend
export interface QueryRequest {
  query: string;
  chatHistory: ChatMessage[];
  context: Record<string, string | number>;
}

export interface QueryResponse {
  success: boolean;
  dashboard?: Dashboard;
  error?: string;
}
