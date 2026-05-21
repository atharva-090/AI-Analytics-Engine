import { useState, useEffect, useRef, FormEvent } from 'react';
import type { ChatMessage, Dashboard, CardVisual, ChartVisual, TextVisual } from '../types';
import { useDataLens, useDatabase } from './DataLensProvider';
import {
  sendPhase1Request,
  sendPhase2Request,
  executeSqlQueries,
  replaceSqlParameters,
  BackendUnreachableError,
  InvalidResponseError,
} from '../services/QueryService';
import { LoadingSkeleton } from './LoadingSkeleton';
import { Card } from './Card';
import { Chart } from './Chart';
import { Text } from './Text';
import './DataLensChat.css';

export interface DataLensChatProps {
  placeholder?: string;
  welcomeMessage?: string;
  className?: string;
}

export function DataLensChat({
  placeholder = 'Ask a question about your data...',
  welcomeMessage = 'Hello! Ask me anything about your data.',
  className = '',
}: DataLensChatProps) {
  // Get context from providers
  const { theme, userContext, schema, isInitialized, error: initError } = useDataLens();
  const { pool, isConnected, connectionError } = useDatabase();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: welcomeMessage,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest message
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Add a message to the chat history
  const addMessage = (message: ChatMessage) => {
    setMessages((prev) => [...prev, message]);
  };

  // Add an assistant message with optional dashboard or error
  const addAssistantMessage = (content: string, dashboard?: Dashboard, error?: string) => {
    const assistantMessage: ChatMessage = {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      content,
      timestamp: new Date(),
      dashboard,
      error,
    };
    addMessage(assistantMessage);
  };

  // Get chat history for context (excludes welcome message and loading states)
  const getChatHistory = (): ChatMessage[] => {
    return messages.filter((msg) => msg.id !== 'welcome' && !msg.isLoading);
  };

  /**
   * Group visuals by row number and render them with proper layout
   * Requirements: 9.1, 9.5, 9.6
   */
  const renderDashboard = (dashboard: Dashboard) => {
    // Group visuals by row number
    const visualsByRow = new Map<number, typeof dashboard.visuals>();
    
    dashboard.visuals.forEach((visual) => {
      const rowVisuals = visualsByRow.get(visual.row) || [];
      rowVisuals.push(visual);
      visualsByRow.set(visual.row, rowVisuals);
    });

    // Sort rows by row number
    const sortedRows = Array.from(visualsByRow.entries()).sort(([rowA], [rowB]) => rowA - rowB);

    return (
      <div className="datalens-dashboard">
        {sortedRows.map(([rowNumber, rowVisuals]) => {
          // Sort visuals within row by position_in_row
          const sortedVisuals = [...rowVisuals].sort(
            (a, b) => a.position_in_row - b.position_in_row
          );

          return (
            <div key={rowNumber} className="datalens-dashboard-row">
              {sortedVisuals.map((visual) => (
                <div
                  key={visual.query_id}
                  className="datalens-visual-container"
                  style={{ flex: `0 0 ${visual.screen_percentage}%` }}
                >
                  {renderVisual(visual)}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    );
  };

  /**
   * Render individual visual component based on display_type
   * Requirements: 9.2, 9.3, 9.4
   */
  const renderVisual = (visual: Dashboard['visuals'][0]) => {
    switch (visual.display_type) {
      // Render Card component for card visuals (Task 11.1)
      case 'card':
        return <Card visual={visual as CardVisual} />;

      // Render Chart component for chart visuals (Task 12.1)
      case 'chart':
        return <Chart visual={visual as ChartVisual} />;

      // Render Text component for text visuals (Task 13.1)
      case 'text':
        return <Text visual={visual as TextVisual} />;

      default:
        // Exhaustive check - this should never happen with current types
        return null;
    }
  };

  /**
   * Main query submission flow
   * Requirements: 3.2, 3.4, 3.5
   * Flow: Phase 1 → Execute SQL → Phase 2 → Render Dashboard
   */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    // Check if SDK is properly initialized
    if (!isInitialized || !schema) {
      setError('SDK is not initialized. Please check your configuration.');
      return;
    }

    if (!isConnected || !pool) {
      setError('Database connection is not available. Please check your database configuration.');
      return;
    }

    // Clear any previous errors
    setError(null);

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    const userQuery = input.trim();
    addMessage(userMessage);
    setInput('');
    setIsLoading(true);

    try {
      // Step 1: Call Phase 1 - Query Decomposition and SQL Generation
      const chatHistory = getChatHistory();
      const phase1Response = await sendPhase1Request(
        userQuery,
        chatHistory,
        schema,
        theme
      );

      // Step 2: Execute SQL queries with parameter replacement
      const queriesWithReplacedParams = phase1Response.queries.map((query) => ({
        ...query,
        sql: replaceSqlParameters(query.sql, userContext),
      }));

      const queryResults = await executeSqlQueries(pool, queriesWithReplacedParams);

      // Step 3: Call Phase 2 - Layout Planning and Visual Generation
      const phase2Response = await sendPhase2Request(
        userQuery,
        queryResults,
        theme
      );

      // Step 4: Render dashboard in chat
      setIsLoading(false);
      addAssistantMessage(
        'Here are your results:',
        phase2Response.dashboard
      );
    } catch (err) {
      // Handle errors at each step (Requirements: 3.4)
      setIsLoading(false);

      if (err instanceof BackendUnreachableError) {
        // Backend connection error
        addAssistantMessage('', undefined, err.message);
      } else if (err instanceof InvalidResponseError) {
        // Invalid JSON response from backend
        addAssistantMessage('', undefined, err.message);
      } else if (err instanceof Error) {
        // SQL execution errors or other errors
        const errorMessage = err.message.includes('Query failed')
          ? err.message
          : `An error occurred: ${err.message}`;
        addAssistantMessage('', undefined, errorMessage);
      } else {
        // Unknown error
        addAssistantMessage('', undefined, 'An unexpected error occurred. Please try again.');
      }
    }
  };

  // Display initialization errors
  if (initError) {
    return (
      <div className={`datalens-chat ${className}`}>
        <div className="datalens-error">
          Initialization Error: {initError.message}
        </div>
      </div>
    );
  }

  if (connectionError) {
    return (
      <div className={`datalens-chat ${className}`}>
        <div className="datalens-error">
          Database Connection Error: {connectionError.message}
        </div>
      </div>
    );
  }

  return (
    <div className={`datalens-chat ${className}`}>
      <div className="datalens-chat-messages">
        {messages.map((message) => (
          <div key={message.id} className={`datalens-message datalens-message-${message.role}`}>
            <div className="datalens-message-content">{message.content}</div>
            {message.error && (
              <div className="datalens-message-error">Error: {message.error}</div>
            )}
            {message.dashboard && (
              <div className="datalens-message-dashboard">
                {renderDashboard(message.dashboard)}
              </div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="datalens-message datalens-message-assistant">
            <div className="datalens-message-content">Processing your query...</div>
            <LoadingSkeleton />
          </div>
        )}
        {error && <div className="datalens-error">{error}</div>}
        <div ref={messagesEndRef} />
      </div>
      <form className="datalens-chat-input" onSubmit={handleSubmit}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          disabled={isLoading || !isInitialized || !isConnected}
        />
        <button type="submit" disabled={isLoading || !input.trim() || !isInitialized || !isConnected}>
          Send
        </button>
      </form>
    </div>
  );
}
