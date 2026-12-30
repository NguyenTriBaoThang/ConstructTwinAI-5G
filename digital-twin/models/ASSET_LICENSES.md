# 3D Asset Provenance & License Registry

All default `.glb` assets located in `apps/web/public/models/` are **original parametric engineering models** generated reproducibly by `digital-twin/converters/generate_site_assets.py` using `trimesh`, `numpy`, and `Pillow` with procedurally synthesized PBR textures (cast concrete with formwork tie holes, asphalt, compacted soil, corrugated steel, timber planks, hazard chevrons, reflective curtain wall glass).

| Asset File | Canonical Backend ID(s) | License | Source |
| :--- | :--- | :--- | :--- |
| `construction_site_tower.glb` | `CT-FOUND`, `CT-CORE`, `CT-FL1`..`CT-FL6`, `CT-MEP-ROOF`, `CT-SCAF-W` | MIT | Procedural generator |
| `tower_crane_tc6015.glb` | `CT-CRANE-01` | MIT | Procedural generator |
| `excavator_pc200.glb` | `CT-EXC-01` | MIT | Procedural generator |
| `dump_truck_hd.glb` | `CT-TRUCK-01` | MIT | Procedural generator |
| `site_environment.glb` | `CT-SITE-GROUND`, `CT-OFFICE-01`, `CT-BARRIERS`, `CT-LAYDOWN-YARD`, `CT-ELEC-01` | MIT | Procedural generator |
| `worker_ppe.glb` | `CT-WORKER-*` (instanced) | MIT | Procedural generator |

## Adding Third-Party or Real BIM Assets

- **External GLB/glTF:** Load directly via the 3D viewer's Import toolbar or replace files in `apps/web/public/models/` after verifying license compatibility (e.g., CC0 from Poly Haven / Kenney, or CC-BY with attribution recorded here).
- **IFC BIM Models:** Upload `.ifc` files through `/projects/[projectId]/bim`. Server-side extraction via `IfcOpenShell` is available when `services/api/requirements-ai.txt` is installed.
- **Photogrammetry / 3D Gaussian Splatting:** Optional research pipeline in `digital-twin/converters/`. Do not assume reconstructed Gaussian Splatting scenes carry engineering-grade measurement accuracy without independent ground-control validation.
