'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from './auth';

/**
 * Load one authenticated resource with loading / error / reload states.
 *
 * `fetcher` receives the bearer token. `setData` lets a mutation replace the
 * cached value with the server's answer without a second round-trip.
 */
export function useAuthed<T>(fetcher: (token: string) => Promise<T>) {
  const { getToken } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not signed in');
      setData(await fetcherRef.current(token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Run a mutation with the token; its result replaces the cached data when given. */
  const mutate = useCallback(
    async <R,>(fn: (token: string) => Promise<R>, pick?: (result: R) => T): Promise<R> => {
      const token = await getToken();
      if (!token) throw new Error('Not signed in');
      const result = await fn(token);
      if (pick) setData(pick(result));
      return result;
    },
    [getToken],
  );

  return { data, error, loading, reload, mutate, setData };
}
