"""
Reproducible Training & ONNX Export Script for AI-M1 Construction Safety Detector
==================================================================================
Supports Ultralytics YOLO11s, YOLOv8n, and RT-DETR-L on SH17 (arXiv:2407.04590)
or consent-based Vietnamese construction site datasets.

Anti-Leakage Protocol:
  - Splits strictly by `site_id` / `camera_sequence` (NEVER random adjacent video frames).
  - Exports trained checkpoint to `.onnx` inside `ai/weights/` where the FastAPI backend
    (`services/api/app/services/cv_detector.py`) hot-reloads it automatically via OpenCV DNN!

Usage (after installing services/api/requirements-ai.txt):
  python ai/training/train_sh17_detector.py --data ai/datasets/sh17/data.yaml --model yolo11s.pt --epochs 50 --seed 42
"""
from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WEIGHTS_DIR = ROOT / "ai" / "weights"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description="Train YOLO11 / RT-DETR on SH17 & export ONNX")
    parser.add_argument("--data", required=True, help="Path to YOLO data.yaml (site/sequence split)")
    parser.add_argument("--model", default="yolo11s.pt", help="yolo11s.pt | yolov8n.pt | rtdetr-l.pt")
    parser.add_argument("--epochs", type=int, default=50)
    parser.add_argument("--imgsz", type=int, default=640)
    parser.add_argument("--batch", type=int, default=16)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--device", default="cpu", help="cpu or 0 for CUDA GPU")
    args = parser.parse_args()

    try:
        from ultralytics import RTDETR, YOLO  # type: ignore
    except ImportError as exc:
        raise SystemExit(
            "Ultralytics not installed. Run: pip install -r services/api/requirements-ai.txt"
        ) from exc

    data_path = Path(args.data)
    if not data_path.exists():
        raise SystemExit(f"Dataset YAML not found: {data_path}")

    is_rtdetr = "rtdetr" in args.model.lower()
    model = RTDETR(args.model) if is_rtdetr else YOLO(args.model)

    results = model.train(
        data=str(data_path),
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        seed=args.seed,
        device=args.device,
        deterministic=True,
        patience=15,
        project=str(ROOT / "ai" / "evaluation" / "runs"),
        name=f"{Path(args.model).stem}_seed{args.seed}",
    )

    best_pt = Path(results.save_dir) / "weights" / "best.pt"
    WEIGHTS_DIR.mkdir(parents=True, exist_ok=True)
    if best_pt.exists():
        best_model = RTDETR(str(best_pt)) if is_rtdetr else YOLO(str(best_pt))
        exported_onnx = Path(best_model.export(format="onnx", imgsz=args.imgsz, simplify=True))
        target_onnx = WEIGHTS_DIR / f"{Path(args.model).stem}_sh17_seed{args.seed}.onnx"
        target_onnx.write_bytes(exported_onnx.read_bytes())

        manifest = {
            "model_base": args.model,
            "data_yaml": str(data_path),
            "seed": args.seed,
            "epochs": args.epochs,
            "imgsz": args.imgsz,
            "exported_onnx": target_onnx.name,
            "sha256": sha256_file(target_onnx),
            "trained_at": datetime.now(timezone.utc).isoformat(),
            "metrics_notice": "Record verified validation mAP@50 & mAP@50:95 from results.csv only.",
        }
        (ROOT / "ai" / "model-cards" / f"{target_onnx.stem}.json").write_text(
            json.dumps(manifest, indent=2), encoding="utf-8"
        )
        print(f"[OK] Exported hot-loadable ONNX weights to: {target_onnx}")


if __name__ == "__main__":
    main()
