# EV Battery Intelligence

### Battery health and remaining useful life estimates, with explanations

EV Battery Intelligence is a full-stack machine-learning project for exploring lithium-ion battery degradation. It estimates **State of Health (SOH)** and **Remaining Useful Life (RUL)** from cycle measurements, explains model outputs with SHAP, and identifies statistically unusual cycles with an Isolation Forest.

The project uses the NASA Ames Li-ion Battery Aging Dataset: three cells are used for training and grouped cross-validation, while a fourth cell is held out for evaluation. It includes a React dashboard, a FastAPI service, a repeatable training pipeline, saved model artifacts, evaluation reports, and tests.

> **Research demo:** These estimates come from a small laboratory dataset. They are not calibrated safety assessments, maintenance instructions, or predictions for arbitrary EV batteries.

<p align="center">
  <img src="docs/screenshots/overview.png" alt="EV Battery Intelligence overview dashboard" width="900" />
</p>

## Highlights

- Explore degradation, cycle curves, feature statistics, model metrics, and detected anomalies across four battery cells.
- Estimate SOH from cycle-level voltage, current, temperature, and timing features.
- Estimate RUL as the number of discharge cycles until SOH first falls below **80%**.
- Inspect SHAP global feature importance and per-prediction contributions.
- Compare six regression models, their tuned versions, and a mean-predictor reference.
- Load example inputs from real cycles in the held-out test cell.
- Run the web application locally with Docker Compose; no database or paid API is required.

## Application screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/overview.png" alt="Overview dashboard with degradation and project metrics" /><br/><sub>Overview</sub></td>
    <td width="50%"><img src="docs/screenshots/health_result.png" alt="SOH form and prediction result with SHAP contributions" /><br/><sub>SOH prediction, explanation, and anomaly check</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/rul_result.png" alt="RUL estimate, indicative range, and limitations" /><br/><sub>RUL estimate and limitations</sub></td>
    <td><img src="docs/screenshots/models.png" alt="Model comparison results for the held-out battery" /><br/><sub>Model comparison</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/explain.png" alt="Global SHAP feature importance and individual explanation" /><br/><sub>Explainable AI</sub></td>
    <td><img src="docs/screenshots/datasets.png" alt="Dataset information, cell metadata, and feature statistics" /><br/><sub>Dataset explorer</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/about_light.png" alt="About page in the light theme" /><br/><sub>About page and light theme</sub></td>
    <td><img src="docs/screenshots/mobile_menu.png" alt="Responsive mobile navigation menu" /><br/><sub>Mobile navigation</sub></td>
  </tr>
</table>

## Architecture

```mermaid
flowchart LR
    U[Browser] -->|React app| N[Nginx frontend]
    N -->|/api requests| A[FastAPI backend]
    A --> M[Saved model pipelines]
    A --> R[Evaluation and EDA reports]
    A --> D[Processed cycle data]

    RAW[NASA MATLAB files] --> P[Offline ML pipeline]
    P -->|features, targets, validation| P
    P -->|train, tune, evaluate, explain| ART[Models, metrics, plots]
    ART --> M
    ART --> R
    ART --> D
```

The training pipeline runs offline. At startup, the API loads the saved models and serves predictions; it does not retrain models for requests. Docker Compose runs the frontend and backend, with an optional `trainer` profile for rebuilding the artifacts. There is no database.

## Results at a glance

The saved evaluation uses **B0007 as an unseen-cell test set**. The other three cells are used for training and grouped cross-validation. Errors are measured in SOH percentage points and RUL cycles.

| Task | Selected model | Held-out MAE | Held-out RMSE | Held-out R² |
|---|---|---:|---:|---:|
| SOH | Ridge Regression | 3.84 pp | **3.97 pp** | 0.784 |
| RUL | Support Vector Regression | 19.95 cycles | **22.28 cycles** | 0.586 |

Models are selected using mean grouped-CV RMSE on the training cells, not by choosing whichever performs best on B0007. On that one test cell, Random Forest and XGBoost have lower SOH RMSE than Ridge, but their grouped-CV scores did not select them. The ranking should be treated cautiously with only three training cells.

RUL remains difficult: an RMSE of about 22 cycles is large relative to the observed cell lifetimes. The API returns a point estimate and an **indicative** range based on held-out RMSE; this range is not a calibrated confidence interval or a failure date.

### Dataset summary

| Cell | Discharge cycles | Reference capacity | Final capacity | First cycle below 80% SOH | Use |
|---|---:|---:|---:|---:|---|
| B0005 | 168 | 1.846 Ah | 1.325 Ah | 102 | Train |
| B0006 | 168 | 2.025 Ah | 1.186 Ah | 61 | Train |
| B0007 | 168 | 1.881 Ah | 1.432 Ah | 125 | Held-out test |
| B0018 | 132 | 1.843 Ah | 1.341 Ah | 77 | Train |

The anomaly detector flags **32 of 636 cycles** using a 5% Isolation Forest contamination setting. Twenty-one flags are from B0007. Different discharge cut-off voltages influence which cycles look unusual; an anomaly flag is not evidence of battery failure.

## Machine-learning workflow

1. **Acquire and parse data:** Read NASA MATLAB records into charge, discharge, and impedance cycles. The acquisition script tries the official archive and then a checksum-pinned public mirror.
2. **Clean measurements:** Remove duplicate rows, missing signal samples, and physically invalid readings. Outlier analyses are reported, but valid extremes are retained.
3. **Build cycle features:** Summarise each discharge cycle and its preceding charge using voltage, current, temperature, and duration features. Capacity is retained for target construction.
4. **Create targets:** SOH is capacity divided by the median capacity of the cell's first three discharges. RUL is the distance to the first cycle below 80% SOH, computed per cell. Cells that do not cross the threshold are treated as censored.
5. **Train and tune:** Compare Linear Regression, Ridge, Lasso, Random Forest, SVR, and XGBoost. Imputation, scaling, and feature selection are placed inside scikit-learn pipelines. Grouped cross-validation keeps each battery together.
6. **Evaluate and explain:** Keep B0007 out of model selection, save metrics and predictions, compute SHAP explanations, and fit an independent Isolation Forest detector.

## Technology

| Area | Stack |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts |
| API | Python, FastAPI, Pydantic, Uvicorn |
| Machine learning | Pandas, NumPy, SciPy, scikit-learn, XGBoost, SHAP |
| Reports | Matplotlib, Seaborn, Plotly |
| Runtime | Docker, Docker Compose, Nginx |
| Tests | Pytest, HTTPX, Vitest, React Testing Library |

## Run locally with Docker

Prerequisite: Docker Desktop with Docker Compose.

```bash
cp .env.example .env
docker compose up --build
```

In PowerShell, use `Copy-Item .env.example .env` instead of `cp` if needed.

| Service | Address |
|---|---|
| Dashboard | <http://localhost:4317> |
| API | <http://localhost:8317> |
| Interactive API docs | <http://localhost:8317/api/docs> |

Stop the services with `docker compose down`. Ports and backend settings can be changed in `.env`.

### Rebuild the data and model artifacts

The optional training profile acquires the NASA files if they are missing, then rebuilds processed data, models, and reports:

```bash
docker compose --profile training run --rm trainer
docker compose restart backend
```

Raw NASA files are not included in this repository. Check NASA's terms before redistributing dataset files. If automatic acquisition is unavailable, download the NASA battery dataset and place `B0005.mat`, `B0006.mat`, `B0007.mat`, and `B0018.mat` under `data/raw/nasa/`.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | API and model load status |
| `GET` | `/api/models` | Selected models, features, ranges, and library versions |
| `GET` | `/api/datasets` | Dataset summary and cell metadata |
| `GET` | `/api/datasets/trends` | Per-cell degradation series |
| `GET` | `/api/datasets/eda` | Descriptive statistics and outlier summaries |
| `GET` | `/api/datasets/curves` | Downsampled sample charge and discharge curves |
| `GET` | `/api/metrics` | Model evaluation metrics and SHAP importance |
| `POST` | `/api/predict/soh` | Estimate battery State of Health |
| `POST` | `/api/predict/rul` | Estimate remaining useful life |
| `POST` | `/api/predict/anomaly` | Score a measurement summary for unusual patterns |
| `POST` | `/api/explain` | Return SHAP contributions for a prediction input |

The backend validates request fields and ranges, limits request size, supports configurable CORS and rate limiting, and returns a clear unavailable state when model artifacts cannot be loaded.

## Tests

Run the test suites with Docker:

```bash
docker compose --profile tools run --rm backend-tests
docker compose --profile tools run --rm frontend-tests
```

Or locally, install the backend requirements and run `pytest`; in `frontend/`, run `npm ci` followed by `npm test`. The suites cover data processing and targets, battery-wise splitting, model artifacts, API validation and endpoints, and frontend flows.

The repository's development status records 45 passing Pytest tests and 14 passing Vitest tests in the authoring environment. Docker image builds and hosted deployment were not verified there.

## Generated analysis figures

These PNGs are generated by the ML pipeline and are served by the API. They are also available here for quick review.

<details>
<summary>Dataset and exploratory analysis</summary>

| Figure | Preview |
|---|---|
| Capacity and SOH degradation | ![Capacity and SOH degradation by cycle](reports/figures/capacity_degradation.png) |
| Correlation heatmap | ![Correlation heatmap](reports/figures/correlation_heatmap.png) |
| Feature distributions | ![Feature distributions](reports/figures/feature_distributions.png) |
| Voltage, current, and temperature curves | ![Charge and discharge curves](reports/figures/voltage_current_temperature_curves.png) |
| Temperature, voltage, and charge trends | ![Temperature, voltage, and charge duration trends](reports/figures/temperature_voltage_charge_trends.png) |
| Anomaly detection | ![Flagged cycles in anomaly detection](reports/figures/anomaly_detection.png) |

</details>

<details>
<summary>SOH model evaluation and explanations</summary>

| Figure | Preview |
|---|---|
| Model comparison | ![SOH baseline and tuned model comparison](reports/figures/soh_model_comparison.png) |
| Actual versus predicted | ![SOH held-out actual versus predicted](reports/figures/soh_actual_vs_predicted.png) |
| Residuals | ![SOH model residuals](reports/figures/soh_residuals.png) |
| SHAP feature importance | ![SOH global SHAP feature importance](reports/figures/soh_shap_importance.png) |
| SHAP summary | ![SOH SHAP summary](reports/figures/soh_shap_summary.png) |

</details>

<details>
<summary>RUL model evaluation and explanations</summary>

| Figure | Preview |
|---|---|
| Model comparison | ![RUL baseline and tuned model comparison](reports/figures/rul_model_comparison.png) |
| Actual versus predicted | ![RUL held-out actual versus predicted](reports/figures/rul_actual_vs_predicted.png) |
| Residuals | ![RUL model residuals](reports/figures/rul_residuals.png) |
| SHAP feature importance | ![RUL global SHAP feature importance](reports/figures/rul_shap_importance.png) |
| SHAP summary | ![RUL SHAP summary](reports/figures/rul_shap_summary.png) |

</details>

## Repository layout

```text
backend/           FastAPI app, schemas, middleware, prediction services
data/processed/    Cycle features and sample signal curves
docs/screenshots/  Dashboard screenshots
frontend/          React and TypeScript dashboard
ml/                Acquisition, cleaning, features, targets, training, evaluation
models/            Saved model pipelines, registry, and SHAP backgrounds
reports/           Metrics, dataset summaries, EDA, anomaly report, figures
tests/             Backend and ML test suites
docker-compose.yml Local application, training, and test services
DEVELOPMENT_STATUS.md
```

## Limitations and next steps

- The experiments use four cells, one temperature, and one discharge profile. Results do not establish performance across EV batteries, chemistries, or usage patterns.
- The held-out test set is one battery cell. More independent cells and datasets are needed for stronger generalisation claims.
- RUL error is large, and the displayed range is not calibrated.
- Discharge duration is closely related to capacity under constant-current discharge and contributes to SOH prediction.
- The Isolation Forest is trained on the observed cycles; different cell cut-off voltages can affect anomaly scores.
- Severson dataset status is reported, but ingestion and training on it are not implemented.

Potential next steps include adding the Severson dataset, evaluating incremental-capacity features, and calibrating RUL uncertainty with methods such as conformal prediction.

## License and data

The project code is released under the [MIT License](LICENSE), copyright © 2026 Ayush Srivastava. Third-party packages keep their own licenses. NASA dataset files are not included; review NASA's dataset terms before redistributing them. The public mirror is used only as a checksum-verified acquisition fallback in the pipeline.
