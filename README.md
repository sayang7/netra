# NETRA · नेत्र · ನೇತ್ರ
### *The Eye That Never Blinks*

> AI-powered traffic command intelligence for the Bengaluru Traffic Police.
> Built for **Flipkart Gridlock Hackathon 2025**.

![Status](https://img.shields.io/badge/status-live-00C8F0?style=flat-square)
![Stack](https://img.shields.io/badge/stack-Next.js%20%2B%20FastAPI-1A2535?style=flat-square)
![Languages](https://img.shields.io/badge/languages-EN%20%7C%20हि%20%7C%20ಕನ್ನಡ-F0A020?style=flat-square)

---

## What It Does

NETRA transforms 8,204 real Bengaluru Traffic Police incident records into a live command intelligence system. A sub-inspector opens it and instantly knows:

- **Where** the 15 active situation clusters are — color-coded by risk level
- **What** corridor congestion looks like — Google Maps-style polylines
- **Who** to send — nearest police stations with ETAs and officer counts
- **What's coming** — predictive surge alerts based on historical hour patterns
- **What happened** — live incident feed replayed from real BTP records

All of this speaks to them in **Kannada, Hindi, or English** via voice.

---

## Demo Scenario — RCB vs CSK, Chinnaswamy Stadium

1. App boots → analyzes 8,204 incidents → 15 situations identified
2. **T+3.5s** — FLASH ALERT: IPL match tonight, 35,000 fans, 3× historical incident rate near Chinnaswamy
3. **T+10s** — Live news: crowd surge at Queens Road & MG Road Metro
4. **T+17s** — Predicted surge: +180% traffic density, 87% model confidence
5. Tap "Deploy" → nearest stations listed → dispatch order auto-generated → voice reads it aloud

---

## Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js 16 (Turbopack), React 19, TypeScript, Leaflet.js |
| Backend | Python 3.12, FastAPI, pandas, scikit-learn |
| AI | Claude (Anthropic) for chat + voice briefings |
| Map | CartoDB dark tiles, canvas renderer |
| Voice | Web Speech API (browser-native, no API key needed) |
| Data | 8,204 real BTP incident records (Nov 2023–Apr 2024) |

---

## Local Development

### Backend
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env   # add your ANTHROPIC_API_KEY
uvicorn main:app --reload --port 8002
```

### Frontend
```bash
cd frontend
bun install
bun run dev   # http://localhost:3000
```

Or use the root `run.sh` to start both together.

---

## Deployment

### Backend → Render
1. Go to [render.com](https://render.com) → **New → Blueprint**
2. Connect this GitHub repo
3. Render picks up `render.yaml` automatically
4. Add env var: `ANTHROPIC_API_KEY=sk-ant-...`
5. Deploy — your backend URL will be `https://netra-backend.onrender.com`

### Frontend → Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New Project**
2. Import this GitHub repo
3. Set **Root Directory** to `frontend`
4. Add env var: `NEXT_PUBLIC_API_URL=https://netra-backend.onrender.com`
5. Deploy

---

## Environment Variables

| Variable | Where | Description |
|----------|-------|-------------|
| `ANTHROPIC_API_KEY` | Backend (Render) | Powers the AI chat assistant |
| `NEXT_PUBLIC_API_URL` | Frontend (Vercel) | Points to your Render backend URL |

---

## Features

- **15 situation clusters** — grouped by BTP police station zones
- **21 road corridors** — congestion levels derived from incident density
- **Predictive surge** — `hour_relevance > 1.5` fires ⚡ badge automatically
- **Voice brief** — "Brief Me" speaks 30-second city overview via Web Speech API
- **Go Live** — narrates top 5 situations sequentially
- **3-language UI** — full translation including voice, cards, modal, chat
- **AI chat** — Claude-powered Q&A about deployments, patterns, and risk
- **Offline fallback** — static JSON served when backend is unreachable
- **Deploy modal** — nearest stations, ETAs, auto-generated dispatch message
- **Notification stack** — slide-in event alerts with auto-expire timers

---

*Built with ❤️ for Bengaluru's traffic cops.*
