import json
import logging
from dataclasses import dataclass, field
from pathlib import Path

import joblib
import pandas as pd

from ml.config import MODELS_DIR, PROCESSED_DIR, REPORTS_DIR

logger = logging.getLogger("ev_battery.model_store")
TASKS = ("SOH", "RUL")


def read_json(path: Path):
    return json.loads(path.read_text()) if path.is_file() else None


@dataclass
class ModelStore:
    registry: dict | None = None
    pipelines: dict = field(default_factory=dict)
    backgrounds: dict = field(default_factory=dict)
    anomaly_detector: object = None
    anomaly_reference: dict | None = None
    load_errors: list = field(default_factory=list)

    @property
    def available(self) -> bool:
        return self.registry is not None and all(task in self.pipelines for task in TASKS)

    @property
    def anomaly_available(self) -> bool:
        return self.anomaly_detector is not None and self.anomaly_reference is not None


def load_model_store(models_dir: Path = MODELS_DIR) -> ModelStore:
    store = ModelStore()
    store.registry = read_json(models_dir / "model_registry.json")
    if store.registry is None:
        store.load_errors.append("model_registry.json not found")
        return store
    for task in TASKS:
        model_path = models_dir / f"{task.lower()}_model.joblib"
        background_path = models_dir / f"{task.lower()}_background.csv"
        try:
            store.pipelines[task] = joblib.load(model_path)
            store.backgrounds[task] = pd.read_csv(background_path)
        except Exception as error:
            logger.error("Could not load %s model: %s", task, type(error).__name__)
            store.load_errors.append(f"{task} model could not be loaded")
    try:
        store.anomaly_detector = joblib.load(models_dir / "anomaly_detector.joblib")
        store.anomaly_reference = read_json(models_dir / "anomaly_reference.json")
    except Exception as error:
        logger.error("Could not load anomaly detector: %s", type(error).__name__)
        store.load_errors.append("anomaly detector could not be loaded")
    return store


def load_report(name: str, reports_dir: Path = REPORTS_DIR):
    return read_json(reports_dir / name)


def load_processed_json(name: str, processed_dir: Path = PROCESSED_DIR):
    return read_json(processed_dir / name)
