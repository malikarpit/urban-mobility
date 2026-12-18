<div align="center">

# Urban Mobility — AI-Driven Sustainable Route Optimization Platform

**Full-stack FastAPI + React 19 multi-objective urban route optimizer cutting tailpipe CO₂ by 21.0% (Balanced) to 34.2% (Eco) via Pareto Dominance & TOPSIS, paired with a `HistGradientBoostingRegressor` traffic delay predictor (`R² = 0.8898`) and native macOS / Windows / Docker parity.**

[![CI (Ubuntu · macOS · Windows)](https://github.com/malikarpit/urban-mobility/actions/workflows/ci.yml/badge.svg)](https://github.com/malikarpit/urban-mobility/actions/workflows/ci.yml)
[![Interactive Pareto & CO₂ Lab](https://github.com/malikarpit/urban-mobility/actions/workflows/pages.yml/badge.svg)](https://malikarpit.github.io/urban-mobility/)
[![Release](https://img.shields.io/github/v/release/malikarpit/urban-mobility?color=22c55e)](https://github.com/malikarpit/urban-mobility/releases/tag/v1.0.0)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB.svg)](backend/requirements.txt)
[![React 19 + Vite 8](https://img.shields.io/badge/React%2019-Vite%208-61DAFB.svg)](frontend/package.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

<br />

**[Interactive Pareto/TOPSIS Lab](https://malikarpit.github.io/urban-mobility/)** &nbsp;&bull;&nbsp; **[Architecture](#system-architecture)** &nbsp;&bull;&nbsp; **[Empirical Benchmarks](#empirical-benchmarks--visual-proof)** &nbsp;&bull;&nbsp; **[macOS · Windows · Docker](#quick-start-macos-windows--docker)** &nbsp;&bull;&nbsp; **[API Reference](#api-endpoints)** &nbsp;&bull;&nbsp; **[Technical Report](docs/TECHNICAL_STATISTICAL_REPORT.md)**

</div>

---

## Why Urban Mobility?

Conventional navigation engines optimize almost exclusively for minimum travel duration—routing commuters onto congested arterial corridors where stop-and-go idling spikes fuel burn, tailpipe CO₂, and roadside air-pollution exposure.

**Urban Mobility** reframes route recommendation as an end-to-end **Multi-Criteria Decision Analysis (MCDA)** pipeline that balances four competing objectives in real time (**Travel Time**, **Congestion Delay**, **Powertrain-Specific CO₂**, and **Pollution Exposure Proxy**), runs cleanly offline via `MockTrafficProvider` with zero API keys required, and works identically on **macOS, Windows, and Linux/Docker**.

- **-21.0% CO₂ & -65.7% Congestion Delay (Balanced TOPSIS):** Benchmarked across 10 representative urban corridors in Pune & Hyderabad for only `+6.7%` travel time (`-34.2%` CO₂ in Eco mode), with **`85.9%` Rank-1 stability** under ±0.05 random weight perturbation (100 Monte Carlo trials).
- **Gradient-Boosted Delay Predictor (`R² = 0.8898`):** `HistGradientBoostingRegressor` trained on 5,000 urban traffic records (`MAE = 0.0578`, `RMSE = 0.0767`) across 7 temporal, spatial, and corridor-density features.
- **6 Powertrains + Public Transit Equity:** Physical congestion-adjusted CO₂ engine covering Petrol, Diesel, Hybrid, Motorcycle, Electric (grid-adjusted), and **Bus per-passenger occupancy (`N = 25` riders, reducing 14.91 kg gross to `0.597 kg/pax`)**.
- **Single-Call Routes API (`-50%` API Quota):** Extracts both `duration` and `staticDuration` in a single `TRAFFIC_AWARE` Google Routes v2 call, with automatic offline fallback when no API key is configured.

---

## System Architecture

```mermaid
flowchart LR
    subgraph CLIENT["Frontend (React 19 · Vite 8 · Tailwind · Leaflet)"]
        UI["Route & Powertrain Controls<br/>6 Powertrains · Future Departure"]
        SLIDERS["Dynamic TOPSIS Sliders<br/>w_time · w_eco · w_traffic · w_pollution"]
        MAP["Interactive Leaflet Map<br/>Green / Amber / Red Speed Polylines"]
    end

    subgraph API["FastAPI Backend (:8000)"]
        ROUTER["/traffic/fetch · /traffic/rerank · /traffic/ml-info"]
        PROV["Traffic Provider Abstraction<br/>Google Routes v2 (Single-Call) ↔ MockTrafficProvider"]
        ML["Objective 2: ML Delay Predictor<br/>HistGradientBoostingRegressor (R² = 0.8898)"]
        CO2["Objective 3: CO₂ & Exposure Engine<br/>Petrol · Diesel · Hybrid · EV · Moto · Bus (N=25)"]
        MOO["Objective 4: Pareto Dominance + TOPSIS<br/>Vector Normalization · Ideal Distance Closeness"]
    end

    UI -->|"POST /traffic/fetch"| ROUTER
    SLIDERS -->|"POST /traffic/rerank (<5ms)"| MOO
    ROUTER --> PROV --> ML --> CO2 --> MOO --> MAP

    classDef ui fill:#1e1b4b,stroke:#818cf8,color:#e0e7ff
    classDef api fill:#0c4a6e,stroke:#38bdf8,color:#e0f2fe
    classDef ml fill:#064e3b,stroke:#34d399,color:#d1fae5
    classDef opt fill:#451a03,stroke:#f59e0b,color:#fef3c7

    class UI,SLIDERS,MAP ui
    class ROUTER,PROV api
    class ML,CO2 ml
    class MOO opt
```

---

## Empirical Benchmarks & Visual Proof

All charts and metrics below are generated directly from [`backend/evaluate_benchmark.py`](backend/evaluate_benchmark.py), [`backend/services/ml_traffic_predictor.py`](backend/services/ml_traffic_predictor.py), and [`backend/services/emissions_calculator.py`](backend/services/emissions_calculator.py).

### 1. Multi-Corridor Strategy Benchmark (Table III · 10 Pune & Hyderabad Corridors)

![Multi-Corridor Strategy Benchmark](docs/assets/strategy_benchmark_chart.svg)

| Routing Strategy | Duration (min) | Congestion Delay (%) | Tailpipe CO₂ (kg) | Exposure Proxy (P) | Savings vs. Fastest Baseline |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Fastest Route** *(Baseline)* | `30.40 ± 2.01` | `34.00 ± 6.45` | `3.93 ± 0.41` | `43.00 ± 1.20` | Reference baseline |
| **Provider Fuel-Efficient** | `32.50 ± 2.33` | `16.15 ± 1.73` | `3.55 ± 0.45` | `37.19 ± 1.21` | `-9.7%` CO₂ · `-52.5%` delay · `+6.9%` time |
| **Proposed (Balanced TOPSIS)** | `32.43 ± 2.22` | `11.65 ± 0.70` | **`3.11 ± 0.53`** | **`35.49 ± 1.45`** | **`-21.0%` CO₂ · `-65.7%` delay · `-17.5%` exposure** (`+6.7%` time) |
| **Proposed (Eco TOPSIS)** | `42.25 ± 4.41` | `6.58 ± 0.76` | **`2.59 ± 0.64`** | **`35.44 ± 1.49`** | **`-34.2%` CO₂ · `-80.6%` delay · `-17.6%` exposure** (`+39.0%` time) |

- **TOPSIS Sensitivity Stability:** **`85.9%` Rank-1 stability** under ±0.05 random weight perturbation across 100 Monte Carlo trials (verifying robust convergence against slider jitter).

### 2. ML Traffic Delay Predictor (`R² = 0.8898`) & Powertrain CO₂ Footprint

![ML Delay Predictor Parity and Powertrain CO2 Emissions](docs/assets/ml_and_powertrain_chart.svg)

- **Holdout Test Performance (`N = 1,000` test / `5,000` total records):** `R² = 0.8898`, `MAE = 0.0578`, `RMSE = 0.0767` using 7 engineered features (`hour_of_day`, `day_of_week`, `is_weekend`, `is_rush_hour`, `distance_km`, `free_flow_duration_min`, `urban_density_index`).
- **15 km Corridor CO₂ Footprint (50% Free / 30% Slow / 20% Jam):** Petrol `3.443 kg` → Diesel `3.302 kg` → Hybrid `1.928 kg` → Motorcycle `1.469 kg` → Electric (Grid) `1.431 kg` (`-58.4%`) → **Bus Per-Passenger (`N=25`) `0.597 kg/pax`** (`-82.7%` vs. Petrol car).

### 3. Automated Cross-Platform Verification

| Verification Check | Command | Observed Result |
| :--- | :--- | :--- |
| **Offline Pytest Suite (FastAPI + 4 Objectives)** | `cd backend && pytest` | **15 / 15 passed** in `1.18s` (Ubuntu, macOS & Windows CI) |
| **Data Science End-to-End Runner** | `cd backend && python test_full_stack_ds.py` | **4 / 4 Objectives PASSED** (`R² = 0.8898`, Stability `85.9%`) |
| **Table III Corridor Benchmark** | `cd backend && python evaluate_benchmark.py` | `-21.0%` Balanced CO₂ / `-34.2%` Eco CO₂ reproduced |
| **Frontend Static Lint & Build** | `cd frontend && npm run lint && npm run build` | **`0` warnings / `0` errors** (`oxlint` 11 ms) · Vite build `497 ms` |

---

## Quick Start (macOS, Windows & Docker)

![Cross-Platform Launch Guide](docs/assets/cross_platform_quickstart.svg)

No Google API key is needed to evaluate the full stack—if `GOOGLE_ROUTES_API_KEY` is left as the template placeholder, the backend automatically switches to **Offline Simulated Mode (`MockTrafficProvider`)** with full ML predictions, CO₂ calculations, and TOPSIS re-ranking.

### Option 1: Native 1-Command Launch (macOS / Linux)

```bash
git clone https://github.com/malikarpit/urban-mobility.git
cd urban-mobility
./start.sh
```

`start.sh` automatically initializes `backend/.env`, creates `backend/.venv`, installs Python and Node dependencies on first run, opens `http://localhost:5173`, and cleanly terminates both servers on `Ctrl+C`.

### Option 2: Native 1-Command Launch (Windows 10 / 11)

Double-click [`start.bat`](start.bat) in Explorer or run from Command Prompt / PowerShell:

```bat
git clone https://github.com/malikarpit/urban-mobility.git
cd urban-mobility
start.bat
```

Or in PowerShell (single terminal with `Ctrl+C` teardown):

```powershell
.\start.ps1
```

Both Windows launchers handle folder paths containing spaces, bootstrap `backend\.venv` and `frontend\node_modules` automatically, and enforce native CRLF/LF line endings via [`.gitattributes`](.gitattributes).

### Option 3: Universal Docker Compose (macOS · Windows WSL2 · Linux)

```bash
docker compose up --build
```

- **Frontend UI:** http://localhost:5173
- **FastAPI Backend:** http://localhost:8000
- **Interactive Swagger Docs:** http://localhost:8000/docs

### Enabling Live Google Routes API (Optional)

Copy `backend/.env.example` to `backend/.env` and set a restricted Google Cloud Routes API key:

```env
GOOGLE_ROUTES_API_KEY=your_restricted_google_routes_api_key
```

---

## API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health check and active objective manifest |
| `POST` | `/traffic/fetch` | Full 4-stage pipeline: route retrieval → ML delay forecast → CO₂ engine → Pareto/TOPSIS ranking |
| `POST` | `/traffic/rerank` | Sub-5ms in-memory TOPSIS re-ranking when preference sliders move (zero external API calls) |
| `GET` | `/traffic/ml-info` | Returns `HistGradientBoostingRegressor` feature schema and live holdout metrics (`R²`, `MAE`, `RMSE`) |

---

## Repository Layout

```text
urban-mobility/
├── .github/workflows/       # 3-OS CI (Ubuntu, macOS, Windows) & GitHub Pages workflow
├── backend/
│   ├── main.py              # FastAPI app & ML model lifespan pre-warming
│   ├── routers/traffic.py   # /traffic/fetch, /traffic/rerank, /traffic/ml-info
│   ├── services/            # google_routes, traffic_provider, ml_traffic_predictor,
│   │                        # emissions_calculator, moo_optimizer, traffic_scorer
│   ├── models/schemas.py    # Typed Pydantic v2 request/response contracts
│   ├── tests/               # Offline cross-platform pytest suite (15 tests)
│   ├── evaluate_benchmark.py# Reproducible Table III 10-corridor & Monte Carlo script
│   ├── Dockerfile           # Python 3.12 backend container
│   └── .env.example         # Sanitized environment template
├── frontend/
│   ├── src/                 # React 19 + Tailwind + Leaflet speed-coded route UI
│   └── Dockerfile           # Node 22 Alpine frontend container
├── docs/
│   ├── assets/              # Data-driven benchmark, ML parity & quickstart SVGs
│   └── TECHNICAL_STATISTICAL_REPORT.md
├── site/                    # Interactive GitHub Pages Pareto/TOPSIS & CO₂ Explorer
├── docker-compose.yml       # Universal root Docker Compose (optional .env + healthcheck)
├── start.sh                 # Native macOS & Linux bootstrap launcher
├── start.bat / start.ps1    # Native Windows CMD & PowerShell bootstrap launchers
└── LICENSE / SECURITY.md / CONTRIBUTING.md / CODE_OF_CONDUCT.md
```

---

## Security, Contributing & License

- **Security & Contributing:** See [`SECURITY.md`](SECURITY.md), [`CONTRIBUTING.md`](CONTRIBUTING.md), and [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- **License:** Released under the [MIT License](LICENSE).
