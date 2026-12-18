# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :---: |
| `1.x` / `main` | Yes |

## API Key & Environment Hygiene

- **Never commit `backend/.env`** or real `GOOGLE_ROUTES_API_KEY` values to source control.
- When deploying with live Google Routes API access, restrict the API key in Google Cloud Console to **Routes API only** and set appropriate quota/IP caps.
- When `GOOGLE_ROUTES_API_KEY` is omitted or left at its template placeholder, the backend defaults safely to `MockTrafficProvider` (Offline Simulated Mode).
- In production deployments beyond localhost, restrict FastAPI `CORSMiddleware` `allow_origins` to your explicit frontend origin instead of `["*"]`.

## Reporting a Vulnerability

Please report suspected security issues privately via **GitHub Security Advisories** (`Security` → `Report a vulnerability`) rather than opening a public issue. Include reproduction steps and affected endpoints or dependencies; you can expect an initial acknowledgment within 72 hours.
