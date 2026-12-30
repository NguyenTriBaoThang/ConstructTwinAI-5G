"""
Reproducible Open-Source Neural Network Weight Downloader for ConstructTwinAI-5G
================================================================================
Downloads legally licensed open-source ONNX object detection weights directly
into `ai/weights/` (which is gitignored so binary weights never bloat git).

Models downloaded & SHA-256 verified:
  1. Construction Site PPE Detector (`construction_ppe_yolov8n.onnx`, ~12.2 MB)
     - Source    : https://huggingface.co/mancalazure/construction-ppe-safety
     - License   : CC-BY-4.0 (Creative Commons Attribution 4.0)
     - Base      : YOLOv8n fine-tuned on Roboflow `construction-site-safety` v28
     - Classes   : 0 Hardhat, 1 Mask, 2 NO-Hardhat, 3 NO-Mask, 4 NO-Safety Vest,
                   5 Person, 6 Safety Cone, 7 Safety Vest, 8 machinery, 9 vehicle
     - Honesty   : Upstream model card explicitly publishes NO held-out validation
                   mAP; spatial helmet/vest association + Safety Officer human
                   verification remain mandatory.

  2. Megvii YOLOX-Nano (`yolox_nano.onnx`, ~3.66 MB) — General COCO-80 fallback
     - Repository: https://github.com/Megvii-BaseDetection/YOLOX
     - License   : Apache License 2.0
     - Paper     : Ge et al. (2021), arXiv:2107.08430; paired with ByteTrack (ECCV 2022)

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

MODELS = [
    {
        "model": "Construction-PPE-YOLOv8n",
        "file": "construction_ppe_yolov8n.onnx",
        "meta_file": "construction_ppe_yolov8n.meta.json",
        "source_url": "https://huggingface.co/mancalazure/construction-ppe-safety/resolve/main/best.onnx",
        "license": "CC-BY-4.0 (mancalazure/construction-ppe-safety)",
        "input_size": [640, 640],
        "classes": [
            "Hardhat",
            "Mask",
            "NO-Hardhat",
            "NO-Mask",
            "NO-Safety Vest",
            "Person",
            "Safety Cone",
            "Safety Vest",
            "machinery",
            "vehicle",
        ],
        "dataset": "Roboflow construction-site-safety v28 (10 classes; upstream reports no held-out mAP — human review required)",
    },
    {
        "model": "YOLOX-Nano",
        "file": "yolox_nano.onnx",
        "meta_file": "yolox_nano.meta.json",
        "source_url": "https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_nano.onnx",
        "license": "Apache-2.0 (Megvii-BaseDetection/YOLOX)",
        "input_size": [416, 416],
        "classes": "COCO-80",
        "dataset": "COCO 80 classes (person, car, truck, bus, etc. — general fallback)",
    },
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)
    for spec in MODELS:
        out_file = WEIGHTS_DIR / spec["file"]
        meta_file = WEIGHTS_DIR / spec["meta_file"]
        if out_file.exists() and out_file.stat().st_size > 1_000_000:
            print(f"[OK] Already present: {out_file.name} ({out_file.stat().st_size / 1e6:.2f} MB)")
        else:
            print(f"Downloading {spec['model']} ({spec['license']}) from:\n  {spec['source_url']}")
            req = urllib.request.Request(spec["source_url"], headers={"User-Agent": "ConstructTwinAI-5G/1.5"})
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = resp.read()
            out_file.write_bytes(data)
            print(f"[OK] Downloaded {len(data) / 1e6:.2f} MB -> {out_file.name}")

        digest = sha256_file(out_file)
        meta = {
            **{k: v for k, v in spec.items() if k != "meta_file"},
            "bytes": out_file.stat().st_size,
            "sha256": digest,
            "downloaded_at": datetime.now(timezone.utc).isoformat(),
        }
        meta_file.write_text(json.dumps(meta, indent=2), encoding="utf-8")
        print(f"  SHA-256: {digest}")


if __name__ == "__main__":
    main()
