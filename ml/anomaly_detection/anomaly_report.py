import json

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

from ml.anomaly_detection.isolation_forest_detector import deviating_features, fit_detector, score_rows
from ml.config import MODELS_DIR, REPORTS_DIR
from ml.model_evaluation.plots import save_figure


def plot_anomalies(table: pd.DataFrame) -> None:
    figure, axes = plt.subplots(1, 3, figsize=(15, 4.5))
    for axis, column, label in zip(axes, ("capacity_ah", "mean_voltage", "max_temperature"), ("Capacity (Ah)", "Mean voltage (V)", "Max temperature (°C)")):
        axis.scatter(table["cycle_number"], table[column], s=6, color="#94a3b8")
        flagged = table[table["is_anomalous"]]
        axis.scatter(flagged["cycle_number"], flagged[column], s=26, color="#ef4444", label="Flagged cycle")
        axis.set(xlabel="Discharge cycle", ylabel=label, title=label)
    axes[0].legend()
    save_figure(figure, "anomaly_detection.png")


def run_anomaly_detection(table: pd.DataFrame) -> dict:
    detector, reference = fit_detector(table)
    scored = table.join(score_rows(detector, table))
    joblib.dump(detector, MODELS_DIR / "anomaly_detector.joblib")
    (MODELS_DIR / "anomaly_reference.json").write_text(json.dumps(reference, indent=2))
    plot_anomalies(scored)
    flagged = scored[scored["is_anomalous"]].sort_values("anomaly_score")
    records = []
    for _, row in flagged.iterrows():
        records.append(
            {
                "battery_id": row["battery_id"],
                "cycle_number": int(row["cycle_number"]),
                "anomaly_score": float(row["anomaly_score"]),
                "soh_percent": float(row["soh_percent"]),
                "top_deviations": deviating_features(row.to_dict(), reference),
            }
        )
    report = {
        "method": "Isolation Forest on cycle-level voltage, temperature and duration features; independent of the SOH and RUL models.",
        "contamination": reference["contamination"],
        "total_cycles": int(len(scored)),
        "flagged_cycles": int(len(flagged)),
        "flagged_by_battery": {k: int(v) for k, v in flagged.groupby("battery_id").size().items()},
        "caveat": "A flagged cycle is statistically unusual relative to the observed cells. It is not by itself evidence of battery failure.",
        "flagged": records[:60],
        "scores": scored[["battery_id", "cycle_number", "anomaly_score", "is_anomalous"]].round(4).to_dict("records"),
    }
    (REPORTS_DIR / "anomaly_report.json").write_text(json.dumps(report, default=str))
    return report
