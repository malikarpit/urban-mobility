"""Manual live-API diagnostic script — checks API key loading and makes a live traffic request.

Run directly from backend/:
    python test_api.py
"""

import asyncio
import os
import sys
from dotenv import load_dotenv


async def _probe_live_api(api_key: str) -> None:
    from services.google_routes import fetch_routes_with_traffic
    from services.traffic_scorer import score_all_routes

    print("\nCalling Google Routes API...")
    raw = await fetch_routes_with_traffic(
        api_key=api_key,
        origin="Hyderabad, India",
        destination="Secunderabad, India",
    )
    scored, recommended = score_all_routes(raw)
    print(f"\n[OK] SUCCESS -- {len(scored)} route(s) returned")
    print(f"   Recommended: Route {recommended}")
    for r in scored:
        print(f"\n   Route {r['route_id']}: {r['description']}")
        print(f"     Free-flow    : {r['free_flow_duration_min']:.1f} min")
        print(f"     With traffic : {r['traffic_aware_duration_min']:.1f} min")
        print(f"     Delay        : +{r['traffic_delay_min']:.1f} min")
        print(f"     Score        : {r['traffic_score']}/100 ({r['overall_traffic_level']})")
        print(f"     Segments     : {len(r['segments'])}")


def main() -> int:
    load_dotenv()
    key = os.getenv("GOOGLE_ROUTES_API_KEY", "")

    print("=" * 50)
    print(f"Key found : {'YES' if key else 'NO'}")
    print(f"Key length: {len(key)}")
    print(f"Key prefix: {key[:8]}..." if len(key) > 8 else f"Key value : '{key}'")
    print("=" * 50)

    if not key or key.startswith("your_"):
        print("ERROR: Live GOOGLE_ROUTES_API_KEY not configured in backend/.env.")
        return 1

    try:
        asyncio.run(_probe_live_api(key))
        return 0
    except Exception as exc:
        print(f"\n[FAIL] {exc}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
