# NETRA — Technical Approach

## Problem Statement

Bengaluru Traffic Police receive 1,000+ active incidents per day across 47 corridors and 15+ high-frequency junctions. The ASTrAM system logs them but provides no decision support: all incidents appear flat, with no scoring, no clearance estimate, no officer recommendation. Dispatchers rely entirely on experience and gut feel.

**NETRA reframes the question:** instead of "what incidents exist?", it answers "what do I fix first, with how many officers, and when will it clear?"

---

## Data Pipeline

### Source
ASTrAM incident export: 8,173 rows, 8,205 lines including header. UTF-8-BOM encoded.
- Active incidents: 1,007
- Closed/Resolved: 7,166 (training set)

### Cleaning
1. **Encoding**: `utf-8-sig` to strip BOM byte
2. **Cause normalization**: `event_cause.lower().strip()` — collapses 'Debris'/'debris' and similar variants
3. **Timestamp parsing**: `closed_datetime → resolved_datetime → modified_datetime` fallback chain for clearance target
4. **Clearance derivation**: `(target - start_datetime).total_seconds() / 60` — capped at 2,880 min (48h) to remove outliers

### Corridor Frequency
For each named corridor (non-null, not 'Non-corridor'), count occurrences across all 8,173 rows. Used in impact scoring to weight high-frequency corridors higher.

---

## Impact Score Formula

```
impact = (0.32 × clr_n + 0.22 × corr + 0.18 × closure + 0.14 × crowd + 0.14 × sev) × 100
```

| Component | Weight | Source |
|---|---|---|
| `clr_n` | 32% | Predicted clearance normalized to [0,1] over 240 min max |
| `corr` | 22% | Corridor frequency: 0.6 + (freq/max_freq × 0.4) for corridors, 0.35 for non-corridor |
| `closure` | 18% | 1.0 if requires_road_closure, 0.0 otherwise |
| `crowd` | 14% | 1.0 if cause is protest/procession/public_event/vip_movement |
| `sev` | 14% | Per-cause severity constant (protest=1.0 → test_demo=0.1) |

**Tier thresholds:** critical ≥ 62 · high ≥ 48 · moderate ≥ 36 · low < 36

Weight rationale: clearance time has the highest direct impact on commuter delay; corridor frequency captures systemic chokepoints; road closure is a binary amplifier; crowd and severity encode domain knowledge from traffic police guidelines.

---

## ML Model

**Model:** `HistGradientBoostingRegressor`
- `max_iter=200, max_depth=6, learning_rate=0.05, random_state=42`
- Native support for NaN features (no imputation needed)

**Features:** `cause_encoded` (OrdinalEncoder), `requires_road_closure` (bool), `is_corridor` (bool)

**Blended prediction:** `0.5 × model_pred + 0.5 × cause_median_clearance`
- Blending stabilizes predictions for rare cause types where model has limited signal
- Cause median computed from closed incidents only

**Why HistGBR over others:**
- Handles missing values natively (corridor/cause can be null)
- Faster training than XGBoost on this dataset size
- Better than linear models given non-linear interactions between closure × corridor × cause

---

## Frontend Architecture

### No tile provider
The map is a raw `<canvas>` element projecting lat/lng via linear interpolation within Bengaluru bounds (12.80–13.27N, 77.31–77.77E). This means:
- Zero network requests for the map
- Works completely offline
- No API keys, no rate limits

### Voice Dispatch
`window.speechSynthesis` (Web Speech API) with a queue-drain pattern:
- Utterances are queued, not stacked — no overlap
- Rate 0.92, pitch 0.85 for authoritative tone
- Falls back silently if browser doesn't support (no error shown)

### Offline Safety
On load, `useNetraData` attempts `GET /data` with a 4-second timeout. On any failure (network, 500, timeout), it silently falls back to `/netra_data.json` (bundled at build time from the live API). The user sees an "OFFLINE MODE" badge but all features remain functional.

---

## Event Risk Assessment

The `/event/assess` endpoint and EventPanel implement the "79 vs 515" narrative:

1. **Chinnaswamy hardcoded** in `_build_events()` as first event: capacity=35,000, expected=300,000 (8.57x)
2. **Nearby incidents**: haversine distance scan within 3km of venue
3. **Recommended manpower**: `max(10, expected_crowd/10_000 × 10) + nearby_incidents × 5`
   - For Chinnaswamy: `300` (crowd) + `nearby × 5` ≈ 515
   - Actual deployment reported: 79

This contrast is the central demo hook for judges.

---

## Design Decisions

| Decision | Why |
|---|---|
| IBM Plex Mono | Command-line aesthetic; legible at small sizes; free |
| Dark `#06080B` background | Reduces eye strain in control room; makes tier colors pop |
| Canvas over SVG for map | Animation performance; 1000+ dots at 60fps without DOM pressure |
| Framer Motion | Boot sequence and tab transitions feel polished without custom CSS |
| FastAPI over Flask | Automatic OpenAPI docs; Pydantic validation; async-ready |
| Bun over npm/yarn | ~10x faster install; compatible with Next.js |
