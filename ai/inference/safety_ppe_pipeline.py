"""
AI-M1 & AI-M2: Construction Safety PPE Association, IoU Tracker & Zone Intrusion
=================================================================================
- AI-M1: Spatial association between `person` detections and `helmet` / `safety_vest`
         detections (does NOT rely on isolated object labels alone).
         Supports Ultralytics YOLO11s/YOLOv8n weights when installed and configured.
- AI-M2: ByteTrack-style greedy IoU multi-object tracker + polygon restricted-zone
         ray-casting detector.

Ethics & Accuracy Safeguards:
- Facial recognition and worker identity inference are DISABLED by default.
- Uncalibrated monocular images are NOT claimed to yield exact physical distances.
- High-risk alerts require human review by a Safety Officer.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass
class Detection:
    cls: str
    conf: float
    bbox: tuple[float, float, float, float]  # x1, y1, x2, y2 (normalized or px)
    track_id: int | None = None


def box_iou(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> float:
    x1 = max(a[0], b[0])
    y1 = max(a[1], b[1])
    x2 = min(a[2], b[2])
    y2 = min(a[3], b[3])
    inter = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    if inter <= 0.0:
        return 0.0
    area_a = max(0.0, a[2] - a[0]) * max(0.0, a[3] - a[1])
    area_b = max(0.0, b[2] - b[0]) * max(0.0, b[3] - b[1])
    return inter / max(area_a + area_b - inter, 1e-6)


def point_in_polygon(px: float, py: float, polygon: list[tuple[float, float]]) -> bool:
    """Ray-casting point-in-polygon check for restricted-zone intrusion."""
    inside = False
    n = len(polygon)
    if n < 3:
        return False
    j = n - 1
    for i in range(n):
        xi, yi = polygon[i]
        xj, yj = polygon[j]
        intersects = ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / ((yj - yi) or 1e-9) + xi)
        if intersects:
            inside = not inside
        j = i
    return inside


def evaluate_ppe_compliance(detections: list[Detection]) -> list[dict[str, Any]]:
    """
    Spatially associate helmets (head region: top 35% of person box) and vests
    (torso region: 20%-70% of person box) with each detected person.
    """
    persons = [d for d in detections if d.cls == "person"]
    helmets = [d for d in detections if d.cls == "helmet"]
    vests = [d for d in detections if d.cls == "safety_vest"]

    results: list[dict[str, Any]] = []
    for p in persons:
        x1, y1, x2, y2 = p.bbox
        h = max(1e-6, y2 - y1)
        head_box = (x1, y1, x2, y1 + 0.35 * h)
        torso_box = (x1, y1 + 0.20 * h, x2, y1 + 0.72 * h)

        has_helmet = any(box_iou(head_box, hm.bbox) > 0.08 or ((hm.bbox[0] + hm.bbox[2]) / 2 >= x1 and (hm.bbox[0] + hm.bbox[2]) / 2 <= x2 and y1 - 0.1 * h <= (hm.bbox[1] + hm.bbox[3]) / 2 <= y1 + 0.35 * h) for hm in helmets)
        has_vest = any(box_iou(torso_box, vs.bbox) > 0.12 for vs in vests)

        issues: list[str] = []
        if not has_helmet:
            issues.append("MISSING_HELMET")
        if not has_vest:
            issues.append("MISSING_VEST")

        results.append({
            "track_id": p.track_id,
            "person_bbox": list(p.bbox),
            "confidence": round(p.conf, 4),
            "has_helmet": has_helmet,
            "has_vest": has_vest,
            "issues": issues,
            "requires_human_review": len(issues) > 0,
        })
    return results


class SimpleIoUTracker:
    """Lightweight deterministic IoU multi-object tracker (ByteTrack-compatible interface)."""

    def __init__(self, iou_threshold: float = 0.30, max_missed: int = 8) -> None:
        self.iou_threshold = iou_threshold
        self.max_missed = max_missed
        self._next_id = 1
        self._tracks: dict[int, tuple[tuple[float, float, float, float], int]] = {}

    def update(self, detections: list[Detection]) -> list[Detection]:
        assigned: set[int] = set()
        for d in detections:
            best_tid = None
            best_iou = self.iou_threshold
            for tid, (tbox, _missed) in self._tracks.items():
                if tid in assigned:
                    continue
                score = box_iou(d.bbox, tbox)
                if score > best_iou:
                    best_iou = score
                    best_tid = tid
            if best_tid is not None:
                d.track_id = best_tid
                assigned.add(best_tid)
                self._tracks[best_tid] = (d.bbox, 0)
            else:
                tid = self._next_id
                self._next_id += 1
                d.track_id = tid
                assigned.add(tid)
                self._tracks[tid] = (d.bbox, 0)

        expired: list[int] = []
        for tid in list(self._tracks.keys()):
            if tid not in assigned:
                box, missed = self._tracks[tid]
                if missed + 1 >= self.max_missed:
                    expired.append(tid)
                else:
                    self._tracks[tid] = (box, missed + 1)
        for tid in expired:
            del self._tracks[tid]
        return detections
