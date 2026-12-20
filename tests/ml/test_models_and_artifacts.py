import json

import joblib
import numpy as np
import pandas as pd
import pytest

from ml.anomaly_detection.isolation_forest_detector import fit_detector, score_rows
from ml.config import ANOMALY_FEATURES, MODELS_DIR, PROCESSED_DIR, RUL_FEATURES, SOH_FEATURES
from ml.model_evaluation.metrics import regression_metrics
from ml.model_training.model_zoo import MODEL_NAMES, build_baseline_pipeline
from ml.preprocessing.splitting import battery_holdout_split
from ml.target_engineering.health_targets import rul_training_rows

artifacts_present = (MODELS_DIR / "model_registry.json").is_file() and (PROCESSED_DIR / "cycle_features.csv").is_file()
needs_artifacts = pytest.mark.skipif(not artifacts_present, reason="Run the training pipeline to create model artifacts")


def test_regression_metrics_match_definitions():
    actual = np.array([1.0, 2.0, 3.0])
    predicted = np.array([1.0, 2.0, 4.0])
    metrics = regression_metrics(actual, predicted)
    assert metrics["mae"] == pytest.approx(1 / 3)
    assert metrics["mse"] == pytest.approx(1 / 3)
    assert metrics["rmse"] == pytest.approx(np.sqrt(1 / 3))
    assert metrics["r2"] == pytest.approx(0.5)


@pytest.mark.parametrize("name", MODEL_NAMES)
def test_every_model_trains_saves_and_reloads(name, tmp_path):
    rng = np.random.default_rng(1)
    features = pd.DataFrame(rng.normal(size=(60, 8)), columns=[f"f{i}" for i in range(8)])
    features.iloc[3, 2] = np.nan
    target = features["f0"].fillna(0) * 3 + rng.normal(0, 0.1, 60)
    pipeline = build_baseline_pipeline(name).fit(features, target)
    path = tmp_path / "model.joblib"
    joblib.dump(pipeline, path)
    reloaded = joblib.load(path)
    np.testing.assert_allclose(pipeline.predict(features), reloaded.predict(features))
    assert reloaded.predict(features).shape == (60,)


def test_anomaly_detector_flags_extreme_row_on_labelled_synthetic_data():
    rng = np.random.default_rng(2)
    table = pd.DataFrame({name: rng.normal(10, 0.5, 300) for name in ANOMALY_FEATURES})
    detector, reference = fit_detector(table)
    extreme = pd.DataFrame([{name: 60.0 for name in ANOMALY_FEATURES}])
    assert bool(score_rows(detector, extreme)["is_anomalous"].iloc[0])
    assert set(reference["median"]) == set(ANOMALY_FEATURES)


@needs_artifacts
def test_registry_lists_expected_tasks_and_features():
    registry = json.loads((MODELS_DIR / "model_registry.json").read_text())
    assert registry["tasks"]["SOH"]["features"] == SOH_FEATURES
    assert registry["tasks"]["RUL"]["features"] == RUL_FEATURES
    for task in registry["tasks"].values():
        assert len(task["comparison"]) == len(MODEL_NAMES) + 1
        assert set(task["train_batteries"]).isdisjoint({task["holdout_battery"]})


@needs_artifacts
@pytest.mark.parametrize("task,columns,target", [("SOH", SOH_FEATURES, "soh_percent"), ("RUL", RUL_FEATURES, "rul_cycles")])
def test_reported_holdout_rmse_matches_recomputation_from_saved_model(task, columns, target):
    table = pd.read_csv(PROCESSED_DIR / "cycle_features.csv", parse_dates=["start_time"])
    rows = rul_training_rows(table) if task == "RUL" else table
    registry = json.loads((MODELS_DIR / "model_registry.json").read_text())
    _, test = battery_holdout_split(rows, registry["tasks"][task]["holdout_battery"])
    model = joblib.load(MODELS_DIR / f"{task.lower()}_model.joblib")
    recomputed = regression_metrics(test[target], model.predict(test[columns]))["rmse"]
    assert recomputed == pytest.approx(registry["tasks"][task]["holdout_rmse_of_selected"], rel=1e-6)


@needs_artifacts
def test_selected_model_was_not_chosen_using_holdout_data():
    registry = json.loads((MODELS_DIR / "model_registry.json").read_text())
    for task in registry["tasks"].values():
        contenders = [e for e in task["comparison"] if e["model"] in MODEL_NAMES]
        best = min(contenders, key=lambda e: e["tuned_cv_rmse"])["model"]
        assert task["selected_model"] == best
