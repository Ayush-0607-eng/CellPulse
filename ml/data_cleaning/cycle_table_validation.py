import pandas as pd

CAPACITY_VALID_RANGE_AH = (0.1, 3.5)


def validate_cycle_table(table: pd.DataFrame) -> dict:
    capacity = table["capacity_ah"]
    out_of_range = ~capacity.between(*CAPACITY_VALID_RANGE_AH)
    duplicate_keys = table.duplicated(subset=["battery_id", "cycle_number"]).sum()
    monotonic = all(
        group["cycle_number"].is_monotonic_increasing and group["start_time"].is_monotonic_increasing
        for _, group in table.groupby("battery_id")
    )
    return {
        "rows": int(len(table)),
        "capacity_out_of_range": int(out_of_range.sum()),
        "duplicate_battery_cycle_keys": int(duplicate_keys),
        "chronological_order_consistent": bool(monotonic),
        "rows_with_any_missing_feature": int(table.isna().any(axis=1).sum()),
    }
