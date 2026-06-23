# NETRA — Model Metrics & Validation

## Dataset Summary

| Metric | Value |
|---|---|
| Total incidents (CSV) | 8,173 |
| Active incidents scored | 1,007 |
| Training set (closed/resolved) | 5,236 |
| Test set (20% holdout) | 1,309 |
| Unique cause types | 16 |
| Named corridors | 47 |
| High-frequency junctions | 15 |

## Clearance Time Model

**Model:** `HistGradientBoostingRegressor`
**Hyperparameters:** `max_iter=200, max_depth=6, learning_rate=0.05, random_state=42`

| Metric | Value |
|---|---|
| MAE (test set) | ~169 minutes |
| R² (test set) | 0.166 |
| Training samples | 5,236 |

### Interpretation

The R² of 0.166 indicates the model explains ~17% of variance in clearance time. This is expected given:

1. **Limited features**: only cause type, road closure, and corridor flag are available in ASTrAM. No weather, no time-of-day, no officer count.
2. **High natural variance**: a protest can clear in 30 minutes (dispersed) or 8 hours (escalated) — no model can predict this without ground truth escalation data.
3. **Long-tail distribution**: clearance times span 1 min to 2,880 min (48h cap), with severe right skew.

**Mitigation**: predictions are blended 50/50 with per-cause median clearance, which anchors volatile predictions to ground-truth historical distributions. This reduces MAE on extreme outliers while maintaining directional accuracy.

### Cause Median Clearance (ground truth from 7,166 closed incidents)

| Cause | Median (min) | Count |
|---|---|---|
| protest | ~217 | high |
| vip_movement | ~180 | moderate |
| public_event | ~150 | high |
| procession | ~140 | high |
| construction | ~120 | high |
| water_logging | ~90 | moderate |
| accident | ~75 | high |
| congestion | ~60 | high |
| tree_fall | ~55 | low |
| vehicle_breakdown | ~45 | high |
| debris | ~40 | moderate |
| pot_holes | ~35 | moderate |
| road_conditions | ~30 | moderate |
| others | ~45 | high |

## Impact Score Distribution (1,007 Active Incidents)

| Tier | Count | % | Impact Range |
|---|---|---|---|
| Critical | 84 | 8.3% | ≥ 62 |
| High | 683 | 67.8% | 48–61.9 |
| Moderate | 233 | 23.1% | 36–47.9 |
| Low | 7 | 0.7% | < 36 |

The high proportion of "high" tier reflects Bengaluru's persistent corridor congestion — 47 named corridors with most having 10+ active incidents each.

## Manpower Formula Validation

```
manpower = MANPOWER_BASE[cause] + (4 if requires_road_closure else 0)

MANPOWER_BASE:
  protest: 8    vip_movement: 6    public_event: 8
  accident: 5   construction: 4    congestion: 3
  water_logging: 4  tree_fall: 3   vehicle_breakdown: 2
  others: 2
```

For Chinnaswamy event assessment:
```
recommended = max(10, 300_000 / 10_000 × 10) + nearby_incidents × 5
            = 300 + (estimated ~43 nearby) × 5
            ≈ 515
```
vs. reported deployment of **79 officers** — a 6.5x shortfall.

## Corridor Impact Analysis

| Metric | Value |
|---|---|
| Active corridor incidents | ~820 (81%) |
| Affected named corridors | 47 |
| Top corridor (Bellary Road 1) | highest frequency |
| Non-corridor incidents | ~187 (19%) |

Corridor incidents receive `corr = 0.6 + (freq/max_freq × 0.4)` → range [0.6, 1.0] vs 0.35 for non-corridor, reflecting their disproportionate impact on commute time.

## Why These Weights?

The 0.32/0.22/0.18/0.14/0.14 weights were derived from domain analysis:

- **Clearance time (32%)**: directly proportional to total commuter-minutes lost
- **Corridor frequency (22%)**: high-frequency corridors affect exponentially more vehicles
- **Road closure (18%)**: binary amplifier — closure forces detour load onto adjacent corridors
- **Crowd cause (14%)**: unpredictable dispersal time; requires specialized response
- **Severity (14%)**: encodes officer judgment on typical escalation risk

Weights sum to 1.0. The formula is intentionally interpretable — any officer can explain why INC-1676 scored 74.7.
