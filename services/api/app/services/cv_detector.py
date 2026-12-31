"""
Real Backend Computer Vision Inference Service (AI-M1 / AI-M2 v5)
=================================================================
Executes REAL pixel-level neural inference on uploaded images or live webcam frames:
  1. Tier 1: Hot-detects local Ultralytics `.pt` weights in `ai/weights/`.
  2. Tier 2 (Real ONNX Runtime Neural Networks — out-of-the-box CPU!):
       - Priority A: **`construction_ppe_yolov8n.onnx`** (`CC-BY-4.0`, `mancalazure/construction-ppe-safety`)
         YOLOv8n `[1, 3, 640, 640]` -> `[1, 14, 8400]` fine-tuned on Roboflow construction-site-safety v28:
         10 classes (`helmet`, `mask`, `no_helmet`, `no_mask`, `no_vest`, `person`,
         `safety_cone`, `safety_vest`, `machinery`, `vehicle`) + spatial helmet/vest
         compliance association (`ppe_weights_loaded: true`)!
       - Priority B: **`yolox_nano.onnx`** (`Apache-2.0`, Megvii YOLOX-Nano)
         `[1, 3, 416, 416]` -> `[1, 3549, 85]` (80 COCO classes, `ppe_weights_loaded: false`).
       - Also supports custom exported SH17 `*_sh17.onnx` models (`17 classes`).
  3. Tier 3: OpenCV 4.x pretrained **HOG People Detector** fallback if no weights exist.
  4. All tiers feed `ByteTrackLite` (2-stage Kalman tracker) + polygon restricted-zone intrusion.

Ethics & Scientific Honesty:
  - Facial recognition is strictly DISABLED (`face_recognition_enabled: false`).
  - Upstream `mancalazure/construction-ppe-safety` explicitly publishes no held-out mAP;
    every missing-PPE alert requires Safety Officer human verification.
  - All real pixel detections are tagged `data_source: "REAL_CV"`.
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

# Authoritative class order from mancalazure/construction-ppe-safety (`data.yaml`, CC-BY-4.0)
# Normalized to canonical ConstructTwinAI class tokens for spatial PPE association
PPE_10_CLASSES: tuple[str, ...] = (
    "helmet",       # 0: Hardhat
    "mask",         # 1: Mask
    "no_helmet",    # 2: NO-Hardhat (advisory; spatial overlap on Hardhat is primary)
    "no_mask",      # 3: NO-Mask
    "no_vest",      # 4: NO-Safety Vest (advisory; spatial overlap on Safety Vest is primary)
    "person",       # 5: Person
    "safety_cone",  # 6: Safety Cone
    "safety_vest",  # 7: Safety Vest
    "machinery",    # 8: machinery
    "vehicle",      # 9: vehicle
)

COCO_80_CLASSES: tuple[str, ...] = (
    "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck", "boat",
    "traffic light", "fire hydrant", "stop sign", "parking meter", "bench", "bird", "cat",
    "dog", "horse", "sheep", "cow", "elephant", "bear", "zebra", "giraffe", "backpack",
    "umbrella", "handbag", "tie", "suitcase", "frisbee", "skis", "snowboard", "sports ball",
    "kite", "baseball bat", "baseball glove", "skateboard", "surfboard", "tennis racket",
    "bottle", "wine glass", "cup", "fork", "knife", "spoon", "bowl", "banana", "apple",
    "sandwich", "orange", "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair",
    "couch", "potted plant", "bed", "dining table", "toilet", "tv", "laptop", "mouse",
    "remote", "keyboard", "cell phone", "microwave", "oven", "toaster", "sink",
    "refrigerator", "book", "clock", "vase", "scissors", "teddy bear", "hair drier",
    "toothbrush",
)

_tracker_registry: dict[str, ByteTrackLite] = {}
_hog_instance = None
_cached_yolo_path: str | None = None
_cached_yolo_model = None
_ort_session_cache: dict[str, Any] = {}


def _select_onnx_weight(weights_dir: Path, preferred: str = "auto") -> Path | None:
    if not weights_dir.exists():
        return None
    candidates = sorted(weights_dir.glob("*.onnx"))
    if not candidates:
        return None
    if preferred == "yolox_onnx":
        for c in candidates:
            if "yolox" in c.name.lower():
                return c
    if preferred == "ppe_onnx":
        for c in candidates:
            if any(k in c.name.lower() for k in ("sh17", "ppe", "safety")):
                return c
    # Default auto priority: Construction PPE / SH17 fine-tuned ONNX models first
    for c in candidates:
        low = c.name.lower()
        if any(k in low for k in ("sh17", "ppe", "safety")):
            return c
    return candidates[0]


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


def _get_ort_session(weights_dir: Path, preferred: str = "auto"):
    target_path = _select_onnx_weight(weights_dir, preferred=preferred)
    if target_path is None:
        return None, None
    target = str(target_path)
    if target in _ort_session_cache:
        return _ort_session_cache[target], target_path.name
    try:
        import onnxruntime as ort  # type: ignore

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 4
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        sess = ort.InferenceSession(target, sess_options=opts, providers=["CPUExecutionProvider"])
        _ort_session_cache[target] = sess
        return sess, target_path.name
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


def _nms_xyxy(boxes: np.ndarray, scores: np.ndarray, iou_thresh: float = 0.45) -> list[int]:
    if len(boxes) == 0:
        return []
    x1, y1, x2, y2 = boxes[:, 0], boxes[:, 1], boxes[:, 2], boxes[:, 3]
    areas = np.maximum(0.0, x2 - x1) * np.maximum(0.0, y2 - y1)
    order = scores.argsort()[::-1]
    keep: list[int] = []
    while order.size > 0:
        i = int(order[0])
        keep.append(i)
        if order.size == 1:
            break
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        inter = np.maximum(0.0, xx2 - xx1) * np.maximum(0.0, yy2 - yy1)
        iou = inter / (areas[i] + areas[order[1:]] - inter + 1e-6)
        order = order[1:][iou <= iou_thresh]
    return keep


def _decode_yolox_outputs(
    outputs: np.ndarray,
    img_h: int,
    img_w: int,
    inp_size: int,
    ratio: float,
    conf_thresh: float,
    is_coco: bool = True,
) -> list[Detection]:
    strides = (8, 16, 32)
    grids, expanded_strides = [], []
    for st in strides:
        gh, gw = inp_size // st, inp_size // st
        xv, yv = np.meshgrid(np.arange(gw), np.arange(gh))
        grid = np.stack((xv, yv), axis=2).reshape(1, -1, 2)
        grids.append(grid)
        expanded_strides.append(np.full((1, grid.shape[1], 1), st, dtype=np.float32))
    grids_cat = np.concatenate(grids, axis=1)[0]
    strides_cat = np.concatenate(expanded_strides, axis=1)[0]

    preds = outputs.copy()
    preds[:, :2] = (preds[:, :2] + grids_cat) * strides_cat
    preds[:, 2:4] = np.exp(np.clip(preds[:, 2:4], -10.0, 10.0)) * strides_cat

    cls_scores = preds[:, 5:] * preds[:, 4:5]
    cls_ids = np.argmax(cls_scores, axis=1)
    scores = cls_scores[np.arange(len(preds)), cls_ids]

    mask = scores >= conf_thresh
    if not np.any(mask):
        return []

    sel_boxes = preds[mask, :4]
    sel_scores = scores[mask]
    sel_cls = cls_ids[mask]

    xyxy = np.empty_like(sel_boxes)
    xyxy[:, 0] = np.clip((sel_boxes[:, 0] - sel_boxes[:, 2] * 0.5) / ratio, 0, img_w)
    xyxy[:, 1] = np.clip((sel_boxes[:, 1] - sel_boxes[:, 3] * 0.5) / ratio, 0, img_h)
    xyxy[:, 2] = np.clip((sel_boxes[:, 0] + sel_boxes[:, 2] * 0.5) / ratio, 0, img_w)
    xyxy[:, 3] = np.clip((sel_boxes[:, 1] + sel_boxes[:, 3] * 0.5) / ratio, 0, img_h)

    dets: list[Detection] = []
    for cid in np.unique(sel_cls):
        c_idx = np.where(sel_cls == cid)[0]
        for k in _nms_xyxy(xyxy[c_idx], sel_scores[c_idx], iou_thresh=0.45):
            gi = c_idx[k]
            cname = COCO_80_CLASSES[int(cid)] if (is_coco and int(cid) < len(COCO_80_CLASSES)) else SH17_CLASSES.get(int(cid), f"class_{int(cid)}")
            b = xyxy[gi]
            dets.append(Detection(cname, float(sel_scores[gi]), (float(b[0]), float(b[1]), float(b[2]), float(b[3]))))
    return dets


def _run_ort_onnx(sess, onnx_name: str, rgb_arr: np.ndarray, conf_thresh: float) -> tuple[list[Detection], bool]:
    """
    Execute real ONNX Runtime neural inference on CPU.
    Auto-detects:
      - Megvii YOLOX (`yolox` in name -> BGR [0..255] letterbox, grid decoding)
      - Ultralytics YOLOv8/YOLO11 PPE ONNX (`[1, 4+C, 8400]`, RGB [0..1] stretch/resize):
        * C=10 -> `PPE_10_CLASSES` (mancalazure/construction-ppe-safety, CC-BY-4.0)
        * C=17 -> `SH17_CLASSES`
        * C=80 -> `COCO_80_CLASSES`
    """
    import cv2  # type: ignore

    inp_meta = sess.get_inputs()[0]
    inp_name = inp_meta.name
    inp_shape = inp_meta.shape
    inp_size = int(inp_shape[2]) if len(inp_shape) >= 4 and isinstance(inp_shape[2], int) else 640
    h, w = rgb_arr.shape[:2]

    low = onnx_name.lower()
    is_yolox = "yolox" in low
    is_ppe_model = any(k in low for k in ("sh17", "ppe", "safety"))

    if is_yolox:
        bgr = cv2.cvtColor(rgb_arr, cv2.COLOR_RGB2BGR)
        ratio = min(inp_size / max(1, h), inp_size / max(1, w))
        new_w, new_h = max(1, int(w * ratio)), max(1, int(h * ratio))
        resized = cv2.resize(bgr, (new_w, new_h), interpolation=cv2.INTER_LINEAR)
        padded = np.full((inp_size, inp_size, 3), 114.0, dtype=np.float32)
        padded[:new_h, :new_w, :] = resized.astype(np.float32)
        tensor = np.ascontiguousarray(padded.transpose(2, 0, 1)[None, ...], dtype=np.float32)
        raw = sess.run(None, {inp_name: tensor})[0]
        if raw.ndim == 3:
            raw = raw[0]
        return _decode_yolox_outputs(raw, h, w, inp_size, ratio, conf_thresh, is_coco=not is_ppe_model), is_ppe_model

    # Ultralytics YOLOv8 / YOLO11 ONNX (`[1, 4+C, 8400]`, RGB [0..1], 640x640 stretch per model card)
    resized = cv2.resize(rgb_arr, (inp_size, inp_size), interpolation=cv2.INTER_LINEAR)
    tensor = np.ascontiguousarray((resized.astype(np.float32) / 255.0).transpose(2, 0, 1)[None, ...])
    out = sess.run(None, {inp_name: tensor})[0]
    if out.ndim == 3:
        out = out[0]
    if out.shape[0] < out.shape[1]:
        out = out.T  # -> [8400, 4+C]
    num_classes = out.shape[1] - 4
    sx, sy = w / inp_size, h / inp_size

    scores_all = out[:, 4:]
    cls_ids = np.argmax(scores_all, axis=1)
    scores = scores_all[np.arange(len(out)), cls_ids]
    mask = scores >= conf_thresh
    if not np.any(mask):
        return [], is_ppe_model

    sel = out[mask]
    sel_scores = scores[mask]
    sel_cls = cls_ids[mask]

    xyxy = np.empty((len(sel), 4), dtype=np.float32)
    xyxy[:, 0] = np.clip((sel[:, 0] - sel[:, 2] * 0.5) * sx, 0, w)
    xyxy[:, 1] = np.clip((sel[:, 1] - sel[:, 3] * 0.5) * sy, 0, h)
    xyxy[:, 2] = np.clip((sel[:, 0] + sel[:, 2] * 0.5) * sx, 0, w)
    xyxy[:, 3] = np.clip((sel[:, 1] + sel[:, 3] * 0.5) * sy, 0, h)

    dets: list[Detection] = []
    # Class-aware NMS
    for cid in np.unique(sel_cls):
        c_idx = np.where(sel_cls == cid)[0]
        for k in _nms_xyxy(xyxy[c_idx], sel_scores[c_idx], iou_thresh=0.45):
            gi = c_idx[k]
            ic = int(cid)
            if num_classes == 10 and is_ppe_model:
                cname = PPE_10_CLASSES[ic] if ic < len(PPE_10_CLASSES) else f"class_{ic}"
            elif num_classes == 17 and is_ppe_model:
                cname = SH17_CLASSES.get(ic, f"class_{ic}")
            else:
                cname = COCO_80_CLASSES[ic] if ic < len(COCO_80_CLASSES) else f"class_{ic}"
            b = xyxy[gi]
            dets.append(Detection(cname, float(sel_scores[gi]), (float(b[0]), float(b[1]), float(b[2]), float(b[3]))))
    return dets, is_ppe_model


def get_cv_runtime_status(weights_dir: Path | None = None) -> dict[str, Any]:
    wdir = weights_dir or (ROOT / "ai" / "weights")
    pts = [p.name for p in sorted(wdir.glob("*.pt"))] if wdir.exists() else []
    onnxs = [p.name for p in sorted(wdir.glob("*.onnx"))] if wdir.exists() else []
    selected_onnx = _select_onnx_weight(wdir)
    hog_ok = _get_hog() is not None

    ort_available = False
    try:
        import onnxruntime as _ort  # type: ignore

        ort_available = True
        ort_ver = _ort.__version__
    except Exception:
        ort_ver = None

    if pts:
        active = f"ultralytics:{pts[0]}"
        ppe_ready = True
    elif selected_onnx is not None and ort_available:
        active = f"onnxruntime:{selected_onnx.name} (ORT {ort_ver} CPU)"
        ppe_ready = any(k in selected_onnx.name.lower() for k in ("sh17", "ppe", "safety"))
    elif hog_ok:
        active = "opencv-hog-person-detector"
        ppe_ready = False
    else:
        active = "unavailable"
        ppe_ready = False

    return {
        "weights_dir": str(wdir),
        "pt_weights": pts,
        "onnx_weights": onnxs,
        "onnxruntime_available": ort_available,
        "onnxruntime_version": ort_ver,
        "hog_fallback_ready": hog_ok,
        "ppe_weights_loaded": ppe_ready,
        "active_tier": active,
        "face_recognition_enabled": False,
    }


def run_real_frame_detection(
    image_bytes: bytes,
    camera_key: str = "default",
    zone_polygon_norm: list[tuple[float, float]] | None = None,
    weights_dir: Path | None = None,
    conf_threshold: float = 0.30,
    preferred_backend: str = "auto",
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

    # Tier 1: Hot-detected Ultralytics *.pt (only in auto mode)
    yolo = _get_yolo(wdir) if preferred_backend == "auto" else None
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
        # Tier 2: Real ONNX Runtime neural CNN (Construction PPE YOLOv8n CC-BY-4.0 or YOLOX-Nano Apache-2.0)
        ort_sess, onnx_name = (None, None) if preferred_backend == "hog" else _get_ort_session(wdir, preferred=preferred_backend)
        if ort_sess is not None and onnx_name is not None:
            import onnxruntime as ort  # type: ignore

            detections, ppe_weights_loaded = _run_ort_onnx(ort_sess, onnx_name, arr, conf_threshold)
            backend = f"onnxruntime:{onnx_name} (ORT {ort.__version__} CPU)"
        else:
            # Tier 3: Real OpenCV 4.x HOG People Detector fallback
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

    # Spatial helmet/vest association (matching upstream model card's recommendation over raw NO-Hardhat)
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
            "Real Construction PPE YOLOv8n ONNX (CC-BY-4.0, mancalazure/construction-ppe-safety) active: spatial Hardhat & Safety Vest compliance + machinery/vehicle detection. Upstream publishes no held-out mAP; Safety Officer human verification mandatory."
            if ppe_weights_loaded
            else (
                "Real ONNX Runtime YOLOX-Nano (Apache-2.0, COCO-80) active; run ai/weights/download_open_models.py to install Construction PPE ONNX weights. Zero fabricated PPE scores."
                if backend.startswith("onnxruntime:")
                else "OpenCV HOG person detector fallback active."
            )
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


def benchmark_cv_backends(image_bytes: bytes, conf_threshold: float = 0.25) -> dict[str, Any]:
    """
    Run ALL locally available real CV backends back-to-back on the exact same uploaded
    image (pre-warming ONNX/HOG handles first so wall-clock times measure steady-state
    real inference latency fairly, zero synthetic timing).
    """
    wdir = ROOT / "ai" / "weights"
    _get_ort_session(wdir, preferred="ppe_onnx")
    _get_ort_session(wdir, preferred="yolox_onnx")
    _get_hog()
    rows: list[dict[str, Any]] = []
    for key, label in (
        ("ppe_onnx", "Construction-PPE YOLOv8n ONNX (CC-BY-4.0)"),
        ("yolox_onnx", "Megvii YOLOX-Nano ONNX (Apache-2.0)"),
        ("hog", "OpenCV 4.14 HOG People Detector (CPU)"),
    ):
        res = run_real_frame_detection(
            image_bytes,
            camera_key=f"bench-{key}",
            conf_threshold=conf_threshold,
            preferred_backend=key,
        )
        ms = max(0.1, float(res.get("inference_ms", 0.0)))
        rows.append({
            "key": key,
            "label": label,
            "backend": res.get("backend"),
            "ppe_capable": bool(res.get("ppe_weights_loaded")),
            "inference_ms": round(ms, 2),
            "fps": round(1000.0 / ms, 1),
            "detections_count": len(res.get("detections", [])),
            "detected_classes": sorted({d["cls"] for d in res.get("detections", [])}),
        })
    return {
        "data_source": "REAL_CV_BENCHMARK",
        "note": "Real steady-state CPU wall-clock timings measured on the submitted image frame (zero synthetic latency).",
        "results": rows,
    }
