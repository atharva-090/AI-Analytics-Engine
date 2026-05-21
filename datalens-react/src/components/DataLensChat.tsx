
import { ThemeProvider, type ThemeColor, type ThemeMode } from '../context/ThemeContext';
import { ThemeSwitcherCompact } from './ThemeSwitcher';
import { ChatInput } from './ChatInput';
import { DashboardLayout } from './DashboardLayout';
import { useDataLens } from '../hooks/useDataLens';
import { cn } from '../lib/utils';
import { AlertCircle, RefreshCw } from 'lucide-react';

export interface DataLensChatProps {
  /** API endpoint URL for datalens-server */
  apiUrl: string;
  /** Default color theme */
  defaultTheme?: ThemeColor;
  /** Default mode (light/dark/system) */
  defaultMode?: ThemeMode;
  /** Show theme switcher */
  showThemeSwitcher?: boolean;
  /** Placeholder text for chat input */
  placeholder?: string;
  /** Title shown on empty state */
  title?: string;
  /** Subtitle shown on empty state */
  subtitle?: string;
  /** Suggestion queries shown on empty state */
  suggestions?: string[];
  /** Custom class name */
  className?: string;
  /** Callback when error occurs */
  onError?: (error: string) => void;
}

export function DataLensChat({
  apiUrl,
  defaultTheme = 'blue',
  defaultMode = 'light',
  showThemeSwitcher = true,
  placeholder = 'Ask about your data...',
  title = 'DataLens',
  subtitle = 'Ask questions about your data in natural language',
  suggestions = [
    'Show me total revenue',
    'Sales by region',
    'Top 5 products',
    'Dashboard overview',
  ],
  className,
  onError,
}: DataLensChatProps) {
  const {
    query,
    visualizations,
    isLoading,
    error,
    currentQuery,
    clear,
  } = useDataLens({ apiUrl, onError });

  const hasVisualizations = visualizations.length > 0;

  return (
    <ThemeProvider defaultColor={defaultTheme} defaultMode={defaultMode}>
      <div className={cn('min-h-screen bg-background text-foreground flex flex-col', className)}>
        {/* Theme switcher - top right */}
        {showThemeSwitcher && (
          <div className="fixed top-4 right-4 z-50">
            <ThemeSwitcherCompact />
          </div>
        )}

        {/* Main content area */}
        <main className="flex-1 pb-32">
          {!hasVisualizations && !isLoading && !error ? (
            // Empty state - centered welcome
            <div className="h-screen flex flex-col items-center justify-center px-4">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-foreground mb-2">{title}</h1>
                <p className="text-muted-foreground">{subtitle}</p>
              </div>
              {suggestions.length > 0 && (
                <div className="flex flex-wrap gap-2 justify-center max-w-xl">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => query(suggestion)}
                      disabled={isLoading}
                      className="px-3 py-1.5 text-sm rounded-full border bg-card hover:bg-accent transition-colors disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            // Visualizations or loading/error state
            <div className="container mx-auto px-4 py-8">
              {/* Current query */}
              {currentQuery && (
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">You asked:</p>
                    <p className="text-lg font-medium text-foreground">{currentQuery}</p>
                  </div>
                  {hasVisualizations && (
                    <button
                      onClick={clear}
                      className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
                    >
                      <RefreshCw className="h-4 w-4" />
                      Clear
                    </button>
                  )}
                </div>
              )}

              {/* Error state */}
              {error && (
                <div className="flex flex-col items-center justify-center py-16">
                  <div className="rounded-full bg-destructive/10 p-4 mb-4">
                    <AlertCircle className="h-8 w-8 text-destructive" />
                  </div>
                  <h3 className="text-lg font-medium text-foreground mb-2">
                    Something went wrong
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4 text-center max-w-md">
                    {error}
                  </p>
                  <button
                    onClick={() => query(currentQuery)}
                    className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    Try again
                  </button>
                </div>
              )}

              {/* Loading state */}
              {isLoading && (
                <div className="grid gap-6 md:grid-cols-2">
                  {[1, 2].map((i) => (
                    <div key={i} className="datalens-card p-6 animate-pulse">
                      <div className="h-4 bg-muted rounded w-1/3 mb-4" />
                      <div className="h-[200px] bg-muted rounded" />
                    </div>
                  ))}
                </div>
              )}

              {/* Visualizations */}
              {!isLoading && !error && hasVisualizations && (
                <DashboardLayout visualizations={visualizations} />
              )}
            </div>
          )}
        </main>

        {/* Floating chat input - bottom center */}
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 z-50">
          <ChatInput
            onSend={query}
            isLoading={isLoading}
            placeholder={placeholder}
          />
        </div>
      </div>
    </ThemeProvider>
  );
}
