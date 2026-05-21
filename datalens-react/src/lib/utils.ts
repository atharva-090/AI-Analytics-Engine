import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Format numbers with appropriate suffixes
export function formatNumber(value: unknown, formatHint?: string): string {
  // Handle null, undefined
  if (value === null || value === undefined) return 'N/A';
  
  // If it's a string, try to parse it or return as-is
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    if (isNaN(parsed)) return value; // Return string as-is if not a number
    value = parsed;
  }
  
  // If it's not a number at this point, convert to string
  if (typeof value !== 'number') {
    return String(value);
  }
  
  // Check for NaN
  if (isNaN(value)) return 'N/A';

  const absValue = Math.abs(value);
  const sign = value < 0 ? '-' : '';

  // Currency INR
  if (formatHint === 'currency_inr') {
    if (absValue >= 10000000) return `${sign}₹${(absValue / 10000000).toFixed(1)}Cr`;
    if (absValue >= 100000) return `${sign}₹${(absValue / 100000).toFixed(1)}L`;
    if (absValue >= 1000) return `${sign}₹${(absValue / 1000).toFixed(1)}K`;
    return `${sign}₹${absValue.toLocaleString('en-IN')}`;
  }

  // Percentage
  if (formatHint === 'percentage') {
    return `${value.toFixed(1)}%`;
  }

  // Integer
  if (formatHint === 'integer') {
    return Math.round(value).toLocaleString();
  }

  // Decimal
  if (formatHint === 'decimal_1') {
    return value.toFixed(1);
  }

  // Default number formatting
  if (absValue >= 1000000000) return `${sign}${(absValue / 1000000000).toFixed(1)}B`;
  if (absValue >= 1000000) return `${sign}${(absValue / 1000000).toFixed(1)}M`;
  if (absValue >= 1000) return `${sign}${(absValue / 1000).toFixed(1)}K`;
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toFixed(2);
}

// Get CSS variable value for charts
export function getChartColor(index: number): string {
  return `hsl(var(--chart-${(index % 5) + 1}))`;
}

// Chart color array for Recharts
export const CHART_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];
