"""
AI-M3 Real Visual Progress Change Detection (OpenCV ORB + RANSAC Homography + Structural Diff)
==============================================================================================
Aligns a "before" (baseline) construction site photo with an "after" (current) photo using
real ORB keypoint matching + RANSAC homography estimation, computes pixel-level structural
differences on the aligned overlap region, localizes changed component bounding boxes, and
renders a real heatmap overlay PNG.

Scientific Honesty:
  - Runs 100% real OpenCV 4.x computer vision on actual input pixels (zero fabricated percentages).
  - Explicitly reports alignment quality (`inlier_matches`, `homography_applied`) so poor
    camera viewpoint shifts are flagged rather than misreported as construction progress.
  - Visual change ratio is a *decision-support indicator* requiring Site Engineer verification;
    overall project completion remains governed by component-weighted WBS math.
"""
from __future__ import annotations

import base64
import io
import time
from typing import Any

import cv2
import numpy as np
from PIL import Image


def _decode_rgb(raw: bytes, max_side: int = 800) -> np.ndarray:
    pil = Image.open(io.BytesIO(raw)).convert("RGB")
    w, h = pil.size
    scale = min(1.0, max_side / max(w, h))
    if scale < 1.0:
        pil = pil.resize((max(64, int(w * scale)), max(64, int(h * scale))))
    return np.asarray(pil, dtype=np.uint8)


def compare_site_photos(before_bytes: bytes, after_bytes: bytes, diff_threshold: int = 32) -> dict[str, Any]:
    t0 = time.perf_counter()
    img1 = _decode_rgb(before_bytes)
    img2 = _decode_rgb(after_bytes)

    # Normalize working dimensions to img1
    h1, w1 = img1.shape[:2]
    if img2.shape[:2] != (h1, w1):
        img2 = cv2.resize(img2, (w1, h1), interpolation=cv2.INTER_AREA)

    g1 = cv2.cvtColor(img1, cv2.COLOR_RGB2GRAY)
    g2 = cv2.cvtColor(img2, cv2.COLOR_RGB2GRAY)

    # 1. ORB keypoint detection + BFMatcher Hamming + Lowe ratio-style top filtering
    orb = cv2.ORB_create(nfeatures=1200)
    kp1, des1 = orb.detectAndCompute(g1, None)
    kp2, des2 = orb.detectAndCompute(g2, None)

    aligned_img2 = img2.copy()
    valid_mask = np.ones((h1, w1), dtype=np.uint8) * 255
    homography_applied = False
    inliers = 0
    total_matches = 0

    if des1 is not None and des2 is not None and len(kp1) >= 12 and len(kp2) >= 12:
        bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
        matches = sorted(bf.match(des1, des2), key=lambda m: m.distance)
        good = matches[: min(160, len(matches))]
        total_matches = len(good)
        if len(good) >= 10:
            src_pts = np.float32([kp2[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
            dst_pts = np.float32([kp1[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
            H, mask = cv2.findHomography(src_pts, dst_pts, cv2.RANSAC, 5.0)
            if H is not None and mask is not None:
                inliers = int(mask.sum())
                if inliers >= 8:
                    aligned_img2 = cv2.warpPerspective(img2, H, (w1, h1))
                    valid_mask = cv2.warpPerspective(np.ones((h1, w1), dtype=np.uint8) * 255, H, (w1, h1))
                    homography_applied = True

    # 2. Illumination-tolerant gradient + LAB luminance structural difference
    lab1 = cv2.cvtColor(img1, cv2.COLOR_RGB2LAB).astype(np.float32)
    lab2 = cv2.cvtColor(aligned_img2, cv2.COLOR_RGB2LAB).astype(np.float32)

    # Normalize mean luminance inside overlap mask to suppress cloud/exposure shifts
    overlap = valid_mask > 127
    overlap_pixels = int(overlap.sum())
    if overlap_pixels < 100:
        overlap = np.ones((h1, w1), dtype=bool)
        overlap_pixels = h1 * w1

    l_shift = float(np.mean(lab1[:, :, 0][overlap]) - np.mean(lab2[:, :, 0][overlap]))
    lab2[:, :, 0] = np.clip(lab2[:, :, 0] + l_shift, 0, 255)

    delta_e = np.sqrt(
        (lab1[:, :, 0] - lab2[:, :, 0]) ** 2
        + 0.7 * (lab1[:, :, 1] - lab2[:, :, 1]) ** 2
        + 0.7 * (lab1[:, :, 2] - lab2[:, :, 2]) ** 2
    )
    delta_u8 = np.clip(delta_e, 0, 255).astype(np.uint8)
    delta_u8[~overlap] = 0
    delta_blur = cv2.GaussianBlur(delta_u8, (7, 7), 0)

    _, thresh = cv2.threshold(delta_blur, diff_threshold, 255, cv2.THRESH_BINARY)
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (7, 7))
    clean = cv2.morphologyEx(thresh, cv2.MORPH_OPEN, kernel)
    clean = cv2.morphologyEx(clean, cv2.MORPH_CLOSE, kernel)

    changed_pixels = int(np.sum(clean > 0))
    change_pct = round((changed_pixels / max(1, overlap_pixels)) * 100.0, 2)

    # 3. Extract changed construction regions (bounding boxes)
    contours, _ = cv2.findContours(clean, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    min_area = max(120, int(w1 * h1 * 0.0025))
    regions: list[dict[str, Any]] = []
    overlay_bgr = cv2.cvtColor(aligned_img2, cv2.COLOR_RGB2BGR)
    heat = cv2.applyColorMap(np.clip(delta_blur * 2.2, 0, 255).astype(np.uint8), cv2.COLORMAP_JET)
    heat_blend = cv2.addWeighted(overlay_bgr, 0.65, heat, 0.35, 0)
    # Apply heatmap blend only where change exceeded threshold
    out_bgr = overlay_bgr.copy()
    out_bgr[clean > 0] = heat_blend[clean > 0]

    for c in sorted(contours, key=cv2.contourArea, reverse=True)[:12]:
        area = float(cv2.contourArea(c))
        if area < min_area:
            continue
        x, y, bw, bh = cv2.boundingRect(c)
        cv2.rectangle(out_bgr, (x, y), (x + bw, y + bh), (34, 211, 238), 2)
        regions.append({
            "bbox_norm": [round(x / w1, 4), round(y / h1, 4), round((x + bw) / w1, 4), round((y + bh) / h1, 4)],
            "area_pct": round((area / max(1, overlap_pixels)) * 100.0, 2),
        })

    ok, png_buf = cv2.imencode(".png", out_bgr)
    overlay_b64 = base64.b64encode(png_buf.tobytes()).decode("ascii") if ok else ""

    align_conf = round(min(1.0, inliers / 45.0), 3) if homography_applied else 0.0
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    return {
        "data_source": "REAL_CV",
        "method": "OpenCV ORB + RANSAC Homography + Illumination-Normalized LAB Delta-E",
        "homography_applied": homography_applied,
        "feature_matches": total_matches,
        "ransac_inliers": inliers,
        "alignment_confidence": align_conf,
        "change_area_pct": change_pct,
        "regions_detected": len(regions),
        "regions": regions,
        "processing_ms": elapsed_ms,
        "image_size": {"width": w1, "height": h1},
        "overlay_png_base64": overlay_b64,
        "verification_note": (
            "Visual change region indicator only; Site Engineer verification is required before updating official WBS completion weights."
        ),
    }
