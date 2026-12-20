import numpy as np
import pandas as pd
import pytest

from ml.config import END_OF_LIFE_SOH_PERCENT, REFERENCE_CAPACITY_CYCLES
from ml.preprocessing.splitting import battery_holdout_split, grouped_cross_validator
from ml.target_engineering.health_targets import add_targets, add_history_features, reference_capacity, rul_training_rows
from tests.conftest import synthetic_cycle_table


def test_soh_formula_uses_median_of_first_cycles():
    table = pd.DataFrame({"battery_id": "A", "cycle_number": [1, 2, 3, 4], "capacity_ah": [2.0, 1.9, 2.1, 1.0]})
    enriched, metadata = add_targets(table)
    assert metadata["A"]["reference_capacity_ah"] == pytest.approx(2.0)
    assert enriched["soh_percent"].tolist() == pytest.approx([100.0, 95.0, 105.0, 50.0])
    assert REFERENCE_CAPACITY_CYCLES == 3
    assert reference_capacity(table["capacity_ah"]) == 2.0


def test_rul_is_computed_per_battery_with_first_threshold_crossing():
    table = pd.DataFrame(
        {
            "battery_id": ["A"] * 6 + ["B"] * 6,
            "cycle_number": list(range(1, 7)) * 2,
            "capacity_ah": [2.0, 2.0, 2.0, 1.7, 1.55, 1.5] + [2.0, 2.0, 2.0, 1.8, 1.7, 1.55],
        }
    )
    enriched, metadata = add_targets(table)
    assert metadata["A"]["end_of_life_cycle"] == 5
    assert metadata["B"]["end_of_life_cycle"] == 6
    a = enriched[enriched["battery_id"] == "A"].set_index("cycle_number")
    assert a.loc[1, "rul_cycles"] == 4
    assert a.loc[5, "rul_cycles"] == 0
    assert a.loc[6, "rul_cycles"] == 0


def test_censored_battery_gets_no_invented_rul():
    table = pd.DataFrame({"battery_id": "C", "cycle_number": range(1, 11), "capacity_ah": np.linspace(2.0, 1.8, 10)})
    enriched, metadata = add_targets(table)
    assert metadata["C"]["censored"] is True
    assert enriched["rul_cycles"].isna().all()
    assert rul_training_rows(enriched).empty


def test_rul_training_rows_exclude_cycles_after_end_of_life(synthetic_table):
    table = synthetic_table.copy()
    enriched, _ = add_targets(table)
    usable = rul_training_rows(enriched)
    assert (usable["cycle_number"] <= usable["end_of_life_cycle"]).all()
    assert (usable["soh_percent"].iloc[:1] >= END_OF_LIFE_SOH_PERCENT).all()


def test_history_features_never_use_future_rows(synthetic_table):
    enriched, _ = add_targets(synthetic_table)
    battery = enriched[enriched["battery_id"] == "S1"].sort_values("cycle_number")
    prefix = battery[battery["cycle_number"] <= 30].drop(columns=["rul_cycles", "end_of_life_cycle", "is_censored"])
    recomputed, _ = add_targets(synthetic_table[(synthetic_table["battery_id"] == "S1") & (synthetic_table["cycle_number"] <= 30)])
    columns = ["previous_capacity_ah", "rolling_mean_capacity_ah", "degradation_rate_percent_per_cycle", "soh_percent"]
    pd.testing.assert_frame_equal(prefix[columns].reset_index(drop=True), recomputed[columns].reset_index(drop=True), check_dtype=False)


def test_previous_capacity_is_strictly_lagged():
    group = pd.DataFrame({"cycle_number": [1, 2, 3], "capacity_ah": [2.0, 1.9, 1.8], "soh_percent": [100.0, 95.0, 90.0]})
    result = add_history_features(group)
    assert np.isnan(result["previous_capacity_ah"].iloc[0])
    assert result["previous_capacity_ah"].tolist()[1:] == [2.0, 1.9]


def test_battery_holdout_split_has_no_shared_batteries(synthetic_table):
    train, test = battery_holdout_split(synthetic_table, holdout="S3")
    assert set(train["battery_id"]).isdisjoint(set(test["battery_id"]))
    assert len(train) + len(test) == len(synthetic_table)


def test_grouped_cv_never_splits_a_battery(synthetic_table):
    groups = synthetic_table["battery_id"]
    splitter = grouped_cross_validator(groups)
    for train_index, validation_index in splitter.split(synthetic_table, groups=groups):
        assert set(groups.iloc[train_index]).isdisjoint(set(groups.iloc[validation_index]))
