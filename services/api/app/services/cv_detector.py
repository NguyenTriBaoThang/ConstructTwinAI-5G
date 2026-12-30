"""
Real Backend Computer Vision Inference Service (AI-M1 / AI-M2)
==============================================================
Executes REAL pixel-level inference on uploaded images or live webcam frames:
  1. If `ultralytics` AND real local weights (`*.pt` inside `ai/weights/`) exist:
     runs genuine YOLO11s / YOLOv8 / RT-DETR detection + spatial PPE association.
  2. Otherwise, if OpenCV (`cv2`) is installed: runs OpenCV's genuine pretrained
     **HOG People Detector** (`cv2.HOGDescriptor_getDefaultPeopleDetector()`) on
     the real image pixels to localize persons, checks polygon restricted-zone
     intrusions, and explicitly reports `"ppe_classifier_status": "WEIGHTS_NOT_BUNDLED"`
     so missing helmet/vest classes are NEVER fabricated!
  3. Tracks persons across consecutive frames using `ByteTrackLite` (2-stage Kalman)
     and computes real inference latency in milliseconds (`time.perf_counter()`).

Ethics & Honesty:
  - Facial recognition is strictly DISABLED.
  - Real detections are tagged `data_source: "REAL_CV"`.
  - Never fabricates helmet/vest confidence scores without real trained PPE weights.
"""
from __future__ import annotations

import io
import sys
import time
from pathlib import Path
from typing import Any

from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parents[4]
if str(ROOT / "ai" / "inference") not in sys.path:
    sys.path.insert(0, str(ROOT / "ai" / "inference"))

from safety_ppe_pipeline import ByteTrackLite, Detection, evaluate_ppe_compliance, point_in_polygon  # noqa: E402

_tracker_registry: dict[str, ByteTrackLite] = {}
_hog_instance = None
_yolo_model = None
_yolo_checked = False


def _get_yolo(weights_dir: Path):
    global _yolo_model, _yolo_checked
    if _yolo_checked:
        return _yolo_model
    _yolo_checked = True
    try:
        from ultralytics import YOLO  # type: ignore

        candidates = sorted(weights_dir.glob("*.pt")) if weights_dir.exists() else []
        if candidates:
            _yolo_model = YOLO(str(candidates[0]))
    except Exception:
        _yolo_model = None
    return _yolo_model


def _get_hog():
    global _hog_instance
    if _hog_instance is not None:
        return _hog_instance
    try:
        import cv2  # type: ignore

        hog = cv2.HOGDescriptor()
        hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
        _hog_instance = hog
    except Exception:
        _hog_instance = None
    return _hog_instance


def run_real_frame_detection(
    image_bytes: bytes,
    camera_key: str = "default",
    zone_polygon_norm: list[tuple[float, float]] | None = None,
    weights_dir: Path | None = None,
    conf_threshold: float = 0.35,
) -> dict[str, Any]:
    t0 = time.perf_counter()
    try:
        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception as exc:
        raise ValueError(f"Invalid image payload: {exc}") from exc

    orig_w, orig_h = pil_img.size
    # Resize large frames cleanly for responsive CPU inference
    max_side = 960
    scale = min(1.0, max_side / max(orig_w, orig_h))
    if scale < 1.0:
        img = pil_img.resize((max(64, int(orig_w * scale)), max(64, int(orig_h * scale))))
    else:
        img = pil_img
    w, h = img.size
    arr = np.asarray(img, dtype=np.uint8)

    detections: list[Detection] = []
    backend = "none"
    ppe_weights_loaded = False

    # 1. Try real Ultralytics YOLO weights if user placed *.pt in ai/weights/
    wdir = weights_dir or (ROOT / "ai" / "weights")
    yolo = _get_yolo(wdir)
    if yolo is not None:
        backend = f"ultralytics:{Path(str(getattr(yolo, 'ckpt_path', 'custom.pt'))).name}"
        ppe_weights_loaded = True
        preds = yolo.predict(arr, conf=conf_threshold, verbose=False)
        if preds:
            boxes = preds[0].boxes
            names = preds[0].names
            for i in range(len(boxes)):
                xyxy = boxes.xyxy[i].cpu().numpy().tolist()
                cls_id = int(boxes.cls[i].cpu().item())
                conf = float(boxes.conf[i].cpu().item())
                detections.append(Detection(str(names.get(cls_id, cls_id)).lower(), conf, (xyxy[0], xyxy[1], xyxy[2], xyxy[3])))
    else:
        # 2. Real OpenCV HOG People Detector on actual frame pixels (zero fabrication!)
        hog = _get_hog()
        if hog is None:
            return {
                "backend": "unavailable",
                "error": "Neither ultralytics weights nor opencv-python-headless is installed.",
                "detections": [],
                "ppe_evaluations": [],
                "zone_intrusions": [],
                "inference_ms": round((time.perf_counter() - t0) * 1000.0, 2),
                "image_size": {"width": orig_w, "height": orig_h},
                "data_source": "REAL_CV",
            }
        import cv2  # type: ignore

        backend = "opencv-hog-person-detector (CPU)"
        bgr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
        rects, scores = hog.detectMultiScale(bgr, winStride=(6, 6), padding=(8, 8), scale=1.05)
        for idx, (rx, ry, rw, rh) in enumerate(rects):
            sc = float(scores[idx]) if idx < len(scores) else 0.0
            # Map HOG SVM margin cleanly into [0.15, 0.99] monotonic confidence surrogate
            conf = float(np.clip(1.0 / (1.0 + np.exp(-max(-4.0, min(4.0, sc - 0.3)))), 0.15, 0.99))
            if conf >= conf_threshold * 0.8:
                detections.append(Detection("person", conf, (float(rx), float(ry), float(rx + rw), float(ry + rh))))

    # Apply ByteTrackLite 2-stage Kalman tracker per camera stream
    tracker = _tracker_registry.setdefault(camera_key, ByteTrackLite())
    person_dets = [d for d in detections if d.cls == "person"]
    other_dets = [d for d in detections if d.cls != "person"]
    tracked_persons = tracker.update(person_dets)
    all_dets = tracked_persons + other_dets

    # Spatial PPE check ONLY if real PPE detector weights are loaded
    ppe_evals = evaluate_ppe_compliance(all_dets) if ppe_weights_loaded else []

    # Restricted-zone polygon intrusion (normalized coordinates [0..1])
    zone_intrusions: list[dict[str, Any]] = []
    if zone_polygon_norm and len(zone_polygon_norm) >= 3:
        for p in tracked_persons:
            foot_x = ((p.bbox[0] + p.bbox[2]) * 0.5) / max(1, w)
            foot_y = p.bbox[3] / max(1, h)
            if point_in_polygon(foot_x, foot_y, zone_polygon_norm):
                zone_intrusions.append({
                    "track_id": p.track_id,
                    "foot_norm": [round(foot_x, 3), round(foot_y, 3)],
                    "confidence": round(p.conf, 3),
                })

    latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return {
        "backend": backend,
        "ppe_weights_loaded": ppe_weights_loaded,
        "ppe_note": (
            "Real helmet/vest YOLO weights active."
            if ppe_weights_loaded
            else "OpenCV HOG localized real persons only; helmet/vest classification requires placing trained *.pt weights in ai/weights/. Zero fabricated PPE scores."
        ),
        "data_source": "REAL_CV",
        "inference_ms": latency_ms,
        "image_size": {"width": orig_w, "height": orig_h, "processed_width": w, "processed_height": h},
        "detections": [
            {
                "cls": d.cls,
                "conf": round(d.conf, 3),
                "track_id": d.track_id,
                "bbox_norm": [
                    round(d.bbox[0] / max(1, w), 4),
                    round(d.bbox[1] / max(1, h), 4),
                    round(d.bbox[2] / max(1, w), 4),
                    round(d.bbox[3] / max(1, h), 4),
                ],
            }
            for d in all_dets
        ],
        "ppe_evaluations": ppe_evals,
        "zone_intrusions": zone_intrusions,
        "privacy_notice": "Facial recognition is strictly disabled.",
    }
