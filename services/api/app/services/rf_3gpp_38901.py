"""
3GPP TR 38.901 Urban Macro (UMa) + Vietnam Commercial 5G RF Propagation Engine
===============================================================================
Implements exact 3GPP TR 38.901 Table 7.4.1-1 LOS & NLOS path-loss equations
and 3GPP TS 38.214 CQI-to-Spectral-Efficiency link adaptation evaluated directly
on the real 3D Saigon Tech Tower geometry!

Verified Vietnam Commercial 5G Auctioned Spectrum (MIC 2024-2025):
  - VNPT (VinaPhone) n78 C2 Block : 3700-3800 MHz (fc = 3.75 GHz, BW = 100 MHz)
  - MobiFone         n78 C3 Block : 3800-3900 MHz (fc = 3.85 GHz, BW = 100 MHz)
  - Viettel          n41 B1 Block : 2500-2600 MHz (fc = 2.55 GHz, BW = 100 MHz)
  - Viettel          n28 Low-Band : 700 MHz APT   (fc = 0.75 GHz, BW = 10 MHz)
  - Reference 4G LTE Band 3       : 1800 MHz      (fc = 1.80 GHz, BW = 20 MHz)

Physical Obstacle Modeling (Saigon Tech Tower 3D Twin Coordinates):
  - Rooftop 5G Enterprise CPE/gNB Mast : (2.2, 27.2, 1.8) m
  - Central RC Shear Core (`CT-CORE`)  : AABB x in [-2.8, 2.8], y in [0, 24.4], z in [-2.4, 2.4]
  - Main Tower Floor Structure         : AABB x in [-12.0, 12.0], y in [0, 22.0], z in [-8.0, 8.0]
  - Ray-box slab test detects concrete/rebar NLOS blockage & applies 3GPP TR 38.901
    NLOS path loss + concrete/low-E glass penetration attenuation (L_pen).

Honesty Notice:
  All RF map numbers are deterministic/analytical **3GPP TR 38.901 physics simulations**
  tagged `data_mode: "3GPP_SIMULATED"` — NOT field drive-test measurements.
"""
from __future__ import annotations

import math
from typing import Any

# Speed of light (m/s)
C_LIGHT = 3.0e8

# Rooftop 5G gNB / Enterprise CPE antenna coordinates matching construction_site_tower.glb
GNB_POS = (2.2, 27.2, 1.8)

# Obstacles matching exact GLB geometry in generate_site_assets.py
CORE_AABB = ((-2.8, 0.0, -2.4), (2.8, 24.4, 2.4))
TOWER_AABB = ((-12.0, 0.0, -8.0), (12.0, 22.0, 8.0))
OFFICE_AABB = ((-44.0, 0.0, -8.7), (-32.0, 6.0, -1.5))

VIETNAM_5G_BANDS: dict[str, dict[str, Any]] = {
    "VNPT_N78_3750": {
        "label": "VNPT VinaPhone 5G n78 (3700–3800 MHz)",
        "carrier": "VNPT",
        "band": "n78 (C2)",
        "fc_ghz": 3.75,
        "bw_mhz": 100.0,
        "ul_tdd_ratio": 0.25,       # Typical 3:1 DL:UL TDD frame split
        "tx_power_dbm": 23.0,       # UE uplink max power (Class 3 = 23 dBm)
        "gnb_gain_dbi": 15.0,
        "noise_fig_db": 5.0,
        "core_pen_db": 18.5,        # High C-band RC shear-core attenuation
        "slab_pen_db": 7.5,
        "license_note": "MIC auction March 2024 (100 MHz block)",
    },
    "MOBIFONE_N78_3850": {
        "label": "MobiFone 5G n78 (3800–3900 MHz)",
        "carrier": "MobiFone",
        "band": "n78 (C3)",
        "fc_ghz": 3.85,
        "bw_mhz": 100.0,
        "ul_tdd_ratio": 0.25,
        "tx_power_dbm": 23.0,
        "gnb_gain_dbi": 15.0,
        "noise_fig_db": 5.0,
        "core_pen_db": 19.0,
        "slab_pen_db": 7.8,
        "license_note": "MIC auction Mid-2024 (100 MHz block)",
    },
    "VIETTEL_N41_2550": {
        "label": "Viettel 5G n41 (2500–2600 MHz)",
        "carrier": "Viettel",
        "band": "n41 (B1)",
        "fc_ghz": 2.55,
        "bw_mhz": 100.0,
        "ul_tdd_ratio": 0.25,
        "tx_power_dbm": 23.0,
        "gnb_gain_dbi": 14.0,
        "noise_fig_db": 5.0,
        "core_pen_db": 14.5,        # Lower mid-band penetrates concrete better than 3.8 GHz
        "slab_pen_db": 6.0,
        "license_note": "MIC auction March 2024 (100 MHz B1 block)",
    },
    "VIETTEL_N28_700": {
        "label": "Viettel 5G Low-Band n28 (700 MHz)",
        "carrier": "Viettel",
        "band": "n28 (B2-B2')",
        "fc_ghz": 0.75,
        "bw_mhz": 10.0,             # 2x10 MHz FDD
        "ul_tdd_ratio": 1.0,        # Dedicated FDD uplink
        "tx_power_dbm": 23.0,
        "gnb_gain_dbi": 11.0,
        "noise_fig_db": 5.0,
        "core_pen_db": 8.0,         # Strong deep concrete penetration
        "slab_pen_db": 3.5,
        "license_note": "MIC auction May 2025 (713-723 / 768-778 MHz)",
    },
    "LTE_B3_1800": {
        "label": "4G LTE Reference Band 3 (1800 MHz)",
        "carrier": "Reference LTE",
        "band": "LTE B3",
        "fc_ghz": 1.80,
        "bw_mhz": 20.0,             # 20 MHz FDD
        "ul_tdd_ratio": 1.0,
        "tx_power_dbm": 23.0,
        "gnb_gain_dbi": 12.0,
        "noise_fig_db": 6.0,
        "core_pen_db": 12.5,
        "slab_pen_db": 5.2,
        "license_note": "Reference 4G outdoor fallback baseline",
    },
}

# 3GPP TS 38.214 Table 5.2.2.1-3 (256QAM) CQI -> (min_sinr_db, spectral_efficiency_bps_hz)
CQI_TABLE: list[tuple[int, float, float]] = [
    (0, -99.0, 0.0),
    (1, -6.7, 0.1523),
    (2, -4.7, 0.3770),
    (3, -2.3, 0.8770),
    (4, 0.2, 1.4766),
    (5, 2.4, 1.9141),
    (6, 4.3, 2.4063),
    (7, 5.9, 2.7305),
    (8, 8.1, 3.3223),
    (9, 10.3, 3.9023),
    (10, 11.7, 4.5234),
    (11, 14.1, 5.1152),
    (12, 16.3, 5.5547),
    (13, 18.7, 6.2266),
    (14, 21.0, 6.9141),
    (15, 22.7, 7.4063),
]


def _ray_intersects_aabb(
    p0: tuple[float, float, float],
    p1: tuple[float, float, float],
    aabb: tuple[tuple[float, float, float], tuple[float, float, float]],
) -> bool:
    """Slab method ray-segment intersection test against axis-aligned bounding box."""
    bmin, bmax = aabb
    tmin, tmax = 0.001, 0.999
    for i in range(3):
        d = p1[i] - p0[i]
        if abs(d) < 1e-8:
            if p0[i] < bmin[i] or p0[i] > bmax[i]:
                return False
        else:
            inv_d = 1.0 / d
            t1 = (bmin[i] - p0[i]) * inv_d
            t2 = (bmax[i] - p0[i]) * inv_d
            if t1 > t2:
                t1, t2 = t2, t1
            tmin = max(tmin, t1)
            tmax = min(tmax, t2)
            if tmin > tmax:
                return False
    return True


def _point_inside_aabb(p: tuple[float, float, float], aabb: tuple[tuple[float, float, float], tuple[float, float, float]]) -> bool:
    bmin, bmax = aabb
    return all(bmin[i] <= p[i] <= bmax[i] for i in range(3))


def compute_3gpp_uma_link(
    ue_pos: tuple[float, float, float],
    band_key: str = "VNPT_N78_3750",
    gnb_pos: tuple[float, float, float] = GNB_POS,
    active_ue_share: int = 8,
    interference_db: float = 4.5,
) -> dict[str, Any]:
    """
    Evaluate 3GPP TR 38.901 UMa LOS/NLOS path loss, SINR, CQI, and per-UE uplink
    throughput at exact 3D coordinates `(x, y, z)` on Saigon Tech Tower.
    """
    cfg = VIETNAM_5G_BANDS.get(band_key, VIETNAM_5G_BANDS["VNPT_N78_3750"])
    fc = float(cfg["fc_ghz"])

    dx = ue_pos[0] - gnb_pos[0]
    dy = ue_pos[1] - gnb_pos[1]
    dz = ue_pos[2] - gnb_pos[2]
    d2d = max(10.0, math.hypot(dx, dz))
    d3d = max(10.0, math.sqrt(dx * dx + dy * dy + dz * dz))

    h_bs = max(10.0, gnb_pos[1])
    h_ut = max(1.5, min(22.5, ue_pos[1]))
    h_e = 1.0
    d_bp = (4.0 * (h_bs - h_e) * (h_ut - h_e) * (fc * 1e9)) / C_LIGHT

    # 3GPP TR 38.901 Table 7.4.1-1 UMa LOS
    if d2d <= d_bp:
        pl_los = 28.0 + 22.0 * math.log10(d3d) + 20.0 * math.log10(fc)
    else:
        pl_los = (
            28.0
            + 40.0 * math.log10(d3d)
            + 20.0 * math.log10(fc)
            - 9.0 * math.log10(d_bp * d_bp + (h_bs - h_ut) ** 2)
        )

    # 3D geometric obstruction checks against Saigon Tech Tower shear core & floors
    hits_core = _ray_intersects_aabb(ue_pos, gnb_pos, CORE_AABB) or _point_inside_aabb(ue_pos, CORE_AABB)
    inside_tower = _point_inside_aabb(ue_pos, TOWER_AABB)
    hits_office = _ray_intersects_aabb(ue_pos, gnb_pos, OFFICE_AABB)

    nlos = hits_core or inside_tower or hits_office
    extra_pen_db = 0.0
    if hits_core:
        extra_pen_db += float(cfg["core_pen_db"])
    if inside_tower:
        # Count concrete slabs above UE up to roof (y = 22.0, floor height = 3.6 m)
        slabs_above = max(1, int((22.0 - max(0.0, ue_pos[1])) / 3.6))
        extra_pen_db += min(28.0, slabs_above * float(cfg["slab_pen_db"]))
    if hits_office:
        extra_pen_db += 9.5

    if nlos:
        pl_nlos_prime = 13.54 + 39.08 * math.log10(d3d) + 20.0 * math.log10(fc) - 0.6 * (h_ut - 1.5)
        path_loss_db = max(pl_los, pl_nlos_prime) + extra_pen_db
    else:
        path_loss_db = pl_los

    # Thermal noise: -174 dBm/Hz + 10*log10(BW_Hz) + NF
    bw_hz = float(cfg["bw_mhz"]) * 1e6
    noise_dbm = -174.0 + 10.0 * math.log10(bw_hz) + float(cfg["noise_fig_db"]) + interference_db
    rsrp_dbm = float(cfg["tx_power_dbm"]) + float(cfg["gnb_gain_dbi"]) - path_loss_db
    raw_sinr_db = rsrp_dbm - noise_dbm
    # 3GPP TS 38.101-1 RF transceiver EVM floor (~3.16% / -30 dB for 256QAM) caps effective SINR realistically
    sinr_db = -10.0 * math.log10(10.0 ** (-raw_sinr_db / 10.0) + 10.0 ** (-30.0 / 10.0))

    # Lookup 3GPP TS 38.214 CQI & Spectral Efficiency
    cqi, se = 0, 0.0
    for c_idx, min_s, eff in CQI_TABLE:
        if sinr_db >= min_s:
            cqi, se = c_idx, eff

    # Effective uplink throughput per UE sharing cell with `active_ue_share` nodes (14% control overhead)
    eff_bw_mhz = float(cfg["bw_mhz"]) * float(cfg["ul_tdd_ratio"]) * 0.86
    cell_ul_mbps = eff_bw_mhz * se
    ue_ul_mbps = max(0.05, cell_ul_mbps / max(1, active_ue_share))

    if sinr_db >= 14.0:
        quality = "EXCELLENT"
    elif sinr_db >= 6.0:
        quality = "GOOD"
    elif sinr_db >= 0.0:
        quality = "DEGRADED"
    else:
        quality = "SHADOW_FALLBACK"

    return {
        "band_key": band_key,
        "band_label": cfg["label"],
        "fc_ghz": fc,
        "bw_mhz": cfg["bw_mhz"],
        "d3d_m": round(d3d, 2),
        "nlos": nlos,
        "hits_rc_core": hits_core,
        "path_loss_db": round(path_loss_db, 2),
        "rsrp_dbm": round(rsrp_dbm, 2),
        "sinr_db": round(sinr_db, 2),
        "cqi": cqi,
        "spectral_efficiency": se,
        "ue_uplink_mbps": round(ue_ul_mbps, 2),
        "quality": quality,
        "recommended_fallback": "4G_LTE / WI-FI_6 / STORE_AND_FORWARD" if quality == "SHADOW_FALLBACK" else "PRIMARY_5G",
    }


def generate_site_rf_heatmap(
    band_key: str = "VNPT_N78_3750",
    elevation_m: float = 1.8,
    nx: int = 19,
    nz: int = 15,
) -> dict[str, Any]:
    """
    Generate a 2D spatial 3GPP TR 38.901 SINR / throughput grid covering the entire
    Saigon Tech Tower site (x in [-44, 44], z in [-30, 30]) at height `elevation_m`.
    """
    xs = [-44.0 + i * (88.0 / max(1, nx - 1)) for i in range(nx)]
    zs = [-30.0 + j * (60.0 / max(1, nz - 1)) for j in range(nz)]

    cells: list[dict[str, Any]] = []
    sinrs: list[float] = []
    uls: list[float] = []
    shadow_count = 0

    for x in xs:
        for z in zs:
            res = compute_3gpp_uma_link((x, elevation_m, z), band_key=band_key)
            sinrs.append(res["sinr_db"])
            uls.append(res["ue_uplink_mbps"])
            if res["quality"] in ("DEGRADED", "SHADOW_FALLBACK"):
                shadow_count += 1
            cells.append({
                "x": round(x, 1),
                "z": round(z, 1),
                "sinr_db": res["sinr_db"],
                "ul_mbps": res["ue_uplink_mbps"],
                "cqi": res["cqi"],
                "nlos": res["nlos"],
                "quality": res["quality"],
            })

    # Key construction asset RF comparison across ALL 5 Vietnam bands!
    key_assets = [
        ("CT-CRANE-01", "Tower Crane Cab", (-16.5, 22.0, -11.5)),
        ("CT-EXC-01", "East Excavation Pit", (35.5, 2.2, 7.5)),
        ("CT-SCAF-W", "West Scaffolding (Core Shadow)", (-13.2, 9.0, 0.0)),
        ("CT-FL2", "Level 2 Interior (Below 4 Slabs)", (-4.0, 5.8, -1.5)),
        ("CT-OFFICE-01", "Site Command Office", (-38.0, 3.0, -5.5)),
    ]
    asset_links = [
        {"asset_code": ac, "label": lb, **compute_3gpp_uma_link(pos, band_key=band_key)}
        for ac, lb, pos in key_assets
    ]

    band_comparison = []
    for bk, bcfg in VIETNAM_5G_BANDS.items():
        scaf = compute_3gpp_uma_link((-13.2, 9.0, 0.0), band_key=bk)
        l2 = compute_3gpp_uma_link((-4.0, 5.8, -1.5), band_key=bk)
        crane = compute_3gpp_uma_link((-16.5, 22.0, -11.5), band_key=bk)
        band_comparison.append({
            "band_key": bk,
            "carrier": bcfg["carrier"],
            "band": bcfg["band"],
            "fc_ghz": bcfg["fc_ghz"],
            "bw_mhz": bcfg["bw_mhz"],
            "license_note": bcfg["license_note"],
            "crane_los_ul_mbps": crane["ue_uplink_mbps"],
            "scaffold_nlos_sinr_db": scaf["sinr_db"],
            "scaffold_nlos_ul_mbps": scaf["ue_uplink_mbps"],
            "floor2_deep_sinr_db": l2["sinr_db"],
            "floor2_deep_ul_mbps": l2["ue_uplink_mbps"],
        })

    return {
        "data_mode": "3GPP_SIMULATED",
        "standard": "3GPP TR 38.901 UMa + TS 38.214 CQI Table (Vietnam MIC 2024–2025 Spectrum)",
        "disclaimer": "Deterministic physics-based 3GPP channel propagation model over Saigon Tech Tower 3D geometry — NOT physical drive-test RF measurements.",
        "band_key": band_key,
        "band_info": VIETNAM_5G_BANDS.get(band_key, VIETNAM_5G_BANDS["VNPT_N78_3750"]),
        "gnb_position": list(GNB_POS),
        "elevation_m": elevation_m,
        "grid_dims": {"nx": nx, "nz": nz, "cell_w": round(88.0 / max(1, nx - 1), 2), "cell_d": round(60.0 / max(1, nz - 1), 2)},
        "summary": {
            "mean_sinr_db": round(sum(sinrs) / len(sinrs), 2),
            "min_sinr_db": round(min(sinrs), 2),
            "max_sinr_db": round(max(sinrs), 2),
            "mean_ue_ul_mbps": round(sum(uls) / len(uls), 2),
            "degraded_zone_pct": round((shadow_count / len(cells)) * 100.0, 1),
        },
        "cells": cells,
        "asset_links": asset_links,
        "vietnam_band_comparison": band_comparison,
    }
