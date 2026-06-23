export type Tier = 'critical' | 'high' | 'moderate' | 'low';

export interface Incident {
  id: string;
  cause: string;
  lat: number;
  lng: number;
  address: string;
  corridor: string | null;
  zone: string | null;
  closure: boolean;
  impact: number;
  tier: Tier;
  manpower: number;
  clearance: number;
  old_priority: string;
}

export interface TriageItem {
  rank: number;
  id: string;
  cause: string;
  address: string;
  tier: Tier;
  impact: number;
  manpower: number;
  clearance: number;
  corridor: string | null;
  closure: boolean;
  old_priority: string;
}

export interface Hotspot {
  name: string;
  count: number;
}

export interface CauseClearance {
  cause: string;
  median_minutes: number;
}

export interface Event {
  name: string;
  venue: string;
  lat: number;
  lng: number;
  expected: number;
  capacity: number;
  cause: string;
}

export interface Metrics {
  model_name: string;
  mae_minutes: number;
  r2: number;
  training_samples: number;
  active_incidents: number;
  critical_count: number;
  high_count: number;
  moderate_count: number;
  low_count: number;
}

export interface DispatchResponse {
  incident_id: string;
  dispatched: boolean;
  message: string;
  timestamp: string;
  voice_text: string;
}

export interface PatternHour {
  hour: number;
  count: number;
}

export interface PatternZone {
  zone: string;
  total: number;
  critical: number;
  high: number;
}

export interface Patterns {
  by_hour: PatternHour[];
  by_zone: PatternZone[];
  peak_hour: number;
  peak_hour_count: number;
  busiest_zone: string;
  cause_summary: Record<string, number>;
  corridor_summary: Record<string, number>;
}

export interface NewsItem {
  title: string;
  source: string;
  link: string;
  published: string;
}

// V5: Command Intelligence types

export interface NearestStation {
  name: string;
  zone: string;
  dist: number;
  eta: number;
}

export interface Situation {
  id: string;
  name: string;
  center_lat: number;
  center_lng: number;
  radius_km: number;
  incident_count: number;
  tier_breakdown: Record<string, number>;
  dominant_cause: string;
  dominant_corridor: string;
  total_closures: number;
  risk_score: number;
  risk_level: string;
  recommended_manpower: number;
  deployed_manpower: number;
  nearest_stations: NearestStation[];
  historical_context: string;
  hour_relevance: number;
  zone: string;
  incident_ids: string[];
}

export interface CorridorCongestion {
  name: string;
  level: string;
  incident_count: number;
  closure_count: number;
  color: string;
  segments: [number, number][];
}

export interface CityBrief {
  status: string;
  status_color: string;
  total_situations: number;
  critical_situations: number;
  total_officers_recommended: number;
  total_officers_deployed: number;
  peak_risk_window: string;
  top_situations: string[];
  voice_brief: string;
}

export interface Weather {
  temp_c: number;
  condition: string;
  icon: string;
  rain_mm: number;
  wind_kph: number;
  humidity: number;
  rain_impact_multiplier: number;
  alert: string;
}

export interface LiveFeedItem {
  timestamp: string;
  description: string;
  location: string;
  cause: string;
  severity: string;
}

export interface NetraData {
  meta: { active: number; closed: number; generated_at: string };
  incidents: Incident[];
  events: Event[];
  hotspots: Hotspot[];
  cause_clearance: CauseClearance[];
  patterns?: Patterns;
  bounds: { latmin: number; latmax: number; lngmin: number; lngmax: number };
  situations: Situation[];
  corridor_congestion: CorridorCongestion[];
  city_brief: CityBrief;
  weather: Weather | null;
  live_feed: LiveFeedItem[];
}
