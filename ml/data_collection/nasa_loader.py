from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd
import scipy.io as sio

from ml.config import BATTERY_IDS, RAW_NASA_DIR

SIGNAL_NAMES = ("Voltage_measured", "Current_measured", "Temperature_measured", "Time")


def matlab_datenum_to_datetime(vector) -> datetime:
    year, month, day, hour, minute, second = (float(v) for v in vector)
    base = datetime(int(year), int(month), int(day), int(hour), int(minute))
    return base + timedelta(seconds=second)


def load_battery_cycles(battery_id: str, directory: Path = RAW_NASA_DIR) -> list[dict]:
    path = directory / f"{battery_id}.mat"
    if not path.is_file():
        raise FileNotFoundError(f"{battery_id}.mat not found")
    content = sio.loadmat(path, simplify_cells=True)
    if battery_id not in content:
        raise ValueError(f"{path.name} does not contain a '{battery_id}' record")
    cycles = content[battery_id]["cycle"]
    parsed = []
    for position, cycle in enumerate(cycles):
        record = {
            "battery_id": battery_id,
            "raw_position": position,
            "cycle_type": str(cycle["type"]),
            "ambient_temperature": float(cycle["ambient_temperature"]),
            "start_time": matlab_datenum_to_datetime(cycle["time"]),
            "data": cycle["data"],
        }
        parsed.append(record)
    return parsed


def signals_frame(cycle: dict) -> pd.DataFrame:
    data = cycle["data"]
    columns = {name: np.atleast_1d(np.asarray(data[name], dtype=float)) for name in SIGNAL_NAMES if name in data}
    return pd.DataFrame(columns)


def load_all_batteries(directory: Path = RAW_NASA_DIR) -> dict[str, list[dict]]:
    return {battery: load_battery_cycles(battery, directory) for battery in BATTERY_IDS}
