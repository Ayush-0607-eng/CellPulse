import numpy as np

from ml.data_collection.nasa_loader import SIGNAL_NAMES

VALID_CYCLE_TYPES = {"charge", "discharge", "impedance"}


def validate_cycles(cycles: list[dict]) -> dict:
    issues = []
    type_counts: dict[str, int] = {}
    for cycle in cycles:
        cycle_type = cycle["cycle_type"]
        type_counts[cycle_type] = type_counts.get(cycle_type, 0) + 1
        if cycle_type not in VALID_CYCLE_TYPES:
            issues.append(f"unknown cycle type '{cycle_type}' at position {cycle['raw_position']}")
            continue
        if cycle_type in {"charge", "discharge"}:
            data = cycle["data"]
            missing = [name for name in SIGNAL_NAMES if name not in data]
            if missing:
                issues.append(f"position {cycle['raw_position']} missing signals {missing}")
                continue
            lengths = {np.atleast_1d(data[name]).size for name in SIGNAL_NAMES}
            if len(lengths) != 1:
                issues.append(f"position {cycle['raw_position']} has inconsistent signal lengths")
            if cycle_type == "discharge" and "Capacity" not in data:
                issues.append(f"position {cycle['raw_position']} discharge has no capacity")
    return {"cycle_type_counts": type_counts, "issues": issues, "is_valid": not issues}
