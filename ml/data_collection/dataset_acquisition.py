import hashlib
import io
import logging
import urllib.request
import zipfile
from pathlib import Path

from ml.config import BATTERY_IDS, RAW_NASA_DIR
from ml.data_collection import dataset_sources as sources

logger = logging.getLogger(__name__)
DOWNLOAD_TIMEOUT_SECONDS = 180


def sha256_of_file(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def missing_battery_files(target_dir: Path = RAW_NASA_DIR) -> list[str]:
    return [b for b in BATTERY_IDS if not (target_dir / f"{b}.mat").is_file()]


def download_bytes(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "ev-battery-intelligence/1.0"})
    with urllib.request.urlopen(request, timeout=DOWNLOAD_TIMEOUT_SECONDS) as response:
        return response.read()


def extract_batteries_from_archive(archive_bytes: bytes, target_dir: Path) -> list[str]:
    extracted = []
    with zipfile.ZipFile(io.BytesIO(archive_bytes)) as archive:
        for member in archive.namelist():
            stem = Path(member).stem
            if stem in BATTERY_IDS and member.lower().endswith(".mat"):
                (target_dir / f"{stem}.mat").write_bytes(archive.read(member))
                extracted.append(stem)
    return extracted


def try_official_archive(target_dir: Path) -> bool:
    for url in sources.OFFICIAL_NASA_ARCHIVE_URLS:
        try:
            extracted = extract_batteries_from_archive(download_bytes(url), target_dir)
        except Exception as error:
            logger.warning("Official archive %s unavailable: %s", url, type(error).__name__)
            continue
        if set(extracted) >= set(BATTERY_IDS):
            logger.info("Acquired batteries from official archive %s", url)
            return True
    return False


def try_pinned_mirror(target_dir: Path) -> bool:
    for battery in missing_battery_files(target_dir):
        url = f"{sources.MIRROR_BASE_URL}/{battery}.mat"
        try:
            payload = download_bytes(url)
        except Exception as error:
            logger.warning("Mirror download failed for %s: %s", battery, type(error).__name__)
            return False
        if hashlib.sha256(payload).hexdigest() != sources.MIRROR_SHA256[battery]:
            logger.error("Checksum mismatch for %s from mirror", battery)
            return False
        (target_dir / f"{battery}.mat").write_bytes(payload)
    return not missing_battery_files(target_dir)


def acquire_nasa_dataset(target_dir: Path = RAW_NASA_DIR) -> dict:
    target_dir.mkdir(parents=True, exist_ok=True)
    if not missing_battery_files(target_dir):
        return {"status": "already_present", "source": "local"}
    if try_official_archive(target_dir) and not missing_battery_files(target_dir):
        return {"status": "downloaded", "source": "official_nasa_archive"}
    if try_pinned_mirror(target_dir):
        return {"status": "downloaded", "source": "github_mirror_checksum_verified"}
    return {
        "status": "manual_download_required",
        "missing": missing_battery_files(target_dir),
        "instructions": f"Download '5. Battery Data Set' from {sources.OFFICIAL_NASA_PAGE} and place "
        f"{', '.join(b + '.mat' for b in BATTERY_IDS)} inside {target_dir}",
    }


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    print(acquire_nasa_dataset())
