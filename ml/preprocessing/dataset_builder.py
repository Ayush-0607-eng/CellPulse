import json
from pathlib import Path

import pandas as pd

from ml.config import PROCESSED_DIR, REPORTS_DIR
from ml.data_cleaning.cycle_table_validation import validate_cycle_table
from ml.data_collection.nasa_loader import load_all_batteries
from ml.feature_engineering.cycle_summary import build_all_cycle_tables
from ml.target_engineering.health_targets import add_targets

CYCLE_FEATURES_FILE = "cycle_features.csv"


def build_processed_dataset(raw_dir: Path | None = None) -> tuple[pd.DataFrame, dict]:
    batteries = load_all_batteries(raw_dir) if raw_dir else load_all_batteries()
    table, cleaning_reports = build_all_cycle_tables(batteries)
    table, target_metadata = add_targets(table)
    validation = validate_cycle_table(table)
    return table, {"cleaning": cleaning_reports, "targets": target_metadata, "cycle_table_validation": validation}


def save_processed_dataset(table: pd.DataFrame, report: dict) -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    table.to_csv(PROCESSED_DIR / CYCLE_FEATURES_FILE, index=False)
    (REPORTS_DIR / "data_quality_report.json").write_text(json.dumps(report, indent=2, default=str))


def load_processed_dataset() -> pd.DataFrame:
    path = PROCESSED_DIR / CYCLE_FEATURES_FILE
    if not path.is_file():
        raise FileNotFoundError("Processed dataset not found. Run the pipeline first.")
    return pd.read_csv(path, parse_dates=["start_time"])
