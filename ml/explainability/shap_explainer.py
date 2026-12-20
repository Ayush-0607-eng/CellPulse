import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import shap
from sklearn.ensemble import RandomForestRegressor
from xgboost import XGBRegressor

from ml.config import FEATURE_LABELS, RANDOM_STATE
from ml.model_evaluation.plots import save_figure

TREE_TYPES = (RandomForestRegressor, XGBRegressor)


def explain_rows(pipeline, background: pd.DataFrame, rows: pd.DataFrame) -> tuple[np.ndarray, float]:
    estimator = pipeline.named_steps["model"]
    if isinstance(estimator, TREE_TYPES):
        transformed = pipeline[:-1].transform(rows)
        explainer = shap.TreeExplainer(estimator)
        values = explainer.shap_values(transformed)
        return np.asarray(values), float(np.ravel(explainer.expected_value)[0])
    explainer = shap.explainers.Permutation(pipeline.predict, background, seed=RANDOM_STATE)
    explanation = explainer(rows, max_evals=2 * rows.shape[1] + 1 + 40, silent=True)
    return np.asarray(explanation.values), float(np.mean(explanation.base_values))


def global_importance(values: np.ndarray, columns: list[str]) -> list[dict]:
    importance = np.abs(values).mean(axis=0)
    order = np.argsort(importance)[::-1]
    return [
        {"feature": columns[i], "label": FEATURE_LABELS.get(columns[i], columns[i]), "mean_abs_shap": float(importance[i])}
        for i in order
    ]


def summary_figure(task: str, values: np.ndarray, rows: pd.DataFrame, unit: str) -> str:
    renamed = rows.rename(columns=FEATURE_LABELS)
    plt.figure(figsize=(9, 5.5))
    shap.summary_plot(values, renamed, show=False, plot_size=None)
    plt.title(f"{task}: SHAP summary on held-out battery ({unit})")
    return save_figure(plt.gcf(), f"{task.lower()}_shap_summary.png")


def bar_figure(task: str, importance: list[dict]) -> str:
    figure, axis = plt.subplots(figsize=(8, 5))
    labels = [item["label"] for item in importance][::-1]
    axis.barh(labels, [item["mean_abs_shap"] for item in importance][::-1], color="#38bdf8")
    axis.set_xlabel("Mean |SHAP value|")
    axis.set_title(f"{task}: global feature importance")
    return save_figure(figure, f"{task.lower()}_shap_importance.png")
