from sklearn.compose import TransformedTargetRegressor
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Lasso, LinearRegression, Ridge
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVR
from xgboost import XGBRegressor

from ml.config import RANDOM_STATE
from ml.preprocessing.pipelines import assemble_pipeline

MODEL_NAMES = ["Linear Regression", "Ridge Regression", "Lasso Regression", "Random Forest", "Support Vector Regression", "XGBoost"]
REFERENCE_MODEL_NAME = "Mean Predictor (reference)"
TREE_MODEL_NAMES = {"Random Forest", "XGBoost"}


def build_baseline_pipeline(name: str):
    if name == "Linear Regression":
        return assemble_pipeline(LinearRegression(), scaled=True, select_features=True)
    if name == "Ridge Regression":
        return assemble_pipeline(Ridge(alpha=1.0), scaled=True, select_features=True)
    if name == "Lasso Regression":
        return assemble_pipeline(Lasso(alpha=0.01, max_iter=50000), scaled=True, select_features=True)
    if name == "Random Forest":
        return assemble_pipeline(RandomForestRegressor(n_estimators=100, random_state=RANDOM_STATE, n_jobs=1), scaled=False)
    if name == "Support Vector Regression":
        wrapped = TransformedTargetRegressor(regressor=SVR(), transformer=StandardScaler())
        return assemble_pipeline(wrapped, scaled=True)
    if name == "XGBoost":
        return assemble_pipeline(XGBRegressor(random_state=RANDOM_STATE, n_jobs=1, verbosity=0), scaled=False)
    if name == REFERENCE_MODEL_NAME:
        return assemble_pipeline(DummyRegressor(strategy="mean"), scaled=False)
    raise ValueError(f"Unknown model: {name}")


def is_tree_model(name: str) -> bool:
    return name in TREE_MODEL_NAMES
