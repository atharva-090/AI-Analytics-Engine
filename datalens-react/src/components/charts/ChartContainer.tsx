import React from 'react';
import { cn } from '../../lib/utils';

interface ChartContainerProps {
  children: React.ReactNode;
  className?: string;
  config?: Record<string, { label: string; color?: string }>;
}

export function ChartContainer({ children, className, config }: ChartContainerProps) {
  // Generate CSS variables for chart colors from config
  const style = config
    ? Object.entries(config).reduce((acc, [key, value], index) => {
        if (value.color) {
          acc[`--color-${key}`] = value.color;
        } else {
          acc[`--color-${key}`] = `hsl(var(--chart-${(index % 5) + 1}))`;
        }
        return acc;
      }, {} as Record<string, string>)
    : {};

  return (
    <div className={cn('chart-container', className)} style={style}>
      {children}
    </div>
  );
}
