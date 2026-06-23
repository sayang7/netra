import type { Incident, TriageItem, Hotspot, CauseClearance, Event, Metrics, DispatchResponse, NetraData, NewsItem } from './types';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8002';

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return res.json() as Promise<T>;
}

export const api = {
  triage: (limit = 50) => get<TriageItem[]>(`/triage?limit=${limit}`),
  incidents: (params?: Record<string, string>) => {
    const q = params ? '?' + new URLSearchParams(params).toString() : '';
    return get<Incident[]>(`/incidents${q}`);
  },
  hotspots: (limit = 20) => get<Hotspot[]>(`/hotspots?limit=${limit}`),
  causeClearance: () => get<CauseClearance[]>('/cause-clearance'),
  events: () => get<Event[]>('/events'),
  metrics: () => get<Metrics>('/metrics'),
  data: () => get<NetraData>('/data'),
  news: () => get<NewsItem[]>('/news'),
  dispatch: (incident_id: string, message: string, units: number) =>
    fetch(`${BASE}/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ incident_id, message, units }),
    }).then(r => r.json() as Promise<DispatchResponse>),
  chat: (message: string, lang = 'en') =>
    fetch(`${BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, lang }),
    }).then(r => {
      if (!r.ok) throw new Error(`chat → ${r.status}`);
      return r.json() as Promise<{ response: string; timestamp: string }>;
    }),
};
