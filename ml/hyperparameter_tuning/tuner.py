import pandas as pd
from sklearn.base import clone
from sklearn.model_selection import GridSearchCV, RandomizedSearchCV

from ml.config import RANDOM_STATE
from ml.hyperparameter_tuning.search_spaces import RANDOM_SEARCH_ITERATIONS, SEARCH_SPACES
from ml.model_training.model_zoo import build_baseline_pipeline
from ml.preprocessing.splitting import grouped_cross_validator

SCORING = "neg_root_mean_squared_error"


def tune_model(name: str, features: pd.DataFrame, target: pd.Series, groups: pd.Series):
    base = build_baseline_pipeline(name)
    search_kind, space = SEARCH_SPACES[name]
    splitter = grouped_cross_validator(groups)
    common = dict(estimator=clone(base), cv=splitter, scoring=SCORING, n_jobs=1, refit=True, return_train_score=True)
    if search_kind == "grid":
        search = GridSearchCV(param_grid=space, **common)
    else:
        search = RandomizedSearchCV(param_distributions=space, n_iter=RANDOM_SEARCH_ITERATIONS, random_state=RANDOM_STATE, **common)
    search.fit(features, target, groups=groups)
    return search


def summarise_search(search, top: int = 5) -> list[dict]:
    results = pd.DataFrame(search.cv_results_).sort_values("rank_test_score").head(top)
    summary = []
    for _, row in results.iterrows():
        summary.append(
            {
                "rank": int(row["rank_test_score"]),
                "params": {key: describe_param(value) for key, value in row["params"].items()},
                "cv_rmse": float(-row["mean_test_score"]),
                "train_rmse": float(-row["mean_train_score"]),
            }
        )
    return summary


def describe_param(value):
    if hasattr(value, "get_params"):
        return type(value).__name__
    if isinstance(value, (int, float, str)) or value is None:
        return value
    return str(value)
