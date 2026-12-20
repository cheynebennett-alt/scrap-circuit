#!/usr/bin/env python3
"""Use pinned, verified Gradle if a local Gradle installation is unavailable."""
import hashlib
from pathlib import Path
import os
import platform
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

VERSION = "8.13"
# Published at https://gradle.org/release-checksums/
SHA256 = "20f1b1176237254a6fc204d8434196fa11a4cfb387567519c61556e8710aed78"
ROOT = Path(__file__).resolve().parent
CACHE = ROOT / ".gradle" / "bootstrap"
INSTALL = CACHE / f"gradle-{VERSION}"
WINDOWS = platform.system() == "Windows"
GRADLE = INSTALL / "bin" / ("gradle.bat" if WINDOWS else "gradle")


def bootstrap():
    CACHE.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=CACHE) as directory:
        bundle = Path(directory) / "gradle.zip"
        url = f"https://services.gradle.org/distributions/gradle-{VERSION}-bin.zip"
        print(f"Downloading Gradle {VERSION} from {url}", flush=True)
        sha = hashlib.sha256()
        with urllib.request.urlopen(url, timeout=90) as source, bundle.open("wb") as output:
            while True:
                chunk = source.read(1024 * 1024)
                if not chunk:
                    break
                sha.update(chunk)
                output.write(chunk)
        if sha.hexdigest() != SHA256:
            raise SystemExit("Gradle checksum mismatch. The download was discarded.")
        with zipfile.ZipFile(bundle) as archive:
            archive.extractall(directory)
        shutil.move(str(Path(directory) / INSTALL.name), INSTALL)
        if not WINDOWS:
            GRADLE.chmod(0o755)


if __name__ == "__main__":
    if not GRADLE.is_file():
        bootstrap()
    tasks = sys.argv[1:] or [":app:lint", ":app:assembleDebug", ":app:bundleRelease"]
    sys.exit(subprocess.call([str(GRADLE), "--no-daemon", *tasks], cwd=ROOT))
