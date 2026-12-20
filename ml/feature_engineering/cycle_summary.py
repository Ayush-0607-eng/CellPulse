import numpy as np
import pandas as pd

from ml.data_cleaning.signal_cleaning import clean_signal_frame, merge_reports
from ml.data_collection.nasa_loader import signals_frame


def discharge_features(frame: pd.DataFrame) -> dict:
    voltage = frame["Voltage_measured"]
    temperature = frame["Temperature_measured"]
    return {
        "discharge_duration_s": float(frame["Time"].iloc[-1] - frame["Time"].iloc[0]),
        "mean_voltage": float(voltage.mean()),
        "min_voltage": float(voltage.min()),
        "voltage_std": float(voltage.std(ddof=0)),
        "mean_current": float(frame["Current_measured"].mean()),
        "mean_temperature": float(temperature.mean()),
        "max_temperature": float(temperature.max()),
        "temperature_rise": float(temperature.max() - temperature.iloc[0]),
    }


def charge_features(frame: pd.DataFrame) -> dict:
    temperature = frame["Temperature_measured"]
    return {
        "charge_duration_s": float(frame["Time"].iloc[-1] - frame["Time"].iloc[0]),
        "charge_mean_temperature": float(temperature.mean()),
        "charge_max_temperature": float(temperature.max()),
    }


def build_cycle_table(battery_id: str, cycles: list[dict]) -> tuple[pd.DataFrame, dict]:
    rows = []
    reports = []
    latest_charge: dict = {}
    discharge_counter = 0
    for cycle in cycles:
        if cycle["cycle_type"] not in {"charge", "discharge"}:
            continue
        cleaned, report = clean_signal_frame(signals_frame(cycle))
        reports.append(report)
        if len(cleaned) < 2:
            continue
        if cycle["cycle_type"] == "charge":
            latest_charge = charge_features(cleaned)
            continue
        discharge_counter += 1
        row = {
            "battery_id": battery_id,
            "cycle_number": discharge_counter,
            "start_time": cycle["start_time"],
            "ambient_temperature": cycle["ambient_temperature"],
            "capacity_ah": float(np.squeeze(cycle["data"]["Capacity"])),
        }
        row.update(discharge_features(cleaned))
        row.update(latest_charge or {name: np.nan for name in ("charge_duration_s", "charge_mean_temperature", "charge_max_temperature")})
        rows.append(row)
    return pd.DataFrame(rows), merge_reports(reports)


def build_all_cycle_tables(batteries: dict[str, list[dict]]) -> tuple[pd.DataFrame, dict]:
    tables, reports = [], {}
    for battery_id, cycles in batteries.items():
        table, report = build_cycle_table(battery_id, cycles)
        tables.append(table)
        reports[battery_id] = report
    combined = pd.concat(tables, ignore_index=True)
    combined["start_time"] = pd.to_datetime(combined["start_time"])
    return combined, reports
