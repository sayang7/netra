# NETRA — System Architecture

## Component Diagram

```
┌──────────────────────────────────────────────────────────────────────┐
│                        NETRA COMMAND CONSOLE                         │
│                      Next.js 16 · TypeScript                         │
│                                                                      │
│  ┌─────────────────┐  ┌──────────────────┐  ┌────────────────────┐  │
│  │  BengaluruMap   │  │   TriagePanel    │  │   DispatchPanel    │  │
│  │  Canvas / WebGL │  │  Impact-ranked   │  │  POST /dispatch    │  │
│  │  Radar sweep    │  │  Tier filter     │  │  Voice confirm     │  │
│  │  Click-select   │  │  Old vs NETRA    │  │  Manpower calc     │  │
│  └────────┬────────┘  └────────┬─────────┘  └────────┬───────────┘  │
│           │                   │                      │               │
│  ┌────────┴───────────────────┴──────────────────────┴───────────┐  │
│  │                      useNetraData (hook)                       │  │
│  │           fetch /data → fallback to /netra_data.json           │  │
│  └────────────────────────────┬───────────────────────────────────┘  │
│                               │                                      │
│  ┌────────────────────────────┴──────────┐                           │
│  │           useVoice (hook)             │                           │
│  │      window.speechSynthesis queue     │                           │
│  └───────────────────────────────────────┘                           │
└──────────────────────────────────────────────────────────────────────┘
                               │
                    HTTP (localhost:8002)
                    CORS: allow *
                               │
┌──────────────────────────────────────────────────────────────────────┐
│                         NETRA BACKEND                                │
│                      FastAPI · Python 3.12                           │
│                                                                      │
│  GET  /incidents       → filtered incident list                      │
│  GET  /triage          → impact-ranked list (default top 50)         │
│  GET  /hotspots        → junction frequency ranking                  │
│  GET  /cause-clearance → median clearance per cause type             │
│  GET  /events          → active crowd events                         │
│  POST /event/assess    → haversine scan + manpower recommendation    │
│  POST /dispatch        → log dispatch + voice_text generation        │
│  GET  /delivery-impact → corridor count + delay estimate             │
│  GET  /metrics         → model MAE, R², tier counts                  │
│  GET  /data            → all of the above in one response            │
│  GET  /health          → liveness check                              │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐     │
│  │                      pipeline.py (singleton)                │     │
│  │                                                             │     │
│  │  incidents.csv ──► clean ──► corridor_freq ──► train_model  │     │
│  │                                      │                      │     │
│  │                              HistGradientBoostingRegressor  │     │
│  │                              OrdinalEncoder (cause)         │     │
│  │                                      │                      │     │
│  │                              predict_clearance (blended)    │     │
│  │                                      │                      │     │
│  │                              _compute_impact()              │     │
│  │                              → impact score 0-100           │     │
│  │                              → tier (critical/high/mod/low) │     │
│  │                              → manpower estimate            │     │
│  │                                      │                      │     │
│  │                              PipelineData (cached singleton) │     │
│  └─────────────────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────────────────┘
                               │
                    ASTrAM CSV (8,173 rows)
                    backend/data/incidents.csv
```

## Data Flow

```
incidents.csv (utf-8-sig)
        │
        ▼
  normalise_cause()        # lowercase, strip whitespace
  parse_dt()               # fallback chain: closed → resolved → modified
  compute_clearance_min()  # (target - start).total_seconds() / 60
        │
        ▼
  corridor_freq = Counter(corridor for non-null corridors)
  max_freq = max(corridor_freq.values())
        │
        ├──► Training set (status=closed|resolved, 7,166 rows)
        │            │
        │            ▼
        │    OrdinalEncoder(cause)
        │    HistGradientBoostingRegressor.fit()
        │    → ModelMetrics(mae, r2, n_train)
        │
        └──► Active set (status=active, 1,007 rows)
                     │
                     ▼
             predict_clearance(inc)
             = 0.5 × model.predict() + 0.5 × cause_median
                     │
                     ▼
             _compute_impact(cause, clearance, corridor, closure, ...)
             = (0.32×clr_n + 0.22×corr + 0.18×closure_val
                + 0.14×crowd_val + 0.14×sev) × 100
                     │
                     ▼
             Incident(id, cause, lat, lng, loc, corridor, zone,
                      closure, clearance, manpower, impact, tier,
                      old_priority)
                     │
                     ▼
             PipelineData  ← cached, loaded once at startup
```

## Offline Fallback

```
Browser startup
    │
    ├── fetch http://localhost:8002/data  (4s timeout)
    │       │
    │       ├── 200 OK → use live data, show "LIVE" badge
    │       │
    │       └── error/timeout → fetch /netra_data.json
    │                               (bundled at build time)
    │                               show "OFFLINE MODE" badge
    │
    └── All UI features work identically in both modes
```

## Tier Decision Boundary

```
Impact Score = (0.32×clr_n + 0.22×corr + 0.18×closure + 0.14×crowd + 0.14×sev) × 100

     0        36        48        62       100
     ├─────────┼─────────┼─────────┼────────┤
       LOW       MODERATE    HIGH    CRITICAL
     #5A6B7B    #00C8F0   #FFB020   #FF3B5C
```
