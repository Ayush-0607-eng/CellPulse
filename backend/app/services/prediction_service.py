import logging

import numpy as np
import pandas as pd

from app.core.errors import ModelsUnavailableError
from app.ml.model_store import ModelStore
from ml.anomaly_detection.isolation_forest_detector import deviating_features
from ml.config import ANOMALY_FEATURES, DEGRADATION_WINDOW, END_OF_LIFE_SOH_PERCENT, FEATURE_LABELS
from ml.explainability.shap_explainer import explain_rows

logger = logging.getLogger("ev_battery.predictions")

HEALTH_CATEGORIES = [
    (90.0, "Excellent", "Capacity is close to its initial reference value."),
    (80.0, "Good", "Moderate capacity fade; still above the 80% end-of-life threshold."),
    (70.0, "Degraded", "Below the 80% end-of-life threshold; replacement planning is advisable."),
    (-1e9, "Critical", "Severe capacity fade relative to the reference capacity."),
]
RUL_LIMITATIONS = [
    "Remaining cycles are an estimate learned from only four NASA cells at 24 °C and are not a failure date.",
    "The held-out error of this model is large; use the indicative range, not the point value, for planning.",
    "Real-world RUL depends on usage profile, temperature and chemistry not represented in the training data.",
]


def require_models(store: ModelStore, task: str) -> None:
    if not store.available:
        raise ModelsUnavailableError("Trained model artifacts are not available. Run the training pipeline first.")


def categorise_soh(soh: float) -> tuple[str, str]:
    for threshold, name, description in HEALTH_CATEGORIES:
        if soh >= threshold:
            return name, description
    return HEALTH_CATEGORIES[-1][1], HEALTH_CATEGORIES[-1][2]


def range_warnings(store: ModelStore, task: str, values: dict) -> list[str]:
    ranges = store.registry["tasks"][task]["feature_ranges"]
    warnings = []
    for name, value in values.items():
        bounds = ranges.get(name)
        if bounds and not (bounds["min"] <= value <= bounds["max"]):
            warnings.append(f"{FEATURE_LABELS.get(name, name)} = {value:g} lies outside the training range [{bounds['min']:.4g}, {bounds['max']:.4g}]; the prediction is an extrapolation.")
    return warnings


def frame_for(store: ModelStore, task: str, values: dict) -> pd.DataFrame:
    columns = store.registry["tasks"][task]["features"]
    return pd.DataFrame([[values[name] for name in columns]], columns=columns)


def top_contributions(store: ModelStore, task: str, frame: pd.DataFrame, limit: int | None = None) -> tuple[list[dict], float]:
    values, base = explain_rows(store.pipelines[task], store.backgrounds[task], frame)
    row = np.ravel(values[0])
    items = [
        {"feature": name, "label": FEATURE_LABELS.get(name, name), "value": float(frame.iloc[0][name]), "shap_value": float(contribution)}
        for name, contribution in zip(frame.columns, row)
    ]
    items.sort(key=lambda item: abs(item["shap_value"]), reverse=True)
    return (items[:limit] if limit else items), base


def predict_soh(store: ModelStore, payload: dict) -> dict:
    require_models(store, "SOH")
    frame = frame_for(store, "SOH", payload)
    prediction = float(store.pipelines["SOH"].predict(frame)[0])
    category, description = categorise_soh(prediction)
    info = store.registry["tasks"]["SOH"]
    contributions, _ = top_contributions(store, "SOH", frame, limit=5)
    warnings = range_warnings(store, "SOH", payload)
    if prediction > 105 or prediction < 40:
        warnings.append("Predicted SOH is outside the physically typical range; check the inputs.")
    logger.info("soh_prediction model=%s value=%.2f warnings=%d", info["selected_model"], prediction, len(warnings))
    return {
        "predicted_soh_percent": round(prediction, 2),
        "health_category": category,
        "category_description": description,
        "inputs": {key: float(value) for key, value in payload.items()},
        "model_name": info["selected_model"],
        "holdout_rmse_percentage_points": round(info["holdout_rmse_of_selected"], 3),
        "explanation": contributions,
        "warnings": warnings,
    }


def derive_rul_features(payload: dict) -> dict:
    reference = payload["reference_capacity_ah"]
    soh_now = payload["current_capacity_ah"] / reference * 100.0
    soh_before = payload["capacity_five_cycles_ago_ah"] / reference * 100.0
    return {
        "cycle_number": payload["cycle_number"],
        "current_capacity_ah": payload["current_capacity_ah"],
        "soh_percent": soh_now,
        "previous_capacity_ah": payload["previous_capacity_ah"],
        "rolling_mean_capacity_ah": payload["rolling_mean_capacity_ah"],
        "degradation_rate_percent_per_cycle": (soh_now - soh_before) / DEGRADATION_WINDOW,
        "mean_temperature": payload["mean_temperature"],
        "max_temperature": payload["max_temperature"],
        "discharge_duration_s": payload["discharge_duration_s"],
    }


def predict_rul(store: ModelStore, payload: dict) -> dict:
    require_models(store, "RUL")
    features = derive_rul_features(payload)
    frame = frame_for(store, "RUL", features)
    raw = float(store.pipelines["RUL"].predict(frame)[0])
    info = store.registry["tasks"]["RUL"]
    rmse = info["holdout_rmse_of_selected"]
    soh_now = features["soh_percent"]
    warnings = range_warnings(store, "RUL", features)
    already_ended = soh_now < END_OF_LIFE_SOH_PERCENT
    if already_ended:
        warnings.append("Current SOH is already below the end-of-life threshold, so remaining useful life is 0 by definition.")
    estimate = 0 if already_ended else max(0, int(round(raw)))
    low = 0 if already_ended else max(0, int(round(raw - rmse)))
    high = 0 if already_ended else max(0, int(round(raw + rmse)))
    if raw < 0 and not already_ended:
        warnings.append("The model output was negative and has been clipped to 0 cycles.")
    logger.info("rul_prediction model=%s value=%d warnings=%d", info["selected_model"], estimate, len(warnings))
    return {
        "predicted_remaining_cycles": estimate,
        "raw_model_output": round(raw, 3),
        "current_soh_percent": round(soh_now, 2),
        "end_of_life_threshold_percent": END_OF_LIFE_SOH_PERCENT,
        "degradation_rate_percent_per_cycle": round(features["degradation_rate_percent_per_cycle"], 4),
        "indicative_range_cycles": [low, high],
        "model_name": info["selected_model"],
        "holdout_rmse_cycles": round(rmse, 2),
        "limitations": RUL_LIMITATIONS,
        "warnings": warnings,
    }


def detect_anomaly(store: ModelStore, payload: dict) -> dict:
    if not store.anomaly_available:
        raise ModelsUnavailableError("Anomaly detector is not available. Run the training pipeline first.")
    frame = pd.DataFrame([[payload[name] for name in ANOMALY_FEATURES]], columns=ANOMALY_FEATURES)
    score = float(store.anomaly_detector.decision_function(frame)[0])
    flagged = bool(store.anomaly_detector.predict(frame)[0] == -1)
    deviations = deviating_features(payload, store.anomaly_reference)
    interpretation = (
        "This measurement pattern is statistically unusual compared with the observed NASA cells."
        if flagged
        else "This measurement pattern is consistent with the observed NASA cells."
    )
    return {
        "is_anomalous": flagged,
        "anomaly_score": round(score, 4),
        "interpretation": interpretation,
        "top_deviations": [{**item, "label": FEATURE_LABELS.get(item["feature"], item["feature"])} for item in deviations],
        "caveat": "An unusual pattern is not proof of battery failure; cells with different cut-off voltages or test protocols can also appear unusual.",
    }


def explain_prediction(store: ModelStore, task: str, payload: dict) -> dict:
    require_models(store, task)
    features = payload if task == "SOH" else derive_rul_features(payload)
    frame = frame_for(store, task, features)
    contributions, base = top_contributions(store, task, frame)
    prediction = float(store.pipelines[task].predict(frame)[0])
    info = store.registry["tasks"][task]
    estimator_name = info["selected_model"]
    method = "SHAP TreeExplainer" if estimator_name in {"Random Forest", "XGBoost"} else "SHAP Permutation explainer"
    return {
        "task": task,
        "model_name": estimator_name,
        "prediction": round(prediction, 3),
        "base_value": round(base, 3),
        "contributions": contributions,
        "method": method,
    }
