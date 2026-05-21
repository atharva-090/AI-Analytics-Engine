import React from 'react';
import { BarChart } from './BarChart';
import { LineChart } from './LineChart';
import { PieChart } from './PieChart';
import { KPICard, InfoCard, MultipleCards } from './KPICard';
import { cn } from '../../lib/utils';

export interface VisualizationData {
  questionIndex: number;
  question: string;
  vizType: string;
  config: Record<string, unknown>;
  data: Record<string, unknown>[];
  columns?: Array<{ name: string; type: string }>;
  metadata?: {
    generatedAt: string;
    hasData: boolean;
    configVersion: string;
    aiUsed: boolean;
  };
}

interface VisualizationProps {
  visualization: VisualizationData;
  className?: string;
  showTitle?: boolean;
}

// Error boundary component for catching render errors
class ChartErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { children: React.ReactNode; fallback?: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="h-[200px] flex items-center justify-center text-muted-foreground">
          <p>Failed to render chart</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function Visualization({ visualization, className, showTitle = true }: VisualizationProps) {
  const { vizType, config, data } = visualization;
  const title = (config?.title as string) || visualization.question;

  // Safely check if data exists and has items
  const hasData = Array.isArray(data) && data.length > 0;

  // Render the appropriate chart based on vizType
  const renderChart = () => {
    try {
      switch (vizType) {
        case 'kpi-card':
          return <KPICard data={data} config={config as any} />;

        case 'info-card':
          return <InfoCard data={data} config={config as any} />;

        case 'multiple-cards':
          return <MultipleCards data={data} config={config as any} />;

        case 'bar-chart':
          return <BarChart data={data} config={config as any} />;

        case 'line-chart':
          return <LineChart data={data} config={config as any} />;

        case 'pie-chart':
          return <PieChart data={data} config={config as any} />;

        case 'multi-bar-chart':
          return <BarChart data={data} config={{ ...config, variant: 'multi' } as any} />;

        case 'multi-line-chart':
          return <LineChart data={data} config={{ ...config, variant: 'multi' } as any} />;

        case 'table':
          return <DataTable data={data} config={config as any} />;

        default:
          return (
            <div className="p-4 text-center text-muted-foreground">
              <p>Unsupported visualization type: {vizType}</p>
            </div>
          );
      }
    } catch (error) {
      console.error('Chart render error:', error);
      return (
        <div className="h-[200px] flex items-center justify-center text-muted-foreground">
          <p>Error rendering chart</p>
        </div>
      );
    }
  };

  return (
    <div className={cn('datalens-card', className)}>
      {showTitle && (
        <div className="datalens-card-header">
          <h3 className="datalens-card-title text-base font-semibold">{title}</h3>
          {visualization.question && visualization.question !== title && (
            <p className="datalens-card-description">{visualization.question}</p>
          )}
        </div>
      )}
      <div className="datalens-card-content">
        <ChartErrorBoundary>
          {hasData ? (
            renderChart()
          ) : (
            <div className="h-[200px] flex items-center justify-center text-muted-foreground">
              No data available
            </div>
          )}
        </ChartErrorBoundary>
      </div>
    </div>
  );
}

// Simple table component for large datasets
interface DataTableProps {
  data: Record<string, unknown>[];
  config: {
    type: string;
    title: string;
    columns?: Array<{
      field: string;
      label: string;
      type?: string;
      formatHint?: string;
    }>;
    pagination?: {
      enabled?: boolean;
      pageSize?: number;
    };
  };
}

function DataTable({ data, config }: DataTableProps) {
  const columns = config.columns || (data.length > 0 
    ? Object.keys(data[0]).map(k => ({ field: k, label: k }))
    : []);

  const [page, setPage] = React.useState(0);
  const pageSize = config.pagination?.pageSize || 10;
  const totalPages = Math.ceil(data.length / pageSize);
  const paginatedData = config.pagination?.enabled !== false
    ? data.slice(page * pageSize, (page + 1) * pageSize)
    : data;

  return (
    <div className="w-full overflow-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b">
            {columns.map((col) => (
              <th
                key={col.field}
                className="px-3 py-2 text-left font-medium text-muted-foreground"
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {paginatedData.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b last:border-0">
              {columns.map((col) => (
                <td key={col.field} className="px-3 py-2 text-foreground">
                  {String(row[col.field] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      
      {config.pagination?.enabled !== false && totalPages > 1 && (
        <div className="flex items-center justify-between px-3 py-2 border-t">
          <span className="text-sm text-muted-foreground">
            Page {page + 1} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0}
              className="px-2 py-1 text-sm rounded border disabled:opacity-50"
            >
              Previous
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="px-2 py-1 text-sm rounded border disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
