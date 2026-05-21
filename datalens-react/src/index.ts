// @datalens/react - Frontend React components for DataLens
// Browser-safe, no Node.js dependencies

// Main component - use this for quick integration
export { DataLensChat } from './components/DataLensChat';
export type { DataLensChatProps } from './components/DataLensChat';

// Layout components
export { DashboardLayout, CompactDashboardLayout } from './components/DashboardLayout';
export { ChatInput } from './components/ChatInput';
export { ThemeSwitcher, ThemeSwitcherCompact } from './components/ThemeSwitcher';

// Chart components
export { Visualization } from './components/charts/Visualization';
export { BarChart } from './components/charts/BarChart';
export { LineChart } from './components/charts/LineChart';
export { PieChart } from './components/charts/PieChart';
export { KPICard, MultipleCards } from './components/charts/KPICard';

// Context & Providers
export { ThemeProvider, useTheme } from './context/ThemeContext';
export type { ThemeColor, ThemeMode } from './context/ThemeContext';

// Hooks
export { useDataLens } from './hooks/useDataLens';

// Utilities
export { cn, formatNumber, getChartColor, CHART_COLORS } from './lib/utils';

// Types
export type { VisualizationData } from './components/charts/Visualization';
