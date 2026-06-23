from __future__ import annotations

import json
import math
import os
import random
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from typing import Optional

from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from models import (
    CauseClearanceOut,
    ChatRequest,
    ChatResponse,
    CityBriefOut,
    CorridorCongestionOut,
    DeliveryImpactOut,
    DispatchRequest,
    DispatchResponse,
    EventAssessRequest,
    EventAssessResponse,
    EventOut,
    FullDataResponse,
    HotspotOut,
    IncidentOut,
    LiveFeedItemOut,
    Meta,
    MetricsOut,
    NewsItem,
    PatternHour,
    PatternZone,
    PatternsOut,
    SituationOut,
    TriageItem,
    WeatherOut,
)
from pipeline import get_data

app = FastAPI(title="NETRA API", version="5.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

BOUNDS = {
    "latmin": 12.80, "latmax": 13.27,
    "lngmin": 77.31, "lngmax": 77.77,
}

# ── Helpers ──────────────────────────────────────────────────────────────────

def _inc_out(inc) -> IncidentOut:
    return IncidentOut(
        id=inc.id, cause=inc.cause, lat=inc.lat, lng=inc.lng,
        address=inc.loc, corridor=inc.corridor or None,
        zone=inc.zone or None, closure=inc.closure,
        impact=inc.impact, tier=inc.tier, manpower=inc.manpower,
        clearance=inc.clearance, old_priority=inc.old_priority,
    )


def _event_out(e) -> EventOut:
    return EventOut(
        name=e.name, venue=e.venue, lat=e.lat, lng=e.lng,
        expected=e.expected, capacity=e.capacity, cause=e.cause,
    )


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlng / 2) ** 2
    )
    return R * 2 * math.asin(math.sqrt(max(0, a)))


def _patterns_out(data) -> PatternsOut:
    p = data.patterns
    if p is None:
        return PatternsOut(
            by_hour=[PatternHour(hour=h, count=0) for h in range(24)],
            by_zone=[], peak_hour=8, peak_hour_count=0,
            busiest_zone="Unknown", cause_summary={}, corridor_summary={},
        )
    return PatternsOut(
        by_hour=[PatternHour(hour=h.hour, count=h.count) for h in p.by_hour],
        by_zone=[PatternZone(zone=z.zone, total=z.total, critical=z.critical, high=z.high) for z in p.by_zone],
        peak_hour=p.peak_hour, peak_hour_count=p.peak_hour_count,
        busiest_zone=p.busiest_zone, cause_summary=p.cause_summary,
        corridor_summary=p.corridor_summary,
    )


def _situation_out(s) -> SituationOut:
    return SituationOut(
        id=s.id, name=s.name, center_lat=s.center_lat, center_lng=s.center_lng,
        radius_km=s.radius_km, incident_count=s.incident_count,
        tier_breakdown=s.tier_breakdown, dominant_cause=s.dominant_cause,
        dominant_corridor=s.dominant_corridor, total_closures=s.total_closures,
        risk_score=s.risk_score, risk_level=s.risk_level,
        recommended_manpower=s.recommended_manpower,
        deployed_manpower=s.deployed_manpower,
        nearest_stations=s.nearest_stations,
        historical_context=s.historical_context,
        hour_relevance=s.hour_relevance, zone=s.zone,
        incident_ids=s.incident_ids,
    )


def _corridor_out(c) -> CorridorCongestionOut:
    return CorridorCongestionOut(
        name=c.name, level=c.level, incident_count=c.incident_count,
        closure_count=c.closure_count, color=c.color,
        segments=[[lat, lng] for lat, lng in c.segments],
    )


def _city_brief_out(b) -> CityBriefOut:
    return CityBriefOut(
        status=b.status, status_color=b.status_color,
        total_situations=b.total_situations, critical_situations=b.critical_situations,
        total_officers_recommended=b.total_officers_recommended,
        total_officers_deployed=b.total_officers_deployed,
        peak_risk_window=b.peak_risk_window, top_situations=b.top_situations,
        voice_brief=b.voice_brief,
    )


# ── Weather cache ─────────────────────────────────────────────────────────────

_weather_cache: Optional[dict] = None
_weather_cache_ts: float = 0.0
WEATHER_CACHE_TTL = 300  # 5 minutes


def _fetch_weather() -> WeatherOut:
    global _weather_cache, _weather_cache_ts
    now = time.time()
    if _weather_cache and now - _weather_cache_ts < WEATHER_CACHE_TTL:
        return WeatherOut(**_weather_cache)

    try:
        req = urllib.request.Request(
            "https://wttr.in/Bengaluru?format=j1",
            headers={"User-Agent": "NETRA/5.0 (traffic command)"},
        )
        with urllib.request.urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read())

        current = data["current_condition"][0]
        temp_c = float(current.get("temp_C", 28))
        rain_mm = float(current.get("precipMM", 0))
        wind_kph = float(current.get("windspeedKmph", 0))
        humidity = int(current.get("humidity", 60))
        condition = current["weatherDesc"][0]["value"] if current.get("weatherDesc") else "Clear"

        if rain_mm == 0:
            icon, rain_impact_multiplier, alert = "☀️", 1.0, ""
        elif rain_mm < 5:
            icon, rain_impact_multiplier = "🌧", 1.4
            alert = "RAIN ALERT — Historical data shows 40% more incidents during rain"
        else:
            icon, rain_impact_multiplier = "⛈", 1.8
            alert = "HEAVY RAIN — Incident risk elevated 80%. Deploy additional units."

        result = {
            "temp_c": temp_c, "condition": condition, "icon": icon,
            "rain_mm": rain_mm, "wind_kph": wind_kph, "humidity": humidity,
            "rain_impact_multiplier": rain_impact_multiplier, "alert": alert,
        }
        _weather_cache = result
        _weather_cache_ts = now
        return WeatherOut(**result)
    except Exception:
        return WeatherOut(
            temp_c=0.0, condition="Unknown", icon="—", rain_mm=0.0,
            wind_kph=0.0, humidity=0, rain_impact_multiplier=1.0, alert="",
        )


# ── Live feed builder ─────────────────────────────────────────────────────────

_SEVERITY_MAP = {
    "accident": "high", "protest": "high", "public_event": "high",
    "congestion": "moderate", "construction": "moderate", "procession": "moderate",
    "vehicle_breakdown": "low", "road_conditions": "low", "pot_holes": "low",
    "debris": "low", "tree_fall": "low", "water_logging": "low",
}

_CAUSE_LABEL = {
    "accident": "Accident", "protest": "Protest", "public_event": "Public Event",
    "congestion": "Traffic Congestion", "construction": "Road Construction",
    "procession": "Procession", "vehicle_breakdown": "Vehicle Breakdown",
    "road_conditions": "Road Damage", "pot_holes": "Pothole",
    "debris": "Road Debris", "tree_fall": "Tree Fall",
    "water_logging": "Waterlogging", "vip_movement": "VIP Movement",
    "fog / low visibility": "Low Visibility", "others": "Incident",
    "test_demo": "Test",
}


def _build_live_feed() -> list[LiveFeedItemOut]:
    data = get_data()
    candidates = data.live_feed_candidates
    if not candidates:
        return []

    now_ist = datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)
    hour_ist = now_ist.hour
    hours_window = {(hour_ist - 1) % 24, hour_ist, (hour_ist + 1) % 24}

    window = [c for c in candidates if c.hour_ist in hours_window]
    if not window:
        window = candidates

    seed = now_ist.minute
    rng = random.Random(seed)
    sample = rng.sample(window, min(10, len(window)))

    items = []
    for cand in sample:
        mins_ago = rng.randint(1, 29)
        ts = (now_ist - timedelta(minutes=mins_ago)).strftime("%H:%M")
        label = _CAUSE_LABEL.get(cand.cause, cand.cause.replace("_", " ").title())
        desc = f"{label} {'— Road Closed' if cand.closure else 'reported'} at {cand.loc}"
        severity = _SEVERITY_MAP.get(cand.cause, "moderate")
        items.append(LiveFeedItemOut(
            timestamp=ts, description=desc,
            location=cand.loc, cause=cand.cause, severity=severity,
        ))

    items.sort(key=lambda x: x.timestamp, reverse=True)
    return items


# ── Existing endpoints ────────────────────────────────────────────────────────

@app.get("/incidents", response_model=list[IncidentOut])
def get_incidents(
    tier: Optional[str] = None,
    cause: Optional[str] = None,
    corridor: Optional[str] = None,
    limit: int = 500,
):
    data = get_data()
    items = data.incidents
    if tier:
        items = [i for i in items if i.tier == tier]
    if cause:
        items = [i for i in items if i.cause == cause]
    if corridor:
        items = [i for i in items if i.corridor == corridor]
    return [_inc_out(i) for i in items[:limit]]


@app.get("/triage", response_model=list[TriageItem])
def get_triage(limit: int = 50):
    data = get_data()
    ranked = sorted(data.incidents, key=lambda i: i.impact, reverse=True)
    return [
        TriageItem(
            rank=rank, id=inc.id, cause=inc.cause, address=inc.loc,
            tier=inc.tier, impact=inc.impact, manpower=inc.manpower,
            clearance=inc.clearance, corridor=inc.corridor or None,
            closure=inc.closure, old_priority=inc.old_priority,
        )
        for rank, inc in enumerate(ranked[:limit], start=1)
    ]


@app.get("/hotspots", response_model=list[HotspotOut])
def get_hotspots(limit: int = 20):
    data = get_data()
    return [HotspotOut(name=h.name, count=h.count) for h in data.hotspots[:limit]]


@app.get("/cause-clearance", response_model=list[CauseClearanceOut])
def get_cause_clearance():
    data = get_data()
    return [CauseClearanceOut(cause=c.cause, median_minutes=float(c.clearance)) for c in data.cause_clearance]


@app.get("/events", response_model=list[EventOut])
def get_events():
    data = get_data()
    return [_event_out(e) for e in data.events]


@app.post("/event/assess", response_model=EventAssessResponse)
def assess_event(req: EventAssessRequest):
    data = get_data()
    overcapacity = req.expected_crowd > req.capacity
    ratio = req.expected_crowd / max(req.capacity, 1)
    nearby = [i for i in data.incidents if _haversine_km(req.lat, req.lng, i.lat, i.lng) <= 3.0]
    nearby_count = len(nearby)
    base_mp = max(10, int(req.expected_crowd / 10_000) * 10)
    recommended_manpower = base_mp + nearby_count * 5

    if ratio >= 2.0 or (overcapacity and nearby_count > 5):
        alert_level = "CRITICAL"
        msg = (f"CAPACITY EXCEEDED {ratio:.1f}x — {nearby_count} active incidents nearby. "
               "Immediate deployment required.")
    elif ratio >= 1.2 or nearby_count > 3:
        alert_level = "HIGH"
        msg = f"Crowd ratio {ratio:.1f}x — {nearby_count} nearby incidents. Pre-position units."
    elif overcapacity:
        alert_level = "MODERATE"
        msg = f"Slight overcapacity ({ratio:.1f}x). Monitor closely."
    else:
        alert_level = "LOW"
        msg = f"Crowd within capacity. {nearby_count} nearby incidents."

    return EventAssessResponse(
        name=req.name, overcapacity=overcapacity, ratio=round(ratio, 2),
        nearby_incidents=nearby_count, recommended_manpower=recommended_manpower,
        alert_level=alert_level, message=msg,
    )


@app.post("/dispatch", response_model=DispatchResponse)
def dispatch(req: DispatchRequest):
    data = get_data()
    incident = next((i for i in data.incidents if i.id == req.incident_id), None)
    if incident is None:
        raise HTTPException(status_code=404, detail=f"Incident {req.incident_id} not found")

    ts = datetime.now(timezone.utc).isoformat()
    voice_text = (
        f"Dispatch confirmed. {req.units} units en route to {incident.loc}. "
        f"Incident: {incident.cause}. Estimated clearance: {incident.clearance} minutes."
    )
    return DispatchResponse(
        incident_id=req.incident_id, dispatched=True,
        message=req.message, timestamp=ts, voice_text=voice_text,
    )


@app.get("/delivery-impact", response_model=DeliveryImpactOut)
def delivery_impact():
    data = get_data()
    corridor_incidents = [
        i for i in data.incidents
        if i.corridor and str(i.corridor).strip() not in ("", "Non-corridor", "nan")
    ]
    high_impact = [i for i in data.incidents if i.tier in ("critical", "high")]
    affected_corridors = len(set(i.corridor for i in corridor_incidents))
    avg_delay = sum(i.clearance for i in high_impact) / max(len(high_impact), 1)
    return DeliveryImpactOut(
        affected_corridors=affected_corridors,
        high_impact_incidents=len(high_impact),
        estimated_delay_min=round(avg_delay, 1),
        reroute_recommended=affected_corridors >= 3 or len(high_impact) >= 5,
    )


@app.get("/metrics", response_model=MetricsOut)
def get_metrics():
    data = get_data()
    m = data.metrics
    tiers = [i.tier for i in data.incidents]
    return MetricsOut(
        model_name="HistGradientBoostingRegressor", mae_minutes=m.mae, r2=m.r2,
        training_samples=m.n_train, active_incidents=len(data.incidents),
        critical_count=tiers.count("critical"), high_count=tiers.count("high"),
        moderate_count=tiers.count("moderate"), low_count=tiers.count("low"),
    )


# ── V5: Intelligence endpoints ────────────────────────────────────────────────

@app.get("/situations", response_model=list[SituationOut])
def get_situations():
    return [_situation_out(s) for s in get_data().situations]


@app.get("/corridor-congestion", response_model=list[CorridorCongestionOut])
def get_corridor_congestion():
    return [_corridor_out(c) for c in get_data().corridor_congestion]


@app.get("/city-brief", response_model=CityBriefOut)
def get_city_brief():
    data = get_data()
    if data.city_brief is None:
        raise HTTPException(status_code=503, detail="City brief not available")
    return _city_brief_out(data.city_brief)


@app.get("/weather", response_model=WeatherOut)
def get_weather():
    return _fetch_weather()


@app.get("/live-feed", response_model=list[LiveFeedItemOut])
def get_live_feed():
    return _build_live_feed()


# ── Main data endpoint (single call returns everything) ───────────────────────

@app.get("/data", response_model=FullDataResponse)
def get_full_data():
    data = get_data()
    weather = _fetch_weather()
    live_feed = _build_live_feed()
    city_brief = data.city_brief

    return FullDataResponse(
        meta=Meta(
            active=len(data.incidents),
            closed=data.metrics.n_train,
            generated_at=datetime.now(timezone.utc).isoformat(),
        ),
        incidents=[_inc_out(i) for i in data.incidents],
        events=[_event_out(e) for e in data.events],
        hotspots=[HotspotOut(name=h.name, count=h.count) for h in data.hotspots],
        cause_clearance=[
            CauseClearanceOut(cause=c.cause, median_minutes=float(c.clearance))
            for c in data.cause_clearance
        ],
        patterns=_patterns_out(data),
        bounds=BOUNDS,
        situations=[_situation_out(s) for s in data.situations],
        corridor_congestion=[_corridor_out(c) for c in data.corridor_congestion],
        city_brief=_city_brief_out(city_brief) if city_brief else CityBriefOut(
            status="UNKNOWN", status_color="#4A5A6A",
            total_situations=0, critical_situations=0,
            total_officers_recommended=0, total_officers_deployed=0,
            peak_risk_window="—", top_situations=[], voice_brief="",
        ),
        weather=weather,
        live_feed=live_feed,
    )


# ── Patterns ──────────────────────────────────────────────────────────────────

@app.get("/patterns", response_model=PatternsOut)
def get_patterns():
    return _patterns_out(get_data())


# ── AI Chat ───────────────────────────────────────────────────────────────────

@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    api_key = os.environ.get("ANTHROPIC_API_KEY", "")
    if not api_key:
        raise HTTPException(status_code=503, detail="AI assistant not configured")

    try:
        import anthropic
    except ImportError:
        raise HTTPException(status_code=503, detail="anthropic package not installed")

    data = get_data()
    weather = _fetch_weather()

    # Build situation-aware context
    situations = data.situations
    city_brief = data.city_brief

    sit_lines = "\n".join(
        f"  • [{s.risk_level.upper()}] {s.name}: {s.incident_count} incidents, "
        f"{s.deployed_manpower}/{s.recommended_manpower} officers, "
        f"{s.total_closures} closures"
        + (" ⚡SURGE" if s.hour_relevance > 1.5 else "")
        for s in situations[:8]
    )

    weather_line = (
        f"Weather: {weather.condition}, {weather.temp_c}°C, rain {weather.rain_mm}mm"
        + (f" — {weather.alert}" if weather.alert else "")
    )

    status_line = (
        f"City status: {city_brief.status if city_brief else 'UNKNOWN'} — "
        f"{city_brief.total_situations if city_brief else 0} situations, "
        f"{city_brief.critical_situations if city_brief else 0} critical"
    ) if city_brief else ""

    lang_instruction = {
        "hi": "Respond in Hindi (Devanagari script).",
        "kn": "Respond in Kannada.",
        "en": "Respond in English.",
    }.get(req.lang, "Respond in English.")

    system = f"""You are NETRA, the AI command advisor for Bengaluru Traffic Police.
You have real-time access to command intelligence data.

{status_line}
{weather_line}

TOP SITUATIONS (by risk):
{sit_lines}

TOTAL ACTIVE: {len(data.incidents)} incidents ({sum(1 for i in data.incidents if i.tier=='critical')} critical)

RULES:
- Answer in 2-4 sentences max. Be specific and actionable.
- Cite situation names, officer counts, and specific locations.
- If asked about deployment gaps, compare deployed vs recommended manpower.
- {lang_instruction}"""

    client = anthropic.Anthropic(api_key=api_key)
    message = client.messages.create(
        model="claude-haiku-4-5-20251001",
        max_tokens=350,
        system=system,
        messages=[{"role": "user", "content": req.message}],
    )

    return ChatResponse(
        response=message.content[0].text,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


# ── News ──────────────────────────────────────────────────────────────────────

_RSS_FEEDS = [
    ("Times of India BLR", "https://timesofindia.indiatimes.com/rss/4719148.cms"),
    ("Deccan Herald", "https://www.deccanherald.com/rss-feed/state.rss"),
    ("The Hindu BLR", "https://www.thehindu.com/news/cities/bangalore/feeder/default.rss"),
]

_BENGALURU_TERMS = {
    "bengaluru", "bangalore", "blore", "silk board", "whitefield", "hebbal",
    "koramangala", "indiranagar", "mg road", "electronic city", "hsr layout",
    "mysore road", "bellary road", "bannerghatta", "hosur road", "nh44",
    "traffic", "accident", "protest", "procession", "vip", "rally",
}


def _fetch_rss(url: str, timeout: int = 4) -> list[dict]:
    req = urllib.request.Request(url, headers={"User-Agent": "NETRA/5.0 (traffic command)"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            content = resp.read()
    except Exception:
        return []
    try:
        root = ET.fromstring(content)
    except ET.ParseError:
        return []
    items = []
    for item in root.iter("item"):
        title_el = item.find("title")
        link_el = item.find("link")
        pub_el = item.find("pubDate")
        if title_el is None or title_el.text is None:
            continue
        items.append({
            "title": title_el.text.strip(),
            "link": (link_el.text or "").strip() if link_el is not None else "",
            "published": (pub_el.text or "").strip() if pub_el is not None else "",
        })
    return items[:20]


def _is_relevant(title: str) -> bool:
    t = title.lower()
    return any(term in t for term in _BENGALURU_TERMS)


@app.get("/news", response_model=list[NewsItem])
def get_news():
    results: list[NewsItem] = []
    for source, url in _RSS_FEEDS:
        for item in _fetch_rss(url):
            if _is_relevant(item["title"]):
                results.append(NewsItem(
                    title=item["title"], source=source,
                    link=item["link"], published=item["published"],
                ))
        if len(results) >= 10:
            break
    return results[:10]


@app.get("/health")
def health():
    return {"status": "ok", "service": "NETRA", "version": "5.0.0"}
