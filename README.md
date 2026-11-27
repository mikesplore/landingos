# LandingOS

**Coastal Fisheries & Cold-Chain Coordination Prototype**

Built for **Pre-DevFest Pwani 2026 · Day One: Build With Antigravity** (Builders Challenge).

- **Live App (Cloud Run):** https://landingos-671156277729.africa-south1.run.app/
- **Challenge Track:** Sustainability & Social Impact

---

## Submission Status

- [x] **Functional Prototype:** Live on Google Cloud Run (`https://landingos-671156277729.africa-south1.run.app/`)
- [x] **Track:** Sustainability & Social Impact
- [ ] **Proposal Deck (PDF):** In progress
- [ ] **Demo Video (3 minutes):** In progress

---

## What LandingOS Does

LandingOS helps landing-site operators along the Mombasa coast (Mikindani, Likoni, Vanga, Mtwapa, Tudor Creek, and Shimoni) coordinate incoming catches with buyers, ice suppliers, and cold-storage facilities before fish spoils.

### Key Workflows
- **Overview Dashboard:** Live operational KPIs (active landings, registered catch, unallocated catch, preservation risk), prioritized alerts, and recent coordination activity.
- **Landing Events & Catch Inventory:** Register new catch arrivals, filter/search events, update landing status, and monitor preservation readiness.
- **Buyer Coordination:** Reserve catch quantities for traders (capped at remaining unallocated catch) and cancel reservations when needed.
- **Ice Supply & Cold Storage:** Track supplier and facility capacity and allocate resources local-first before drawing from the wider coastal network.
- **AI Operational Insights:** Grounded analysis via `POST /api/ai-analysis` using Google Gemini (`generateContent` API) with a deterministic fallback. Every recommended action requires explicit operator approval before modifying state.
- **Impact Reports:** Simulated metrics for coordinated catch, preserved volume, and estimated post-harvest losses avoided.

---

## Theme Alignment: Build · Secure · Scale

- **Build:** Functional Angular 22 + Node.js prototype built with Google Antigravity, backed by unit tests (`src/app/app.spec.ts`).
- **Secure:** Server-side `factsFrom()` in `server.mjs` computes deterministic quantities from live state and instructs Gemini to explain urgency and next steps without inventing or altering numbers. All state mutations require human approval, and `.env` is excluded via `.dockerignore` and `.gitignore`.
- **Scale:** Packaged as a stateless Node 24 Alpine container (`Dockerfile`) listening on `PORT` (`8080`) for automatic scaling on Google Cloud Run (`africa-south1`). *(Demo state currently persists in browser `localStorage`; multi-user production scale would replace this with a shared backend database such as Firestore or Cloud SQL.)*

---

## Tech Stack

- **Frontend:** Angular 22 (`@angular/core`, `@angular/forms`, `@angular/common/http`), TypeScript
- **Server:** Node.js (`server.mjs`) serving `dist/landing-os/browser` and `POST /api/ai-analysis`
- **AI Model:** Google Gemini via `generativelanguage.googleapis.com` (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`) with deterministic fallback when `GEMINI_API_KEY` is not set
- **Deployment:** Docker + Google Cloud Run (`africa-south1`)

---

## Local Development

### Prerequisites
- Node.js 20+ (Docker image uses Node 24 Alpine)
- npm

### Install & Run
```bash
npm install
npm start
```
Open `http://localhost:4200/` for the Angular dev server.

### Build & Run Production Server
```bash
npm run build
GEMINI_API_KEY=your_key_here npm run serve:demo
```
The production server (`server.mjs`) serves the built app and `/api/ai-analysis` on `http://localhost:8080/` (or `PORT` if set). See `.env.example` for supported environment variables:
- `GEMINI_API_KEY` — Google Gemini API key (optional locally; falls back to deterministic summary if unset)
- `GEMINI_MODEL` — Gemini model ID (defaults to `gemini-3.5-flash-lite`)

### Run Unit Tests
```bash
npm test -- --watch=false
```

### Container Build
```bash
docker build -t landingos .
docker run -p 8080:8080 -e GEMINI_API_KEY=your_key_here landingos
```
