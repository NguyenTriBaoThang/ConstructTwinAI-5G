"""
Reproducible Open-Source Neural Network Weight Downloader for ConstructTwinAI-5G
================================================================================
Downloads legally licensed Apache-2.0 open-source ONNX object detection weights
directly into `ai/weights/` (which is gitignored so large binaries are never
bloated into git history).

Model: Megvii YOLOX-Nano (`yolox_nano.onnx`, ~3.6 MB)
  - Repository: https://github.com/Megvii-BaseDetection/YOLOX
  - License   : Apache License 2.0
  - Paper     : Ge et al. (2021), arXiv:2107.08430; paired with ByteTrack (ECCV 2022)
  - Classes   : 80 COCO classes (person, car, truck, bus, backpack, chair, cell phone, ...)
  - Runtime   : ONNX Runtime CPU (~35-65 ms/frame) or OpenCV DNN

Usage:
  python ai/weights/download_open_models.py
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
import urllib.request

WEIGHTS_DIR = Path(__file__).resolve().parent
MODEL_URL = "https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_nano.onnx"
OUT_FILE = WEIGHTS_DIR / "yolox_nano.onnx"
META_FILE = WEIGHTS_DIR / "yolox_nano.meta.json"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)
    if OUT_FILE.exists() and OUT_FILE.stat().st_size > 1_000_000:
        print(f"[OK] Already present: {OUT_FILE} ({OUT_FILE.stat().st_size / 1e6:.2f} MB)")
    else:
        print(f"Downloading official Apache-2.0 YOLOX-Nano ONNX from:\n  {MODEL_URL}")
        req = urllib.request.Request(MODEL_URL, headers={"User-Agent": "ConstructTwinAI-5G/1.4"})
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = resp.read()
        OUT_FILE.write_bytes(data)
        print(f"[OK] Downloaded {len(data) / 1e6:.2f} MB -> {OUT_FILE}")

    digest = sha256_file(OUT_FILE)
    meta = {
        "model": "YOLOX-Nano",
        "file": OUT_FILE.name,
        "source_url": MODEL_URL,
        "license": "Apache-2.0 (Megvii-BaseDetection/YOLOX)",
        "input_size": [416, 416],
        "dataset": "COCO 80 classes (person, car, truck, bus, etc. — NOT fine-tuned for hard hats/vests)",
        "bytes": OUT_FILE.stat().st_size,
        "sha256": digest,
        "downloaded_at": datetime.now(timezone.utc).isoformat(),
    }
    META_FILE.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"SHA-256: {digest}")


if __name__ == "__main__":
    main()
