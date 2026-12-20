import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from ml.config import FIGURES_DIR

PALETTE = ["#38bdf8", "#818cf8", "#34d399", "#fbbf24", "#f87171", "#c084fc", "#94a3b8"]


def save_figure(figure, name: str) -> str:
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    figure.tight_layout()
    figure.savefig(FIGURES_DIR / name, dpi=130)
    plt.close(figure)
    return name


def actual_vs_predicted_figure(task: str, cycles, actual, predictions: dict, unit: str) -> str:
    figure, (left, right) = plt.subplots(1, 2, figsize=(13, 4.6))
    left.plot(cycles, actual, color="black", linewidth=2.2, label="Actual")
    for colour, (name, values) in zip(PALETTE, predictions.items()):
        left.plot(cycles, values, linewidth=1.2, alpha=0.85, color=colour, label=name)
        right.scatter(actual, values, s=12, alpha=0.7, color=colour, label=name)
    pooled = np.concatenate([np.asarray(actual)] + [np.asarray(v) for v in predictions.values()])
    limits = [float(pooled.min()), float(pooled.max())]
    right.plot(limits, limits, "k--", linewidth=1)
    left.set_xlabel("Discharge cycle")
    left.set_ylabel(unit)
    left.set_title(f"{task}: held-out battery, actual vs predicted")
    right.set_xlabel(f"Actual {unit}")
    right.set_ylabel(f"Predicted {unit}")
    right.set_title("Predicted vs actual")
    left.legend(fontsize=7)
    return save_figure(figure, f"{task.lower()}_actual_vs_predicted.png")


def residual_figure(task: str, actual, predictions: dict) -> str:
    figure, axes = plt.subplots(2, 3, figsize=(13, 6.5))
    for axis, colour, (name, values) in zip(axes.ravel(), PALETTE, predictions.items()):
        residual = np.asarray(actual) - np.asarray(values)
        axis.scatter(values, residual, s=12, color=colour, alpha=0.8)
        axis.axhline(0, color="black", linewidth=1)
        axis.set_title(name, fontsize=9)
        axis.set_xlabel("Predicted")
        axis.set_ylabel("Residual")
    return save_figure(figure, f"{task.lower()}_residuals.png")


def model_comparison_figure(task: str, table: pd.DataFrame) -> str:
    figure, axes = plt.subplots(1, 2, figsize=(13, 4.6))
    positions = np.arange(len(table))
    width = 0.38
    axes[0].bar(positions - width / 2, table["baseline_cv_rmse"], width, label="Baseline", color="#94a3b8")
    axes[0].bar(positions + width / 2, table["tuned_cv_rmse"], width, label="Tuned", color="#38bdf8")
    axes[0].set_title(f"{task}: grouped CV RMSE")
    axes[1].bar(positions - width / 2, table["baseline_test_rmse"], width, label="Baseline", color="#94a3b8")
    axes[1].bar(positions + width / 2, table["tuned_test_rmse"], width, label="Tuned", color="#818cf8")
    axes[1].set_title(f"{task}: held-out battery RMSE")
    for axis in axes:
        axis.set_xticks(positions)
        axis.set_xticklabels(table["model"], rotation=35, ha="right", fontsize=8)
        axis.legend()
    return save_figure(figure, f"{task.lower()}_model_comparison.png")
