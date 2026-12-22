import { useState, useEffect, useCallback } from 'react';
import { fetchWithAuthRetry } from '../utils/safeStorage';

export interface ServerHealthSnapshot {
  status: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    mode: string;
    isSqlConfigured: boolean;
    pingMs: number;
    schemaReady?: boolean;
    missingTablesCount?: number;
  };
  system?: {
    nodeVersion: string;
    rssMb: number;
    heapUsedMb: number;
  };
}

export function useServerHealth(enabled = true) {
  const [health, setHealth] = useState<ServerHealthSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithAuthRetry('/api/health', { method: 'GET' });
      if (!res.ok) {
        setError(`HTTP ${res.status}`);
        return;
      }
      const data = await res.json();
      setHealth(data);
    } catch {
      setError('সার্ভারের সাথে সংযোগ পাওয়া যায়নি');
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (enabled) {
      void refresh();
    }
  }, [enabled, refresh]);

  return { health, loading, error, refresh };
}
