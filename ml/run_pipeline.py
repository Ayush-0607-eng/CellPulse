import json
import logging
import sys

from ml.anomaly_detection.anomaly_report import run_anomaly_detection
from ml.config import BATTERY_IDS, END_OF_LIFE_SOH_PERCENT, HOLDOUT_BATTERY, PROCESSED_DIR, REPORTS_DIR
from ml.data_collection.dataset_acquisition import acquire_nasa_dataset
from ml.data_collection.dataset_inspection import extract_battery_metadata
from ml.data_collection.dataset_validation import validate_cycles
from ml.data_collection.nasa_loader import load_all_batteries
from ml.data_collection.severson_dataset import severson_status
from ml.exploratory_analysis.eda_report import run_eda
from ml.model_training.train_pipeline import save_task_artifacts, train_task, write_model_registry
from ml.preprocessing.dataset_builder import build_processed_dataset, save_processed_dataset


def build_dataset_summary(table, batteries, report) -> dict:
    per_battery = {}
    for battery_id, cycles in batteries.items():
        meta = extract_battery_metadata(battery_id, cycles)
        meta["validation"] = validate_cycles(cycles)
        meta.update(report["targets"][battery_id])
        meta["cleaning"] = report["cleaning"][battery_id]
        per_battery[battery_id] = meta
    trends = {
        battery_id: {
            "cycle": group["cycle_number"].tolist(),
            "capacity_ah": group["capacity_ah"].round(4).tolist(),
            "soh_percent": group["soh_percent"].round(3).tolist(),
            "max_temperature": group["max_temperature"].round(3).tolist(),
            "mean_voltage": group["mean_voltage"].round(4).tolist(),
        }
        for battery_id, group in table.groupby("battery_id")
    }
    return {
        "primary_dataset": {
            "name": "NASA Ames Prognostics Center of Excellence Li-ion Battery Aging Dataset",
            "source_page": "https://www.nasa.gov/intelligent-systems-division/discovery-and-systems-health/pcoe/pcoe-data-set-repository/",
            "cells_used": list(BATTERY_IDS),
            "total_discharge_cycles": int(len(table)),
            "holdout_cell": HOLDOUT_BATTERY,
            "end_of_life_soh_percent": END_OF_LIFE_SOH_PERCENT,
            "per_battery": per_battery,
            "cleaning_totals": report["cleaning"],
            "cycle_table_validation": report["cycle_table_validation"],
        },
        "secondary_dataset": severson_status(),
        "trends": trends,
        "columns": list(table.columns),
    }


def main() -> int:
    logging.basicConfig(level=logging.INFO)
    acquisition = acquire_nasa_dataset()
    print("Acquisition:", acquisition, flush=True)
    if acquisition["status"] == "manual_download_required":
        print(acquisition["instructions"])
        return 2
    batteries = load_all_batteries()
    table, report = build_processed_dataset()
    save_processed_dataset(table, report)
    summary = build_dataset_summary(table, batteries, report)
    summary["acquisition"] = acquisition
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    (REPORTS_DIR / "dataset_summary.json").write_text(json.dumps(summary, default=str))
    eda = run_eda(table, batteries)
    payloads = {}
    for task in ("SOH", "RUL"):
        result = train_task(task, table)
        payloads[task] = save_task_artifacts(result)
    anomaly = run_anomaly_detection(table)
    write_model_registry(
        payloads,
        {
            "anomaly_detector": {"file": "anomaly_detector.joblib", "flagged_cycles": anomaly["flagged_cycles"], "total_cycles": anomaly["total_cycles"]},
            "data_acquisition": acquisition,
            "eda_correlation_with_soh": eda["correlation_with_soh"],
        },
    )
    print("Pipeline finished.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
