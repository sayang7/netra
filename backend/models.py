from __future__ import annotations
from pydantic import BaseModel, Field
from typing import Optional


class IncidentOut(BaseModel):
    id: str
    cause: str
    lat: float
    lng: float
    address: str
    corridor: Optional[str]
    zone: Optional[str]
    closure: bool
    impact: float
    tier: str
    manpower: int
    clearance: int
    old_priority: str


class TriageItem(BaseModel):
    rank: int
    id: str
    cause: str
    address: str
    tier: str
    impact: float
    manpower: int
    clearance: int
    corridor: Optional[str]
    closure: bool
    old_priority: str


class HotspotOut(BaseModel):
    name: str
    count: int


class CauseClearanceOut(BaseModel):
    cause: str
    median_minutes: float


class EventOut(BaseModel):
    name: str
    venue: str
    lat: float
    lng: float
    expected: int
    capacity: int
    cause: str


class EventAssessRequest(BaseModel):
    name: str
    lat: float
    lng: float
    expected_crowd: int
    capacity: int


class EventAssessResponse(BaseModel):
    name: str
    overcapacity: bool
    ratio: float
    nearby_incidents: int
    recommended_manpower: int
    alert_level: str
    message: str


class DispatchRequest(BaseModel):
    incident_id: str
    message: str
    units: int
    channel: str = "ALL"


class DispatchResponse(BaseModel):
    incident_id: str
    dispatched: bool
    message: str
    timestamp: str
    voice_text: str


class DeliveryImpactOut(BaseModel):
    affected_corridors: int
    high_impact_incidents: int
    estimated_delay_min: float
    reroute_recommended: bool


class MetricsOut(BaseModel):
    model_name: str
    mae_minutes: float
    r2: float
    training_samples: int
    active_incidents: int
    critical_count: int
    high_count: int
    moderate_count: int
    low_count: int


class Meta(BaseModel):
    active: int
    closed: int
    generated_at: str


# ── Patterns ────────────────────────────────────────────────────────────────

class PatternHour(BaseModel):
    hour: int
    count: int


class PatternZone(BaseModel):
    zone: str
    total: int
    critical: int
    high: int


class PatternsOut(BaseModel):
    by_hour: list[PatternHour]
    by_zone: list[PatternZone]
    peak_hour: int
    peak_hour_count: int
    busiest_zone: str
    cause_summary: dict[str, int]
    corridor_summary: dict[str, int]


# ── V5: Situations ──────────────────────────────────────────────────────────

class SituationOut(BaseModel):
    id: str
    name: str
    center_lat: float
    center_lng: float
    radius_km: float
    incident_count: int
    tier_breakdown: dict[str, int]
    dominant_cause: str
    dominant_corridor: str
    total_closures: int
    risk_score: float
    risk_level: str
    recommended_manpower: int
    deployed_manpower: int
    nearest_stations: list[dict]
    historical_context: str
    hour_relevance: float
    zone: str
    incident_ids: list[str]


class CorridorCongestionOut(BaseModel):
    name: str
    level: str
    incident_count: int
    closure_count: int
    color: str
    segments: list[list[float]]  # [[lat, lng], ...]


class CityBriefOut(BaseModel):
    status: str
    status_color: str
    total_situations: int
    critical_situations: int
    total_officers_recommended: int
    total_officers_deployed: int
    peak_risk_window: str
    top_situations: list[str]
    voice_brief: str


# ── V5: Weather ─────────────────────────────────────────────────────────────

class WeatherOut(BaseModel):
    temp_c: float
    condition: str
    icon: str
    rain_mm: float
    wind_kph: float
    humidity: int
    rain_impact_multiplier: float
    alert: str


# ── V5: Live Feed ────────────────────────────────────────────────────────────

class LiveFeedItemOut(BaseModel):
    timestamp: str
    description: str
    location: str
    cause: str
    severity: str


# ── AI Chat ──────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    message: str = Field(..., max_length=500)
    lang: str = Field(default="en", pattern="^(en|hi|kn)$")


class ChatResponse(BaseModel):
    response: str
    timestamp: str


# ── News ─────────────────────────────────────────────────────────────────────

class NewsItem(BaseModel):
    title: str
    source: str
    link: str
    published: str


# ── Full response ─────────────────────────────────────────────────────────────

class FullDataResponse(BaseModel):
    meta: Meta
    incidents: list[IncidentOut]
    events: list[EventOut]
    hotspots: list[HotspotOut]
    cause_clearance: list[CauseClearanceOut]
    patterns: PatternsOut
    bounds: dict
    situations: list[SituationOut]
    corridor_congestion: list[CorridorCongestionOut]
    city_brief: CityBriefOut
    weather: Optional[WeatherOut]
    live_feed: list[LiveFeedItemOut]
