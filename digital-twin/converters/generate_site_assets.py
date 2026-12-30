"""
ConstructTwinAI-5G Parametric 3D Construction Site Asset Generator
================================================================
Generates detailed, multi-part, PBR-textured binary glTF 2.0 (.glb) assets
representing a realistic high-rise construction site (NO generic primitive blocks).

Assets generated (MIT License, original parametric engineering work):
  - construction_site_tower.glb  : 6-floor RC/steel tower, core, curtain wall,
                                   rebar starters, formwork, perimeter rails,
                                   tubular steel scaffolding, rooftop MEP
  - tower_crane_tc6015.glb       : Latticed hammerhead tower crane with cross-base,
                                   mast trusses, slewing cab, apex A-frame, pendant
                                   cables, triangular jib, counterweights, trolley, hook
  - excavator_pc200.glb          : Crawler hydraulic excavator with tracks, rollers,
                                   upper house, ROPS cab, boom/stick/bucket & pistons
  - dump_truck_hd.glb            : 6-wheel heavy dump truck with ribbed bed, cab,
                                   chassis, tires/rims, hydraulic ram & soil load
  - site_environment.glb         : Contoured terrain, excavation pit, asphalt roads,
                                   2-story corrugated site office + stairs, Jersey
                                   barriers, rebar/pipe laydown yard, generator & panel
  - worker_ppe.glb               : Articulated PPE-wearing construction worker

Outputs to:
  - apps/web/public/models/*.glb
  - digital-twin/models/manifest.json

Usage:
  python digital-twin/converters/generate_site_assets.py
"""

from __future__ import annotations

import hashlib
import io
import json
import math
import os
from pathlib import Path
from typing import Iterable

import numpy as np
from PIL import Image, ImageDraw
import trimesh
from trimesh.visual.material import PBRMaterial
from trimesh.visual.texture import TextureVisuals

ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "apps" / "web" / "public" / "models"
MANIFEST_PATH = ROOT / "digital-twin" / "models" / "manifest.json"
OUT_DIR.mkdir(parents=True, exist_ok=True)
MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)

RNG = np.random.default_rng(2026)


# ==============================================================================
# Procedural PBR Texture Generators
# ==============================================================================

def _tileable_noise(size: int, scale: int = 8, seed: int = 1) -> np.ndarray:
    rng = np.random.default_rng(seed)
    low = rng.random((scale, scale), dtype=np.float32)
    img = Image.fromarray((low * 255).astype(np.uint8), mode="L")
    img = img.resize((size, size), Image.Resampling.BICUBIC)
    return np.asarray(img, dtype=np.float32) / 255.0


def _make_concrete_material(name: str, tint=(168, 173, 179), roughness: float = 0.86) -> PBRMaterial:
    sz = 256
    n1 = _tileable_noise(sz, 12, 11)
    n2 = _tileable_noise(sz, 48, 22)
    n = 0.6 * n1 + 0.4 * n2
    rgb = np.zeros((sz, sz, 3), dtype=np.uint8)
    for c in range(3):
        val = tint[c] * (0.82 + 0.30 * n)
        rgb[:, :, c] = np.clip(val, 0, 255).astype(np.uint8)
    # Subtle formwork seams & tie holes
    img = Image.fromarray(rgb, mode="RGB")
    draw = ImageDraw.Draw(img)
    for y in (0, 128):
        draw.line([(0, y), (sz, y)], fill=(115, 120, 126), width=2)
    for x in (0, 128):
        draw.line([(x, 0), (x, sz)], fill=(120, 125, 130), width=1)
    for y in (32, 96, 160, 224):
        for x in (32, 96, 160, 224):
            draw.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(92, 96, 102))
    return PBRMaterial(
        name=name,
        baseColorTexture=img,
        metallicFactor=0.04,
        roughnessFactor=roughness,
    )


def _make_asphalt_material() -> PBRMaterial:
    sz = 256
    n1 = _tileable_noise(sz, 24, 31)
    n2 = _tileable_noise(sz, 96, 32)
    speck = RNG.random((sz, sz), dtype=np.float32)
    v = 36 + 22 * n1 + 14 * n2 + 18 * (speck > 0.92).astype(np.float32)
    rgb = np.stack([v, v + 1, v + 3], axis=-1)
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")
    return PBRMaterial(name="asphalt", baseColorTexture=img, metallicFactor=0.02, roughnessFactor=0.92)


def _make_soil_material() -> PBRMaterial:
    sz = 256
    n1 = _tileable_noise(sz, 8, 41)
    n2 = _tileable_noise(sz, 32, 42)
    n3 = _tileable_noise(sz, 96, 43)
    h = 0.5 * n1 + 0.3 * n2 + 0.2 * n3
    r = np.clip(92 + 52 * h, 0, 255)
    g = np.clip(74 + 42 * h, 0, 255)
    b = np.clip(54 + 28 * h, 0, 255)
    img = Image.fromarray(np.stack([r, g, b], axis=-1).astype(np.uint8), mode="RGB")
    return PBRMaterial(name="soil", baseColorTexture=img, metallicFactor=0.0, roughnessFactor=0.96)


def _make_wood_material() -> PBRMaterial:
    sz = 256
    y = np.linspace(0, 1, sz, dtype=np.float32)[:, None]
    n = _tileable_noise(sz, 16, 51)
    grain = 0.5 + 0.5 * np.sin((y * 42 + n * 4.0) * math.pi)
    r = np.clip(145 + 48 * grain - 18 * n, 0, 255)
    g = np.clip(102 + 36 * grain - 15 * n, 0, 255)
    b = np.clip(62 + 22 * grain - 10 * n, 0, 255)
    img = Image.fromarray(np.stack([r, g, b], axis=-1).astype(np.uint8), mode="RGB")
    draw = ImageDraw.Draw(img)
    for py in range(0, sz, 64):
        draw.line([(0, py), (sz, py)], fill=(70, 48, 28), width=2)
    return PBRMaterial(name="timber_plank", baseColorTexture=img, metallicFactor=0.0, roughnessFactor=0.84)


def _make_corrugated_material(name: str, base=(38, 72, 108)) -> PBRMaterial:
    sz = 256
    x = np.linspace(0, 1, sz, dtype=np.float32)[None, :]
    rib = 0.5 + 0.5 * np.sin(x * 2 * math.pi * 16)
    shade = 0.68 + 0.44 * rib
    rgb = np.zeros((sz, sz, 3), dtype=np.uint8)
    for c in range(3):
        rgb[:, :, c] = np.clip(base[c] * shade, 0, 255).astype(np.uint8)
    img = Image.fromarray(rgb, mode="RGB")
    return PBRMaterial(name=name, baseColorTexture=img, metallicFactor=0.55, roughnessFactor=0.45)


def _make_hazard_material(name: str, c1=(245, 178, 12), c2=(24, 26, 30)) -> PBRMaterial:
    sz = 128
    img = Image.new("RGB", (sz, sz), c1)
    draw = ImageDraw.Draw(img)
    step = 32
    for i in range(-sz, sz * 2, step):
        draw.polygon([(i, 0), (i + step // 2, 0), (i + step // 2 - sz, sz), (i - sz, sz)], fill=c2)
    return PBRMaterial(name=name, baseColorTexture=img, metallicFactor=0.1, roughnessFactor=0.55)


def _solid_material(name: str, rgba: tuple[int, int, int, int], metallic=0.15, roughness=0.55, alpha_mode=None, emissive=None) -> PBRMaterial:
    kwargs = dict(
        name=name,
        baseColorFactor=list(rgba),
        metallicFactor=metallic,
        roughnessFactor=roughness,
    )
    if alpha_mode:
        kwargs["alphaMode"] = alpha_mode
    if emissive is not None:
        kwargs["emissiveFactor"] = list(emissive)
    return PBRMaterial(**kwargs)


# ==============================================================================
# Geometry Utilities (Box UVs, struts, beams, I-sections, wheels)
# ==============================================================================

def _apply_box_uv(mesh: trimesh.Trimesh, material: PBRMaterial, uv_scale: float = 0.25) -> trimesh.Trimesh:
    if getattr(material, "baseColorTexture", None) is not None:
        verts = mesh.vertices
        norms = mesh.vertex_normals
        uv = np.zeros((len(verts), 2), dtype=np.float32)
        ax = np.abs(norms)
        top = (ax[:, 1] >= ax[:, 0]) & (ax[:, 1] >= ax[:, 2])
        side_x = (ax[:, 0] >= ax[:, 2]) & (~top)
        side_z = (~top) & (~side_x)
        uv[top, 0] = verts[top, 0] * uv_scale
        uv[top, 1] = verts[top, 2] * uv_scale
        uv[side_x, 0] = verts[side_x, 2] * uv_scale
        uv[side_x, 1] = verts[side_x, 1] * uv_scale
        uv[side_z, 0] = verts[side_z, 0] * uv_scale
        uv[side_z, 1] = verts[side_z, 1] * uv_scale
        mesh.visual = TextureVisuals(uv=uv, material=material)
    else:
        mesh.visual = TextureVisuals(material=material)
    return mesh


def _box(size: tuple[float, float, float], pos=(0, 0, 0), rot=None, mat: PBRMaterial | None = None, uv_scale=0.25) -> trimesh.Trimesh:
    m = trimesh.creation.box(extents=size)
    if rot is not None:
        m.apply_transform(rot)
    m.apply_translation(pos)
    if mat is not None:
        _apply_box_uv(m, mat, uv_scale)
    return m


def _cyl(radius: float, height: float, pos=(0, 0, 0), sections: int = 16, axis: str = "y", mat: PBRMaterial | None = None) -> trimesh.Trimesh:
    m = trimesh.creation.cylinder(radius=radius, height=height, sections=sections)
    # trimesh cylinder is along Z axis by default
    if axis == "y":
        m.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2, [1, 0, 0]))
    elif axis == "x":
        m.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2, [0, 1, 0]))
    m.apply_translation(pos)
    if mat is not None:
        _apply_box_uv(m, mat, 0.5)
    return m


def _strut(p1, p2, radius: float, mat: PBRMaterial, sections: int = 8) -> trimesh.Trimesh:
    p1 = np.asarray(p1, dtype=np.float64)
    p2 = np.asarray(p2, dtype=np.float64)
    vec = p2 - p1
    length = float(np.linalg.norm(vec))
    if length < 1e-4:
        return trimesh.creation.box(extents=(radius, radius, radius))
    m = trimesh.creation.cylinder(radius=radius, height=length, sections=sections)
    z_axis = np.array([0.0, 0.0, 1.0])
    direction = vec / length
    dot = float(np.clip(np.dot(z_axis, direction), -1.0, 1.0))
    if dot < -0.9999:
        rot = trimesh.transformations.rotation_matrix(math.pi, [1, 0, 0])
    elif dot > 0.9999:
        rot = np.eye(4)
    else:
        axis = np.cross(z_axis, direction)
        axis /= np.linalg.norm(axis)
        rot = trimesh.transformations.rotation_matrix(math.acos(dot), axis)
    m.apply_transform(rot)
    m.apply_translation((p1 + p2) * 0.5)
    return _apply_box_uv(m, mat, 0.5)


def _i_beam(length: float, depth: float, width: float, thick: float, pos=(0, 0, 0), axis="y", mat: PBRMaterial = None) -> list[trimesh.Trimesh]:
    """Structural H/I beam profile from web + 2 flanges."""
    if axis == "y":
        parts = [
            _box((thick, length, depth - 2 * thick), pos, mat=mat),
            _box((width, length, thick), (pos[0], pos[1], pos[2] + (depth - thick) / 2), mat=mat),
            _box((width, length, thick), (pos[0], pos[1], pos[2] - (depth - thick) / 2), mat=mat),
        ]
    elif axis == "x":
        parts = [
            _box((length, depth - 2 * thick, thick), pos, mat=mat),
            _box((length, thick, width), (pos[0], pos[1] + (depth - thick) / 2, pos[2]), mat=mat),
            _box((length, thick, width), (pos[0], pos[1] - (depth - thick) / 2, pos[2]), mat=mat),
        ]
    else:
        parts = [
            _box((thick, depth - 2 * thick, length), pos, mat=mat),
            _box((width, thick, length), (pos[0], pos[1] + (depth - thick) / 2, pos[2]), mat=mat),
            _box((width, thick, length), (pos[0], pos[1] - (depth - thick) / 2, pos[2]), mat=mat),
        ]
    return parts


def _add_named_group(scene: trimesh.Scene, name: str, meshes: Iterable[trimesh.Trimesh]) -> None:
    """Group meshes by material under a clean named GLTF node so live highlighting works."""
    by_mat: dict[str, list[trimesh.Trimesh]] = {}
    mat_refs: dict[str, PBRMaterial] = {}
    for m in meshes:
        mat = getattr(m.visual, "material", None)
        key = mat.name if mat and getattr(mat, "name", None) else "default"
        by_mat.setdefault(key, []).append(m)
        if mat:
            mat_refs[key] = mat
    parent = name
    if parent not in scene.graph.nodes:
        scene.graph.update(frame_to=parent, frame_from=scene.graph.base_frame)
    for idx, (mat_key, group) in enumerate(by_mat.items()):
        merged = trimesh.util.concatenate(group) if len(group) > 1 else group[0]
        if mat_key in mat_refs:
            _apply_box_uv(merged, mat_refs[mat_key], 0.25 if getattr(mat_refs[mat_key], "baseColorTexture", None) else 1.0)
        geom_name = f"{parent}__{mat_key}"
        scene.add_geometry(merged, node_name=geom_name, geom_name=geom_name, parent_node_name=parent)


def _export_scene(scene: trimesh.Scene, filename: str) -> dict:
    out_path = OUT_DIR / filename
    data = scene.export(file_type="glb")
    out_path.write_bytes(data)
    sha256 = hashlib.sha256(data).hexdigest()
    total_verts = sum(len(g.vertices) for g in scene.geometry.values())
    total_faces = sum(len(g.faces) for g in scene.geometry.values())
    return {
        "file": filename,
        "path": f"/models/{filename}",
        "bytes": len(data),
        "vertices": int(total_verts),
        "triangles": int(total_faces),
        "nodes": len(scene.graph.nodes),
        "sha256": sha256,
        "license": "MIT (original parametric CAD/BIM geometry generated by generate_site_assets.py)",
    }


# ==============================================================================
# Shared PBR Material Library
# ==============================================================================

MAT_CONCRETE = _make_concrete_material("concrete_cast", (166, 172, 180), 0.86)
MAT_CONCRETE_DARK = _make_concrete_material("concrete_dark", (112, 118, 126), 0.90)
MAT_CONCRETE_CORE = _make_concrete_material("concrete_core", (142, 148, 156), 0.88)
MAT_STEEL = _solid_material("steel_structural", (74, 86, 102, 255), metallic=0.82, roughness=0.38)
MAT_STEEL_LIGHT = _solid_material("steel_galvanized", (175, 184, 194, 255), metallic=0.80, roughness=0.32)
MAT_REBAR = _solid_material("steel_rebar", (92, 62, 48, 255), metallic=0.72, roughness=0.58)
MAT_CHROME = _solid_material("chrome_hydraulic", (222, 230, 238, 255), metallic=0.96, roughness=0.14)
MAT_GLASS = _solid_material("glass_curtainwall", (26, 78, 118, 188), metallic=0.25, roughness=0.08, alpha_mode="BLEND")
MAT_MULLION = _solid_material("alu_mullion", (32, 40, 52, 255), metallic=0.78, roughness=0.28)
MAT_YELLOW = _solid_material("paint_crane_yellow", (236, 172, 18, 255), metallic=0.28, roughness=0.40)
MAT_AMBER_SAFETY = _solid_material("paint_safety_orange", (238, 108, 22, 255), metallic=0.15, roughness=0.48)
MAT_SAFETY_NET = _solid_material("mesh_safety_net", (14, 116, 144, 155), metallic=0.0, roughness=0.92, alpha_mode="BLEND")
MAT_BEACON_RED = _solid_material("beacon_red", (255, 42, 42, 255), metallic=0.1, roughness=0.2, emissive=(255, 36, 36))
MAT_CAB_DARK = _solid_material("cab_dark", (28, 34, 44, 255), metallic=0.45, roughness=0.42)
MAT_RUBBER = _solid_material("rubber_tire", (26, 28, 32, 255), metallic=0.02, roughness=0.88)
MAT_EXC_GOLD = _solid_material("excavator_gold", (224, 156, 14, 255), metallic=0.32, roughness=0.38)
MAT_TRUCK_WHITE = _solid_material("truck_white", (224, 230, 236, 255), metallic=0.25, roughness=0.34)
MAT_TRUCK_BED = _solid_material("truck_bed_blue", (38, 74, 118, 255), metallic=0.40, roughness=0.46)
MAT_ASPHALT = _make_asphalt_material()
MAT_SOIL = _make_soil_material()
MAT_WOOD = _make_wood_material()
MAT_CORR_NAVY = _make_corrugated_material("corrugated_navy", (30, 62, 98))
MAT_CORR_SLATE = _make_corrugated_material("corrugated_slate", (74, 86, 100))
MAT_HAZARD_YB = _make_hazard_material("hazard_yellow_black", (244, 178, 12), (24, 26, 30))
MAT_HAZARD_RW = _make_hazard_material("hazard_red_white", (210, 42, 42), (235, 238, 242))
MAT_LINE_YELLOW = _solid_material("road_line_yellow", (240, 192, 44, 255), metallic=0.0, roughness=0.72)
MAT_PIPE_GREEN = _solid_material("pipe_hvac_green", (36, 134, 102, 255), metallic=0.55, roughness=0.42)
MAT_PIPE_CYAN = _solid_material("pipe_water_cyan", (22, 138, 182, 255), metallic=0.55, roughness=0.40)
MAT_HIGHVIS = _solid_material("ppe_highvis", (214, 238, 32, 255), metallic=0.0, roughness=0.75)
MAT_HELMET_WHITE = _solid_material("ppe_helmet_white", (242, 245, 248, 255), metallic=0.1, roughness=0.35)
MAT_SKIN = _solid_material("worker_skin", (196, 152, 118, 255), metallic=0.0, roughness=0.7)
MAT_DENIM = _solid_material("worker_workwear", (40, 56, 78, 255), metallic=0.0, roughness=0.88)
MAT_SOLAR = _solid_material("solar_panel", (18, 34, 68, 255), metallic=0.72, roughness=0.18)


# ==============================================================================
# 1. Multi-Story Reinforced Concrete & Steel Construction Tower
# ==============================================================================

def build_construction_tower() -> dict:
    scene = trimesh.Scene()
    w, d = 24.0, 16.0
    col_x = [-11.4, -5.7, 0.0, 5.7, 11.4]
    col_z = [-7.4, -2.5, 2.5, 7.4]
    floor_h = 3.6
    n_floors = 6  # Floors 1..5 completed/partial + Floor 6 active deck

    # Foundation Raft + Grade Beams + Anchor Piers
    found_meshes = [
        _box((w + 2.8, 0.9, d + 2.8), (0, -0.45, 0), mat=MAT_CONCRETE_DARK, uv_scale=0.15),
        _box((w + 1.2, 0.5, d + 1.2), (0, 0.15, 0), mat=MAT_CONCRETE, uv_scale=0.18),
    ]
    for cx in col_x:
        for cz in col_z:
            found_meshes.append(_box((1.35, 0.55, 1.35), (cx, 0.28, cz), mat=MAT_CONCRETE_DARK))
    _add_named_group(scene, "CT-FOUND", found_meshes)

    # Central Reinforced Concrete Elevator & Stair Core
    core_h = n_floors * floor_h + 2.4
    core_w, core_d, wall_t = 5.6, 4.8, 0.35
    core_meshes = [
        # Back wall
        _box((core_w, core_h, wall_t), (0, core_h / 2, -core_d / 2 + wall_t / 2), mat=MAT_CONCRETE_CORE, uv_scale=0.16),
        # Side walls
        _box((wall_t, core_h, core_d), (-core_w / 2 + wall_t / 2, core_h / 2, 0), mat=MAT_CONCRETE_CORE, uv_scale=0.16),
        _box((wall_t, core_h, core_d), (core_w / 2 - wall_t / 2, core_h / 2, 0), mat=MAT_CONCRETE_CORE, uv_scale=0.16),
        # Front piers (leaving elevator door openings)
        _box((1.4, core_h, wall_t), (-core_w / 2 + 0.7, core_h / 2, core_d / 2 - wall_t / 2), mat=MAT_CONCRETE_CORE),
        _box((1.4, core_h, wall_t), (core_w / 2 - 0.7, core_h / 2, core_d / 2 - wall_t / 2), mat=MAT_CONCRETE_CORE),
        # Core parapet roof slab
        _box((core_w + 0.4, 0.38, core_d + 0.4), (0, core_h + 0.19, 0), mat=MAT_CONCRETE_DARK),
        # Core interior stair flights hint & lift guides
        _strut((-1.2, 0.3, -1.6), (-1.2, core_h - 1.0, -1.6), 0.08, MAT_STEEL_LIGHT),
        _strut((1.2, 0.3, -1.6), (1.2, core_h - 1.0, -1.6), 0.08, MAT_STEEL_LIGHT),
    ]
    # Vertical core riser pipes (firefighting & HVAC)
    core_meshes.append(_cyl(0.14, core_h, (core_w / 2 + 0.28, core_h / 2, -1.2), sections=12, axis="y", mat=MAT_PIPE_GREEN))
    core_meshes.append(_cyl(0.12, core_h, (core_w / 2 + 0.62, core_h / 2, -1.2), sections=12, axis="y", mat=MAT_PIPE_CYAN))
    # Horizontal spandrels above elevator doors
    for fl in range(n_floors):
        y_top = fl * floor_h + 2.9
        core_meshes.append(_box((core_w - 2.6, 0.85, wall_t + 0.04), (0, y_top + 0.42, core_d / 2 - wall_t / 2), mat=MAT_CONCRETE))
    _add_named_group(scene, "CT-CORE", core_meshes)

    # Floors 1..6 (individually named so floor isolation & exploded view work natively!)
    for fl in range(1, n_floors + 1):
        y0 = (fl - 1) * floor_h + 0.4
        y_slab = y0 + floor_h - 0.16
        meshes: list[trimesh.Trimesh] = []

        # Structural steel I-beam / concrete columns
        for cx in col_x:
            for cz in col_z:
                # Skip inside central core
                if abs(cx) < 2.2 and abs(cz) < 2.2:
                    continue
                if abs(cx) > 10.0 or abs(cz) > 6.0:
                    # Perimeter steel H-columns on upper floors, encased RC below
                    if fl <= 3:
                        meshes.append(_box((0.52, floor_h - 0.3, 0.52), (cx, y0 + floor_h / 2, cz), mat=MAT_CONCRETE))
                    else:
                        meshes.extend(_i_beam(floor_h - 0.3, 0.46, 0.34, 0.06, (cx, y0 + floor_h / 2, cz), axis="y", mat=MAT_STEEL))
                else:
                    meshes.append(_box((0.46, floor_h - 0.3, 0.46), (cx, y0 + floor_h / 2, cz), mat=MAT_CONCRETE))

        # Horizontal perimeter steel beams
        beam_y = y_slab - 0.24
        for cz in (col_z[0], col_z[-1]):
            meshes.extend(_i_beam(w - 0.8, 0.38, 0.22, 0.04, (0, beam_y, cz), axis="x", mat=MAT_STEEL))
        for cx in (col_x[0], col_x[-1]):
            meshes.extend(_i_beam(d - 0.8, 0.38, 0.22, 0.04, (cx, beam_y, 0), axis="z", mat=MAT_STEEL))

        # Floor slab (Floors 1-5 full slab, Floor 6 partial active pouring deck)
        if fl < 6:
            meshes.append(_box((w, 0.28, d), (0, y_slab, 0), mat=MAT_CONCRETE, uv_scale=0.18))
            # Architectural cantilevered balcony slabs on south facade
            meshes.append(_box((10.0, 0.20, 1.8), (-6.0, y_slab, d / 2 + 0.85), mat=MAT_CONCRETE))
            meshes.append(_box((10.0, 0.20, 1.8), (6.0, y_slab, d / 2 + 0.85), mat=MAT_CONCRETE))
        else:
            # Active top deck: west half poured, east half open steel deck + rebar starters!
            meshes.append(_box((w * 0.54, 0.26, d), (-w * 0.23, y_slab, 0), mat=MAT_CONCRETE, uv_scale=0.18))
            # Exposed steel joists on east half
            for jz in np.linspace(-6.8, 6.8, 7):
                meshes.extend(_i_beam(w * 0.46, 0.24, 0.14, 0.03, (w * 0.27, y_slab - 0.08, jz), axis="x", mat=MAT_STEEL))
            # Exposed rebar starter bundles rising from columns on Floor 6
            for cx in col_x:
                for cz in col_z:
                    for ox in (-0.12, 0.12):
                        for oz in (-0.12, 0.12):
                            meshes.append(_cyl(0.025, 1.35, (cx + ox, y_slab + 0.72, cz + oz), sections=6, axis="y", mat=MAT_REBAR))
            # Slab shoring props under newly poured deck
            for px in (-9.5, -5.0, -1.5):
                for pz in (-5.0, 0.0, 5.0):
                    meshes.append(_cyl(0.045, floor_h - 0.35, (px, y0 + floor_h / 2, pz), sections=8, axis="y", mat=MAT_YELLOW))

        # Curtain wall glazing + aluminum mullions on Floors 1-3 (completed envelope!)
        if fl <= 3:
            gh = floor_h - 0.36
            gy = y0 + gh / 2 + 0.12
            # South & North glass facades
            for side_z in (d / 2 - 0.06, -d / 2 + 0.06):
                meshes.append(_box((w - 0.6, gh, 0.06), (0, gy, side_z), mat=MAT_GLASS))
                for mx in np.linspace(-w / 2 + 0.6, w / 2 - 0.6, 11):
                    meshes.append(_box((0.10, gh + 0.1, 0.16), (mx, gy, side_z), mat=MAT_MULLION))
                meshes.append(_box((w - 0.4, 0.10, 0.16), (0, y0 + gh * 0.55, side_z), mat=MAT_MULLION))
            # East & West partial glazing
            for side_x in (w / 2 - 0.06, -w / 2 + 0.06):
                meshes.append(_box((0.06, gh, d - 0.6), (side_x, gy, 0), mat=MAT_GLASS))
                for mz in np.linspace(-d / 2 + 0.6, d / 2 - 0.6, 7):
                    meshes.append(_box((0.16, gh + 0.1, 0.10), (side_x, gy, mz), mat=MAT_MULLION))
        elif fl == 4:
            # Half-installed glazing on Floor 4 (visualizing active envelope progress!)
            gh = floor_h - 0.36
            gy = y0 + gh / 2 + 0.12
            meshes.append(_box((w * 0.52, gh, 0.06), (-w * 0.24, gy, d / 2 - 0.06), mat=MAT_GLASS))
            for mx in np.linspace(-w / 2 + 0.6, 0.2, 6):
                meshes.append(_box((0.10, gh + 0.1, 0.16), (mx, gy, d / 2 - 0.06), mat=MAT_MULLION))

        # Safety guardrails & toe-boards on open upper floors (4, 5, 6)
        if fl >= 4:
            ry = y_slab + 0.14
            for side_z in (d / 2 + 0.04, -d / 2 - 0.04):
                meshes.append(_box((w, 0.18, 0.04), (0, ry + 0.09, side_z), mat=MAT_YELLOW))
                meshes.append(_strut((-w / 2, ry + 1.05, side_z), (w / 2, ry + 1.05, side_z), 0.032, MAT_AMBER_SAFETY))
                meshes.append(_strut((-w / 2, ry + 0.58, side_z), (w / 2, ry + 0.58, side_z), 0.025, MAT_AMBER_SAFETY))
                for px in np.linspace(-w / 2, w / 2, 13):
                    meshes.append(_strut((px, ry, side_z), (px, ry + 1.12, side_z), 0.028, MAT_AMBER_SAFETY))
            for side_x in (w / 2 + 0.04, -w / 2 - 0.04):
                meshes.append(_box((0.04, 0.18, d), (side_x, ry + 0.09, 0), mat=MAT_YELLOW))
                meshes.append(_strut((side_x, ry + 1.05, -d / 2), (side_x, ry + 1.05, d / 2), 0.032, MAT_AMBER_SAFETY))
                for pz in np.linspace(-d / 2, d / 2, 9):
                    meshes.append(_strut((side_x, ry, pz), (side_x, ry + 1.12, pz), 0.028, MAT_AMBER_SAFETY))

        # Exterior MEP ductwork on Floor 2-3 interior ceiling hint
        if fl in (2, 3, 5):
            meshes.append(_box((w - 6.0, 0.36, 0.65), (0, y_slab - 0.48, -4.8), mat=MAT_STEEL_LIGHT))
            meshes.append(_cyl(0.11, w - 5.0, (0, y_slab - 0.45, 4.9), sections=10, axis="x", mat=MAT_PIPE_CYAN))

        _add_named_group(scene, f"CT-FL{fl}", meshes)

    # Rooftop MEP Chiller Skid & Solar Pilot Array
    roof_y = n_floors * floor_h + 0.56
    mep_meshes = [
        _box((4.2, 0.22, 2.2), (-6.2, roof_y, -3.5), mat=MAT_STEEL),
        _box((1.8, 1.35, 1.6), (-7.1, roof_y + 0.78, -3.5), mat=MAT_STEEL_LIGHT),
        _box((1.6, 1.15, 1.5), (-5.1, roof_y + 0.68, -3.5), mat=MAT_STEEL_LIGHT),
        _cyl(0.52, 0.26, (-7.1, roof_y + 1.55, -3.5), sections=16, axis="y", mat=MAT_CAB_DARK),
        _cyl(0.45, 0.24, (-5.1, roof_y + 1.38, -3.5), sections=16, axis="y", mat=MAT_CAB_DARK),
        # Tilt solar pilot panels
        _box((2.4, 0.08, 1.4), (-6.8, roof_y + 0.65, 3.6), rot=trimesh.transformations.rotation_matrix(0.32, [1, 0, 0]), mat=MAT_SOLAR),
        _box((2.4, 0.08, 1.4), (-3.8, roof_y + 0.65, 3.6), rot=trimesh.transformations.rotation_matrix(0.32, [1, 0, 0]), mat=MAT_SOLAR),
        _strut((-7.8, roof_y, 3.1), (-7.8, roof_y + 0.48, 3.1), 0.04, MAT_STEEL),
        _strut((-5.8, roof_y, 3.1), (-5.8, roof_y + 0.48, 3.1), 0.04, MAT_STEEL),
        # 5G Private/Enterprise Macro/CPE Mast on core roof
        _cyl(0.08, 3.2, (2.2, core_h + 1.95, 1.8), sections=12, axis="y", mat=MAT_STEEL_LIGHT),
        _box((0.28, 1.05, 0.14), (2.2, core_h + 3.05, 1.95), mat=MAT_TRUCK_WHITE),
        _box((0.14, 1.05, 0.28), (2.36, core_h + 3.05, 1.8), mat=MAT_TRUCK_WHITE),
        _cyl(0.08, 0.12, (2.2, core_h + 3.62, 1.8), sections=10, axis="y", mat=MAT_BEACON_RED),
    ]
    _add_named_group(scene, "CT-MEP-ROOF", mep_meshes)

    # Exterior Tubular Steel Scaffolding (West Facade — Active Construction Safety)
    scaf_meshes: list[trimesh.Trimesh] = []
    sx_in, sx_out = -w / 2 - 0.55, -w / 2 - 1.85
    sz_posts = np.linspace(-7.6, 7.6, 7)
    levels = 6
    scaf_h = levels * 2.85 + 1.0
    # Vertical standards
    for sz in sz_posts:
        scaf_meshes.append(_strut((sx_in, 0, sz), (sx_in, scaf_h, sz), 0.04, MAT_STEEL_LIGHT, 8))
        scaf_meshes.append(_strut((sx_out, 0, sz), (sx_out, scaf_h, sz), 0.04, MAT_STEEL_LIGHT, 8))
    # Horizontal ledgers, timber decks, diagonal cross-braces & safety netting
    for lv in range(1, levels + 1):
        ly = lv * 2.85
        scaf_meshes.append(_strut((sx_in, ly, sz_posts[0]), (sx_in, ly, sz_posts[-1]), 0.032, MAT_STEEL_LIGHT, 8))
        scaf_meshes.append(_strut((sx_out, ly, sz_posts[0]), (sx_out, ly, sz_posts[-1]), 0.032, MAT_STEEL_LIGHT, 8))
        scaf_meshes.append(_strut((sx_out, ly + 0.95, sz_posts[0]), (sx_out, ly + 0.95, sz_posts[-1]), 0.025, MAT_AMBER_SAFETY, 6))
        # Timber plank walkway
        scaf_meshes.append(_box((1.12, 0.06, 15.2), ((sx_in + sx_out) / 2, ly + 0.04, 0), mat=MAT_WOOD, uv_scale=0.35))
        # Cross bracing on alternating bays
        for bi in range(0, len(sz_posts) - 1):
            z1, z2 = sz_posts[bi], sz_posts[bi + 1]
            scaf_meshes.append(_strut((sx_out, ly - 2.85, z1), (sx_out, ly, z2), 0.022, MAT_STEEL, 6))
            if bi % 2 == 0:
                scaf_meshes.append(_strut((sx_out, ly, z1), (sx_out, ly - 2.85, z2), 0.022, MAT_STEEL, 6))
    # Semi-transparent safety debris netting along outer face
    scaf_meshes.append(_box((0.03, scaf_h - 3.0, 15.2), (sx_out - 0.06, scaf_h / 2 + 0.8, 0), mat=MAT_SAFETY_NET))
    _add_named_group(scene, "CT-SCAF-W", scaf_meshes)

    return _export_scene(scene, "construction_site_tower.glb")


# ==============================================================================
# 2. Articulated Latticed Tower Crane (TC-6015 inspired)
# ==============================================================================

def build_tower_crane() -> dict:
    scene = trimesh.Scene()
    meshes: list[trimesh.Trimesh] = []

    # Concrete cross-base + ballast slabs
    meshes.append(_box((6.2, 0.65, 1.4), (0, 0.32, 0), mat=MAT_CONCRETE_DARK))
    meshes.append(_box((1.4, 0.65, 6.2), (0, 0.32, 0), mat=MAT_CONCRETE_DARK))
    for ox in (-2.0, 2.0):
        meshes.append(_box((1.1, 0.9, 1.1), (ox, 1.05, 0), mat=MAT_CONCRETE))
    for oz in (-2.0, 2.0):
        meshes.append(_box((1.1, 0.9, 1.1), (0, 1.05, oz), mat=MAT_CONCRETE))
    # Diagonal base legs
    for sx in (-1, 1):
        for sz in (-1, 1):
            meshes.append(_strut((sx * 1.9, 0.65, sz * 0.4), (sx * 0.72, 3.6, sz * 0.72), 0.14, MAT_YELLOW))

    # Latticed steel mast (height = 31.5 m)
    mw = 0.72
    mast_h = 31.5
    bay = 2.25
    n_bays = int(mast_h / bay)
    corners = [(-mw, -mw), (mw, -mw), (mw, mw), (-mw, mw)]
    for cx, cz in corners:
        meshes.append(_strut((cx, 0.65, cz), (cx, mast_h, cz), 0.095, MAT_YELLOW, 8))
    for i in range(n_bays):
        y0, y1 = 0.65 + i * bay, 0.65 + (i + 1) * bay
        for j in range(4):
            a = corners[j]
            b = corners[(j + 1) % 4]
            meshes.append(_strut((a[0], y1, a[1]), (b[0], y1, b[1]), 0.048, MAT_YELLOW, 6))
            if (i + j) % 2 == 0:
                meshes.append(_strut((a[0], y0, a[1]), (b[0], y1, b[1]), 0.042, MAT_YELLOW, 6))
            else:
                meshes.append(_strut((b[0], y0, b[1]), (a[0], y1, a[1]), 0.042, MAT_YELLOW, 6))

    # Slewing ring & climbing cage platform
    top_y = mast_h
    meshes.append(_cyl(1.05, 0.55, (0, top_y + 0.25, 0), sections=20, axis="y", mat=MAT_STEEL))
    meshes.append(_box((2.5, 0.14, 2.5), (0, top_y + 0.62, 0), mat=MAT_STEEL_LIGHT))

    # Glazed Operator Cab
    cab_x, cab_y, cab_z = 0.1, top_y + 1.85, 1.35
    meshes.append(_box((1.55, 2.15, 1.45), (cab_x, cab_y, cab_z), mat=MAT_YELLOW))
    meshes.append(_box((1.36, 1.25, 0.08), (cab_x, cab_y + 0.22, cab_z + 0.72), mat=MAT_GLASS))
    meshes.append(_box((0.08, 1.25, 1.15), (cab_x + 0.78, cab_y + 0.22, cab_z), mat=MAT_GLASS))
    meshes.append(_box((0.08, 1.25, 1.15), (cab_x - 0.78, cab_y + 0.22, cab_z), mat=MAT_GLASS))
    meshes.append(_box((0.42, 0.45, 0.35), (cab_x - 0.55, cab_y + 0.3, cab_z - 0.85), mat=MAT_STEEL_LIGHT))

    # Apex A-Frame Tower Head
    apex_y = top_y + 6.4
    meshes.append(_strut((-0.72, top_y + 0.6, -0.72), (0, apex_y, -0.25), 0.11, MAT_YELLOW))
    meshes.append(_strut((0.72, top_y + 0.6, -0.72), (0, apex_y, -0.25), 0.11, MAT_YELLOW))
    meshes.append(_strut((-0.72, top_y + 0.6, 0.72), (0, apex_y, 0.25), 0.11, MAT_YELLOW))
    meshes.append(_strut((0.72, top_y + 0.6, 0.72), (0, apex_y, 0.25), 0.11, MAT_YELLOW))
    meshes.append(_box((0.65, 0.55, 0.85), (0, apex_y, 0), mat=MAT_STEEL))
    # Aviation obstruction beacon
    meshes.append(_cyl(0.14, 0.24, (0, apex_y + 0.55, 0), sections=12, axis="y", mat=MAT_BEACON_RED))

    # Triangular Latticed Forward Jib (length = 34 m along +X)
    jib_y = top_y + 1.55
    jib_len = 34.0
    jib_bay = 2.0
    n_jb = int(jib_len / jib_bay)
    top_ch = (jib_y + 1.45, 0.0)
    bot_l = (jib_y, -0.68)
    bot_r = (jib_y, 0.68)
    meshes.append(_strut((0, top_ch[0], top_ch[1]), (jib_len, top_ch[0], top_ch[1]), 0.075, MAT_YELLOW))
    meshes.append(_strut((0, bot_l[0], bot_l[1]), (jib_len, bot_l[0], bot_l[1]), 0.07, MAT_YELLOW))
    meshes.append(_strut((0, bot_r[0], bot_r[1]), (jib_len, bot_r[0], bot_r[1]), 0.07, MAT_YELLOW))
    for i in range(n_jb):
        x0, x1 = i * jib_bay, (i + 1) * jib_bay
        # Cross tie
        meshes.append(_strut((x1, bot_l[0], bot_l[1]), (x1, bot_r[0], bot_r[1]), 0.036, MAT_YELLOW, 6))
        # Diagonal web struts both sides
        meshes.append(_strut((x0, bot_l[0], bot_l[1]), (x1, top_ch[0], top_ch[1]), 0.035, MAT_YELLOW, 6))
        meshes.append(_strut((x0, bot_r[0], bot_r[1]), (x1, top_ch[0], top_ch[1]), 0.035, MAT_YELLOW, 6))
        meshes.append(_strut((x1, bot_l[0], bot_l[1]), (x1, top_ch[0], top_ch[1]), 0.032, MAT_YELLOW, 6))
        meshes.append(_strut((x1, bot_r[0], bot_r[1]), (x1, top_ch[0], top_ch[1]), 0.032, MAT_YELLOW, 6))
    # Jib tip beacon
    meshes.append(_cyl(0.11, 0.20, (jib_len, top_ch[0] + 0.16, 0), sections=10, axis="y", mat=MAT_BEACON_RED))

    # Counter-Jib (-X, length = 11 m) + Concrete Counterweights + Hoist Motor
    cj_len = -11.2
    meshes.append(_strut((0, jib_y, -0.68), (cj_len, jib_y, -0.68), 0.10, MAT_YELLOW))
    meshes.append(_strut((0, jib_y, 0.68), (cj_len, jib_y, 0.68), 0.10, MAT_YELLOW))
    meshes.append(_box((11.0, 0.12, 1.48), (-5.5, jib_y - 0.06, 0), mat=MAT_STEEL_LIGHT))
    # Handrails along counter-jib
    meshes.append(_strut((0, jib_y + 0.95, -0.72), (cj_len, jib_y + 0.95, -0.72), 0.025, MAT_AMBER_SAFETY))
    meshes.append(_strut((0, jib_y + 0.95, 0.72), (cj_len, jib_y + 0.95, 0.72), 0.025, MAT_AMBER_SAFETY))
    # Counterweight concrete slabs
    for idx in range(4):
        meshes.append(_box((0.55, 1.65, 2.35), (-8.4 - idx * 0.68, jib_y + 0.75, 0), mat=MAT_CONCRETE))
    # Hoist winch housing
    meshes.append(_box((2.1, 1.25, 1.35), (-3.8, jib_y + 0.65, 0), mat=MAT_STEEL))
    meshes.append(_cyl(0.45, 1.1, (-3.8, jib_y + 0.65, 0), sections=14, axis="z", mat=MAT_CAB_DARK))

    # Pendant tension tie-bars / cables from apex to jib & counter-jib
    meshes.append(_strut((0, apex_y, -0.18), (15.0, top_ch[0], 0), 0.038, MAT_STEEL_LIGHT, 8))
    meshes.append(_strut((0, apex_y, 0.18), (27.5, top_ch[0], 0), 0.034, MAT_STEEL_LIGHT, 8))
    meshes.append(_strut((0, apex_y, -0.22), (-9.6, jib_y + 0.3, -0.58), 0.045, MAT_STEEL_LIGHT, 8))
    meshes.append(_strut((0, apex_y, 0.22), (-9.6, jib_y + 0.3, 0.58), 0.045, MAT_STEEL_LIGHT, 8))

    # Trolley + Wire Ropes + Hook Block
    trolley_x = 18.5
    meshes.append(_box((1.35, 0.42, 1.55), (trolley_x, jib_y - 0.18, 0), mat=MAT_AMBER_SAFETY))
    hook_y = jib_y - 12.5
    meshes.append(_strut((trolley_x - 0.18, jib_y - 0.35, 0), (trolley_x - 0.12, hook_y + 0.6, 0), 0.02, MAT_STEEL_LIGHT, 6))
    meshes.append(_strut((trolley_x + 0.18, jib_y - 0.35, 0), (trolley_x + 0.12, hook_y + 0.6, 0), 0.02, MAT_STEEL_LIGHT, 6))
    meshes.append(_box((0.52, 0.72, 0.32), (trolley_x, hook_y + 0.32, 0), mat=MAT_HAZARD_YB, uv_scale=1.2))
    meshes.append(_cyl(0.18, 0.22, (trolley_x, hook_y - 0.12, 0), sections=12, axis="z", mat=MAT_STEEL))
    # Hook curvature
    meshes.append(_strut((trolley_x, hook_y - 0.15, 0), (trolley_x, hook_y - 0.55, 0), 0.06, MAT_AMBER_SAFETY))
    meshes.append(_strut((trolley_x, hook_y - 0.55, 0), (trolley_x + 0.28, hook_y - 0.62, 0), 0.055, MAT_AMBER_SAFETY))
    meshes.append(_strut((trolley_x + 0.28, hook_y - 0.62, 0), (trolley_x + 0.32, hook_y - 0.32, 0), 0.048, MAT_AMBER_SAFETY))

    _add_named_group(scene, "CT-CRANE-01", meshes)
    return _export_scene(scene, "tower_crane_tc6015.glb")


# ==============================================================================
# 3. Hydraulic Crawler Excavator (PC200 class)
# ==============================================================================

def build_excavator() -> dict:
    scene = trimesh.Scene()
    meshes: list[trimesh.Trimesh] = []

    # Twin Crawler Tracks with front idler & rear drive sprocket drums
    for tz in (-1.05, 1.05):
        meshes.append(_box((3.85, 0.68, 0.62), (0, 0.44, tz), mat=MAT_CAB_DARK))
        meshes.append(_cyl(0.42, 0.68, (-1.92, 0.42, tz), sections=16, axis="z", mat=MAT_RUBBER))
        meshes.append(_cyl(0.42, 0.68, (1.92, 0.42, tz), sections=16, axis="z", mat=MAT_RUBBER))
        meshes.append(_box((3.85, 0.12, 0.68), (0, 0.80, tz), mat=MAT_RUBBER))
        meshes.append(_box((3.85, 0.12, 0.68), (0, 0.06, tz), mat=MAT_RUBBER))
        # Track grouser bars
        for gx in np.linspace(-1.7, 1.7, 12):
            meshes.append(_box((0.08, 0.06, 0.72), (gx, 0.87, tz), mat=MAT_STEEL))
        # Track rollers
        for rx in np.linspace(-1.3, 1.3, 5):
            meshes.append(_cyl(0.14, 0.56, (rx, 0.18, tz), sections=10, axis="z", mat=MAT_STEEL))
    # Undercarriage H-frame & slewing ring
    meshes.append(_box((1.9, 0.36, 1.75), (0, 0.65, 0), mat=MAT_CAB_DARK))
    meshes.append(_cyl(0.78, 0.32, (0, 0.96, 0), sections=20, axis="y", mat=MAT_STEEL))

    # Upper House / Engine Compartment / Counterweight
    meshes.append(_box((3.35, 1.02, 2.38), (-0.42, 1.56, 0), mat=MAT_EXC_GOLD))
    meshes.append(_box((0.88, 1.18, 2.48), (-2.12, 1.62, 0), mat=MAT_CAB_DARK))
    meshes.append(_box((0.55, 0.24, 2.1), (-2.56, 1.35, 0), mat=MAT_HAZARD_YB, uv_scale=1.0))
    # Exhaust stack & hydraulic cooler vent
    meshes.append(_cyl(0.075, 0.75, (-1.15, 2.42, -0.58), sections=10, axis="y", mat=MAT_STEEL))
    meshes.append(_box((1.1, 0.38, 0.08), (-0.8, 1.62, 1.21), mat=MAT_CAB_DARK))

    # Glazed ROPS Operator Cab
    meshes.append(_box((1.65, 1.58, 0.98), (0.58, 2.28, -0.68), mat=MAT_CAB_DARK))
    meshes.append(_box((1.35, 0.95, 1.02), (0.64, 2.38, -0.68), mat=MAT_GLASS))
    meshes.append(_box((1.72, 0.12, 1.04), (0.58, 3.08, -0.68), mat=MAT_EXC_GOLD))
    meshes.append(_cyl(0.09, 0.16, (0.45, 3.22, -0.68), sections=10, axis="y", mat=MAT_AMBER_SAFETY))

    # Articulated Boom (base -> elbow)
    p_boom0 = np.array([0.85, 1.55, 0.22])
    p_boom1 = np.array([3.35, 4.35, 0.22])
    p_boom2 = np.array([4.65, 3.95, 0.22])
    meshes.append(_strut(p_boom0, p_boom1, 0.26, MAT_EXC_GOLD, 8))
    meshes.append(_strut(p_boom1, p_boom2, 0.22, MAT_EXC_GOLD, 8))
    # Twin Hydraulic Boom Cylinders
    for oz in (-0.30, 0.30):
        c0 = np.array([1.2, 1.25, 0.22 + oz])
        c1 = np.array([2.15, 2.55, 0.22 + oz])
        c2 = np.array([2.68, 3.25, 0.22 + oz])
        meshes.append(_strut(c0, c1, 0.085, MAT_CAB_DARK, 10))
        meshes.append(_strut(c1, c2, 0.052, MAT_CHROME, 10))

    # Dipper Stick / Arm
    p_stick_top = np.array([4.35, 4.72, 0.22])
    p_stick_end = np.array([5.85, 1.15, 0.22])
    meshes.append(_strut(p_stick_top, p_stick_end, 0.17, MAT_EXC_GOLD, 8))
    # Stick Hydraulic Cylinder
    meshes.append(_strut([2.55, 4.25, 0.22], [3.55, 4.58, 0.22], 0.08, MAT_CAB_DARK, 10))
    meshes.append(_strut([3.55, 4.58, 0.22], [4.32, 4.72, 0.22], 0.048, MAT_CHROME, 10))
    # Bucket Hydraulic Cylinder
    meshes.append(_strut([4.68, 4.25, 0.22], [5.18, 2.95, 0.22], 0.072, MAT_CAB_DARK, 10))
    meshes.append(_strut([5.18, 2.95, 0.22], [5.68, 1.75, 0.22], 0.044, MAT_CHROME, 10))

    # Curved Digging Bucket + 5 Steel Teeth
    bx, by, bz = 5.55, 0.88, 0.22
    meshes.append(_box((1.05, 0.72, 1.12), (bx, by, bz), rot=trimesh.transformations.rotation_matrix(-0.45, [0, 0, 1]), mat=MAT_CAB_DARK))
    meshes.append(_box((0.92, 0.12, 1.12), (bx - 0.15, by - 0.34, bz), mat=MAT_STEEL))
    for tz in np.linspace(-0.44, 0.44, 5):
        meshes.append(_box((0.36, 0.08, 0.09), (bx - 0.72, by - 0.32, bz + tz), mat=MAT_STEEL_LIGHT))

    _add_named_group(scene, "CT-EXC-01", meshes)
    return _export_scene(scene, "excavator_pc200.glb")


# ==============================================================================
# 4. Heavy-Duty 6-Wheel Construction Dump Truck
# ==============================================================================

def build_dump_truck() -> dict:
    scene = trimesh.Scene()
    meshes: list[trimesh.Trimesh] = []

    # Ladder chassis frame
    for cz in (-0.58, 0.58):
        meshes.append(_box((7.2, 0.26, 0.18), (0, 0.86, cz), mat=MAT_CAB_DARK))
    for cx in (-2.5, -1.0, 0.5, 2.0):
        meshes.append(_box((0.20, 0.18, 1.16), (cx, 0.86, 0), mat=MAT_CAB_DARK))

    # 6 Detailed Wheels (front steer + dual rear tandem)
    axles = [2.45, -1.35, -2.65]
    for ax in axles:
        for sz in (-1.08, 1.08):
            meshes.append(_cyl(0.56, 0.36, (ax, 0.56, sz), sections=20, axis="z", mat=MAT_RUBBER))
            meshes.append(_cyl(0.32, 0.39, (ax, 0.56, sz), sections=16, axis="z", mat=MAT_STEEL_LIGHT))
            meshes.append(_cyl(0.14, 0.43, (ax, 0.56, sz), sections=10, axis="z", mat=MAT_CAB_DARK))
        meshes.append(_cyl(0.09, 2.15, (ax, 0.56, 0), sections=8, axis="z", mat=MAT_CAB_DARK))

    # Forward Cab
    meshes.append(_box((2.1, 1.85, 2.28), (2.42, 1.98, 0), mat=MAT_TRUCK_WHITE))
    meshes.append(_box((0.08, 0.88, 2.02), (3.46, 2.34, 0), mat=MAT_GLASS))
    meshes.append(_box((1.25, 0.72, 2.32), (2.68, 2.34, 0), mat=MAT_GLASS))
    # Front grille, steel bumper, headlights
    meshes.append(_box((0.12, 0.62, 1.48), (3.48, 1.48, 0), mat=MAT_CAB_DARK))
    meshes.append(_box((0.28, 0.42, 2.38), (3.55, 0.96, 0), mat=MAT_HAZARD_YB, uv_scale=1.1))
    meshes.append(_cyl(0.10, 0.14, (3.48, 1.24, -0.82), sections=10, axis="x", mat=MAT_HELMET_WHITE))
    meshes.append(_cyl(0.10, 0.14, (3.48, 1.24, 0.82), sections=10, axis="x", mat=MAT_HELMET_WHITE))
    # Exhaust stack & fuel tank
    meshes.append(_cyl(0.075, 2.3, (1.28, 2.15, -1.02), sections=10, axis="y", mat=MAT_CHROME))
    meshes.append(_cyl(0.28, 1.25, (0.55, 0.82, 0.98), sections=14, axis="x", mat=MAT_STEEL_LIGHT))
    # Roof warning beacon
    meshes.append(_cyl(0.09, 0.16, (2.42, 3.00, 0), sections=10, axis="y", mat=MAT_AMBER_SAFETY))

    # Ribbed Steel Dump Bed + Cab Shield + Tailgate + Soil Load
    meshes.append(_box((4.85, 0.16, 2.42), (-1.28, 1.15, 0), mat=MAT_TRUCK_BED))
    meshes.append(_box((4.85, 1.38, 0.14), (-1.28, 1.88, -1.16), mat=MAT_TRUCK_BED))
    meshes.append(_box((4.85, 1.38, 0.14), (-1.28, 1.88, 1.16), mat=MAT_TRUCK_BED))
    meshes.append(_box((0.14, 1.38, 2.42), (-3.65, 1.88, 0), mat=MAT_TRUCK_BED))
    meshes.append(_box((0.14, 1.65, 2.42), (1.10, 2.02, 0), mat=MAT_TRUCK_BED))
    # Cab shield visor
    meshes.append(_box((0.92, 0.12, 2.42), (1.52, 2.86, 0), mat=MAT_TRUCK_BED))
    # Vertical side stiffener ribs
    for rx in np.linspace(-3.2, 0.6, 7):
        meshes.append(_box((0.10, 1.28, 0.12), (rx, 1.88, -1.25), mat=MAT_STEEL))
        meshes.append(_box((0.10, 1.28, 0.12), (rx, 1.88, 1.25), mat=MAT_STEEL))
    # Hydraulic lift cylinder
    meshes.append(_strut((0.65, 0.92, 0), (1.02, 2.38, 0), 0.12, MAT_CHROME, 10))
    # Soil mound inside dump bed
    mound = trimesh.creation.icosphere(subdivisions=2, radius=1.0)
    mound.apply_scale([2.05, 0.62, 0.98])
    mound.apply_translation((-1.25, 2.32, 0))
    meshes.append(_apply_box_uv(mound, MAT_SOIL, 0.4))

    _add_named_group(scene, "CT-TRUCK-01", meshes)
    return _export_scene(scene, "dump_truck_hd.glb")


# ==============================================================================
# 5. Site Environment (Terrain, Roads, Office Containers, Barriers, Yard, MEP)
# ==============================================================================

def build_site_environment() -> dict:
    scene = trimesh.Scene()

    # Contoured Ground Pad & Asphalt Road Network
    env_meshes = [
        _box((118.0, 0.6, 98.0), (0, -0.32, 0), mat=MAT_SOIL, uv_scale=0.06),
        # Concrete compacted building workpad
        _box((34.0, 0.12, 26.0), (0, 0.01, 0), mat=MAT_CONCRETE_DARK, uv_scale=0.10),
        # Paved asphalt site loop roads
        _box((106.0, 0.14, 7.6), (0, 0.03, 21.5), mat=MAT_ASPHALT, uv_scale=0.12),
        _box((106.0, 0.14, 6.2), (0, 0.03, -21.0), mat=MAT_ASPHALT, uv_scale=0.12),
        _box((6.8, 0.14, 48.0), (26.5, 0.03, 0.2), mat=MAT_ASPHALT, uv_scale=0.12),
        _box((6.8, 0.14, 48.0), (-26.5, 0.03, 0.2), mat=MAT_ASPHALT, uv_scale=0.12),
    ]
    # Road yellow center dashes
    for lx in np.linspace(-46, 46, 19):
        env_meshes.append(_box((2.4, 0.02, 0.18), (lx, 0.11, 21.5), mat=MAT_LINE_YELLOW))
    # Concrete road curbs
    env_meshes.append(_box((106.0, 0.22, 0.35), (0, 0.12, 17.6), mat=MAT_CONCRETE))
    env_meshes.append(_box((106.0, 0.22, 0.35), (0, 0.12, 25.4), mat=MAT_CONCRETE))

    # Excavation pit berm near excavator (East-South quadrant)
    for ox, oz, sx, sz, sy in [
        (36.0, 12.0, 10.5, 0.85, 0.35),
        (36.0, 3.0, 10.5, 0.85, 0.35),
        (31.2, 7.5, 0.85, 9.2, 0.35),
        (40.8, 7.5, 0.85, 9.2, 0.35),
    ]:
        env_meshes.append(_box((sx, sy, sz), (ox, sy / 2, oz), mat=MAT_SOIL, uv_scale=0.25))

    # Site perimeter fence panels & entrance gate arch
    fence_x, fence_z = 48.0, 36.0
    for fx in np.linspace(-fence_x, fence_x, 25):
        env_meshes.append(_box((0.12, 2.2, 0.12), (fx, 1.1, -fence_z), mat=MAT_STEEL))
        env_meshes.append(_box((0.12, 2.2, 0.12), (fx, 1.1, fence_z), mat=MAT_STEEL))
        if abs(fx) > 5.0:
            env_meshes.append(_box((3.85, 1.75, 0.06), (fx + 1.9, 1.05, -fence_z), mat=MAT_CORR_SLATE, uv_scale=0.5))
    for fz in np.linspace(-fence_z, fence_z, 19):
        env_meshes.append(_box((0.12, 2.2, 0.12), (-fence_x, 1.1, fz), mat=MAT_STEEL))
        env_meshes.append(_box((0.12, 2.2, 0.12), (fence_x, 1.1, fz), mat=MAT_STEEL))
        env_meshes.append(_box((0.06, 1.75, 3.85), (-fence_x, 1.05, fz + 1.9), mat=MAT_CORR_SLATE, uv_scale=0.5))
        env_meshes.append(_box((0.06, 1.75, 3.85), (fence_x, 1.05, fz + 1.9), mat=MAT_CORR_SLATE, uv_scale=0.5))
    # Main gate arch on south
    env_meshes.append(_box((0.55, 5.2, 0.55), (-4.6, 2.6, fence_z), mat=MAT_YELLOW))
    env_meshes.append(_box((0.55, 5.2, 0.55), (4.6, 2.6, fence_z), mat=MAT_YELLOW))
    env_meshes.append(_box((10.2, 0.85, 0.65), (0, 5.1, fence_z), mat=MAT_CORR_NAVY))

    _add_named_group(scene, "CT-SITE-GROUND", env_meshes)

    # 2-Story Stacked Corrugated Site Office Containers + Staircase
    off_meshes: list[trimesh.Trimesh] = []
    ox, oz = -38.0, -7.0
    for lv in range(2):
        cy = 1.45 + lv * 2.95
        off_meshes.append(_box((12.0, 2.8, 3.4), (ox, cy, oz), mat=MAT_CORR_NAVY, uv_scale=0.35))
        off_meshes.append(_box((12.0, 2.8, 3.4), (ox, cy, oz + 3.6), mat=MAT_CORR_SLATE, uv_scale=0.35))
        # Structural corner frames
        for fx in (-6.0, 6.0):
            for fz in (-1.7, 1.7, 1.9, 5.3):
                off_meshes.append(_box((0.20, 2.88, 0.20), (ox + fx, cy, oz + fz), mat=MAT_TRUCK_WHITE))
        # Recessed windows & frames facing site (+X)
        for wx_z in (-0.4, 0.9, 3.1, 4.4):
            off_meshes.append(_box((0.10, 1.15, 1.35), (ox + 6.02, cy + 0.12, oz + wx_z), mat=MAT_GLASS))
            off_meshes.append(_box((0.14, 1.25, 0.08), (ox + 6.04, cy + 0.12, oz + wx_z - 0.68), mat=MAT_TRUCK_WHITE))
            off_meshes.append(_box((0.14, 1.25, 0.08), (ox + 6.04, cy + 0.12, oz + wx_z + 0.68), mat=MAT_TRUCK_WHITE))
        # Split AC condenser boxes on rear wall
        off_meshes.append(_box((0.45, 0.62, 0.92), (ox - 6.25, cy - 0.4, oz + 0.2), mat=MAT_TRUCK_WHITE))
    # Steel exterior staircase & upper landing
    off_meshes.append(_box((1.6, 0.14, 7.2), (ox + 6.85, 2.95, oz + 1.8), mat=MAT_STEEL_LIGHT))
    off_meshes.append(_strut((ox + 7.6, 2.95 + 1.0, oz - 1.7), (ox + 7.6, 2.95 + 1.0, oz + 5.3), 0.032, MAT_AMBER_SAFETY))
    for st in range(10):
        off_meshes.append(_box((1.35, 0.08, 0.32), (ox + 6.85, 0.3 + st * 0.28, oz + 5.4 + st * 0.36), mat=MAT_STEEL))
    _add_named_group(scene, "CT-OFFICE-01", off_meshes)

    # Jersey Safety Barriers (concrete + red/white chevron tops)
    bar_meshes: list[trimesh.Trimesh] = []
    for bx in np.linspace(-18, 18, 13):
        bar_meshes.append(_box((2.4, 0.85, 0.62), (bx, 0.42, 16.4), mat=MAT_CONCRETE))
        bar_meshes.append(_box((2.4, 0.18, 0.24), (bx, 0.92, 16.4), mat=MAT_HAZARD_RW, uv_scale=0.9))
    for bz in np.linspace(-14, 14, 9):
        bar_meshes.append(_box((0.62, 0.85, 2.4), (21.6, 0.42, bz), mat=MAT_CONCRETE))
        bar_meshes.append(_box((0.24, 0.18, 2.4), (21.6, 0.92, bz), mat=MAT_HAZARD_RW, uv_scale=0.9))
    _add_named_group(scene, "CT-BARRIERS", bar_meshes)

    # Material Laydown Yard (Rebar bundles, precast pipes, timber pallets, H-beams)
    yard_meshes: list[trimesh.Trimesh] = []
    yx, yz = -37.5, 11.5
    # Timber dunnage sleepers & rebar bundles
    for dz in (-1.2, 1.2):
        yard_meshes.append(_box((6.5, 0.16, 0.22), (yx, 0.10, yz + dz), mat=MAT_WOOD))
    for ri in range(6):
        for rj in range(3):
            yard_meshes.append(_cyl(0.065, 7.2, (yx, 0.25 + rj * 0.13, yz - 1.5 + ri * 0.55), sections=8, axis="x", mat=MAT_REBAR))
    # Precast concrete pipes with bell collars
    for pi in range(4):
        pz = yz + 3.2 + pi * 1.15
        yard_meshes.append(_cyl(0.42, 2.8, (yx + 1.5, 0.44, pz), sections=16, axis="x", mat=MAT_CONCRETE))
        yard_meshes.append(_cyl(0.48, 0.28, (yx + 0.12, 0.44, pz), sections=16, axis="x", mat=MAT_CONCRETE_DARK))
    # Palletized cement bags
    for bx in (-2.5, -0.4):
        yard_meshes.append(_box((1.5, 0.16, 1.2), (yx + bx, 0.08, yz + 4.4), mat=MAT_WOOD))
        yard_meshes.append(_box((1.35, 0.95, 1.05), (yx + bx, 0.64, yz + 4.4), mat=MAT_CONCRETE))
    _add_named_group(scene, "CT-LAYDOWN-YARD", yard_meshes)

    # Electrical Distribution Panel + Diesel Generator Enclosure + Floodlight Masts
    elec_meshes = [
        _box((1.6, 2.1, 0.72), (17.2, 1.05, -13.5), mat=MAT_STEEL_LIGHT),
        _box((1.2, 0.55, 0.06), (17.2, 1.48, -13.12), mat=MAT_HAZARD_YB, uv_scale=1.2),
        _box((3.8, 1.9, 1.55), (36.5, 0.98, -11.5), mat=MAT_CORR_SLATE, uv_scale=0.4),
        _box((3.9, 0.18, 1.65), (36.5, 1.98, -11.5), mat=MAT_CAB_DARK),
        _cyl(0.11, 1.1, (37.8, 2.55, -11.5), sections=10, axis="y", mat=MAT_STEEL),
        # Site Floodlight Mast
        _cyl(0.10, 9.5, (19.5, 4.75, 14.5), sections=12, axis="y", mat=MAT_STEEL_LIGHT),
        _box((1.4, 0.42, 0.25), (19.5, 9.6, 14.5), mat=MAT_CAB_DARK),
        _box((1.28, 0.28, 0.08), (19.5, 9.6, 14.34), mat=MAT_HELMET_WHITE),
    ]
    _add_named_group(scene, "CT-ELEC-01", elec_meshes)

    return _export_scene(scene, "site_environment.glb")


# ==============================================================================
# 6. Articulated PPE Construction Worker
# ==============================================================================

def build_worker_ppe() -> dict:
    scene = trimesh.Scene()
    meshes = [
        # Boots
        _box((0.14, 0.12, 0.28), (-0.11, 0.06, 0.04), mat=MAT_CAB_DARK),
        _box((0.14, 0.12, 0.28), (0.11, 0.06, 0.04), mat=MAT_CAB_DARK),
        # Legs
        _cyl(0.085, 0.80, (-0.11, 0.50, 0), sections=12, axis="y", mat=MAT_DENIM),
        _cyl(0.085, 0.80, (0.11, 0.50, 0), sections=12, axis="y", mat=MAT_DENIM),
        # Torso with High-Vis safety vest & reflective silver bands
        _box((0.42, 0.58, 0.26), (0, 1.18, 0), mat=MAT_HIGHVIS),
        _box((0.43, 0.06, 0.27), (0, 1.06, 0), mat=MAT_STEEL_LIGHT),
        _box((0.43, 0.06, 0.27), (0, 1.24, 0), mat=MAT_STEEL_LIGHT),
        # Arms
        _cyl(0.058, 0.54, (-0.28, 1.16, 0.04), sections=10, axis="y", mat=MAT_DENIM),
        _cyl(0.058, 0.54, (0.28, 1.16, 0.04), sections=10, axis="y", mat=MAT_DENIM),
        # Neck & Head
        _cyl(0.06, 0.10, (0, 1.50, 0), sections=10, axis="y", mat=MAT_SKIN),
        trimesh.creation.icosphere(subdivisions=2, radius=0.125),
    ]
    meshes[-1].apply_translation((0, 1.66, 0))
    _apply_box_uv(meshes[-1], MAT_SKIN, 1.0)
    # Hard hat dome & brim
    hat = trimesh.creation.icosphere(subdivisions=2, radius=0.145)
    hat.apply_scale([1.0, 0.72, 1.08])
    hat.apply_translation((0, 1.72, 0))
    meshes.append(_apply_box_uv(hat, MAT_HELMET_WHITE, 1.0))
    meshes.append(_cyl(0.185, 0.025, (0, 1.69, 0.03), sections=16, axis="y", mat=MAT_HELMET_WHITE))
    _add_named_group(scene, "CT-WORKER-PPE", meshes)
    return _export_scene(scene, "worker_ppe.glb")


def main() -> None:
    print("Generating ConstructTwinAI-5G parametric PBR GLB assets...")
    results = [
        build_construction_tower(),
        build_tower_crane(),
        build_excavator(),
        build_dump_truck(),
        build_site_environment(),
        build_worker_ppe(),
    ]
    manifest = {
        "generator": "digital-twin/converters/generate_site_assets.py",
        "license": "MIT",
        "provenance": "Original parametric engineering assets created for ConstructTwinAI-5G (no third-party ripped geometry).",
        "note": "Can be replaced or augmented with external Blender/CC0 GLB assets or imported IFC BIM models.",
        "assets": results,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    total_tris = sum(r["triangles"] for r in results)
    total_kb = sum(r["bytes"] for r in results) / 1024
    for r in results:
        print(f"  [OK] {r['file']:32s}  {r['bytes']/1024:6.1f} KB  {r['triangles']:6d} tris  {r['nodes']:3d} nodes")
    print(f"Total: {total_kb:.1f} KB, {total_tris:,} triangles -> {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
