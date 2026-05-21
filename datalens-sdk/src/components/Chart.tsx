import { useRef, useEffect } from 'react';
import type { CSSProperties } from 'react';
import type { ChartVisual, DataLensTheme } from '../types';
import * as echarts from 'echarts';
import type { EChartsOption, ECharts } from 'echarts';
import { useDataLens } from './DataLensProvider';
import './Chart.css';

export interface ChartProps {
  visual: ChartVisual;
}

/**
 * Generates a color palette based on theme colors
 * Creates variations of primary and secondary colors for chart series
 * Requirements: 10.2, 10.3
 */
function generateThemeColorPalette(theme: DataLensTheme): string[] {
  const { primaryColor, secondaryColor } = theme;
  
  // Create a palette with primary, secondary, and derived colors
  // These provide enough variety for multi-series charts
  return [
    primaryColor,
    secondaryColor,
    adjustColorBrightness(primaryColor, 30),  // Lighter primary
    adjustColorBrightness(secondaryColor, 30), // Lighter secondary
    adjustColorBrightness(primaryColor, -20),  // Darker primary
    adjustColorBrightness(secondaryColor, -20), // Darker secondary
  ];
}

/**
 * Adjusts the brightness of a hex color
 * @param hex - Hex color string (e.g., "#3B82F6")
 * @param percent - Positive for lighter, negative for darker
 */
function adjustColorBrightness(hex: string, percent: number): string {
  // Remove # if present
  const cleanHex = hex.replace('#', '');
  
  // Parse RGB values
  const r = parseInt(cleanHex.substring(0, 2), 16);
  const g = parseInt(cleanHex.substring(2, 4), 16);
  const b = parseInt(cleanHex.substring(4, 6), 16);
  
  // Adjust brightness
  const adjustValue = (value: number) => {
    const adjusted = value + Math.round((percent / 100) * 255);
    return Math.max(0, Math.min(255, adjusted));
  };
  
  const newR = adjustValue(r);
  const newG = adjustValue(g);
  const newB = adjustValue(b);
  
  // Convert back to hex
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(newR)}${toHex(newG)}${toHex(newB)}`;
}

/**
 * Applies theme colors to an ECharts option configuration
 * Requirements: 10.2, 10.3
 */
export function applyThemeToChartOption(
  option: Record<string, unknown>,
  theme: DataLensTheme
): EChartsOption {
  const colorPalette = generateThemeColorPalette(theme);
  
  // Create a deep copy to avoid mutating the original
  const themedOption: EChartsOption = JSON.parse(JSON.stringify(option));
  
  // Apply color palette to the chart
  themedOption.color = colorPalette;
  
  // Apply theme to text elements if they exist
  if (themedOption.title && typeof themedOption.title === 'object') {
    const titleConfig = themedOption.title as Record<string, unknown>;
    titleConfig.textStyle = {
      ...(titleConfig.textStyle as Record<string, unknown> || {}),
      color: theme.textColor,
    };
  }
  
  // Apply theme to legend if it exists
  if (themedOption.legend && typeof themedOption.legend === 'object') {
    const legendConfig = themedOption.legend as Record<string, unknown>;
    legendConfig.textStyle = {
      ...(legendConfig.textStyle as Record<string, unknown> || {}),
      color: theme.textColor,
    };
  }
  
  // Apply theme to axis labels if they exist
  const applyAxisTheme = (axis: unknown) => {
    if (!axis) return;
    
    const axisArray = Array.isArray(axis) ? axis : [axis];
    axisArray.forEach((axisConfig: Record<string, unknown>) => {
      if (axisConfig && typeof axisConfig === 'object') {
        // Apply to axis label
        axisConfig.axisLabel = {
          ...(axisConfig.axisLabel as Record<string, unknown> || {}),
          color: theme.textColor,
        };
        // Apply to axis line
        axisConfig.axisLine = {
          ...(axisConfig.axisLine as Record<string, unknown> || {}),
          lineStyle: {
            ...((axisConfig.axisLine as Record<string, unknown>)?.lineStyle as Record<string, unknown> || {}),
            color: adjustColorBrightness(theme.textColor, 50),
          },
        };
      }
    });
  };
  
  applyAxisTheme(themedOption.xAxis);
  applyAxisTheme(themedOption.yAxis);
  
  return themedOption;
}

/**
 * Chart component for inline rendering within chat messages
 * Initializes ECharts instance with option config, handles resize and cleanup
 * Applies theme colors to ensure charts match the application theme
 * Requirements: 9.3, 10.2, 10.3
 */
export function Chart({ visual }: ChartProps) {
  const { title, option, chartType } = visual;
  const { theme } = useDataLens();
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<ECharts | null>(null);

  // Initialize ECharts instance and handle cleanup
  useEffect(() => {
    if (!chartRef.current) return;

    // Initialize ECharts instance
    const chartInstance = echarts.init(chartRef.current);
    chartInstanceRef.current = chartInstance;

    // Apply theme colors to the chart option
    const themedOption = applyThemeToChartOption(option, theme);
    
    // Set the chart option with theme applied
    chartInstance.setOption(themedOption);

    // Handle window resize
    const handleResize = () => {
      chartInstance.resize();
    };
    window.addEventListener('resize', handleResize);

    // Cleanup on unmount
    return () => {
      window.removeEventListener('resize', handleResize);
      chartInstance.dispose();
      chartInstanceRef.current = null;
    };
  }, [option, theme]);

  // Container style based on screen_percentage
  const containerStyle: CSSProperties = {
    width: '100%',
    minHeight: '300px',
  };

  return (
    <div className="datalens-chart">
      <div className="datalens-chart-header">
        <div className="datalens-chart-title">{title}</div>
        <div className="datalens-chart-type">{chartType}</div>
      </div>
      <div
        ref={chartRef}
        className="datalens-chart-container"
        style={containerStyle}
      />
    </div>
  );
}
