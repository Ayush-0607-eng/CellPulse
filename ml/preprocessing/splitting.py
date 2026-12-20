import pandas as pd
from sklearn.model_selection import GroupKFold

from ml.config import HOLDOUT_BATTERY


def battery_holdout_split(table: pd.DataFrame, holdout: str = HOLDOUT_BATTERY) -> tuple[pd.DataFrame, pd.DataFrame]:
    test = table[table["battery_id"] == holdout]
    train = table[table["battery_id"] != holdout]
    overlap = set(train["battery_id"]) & set(test["battery_id"])
    if overlap:
        raise ValueError(f"Battery leakage between train and test: {overlap}")
    return train.reset_index(drop=True), test.reset_index(drop=True)


def grouped_cross_validator(groups: pd.Series) -> GroupKFold:
    return GroupKFold(n_splits=min(3, groups.nunique()))
