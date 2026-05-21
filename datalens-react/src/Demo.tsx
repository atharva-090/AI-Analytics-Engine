import { useState } from 'react';
import { DataLensChat } from './components/DataLensChat';
import { ThemeProvider } from './context/ThemeContext';
import { ThemeSwitcherCompact } from './components/ThemeSwitcher';
import { ChatInput } from './components/ChatInput';
import { DashboardLayout } from './components/DashboardLayout';
import { type VisualizationData } from './components/charts';
import './styles/globals.css';

// Toggle this to switch between mock and real API
const USE_REAL_API = true;
const API_URL = 'http://localhost:3001/api/datalens';

// ============================================
// MOCK DATA FOR DEMO
// ============================================
const sampleResponses: Record<string, VisualizationData[]> = {
  revenue: [
    {
      questionIndex: 0,
      question: 'What is the total revenue?',
      vizType: 'kpi-card',
      config: {
        type: 'kpi-card',
        title: 'Total Revenue',
        cards: [
          {
            title: 'Total Revenue',
            valueField: 'total_revenue',
            formatHint: 'currency_inr',
            icon: 'dollar-sign',
            description: 'This month',
          },
        ],
      },
      data: [{ total_revenue: 2547000 }],
    },
  ],
  metrics: [
    {
      questionIndex: 0,
      question: 'Show me key metrics',
      vizType: 'kpi-card',
      config: {
        type: 'kpi-card',
        title: 'Key Metrics',
        cards: [
          { title: 'Total Orders', valueField: 'orders', formatHint: 'integer', icon: 'shopping-cart' },
          { title: 'Customers', valueField: 'customers', formatHint: 'integer', icon: 'users' },
          { title: 'Avg Rating', valueField: 'rating', formatHint: 'decimal_1', icon: 'star' },
        ],
      },
      data: [{ orders: 1234, customers: 856, rating: 4.7 }],
    },
  ],
  'sales by region': [
    {
      questionIndex: 0,
      question: 'Sales by region',
      vizType: 'bar-chart',
      config: {
        type: 'bar',
        variant: 'label',
        title: 'Sales By Region',
        orientation: 'vertical',
        xAxis: { field: 'region', label: 'Region' },
        yAxis: { field: 'sales', label: 'Sales', formatHint: 'currency_inr' },
        tooltip: true,
      },
      data: [
        { region: 'North', sales: 450000 },
        { region: 'South', sales: 380000 },
        { region: 'East', sales: 290000 },
        { region: 'West', sales: 520000 },
        { region: 'Central', sales: 340000 },
      ],
    },
  ],
  'top products': [
    {
      questionIndex: 0,
      question: 'Top 5 products by revenue',
      vizType: 'bar-chart',
      config: {
        type: 'bar',
        variant: 'label',
        title: 'Top Products',
        orientation: 'horizontal',
        xAxis: { field: 'product', label: 'Product' },
        yAxis: { field: 'revenue', label: 'Revenue', formatHint: 'currency_inr' },
        tooltip: true,
      },
      data: [
        { product: 'iPhone 15 Pro', revenue: 890000 },
        { product: 'MacBook Air', revenue: 720000 },
        { product: 'iPad Pro', revenue: 540000 },
        { product: 'AirPods Pro', revenue: 380000 },
        { product: 'Apple Watch', revenue: 290000 },
      ],
    },
  ],
  dashboard: [
    {
      questionIndex: 0,
      question: 'Key metrics overview',
      vizType: 'kpi-card',
      config: {
        type: 'kpi-card',
        title: 'Key Metrics',
        cards: [
          { title: 'Revenue', valueField: 'revenue', formatHint: 'currency_inr', icon: 'dollar-sign' },
          { title: 'Orders', valueField: 'orders', formatHint: 'integer', icon: 'shopping-cart' },
          { title: 'Customers', valueField: 'customers', formatHint: 'integer', icon: 'users' },
        ],
      },
      data: [{ revenue: 2547000, orders: 1234, customers: 856 }],
    },
    {
      questionIndex: 1,
      question: 'Sales by region',
      vizType: 'bar-chart',
      config: {
        type: 'bar',
        title: 'Sales By Region',
        xAxis: { field: 'region' },
        yAxis: { field: 'sales', formatHint: 'currency_inr' },
      },
      data: [
        { region: 'North', sales: 450000 },
        { region: 'South', sales: 380000 },
        { region: 'East', sales: 290000 },
        { region: 'West', sales: 520000 },
      ],
    },
    {
      questionIndex: 2,
      question: 'Category breakdown',
      vizType: 'pie-chart',
      config: {
        type: 'donut',
        title: 'Revenue by Category',
        labelField: 'category',
        valueField: 'revenue',
        formatHint: 'currency_inr',
        centerLabel: { enabled: true },
        legend: true,
      },
      data: [
        { category: 'Electronics', revenue: 450000 },
        { category: 'Clothing', revenue: 280000 },
        { category: 'Food', revenue: 180000 },
        { category: 'Home', revenue: 120000 },
      ],
    },
    {
      questionIndex: 3,
      question: 'Revenue trend',
      vizType: 'line-chart',
      config: {
        type: 'line',
        title: 'Weekly Revenue Trend',
        xAxis: { field: 'day' },
        series: [{ field: 'revenue' }],
        points: true,
      },
      data: [
        { day: 'Mon', revenue: 45000 },
        { day: 'Tue', revenue: 52000 },
        { day: 'Wed', revenue: 48000 },
        { day: 'Thu', revenue: 61000 },
        { day: 'Fri', revenue: 72000 },
        { day: 'Sat', revenue: 68000 },
        { day: 'Sun', revenue: 42000 },
      ],
    },
  ],
};

function findResponse(query: string): VisualizationData[] {
  const q = query.toLowerCase();
  if (q.includes('dashboard') || q.includes('overview')) return sampleResponses.dashboard;
  if (q.includes('region')) return sampleResponses['sales by region'];
  if (q.includes('product') || q.includes('top')) return sampleResponses['top products'];
  if (q.includes('metric') || q.includes('kpi')) return sampleResponses.metrics;
  if (q.includes('revenue') || q.includes('sales')) return sampleResponses.revenue;
  return sampleResponses.dashboard;
}

// ============================================
// MOCK DEMO COMPONENT
// ============================================
function MockDemo() {
  const [visualizations, setVisualizations] = useState<VisualizationData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentQuery, setCurrentQuery] = useState('');

  const handleSend = async (message: string) => {
    setIsLoading(true);
    setCurrentQuery(message);
    await new Promise((resolve) => setTimeout(resolve, 600));
    setVisualizations(findResponse(message));
    setIsLoading(false);
  };

  const hasVisualizations = visualizations.length > 0;

  return (
    <ThemeProvider defaultColor="blue" defaultMode="light">
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        <div className="fixed top-4 right-4 z-50">
          <ThemeSwitcherCompact />
        </div>

        <main className="flex-1 pb-32">
          {!hasVisualizations && !isLoading ? (
            <div className="h-screen flex flex-col items-center justify-center px-4">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-foreground mb-2">DataLens</h1>
                <p className="text-muted-foreground">Ask questions about your data</p>
                <p className="text-xs text-muted-foreground mt-2">(Mock Mode - No backend)</p>
              </div>
              <div className="flex flex-wrap gap-2 justify-center max-w-xl">
                {['Total revenue', 'Sales by region', 'Top products', 'Dashboard overview'].map(
                  (s) => (
                    <button
                      key={s}
                      onClick={() => handleSend(s)}
                      className="px-3 py-1.5 text-sm rounded-full border bg-card hover:bg-accent transition-colors"
                    >
                      {s}
                    </button>
                  )
                )}
              </div>
            </div>
          ) : (
            <div className="container mx-auto px-4 py-8">
              {currentQuery && (
                <div className="mb-6">
                  <p className="text-sm text-muted-foreground">You asked:</p>
                  <p className="text-lg font-medium text-foreground">{currentQuery}</p>
                </div>
              )}
              {isLoading ? (
                <div className="grid gap-6 md:grid-cols-2">
                  {[1, 2].map((i) => (
                    <div key={i} className="datalens-card p-6 animate-pulse">
                      <div className="h-4 bg-muted rounded w-1/3 mb-4" />
                      <div className="h-[200px] bg-muted rounded" />
                    </div>
                  ))}
                </div>
              ) : (
                <DashboardLayout visualizations={visualizations} />
              )}
            </div>
          )}
        </main>

        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 z-50">
          <ChatInput onSend={handleSend} isLoading={isLoading} placeholder="Ask about your data..." />
        </div>
      </div>
    </ThemeProvider>
  );
}

// ============================================
// MAIN DEMO EXPORT
// ============================================
export function Demo() {
  if (USE_REAL_API) {
    return (
      <DataLensChat
        apiUrl={API_URL}
        defaultTheme="blue"
        defaultMode="light"
        title="DataLens"
        subtitle="Connected to real backend"
        suggestions={['Show me total revenue', 'Sales by region', 'Top 5 products', 'Dashboard overview']}
        onError={(err) => console.error('DataLens error:', err)}
      />
    );
  }

  return <MockDemo />;
}

export default Demo;
