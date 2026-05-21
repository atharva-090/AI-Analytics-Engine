import React from 'react';
import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { cn, formatNumber, CHART_COLORS } from '../../lib/utils';

interface BarChartProps {
  data: Record<string, unknown>[];
  config: {
    type: string;
    variant?: string;
    title: string;
    orientation?: 'vertical' | 'horizontal';
    xAxis?: {
      field: string;
      label?: string;
      truncate?: boolean;
      labelDensity?: string;
    };
    yAxis?: {
      field: string;
      label?: string;
      visible?: boolean;
      formatHint?: string;
    };
    series?: Array<{
      field: string;
      label?: string;
      formatHint?: string;
    }>;
    legend?: boolean;
    tooltip?: boolean;
    stacked?: boolean;
  };
  className?: string;
}

export function BarChart({ data, config, className }: BarChartProps) {
  const isHorizontal = config.orientation === 'horizontal';
  const xField = config.xAxis?.field || 'name';
  const yField = config.yAxis?.field || 'value';
  const formatHint = config.yAxis?.formatHint;

  // For multi-bar charts
  const series = config.series || [{ field: yField, label: config.yAxis?.label }];
  const isMulti = series.length > 1 || config.variant === 'multi';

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

  // Truncate long labels
  const formatXAxisTick = (value: string) => {
    if (config.xAxis?.truncate && value.length > 12) {
      return value.slice(0, 10) + '...';
    }
    return value;
  };

  return (
    <div className={cn('w-full', className)}>
      <ResponsiveContainer width="100%" height={300}>
        <RechartsBarChart
          data={data}
          layout={isHorizontal ? 'vertical' : 'horizontal'}
          margin={{ top: 10, right: 10, left: 10, bottom: 20 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            className="stroke-muted"
            vertical={!isHorizontal}
            horizontal={isHorizontal}
          />
          
          {isHorizontal ? (
            <>
              <XAxis
                type="number"
                tickFormatter={(v) => formatNumber(v, formatHint)}
                className="text-xs fill-muted-foreground"
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey={xField}
                tickFormatter={formatXAxisTick}
                className="text-xs fill-muted-foreground"
                axisLine={false}
                tickLine={false}
                width={80}
              />
            </>
          ) : (
            <>
              <XAxis
                dataKey={xField}
                tickFormatter={formatXAxisTick}
                className="text-xs fill-muted-foreground"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
              />
              <YAxis
                tickFormatter={(v) => formatNumber(v, formatHint)}
                className="text-xs fill-muted-foreground"
                axisLine={false}
                tickLine={false}
                width={60}
              />
            </>
          )}

          {config.tooltip !== false && <Tooltip content={<CustomTooltip />} />}
          
          {config.legend && isMulti && (
            <Legend
              wrapperStyle={{ paddingTop: 16 }}
              formatter={(value) => (
                <span className="text-sm text-muted-foreground">{value}</span>
              )}
            />
          )}

          {isMulti ? (
            series.map((s, index) => (
              <Bar
                key={s.field}
                dataKey={s.field}
                name={s.label || s.field}
                fill={CHART_COLORS[index % CHART_COLORS.length]}
                radius={[4, 4, 0, 0]}
                stackId={config.stacked ? 'stack' : undefined}
              />
            ))
          ) : (
            <Bar dataKey={yField} radius={[4, 4, 0, 0]}>
              {data.map((_, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={CHART_COLORS[index % CHART_COLORS.length]}
                />
              ))}
            </Bar>
          )}
        </RechartsBarChart>
      </ResponsiveContainer>
    </div>
  );
}
