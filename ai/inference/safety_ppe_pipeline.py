"""
AI-M1 & AI-M2 v2: Construction Safety PPE, ByteTrack-Lite (2-Stage Kalman) & Zone Rules
========================================================================================
Grounded in verified computer vision literature:
  - ByteTrack (ECCV 2022, arXiv:2110.06864): Zhang et al. Two-stage association keeping
    low-score detections to recover occluded workers behind scaffolding/machinery.
  - RT-DETR (CVPR 2024, arXiv:2304.08069): Zhao et al. NMS-free transformer detector adapter.
  - SH17 Dataset (arXiv:2407.04590): Ahmad & Rahimi (2024), 17 industrial PPE classes.

Ethics & Accuracy Safeguards:
  - Facial recognition and worker identity inference are DISABLED by default.
  - Uncalibrated monocular images are NOT claimed to yield exact physical distances.
  - Temporal hysteresis alert debouncing reduces single-frame false positives; all
    emitted incidents enter `PENDING_REVIEW` for mandatory Safety Officer verification.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np


# Official SH17 17-class taxonomy mapping (arXiv:2407.04590)
SH17_CLASSES: dict[int, str] = {
    0: "person", 1: "ear", 2: "ear-mufs", 3: "face", 4: "face-guard",
    5: "face-mask", 6: "foot", 7: "tool", 8: "glasses", 9: "gloves",
    10: "helmet", 11: "hands", 12: "head", 13: "medical-suit",
    14: "shoes", 15: "safety-suit", 16: "safety-vest",
}


@dataclass
class Detection:
    cls: str
    conf: float
    bbox: tuple[float, float, float, float]  # x1, y1, x2, y2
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
    Spatially associate helmets (head region: top 35% of person box) and safety vests
    (torso region: 20%-72% of person box) with each detected person.
    Supports both `safety_vest` and SH17's `safety-vest` label.
    """
    persons = [d for d in detections if d.cls == "person"]
    helmets = [d for d in detections if d.cls == "helmet"]
    vests = [d for d in detections if d.cls in ("safety_vest", "safety-vest", "safety-suit")]

    results: list[dict[str, Any]] = []
    for p in persons:
        x1, y1, x2, y2 = p.bbox
        h = max(1e-6, y2 - y1)
        head_box = (x1, y1, x2, y1 + 0.35 * h)
        torso_box = (x1, y1 + 0.20 * h, x2, y1 + 0.72 * h)

        has_helmet = any(
            box_iou(head_box, hm.bbox) > 0.08
            or (
                x1 <= (hm.bbox[0] + hm.bbox[2]) / 2 <= x2
                and (y1 - 0.1 * h) <= (hm.bbox[1] + hm.bbox[3]) / 2 <= (y1 + 0.35 * h)
            )
            for hm in helmets
        )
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


class _BoxKalmanTrack:
    """Constant-velocity linear Kalman filter on [cx, cy, w, h, vx, vy] state."""

    def __init__(self, track_id: int, bbox: tuple[float, float, float, float]) -> None:
        self.track_id = track_id
        cx, cy, w, h = self._to_cxcywh(bbox)
        self.x = np.array([cx, cy, w, h, 0.0, 0.0], dtype=np.float64)
        self.F = np.eye(6, dtype=np.float64)
        self.F[0, 4] = 1.0
        self.F[1, 5] = 1.0
        self.H = np.zeros((4, 6), dtype=np.float64)
        self.H[:4, :4] = np.eye(4)
        self.P = np.diag([10.0, 10.0, 10.0, 10.0, 50.0, 50.0])
        self.Q = np.diag([1.0, 1.0, 1.0, 1.0, 4.0, 4.0])
        self.R = np.diag([4.0, 4.0, 4.0, 4.0])
        self.missed = 0
        self.hits = 1

    @staticmethod
    def _to_cxcywh(b: tuple[float, float, float, float]) -> tuple[float, float, float, float]:
        return (b[0] + b[2]) / 2.0, (b[1] + b[3]) / 2.0, max(1.0, b[2] - b[0]), max(1.0, b[3] - b[1])

    @property
    def bbox(self) -> tuple[float, float, float, float]:
        cx, cy, w, h = self.x[0], self.x[1], max(1.0, self.x[2]), max(1.0, self.x[3])
        return (float(cx - w / 2), float(cy - h / 2), float(cx + w / 2), float(cy + h / 2))

    def predict(self) -> tuple[float, float, float, float]:
        self.x = self.F @ self.x
        self.P = self.F @ self.P @ self.F.T + self.Q
        return self.bbox

    def update(self, bbox: tuple[float, float, float, float]) -> None:
        z = np.array(self._to_cxcywh(bbox), dtype=np.float64)
        y = z - self.H @ self.x
        S = self.H @ self.P @ self.H.T + self.R
        K = self.P @ self.H.T @ np.linalg.inv(S)
        self.x = self.x + K @ y
        self.P = (np.eye(6) - K @ self.H) @ self.P
        self.missed = 0
        self.hits += 1


class ByteTrackLite:
    """
    Two-stage ByteTrack association (Zhang et al., ECCV 2022, arXiv:2110.06864):
      Stage 1: Match active Kalman-predicted tracks to high-score detections (conf >= high_thresh).
      Stage 2: Match remaining unmatched tracks to low-score detections (low_thresh <= conf < high_thresh)
               to recover occluded workers behind scaffolding/machinery without creating new tracks.
    """

    def __init__(self, high_thresh: float = 0.50, low_thresh: float = 0.10, iou_thresh: float = 0.25, max_missed: int = 12) -> None:
        self.high_thresh = high_thresh
        self.low_thresh = low_thresh
        self.iou_thresh = iou_thresh
        self.max_missed = max_missed
        self._next_id = 1
        self._tracks: dict[int, _BoxKalmanTrack] = {}

    def _match_stage(
        self,
        track_ids: list[int],
        dets: list[Detection],
    ) -> tuple[list[tuple[int, Detection]], list[int], list[Detection]]:
        pairs: list[tuple[float, int, int]] = []
        for tid in track_ids:
            tbox = self._tracks[tid].bbox
            for di, d in enumerate(dets):
                score = box_iou(tbox, d.bbox)
                if score >= self.iou_thresh:
                    pairs.append((score, tid, di))
        pairs.sort(key=lambda x: x[0], reverse=True)
        used_t: set[int] = set()
        used_d: set[int] = set()
        matched: list[tuple[int, Detection]] = []
        for _score, tid, di in pairs:
            if tid in used_t or di in used_d:
                continue
            used_t.add(tid)
            used_d.add(di)
            matched.append((tid, dets[di]))
        unmatched_t = [tid for tid in track_ids if tid not in used_t]
        unmatched_d = [d for i, d in enumerate(dets) if i not in used_d]
        return matched, unmatched_t, unmatched_d

    def update(self, detections: list[Detection]) -> list[Detection]:
        for trk in self._tracks.values():
            trk.predict()

        high_dets = [d for d in detections if d.conf >= self.high_thresh]
        low_dets = [d for d in detections if self.low_thresh <= d.conf < self.high_thresh]

        # Stage 1: high-confidence detections
        matched_1, unmatched_t1, unmatched_h = self._match_stage(list(self._tracks.keys()), high_dets)
        for tid, det in matched_1:
            self._tracks[tid].update(det.bbox)
            det.track_id = tid

        # Stage 2: low-confidence detections recover occluded tracks ONLY (no new IDs!)
        matched_2, unmatched_t2, _unmatched_low = self._match_stage(unmatched_t1, low_dets)
        for tid, det in matched_2:
            self._tracks[tid].update(det.bbox)
            det.track_id = tid

        # New tracks only from unmatched high-score detections
        output: list[Detection] = [d for _t, d in matched_1] + [d for _t, d in matched_2]
        for det in unmatched_h:
            tid = self._next_id
            self._next_id += 1
            self._tracks[tid] = _BoxKalmanTrack(tid, det.bbox)
            det.track_id = tid
            output.append(det)

        # Age & expire unmatched tracks
        for tid in unmatched_t2:
            self._tracks[tid].missed += 1
            if self._tracks[tid].missed > self.max_missed:
                del self._tracks[tid]

        return output


class TemporalAlertDebouncer:
    """
    Hysteresis debouncer: emits an alert ONLY after `min_consecutive_frames`
    repeated violations for a given (track_id, issue_type), slashing single-frame
    detection flicker and false alarms per hour.
    """

    def __init__(self, min_consecutive_frames: int = 3) -> None:
        self.min_consecutive_frames = min_consecutive_frames
        self._counts: dict[tuple[int, str], int] = {}

    def step(self, ppe_results: list[dict[str, Any]]) -> list[dict[str, Any]]:
        seen: set[tuple[int, str]] = set()
        emitted: list[dict[str, Any]] = []
        for r in ppe_results:
            tid = r.get("track_id")
            if tid is None:
                continue
            for iss in r.get("issues", []):
                key = (int(tid), iss)
                seen.add(key)
                self._counts[key] = self._counts.get(key, 0) + 1
                if self._counts[key] == self.min_consecutive_frames:
                    emitted.append({
                        "track_id": tid,
                        "incident_type": iss,
                        "confidence": r["confidence"],
                        "consecutive_frames": self._counts[key],
                        "status": "PENDING_REVIEW",
                    })
        for key in list(self._counts.keys()):
            if key not in seen:
                del self._counts[key]
        return emitted


# Backwards-compatible alias for earlier imports/tests
SimpleIoUTracker = ByteTrackLite
