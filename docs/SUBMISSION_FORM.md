# Hackathon Submission Form — Fill-in Guide

## Title
NETRA — Network for Enhanced Traffic Recognition & Analysis

## Description
NETRA is a live traffic command console for Bengaluru Traffic Police that transforms raw ASTrAM incident data into an ML-scored, voice-dispatched command interface.

**What it does:**
- Loads 8,173 ASTrAM incident records and scores all 1,007 active incidents with a composite impact formula (clearance time, corridor frequency, road closure, crowd risk, severity)
- Trains a HistGradientBoostingRegressor on 7,166 closed incidents to predict clearance time
- Renders a real-time canvas map of Bengaluru with 1,007 tier-colored pulsing incident dots and radar sweep — no tile provider, fully offline
- Ranks incidents by impact score (CRITICAL / HIGH / MODERATE / LOW) — replacing ASTrAM's flat "High/Medium/Low" priority
- Detects crowd event risk: tonight's RCB match at Chinnaswamy Stadium expects 300,000 people against a 35,000 capacity (8.6x) — NETRA recommends 515 officers; 79 are assigned
- Speaks dispatch out loud via Web Speech API (zero API key, offline)
- Falls back to bundled JSON if backend is unreachable — demo works without internet

**The core insight:** Bengaluru officers currently see 1,007 identical incidents. NETRA tells them: fix this one first, send 9 officers, it will clear in 10 hours, here's why.

## Theme
Smart Mobility / Traffic Intelligence / Public Safety Technology

## Instructions to Run

```
Prerequisites:
- Python 3.10+ (tested on 3.12)
- Node.js 18+ OR Bun (recommended)
- Git

Step 1: Clone the repository
  git clone <repo-url>
  cd netra

Step 2: Install backend dependencies
  cd backend
  pip install -r requirements.txt

Step 3: Ensure incidents.csv is present
  File should be at: backend/data/incidents.csv
  (ASTrAM export: "Astram event data_anonymized" CSV)

Step 4: Start the backend
  python -m uvicorn main:app --host 0.0.0.0 --port 8002

Step 5: (New terminal) Install and start the frontend
  cd frontend
  bun install    # or: npm install
  bun run dev    # or: npm run dev
  # For production: bun run build && bun run start

Step 6: Open the console
  http://localhost:3000

The boot overlay runs for ~4 seconds, then the live command console appears.
Click any red/amber dot on the map to select an incident.
Click GO LIVE to hear the top 5 incidents read aloud.
Click DISPATCH to send units and hear voice confirmation.

Offline mode: if backend is unavailable, the frontend automatically
falls back to the bundled public/netra_data.json with all 1,007 incidents.
```

## Demo Link
http://localhost:3000 (local deployment — see Instructions to Run)

## Video URL
[Record a 90-second screen capture following docs/DEMO_SCRIPT.md]

## Repository URL
[Your GitHub repo URL]

## Pitch Deck
Upload: docs/pitch_deck.html (open in browser for presentation)
OR convert to PDF: print pitch_deck.html → Save as PDF from browser
