import json

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import plotly.express as px
import seaborn as sns

from ml.config import ANOMALY_FEATURES, END_OF_LIFE_SOH_PERCENT, FIGURES_DIR, PROCESSED_DIR, REPORTS_DIR, SOH_FEATURES
from ml.data_cleaning.outlier_analysis import analyse_outliers, missing_value_summary
from ml.data_collection.nasa_loader import signals_frame
from ml.model_evaluation.plots import PALETTE, save_figure

CURVE_POINTS = 70
SAMPLE_FRACTIONS = (0.0, 0.33, 0.66, 1.0)


def pick_sample_cycles(cycles: list[dict], fractions=SAMPLE_FRACTIONS) -> dict[str, list[tuple[int, dict]]]:
    numbered = {"discharge": [], "charge": []}
    counters = {"discharge": 0, "charge": 0}
    for cycle in cycles:
        kind = cycle["cycle_type"]
        if kind in numbered:
            counters[kind] += 1
            numbered[kind].append((counters[kind], cycle))
    picked = {}
    for kind, items in numbered.items():
        indexes = sorted({int(round(f * (len(items) - 1))) for f in fractions})
        picked[kind] = [items[i] for i in indexes]
    return picked


def downsample(frame: pd.DataFrame, points: int = CURVE_POINTS) -> pd.DataFrame:
    positions = np.linspace(0, len(frame) - 1, min(points, len(frame))).astype(int)
    return frame.iloc[positions]


def build_curve_payload(batteries: dict[str, list[dict]]) -> dict:
    payload = {}
    for battery_id, cycles in batteries.items():
        picked = pick_sample_cycles(cycles)
        payload[battery_id] = {}
        for kind, items in picked.items():
            payload[battery_id][kind] = []
            for number, cycle in items:
                frame = downsample(signals_frame(cycle).dropna())
                payload[battery_id][kind].append(
                    {
                        "cycle_number": number,
                        "time_s": frame["Time"].round(1).tolist(),
                        "voltage_v": frame["Voltage_measured"].round(4).tolist(),
                        "current_a": frame["Current_measured"].round(4).tolist(),
                        "temperature_c": frame["Temperature_measured"].round(3).tolist(),
                    }
                )
    return payload


def plot_degradation(table: pd.DataFrame) -> None:
    figure, axes = plt.subplots(1, 2, figsize=(13, 4.8))
    for colour, (battery, group) in zip(PALETTE, table.groupby("battery_id")):
        axes[0].plot(group["cycle_number"], group["capacity_ah"], label=battery, color=colour)
        axes[1].plot(group["cycle_number"], group["soh_percent"], label=battery, color=colour)
    axes[1].axhline(END_OF_LIFE_SOH_PERCENT, color="red", linestyle="--", linewidth=1, label="80% end-of-life")
    axes[0].set(title="Discharge capacity vs cycle", xlabel="Discharge cycle", ylabel="Capacity (Ah)")
    axes[1].set(title="State of Health vs cycle", xlabel="Discharge cycle", ylabel="SOH (%)")
    axes[0].legend()
    axes[1].legend()
    save_figure(figure, "capacity_degradation.png")


def plot_curves(curves: dict) -> None:
    figure, axes = plt.subplots(2, 3, figsize=(15, 8))
    battery = "B0005"
    for kind, row in (("discharge", 0), ("charge", 1)):
        for colour, curve in zip(PALETTE, curves[battery][kind]):
            label = f"cycle {curve['cycle_number']}"
            axes[row, 0].plot(curve["time_s"], curve["voltage_v"], color=colour, label=label)
            axes[row, 1].plot(curve["time_s"], curve["current_a"], color=colour, label=label)
            axes[row, 2].plot(curve["time_s"], curve["temperature_c"], color=colour, label=label)
        for axis, name in zip(axes[row], ("Voltage (V)", "Current (A)", "Temperature (°C)")):
            axis.set(title=f"{battery} {kind}: {name}", xlabel="Time (s)", ylabel=name)
        axes[row, 0].legend(fontsize=8)
    save_figure(figure, "voltage_current_temperature_curves.png")


def plot_distributions(table: pd.DataFrame) -> None:
    columns = SOH_FEATURES[1:]
    figure, axes = plt.subplots(3, 4, figsize=(15, 9))
    for axis, column in zip(axes.ravel(), columns):
        sns.histplot(data=table, x=column, hue="battery_id", ax=axis, element="step", stat="density", common_norm=False, legend=False)
        axis.set_title(column, fontsize=9)
    save_figure(figure, "feature_distributions.png")


def plot_correlation(table: pd.DataFrame) -> None:
    columns = SOH_FEATURES + ["capacity_ah", "soh_percent"]
    figure, axis = plt.subplots(figsize=(11, 9))
    sns.heatmap(table[columns].corr(), annot=True, fmt=".2f", cmap="coolwarm", center=0, ax=axis, annot_kws={"size": 7})
    axis.set_title("Feature correlation heatmap (all cells)")
    save_figure(figure, "correlation_heatmap.png")


def plot_temperature_and_voltage_trends(table: pd.DataFrame) -> None:
    figure, axes = plt.subplots(1, 3, figsize=(15, 4.5))
    for colour, (battery, group) in zip(PALETTE, table.groupby("battery_id")):
        axes[0].plot(group["cycle_number"], group["max_temperature"], color=colour, label=battery)
        axes[1].plot(group["cycle_number"], group["mean_voltage"], color=colour, label=battery)
        axes[2].plot(group["cycle_number"], group["charge_duration_s"], color=colour, label=battery)
    axes[0].set(title="Max discharge temperature", xlabel="Cycle", ylabel="°C")
    axes[1].set(title="Mean discharge voltage", xlabel="Cycle", ylabel="V")
    axes[2].set(title="Preceding charge duration", xlabel="Cycle", ylabel="s")
    axes[0].legend()
    save_figure(figure, "temperature_voltage_charge_trends.png")


def write_interactive_report(table: pd.DataFrame) -> None:
    figure = px.line(table, x="cycle_number", y="soh_percent", color="battery_id", title="State of Health by discharge cycle")
    figure.add_hline(y=END_OF_LIFE_SOH_PERCENT, line_dash="dash", line_color="red")
    figure.write_html(REPORTS_DIR / "interactive_soh_degradation.html", include_plotlyjs="cdn")


def descriptive_statistics(table: pd.DataFrame) -> dict:
    columns = SOH_FEATURES + ["capacity_ah", "soh_percent"]
    described = table[columns].describe().T
    return {
        name: {key: (None if pd.isna(row[key]) else float(row[key])) for key in ("count", "mean", "std", "min", "25%", "50%", "75%", "max")}
        for name, row in described.iterrows()
    }


def run_eda(table: pd.DataFrame, batteries: dict[str, list[dict]]) -> dict:
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    curves = build_curve_payload(batteries)
    (PROCESSED_DIR / "sample_cycle_curves.json").write_text(json.dumps(curves))
    plot_degradation(table)
    plot_curves(curves)
    plot_distributions(table)
    plot_correlation(table)
    plot_temperature_and_voltage_trends(table)
    write_interactive_report(table)
    summary = {
        "descriptive_statistics": descriptive_statistics(table),
        "outlier_analysis": analyse_outliers(table, SOH_FEATURES[1:] + ["capacity_ah"]),
        "missing_values": missing_value_summary(table),
        "correlation_with_soh": table[SOH_FEATURES + ["capacity_ah"]].corrwith(table["soh_percent"]).round(4).to_dict(),
        "anomaly_feature_set": ANOMALY_FEATURES,
    }
    (REPORTS_DIR / "eda_summary.json").write_text(json.dumps(summary, indent=2))
    return summary
