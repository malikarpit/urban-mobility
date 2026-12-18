(() => {
  "use strict";

  // Theme toggle
  const themeBtn = document.getElementById("themeToggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const root = document.documentElement;
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    });
  }

  // Real corridor datasets from backend/evaluate_benchmark.py
  const CORRIDORS = {
    PUNE_01: [
      { id: "A", name: "via Aundh / University Road (Fastest)", duration: 31.0, delay: 38.0, co2: 4.15, pollution: 44.0 },
      { id: "B", name: "via Wakad Bypass (Provider Fuel-Efficient)", duration: 33.2, delay: 16.5, co2: 3.65, pollution: 37.5 },
      { id: "C", name: "via Old Highway Transit Link (Balanced)", duration: 32.8, delay: 11.0, co2: 3.05, pollution: 35.0 },
      { id: "D", name: "via Green Transit Corridor (Eco)", duration: 44.0, delay: 6.0, co2: 2.45, pollution: 34.5 },
    ],
    PUNE_02: [
      { id: "A", name: "via Senapati Bapat Arterial (Fastest)", duration: 28.0, delay: 34.0, co2: 3.60, pollution: 42.5 },
      { id: "B", name: "via Pune Bypass (Provider Fuel-Efficient)", duration: 30.0, delay: 17.0, co2: 3.25, pollution: 37.0 },
      { id: "C", name: "via Bund Garden Connector (Balanced)", duration: 30.6, delay: 12.0, co2: 2.80, pollution: 35.2 },
      { id: "D", name: "via Nagar Road Green Corridor (Eco)", duration: 40.5, delay: 6.0, co2: 2.25, pollution: 34.8 },
    ],
    HYD_02: [
      { id: "A", name: "via Tank Bund Central Arterial (Fastest)", duration: 27.5, delay: 38.0, co2: 3.10, pollution: 43.2 },
      { id: "B", name: "via Necklace Road Bypass (Fuel-Efficient)", duration: 29.5, delay: 16.5, co2: 2.75, pollution: 36.8 },
      { id: "C", name: "via Lower Tank Bund Link (Balanced)", duration: 29.8, delay: 11.5, co2: 2.42, pollution: 35.1 },
      { id: "D", name: "via Outer Green Belt (Eco)", duration: 38.5, delay: 6.5, co2: 1.98, pollution: 34.2 },
    ],
  };

  let activeCorridor = "PUNE_01";
  const slTime = document.getElementById("slTime");
  const slEco = document.getElementById("slEco");
  const slTraffic = document.getElementById("slTraffic");
  const slPoll = document.getElementById("slPoll");
  const lblTime = document.getElementById("lblTime");
  const lblEco = document.getElementById("lblEco");
  const lblTraffic = document.getElementById("lblTraffic");
  const lblPoll = document.getElementById("lblPoll");
  const routeCards = document.getElementById("routeCards");
  const topsisSummary = document.getElementById("topsisSummary");

  function isParetoOptimal(candidate, allRoutes) {
    return !allRoutes.some(
      (other) =>
        other.id !== candidate.id &&
        other.duration <= candidate.duration &&
        other.delay <= candidate.delay &&
        other.co2 <= candidate.co2 &&
        other.pollution <= candidate.pollution &&
        (other.duration < candidate.duration ||
          other.delay < candidate.delay ||
          other.co2 < candidate.co2 ||
          other.pollution < candidate.pollution)
    );
  }

  function computeTopsis(routes, weights) {
    const keys = ["duration", "co2", "delay", "pollution"];
    const wArr = [weights.time, weights.eco, weights.traffic, weights.poll];
    const norms = keys.map((k) => Math.sqrt(routes.reduce((s, r) => s + r[k] * r[k], 0)) || 1);

    const weighted = routes.map((r) =>
      keys.map((k, idx) => (r[k] / norms[idx]) * wArr[idx])
    );

    // All 4 criteria are cost criteria (lower is better)
    const idealBest = keys.map((_, idx) => Math.min(...weighted.map((row) => row[idx])));
    const idealWorst = keys.map((_, idx) => Math.max(...weighted.map((row) => row[idx])));

    return routes
      .map((r, i) => {
        const dBest = Math.sqrt(weighted[i].reduce((s, v, j) => s + (v - idealBest[j]) ** 2, 0));
        const dWorst = Math.sqrt(weighted[i].reduce((s, v, j) => s + (v - idealWorst[j]) ** 2, 0));
        const closeness = dBest + dWorst === 0 ? 0.5 : dWorst / (dBest + dWorst);
        return {
          ...r,
          score: Math.round(closeness * 1000) / 10,
          pareto: isParetoOptimal(r, routes),
        };
      })
      .sort((a, b) => b.score - a.score);
  }

  function renderTopsis() {
    const rawT = Number(slTime.value);
    const rawE = Number(slEco.value);
    const rawTr = Number(slTraffic.value);
    const rawP = Number(slPoll.value);
    const total = rawT + rawE + rawTr + rawP || 1;
    const weights = {
      time: rawT / total,
      eco: rawE / total,
      traffic: rawTr / total,
      poll: rawP / total,
    };

    lblTime.textContent = weights.time.toFixed(2);
    lblEco.textContent = weights.eco.toFixed(2);
    lblTraffic.textContent = weights.traffic.toFixed(2);
    lblPoll.textContent = weights.poll.toFixed(2);

    const routes = CORRIDORS[activeCorridor];
    const fastest = routes.reduce((min, r) => (r.duration < min.duration ? r : min), routes[0]);
    const ranked = computeTopsis(routes, weights);
    const winner = ranked[0];
    const co2Delta = (((winner.co2 - fastest.co2) / fastest.co2) * 100).toFixed(1);
    const delayDelta = (((winner.delay - fastest.delay) / fastest.delay) * 100).toFixed(1);

    topsisSummary.innerHTML =
      `<strong>Recommended: Route ${winner.id}</strong> (TOPSIS <code>${winner.score.toFixed(1)}/100</code>) — ` +
      `vs. Fastest: <strong>${co2Delta}% CO₂</strong>, <strong>${delayDelta}% delay</strong>.`;

    routeCards.innerHTML = ranked
      .map(
        (r, idx) => `
        <div class="route-card ${idx === 0 ? "is-best" : ""}">
          <div class="route-top">
            <strong>#${idx + 1} · Route ${r.id} — ${r.name}</strong>
            <div class="route-badges">
              ${idx === 0 ? '<span class="badge badge-best">TOPSIS #1</span>' : ""}
              ${r.pareto ? '<span class="badge badge-pareto">Pareto Optimal</span>' : ""}
            </div>
          </div>
          <div class="route-metrics">
            <div>TOPSIS<strong>${r.score.toFixed(1)}</strong></div>
            <div>Duration<strong>${r.duration.toFixed(1)} min</strong></div>
            <div>Delay<strong>${r.delay.toFixed(1)}%</strong></div>
            <div>CO₂<strong>${r.co2.toFixed(2)} kg</strong></div>
          </div>
        </div>`
      )
      .join("");
  }

  document.querySelectorAll("[data-corridor]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-corridor]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      activeCorridor = btn.dataset.corridor;
      renderTopsis();
    });
  });

  const PRESETS = {
    fastest: [85, 5, 5, 5],
    balanced: [30, 30, 20, 20],
    eco: [10, 70, 10, 10],
  };
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [t, e, tr, p] = PRESETS[btn.dataset.preset];
      slTime.value = t;
      slEco.value = e;
      slTraffic.value = tr;
      slPoll.value = p;
      renderTopsis();
    });
  });

  [slTime, slEco, slTraffic, slPoll].forEach((el) => el.addEventListener("input", renderTopsis));
  renderTopsis();

  // Powertrain CO2 Calculator (matching backend/services/emissions_calculator.py factors)
  const slDist = document.getElementById("slDist");
  const slJam = document.getElementById("slJam");
  const slSlow = document.getElementById("slSlow");
  const lblDist = document.getElementById("lblDist");
  const lblJam = document.getElementById("lblJam");
  const lblSlow = document.getElementById("lblSlow");
  const co2Bars = document.getElementById("co2Bars");

  const POWERTRAINS = [
    { label: "Petrol Car", baseGkm: 192, slowPen: 0.25, jamPen: 0.60, riders: 1, color: "#ef4444" },
    { label: "Diesel Car", baseGkm: 184, slowPen: 0.25, jamPen: 0.60, riders: 1, color: "#f97316" },
    { label: "Hybrid Car", baseGkm: 112, slowPen: 0.15, jamPen: 0.35, riders: 1, color: "#eab308" },
    { label: "Motorcycle", baseGkm: 85, slowPen: 0.18, jamPen: 0.42, riders: 1, color: "#38bdf8" },
    { label: "Electric (Grid)", baseGkm: 90, slowPen: 0.05, jamPen: 0.12, riders: 1, color: "#22c55e" },
    { label: "Bus (Per-Pax, N=25)", baseGkm: 822, slowPen: 0.28, jamPen: 0.65, riders: 25, color: "#10b981" },
  ];

  function renderCo2() {
    const dist = Number(slDist.value);
    const jam = Number(slJam.value);
    const slow = Math.min(Number(slSlow.value), 100 - jam);
    lblDist.textContent = `${dist.toFixed(1)} km`;
    lblJam.textContent = `${jam}%`;
    lblSlow.textContent = `${slow}%`;

    const rows = POWERTRAINS.map((pt) => {
      const mult = 1.0 + (slow / 100) * pt.slowPen + (jam / 100) * pt.jamPen;
      const grossKg = (dist * pt.baseGkm * mult) / 1000;
      const effKg = grossKg / pt.riders;
      return { ...pt, grossKg, effKg };
    });

    const maxKg = Math.max(...rows.map((r) => r.effKg)) || 1;
    co2Bars.innerHTML = rows
      .map((r) => {
        const pct = Math.max(4, (r.effKg / maxKg) * 100).toFixed(1);
        const note = r.riders > 1 ? ` (gross ${r.grossKg.toFixed(2)} kg ÷ 25)` : "";
        return `
          <div>
            <div class="bar-row-top">
              <span><strong>${r.label}</strong><span class="muted-note">${note}</span></span>
              <strong class="mono">${r.effKg.toFixed(3)} kg</strong>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${r.color}"></div></div>
          </div>`;
      })
      .join("");
  }

  [slDist, slJam, slSlow].forEach((el) => el.addEventListener("input", renderCo2));
  renderCo2();

  // Cross-platform Quick Start Tabs
  const QS_SNIPPETS = {
    mac: `git clone https://github.com/malikarpit/urban-mobility.git
cd urban-mobility
./start.sh`,
    win: `git clone https://github.com/malikarpit/urban-mobility.git
cd urban-mobility

:: Command Prompt (or double-click start.bat)
start.bat

# PowerShell (single terminal with Ctrl+C teardown)
.\\start.ps1`,
    docker: `git clone https://github.com/malikarpit/urban-mobility.git
cd urban-mobility
docker compose up --build

# Open UI at http://localhost:5173 | API Docs at http://localhost:8000/docs`,
    test: `# Backend offline tests + Table III benchmark (macOS / Linux / Windows)
cd backend
python -m pip install -r requirements-dev.txt
python -m pytest
python test_full_stack_ds.py
python evaluate_benchmark.py

# Frontend static lint & Vite production build
cd ../frontend
npm ci && npm run lint && npm run build`,
  };

  const qsCode = document.getElementById("qsCode");
  const copyBtn = document.getElementById("copyQsBtn");
  let activeQs = "mac";

  function renderQs() {
    qsCode.textContent = QS_SNIPPETS[activeQs];
  }
  document.querySelectorAll("[data-qs]").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll("[data-qs]").forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      activeQs = tab.dataset.qs;
      renderQs();
    });
  });
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(QS_SNIPPETS[activeQs]);
        copyBtn.textContent = "Copied!";
        setTimeout(() => { copyBtn.textContent = "Copy"; }, 1400);
      } catch {
        copyBtn.textContent = "Select & Copy";
      }
    });
  }
  renderQs();
})();
