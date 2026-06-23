# NETRA — Demo Script (90 seconds)

**Audience:** Bengaluru Traffic Police leadership + Flipkart technical SMEs
**Setup:** Laptop, full-screen browser at http://localhost:3000, audio on

---

## Pre-Demo Checklist

- [ ] Backend running: `curl localhost:8002/health` returns `{"status":"ok"}`
- [ ] Frontend running: http://localhost:3000 loads
- [ ] Volume at 60–70% (voice dispatch must be audible)
- [ ] Browser tab full-screened (F11)
- [ ] Backup: http://localhost:3000 works offline via netra_data.json

---

## Script

### 0:00 — Boot Sequence (hands-off, 4 seconds)

> *(Browser loads, boot overlay runs automatically)*

Say: **"This is NETRA — The Eye. Watch what happens when you turn on the system."**

Boot lines animate:
- LOADING ASTrAM INCIDENT CORPUS...
- TRAINING CLEARANCE MODEL...
- SCORING ACTIVE INCIDENTS [1,007]...

"NETRA // THE EYE IS ONLINE" appears. Voice says: *"NETRA command interface online. Bengaluru traffic command active."*

---

### 0:05 — The Map (10 seconds)

> *(TRIAGE tab is active by default. Point at the canvas map.)*

Say: **"1,007 active incidents. Every dot is real ASTrAM data from today. Red is critical, amber is high. The radar sweep is live."**

Click a red dot on the map.

Voice reads: *"Incident INC-XXXX. Construction. Tier critical. Impact score 74.7. Estimated clearance 579 minutes. Corridor: Bellary Road 1."*

Say: **"The system just told us: Bellary Road is going to be blocked for nearly 10 hours. The old priority? Just 'High'. Same bucket as everything else."**

---

### 0:20 — Triage Panel (15 seconds)

> *(Point at the right panel — ranked list)*

Say: **"NETRA ranks every incident by impact score. Not by when it was logged. By actual traffic damage — clearance time, corridor load, road closure, crowd risk."**

Point at the TIER column:
**"See this column? 'OLD PRI' — what ASTrAM assigned. 'High' for everything. NETRA gives you critical, high, moderate, low — with a number. 84.7 versus 49.2. That's the difference between deploying now versus later."**

Click the CRITICAL filter button.

**"84 critical incidents right now. These are the ones that will cascade if you don't act in the next hour."**

---

### 0:38 — Events Tab (15 seconds)

> *(Click EVENTS tab)*

Say: **"Tonight. RCB match. Chinnaswamy Stadium."**

The hero card appears with red "CAPACITY EXCEEDED 8.6x" banner.

**"300,000 people. Venue holds 35,000. That's 8.6 times capacity on the streets around it."**

Point at the contrast box:

**"79 officers assigned. NETRA recommends 515. That gap — that's the gap between a managed evening and Bengaluru gridlock."**

---

### 0:55 — Dispatch Tab (20 seconds)

> *(Click DISPATCH tab)*

Say: **"NETRA doesn't just show you the problem. It closes the loop."**

The top critical incident is pre-selected. Point at manpower:

**"Impact 74.7. 9 officers recommended. Road closure — 4 of those are just for traffic diversion."**

Click "USE NETRA" button to auto-fill units. Type a short message or leave default. Click DISPATCH UNITS.

Voice says: *"Dispatch confirmed. 9 units en route to [location]. Incident: construction. Estimated clearance: 579 minutes."*

**"Dispatch confirmed. Spoken out loud. Logged. No radio call needed."**

---

### 1:15 — GO LIVE (15 seconds)

> *(Click GO LIVE button in the bottom bar)*

Voice begins reading the top 5 incidents automatically.

**"GO LIVE mode. Every morning briefing, every shift handover — NETRA reads the top incidents aloud. Your officers don't even need to look at a screen."**

Let it speak one incident, then say:

**"This is what it means to give Bengaluru's traffic police a command intelligence layer — not just a log viewer. NETRA sees everything, ranks everything, speaks everything."**

Click STOP.

---

### 1:28 — Close (2 seconds)

**"NETRA. The Eye is Online."**

---

## Fallback Scenarios

| Problem | Response |
|---|---|
| Backend down | Offline badge shows, all features work from bundled JSON |
| No audio | Show voice bar waveform animating, explain "this speaks dispatch aloud" |
| Slow load | "Boot sequence is intentional — it's loading and scoring 1,007 real incidents live" |
| Map dots not visible | Zoom browser to 90%, dots are sized relative to canvas |

---

## Key Numbers to Remember

- **1,007** active incidents
- **8,173** total rows in ASTrAM corpus
- **7,166** training samples for the ML model
- **84** critical incidents right now
- **8.6x** capacity exceeded at Chinnaswamy
- **79** officers assigned vs **515** recommended
- **10 hours** predicted clearance for the top critical incident
