import json
import re
from datetime import datetime, timezone

import joblib
import numpy as np
import pandas as pd
import scipy
import shap
import sklearn
import xgboost
from sklearn.base import clone
from sklearn.model_selection import cross_validate

from ml.config import (
    END_OF_LIFE_SOH_PERCENT,
    FEATURE_LABELS,
    HOLDOUT_BATTERY,
    MODELS_DIR,
    RANDOM_STATE,
    REPORTS_DIR,
    RUL_FEATURES,
    SOH_FEATURES,
)
from ml.explainability import shap_explainer
from ml.hyperparameter_tuning.tuner import SCORING, summarise_search, tune_model
from ml.model_evaluation import plots
from ml.model_evaluation.metrics import regression_metrics
from ml.model_training.model_zoo import MODEL_NAMES, REFERENCE_MODEL_NAME, build_baseline_pipeline
from ml.preprocessing.splitting import battery_holdout_split, grouped_cross_validator
from ml.target_engineering.health_targets import rul_training_rows

ARTIFACT_DIR = MODELS_DIR / "artifacts"
BACKGROUND_SIZE = 80

TASKS = {
    "SOH": {"features": SOH_FEATURES, "target": "soh_percent", "unit": "SOH (%)", "metric_unit": "percentage points"},
    "RUL": {"features": RUL_FEATURES, "target": "rul_cycles", "unit": "RUL (cycles)", "metric_unit": "cycles"},
}


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")


def evaluate_fitted(pipeline, features, target) -> dict:
    return regression_metrics(target, pipeline.predict(features))


def baseline_cross_validation(name: str, features, target, groups) -> float:
    scores = cross_validate(
        build_baseline_pipeline(name), features, target, groups=groups, cv=grouped_cross_validator(groups), scoring=SCORING, n_jobs=1
    )
    return float(-scores["test_score"].mean())


def leave_one_battery_out(estimator, rows: pd.DataFrame, columns: list[str], target: str) -> dict:
    results = {}
    for battery in sorted(rows["battery_id"].unique()):
        train = rows[rows["battery_id"] != battery]
        test = rows[rows["battery_id"] == battery]
        fitted = clone(estimator).fit(train[columns], train[target])
        results[battery] = regression_metrics(test[target], fitted.predict(test[columns]))["rmse"]
    return results


def prepare_task_rows(table: pd.DataFrame, task: str) -> pd.DataFrame:
    if task == "RUL":
        return rul_training_rows(table)
    return table.dropna(subset=["soh_percent"])


def train_task(task: str, table: pd.DataFrame) -> dict:
    spec = TASKS[task]
    columns, target = spec["features"], spec["target"]
    rows = prepare_task_rows(table, task)
    train, test = battery_holdout_split(rows)
    groups = train["battery_id"]
    comparison, test_predictions, fitted_models, searches = [], {}, {}, {}
    for name in [REFERENCE_MODEL_NAME] + MODEL_NAMES:
        baseline = build_baseline_pipeline(name).fit(train[columns], train[target])
        baseline_cv = baseline_cross_validation(name, train[columns], train[target], groups)
        entry = {
            "model": name,
            "baseline_cv_rmse": baseline_cv,
            "baseline_train": evaluate_fitted(baseline, train[columns], train[target]),
            "baseline_test": evaluate_fitted(baseline, test[columns], test[target]),
        }
        if name == REFERENCE_MODEL_NAME:
            entry.update(tuned_cv_rmse=baseline_cv, tuned_train=entry["baseline_train"], tuned_test=entry["baseline_test"], best_params={}, top_configurations=[])
            tuned = baseline
        else:
            search = tune_model(name, train[columns], train[target], groups)
            tuned = search.best_estimator_
            searches[name] = search
            entry.update(
                tuned_cv_rmse=float(-search.best_score_),
                tuned_train=evaluate_fitted(tuned, train[columns], train[target]),
                tuned_test=evaluate_fitted(tuned, test[columns], test[target]),
                best_params={k: v if isinstance(v, (int, float, str, type(None))) else type(v).__name__ for k, v in search.best_params_.items()},
                top_configurations=summarise_search(search),
                leave_one_battery_out_rmse=leave_one_battery_out(tuned, rows, columns, target),
            )
            entry["overfitting_gap_rmse"] = entry["tuned_test"]["rmse"] - entry["tuned_train"]["rmse"]
        comparison.append(entry)
        fitted_models[name] = tuned
        test_predictions[name] = tuned.predict(test[columns])
        print(f"[{task}] {name}: cv_rmse={entry['tuned_cv_rmse']:.3f} test_rmse={entry['tuned_test']['rmse']:.3f}", flush=True)
    contenders = [entry for entry in comparison if entry["model"] != REFERENCE_MODEL_NAME]
    selected = min(contenders, key=lambda entry: entry["tuned_cv_rmse"])["model"]
    return {
        "task": task,
        "spec": spec,
        "rows": rows,
        "train": train,
        "test": test,
        "comparison": comparison,
        "fitted": fitted_models,
        "test_predictions": test_predictions,
        "selected": selected,
    }


def save_task_artifacts(result: dict) -> dict:
    task, spec = result["task"], result["spec"]
    columns, target = spec["features"], spec["target"]
    train, test = result["train"], result["test"]
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    artifact_files = {}
    for name, pipeline in result["fitted"].items():
        filename = f"{task.lower()}_{slugify(name)}.joblib"
        joblib.dump(pipeline, ARTIFACT_DIR / filename)
        artifact_files[name] = filename
    selected_pipeline = result["fitted"][result["selected"]]
    joblib.dump(selected_pipeline, MODELS_DIR / f"{task.lower()}_model.joblib")
    background = train[columns].sample(n=min(BACKGROUND_SIZE, len(train)), random_state=RANDOM_STATE)
    background.to_csv(MODELS_DIR / f"{task.lower()}_background.csv", index=False)
    ranges = {c: {"min": float(train[c].min()), "max": float(train[c].max()), "median": float(train[c].median())} for c in columns}
    table = pd.DataFrame(
        [
            {
                "model": e["model"],
                "baseline_cv_rmse": e["baseline_cv_rmse"],
                "tuned_cv_rmse": e["tuned_cv_rmse"],
                "baseline_test_rmse": e["baseline_test"]["rmse"],
                "tuned_test_rmse": e["tuned_test"]["rmse"],
            }
            for e in result["comparison"]
        ]
    )
    plots.model_comparison_figure(task, table)
    figure_predictions = {n: p for n, p in result["test_predictions"].items()}
    plots.actual_vs_predicted_figure(task, test["cycle_number"], test[target], figure_predictions, spec["unit"])
    plots.residual_figure(task, test[target], {n: p for n, p in figure_predictions.items() if n != REFERENCE_MODEL_NAME})
    values, base_value = shap_explainer.explain_rows(selected_pipeline, background, test[columns])
    importance = shap_explainer.global_importance(values, columns)
    shap_explainer.summary_figure(task, values, test[columns], spec["unit"])
    shap_explainer.bar_figure(task, importance)
    predictions_payload = {
        "battery_id": HOLDOUT_BATTERY,
        "cycles": test["cycle_number"].tolist(),
        "actual": test[target].round(4).tolist(),
        "predictions": {n: np.round(p, 4).tolist() for n, p in result["test_predictions"].items()},
    }
    (REPORTS_DIR / f"test_predictions_{task.lower()}.json").write_text(json.dumps(predictions_payload))
    return {
        "task": task,
        "target": target,
        "unit": spec["unit"],
        "metric_unit": spec["metric_unit"],
        "selected_model": result["selected"],
        "selection_rule": "Lowest mean grouped cross-validation RMSE on training batteries among the six tuned models; the held-out battery is never used for selection.",
        "features": columns,
        "feature_labels": {c: FEATURE_LABELS.get(c, c) for c in columns},
        "feature_ranges": ranges,
        "train_batteries": sorted(train["battery_id"].unique().tolist()),
        "holdout_battery": HOLDOUT_BATTERY,
        "train_rows": int(len(train)),
        "test_rows": int(len(test)),
        "artifact_files": artifact_files,
        "comparison": result["comparison"],
        "global_shap_importance": importance,
        "shap_base_value": base_value,
        "holdout_rmse_of_selected": next(e["tuned_test"]["rmse"] for e in result["comparison"] if e["model"] == result["selected"]),
    }


def library_versions() -> dict:
    return {
        "python_sklearn": sklearn.__version__,
        "xgboost": xgboost.__version__,
        "shap": shap.__version__,
        "numpy": np.__version__,
        "pandas": pd.__version__,
        "scipy": scipy.__version__,
    }


def write_model_registry(task_payloads: dict, extra: dict) -> None:
    registry = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "random_state": RANDOM_STATE,
        "end_of_life_soh_percent": END_OF_LIFE_SOH_PERCENT,
        "library_versions": library_versions(),
        "tasks": task_payloads,
    }
    registry.update(extra)
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    (MODELS_DIR / "model_registry.json").write_text(json.dumps(registry, indent=2, default=float))
    (REPORTS_DIR / "metrics.json").write_text(json.dumps({"tasks": task_payloads}, indent=2, default=float))
