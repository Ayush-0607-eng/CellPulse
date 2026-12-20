import numpy as np
import pandas as pd

from ml.config import DEGRADATION_WINDOW, END_OF_LIFE_SOH_PERCENT, REFERENCE_CAPACITY_CYCLES, ROLLING_WINDOW


def reference_capacity(capacities: pd.Series, reference_cycles: int = REFERENCE_CAPACITY_CYCLES) -> float:
    return float(capacities.iloc[:reference_cycles].median())


def state_of_health_percent(capacity: pd.Series | float, reference: float):
    return capacity / reference * 100.0


def first_end_of_life_cycle(soh: pd.Series, cycle_numbers: pd.Series, threshold: float = END_OF_LIFE_SOH_PERCENT):
    below = cycle_numbers[soh < threshold]
    return int(below.iloc[0]) if len(below) else None


def add_history_features(group: pd.DataFrame) -> pd.DataFrame:
    group = group.sort_values("cycle_number").copy()
    capacity = group["capacity_ah"]
    group["current_capacity_ah"] = capacity
    group["previous_capacity_ah"] = capacity.shift(1)
    group["rolling_mean_capacity_ah"] = capacity.rolling(ROLLING_WINDOW, min_periods=1).mean()
    soh = group["soh_percent"]
    lagged = soh.shift(DEGRADATION_WINDOW)
    elapsed = group["cycle_number"] - group["cycle_number"].shift(DEGRADATION_WINDOW)
    group["degradation_rate_percent_per_cycle"] = (soh - lagged) / elapsed
    return group


def add_targets(table: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    enriched, metadata = [], {}
    for battery_id, group in table.groupby("battery_id", sort=False):
        group = group.sort_values("cycle_number").copy()
        reference = reference_capacity(group["capacity_ah"])
        group["reference_capacity_ah"] = reference
        group["soh_percent"] = state_of_health_percent(group["capacity_ah"], reference)
        eol_cycle = first_end_of_life_cycle(group["soh_percent"], group["cycle_number"])
        group["end_of_life_cycle"] = np.nan if eol_cycle is None else eol_cycle
        group["rul_cycles"] = np.nan if eol_cycle is None else (eol_cycle - group["cycle_number"]).clip(lower=0)
        group["is_censored"] = eol_cycle is None
        group = add_history_features(group)
        enriched.append(group)
        metadata[battery_id] = {
            "reference_capacity_ah": reference,
            "end_of_life_cycle": eol_cycle,
            "censored": eol_cycle is None,
            "observed_cycles": int(group["cycle_number"].max()),
        }
    return pd.concat(enriched, ignore_index=True), metadata


def rul_training_rows(table: pd.DataFrame) -> pd.DataFrame:
    usable = table[(~table["is_censored"]) & (table["cycle_number"] <= table["end_of_life_cycle"])]
    return usable.dropna(subset=["rul_cycles", "previous_capacity_ah", "degradation_rate_percent_per_cycle"])
