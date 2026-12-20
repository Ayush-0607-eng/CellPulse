from pathlib import Path

from ml.config import RAW_SEVERSON_DIR
from ml.data_collection import dataset_sources as sources


def severson_status(directory: Path = RAW_SEVERSON_DIR) -> dict:
    present = [name for name in sources.SEVERSON_EXPECTED_FILES if (directory / name).is_file()]
    return {
        "name": "MIT/Stanford Severson Battery Lifetime Dataset",
        "portal": sources.SEVERSON_PORTAL,
        "expected_files": list(sources.SEVERSON_EXPECTED_FILES),
        "files_present": present,
        "acquired": len(present) == len(sources.SEVERSON_EXPECTED_FILES),
        "ingestion_implemented": False,
        "note": "Not downloadable from the build environment. Place the three batch .mat files in data/raw/severson. "
        "Ingestion and model training on this dataset are not implemented; reported results use NASA data only.",
    }
