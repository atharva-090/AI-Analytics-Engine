import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { DataLensProvider, useDataLens, useDatabase } from './DataLensProvider';
import type { ReactNode } from 'react';
import * as ConfigService from '../services/ConfigService';
import * as SchemaService from '../services/SchemaService';

// Mock the services
vi.mock('../services/ConfigService');
vi.mock('../services/SchemaService');

describe('DataLensProvider - Config Context', () => {
  const mockConfig = {
    database: {
      host: 'localhost',
      port: 5432,
      user: 'testuser',
      password: 'testpass',
      database: 'testdb',
    },
    tables: [
      {
        name: 'users',
        description: 'User table',
        columns: [
          { name: 'id', description: 'User ID' },
          { name: 'name', description: 'User name' },
        ],
      },
    ],
  };

  const mockSchema = {
    dialect: 'postgresql' as const,
    tables: [
      {
        name: 'users',
        description: 'User table',
        columns: [
          {
            name: 'id',
            type: 'integer',
            isPrimaryKey: true,
            isForeignKey: false,
            isNullable: false,
            description: 'User ID',
          },
          {
            name: 'name',
            type: 'text',
            isPrimaryKey: false,
            isForeignKey: false,
            isNullable: false,
            description: 'User name',
          },
        ],
      },
    ],
    relationships: [],
  };

  let mockClient: any;
  let mockPool: any;

  beforeEach(() => {
    vi.clearAllMocks();
    
    mockClient = {
      release: vi.fn(),
    };

    mockPool = {
      end: vi.fn().mockResolvedValue(undefined),
      query: vi.fn(),
      connect: vi.fn().mockResolvedValue(mockClient),
    };
    
    vi.spyOn(ConfigService, 'getDataLensConfig').mockReturnValue(mockConfig);
    vi.spyOn(SchemaService, 'createDatabasePool').mockReturnValue(mockPool as any);
    vi.spyOn(SchemaService, 'fetchSemanticSchema').mockResolvedValue(mockSchema);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should initialize ConfigService and expose config', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider>{children}</DataLensProvider>
    );

    const { result } = renderHook(() => useDataLens(), { wrapper });

    await waitFor(() => {
      expect(result.current.isInitialized).toBe(true);
    });

    expect(ConfigService.getDataLensConfig).toHaveBeenCalledWith(process.env, undefined);
    expect(result.current.config).toEqual(mockConfig);
  });

  it('should initialize SchemaService and expose semantic schema', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider>{children}</DataLensProvider>
    );

    const { result } = renderHook(() => useDataLens(), { wrapper });

    await waitFor(() => {
      expect(result.current.isInitialized).toBe(true);
    });

    expect(SchemaService.createDatabasePool).toHaveBeenCalledWith(mockConfig.database);
    expect(SchemaService.fetchSemanticSchema).toHaveBeenCalledWith(mockPool, mockConfig.tables);
    expect(result.current.schema).toEqual(mockSchema);
  });

  it('should pass configPath to getDataLensConfig when provided', async () => {
    const customConfigPath = '/custom/path/config.json';
    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider configPath={customConfigPath}>{children}</DataLensProvider>
    );

    renderHook(() => useDataLens(), { wrapper });

    await waitFor(() => {
      expect(ConfigService.getDataLensConfig).toHaveBeenCalledWith(process.env, customConfigPath);
    });
  });

  it('should handle initialization errors gracefully', async () => {
    const mockError = new Error('Connection refused');
    const failingPool = {
      ...mockPool,
      connect: vi.fn().mockRejectedValue(mockError),
    };
    vi.spyOn(SchemaService, 'createDatabasePool').mockReturnValue(failingPool as any);

    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider>{children}</DataLensProvider>
    );

    const { result } = renderHook(() => useDataLens(), { wrapper });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });

    expect(result.current.isInitialized).toBe(false);
    expect(result.current.schema).toBeNull();
    expect(result.current.error?.message).toContain('Database connection failed');
  });

  it('should cleanup database pool on unmount', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider>{children}</DataLensProvider>
    );

    const { unmount } = renderHook(() => useDataLens(), { wrapper });

    await waitFor(() => {
      expect(SchemaService.createDatabasePool).toHaveBeenCalled();
    });

    unmount();

    await waitFor(() => {
      expect(mockPool.end).toHaveBeenCalled();
    });
  });

  it('should merge provided theme with default theme', async () => {
    const customTheme = {
      primaryColor: '#FF0000',
      secondaryColor: '#00FF00',
      backgroundColor: '#FFFFFF',
      textColor: '#1F2937',
    };

    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider theme={customTheme}>{children}</DataLensProvider>
    );

    const { result } = renderHook(() => useDataLens(), { wrapper });

    expect(result.current.theme).toEqual({
      primaryColor: '#FF0000',
      secondaryColor: '#00FF00',
      backgroundColor: '#FFFFFF',
      textColor: '#1F2937',
    });
  });

  it('should expose user context', async () => {
    const userContext = { branch_id: 123, user_id: 456 };

    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider context={userContext}>{children}</DataLensProvider>
    );

    const { result } = renderHook(() => useDataLens(), { wrapper });

    expect(result.current.userContext).toEqual(userContext);
  });
});

describe('DataLensProvider - Database Context', () => {
  const mockConfig = {
    database: {
      host: 'localhost',
      port: 5432,
      user: 'testuser',
      password: 'testpass',
      database: 'testdb',
    },
    tables: [
      {
        name: 'users',
        description: 'User table',
      },
    ],
  };

  const mockSchema = {
    dialect: 'postgresql' as const,
    tables: [],
    relationships: [],
  };

  let mockClient: any;
  let mockPool: any;

  beforeEach(() => {
    vi.clearAllMocks();
    
    mockClient = {
      release: vi.fn(),
    };

    mockPool = {
      end: vi.fn().mockResolvedValue(undefined),
      query: vi.fn(),
      connect: vi.fn().mockResolvedValue(mockClient),
    };
    
    vi.spyOn(ConfigService, 'getDataLensConfig').mockReturnValue(mockConfig);
    vi.spyOn(SchemaService, 'createDatabasePool').mockReturnValue(mockPool as any);
    vi.spyOn(SchemaService, 'fetchSemanticSchema').mockResolvedValue(mockSchema);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should initialize database pool and expose it via useDatabase', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider>{children}</DataLensProvider>
    );

    const { result } = renderHook(() => useDatabase(), { wrapper });

    await waitFor(() => {
      expect(result.current.isConnected).toBe(true);
    });

    expect(SchemaService.createDatabasePool).toHaveBeenCalledWith(mockConfig.database);
    expect(result.current.pool).toBe(mockPool);
    expect(result.current.connectionError).toBeNull();
  });

  it('should test database connection on initialization', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider>{children}</DataLensProvider>
    );

    renderHook(() => useDatabase(), { wrapper });

    await waitFor(() => {
      expect(mockPool.connect).toHaveBeenCalled();
    });

    expect(mockClient.release).toHaveBeenCalled();
  });

  it('should handle database connection errors gracefully', async () => {
    const connectionError = new Error('Connection refused');
    const failingPool = {
      ...mockPool,
      connect: vi.fn().mockRejectedValue(connectionError),
    };

    vi.spyOn(SchemaService, 'createDatabasePool').mockReturnValue(failingPool as any);

    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider>{children}</DataLensProvider>
    );

    const { result } = renderHook(() => useDatabase(), { wrapper });

    await waitFor(() => {
      expect(result.current.connectionError).toBeTruthy();
    });

    expect(result.current.isConnected).toBe(false);
    expect(result.current.connectionError?.message).toContain('Connection refused');
  });

  it('should throw error when useDatabase is used outside DataLensProvider', () => {
    expect(() => {
      renderHook(() => useDatabase());
    }).toThrow('useDatabase must be used within a DataLensProvider');
  });

  it('should cleanup database pool on unmount', async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <DataLensProvider>{children}</DataLensProvider>
    );

    const { unmount } = renderHook(() => useDatabase(), { wrapper });

    await waitFor(() => {
      expect(mockPool.connect).toHaveBeenCalled();
    });

    unmount();

    await waitFor(() => {
      expect(mockPool.end).toHaveBeenCalled();
    });
  });
});
