import { useEffect, useRef, CSSProperties } from 'react';
import type { ChartVisual } from '../types';
import * as echarts from 'echarts';

export interface ChartProps {
  visual: ChartVisual;
}

export function Chart({ visual }: ChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;

    // Initialize chart with dark theme
    chartInstance.current = echarts.init(chartRef.current, 'dark');
    
    // Merge our dark theme settings with the provided options
    const darkThemeOptions = {
      backgroundColor: 'transparent',
      textStyle: {
        color: '#94a3b8',
      },
      title: {
        textStyle: {
          color: '#e2e8f0',
        },
      },
      legend: {
        textStyle: {
          color: '#94a3b8',
        },
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        textStyle: {
          color: '#e2e8f0',
        },
      },
      xAxis: {
        axisLine: {
          lineStyle: {
            color: 'rgba(148, 163, 184, 0.2)',
          },
        },
        axisLabel: {
          color: '#94a3b8',
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(148, 163, 184, 0.1)',
          },
        },
      },
      yAxis: {
        axisLine: {
          lineStyle: {
            color: 'rgba(148, 163, 184, 0.2)',
          },
        },
        axisLabel: {
          color: '#94a3b8',
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(148, 163, 184, 0.1)',
          },
        },
      },
    };

    const mergedOptions = deepMerge(darkThemeOptions, visual.option);
    chartInstance.current.setOption(mergedOptions as echarts.EChartsOption);

    const handleResize = () => chartInstance.current?.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chartInstance.current?.dispose();
    };
  }, [visual.option]);

  const styles: Record<string, CSSProperties> = {
    container: {
      position: 'relative',
      overflow: 'hidden',
      background: 'rgba(255, 255, 255, 0.03)',
      backdropFilter: 'blur(20px)',
      borderRadius: '16px',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      padding: '20px',
      height: '100%',
      minHeight: '320px',
    },
    glossOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '50%',
      background: 'linear-gradient(to bottom, rgba(255,255,255,0.03), transparent)',
      pointerEvents: 'none',
    },
    content: {
      position: 'relative',
      zIndex: 10,
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
    },
    title: {
      fontSize: '15px',
      fontWeight: 600,
      color: '#ffffff',
      marginBottom: '16px',
    },
    chartWrapper: {
      flex: 1,
      minHeight: '250px',
    },
  };

  return (
    <div style={styles.container}>
      <div style={styles.glossOverlay} />
      <div style={styles.content}>
        <div style={styles.title}>{visual.title}</div>
        <div ref={chartRef} style={styles.chartWrapper} />
      </div>
    </div>
  );
}

// Deep merge utility for combining options
function deepMerge(target: Record<string, unknown>, source: Record<string, unknown>): Record<string, unknown> {
  const result = { ...target };
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      result[key] = deepMerge(
        (result[key] as Record<string, unknown>) || {},
        source[key] as Record<string, unknown>
      );
    } else {
      result[key] = source[key];
    }
  }
  return result;
}
