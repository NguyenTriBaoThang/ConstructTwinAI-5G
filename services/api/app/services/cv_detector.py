"""
Real Backend Computer Vision Inference Service (AI-M1 / AI-M2 v3)
=================================================================
Executes REAL pixel-level inference on uploaded images or live webcam frames:
  1. Hot-detects local Ultralytics `.pt` weights inside `ai/weights/` (YOLO11s / YOLOv8 / RT-DETR)
     -> genuine multi-class PPE & machinery detection + spatial helmet/vest association.
  2. Hot-detects local `.onnx` YOLO/RT-DETR models inside `ai/weights/` via OpenCV 4.x DNN
     (zero PyTorch dependency required!).
  3. Out-of-the-box CPU fallback: OpenCV 4.x pretrained **HOG People Detector** on actual frame
     pixels + `ByteTrackLite` 2-stage Kalman tracker + polygon restricted-zone intrusion.
     Explicitly reports `"ppe_weights_loaded": false` so helmet/vest scores are NEVER fabricated!

Ethics & Honesty:
  - Facial recognition is strictly DISABLED.
  - Real detections are tagged `data_source: "REAL_CV"`.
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

from safety_ppe_pipeline import ByteTrackLite, Detection, SH17_CLASSES, evaluate_ppe_compliance, point_in_polygon  # noqa: E402

_tracker_registry: dict[str, ByteTrackLite] = {}
_hog_instance = None
_cached_yolo_path: str | None = None
_cached_yolo_model = None
_cached_onnx_path: str | None = None
_cached_onnx_net = None


def _get_yolo(weights_dir: Path):
    global _cached_yolo_path, _cached_yolo_model
    candidates = sorted(weights_dir.glob("*.pt")) if weights_dir.exists() else []
    if not candidates:
        return None
    target = str(candidates[0])
    if target == _cached_yolo_path and _cached_yolo_model is not None:
        return _cached_yolo_model
    try:
        from ultralytics import YOLO  # type: ignore

        _cached_yolo_model = YOLO(target)
        _cached_yolo_path = target
        return _cached_yolo_model
    except Exception:
        return None


def _get_onnx_dnn(weights_dir: Path):
    global _cached_onnx_path, _cached_onnx_net
    candidates = sorted(weights_dir.glob("*.onnx")) if weights_dir.exists() else []
    if not candidates:
        return None, None
    target = str(candidates[0])
    if target == _cached_onnx_path and _cached_onnx_net is not None:
        return _cached_onnx_net, Path(target).name
    try:
        import cv2  # type: ignore

        net = cv2.dnn.readNetFromONNX(target)
        _cached_onnx_net = net
        _cached_onnx_path = target
        return net, Path(target).name
    except Exception:
        return None, None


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


def _run_onnx_yolo(net, rgb_arr: np.ndarray, conf_thresh: float) -> list[Detection]:
    """Generic YOLOv8/YOLO11 ONNX output decoder [1, 4+C, N] via OpenCV DNN."""
    import cv2  # type: ignore

    h, w = rgb_arr.shape[:2]
    inp_size = 640
    blob = cv2.dnn.blobFromImage(rgb_arr, 1.0 / 255.0, (inp_size, inp_size), swapRB=False, crop=False)
    net.setInput(blob)
    out = net.forward()
    if out.ndim == 3:
        out = out[0]
    if out.shape[0] < out.shape[1]:
        out = out.T  # -> [N, 4+C]
    boxes_xywh: list[list[int]] = []
    confs: list[float] = []
    cls_ids: list[int] = []
    sx, sy = w / inp_size, h / inp_size
    for row in out:
        scores = row[4:]
        if len(scores) == 0:
            continue
        cid = int(np.argmax(scores))
        sc = float(scores[cid])
        if sc < conf_thresh:
            continue
        cx, cy, bw, bh = row[0] * sx, row[1] * sy, row[2] * sx, row[3] * sy
        boxes_xywh.append([int(cx - bw / 2), int(cy - bh / 2), int(bw), int(bh)])
        confs.append(sc)
        cls_ids.append(cid)

    if not boxes_xywh:
        return []
    keep = cv2.dnn.NMSBoxes(boxes_xywh, confs, conf_thresh, 0.45)
    dets: list[Detection] = []
    for idx in (keep.flatten().tolist() if len(keep) else []):
        x, y, bw, bh = boxes_xywh[idx]
        cname = SH17_CLASSES.get(cls_ids[idx], f"class_{cls_ids[idx]}")
        dets.append(Detection(cname, confs[idx], (float(max(0, x)), float(max(0, y)), float(min(w, x + bw)), float(min(h, y + bh)))))
    return dets


def get_cv_runtime_status(weights_dir: Path | None = None) -> dict[str, Any]:
    wdir = weights_dir or (ROOT / "ai" / "weights")
    pts = [p.name for p in sorted(wdir.glob("*.pt"))] if wdir.exists() else []
    onnxs = [p.name for p in sorted(wdir.glob("*.onnx"))] if wdir.exists() else []
    hog_ok = _get_hog() is not None
    return {
        "weights_dir": str(wdir),
        "pt_weights": pts,
        "onnx_weights": onnxs,
        "hog_fallback_ready": hog_ok,
        "active_tier": (
            f"ultralytics:{pts[0]}" if pts else (f"opencv-dnn-onnx:{onnxs[0]}" if onnxs else ("opencv-hog-person-detector" if hog_ok else "unavailable"))
        ),
        "face_recognition_enabled": False,
    }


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
    max_side = 960
    scale = min(1.0, max_side / max(orig_w, orig_h))
    img = pil_img.resize((max(64, int(orig_w * scale)), max(64, int(orig_h * scale)))) if scale < 1.0 else pil_img
    w, h = img.size
    arr = np.asarray(img, dtype=np.uint8)

    detections: list[Detection] = []
    backend = "none"
    ppe_weights_loaded = False
    wdir = weights_dir or (ROOT / "ai" / "weights")

    # Tier 1: Hot-detected Ultralytics *.pt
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
        # Tier 2: Hot-detected OpenCV DNN *.onnx (YOLO11/YOLOv8/SH17)
        onnx_net, onnx_name = _get_onnx_dnn(wdir)
        if onnx_net is not None:
            backend = f"opencv-dnn-onnx:{onnx_name}"
            ppe_weights_loaded = True
            detections = _run_onnx_yolo(onnx_net, arr, conf_threshold)
        else:
            # Tier 3: Real OpenCV 4.x HOG People Detector on actual frame pixels
            hog = _get_hog()
            if hog is None:
                return {
                    "backend": "unavailable",
                    "error": "No weights found and OpenCV HOG is unavailable.",
                    "detections": [],
                    "ppe_evaluations": [],
                    "zone_intrusions": [],
                    "inference_ms": round((time.perf_counter() - t0) * 1000.0, 2),
                    "image_size": {"width": orig_w, "height": orig_h},
                    "data_source": "REAL_CV",
                }
            import cv2  # type: ignore

            backend = f"opencv-hog-person-detector (OpenCV {cv2.__version__} CPU)"
            bgr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
            rects, scores = hog.detectMultiScale(bgr, winStride=(6, 6), padding=(8, 8), scale=1.05)
            for idx, (rx, ry, rw, rh) in enumerate(rects):
                sc = float(scores[idx]) if idx < len(scores) else 0.0
                conf = float(np.clip(1.0 / (1.0 + np.exp(-max(-4.0, min(4.0, sc - 0.3)))), 0.15, 0.99))
                if conf >= conf_threshold * 0.8:
                    detections.append(Detection("person", conf, (float(rx), float(ry), float(rx + rw), float(ry + rh))))

    tracker = _tracker_registry.setdefault(camera_key, ByteTrackLite())
    person_dets = [d for d in detections if d.cls == "person"]
    other_dets = [d for d in detections if d.cls != "person"]
    tracked_persons = tracker.update(person_dets)
    all_dets = tracked_persons + other_dets

    ppe_evals = evaluate_ppe_compliance(all_dets) if ppe_weights_loaded else []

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
            "Real helmet/vest detector weights active."
            if ppe_weights_loaded
            else "OpenCV HOG localized real persons only; place trained SH17 *.pt or *.onnx in ai/weights/ for helmet/vest classification (hot-reloaded automatically). Zero fabricated PPE scores."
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
