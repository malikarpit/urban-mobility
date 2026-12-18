# Contributing to Urban Mobility

Contributions that improve optimization accuracy, emissions modeling, frontend usability, or cross-platform support (macOS, Windows, Linux/Docker) are welcome.

## Development Workflow

1. Fork and clone the repository.
2. Run backend tests locally (no live API key needed):
   ```bash
   cd backend
   python3 -m venv .venv
   # macOS/Linux: source .venv/bin/activate
   # Windows:     .venv\Scripts\activate
   pip install -r requirements-dev.txt
   pytest
   python test_full_stack_ds.py
   python evaluate_benchmark.py
   ```
3. Run frontend static checks and build:
   ```bash
   cd frontend
   npm ci
   npm run lint
   npm run build
   ```
4. Preserve cross-platform compatibility:
   - Use `pathlib.Path` or `os.path.join` in Python rather than hardcoded OS path separators.
   - Keep LF line endings on `.sh` / Dockerfiles and CRLF on `.bat` / `.ps1` (enforced by `.gitattributes`).
   - Keep all new unit/integration tests runnable offline without external API keys.

## Pull Request Checklist

- All 3-OS CI checks (`ubuntu-latest`, `macos-latest`, `windows-latest`) pass.
- No secrets, `.env` files, or build caches (`node_modules/`, `.venv/`, `dist/`) are staged.
- Documentation and benchmark tables remain aligned with measured outputs.
