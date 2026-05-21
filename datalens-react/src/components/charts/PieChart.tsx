import React from 'react';
import {
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { cn, formatNumber, CHART_COLORS } from '../../lib/utils';

interface PieChartProps {
  data: Record<string, unknown>[];
  config: {
    type: string;
    variant?: string;
    title: string;
    labelField?: string;
    valueField?: string;
    formatHint?: string;
    centerLabel?: {
      enabled?: boolean;
      metric?: string;
    };
    showPercentages?: boolean;
    showLabels?: boolean;
    legend?: boolean;
    tooltip?: boolean;
  };
  className?: string;
}

export function PieChart({ data, config, className }: PieChartProps) {
  const labelField = config.labelField || 'name';
  const valueField = config.valueField || 'value';
  const formatHint = config.formatHint;
  const isDonut = config.type === 'donut' || config.variant === 'donut-with-text';

  // Calculate total for center label and percentages
  const total = data.reduce((sum, item) => sum + (Number(item[valueField]) || 0), 0);

  // Custom tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;

    const item = payload[0];
    const percentage = ((item.value / total) * 100).toFixed(1);

    return (
      <div className="rounded-lg border bg-background p-2 shadow-sm">
        <div className="flex items-center gap-2">
          <div
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: item.payload.fill }}
          />
          <span className="text-sm font-medium text-foreground">{item.name}</span>
        </div>
        <div className="mt-1 text-sm text-muted-foreground">
          {formatNumber(item.value, formatHint)} ({percentage}%)
        </div>
      </div>
    );
  };

  // Custom label renderer
  const renderCustomLabel = ({
    cx,
    cy,
    midAngle,
    innerRadius,
    outerRadius,
    percent,
    name,
  }: any) => {
    if (!config.showLabels && !config.showPercentages) return null;
    
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    if (percent < 0.05) return null; // Don't show label for small slices

    return (
      <text
        x={x}
        y={y}
        fill="white"
        textAnchor="middle"
        dominantBaseline="central"
        className="text-xs font-medium"
      >
        {config.showPercentages ? `${(percent * 100).toFixed(0)}%` : name}
      </text>
    );
  };

  return (
    <div className={cn('w-full', className)}>
      <ResponsiveContainer width="100%" height={300}>
        <RechartsPieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={isDonut ? 60 : 0}
            outerRadius={100}
            paddingAngle={2}
            dataKey={valueField}
            nameKey={labelField}
            label={config.showLabels || config.showPercentages ? renderCustomLabel : false}
            labelLine={false}
          >
            {data.map((_, index) => (
              <Cell
                key={`cell-${index}`}
                fill={CHART_COLORS[index % CHART_COLORS.length]}
                className="stroke-background"
                strokeWidth={2}
              />
            ))}
          </Pie>

          {config.tooltip !== false && <Tooltip content={<CustomTooltip />} />}

          {config.legend !== false && (
            <Legend
              layout="horizontal"
              verticalAlign="bottom"
              align="center"
              wrapperStyle={{ paddingTop: 16 }}
              formatter={(value) => (
                <span className="text-sm text-muted-foreground">{value}</span>
              )}
            />
          )}

          {/* Center label for donut */}
          {isDonut && config.centerLabel?.enabled && (
            <text
              x="50%"
              y="50%"
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-foreground"
            >
              <tspan x="50%" dy="-0.5em" className="text-2xl font-bold">
                {formatNumber(total, formatHint)}
              </tspan>
              <tspan x="50%" dy="1.5em" className="text-xs fill-muted-foreground">
                Total
              </tspan>
            </text>
          )}
        </RechartsPieChart>
      </ResponsiveContainer>
    </div>
  );
}
