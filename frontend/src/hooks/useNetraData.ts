'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import type { NetraData } from '@/lib/types';

const FALLBACK_URL = '/netra_data.json';
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8002') + '/data';
const REFRESH_INTERVAL = 30_000;

export function useNetraData() {
  const [data, setData] = useState<NetraData | null>(null);
  const [source, setSource] = useState<'api' | 'fallback' | null>(null);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(API_URL, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
      if (!res.ok) throw new Error('api-error');
      const json: NetraData = await res.json();
      setData(json);
      setSource('api');
    } catch {
      try {
        const res = await fetch(FALLBACK_URL);
        const json: NetraData = await res.json();
        setData(json);
        setSource('fallback');
      } catch {
        // no data
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    intervalRef.current = setInterval(load, REFRESH_INTERVAL);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [load]);

  return { data, source, loading, reload: load };
}
