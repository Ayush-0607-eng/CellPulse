# Development Status

Last updated: 2026-12-18. This file records what was actually done and verified in the authoring sandbox (Linux, Python 3.12, Node 22, no Docker daemon).

## Completed and verified (executed)
- NASA data acquired (B0005, B0006, B0007, B0018) from a public GitHub mirror, SHA-256 pinned, structure validated: 616/616/616/319 records.
- Full ML pipeline executed end to end (`python -m ml.run_pipeline`, about 80 s): cleaning, EDA (figures + Plotly report), feature and target engineering, six algorithms per task for SOH and RUL with baseline and tuned versions, grouped cross-validation, leave-one-cell-out, SHAP, Isolation Forest. Artifacts are in `models/`, `reports/`, `data/processed/`.
- Backend: all required endpoints implemented and exercised through tests and a live server.
- Frontend: seven pages, dark/light themes, responsive layout. Type-check clean, production build succeeds.
- Automated tests executed: **Pytest 45 passed** (ML + backend), **Vitest 14 passed** (2 files).
- Live browser check (Playwright/Chromium against the built frontend and real backend): every page loaded, SOH and RUL predictions and SHAP explanation worked, theme toggle and mobile menu worked, **no console errors**. Screenshots in `docs/screenshots/`.
- No comments in source, configuration or Dockerfiles (automated scan; no matches).

## Real results (held-out cell B0007)
- SOH: selected Ridge Regression, RMSE 3.97 pp, R² 0.784. Random Forest (2.56) and XGBoost (2.47) score lower RMSE on this cell but were not selected because the rule uses grouped-CV only.
- RUL: selected Support Vector Regression, RMSE 22.3 cycles, R² 0.586. Plain Linear Regression is unstable across cells (grouped-CV RMSE 443).
- Anomalies: 32 of 636 cycles flagged, 21 of them in B0007 (different discharge cut-off voltage).

## Not verified / blocked
- **Docker images were never built or run** (no Docker in the sandbox). `docker-compose.yml` and both Dockerfiles were only syntax-checked (YAML parse, review). Please run `docker compose up --build` and report any failure.
- **Severson dataset not acquired** (data.matr.io not reachable); ingestion is not implemented. Reported results use NASA data only.
- The official NASA archive URLs in `ml/data_collection/dataset_sources.py` could not be reached from the sandbox and are untested; the GitHub mirror (checksum-verified) was used. Verify NASA's licence/terms before redistributing data.
- **Not deployed** anywhere. `render.yaml`, `_redirects`, `vercel.json` are untested.
- Frontend tests cover behaviour, not pixel-level responsive layout; the 390 px mobile view was checked manually through screenshots.
- Interactions "Tap Till Glide" and "Liquid Heart" intentionally not implemented (see README).

## Key technical decisions
- Whole-cell holdout (B0007) plus `GroupKFold` tuning; deployed model chosen by grouped-CV, never by test results.
- Reference capacity = median of first 3 discharges; end of life = first cycle below 80 % SOH; censored cells would receive no RUL.
- RUL inputs are capacities; SOH and the 5-cycle degradation rate are derived server-side so they stay consistent with training.
- SOH model includes discharge duration (physically tied to capacity under constant current); documented as a limitation.
- No database; models loaded once at start-up; nginx proxies `/api` so the browser is same-origin.

## Next steps for the owner
1. `docker compose up --build`, open http://localhost:4317.
2. `docker compose --profile tools run --rm backend-tests` and `frontend-tests`.
3. Push to GitHub and deploy following the README, then set `ALLOWED_ORIGINS` and `VITE_API_BASE_URL`.
