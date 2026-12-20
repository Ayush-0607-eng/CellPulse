import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from ml.config import ANOMALY_FEATURES, RANDOM_STATE

CONTAMINATION = 0.05
MAD_TO_STD = 1.4826


def fit_detector(table: pd.DataFrame) -> tuple[Pipeline, dict]:
    features = table[ANOMALY_FEATURES]
    detector = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            ("forest", IsolationForest(n_estimators=300, contamination=CONTAMINATION, random_state=RANDOM_STATE, n_jobs=1)),
        ]
    )
    detector.fit(features)
    median = features.median()
    mad = (features - median).abs().median() * MAD_TO_STD
    reference = {
        "median": {name: float(median[name]) for name in ANOMALY_FEATURES},
        "robust_std": {name: float(max(mad[name], 1e-9)) for name in ANOMALY_FEATURES},
        "contamination": CONTAMINATION,
        "training_rows": int(len(features)),
    }
    return detector, reference


def score_rows(detector: Pipeline, rows: pd.DataFrame) -> pd.DataFrame:
    features = rows[ANOMALY_FEATURES]
    scores = detector.decision_function(features)
    flags = detector.predict(features) == -1
    return pd.DataFrame({"anomaly_score": scores, "is_anomalous": flags}, index=rows.index)


def deviating_features(row: dict, reference: dict, top: int = 3) -> list[dict]:
    deviations = []
    for name in ANOMALY_FEATURES:
        value = row.get(name)
        if value is None or (isinstance(value, float) and np.isnan(value)):
            continue
        z = (value - reference["median"][name]) / reference["robust_std"][name]
        deviations.append({"feature": name, "value": float(value), "robust_z_score": float(z)})
    deviations.sort(key=lambda item: abs(item["robust_z_score"]), reverse=True)
    return deviations[:top]
