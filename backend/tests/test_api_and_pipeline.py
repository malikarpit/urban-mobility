"""
Offline Cross-Platform Pytest Suite (macOS / Linux / Windows).

Verifies:
  1. FastAPI HTTP endpoints (/health, /traffic/ml-info, /traffic/fetch, /traffic/rerank)
     using offline MockTrafficProvider fallback (zero external API keys required).
  2. All 4 Data Science objectives (traffic scoring, HistGradientBoosting ML predictor,
     powertrain CO2 emissions + 25-rider Bus equity, and Pareto/TOPSIS MOO).
  3. Table III multi-corridor empirical benchmark & Monte Carlo rank stability.
"""

from datetime import datetime
from pathlib import Path
import time
import pytest
from fastapi.testclient import TestClient

from main import app
from services.emissions_calculator import calculate_route_emissions
from services.google_routes import FIELD_MASK, _build_request_body, parse_routes
from services.ml_traffic_predictor import get_ml_predictor
from services.moo_optimizer import optimize_and_rank_routes
from services.traffic_scorer import score_route
from evaluate_benchmark import (
    evaluate_topsis_stability,
    get_benchmark_corridors,
    run_benchmark_evaluation,
)


@pytest.fixture
def client(monkeypatch):
    """FastAPI TestClient forced into deterministic offline MockTrafficProvider mode."""
    monkeypatch.setenv("GOOGLE_ROUTES_API_KEY", "")
    with TestClient(app) as test_client:
        yield test_client


# ─── API Endpoint Tests ──────────────────────────────────────────────────────

def test_health_endpoint(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["version"] == "2.0.0"
    assert len(body["objectives_active"]) == 4


def test_ml_info_endpoint(client):
    resp = client.get("/traffic/ml-info")
    assert resp.status_code == 200
    body = resp.json()
    assert body["model_type"] == "HistGradientBoostingRegressor"
    assert len(body["features"]) == 7
    metrics = body["metrics"]
    assert metrics["r2_score"] >= 0.85
    assert metrics["mae"] < 0.10
    assert metrics["samples"] >= 5000


@pytest.mark.parametrize("powertrain", ["PETROL", "DIESEL", "HYBRID", "ELECTRIC", "MOTORCYCLE", "BUS"])
def test_fetch_offline_all_powertrains(client, powertrain):
    vehicle_type = "MOTORCYCLE" if powertrain == "MOTORCYCLE" else ("ELECTRIC" if powertrain == "ELECTRIC" else "CAR")
    payload = {
        "origin": "Hinjewadi IT Park, Pune",
        "destination": "Pune Railway Station",
        "vehicle_type": vehicle_type,
        "powertrain": powertrain,
        "user_preferences": {"w_time": 0.30, "w_eco": 0.30, "w_traffic": 0.20, "w_pollution": 0.20},
    }
    resp = client.post("/traffic/fetch", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_simulated"] is True
    assert data["powertrain"] == powertrain
    assert len(data["routes"]) >= 2
    assert data["recommended_route_id"] == data["routes"][0]["route_id"]
    assert len(data["strategy_comparison"]) >= 3

    # Verify TOPSIS scores are sorted descending
    scores = [r["moo_score"] for r in data["routes"]]
    assert scores == sorted(scores, reverse=True)

    # Powertrain-specific invariants
    if powertrain == "ELECTRIC":
        assert all(r["ev_co2_savings_kg"] > 0 for r in data["routes"])
    if powertrain == "BUS":
        assert all(r["effective_co2_kg"] < r["co2_emissions_kg"] for r in data["routes"])


def test_rerank_endpoint_dynamic_sliders(client):
    fetch_resp = client.post(
        "/traffic/fetch",
        json={
            "origin": "Hyderabad, India",
            "destination": "Secunderabad, India",
            "vehicle_type": "CAR",
            "powertrain": "PETROL",
        },
    )
    assert fetch_resp.status_code == 200
    routes = fetch_resp.json()["routes"]

    t0 = time.perf_counter()
    rerank_resp = client.post(
        "/traffic/rerank",
        json={
            "origin": "Hyderabad, India",
            "destination": "Secunderabad, India",
            "powertrain": "PETROL",
            "routes": routes,
            "user_preferences": {"w_time": 0.05, "w_eco": 0.80, "w_traffic": 0.05, "w_pollution": 0.10},
        },
    )
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    assert rerank_resp.status_code == 200
    reranked = rerank_resp.json()
    assert reranked["recommended_route_id"] == reranked["routes"][0]["route_id"]
    assert elapsed_ms < 500.0


def test_fetch_validation_rejects_short_origin(client):
    resp = client.post("/traffic/fetch", json={"origin": "A", "destination": "Pune"})
    assert resp.status_code == 422


# ─── Objective-Level Unit & Benchmark Tests ──────────────────────────────────

def test_google_routes_single_call_and_fallback_parsing():
    assert "routes.staticDuration" in FIELD_MASK
    single_call_payload = {
        "routes": [
            {
                "duration": "1200s",
                "staticDuration": "900s",
                "distanceMeters": 15000,
                "description": "via Green Corridor",
                "routeLabels": ["FUEL_EFFICIENT"],
                "polyline": {"encodedPolyline": "mockPolyline123"},
                "travelAdvisory": {
                    "speedReadingIntervals": [
                        {"startPolylinePointIndex": 0, "endPolylinePointIndex": 10, "speed": "NORMAL"}
                    ]
                },
            }
        ]
    }
    parsed = parse_routes(single_call_payload)
    assert len(parsed) == 1
    assert parsed[0]["static_duration"] == 900.0
    assert parsed[0]["is_estimated_baseline"] is False
    assert parsed[0]["is_provider_fuel_efficient"] is True

    # Absent staticDuration triggers Tu = (L / 40.0) * 3600 fallback
    est = parse_routes({"routes": [{"duration": "1500s", "distanceMeters": 20000, "routeLabels": []}]})
    assert est[0]["static_duration"] == 1800.0
    assert est[0]["is_estimated_baseline"] is True

    # Two-wheeler travel mode drops DRIVE-only reference routes
    moto_body = _build_request_body("Origin A", "Destination B", vehicle_type="MOTORCYCLE")
    assert moto_body["travelMode"] == "TWO_WHEELER"
    assert "requestedReferenceRoutes" not in moto_body


def test_ml_predictor_rush_hour_vs_offpeak():
    predictor = get_ml_predictor()
    rush = predictor.predict_route_traffic(
        distance_km=15.0,
        free_flow_duration_min=15.0,
        departure_dt=datetime(2026, 9, 16, 8, 30),  # Wednesday 8:30 AM rush hour
    )
    offpeak = predictor.predict_route_traffic(
        distance_km=15.0,
        free_flow_duration_min=15.0,
        departure_dt=datetime(2026, 9, 20, 3, 0),  # Sunday 3:00 AM off-peak
    )
    assert rush["is_rush_hour"] is True
    assert offpeak["is_rush_hour"] is False
    assert rush["predicted_duration_min"] > offpeak["predicted_duration_min"]


def test_emissions_engine_bus_equity_and_ev_savings():
    petrol = calculate_route_emissions(15.0, normal_pct=50, slow_pct=30, jam_pct=20, powertrain="PETROL")
    ev = calculate_route_emissions(15.0, normal_pct=50, slow_pct=30, jam_pct=20, powertrain="ELECTRIC")
    bus = calculate_route_emissions(15.0, normal_pct=50, slow_pct=30, jam_pct=20, powertrain="BUS")

    assert ev["co2_emissions_kg"] < petrol["co2_emissions_kg"]
    assert ev["ev_co2_savings_kg"] > 0
    assert bus["co2_emissions_kg"] > petrol["co2_emissions_kg"]
    assert bus["effective_co2_kg"] < petrol["co2_emissions_kg"]
    assert abs(bus["effective_co2_kg"] - (bus["co2_emissions_kg"] / 25.0)) <= 0.005


def test_table_iii_corridor_benchmark_and_topsis_stability():
    results = run_benchmark_evaluation()
    assert results["corridors_count"] == 10
    deltas = results["deltas_vs_fastest"]

    assert 18.0 <= deltas["Proposed (Balanced)"]["co2_savings_pct"] <= 25.0
    assert deltas["Proposed (Balanced)"]["delay_savings_pct"] >= 60.0
    assert deltas["Proposed (Eco)"]["co2_savings_pct"] >= 30.0
    assert results["topsis_rank1_stability_pct"] >= 80.0


def test_cross_platform_artifacts_exist():
    backend_root = Path(__file__).resolve().parent.parent
    assert (backend_root / "models_saved" / "traffic_model.joblib").is_file()
    assert (backend_root / "data" / "traffic_historical_dataset.csv").is_file()
