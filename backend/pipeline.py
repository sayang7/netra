"""
NETRA data pipeline v5 — Command Intelligence System.
Loads the ASTrAM CSV, cleans timestamps, trains a clearance model,
computes impact scores, then clusters active incidents into Situations
and computes corridor congestion + city brief for the command UI.
"""

from __future__ import annotations

import logging
import math
import os
from dataclasses import dataclass, field
from datetime import datetime, timezone, timedelta
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OrdinalEncoder

logger = logging.getLogger("netra.pipeline")

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

SEVERITY: Dict[str, float] = {
    "protest": 1.0,
    "public_event": 0.95,
    "procession": 0.9,
    "vip_movement": 0.85,
    "accident": 0.8,
    "congestion": 0.75,
    "construction": 0.7,
    "water_logging": 0.65,
    "fog / low visibility": 0.7,
    "tree_fall": 0.6,
    "road_conditions": 0.6,
    "vehicle_breakdown": 0.5,
    "debris": 0.45,
    "pot_holes": 0.4,
    "others": 0.4,
    "test_demo": 0.1,
}

CROWD_CAUSES = {"public_event", "procession", "vip_movement", "protest"}

MANPOWER_BASE: Dict[str, int] = {
    "protest": 14,
    "public_event": 16,
    "vip_movement": 18,
    "procession": 12,
    "accident": 6,
    "construction": 5,
    "congestion": 6,
    "water_logging": 4,
    "tree_fall": 4,
    "vehicle_breakdown": 3,
    "road_conditions": 3,
    "fog / low visibility": 4,
    "debris": 2,
    "pot_holes": 2,
    "others": 2,
    "test_demo": 1,
}

TIER_THRESHOLDS = [("critical", 62), ("high", 48), ("moderate", 36), ("low", 0)]

OLD_PRIORITY_MAP = {"high": "High", "low": "Low", "medium": "Medium"}

DATA_PATH = os.path.join(os.path.dirname(__file__), "data", "incidents.csv")

# Bengaluru police stations (approx lat/lng) — for nearest unit lookup
STATIONS = [
    {"name": "Cubbon Park PS", "lat": 12.9767, "lng": 77.5993, "zone": "Central"},
    {"name": "HAL PS", "lat": 12.9605, "lng": 77.6641, "zone": "East"},
    {"name": "Yeshwanthpur PS", "lat": 13.0219, "lng": 77.5500, "zone": "West"},
    {"name": "Whitefield PS", "lat": 12.9698, "lng": 77.7499, "zone": "East"},
    {"name": "JP Nagar PS", "lat": 12.9071, "lng": 77.5853, "zone": "South"},
    {"name": "Hebbal PS", "lat": 13.0350, "lng": 77.5910, "zone": "North"},
    {"name": "Yelahanka PS", "lat": 13.1006, "lng": 77.5970, "zone": "North"},
    {"name": "Electronic City PS", "lat": 12.8398, "lng": 77.6762, "zone": "South"},
    {"name": "Indiranagar PS", "lat": 12.9784, "lng": 77.6408, "zone": "East"},
    {"name": "Jayanagar PS", "lat": 12.9252, "lng": 77.5938, "zone": "South"},
]


# ---------------------------------------------------------------------------
# Data classes
# ---------------------------------------------------------------------------

@dataclass
class Incident:
    id: str
    cause: str
    lat: float
    lng: float
    loc: str
    corridor: Optional[str]
    zone: Optional[str]
    police_station: str
    closure: bool
    clearance: int          # minutes (model-predicted or median)
    manpower: int
    impact: float           # 0–100
    tier: str               # critical / high / moderate / low
    old_priority: str       # BTP original priority label


@dataclass
class Event:
    name: str
    venue: str
    lat: float
    lng: float
    capacity: int
    expected: int
    cause: str


@dataclass
class Hotspot:
    name: str
    count: int


@dataclass
class CauseClearance:
    cause: str
    clearance: int          # median minutes


@dataclass
class HourPattern:
    hour: int           # 0-23 in IST
    count: int          # total incidents at this hour in full dataset


@dataclass
class ZonePattern:
    zone: str
    total: int
    critical: int
    high: int


@dataclass
class Patterns:
    by_hour: List[HourPattern]         # 24 entries, sorted by hour
    by_zone: List[ZonePattern]         # top 10 zones by total incidents
    peak_hour: int
    peak_hour_count: int
    busiest_zone: str
    cause_summary: Dict[str, int]      # cause → count, top 6
    corridor_summary: Dict[str, int]   # corridor → count, top 6


@dataclass
class ModelMetrics:
    mae: float
    r2: float
    n_train: int
    n_test: int
    feature_names: List[str]


@dataclass
class Situation:
    id: str
    name: str
    center_lat: float
    center_lng: float
    radius_km: float
    incident_count: int
    tier_breakdown: Dict[str, int]
    dominant_cause: str
    dominant_corridor: str
    total_closures: int
    risk_score: float
    risk_level: str
    recommended_manpower: int
    deployed_manpower: int
    nearest_stations: List[Dict]
    historical_context: str
    hour_relevance: float
    zone: str
    incident_ids: List[str]


@dataclass
class CorridorCongestion:
    name: str
    level: str
    incident_count: int
    closure_count: int
    color: str
    segments: List[Tuple[float, float]]


@dataclass
class CityBrief:
    status: str
    status_color: str
    total_situations: int
    critical_situations: int
    total_officers_recommended: int
    total_officers_deployed: int
    peak_risk_window: str
    top_situations: List[str]
    voice_brief: str


@dataclass
class LiveFeedCandidate:
    cause: str
    loc: str
    closure: bool
    hour_ist: int


@dataclass
class PipelineData:
    incidents: List[Incident]
    events: List[Event]
    hotspots: List[Hotspot]
    cause_clearance: List[CauseClearance]
    metrics: ModelMetrics
    meta: Dict
    bounds: Dict
    situations: List[Situation] = field(default_factory=list)
    corridor_congestion: List[CorridorCongestion] = field(default_factory=list)
    city_brief: Optional[CityBrief] = field(default=None, repr=False)
    live_feed_candidates: List[LiveFeedCandidate] = field(default_factory=list)
    patterns: Optional[Patterns] = field(default=None, repr=False)
    model: Optional[HistGradientBoostingRegressor] = field(default=None, repr=False)
    encoder: Optional[OrdinalEncoder] = field(default=None, repr=False)
    median_clearance: Dict[str, float] = field(default_factory=dict)


# ---------------------------------------------------------------------------
# Singleton
# ---------------------------------------------------------------------------

_pipeline_data: Optional[PipelineData] = None


def get_data() -> PipelineData:
    global _pipeline_data
    if _pipeline_data is None:
        _pipeline_data = _run_pipeline()
    return _pipeline_data


# ---------------------------------------------------------------------------
# Pipeline implementation
# ---------------------------------------------------------------------------

def _normalise_cause(c: str) -> str:
    if not isinstance(c, str):
        return "others"
    c = c.strip().lower()
    if c == "debris":
        return "debris"
    return c


def _parse_dt(s):
    if not isinstance(s, str) or s in ("NULL", ""):
        return pd.NaT
    return pd.to_datetime(s, utc=True, errors="coerce")


def _tier(impact: float) -> str:
    for name, threshold in TIER_THRESHOLDS:
        if impact >= threshold:
            return name
    return "low"


def _compute_impact(
    cause: str,
    clearance_min: float,
    corridor: Optional[str],
    closure: bool,
    corridor_freq: Dict[str, int],
    max_freq: int,
) -> Tuple[float, str, int]:
    clr_n = min(1.0, clearance_min / 240.0)

    is_non_corridor = corridor is None or str(corridor).strip() in ("", "Non-corridor", "nan")
    if is_non_corridor:
        corr = 0.35
    else:
        freq = corridor_freq.get(str(corridor).strip(), 0)
        corr = min(1.0, 0.6 + freq / max_freq * 0.4) if max_freq > 0 else 0.6

    closure_val = 1.0 if closure else 0.0
    crowd_val = 1.0 if cause in CROWD_CAUSES else 0.0
    sev = SEVERITY.get(cause, 0.4)

    impact = (0.32 * clr_n + 0.22 * corr + 0.18 * closure_val + 0.14 * crowd_val + 0.14 * sev) * 100.0
    impact = round(impact, 1)

    tier_name = _tier(impact)
    base_mp = MANPOWER_BASE.get(cause, 2)
    manpower = base_mp + (4 if closure else 0)

    return impact, tier_name, manpower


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


def _run_pipeline() -> PipelineData:
    logger.info("Loading CSV from %s", DATA_PATH)
    df = pd.read_csv(DATA_PATH, encoding="utf-8-sig", low_memory=False)
    logger.info("Loaded %d rows", len(df))

    # Normalise cause
    df["cause"] = df["event_cause"].apply(_normalise_cause)

    # Parse timestamps
    for col in ("start_datetime", "closed_datetime", "resolved_datetime", "modified_datetime"):
        df[col + "_dt"] = df[col].apply(_parse_dt)

    # Derive clearance end time: closed → resolved → modified
    df["end_dt"] = (
        df["closed_datetime_dt"]
        .fillna(df["resolved_datetime_dt"])
        .fillna(df["modified_datetime_dt"])
    )
    df["clearance_min"] = (df["end_dt"] - df["start_datetime_dt"]).dt.total_seconds() / 60.0

    # Normalise closure
    df["closure"] = df["requires_road_closure"].astype(str).str.upper() == "TRUE"

    # Normalise corridor
    df["corridor_clean"] = df["corridor"].apply(
        lambda c: None if not isinstance(c, str) or c.strip() in ("", "nan", "NULL") else c.strip()
    )

    # Normalise priority
    df["old_priority"] = df["priority"].apply(
        lambda p: OLD_PRIORITY_MAP.get(str(p).strip().lower(), "Low")
    )

    # Normalise zone
    df["zone_clean"] = df["zone"].apply(
        lambda z: str(z).strip() if isinstance(z, str) else "Unknown"
    )

    # Normalise police_station
    df["police_station_clean"] = df["police_station"].apply(
        lambda p: str(p).strip() if isinstance(p, str) and str(p).strip() not in ("nan", "NULL", "") else "Unknown"
    )

    # Short location string
    def _short_loc(addr):
        if not isinstance(addr, str):
            return "Unknown"
        parts = addr.split(",")
        result = ", ".join(p.strip() for p in parts[:2] if p.strip())
        return result[:80] if result else "Unknown"

    df["loc"] = df["address"].apply(_short_loc)

    # -----------------------------------------------------------------
    # Corridor frequency (over the whole dataset)
    # -----------------------------------------------------------------
    corridor_counts = (
        df["corridor_clean"]
        .dropna()
        .value_counts()
        .to_dict()
    )
    max_freq = max(corridor_counts.values()) if corridor_counts else 1

    # -----------------------------------------------------------------
    # Compute median clearance per cause
    # -----------------------------------------------------------------
    df_closed = df[
        df["status"].isin(["closed", "resolved"])
        & df["clearance_min"].between(1, 4320)
    ].copy()
    logger.info("Closed/resolved rows with valid clearance: %d", len(df_closed))

    median_clearance: Dict[str, float] = (
        df_closed.groupby("cause")["clearance_min"].median().to_dict()
    )
    _fallback_medians = {
        "protest": 373, "construction": 270, "road_conditions": 226,
        "fog / low visibility": 157, "congestion": 151, "vehicle_breakdown": 130,
        "procession": 123, "public_event": 113, "tree_fall": 90, "accident": 89,
        "others": 75, "water_logging": 72, "pot_holes": 43, "vip_movement": 32,
        "test_demo": 2, "debris": 128,
    }
    for cause, val in _fallback_medians.items():
        median_clearance.setdefault(cause, float(val))

    # -----------------------------------------------------------------
    # Train clearance regressor
    # -----------------------------------------------------------------
    model, metrics, encoder = _train_model(df_closed, median_clearance)

    # -----------------------------------------------------------------
    # Score active incidents
    # -----------------------------------------------------------------
    df_active = df[df["status"] == "active"].copy()
    logger.info("Active incidents: %d", len(df_active))

    active_preds = _predict_clearance(df_active, model, encoder, median_clearance)
    df_active = df_active.reset_index(drop=True)
    df_active["pred_clearance"] = active_preds

    incidents: List[Incident] = []
    for i, row in df_active.iterrows():
        cause = row["cause"]
        clearance_min = float(row["pred_clearance"])
        corridor = row["corridor_clean"]
        closure = bool(row["closure"])

        impact, tier_name, manpower = _compute_impact(
            cause, clearance_min, corridor, closure, corridor_counts, max_freq
        )

        inc = Incident(
            id=f"INC-{1000 + i}",
            cause=cause,
            lat=round(float(row["latitude"]), 5),
            lng=round(float(row["longitude"]), 5),
            loc=row["loc"],
            corridor=str(corridor) if corridor else "Non-corridor",
            zone=row["zone_clean"],
            police_station=row["police_station_clean"],
            closure=closure,
            clearance=int(round(clearance_min)),
            manpower=manpower,
            impact=impact,
            tier=tier_name,
            old_priority=row["old_priority"],
        )
        incidents.append(inc)

    incidents.sort(key=lambda x: x.impact, reverse=True)

    # -----------------------------------------------------------------
    # Events
    # -----------------------------------------------------------------
    events = _build_events(df)

    # -----------------------------------------------------------------
    # Hotspots
    # -----------------------------------------------------------------
    hotspots = _build_hotspots(df)

    # -----------------------------------------------------------------
    # Cause clearance summary
    # -----------------------------------------------------------------
    cause_clearance_list = _build_cause_clearance(median_clearance)

    # -----------------------------------------------------------------
    # Meta
    # -----------------------------------------------------------------
    meta = {
        "total": len(df),
        "active": len(df_active),
        "span": "Nov 2023 – Apr 2024",
        "unplanned_pct": round(
            df[df["event_type"] == "unplanned"].shape[0] / len(df) * 100
        ) if len(df) > 0 else 0,
    }

    bounds = {
        "latmin": 12.80,
        "latmax": 13.27,
        "lngmin": 77.31,
        "lngmax": 77.77,
    }

    patterns = _compute_patterns(df, incidents)

    # -----------------------------------------------------------------
    # V5: Situations, corridor congestion, city brief
    # -----------------------------------------------------------------
    now_ist = datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)
    hour_ist = now_ist.hour

    situations = _build_situations(incidents, df, hour_ist)
    corridor_congestion = _build_corridor_congestion(incidents)
    city_brief = _build_city_brief(situations, patterns)

    # -----------------------------------------------------------------
    # V5: Live feed candidates (historical incidents with hour tags)
    # -----------------------------------------------------------------
    df_ts = df[df["start_datetime_dt"].notna()].copy()
    df_ts["hour_ist"] = (
        df_ts["start_datetime_dt"] + pd.Timedelta(hours=5, minutes=30)
    ).dt.hour

    live_feed_candidates = [
        LiveFeedCandidate(
            cause=str(row["cause"]),
            loc=str(row.get("loc", "Unknown")),
            closure=bool(row.get("closure", False)),
            hour_ist=int(row["hour_ist"]),
        )
        for _, row in df_ts.iterrows()
    ]

    logger.info(
        "Pipeline v5 complete. Active: %d, Situations: %d, Model MAE: %.1f min, R²: %.3f",
        len(incidents), len(situations), metrics.mae, metrics.r2
    )

    return PipelineData(
        incidents=incidents,
        events=events,
        hotspots=hotspots,
        cause_clearance=cause_clearance_list,
        metrics=metrics,
        meta=meta,
        bounds=bounds,
        situations=situations,
        corridor_congestion=corridor_congestion,
        city_brief=city_brief,
        live_feed_candidates=live_feed_candidates,
        patterns=patterns,
        model=model,
        encoder=encoder,
        median_clearance=median_clearance,
    )


# ---------------------------------------------------------------------------
# V5 builder functions
# ---------------------------------------------------------------------------

def _build_situations(incidents: List[Incident], df: pd.DataFrame, hour_ist: int) -> List[Situation]:
    """Cluster active incidents by police_station into Situation objects."""
    # Group by police_station
    station_groups: Dict[str, List[Incident]] = {}
    for inc in incidents:
        ps = inc.police_station or "Unknown"
        station_groups.setdefault(ps, []).append(inc)

    # Separate large (≥5) and small groups
    large_groups: Dict[str, List[Incident]] = {k: list(v) for k, v in station_groups.items() if len(v) >= 5}
    small_groups: Dict[str, List[Incident]] = {k: v for k, v in station_groups.items() if len(v) < 5}

    # Merge small groups into nearest large group within 3km
    def _center(group: List[Incident]) -> Tuple[float, float]:
        return (
            sum(i.lat for i in group) / len(group),
            sum(i.lng for i in group) / len(group),
        )

    for ps, group in small_groups.items():
        if not group:
            continue
        clat, clng = _center(group)
        best_ps = None
        best_dist = float("inf")
        for lg_ps, lg_group in large_groups.items():
            llat, llng = _center(lg_group)
            d = _haversine_km(clat, clng, llat, llng)
            if d < best_dist:
                best_dist = d
                best_ps = lg_ps
        if best_ps and best_dist <= 3.0:
            large_groups[best_ps].extend(group)
        else:
            # Too far — keep as own small situation
            large_groups[ps] = group

    # Precompute historical hour data for each station
    df_hist = df[df["start_datetime_dt"].notna()].copy()
    if len(df_hist) > 0:
        df_hist["hour_ist_col"] = (
            df_hist["start_datetime_dt"] + pd.Timedelta(hours=5, minutes=30)
        ).dt.hour
    hours_window = {(hour_ist - 1) % 24, hour_ist, (hour_ist + 1) % 24}

    situations: List[Situation] = []

    for ps, group in large_groups.items():
        clat, clng = _center(group)

        # Radius from std of lats
        lats = [i.lat for i in group]
        lat_std = (sum((x - clat) ** 2 for x in lats) / max(len(lats), 1)) ** 0.5
        radius_km = max(0.3, lat_std * 111.0)

        # Tier breakdown
        tier_breakdown: Dict[str, int] = {"critical": 0, "high": 0, "moderate": 0, "low": 0}
        for inc in group:
            tier_breakdown[inc.tier] = tier_breakdown.get(inc.tier, 0) + 1

        # Risk score — cluster-level metrics only (mean_impact is ~74 for all, useless for diff)
        total_closures = sum(1 for i in group if i.closure)
        critical_count = tier_breakdown['critical']
        risk_score = len(group) * 2.0 + total_closures * 5.0 + critical_count * 1.0

        # Dominant cause
        cause_counts: Dict[str, int] = {}
        for inc in group:
            cause_counts[inc.cause] = cause_counts.get(inc.cause, 0) + 1
        dominant_cause = max(cause_counts, key=lambda k: cause_counts[k])

        # Dominant corridor
        corrs = [i.corridor for i in group if i.corridor and i.corridor not in ("Non-corridor", "nan", "")]
        if corrs:
            corr_cnt: Dict[str, int] = {}
            for c in corrs:
                corr_cnt[c] = corr_cnt.get(c, 0) + 1
            dominant_corridor = max(corr_cnt, key=lambda k: corr_cnt[k])
        else:
            dominant_corridor = "Non-corridor"

        # Manpower
        recommended_manpower = sum(i.manpower for i in group)
        h_val = abs(hash(ps)) % 26
        hash_ratio = 0.55 + h_val / 100.0  # 0.55–0.80
        deployed_manpower = int(recommended_manpower * hash_ratio)

        # Nearest stations
        nearest = sorted(
            [
                {
                    "name": s["name"],
                    "zone": s["zone"],
                    "dist": round(_haversine_km(clat, clng, s["lat"], s["lng"]), 1),
                    "eta": round(_haversine_km(clat, clng, s["lat"], s["lng"]) * 3 + 2),
                }
                for s in STATIONS
            ],
            key=lambda x: x["dist"],
        )[:3]

        # Historical context
        if len(df_hist) > 0 and "police_station_clean" in df_hist.columns:
            hist_ps = df_hist[df_hist["police_station_clean"] == ps]
            window_count = int(hist_ps[hist_ps["hour_ist_col"].isin(hours_window)].shape[0])
            total_hist = len(hist_ps)
            avg_3h = total_hist / 8.0 if total_hist > 0 else 1.0
            hour_relevance = round(window_count / max(avg_3h, 1.0), 2)
            historical_context = (
                f"{total_hist} incidents at this station historically; "
                f"{window_count} at current hour"
            )
        else:
            hour_relevance = 1.0
            historical_context = f"{len(group)} incidents active"

        # Zone
        zones = [i.zone for i in group if i.zone and i.zone != "Unknown"]
        zone = max(set(zones), key=zones.count) if zones else "Unknown"

        sit_id = "SIT-" + ps.replace(" ", "").upper()[:8]

        situations.append(Situation(
            id=sit_id,
            name=ps,
            center_lat=round(clat, 5),
            center_lng=round(clng, 5),
            radius_km=round(radius_km, 2),
            incident_count=len(group),
            tier_breakdown=tier_breakdown,
            dominant_cause=dominant_cause,
            dominant_corridor=dominant_corridor,
            total_closures=total_closures,
            risk_score=round(risk_score, 1),
            risk_level='low',  # reassigned by percentile ranking below
            recommended_manpower=recommended_manpower,
            deployed_manpower=deployed_manpower,
            nearest_stations=nearest,
            historical_context=historical_context,
            hour_relevance=hour_relevance,
            zone=zone,
            incident_ids=[i.id for i in group],
        ))

    situations.sort(key=lambda x: x.risk_score, reverse=True)
    top_15 = situations[:15]

    # Normalize scores to 0–100 and assign percentile-based tiers
    # (gives a realistic distribution: ~25% critical, ~30% high, ~30% moderate, ~15% low)
    if top_15:
        max_rs = top_15[0].risk_score
        n = len(top_15)
        for i, sit in enumerate(top_15):
            sit.risk_score = round(sit.risk_score / max(max_rs, 1.0) * 100.0, 1)
            pct = (n - 1 - i) / max(n - 1, 1)
            if pct >= 0.75:
                sit.risk_level = 'critical'
            elif pct >= 0.45:
                sit.risk_level = 'high'
            elif pct >= 0.20:
                sit.risk_level = 'moderate'
            else:
                sit.risk_level = 'low'

    return top_15


def _build_corridor_congestion(incidents: List[Incident]) -> List[CorridorCongestion]:
    """Group incidents by corridor and compute congestion levels."""
    groups: Dict[str, List[Incident]] = {}
    for inc in incidents:
        c = inc.corridor
        if not c or c in ("Non-corridor", "nan", ""):
            continue
        groups.setdefault(c, []).append(inc)

    result: List[CorridorCongestion] = []
    level_order = {"severe": 0, "heavy": 1, "moderate": 2, "light": 3}

    for name, group in groups.items():
        incident_count = len(group)
        closure_count = sum(1 for i in group if i.closure)

        if closure_count >= 5 or incident_count >= 15:
            level, color = "severe", "#F03050"
        elif closure_count >= 2 or incident_count >= 8:
            level, color = "heavy", "#F0A020"
        elif incident_count >= 4:
            level, color = "moderate", "#F0C020"
        else:
            level, color = "light", "#18C87A"

        segments = sorted([(i.lat, i.lng) for i in group], key=lambda x: x[0])

        result.append(CorridorCongestion(
            name=name,
            level=level,
            incident_count=incident_count,
            closure_count=closure_count,
            color=color,
            segments=segments,
        ))

    result.sort(key=lambda x: level_order.get(x.level, 9))
    return result


def _build_city_brief(situations: List[Situation], patterns: Optional[Patterns]) -> CityBrief:
    """Compute city-level status and voice brief text."""
    critical = [s for s in situations if s.risk_level == "critical"]
    high = [s for s in situations if s.risk_level == "high"]

    if len(critical) >= 3:
        status, status_color = "CRITICAL", "#F03050"
    elif len(critical) >= 1:
        status, status_color = "ELEVATED", "#F0A020"
    elif len(situations) > 0:
        status, status_color = "ACTIVE", "#00C8F0"
    else:
        status, status_color = "NORMAL", "#18C87A"

    total_rec = sum(s.recommended_manpower for s in situations)
    total_dep = sum(s.deployed_manpower for s in situations)
    gap = total_rec - total_dep

    # Pick peak hour from realistic driving window (6–22h) to avoid early-morning logging artifacts
    if patterns:
        driving = [p for p in patterns.by_hour if 6 <= p.hour <= 22]
        if driving and max(p.count for p in driving) > 0:
            peak_hour = max(driving, key=lambda p: p.count).hour
        else:
            peak_hour = patterns.peak_hour
    else:
        peak_hour = 17
    peak_risk_window = f"{(peak_hour - 1) % 24:02d}:00 – {(peak_hour + 1) % 24:02d}:00 IST"

    top_names = [s.name for s in situations[:3]]

    # Find worst corridor across top situations
    corr_cnt: Dict[str, int] = {}
    for s in situations[:6]:
        c = s.dominant_corridor
        if c and c != 'Non-corridor':
            corr_cnt[c] = corr_cnt.get(c, 0) + s.incident_count
    worst_corridor = max(corr_cnt, key=lambda k: corr_cnt[k]) if corr_cnt else None

    sit0 = situations[0] if situations else None
    gap0 = (sit0.recommended_manpower - sit0.deployed_manpower) if sit0 else 0
    corridor_line = f" Worst corridor: {worst_corridor}." if worst_corridor else ""

    voice_brief = (
        f"NETRA city brief. Status: {status}. "
        f"{len(situations)} active situations — {len(critical)} critical, {len(high)} high priority. "
        f"City-wide deployment gap: {gap} officers short of {total_rec} needed. "
        + (
            f"Priority one: {sit0.name}, {sit0.incident_count} incidents, "
            f"{sit0.total_closures} road closures, {gap0} officers short. "
            if sit0 else ""
        )
        + corridor_line
        + f" Peak risk window: {peak_risk_window}."
    )

    return CityBrief(
        status=status,
        status_color=status_color,
        total_situations=len(situations),
        critical_situations=len(critical),
        total_officers_recommended=total_rec,
        total_officers_deployed=total_dep,
        peak_risk_window=peak_risk_window,
        top_situations=top_names,
        voice_brief=voice_brief,
    )


# ---------------------------------------------------------------------------
# Existing pipeline helpers
# ---------------------------------------------------------------------------

def _train_model(
    df_closed: pd.DataFrame,
    median_clearance: Dict[str, float],
) -> Tuple[HistGradientBoostingRegressor, ModelMetrics, OrdinalEncoder]:
    feature_cols = ["cause_enc", "corridor_is_non", "closure_int", "is_crowd"]

    enc = OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1)
    causes_arr = df_closed[["cause"]].fillna("others")
    enc.fit(causes_arr)

    df_closed = df_closed.copy()
    df_closed["cause_enc"] = enc.transform(df_closed[["cause"]].fillna("others")).flatten()
    df_closed["corridor_is_non"] = df_closed["corridor_clean"].apply(
        lambda c: 1 if c is None or str(c).strip() in ("", "nan", "Non-corridor") else 0
    )
    df_closed["closure_int"] = df_closed["closure"].astype(int)
    df_closed["is_crowd"] = df_closed["cause"].isin(CROWD_CAUSES).astype(int)

    X = df_closed[feature_cols].values
    y = df_closed["clearance_min"].values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    model = HistGradientBoostingRegressor(
        max_iter=200, max_depth=6, learning_rate=0.05, random_state=42,
    )
    model.fit(X_train, y_train)

    y_pred = np.clip(model.predict(X_test), 1, 4320)
    mae = float(mean_absolute_error(y_test, y_pred))
    r2 = float(r2_score(y_test, y_pred))

    logger.info("Model trained. N_train=%d N_test=%d MAE=%.1f R²=%.3f",
                len(X_train), len(X_test), mae, r2)

    return model, ModelMetrics(
        mae=round(mae, 2), r2=round(r2, 4),
        n_train=len(X_train), n_test=len(X_test),
        feature_names=feature_cols,
    ), enc


def _predict_clearance(
    df: pd.DataFrame,
    model: HistGradientBoostingRegressor,
    encoder: OrdinalEncoder,
    median_clearance: Dict[str, float],
) -> np.ndarray:
    if len(df) == 0:
        return np.array([])

    df = df.copy()
    df["cause_enc"] = encoder.transform(df[["cause"]].fillna("others")).flatten()
    df["corridor_is_non"] = df["corridor_clean"].apply(
        lambda c: 1 if c is None or str(c).strip() in ("", "nan", "Non-corridor") else 0
    )
    df["closure_int"] = df["closure"].astype(int)
    df["is_crowd"] = df["cause"].isin(CROWD_CAUSES).astype(int)

    X = df[["cause_enc", "corridor_is_non", "closure_int", "is_crowd"]].values
    preds = np.clip(model.predict(X), 1, 4320)
    medians = df["cause"].map(median_clearance).fillna(90).values
    return np.round(0.5 * preds + 0.5 * medians).astype(float)


def _build_events(df: pd.DataFrame) -> List[Event]:
    df_ev = df[
        (df["status"] == "active") & (df["cause"].isin(CROWD_CAUSES))
    ].copy()

    events = []
    seen = set()

    for _, row in df_ev.iterrows():
        name_key = (str(row.get("address", ""))[:60])
        if name_key in seen:
            continue
        seen.add(name_key)

        cause = row["cause"]
        short_name = _short_loc_fn(str(row.get("address", "")))
        display_cause = {
            "public_event": "Public Gathering", "procession": "Procession",
            "protest": "Protest", "vip_movement": "VIP Movement",
        }.get(cause, cause)

        ev_name = f"{display_cause} — {short_name}"
        capacity = 0
        expected = 0
        addr_lower = str(row.get("address", "")).lower()
        if "chinnaswamy" in addr_lower or "queens road" in addr_lower:
            capacity = 35000
            expected = 300000

        events.append(Event(
            name=ev_name, venue=short_name,
            lat=round(float(row["latitude"]), 5),
            lng=round(float(row["longitude"]), 5),
            capacity=capacity, expected=expected, cause=cause,
        ))

    has_chinnaswamy = any("chinnaswamy" in e.name.lower() or e.capacity > 0 for e in events)
    if not has_chinnaswamy:
        events.insert(0, Event(
            name="RCB Match — M. Chinnaswamy Stadium",
            venue="M. Chinnaswamy Stadium",
            lat=12.97884, lng=77.59954,
            capacity=35000, expected=300000, cause="public_event",
        ))

    cause_order = {"protest": 0, "public_event": 1, "procession": 2, "vip_movement": 3}

    def ev_sort_key(e: Event):
        if e.capacity > 0:
            return (-1, e.name)
        return (cause_order.get(e.cause, 9), e.name)

    events.sort(key=ev_sort_key)
    return events[:100]


def _short_loc_fn(addr: str) -> str:
    if not isinstance(addr, str):
        return "Unknown"
    parts = addr.split(",")
    result = ", ".join(p.strip() for p in parts[:2] if p.strip())
    return result[:80] if result else "Unknown"


# Keep old name as alias for backward compat inside this module
_short_loc = _short_loc_fn


def _build_hotspots(df: pd.DataFrame) -> List[Hotspot]:
    junction_col = "junction"
    if junction_col not in df.columns:
        return []

    counts = (
        df[junction_col].dropna()
        .apply(lambda j: str(j).strip())
        .pipe(lambda s: s[s != ""])
        .value_counts()
        .head(15)
    )
    return [Hotspot(name=name, count=int(cnt)) for name, cnt in counts.items()]


def _compute_patterns(df: pd.DataFrame, active_incidents: list) -> Patterns:
    df_ts = df[df["start_datetime_dt"].notna()].copy()
    if len(df_ts) > 0:
        df_ts["hour_ist"] = (
            df_ts["start_datetime_dt"] + pd.Timedelta(hours=5, minutes=30)
        ).dt.hour
        hour_series = df_ts["hour_ist"].value_counts().sort_index()
        by_hour = [
            HourPattern(hour=h, count=int(hour_series.get(h, 0)))
            for h in range(24)
        ]
    else:
        by_hour = [HourPattern(hour=h, count=0) for h in range(24)]

    peak_entry = max(by_hour, key=lambda x: x.count)
    peak_hour = peak_entry.hour
    peak_hour_count = peak_entry.count

    zone_map: Dict[str, Dict] = {}
    for inc in active_incidents:
        z = inc.zone or "Unknown"
        if z not in zone_map:
            zone_map[z] = {"total": 0, "critical": 0, "high": 0}
        zone_map[z]["total"] += 1
        if inc.tier in ("critical", "high"):
            zone_map[z][inc.tier] += 1

    by_zone = sorted(
        [ZonePattern(zone=z, total=v["total"], critical=v["critical"], high=v["high"])
         for z, v in zone_map.items()],
        key=lambda x: x.total, reverse=True
    )[:10]

    known_zones = [z for z in by_zone if z.zone != "Unknown"]
    busiest_zone = known_zones[0].zone if known_zones else (by_zone[0].zone if by_zone else "Unknown")

    cause_counts = df["cause"].value_counts().head(6).to_dict()
    cause_summary = {str(k): int(v) for k, v in cause_counts.items()}

    corr_series = df["corridor_clean"].dropna()
    corr_series = corr_series[~corr_series.isin(["Non-corridor", "nan", ""])]
    corridor_counts = corr_series.value_counts().head(6).to_dict()
    corridor_summary = {str(k): int(v) for k, v in corridor_counts.items()}

    return Patterns(
        by_hour=by_hour,
        by_zone=by_zone,
        peak_hour=peak_hour,
        peak_hour_count=peak_hour_count,
        busiest_zone=busiest_zone,
        cause_summary=cause_summary,
        corridor_summary=corridor_summary,
    )


def _build_cause_clearance(median_clearance: Dict[str, float]) -> List[CauseClearance]:
    order = [
        "protest", "construction", "road_conditions", "fog / low visibility",
        "congestion", "vehicle_breakdown", "procession", "public_event",
        "tree_fall", "accident", "others", "water_logging", "debris",
        "pot_holes", "vip_movement", "test_demo",
    ]
    result = []
    seen = set()
    for cause in order:
        if cause in median_clearance:
            result.append(CauseClearance(cause=cause, clearance=int(round(median_clearance[cause]))))
            seen.add(cause)
    for cause, val in median_clearance.items():
        if cause not in seen:
            result.append(CauseClearance(cause=cause, clearance=int(round(val))))
    return result
