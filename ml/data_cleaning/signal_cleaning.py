import pandas as pd

VOLTAGE_RANGE = (0.0, 5.0)
TEMPERATURE_RANGE = (-40.0, 120.0)
CURRENT_RANGE = (-20.0, 20.0)
SIGNAL_COLUMNS = ["Voltage_measured", "Current_measured", "Temperature_measured", "Time"]


def invalid_measurement_mask(frame: pd.DataFrame) -> pd.Series:
    voltage_bad = ~frame["Voltage_measured"].between(*VOLTAGE_RANGE)
    temperature_bad = ~frame["Temperature_measured"].between(*TEMPERATURE_RANGE)
    current_bad = ~frame["Current_measured"].between(*CURRENT_RANGE)
    return voltage_bad | temperature_bad | current_bad


def clean_signal_frame(frame: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    report = {
        "rows_in": int(len(frame)),
        "missing_values": int(frame[SIGNAL_COLUMNS].isna().sum().sum()),
        "duplicate_rows": int(frame.duplicated().sum()),
        "invalid_measurements": 0,
    }
    cleaned = frame.drop_duplicates().dropna(subset=SIGNAL_COLUMNS)
    invalid = invalid_measurement_mask(cleaned)
    report["invalid_measurements"] = int(invalid.sum())
    cleaned = cleaned.loc[~invalid].sort_values("Time").reset_index(drop=True)
    report["rows_out"] = int(len(cleaned))
    return cleaned, report


def merge_reports(reports: list[dict]) -> dict:
    keys = ("rows_in", "missing_values", "duplicate_rows", "invalid_measurements", "rows_out")
    return {key: int(sum(report[key] for report in reports)) for key in keys}
