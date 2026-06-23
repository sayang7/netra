# NETRA — Network for Enhanced Traffic Recognition & Analysis

**Flipkart Gridlock Hackathon 2.0 — Round 2 Submission**

NETRA is a live traffic command console for Bengaluru Traffic Police that transforms 8,173 raw ASTrAM incident records into an ML-scored, voice-dispatched command interface. It tells officers *what to fix first, how many officers to send, and when it will clear* — spoken aloud.

---

## Quick Start (2 commands)

```bash
# 1. Install backend deps (one time)
cd backend
"C:/Users/sayan/AppData/Local/Programs/Python/Python312/python.exe" -m pip install -r requirements.txt

# 2. Start everything
bash run.sh
```

**Frontend:** http://localhost:3000
**Backend API:** http://localhost:8002
**API Docs (Swagger):** http://localhost:8002/docs

---

## Manual Start

```bash
# Terminal 1 — Backend
cd backend
python -m uvicorn main:app --host 0.0.0.0 --port 8002

# Terminal 2 — Frontend
cd frontend
bun run dev        # dev mode
# OR
bun run start      # production (after bun run build)
```

---

## What It Does

| Feature | Detail |
|---|---|
| **ML Triage** | HistGradientBoostingRegressor trained on 7,166 closed incidents predicts clearance time |
| **Impact Score** | Composite score (0-100) weighting clearance, corridor frequency, road closure, crowd risk, severity |
| **Tier Classification** | Critical / High / Moderate / Low with color-coded live map |
| **Voice Dispatch** | Web Speech API reads top incidents aloud — zero API key, offline |
| **Event Risk** | Detects crowd events (Chinnaswamy: 300,000 expected vs 35,000 capacity = 8.6x) |
| **Offline Safe** | Falls back to bundled `netra_data.json` — demo works without internet or backend |

---

## Stack

```
Backend   Python 3.12 · FastAPI · Pandas · scikit-learn (HistGBR) · Uvicorn
Frontend  Next.js 16 · TypeScript · Tailwind CSS 4 · Framer Motion · Web Speech API
Data      ASTrAM incident CSV (8,173 rows) — no external APIs
Map       Custom Canvas renderer — no tile provider, fully offline
```

---

## Project Structure

```
netra/
├── backend/
│   ├── data/incidents.csv     # ASTrAM data (8,173 rows)
│   ├── pipeline.py            # Data cleaning + ML training + scoring
│   ├── models.py              # Pydantic response models
│   ├── main.py                # FastAPI endpoints
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/               # Next.js App Router
│   │   ├── components/        # Map, Triage, Events, Dispatch, VoiceBar
│   │   ├── hooks/             # useNetraData, useVoice
│   │   └── lib/               # API client, types
│   └── public/netra_data.json # Offline fallback
├── docs/                      # Submission docs
├── run.sh                     # One-command start
└── .env.example
```

---

## Key Numbers

- **1,007** active incidents scored in real time
- **7,166** closed incidents used for ML training
- **84** critical-tier incidents (impact ≥ 62)
- **683** high-tier incidents (impact ≥ 48)
- **8.6x** capacity exceeded at Chinnaswamy (79 officers assigned vs 515 NETRA recommends)
- **MAE** ~169 min clearance prediction (high variance dataset; blended with corridor median for stability)

---

## Requirements

- Python 3.12
- Node.js / Bun (Bun recommended)
- No internet required after install (fonts degrade gracefully offline)
