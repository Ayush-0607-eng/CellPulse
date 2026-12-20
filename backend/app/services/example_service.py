import pandas as pd

from ml.config import ANOMALY_FEATURES, HOLDOUT_BATTERY, PROCESSED_DIR, SOH_FEATURES

EXAMPLE_CYCLES = (10, 50, 90, 130, 160)


def load_example_rows() -> list[dict]:
    path = PROCESSED_DIR / "cycle_features.csv"
    if not path.is_file():
        return []
    table = pd.read_csv(path)
    cell = table[table["battery_id"] == HOLDOUT_BATTERY].sort_values("cycle_number").reset_index(drop=True)
    examples = []
    for cycle in EXAMPLE_CYCLES:
        match = cell.index[cell["cycle_number"] == cycle]
        if len(match) == 0 or match[0] < 5:
            continue
        position = match[0]
        row = cell.iloc[position]
        earlier = cell.iloc[position - 5]
        previous = cell.iloc[position - 1]
        rul = None if pd.isna(row["rul_cycles"]) else float(row["rul_cycles"])
        examples.append(
            {
                "id": f"{HOLDOUT_BATTERY.lower()}-cycle-{cycle}",
                "label": f"{HOLDOUT_BATTERY} (held-out cell), cycle {cycle}",
                "source": "Real NASA measurement summary from the held-out cell",
                "actual_soh_percent": round(float(row["soh_percent"]), 2),
                "actual_rul_cycles": rul,
                "soh_input": {name: round(float(row[name]), 4) if name != "cycle_number" else int(row[name]) for name in SOH_FEATURES},
                "rul_input": {
                    "cycle_number": int(row["cycle_number"]),
                    "current_capacity_ah": round(float(row["capacity_ah"]), 4),
                    "reference_capacity_ah": round(float(row["reference_capacity_ah"]), 4),
                    "previous_capacity_ah": round(float(previous["capacity_ah"]), 4),
                    "rolling_mean_capacity_ah": round(float(row["rolling_mean_capacity_ah"]), 4),
                    "capacity_five_cycles_ago_ah": round(float(earlier["capacity_ah"]), 4),
                    "mean_temperature": round(float(row["mean_temperature"]), 4),
                    "max_temperature": round(float(row["max_temperature"]), 4),
                    "discharge_duration_s": round(float(row["discharge_duration_s"]), 3),
                },
                "anomaly_input": {name: round(float(row[name]), 4) for name in ANOMALY_FEATURES},
            }
        )
    return examples
