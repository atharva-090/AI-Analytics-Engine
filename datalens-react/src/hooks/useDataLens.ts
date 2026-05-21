import { useState, useCallback } from 'react';
import type { VisualizationData } from '../components/charts/Visualization';

// API Response types (matching datalens-server)
interface DashboardVisualization {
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

interface Dashboard {
  requestId: string;
  totalVisualizations: number;
  visualizations: DashboardVisualization[];
  generatedAt: string;
}

interface ApiResponse {
  success: boolean;
  requestId?: string;
  dashboard?: Dashboard;
  error?: string;
}

interface UseDataLensOptions {
  apiUrl: string;
  onError?: (error: string) => void;
}

interface UseDataLensReturn {
  query: (message: string) => Promise<void>;
  visualizations: VisualizationData[];
  isLoading: boolean;
  error: string | null;
  currentQuery: string;
  requestId: string | null;
  clear: () => void;
}

export function useDataLens({ apiUrl, onError }: UseDataLensOptions): UseDataLensReturn {
  const [visualizations, setVisualizations] = useState<VisualizationData[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentQuery, setCurrentQuery] = useState('');
  const [requestId, setRequestId] = useState<string | null>(null);

  const query = useCallback(async (message: string) => {
    setIsLoading(true);
    setError(null);
    setCurrentQuery(message);
    setVisualizations([]); // Clear previous results

    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: message,
          chatHistory: [],
          context: {},
        }),
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const data: ApiResponse = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Unknown error occurred');
      }

      if (data.dashboard) {
        setRequestId(data.requestId || null);
        
        // Transform API response to VisualizationData format
        const vizData: VisualizationData[] = data.dashboard.visualizations.map((viz) => ({
          questionIndex: viz.questionIndex,
          question: viz.question,
          vizType: viz.vizType,
          config: viz.config,
          data: viz.data,
          columns: viz.columns,
          metadata: viz.metadata,
        }));

        setVisualizations(vizData);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch data';
      setError(errorMessage);
      onError?.(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [apiUrl, onError]);

  const clear = useCallback(() => {
    setVisualizations([]);
    setCurrentQuery('');
    setError(null);
    setRequestId(null);
  }, []);

  return {
    query,
    visualizations,
    isLoading,
    error,
    currentQuery,
    requestId,
    clear,
  };
}
