import re
from typing import Literal

from fastapi import APIRouter, Depends
from fastapi.responses import FileResponse

from app.api.dependencies import get_store
from app.core.errors import ModelsUnavailableError, UnknownResourceError
from app.ml.model_store import ModelStore, load_processed_json, load_report
from app.schemas import requests as req
from app.schemas import responses as res
from app.services import example_service, prediction_service
from ml.config import FIGURES_DIR

router = APIRouter(prefix="/api")
APP_VERSION = "1.0.0"
FIGURE_NAME_PATTERN = re.compile(r"^[a-z0-9_]{1,80}\.png$")


def required_report(name: str):
    payload = load_report(name)
    if payload is None:
        raise ModelsUnavailableError(f"Report '{name}' is not available. Run the training pipeline first.")
    return payload


@router.get("/health")
def health(store: ModelStore = Depends(get_store)) -> dict:
    return {
        "status": "ok" if store.available else "degraded",
        "version": APP_VERSION,
        "models_loaded": store.available,
        "anomaly_detector_loaded": store.anomaly_available,
        "issues": store.load_errors,
    }


@router.get("/models")
def list_models(store: ModelStore = Depends(get_store)) -> dict:
    if store.registry is None:
        raise ModelsUnavailableError("Model registry is not available. Run the training pipeline first.")
    tasks = {}
    for task, info in store.registry["tasks"].items():
        tasks[task] = {
            "selected_model": info["selected_model"],
            "selection_rule": info["selection_rule"],
            "features": info["features"],
            "feature_labels": info["feature_labels"],
            "feature_ranges": info["feature_ranges"],
            "train_batteries": info["train_batteries"],
            "holdout_battery": info["holdout_battery"],
            "holdout_rmse_of_selected": info["holdout_rmse_of_selected"],
            "unit": info["unit"],
            "metric_unit": info["metric_unit"],
            "models": [entry["model"] for entry in info["comparison"]],
        }
    return {
        "generated_at": store.registry["generated_at"],
        "library_versions": store.registry["library_versions"],
        "end_of_life_soh_percent": store.registry["end_of_life_soh_percent"],
        "tasks": tasks,
        "anomaly_detector": store.registry.get("anomaly_detector"),
    }


@router.get("/datasets")
def datasets() -> dict:
    summary = required_report("dataset_summary.json")
    return {key: value for key, value in summary.items() if key != "trends"}


@router.get("/datasets/trends")
def dataset_trends() -> dict:
    return required_report("dataset_summary.json")["trends"]


@router.get("/datasets/eda")
def dataset_eda() -> dict:
    return required_report("eda_summary.json")


@router.get("/datasets/curves")
def dataset_curves() -> dict:
    curves = load_processed_json("sample_cycle_curves.json")
    if curves is None:
        raise ModelsUnavailableError("Sample cycle curves are not available. Run the training pipeline first.")
    return curves


@router.get("/metrics")
def metrics() -> dict:
    return required_report("metrics.json")


@router.get("/metrics/predictions/{task}")
def holdout_predictions(task: Literal["soh", "rul"]) -> dict:
    return required_report(f"test_predictions_{task}.json")


@router.get("/anomalies")
def anomaly_overview() -> dict:
    return required_report("anomaly_report.json")


@router.get("/examples")
def examples() -> dict:
    return {"examples": example_service.load_example_rows()}


@router.get("/figures/{name}")
def figure(name: str):
    if not FIGURE_NAME_PATTERN.match(name):
        raise UnknownResourceError("Figure not found.")
    path = FIGURES_DIR / name
    if not path.is_file():
        raise UnknownResourceError("Figure not found.")
    return FileResponse(path, media_type="image/png", headers={"Cache-Control": "public, max-age=3600"})


@router.post("/predict/soh", response_model=res.SohResponse)
def predict_soh(payload: req.SohRequest, store: ModelStore = Depends(get_store)) -> dict:
    return prediction_service.predict_soh(store, payload.model_dump())


@router.post("/predict/rul", response_model=res.RulResponse)
def predict_rul(payload: req.RulRequest, store: ModelStore = Depends(get_store)) -> dict:
    return prediction_service.predict_rul(store, payload.model_dump())


@router.post("/predict/anomaly", response_model=res.AnomalyResponse)
def predict_anomaly(payload: req.AnomalyRequest, store: ModelStore = Depends(get_store)) -> dict:
    return prediction_service.detect_anomaly(store, payload.model_dump())


@router.post("/explain", response_model=res.ExplainResponse)
def explain(payload: req.ExplainRequest, store: ModelStore = Depends(get_store)) -> dict:
    chosen = payload.soh_input if payload.task == "SOH" else payload.rul_input
    return prediction_service.explain_prediction(store, payload.task, chosen.model_dump())
