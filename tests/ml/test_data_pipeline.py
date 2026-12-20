import numpy as np
import pandas as pd
import pytest

from ml.data_cleaning.cycle_table_validation import validate_cycle_table
from ml.data_cleaning.outlier_analysis import analyse_outliers, missing_value_summary
from ml.data_cleaning.signal_cleaning import clean_signal_frame
from ml.data_collection.dataset_acquisition import missing_battery_files
from ml.data_collection.dataset_validation import validate_cycles
from ml.data_collection.nasa_loader import load_battery_cycles
from ml.config import RAW_NASA_DIR


def signal_frame():
    return pd.DataFrame(
        {
            "Voltage_measured": [4.1, 4.1, 3.9, 8.4, 3.7, np.nan],
            "Current_measured": [-2.0, -2.0, -2.0, -2.0, -2.0, -2.0],
            "Temperature_measured": [25.0, 25.0, 26.0, 26.5, 27.0, 27.0],
            "Time": [0.0, 0.0, 10.0, 20.0, 30.0, 40.0],
        }
    )


def test_cleaning_removes_duplicates_missing_and_invalid_values():
    cleaned, report = clean_signal_frame(signal_frame())
    assert report["duplicate_rows"] == 1
    assert report["missing_values"] == 1
    assert report["invalid_measurements"] == 1
    assert len(cleaned) == 3
    assert cleaned["Voltage_measured"].max() < 5.0
    assert cleaned["Time"].is_monotonic_increasing


def test_cleaning_keeps_legitimate_extreme_but_valid_values():
    frame = signal_frame().iloc[[0, 2]].copy()
    frame.loc[2, "Temperature_measured"] = 60.0
    cleaned, report = clean_signal_frame(frame)
    assert report["invalid_measurements"] == 0
    assert cleaned["Temperature_measured"].max() == 60.0


def test_outlier_analysis_flags_but_does_not_remove_rows():
    frame = pd.DataFrame({"value": [1.0, 1.1, 0.9, 1.0, 1.05, 0.95, 1.0, 12.0]})
    summary = analyse_outliers(frame, ["value"])
    assert summary["value"]["iqr_outliers"] == 1
    assert len(frame) == 8


def test_missing_value_summary_reports_only_columns_with_gaps():
    frame = pd.DataFrame({"a": [1, None], "b": [1, 2]})
    assert missing_value_summary(frame) == {"a": 1}


def test_cycle_table_validation_detects_problems(synthetic_table):
    assert validate_cycle_table(synthetic_table)["capacity_out_of_range"] == 0
    broken = pd.concat([synthetic_table, synthetic_table.iloc[[0]]], ignore_index=True)
    broken.loc[0, "capacity_ah"] = -1.0
    report = validate_cycle_table(broken)
    assert report["capacity_out_of_range"] == 1
    assert report["duplicate_battery_cycle_keys"] == 1


def test_validate_cycles_reports_missing_signals():
    cycles = [{"cycle_type": "discharge", "raw_position": 0, "data": {"Voltage_measured": np.array([3.0])}}]
    report = validate_cycles(cycles)
    assert not report["is_valid"]


def test_loader_raises_for_missing_file(tmp_path):
    with pytest.raises(FileNotFoundError):
        load_battery_cycles("B0005", tmp_path)


@pytest.mark.skipif(missing_battery_files(RAW_NASA_DIR), reason="NASA raw files not present in data/raw/nasa")
def test_real_nasa_files_have_expected_structure():
    cycles = load_battery_cycles("B0005")
    report = validate_cycles(cycles)
    assert report["is_valid"]
    assert report["cycle_type_counts"]["discharge"] == 168
