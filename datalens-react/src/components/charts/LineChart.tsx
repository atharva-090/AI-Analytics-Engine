import React from 'react';
import {
  LineChart as RechartsLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { cn, formatNumber, CHART_COLORS } from '../../lib/utils';

interface LineChartProps {
  data: Record<string, unknown>[];
  config: {
    type: string;
    variant?: string;
    title: string;
    xAxis?: {
      field: string;
      label?: string;
      labelDensity?: string;
      type?: string;
    };
    yAxis?: {
      label?: string;
      gridLines?: boolean;
      formatHint?: string;
    };
    series?: Array<{
      field: string;
      label?: string;
      formatHint?: string;
    }>;
    legend?: { show?: boolean; position?: string };
    points?: boolean;
    smoothing?: boolean;
    tooltip?: boolean;
  };
  className?: string;
}

export function LineChart({ data, config, className }: LineChartProps) {
  const xField = config.xAxis?.field || 'name';
  const formatHint = config.yAxis?.formatHint;
  
  // Determine series - for single line or multi-line
  const series = config.series || [];
  const isMulti = series.length > 1 || config.variant === 'multi';

  // If no series defined, try to infer from data
  const effectiveSeries = series.length > 0 
    ? series 
    : data.length > 0 
      ? Object.keys(data[0])
          .filter(k => k !== xField && typeof data[0][k] === 'number')
          .map(k => ({ field: k, label: k }))
      : [{ field: 'value', label: 'Value' }];

  // Custom tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;

    return (
      <div className="rounded-lg border bg-background p-2 shadow-sm">
        <p className="text-sm font-medium text-foreground mb-1">{label}</p>
        {payload.map((entry: any, index: number) => (
          <div key={index} className="flex items-center gap-2 text-sm">
            <div
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}:</span>
            <span className="font-medium text-foreground">
              {formatNumber(entry.value, formatHint)}
            </span>
          </div>
        ))}
      </div>
    );
  };

  // Calculate tick interval based on data length
  const getTickInterval = () => {
    const len = data.length;
    if (len <= 10) return 0;
    if (len <= 20) return 1;
    if (len <= 30) return 2;
    return Math.floor(len / 10);
  };

  return (
    <div className={cn('w-full', className)}>
      <ResponsiveContainer width="100%" height={300}>
        <RechartsLineChart
          data={data}
          margin={{ top: 10, right: 10, left: 10, bottom: 20 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            className="stroke-muted"
            vertical={false}
          />
          
          <XAxis
            dataKey={xField}
            className="text-xs fill-muted-foreground"
            axisLine={false}
            tickLine={false}
            tickMargin={8}
            interval={getTickInterval()}
          />
          
          <YAxis
            tickFormatter={(v) => formatNumber(v, formatHint)}
            className="text-xs fill-muted-foreground"
            axisLine={false}
            tickLine={false}
            width={60}
          />

          {config.tooltip !== false && <Tooltip content={<CustomTooltip />} />}
          
          {config.legend?.show !== false && isMulti && (
            <Legend
              wrapperStyle={{ paddingTop: 16 }}
              formatter={(value) => (
                <span className="text-sm text-muted-foreground">{value}</span>
              )}
            />
          )}

          {effectiveSeries.map((s, index) => (
            <Line
              key={s.field}
              type={config.smoothing ? 'monotone' : 'linear'}
              dataKey={s.field}
              name={s.label || s.field}
              stroke={CHART_COLORS[index % CHART_COLORS.length]}
              strokeWidth={2}
              dot={config.points !== false && data.length <= 20}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          ))}
        </RechartsLineChart>
      </ResponsiveContainer>
    </div>
  );
}
