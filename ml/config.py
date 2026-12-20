import os
from pathlib import Path

PROJECT_ROOT = Path(os.environ.get("PROJECT_ROOT", Path(__file__).resolve().parents[1]))
RAW_NASA_DIR = PROJECT_ROOT / "data" / "raw" / "nasa"
RAW_SEVERSON_DIR = PROJECT_ROOT / "data" / "raw" / "severson"
PROCESSED_DIR = PROJECT_ROOT / "data" / "processed"
MODELS_DIR = PROJECT_ROOT / "models"
REPORTS_DIR = PROJECT_ROOT / "reports"
FIGURES_DIR = REPORTS_DIR / "figures"

BATTERY_IDS = ("B0005", "B0006", "B0007", "B0018")
HOLDOUT_BATTERY = "B0007"
RANDOM_STATE = 42

END_OF_LIFE_SOH_PERCENT = 80.0
REFERENCE_CAPACITY_CYCLES = 3
ROLLING_WINDOW = 5
DEGRADATION_WINDOW = 5

SOH_FEATURES = [
    "cycle_number",
    "discharge_duration_s",
    "mean_voltage",
    "min_voltage",
    "voltage_std",
    "mean_current",
    "mean_temperature",
    "max_temperature",
    "temperature_rise",
    "charge_duration_s",
    "charge_mean_temperature",
    "charge_max_temperature",
]

RUL_FEATURES = [
    "cycle_number",
    "current_capacity_ah",
    "soh_percent",
    "previous_capacity_ah",
    "rolling_mean_capacity_ah",
    "degradation_rate_percent_per_cycle",
    "mean_temperature",
    "max_temperature",
    "discharge_duration_s",
]

ANOMALY_FEATURES = [
    "mean_voltage",
    "min_voltage",
    "voltage_std",
    "mean_temperature",
    "max_temperature",
    "temperature_rise",
    "discharge_duration_s",
    "charge_duration_s",
]

FEATURE_LABELS = {
    "cycle_number": "Discharge cycle number",
    "discharge_duration_s": "Discharge duration (s)",
    "mean_voltage": "Mean discharge voltage (V)",
    "min_voltage": "Minimum discharge voltage (V)",
    "voltage_std": "Discharge voltage std-dev (V)",
    "mean_current": "Mean discharge current (A)",
    "mean_temperature": "Mean discharge temperature (°C)",
    "max_temperature": "Max discharge temperature (°C)",
    "temperature_rise": "Temperature rise during discharge (°C)",
    "charge_duration_s": "Preceding charge duration (s)",
    "charge_mean_temperature": "Mean charge temperature (°C)",
    "charge_max_temperature": "Max charge temperature (°C)",
    "current_capacity_ah": "Current capacity (Ah)",
    "soh_percent": "Current SOH (%)",
    "previous_capacity_ah": "Previous-cycle capacity (Ah)",
    "rolling_mean_capacity_ah": "Rolling mean capacity (Ah)",
    "degradation_rate_percent_per_cycle": "Degradation rate (SOH %/cycle)",
}
