import numpy as np
import pandas as pd
import pytest


def synthetic_cycle_table(batteries=("S1", "S2", "S3"), cycles=60, fade=0.6) -> pd.DataFrame:
    rows = []
    rng = np.random.default_rng(0)
    for index, battery in enumerate(batteries):
        for cycle in range(1, cycles + 1):
            capacity = 2.0 - (fade + 0.1 * index) * cycle / cycles + rng.normal(0, 0.003)
            rows.append(
                {
                    "battery_id": battery,
                    "cycle_number": cycle,
                    "start_time": pd.Timestamp("2020-01-01") + pd.Timedelta(hours=cycle),
                    "capacity_ah": capacity,
                    "mean_temperature": 30 + rng.normal(0, 0.2),
                    "max_temperature": 36 + rng.normal(0, 0.2),
                    "discharge_duration_s": capacity * 1800,
                }
            )
    return pd.DataFrame(rows)


@pytest.fixture
def synthetic_table():
    return synthetic_cycle_table()
