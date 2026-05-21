import { createContext, useContext, ReactNode, useState, useEffect } from 'react';
import type { DataLensTheme, SemanticSchema, DataLensConfig } from '../types';
import { getDataLensConfig } from '../services/ConfigService';
import { createDatabasePool, fetchSemanticSchema } from '../services/SchemaService';
import { Pool } from 'pg';

export interface DataLensProviderProps {
  children: ReactNode;
  theme?: DataLensTheme;
  context?: Record<string, string | number>;
  configPath?: string; // Optional path to config file
}

interface DataLensContextValue {
  theme: DataLensTheme;
  userContext: Record<string, string | number>;
  schema: SemanticSchema | null;
  isInitialized: boolean;
  error: Error | null;
  config: DataLensConfig | null;
}

interface DatabaseContextValue {
  pool: Pool | null;
  isConnected: boolean;
  connectionError: Error | null;
}

const defaultTheme: DataLensTheme = {
  primaryColor: '#3B82F6',
  secondaryColor: '#10B981',
  backgroundColor: '#FFFFFF',
  textColor: '#1F2937',
};

const DataLensContext = createContext<DataLensContextValue | null>(null);
const DatabaseContext = createContext<DatabaseContextValue | null>(null);

export function useDataLens(): DataLensContextValue {
  const context = useContext(DataLensContext);
  if (!context) {
    throw new Error('useDataLens must be used within a DataLensProvider');
  }
  return context;
}

export function useDatabase(): DatabaseContextValue {
  const context = useContext(DatabaseContext);
  if (!context) {
    throw new Error('useDatabase must be used within a DataLensProvider');
  }
  return context;
}

export function DataLensProvider({
  children,
  theme,
  context: userContext = {},
  configPath,
}: DataLensProviderProps) {
  const [schema, setSchema] = useState<SemanticSchema | null>(null);
  const [config, setConfig] = useState<DataLensConfig | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [pool, setPool] = useState<Pool | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<Error | null>(null);

  useEffect(() => {
    let dbPool: Pool | null = null;

    async function initializeConfig() {
      try {
        // Initialize ConfigService - read env vars and config file
        const dataLensConfig = getDataLensConfig(process.env, configPath);
        setConfig(dataLensConfig);

        // Initialize database connection pool
        try {
          dbPool = createDatabasePool(dataLensConfig.database);
          setPool(dbPool);
          
          // Test the connection
          const client = await dbPool.connect();
          client.release();
          
          setIsConnected(true);
          setConnectionError(null);
        } catch (dbErr) {
          const dbError = dbErr as Error;
          setConnectionError(dbError);
          setIsConnected(false);
          throw new Error(`Database connection failed: ${dbError.message}`);
        }

        // Initialize SchemaService - fetch semantic schema
        const semanticSchema = await fetchSemanticSchema(dbPool, dataLensConfig.tables);
        setSchema(semanticSchema);

        setIsInitialized(true);
      } catch (err) {
        setError(err as Error);
        setIsInitialized(false);
      }
    }

    initializeConfig();

    // Cleanup function to close database pool on unmount
    return () => {
      if (dbPool) {
        const endPromise = dbPool.end();
        if (endPromise && typeof endPromise.catch === 'function') {
          endPromise.catch((err) => {
            console.error('Error closing database pool:', err);
          });
        }
      }
    };
  }, [configPath]);

  const value: DataLensContextValue = {
    theme: { ...defaultTheme, ...theme },
    userContext,
    schema,
    isInitialized,
    error,
    config,
  };

  const databaseValue: DatabaseContextValue = {
    pool,
    isConnected,
    connectionError,
  };

  return (
    <DataLensContext.Provider value={value}>
      <DatabaseContext.Provider value={databaseValue}>
        {children}
      </DatabaseContext.Provider>
    </DataLensContext.Provider>
  );
}
