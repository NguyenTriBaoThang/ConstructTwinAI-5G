"""
Real Backend Computer Vision Inference Service (AI-M1 / AI-M2 v4)
=================================================================
Executes REAL pixel-level neural inference on uploaded images or live webcam frames:
  1. Tier 1 (Highest priority): Hot-detects local Ultralytics `.pt` weights in `ai/weights/`
     (e.g. SH17-trained YOLO11s / YOLOv8) -> multi-class PPE & machinery detection +
     spatial helmet/vest association.
  2. Tier 2 (Real ONNX Runtime Neural Network — default out-of-the-box!):
     Executes `.onnx` neural networks via **ONNX Runtime (`onnxruntime`)**:
       - Supports official Apache-2.0 **Megvii YOLOX-Nano** (`yolox_nano.onnx`,
         input `[1, 3, 416, 416]` BGR float32 pad=114, output `[1, 3549, 85]` with
         strides `[8, 16, 32]`, 80 COCO classes: person, truck, car, bus, etc.).
       - Also supports exported **YOLOv8 / YOLO11 / SH17** `.onnx` models (`[1, 4+C, N]`)
         and automatically enables PPE helmet/vest compliance checking when PPE/SH17
         weights are loaded (`ppe_weights_loaded: true`).
  3. Tier 3 (CPU fallback if no `.pt`/`.onnx` exists): OpenCV 4.x pretrained **HOG People
     Detector** on actual frame pixels.
  4. All tiers feed into `ByteTrackLite` (2-stage Kalman tracker) + polygon restricted-zone
     intrusion detection.

Ethics & Scientific Honesty:
  - Facial recognition is strictly DISABLED (`face_recognition_enabled: false`).
  - When COCO-80 `yolox_nano.onnx` or HOG is active, `ppe_weights_loaded` is explicitly
    `false` — helmet/vest compliance scores are NEVER fabricated!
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
_cached_ort_path: str | None = None
_cached_ort_sess = None
_cached_cv_onnx_path: str | None = None
_cached_cv_onnx_net = None


def _select_onnx_weight(weights_dir: Path) -> Path | None:
    if not weights_dir.exists():
        return None
    candidates = sorted(weights_dir.glob("*.onnx"))
    if not candidates:
        return None
    # Prefer custom SH17 / PPE ONNX models over generic COCO YOLOX if both exist
    for c in candidates:
        low = c.name.lower()
        if "sh17" in low or "ppe" in low or "safety" in low:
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


def _get_ort_session(weights_dir: Path):
    global _cached_ort_path, _cached_ort_sess
    target_path = _select_onnx_weight(weights_dir)
    if target_path is None:
        return None, None
    target = str(target_path)
    if target == _cached_ort_path and _cached_ort_sess is not None:
        return _cached_ort_sess, target_path.name
    try:
        import onnxruntime as ort  # type: ignore

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 4
        opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        sess = ort.InferenceSession(target, sess_options=opts, providers=["CPUExecutionProvider"])
        _cached_ort_sess = sess
        _cached_ort_path = target
        return sess, target_path.name
    except Exception:
        return None, None


def _get_cv_onnx_dnn(weights_dir: Path):
    global _cached_cv_onnx_path, _cached_cv_onnx_net
    target_path = _select_onnx_weight(weights_dir)
    if target_path is None:
        return None, None
    target = str(target_path)
    if target == _cached_cv_onnx_path and _cached_cv_onnx_net is not None:
        return _cached_cv_onnx_net, target_path.name
    try:
        import cv2  # type: ignore

        net = cv2.dnn.readNetFromONNX(target)
        _cached_cv_onnx_net = net
        _cached_cv_onnx_path = target
        return net, target_path.name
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
    """Pure NumPy Greedy Non-Maximum Suppression on [N, 4] xyxy boxes."""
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
    """
    Exact Megvii YOLOX grid decoder (strides [8, 16, 32], p6=False).
    Expects outputs shaped [N, 5 + C] where 0:2 are grid offsets, 2:4 log-scales,
    4 is objectness, and 5: are class probabilities.
    """
    strides = (8, 16, 32)
    grids = []
    expanded_strides = []
    for st in strides:
        gh = inp_size // st
        gw = inp_size // st
        xv, yv = np.meshgrid(np.arange(gw), np.arange(gh))
        grid = np.stack((xv, yv), axis=2).reshape(1, -1, 2)
        grids.append(grid)
        expanded_strides.append(np.full((1, grid.shape[1], 1), st, dtype=np.float32))
    grids_cat = np.concatenate(grids, axis=1)[0]
    strides_cat = np.concatenate(expanded_strides, axis=1)[0]

    preds = outputs.copy()
    preds[:, :2] = (preds[:, :2] + grids_cat) * strides_cat
    preds[:, 2:4] = np.exp(np.clip(preds[:, 2:4], -10.0, 10.0)) * strides_cat

    obj = preds[:, 4:5]
    cls_scores = preds[:, 5:] * obj
    cls_ids = np.argmax(cls_scores, axis=1)
    scores = cls_scores[np.arange(len(preds)), cls_ids]

    mask = scores >= conf_thresh
    if not np.any(mask):
        return []

    sel_boxes = preds[mask, :4]
    sel_scores = scores[mask]
    sel_cls = cls_ids[mask]

    # Convert cx, cy, w, h -> x1, y1, x2, y2 in original image coordinates
    xyxy = np.empty_like(sel_boxes)
    xyxy[:, 0] = np.clip((sel_boxes[:, 0] - sel_boxes[:, 2] * 0.5) / ratio, 0, img_w)
    xyxy[:, 1] = np.clip((sel_boxes[:, 1] - sel_boxes[:, 3] * 0.5) / ratio, 0, img_h)
    xyxy[:, 2] = np.clip((sel_boxes[:, 0] + sel_boxes[:, 2] * 0.5) / ratio, 0, img_w)
    xyxy[:, 3] = np.clip((sel_boxes[:, 1] + sel_boxes[:, 3] * 0.5) / ratio, 0, img_h)

    dets: list[Detection] = []
    # Class-aware NMS
    for cid in np.unique(sel_cls):
        c_idx = np.where(sel_cls == cid)[0]
        keep_local = _nms_xyxy(xyxy[c_idx], sel_scores[c_idx], iou_thresh=0.45)
        for k in keep_local:
            gi = c_idx[k]
            if is_coco and int(cid) < len(COCO_80_CLASSES):
                cname = COCO_80_CLASSES[int(cid)]
            else:
                cname = SH17_CLASSES.get(int(cid), f"class_{int(cid)}")
            b = xyxy[gi]
            dets.append(Detection(cname, float(sel_scores[gi]), (float(b[0]), float(b[1]), float(b[2]), float(b[3]))))
    return dets


def _run_ort_onnx(sess, onnx_name: str, rgb_arr: np.ndarray, conf_thresh: float) -> tuple[list[Detection], bool]:
    """
    Execute real ONNX Runtime neural inference on CPU.
    Auto-detects:
      - Megvii YOLOX (`yolox` in name OR output dim `[1, 3549, 85]` / `[1, 8400, 85]`)
      - Exported YOLOv8/YOLO11/SH17 ONNX (`[1, 4+C, N]`)
    Returns `(detections, ppe_weights_loaded)`.
    """
    import cv2  # type: ignore

    inp_meta = sess.get_inputs()[0]
    inp_name = inp_meta.name
    inp_shape = inp_meta.shape
    inp_size = int(inp_shape[2]) if len(inp_shape) >= 4 and isinstance(inp_shape[2], int) else 416
    h, w = rgb_arr.shape[:2]

    is_yolox = "yolox" in onnx_name.lower()
    is_ppe_model = any(k in onnx_name.lower() for k in ("sh17", "ppe", "safety"))

    if is_yolox:
        # Official YOLOX preprocessing: BGR float32 [0..255], top-left letterbox padded with 114.0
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
        dets = _decode_yolox_outputs(raw, h, w, inp_size, ratio, conf_thresh, is_coco=not is_ppe_model)
        return dets, is_ppe_model

    # Generic YOLOv8 / YOLO11 ONNX path ([1, 4+C, N], RGB [0..1])
    sz = int(inp_shape[2]) if len(inp_shape) >= 4 and isinstance(inp_shape[2], int) else 640
    resized = cv2.resize(rgb_arr, (sz, sz), interpolation=cv2.INTER_LINEAR)
    tensor = np.ascontiguousarray((resized.astype(np.float32) / 255.0).transpose(2, 0, 1)[None, ...])
    out = sess.run(None, {inp_name: tensor})[0]
    if out.ndim == 3:
        out = out[0]
    if out.shape[0] < out.shape[1]:
        out = out.T  # -> [N, 4+C]
    sx, sy = w / sz, h / sz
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
    keep = _nms_xyxy(xyxy, sel_scores, iou_thresh=0.45)
    dets: list[Detection] = []
    for k in keep:
        cid = int(sel_cls[k])
        cname = SH17_CLASSES.get(cid, f"class_{cid}") if is_ppe_model else (COCO_80_CLASSES[cid] if cid < len(COCO_80_CLASSES) else f"class_{cid}")
        b = xyxy[k]
        dets.append(Detection(cname, float(sel_scores[k]), (float(b[0]), float(b[1]), float(b[2]), float(b[3]))))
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
    elif selected_onnx is not None:
        active = f"opencv-dnn-onnx:{selected_onnx.name}"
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
        # Tier 2: Real ONNX Runtime neural CNN (YOLOX-Nano Apache-2.0 or custom SH17/YOLO11 .onnx)
        ort_sess, onnx_name = _get_ort_session(wdir)
        if ort_sess is not None and onnx_name is not None:
            import onnxruntime as ort  # type: ignore

            detections, ppe_weights_loaded = _run_ort_onnx(ort_sess, onnx_name, arr, conf_threshold)
            backend = f"onnxruntime:{onnx_name} (ORT {ort.__version__} CPU)"
        else:
            # Tier 3: Real OpenCV 4.x HOG People Detector fallback on actual frame pixels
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
            "Real helmet/vest PPE detector weights active."
            if ppe_weights_loaded
            else (
                "Real ONNX Runtime YOLOX-Nano (Apache-2.0, COCO-80) localized persons & vehicles/objects on real pixels; "
                "place trained SH17 *_sh17.onnx or *.pt in ai/weights/ for helmet/vest classification. Zero fabricated PPE scores."
                if backend.startswith("onnxruntime:")
                else "OpenCV HOG localized real persons only; run ai/weights/download_open_models.py for YOLOX-Nano ONNX or drop SH17 *.pt for PPE."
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
