import pytest
from fastapi.testclient import TestClient

import app.main as main_module
from app.ml.model_store import ModelStore


@pytest.fixture(scope="module")
def client():
    with TestClient(main_module.create_app()) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def example(client):
    examples = client.get("/api/examples").json()["examples"]
    assert examples
    return examples[2]


def test_health_reports_loaded_models(client):
    body = client.get("/api/health").json()
    assert body["status"] == "ok"
    assert body["models_loaded"] and body["anomaly_detector_loaded"]


def test_models_endpoint_lists_both_tasks(client):
    body = client.get("/api/models").json()
    assert set(body["tasks"]) == {"SOH", "RUL"}
    assert len(body["tasks"]["SOH"]["models"]) == 7


def test_datasets_endpoint_reports_real_cells(client):
    body = client.get("/api/datasets").json()
    assert sorted(body["primary_dataset"]["cells_used"]) == ["B0005", "B0006", "B0007", "B0018"]
    assert body["secondary_dataset"]["ingestion_implemented"] is False
    assert "trends" not in body
    assert set(client.get("/api/datasets/trends").json()) == {"B0005", "B0006", "B0007", "B0018"}


def test_metrics_endpoint_contains_all_models(client):
    body = client.get("/api/metrics").json()
    for task in ("SOH", "RUL"):
        names = {entry["model"] for entry in body["tasks"][task]["comparison"]}
        assert "XGBoost" in names and "Support Vector Regression" in names
    assert client.get("/api/metrics/predictions/soh").json()["battery_id"] == "B0007"


def test_soh_prediction_returns_valid_structure(client, example):
    response = client.post("/api/predict/soh", json=example["soh_input"])
    assert response.status_code == 200
    body = response.json()
    assert 40 < body["predicted_soh_percent"] < 110
    assert body["health_category"] in {"Excellent", "Good", "Degraded", "Critical"}
    assert len(body["explanation"]) == 5


def test_rul_prediction_returns_non_negative_cycles_and_range(client, example):
    response = client.post("/api/predict/rul", json=example["rul_input"])
    assert response.status_code == 200
    body = response.json()
    assert body["predicted_remaining_cycles"] >= 0
    low, high = body["indicative_range_cycles"]
    assert low <= body["predicted_remaining_cycles"] <= high or body["predicted_remaining_cycles"] == 0
    assert body["end_of_life_threshold_percent"] == 80.0
    assert body["limitations"]


def test_rul_is_zero_when_soh_already_below_threshold(client, example):
    payload = {**example["rul_input"], "current_capacity_ah": 1.0}
    body = client.post("/api/predict/rul", json=payload).json()
    assert body["predicted_remaining_cycles"] == 0
    assert any("end-of-life" in warning for warning in body["warnings"])


def test_anomaly_endpoint_flags_extreme_measurements(client, example):
    normal = client.post("/api/predict/anomaly", json=example["anomaly_input"]).json()
    extreme = {**example["anomaly_input"], "max_temperature": 95.0, "temperature_rise": 55.0, "mean_temperature": 79.0, "voltage_std": 1.9}
    flagged = client.post("/api/predict/anomaly", json=extreme).json()
    assert flagged["anomaly_score"] < normal["anomaly_score"]
    assert flagged["is_anomalous"] is True
    assert "failure" in flagged["caveat"]


def test_explain_endpoint_for_both_tasks(client, example):
    soh = client.post("/api/explain", json={"task": "SOH", "soh_input": example["soh_input"]}).json()
    rul = client.post("/api/explain", json={"task": "RUL", "rul_input": example["rul_input"]}).json()
    assert len(soh["contributions"]) == 12 and len(rul["contributions"]) == 9
    reconstructed = soh["base_value"] + sum(item["shap_value"] for item in soh["contributions"])
    assert reconstructed == pytest.approx(soh["prediction"], abs=2.0)


def test_validation_rejects_out_of_range_and_unknown_fields(client, example):
    bad_range = client.post("/api/predict/soh", json={**example["soh_input"], "mean_voltage": 9.0})
    assert bad_range.status_code == 422 and bad_range.json()["error"]["code"] == "validation_error"
    unknown = client.post("/api/predict/soh", json={**example["soh_input"], "surprise": 1})
    assert unknown.status_code == 422
    missing = client.post("/api/predict/rul", json={"cycle_number": 20})
    assert missing.status_code == 422
    inconsistent = client.post("/api/predict/soh", json={**example["soh_input"], "min_voltage": 4.4})
    assert inconsistent.status_code == 422


def test_explain_requires_matching_input(client):
    assert client.post("/api/explain", json={"task": "SOH"}).status_code == 422


def test_unknown_route_and_figure_traversal_are_safe(client):
    assert client.get("/api/nothing").status_code == 404
    assert client.get("/api/figures/..%2Fsecret.png").status_code == 404
    assert client.get("/api/figures/not_there.png").status_code == 404
    assert client.get("/api/figures/soh_shap_summary.png").headers["content-type"] == "image/png"


def test_errors_never_expose_internal_paths(client):
    text = client.post("/api/predict/soh", content=b"{not json", headers={"Content-Type": "application/json"}).text
    assert "/home" not in text and "Traceback" not in text


def test_oversized_request_is_rejected(client):
    response = client.post("/api/predict/soh", content=b"x" * 200000, headers={"Content-Type": "application/json"})
    assert response.status_code == 413


def test_rate_limiting_returns_429(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "3")
    main_module.get_settings.cache_clear()
    try:
        with TestClient(main_module.create_app()) as limited:
            codes = [limited.get("/api/models").status_code for _ in range(5)]
            assert codes[:3] == [200, 200, 200] and 429 in codes[3:]
            assert limited.get("/api/health").status_code == 200
    finally:
        main_module.get_settings.cache_clear()


def test_cors_only_allows_configured_origin(client):
    allowed = client.get("/api/health", headers={"Origin": "http://localhost:4317"})
    denied = client.get("/api/health", headers={"Origin": "http://evil.example"})
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:4317"
    assert "access-control-allow-origin" not in denied.headers


def test_models_unavailable_state_is_honest(monkeypatch):
    monkeypatch.setattr(main_module, "load_model_store", lambda: ModelStore(load_errors=["missing"]))
    with TestClient(main_module.create_app()) as empty:
        assert empty.get("/api/health").json()["status"] == "degraded"
        response = empty.post("/api/predict/soh", json={
            "cycle_number": 5, "discharge_duration_s": 3000, "mean_voltage": 3.5, "min_voltage": 2.7, "voltage_std": 0.25,
            "mean_current": -2.0, "mean_temperature": 32, "max_temperature": 38, "temperature_rise": 14,
            "charge_duration_s": 9000, "charge_mean_temperature": 24, "charge_max_temperature": 25,
        })
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "models_unavailable"
