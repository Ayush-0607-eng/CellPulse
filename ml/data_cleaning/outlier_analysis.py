import numpy as np
import pandas as pd

IQR_MULTIPLIER = 1.5
Z_SCORE_LIMIT = 3.0


def analyse_outliers(frame: pd.DataFrame, columns: list[str]) -> dict:
    summary = {}
    for column in columns:
        values = frame[column].dropna()
        if values.empty or values.std(ddof=0) == 0:
            summary[column] = {"iqr_outliers": 0, "z_score_outliers": 0, "lower_fence": None, "upper_fence": None}
            continue
        q1, q3 = values.quantile([0.25, 0.75])
        spread = q3 - q1
        lower, upper = q1 - IQR_MULTIPLIER * spread, q3 + IQR_MULTIPLIER * spread
        z_scores = (values - values.mean()) / values.std(ddof=0)
        summary[column] = {
            "iqr_outliers": int(((values < lower) | (values > upper)).sum()),
            "z_score_outliers": int((np.abs(z_scores) > Z_SCORE_LIMIT).sum()),
            "lower_fence": float(lower),
            "upper_fence": float(upper),
        }
    return summary


def missing_value_summary(frame: pd.DataFrame) -> dict:
    return {column: int(count) for column, count in frame.isna().sum().items() if count > 0}
