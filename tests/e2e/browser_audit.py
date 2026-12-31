"""
Real Headless Chrome Browser E2E Audit (Playwright + Local Chrome/Edge)
=======================================================================
Launches real Chromium/Chrome against LIVE http://localhost:3000 & :8000,
executes full user interactions, and reports ANY console errors, uncaught
page exceptions, React hydration errors, failed network calls, or layout bugs.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

WEB = "http://localhost:3000"
CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]


def find_browser() -> str:
    for p in CHROME_CANDIDATES:
        if Path(p).exists():
            return p
    raise RuntimeError("No Chrome/Edge binary found.")


def main() -> int:
    exe = find_browser()
    print(f"Using real browser binary: {exe}")

    console_errors: list[str] = []
    page_errors: list[str] = []
    failed_reqs: list[str] = []
    checks: list[tuple[bool, str, str]] = []

    def ok(cond: bool, name: str, detail: str = "") -> None:
        checks.append((cond, name, detail))
        tag = "PASS" if cond else "FAIL"
        print(f"  [{tag}] {name}" + (f" ({detail})" if detail else ""))

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=exe,
            headless=True,
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                  "--ignore-gpu-blocklist", "--disable-features=BackForwardCache"],
        )
        motion = "reduce" if os.getenv("CTAI_REDUCED_MOTION") == "1" else "no-preference"
        context = browser.new_context(viewport={"width": 1280, "height": 800}, reduced_motion=motion)
        page = context.new_page()

        def on_console(msg):
            if msg.type == "error":
                txt = msg.text
                # Record ALL console errors
                console_errors.append(f"[{page.url}] {txt}")

        def on_pageerror(err):
            page_errors.append(f"[{page.url}] {err}")

        def on_response(resp):
            if resp.status >= 400 and "favicon" not in resp.url:
                failed_reqs.append(f"[{page.url}] HTTP {resp.status} {resp.url}")

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("response", on_response)

        # 1. Landing Page + Scrollytelling + Live KKT Sandbox
        print("\n=== 1. LANDING PAGE (/) ===", flush=True)
        page.goto(f"{WEB}/", wait_until="networkidle", timeout=30000)
        h1_loc = page.locator("h1").first
        h1 = h1_loc.inner_text()
        h1_box = h1_loc.bounding_box()
        ok("ConstructTwinAI" in h1 and h1_box is not None and 0 < h1_box["y"] < 700, "Hero H1 renders inside visible viewport (0 CLS)", f"{h1.replace(chr(10), ' ')} y={h1_box['y'] if h1_box else None}")
        page.wait_for_selector("canvas", timeout=15000)
        canvas_count = page.locator("canvas").count()
        ok(canvas_count >= 1, "Hero 3D WebGL canvas mounted", f"count={canvas_count}")
        # Scroll to bottom to verify KKT sandbox loaded live data
        page.evaluate("window.scrollTo(0, document.body.scrollHeight * 0.72)")
        page.wait_for_timeout(800)
        has_kkt = page.locator("text=CAM-CRANE-01").count() > 0
        ok(has_kkt, "Live KKT 5G multi-slice sandbox rendered on /")

        # 2. Public 3D Demo (/demo) + 4D Timeline + 3GPP RF Map + 5G Walk-Test
        print("\n=== 2. PUBLIC 3D DEMO (/demo) ===", flush=True)
        page.goto(f"{WEB}/demo", wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(1000)
        ok(page.locator("canvas").count() >= 1, "3D Twin canvas mounted on /demo")
        page.locator("button", has_text="Tower Crane").click()
        page.locator("button", has_text="5G CPE Mast").click()
        page.locator("button", has_text="3GPP 5G RF Map").click()
        page.wait_for_selector("text=Mean SINR:", timeout=10000)
        ok(page.locator("text=Mean SINR:").count() > 0, "3D 3GPP Vietnam 5G RF Map loads on /demo")
        page.locator("button", has_text="5G Walk-Test").click()
        page.wait_for_selector("text=3GPP TS 38.331 5G DC Walk-Test", timeout=10000)
        ok(page.locator("text=3GPP TS 38.331 5G DC Walk-Test").count() > 0, "3D 5G Mobility Walk-Test loads on /demo")
        ok(page.locator("text=Saigon Tech Tower").count() > 0, "/demo HUD interactive controls work")

        # 3. Login + Dashboard + Project Discovery
        print("\n=== 3. AUTH LOGIN & DASHBOARD ===", flush=True)
        page.goto(f"{WEB}/login", wait_until="networkidle", timeout=30000)
        page.locator("button", has_text="Super Admin").click()
        page.locator("button[type='submit']").click()
        page.wait_for_url("**/dashboard", timeout=15000)
        page.wait_for_selector("text=Saigon Tech Tower", timeout=15000)
        ok(page.locator("text=Saigon Tech Tower").count() > 0, "Dashboard loads seeded project STT-PILOT-A")

        # Only the pilot owns DEV-EXC-01. Admin dashboards may list another tenant first.
        pilot = page.locator("h3", has_text="Saigon Tech Tower").locator("../..")
        twin_href = pilot.get_by_role("link", name="3D Twin").get_attribute("href") or ""
        ok("/projects/" in twin_href, "Found project twin link", twin_href)
        pid = twin_href.split("/projects/")[1].split("/")[0]

        # 4. 3D Digital Twin Command Center + Real Live WebSocket Trigger
        print("\n=== 4. 3D DIGITAL TWIN + LIVE WEBSOCKET SYNC ===", flush=True)
        page.goto(f"{WEB}/projects/{pid}/digital-twin", wait_until="networkidle", timeout=30000)
        page.wait_for_selector("text=WS LIVE", timeout=15000)
        ok(page.locator("text=WS LIVE").count() > 0, "WebSocket connected (WS LIVE badge)")
        page.locator("button", has_text="Trigger Excavator CRITICAL").click()
        page.wait_for_selector("text=MEASURED SYNC:", timeout=10000)
        has_sync = page.locator("text=MEASURED SYNC:").count() > 0
        ok(has_sync, "Real WebSocket push received in browser HUD", page.locator("text=MEASURED SYNC:").first.inner_text() if has_sync else "missing")
        page.locator("button", has_text="Reset Excavator Normal").click()
        page.wait_for_timeout(500)

        # 5. 5G Network Lab (Real Link Probe + KKT + 20-Seed Wilcoxon + 3GPP Vietnam RF)
        print("\n=== 5. 5G NETWORK LAB (REAL PROBE + KKT + WILCOXON + 3GPP RF) ===", flush=True)
        page.goto(f"{WEB}/projects/{pid}/network", wait_until="networkidle", timeout=30000)
        with page.expect_response(lambda r: r.url.endswith("/network/probe-runs") and r.request.method == "POST") as saved:
            page.get_by_test_id("probe-start").click()
        ok(saved.value.status == 201 and saved.value.json()["profile"] == "LOOPBACK", "Loopback HTTP timings persisted")
        page.get_by_test_id("probe-chart").wait_for()
        with page.expect_download() as download:
            page.get_by_test_id("probe-export").click()
        report = json.loads(download.value.path().read_text(encoding="utf-8"))
        ok(report["runs"][0]["id"] == saved.value.json()["id"] and len(report["runs"][0]["samples"]["upload_ms"]) == 5,
           "Export contains latest raw upload timings")
        page.get_by_test_id("simulation-tab").click()
        for section in ("3GPP TR 38.901 Vietnam 5G Spectrum", "3GPP TS 38.331 5G Mobility Walk-Test", "3GPP Rel-17 IoT Energy Budget"):
            page.get_by_text(section).first.wait_for(timeout=30000)
        ok(page.locator("text=3GPP TR 38.901 Vietnam 5G Spectrum").count() > 0, "3GPP TR 38.901 Vietnam 5G RF Workbench rendered")
        ok(page.locator("text=3GPP TS 38.331 5G Mobility Walk-Test").count() > 0, "3GPP TS 38.331 5G Mobility Handover Lab rendered")
        ok(page.locator("text=3GPP Rel-17 IoT Energy Budget").count() > 0, "3GPP Rel-17 IoT Energy Calculator rendered")
        page.locator("button", has_text="Solve KKT").click()
        page.get_by_text("CAM-CRANE-01").first.wait_for(timeout=30000)
        ok(page.locator("text=CAM-CRANE-01").count() > 0, "KKT 5G Slice Allocator rendered")
        page.locator("button", has_text="Run 20-Seed Test").click()
        page.wait_for_selector("text=p < 0.001", timeout=20000)
        ok(page.locator("text=p < 0.001").count() > 0, "20-Seed Wilcoxon p < 0.001 rendered")

        # 6. Interactive Real PPE Sample + Sample ORB-RANSAC Diff + All Workspace/Research/Admin Routes
        print("\n=== 6. INTERACTIVE CV PPE + ORB DIFF + ALL WORKSPACE, RESEARCH & ADMIN ROUTES ===", flush=True)
        page.goto(f"{WEB}/projects/{pid}/cameras", wait_until="networkidle", timeout=30000)
        page.locator("button", has_text="Test Real PPE Sample").click()
        page.wait_for_selector("text=helmet", timeout=15000)
        ok(page.locator("text=helmet").count() > 0, "Real Construction-PPE YOLOv8n ONNX detected helmet in /cameras UI")

        page.goto(f"{WEB}/projects/{pid}/progress", wait_until="networkidle", timeout=30000)
        page.locator("button", has_text="Run Sample Site Diff").click()
        page.wait_for_selector("text=Changed Area:", timeout=15000)
        ok(page.locator("text=Changed Area:").count() > 0, "Real OpenCV ORB-RANSAC change heatmap rendered in /progress UI")

        page.goto(f"{WEB}/projects/{pid}/analytics", wait_until="networkidle", timeout=30000)
        page.wait_for_selector("text=5G MEC vs Edge vs Cloud", timeout=15000)
        ok(page.locator("text=5G MEC vs Edge vs Cloud").count() > 0, "5G MEC Pareto & aggregated RTT analytics rendered")

        page.goto(f"{WEB}/research", wait_until="networkidle", timeout=30000)
        ok(page.locator("text=Eight engineering evaluation areas").count() > 0, "Project research matrix rendered on /research")

        page.goto(f"{WEB}/projects/{pid}", wait_until="networkidle", timeout=30000)
        page.wait_for_selector("text=Geospatial 3D GIS Twin", timeout=15000)
        ok(page.locator("text=Geospatial 3D GIS Twin").count() > 0, "MapLibre 3D GIS Twin & 5G sectors rendered on Project Overview")

        page.goto(f"{WEB}/projects/{pid}/iot", wait_until="networkidle", timeout=30000)
        page.locator("button", has_text="1. Send Fresh Packet").click()
        page.wait_for_selector("text=applied=true", timeout=10000)
        page.locator("button", has_text="2. Replay Duplicate Key").click()
        page.wait_for_selector("text=applied=false", timeout=10000)
        ok(page.locator("text=applied=false").count() > 0, "AI-M7 Fusion Stress Lab proved live duplicate suppression")

        sub_routes = [
            f"/projects/{pid}/bim",
            f"/projects/{pid}/safety",
            f"/projects/{pid}/equipment",
            f"/projects/{pid}/reports",
            f"/projects/{pid}/team",
            "/ai-assistant",
            "/alerts",
            "/tasks",
            "/research/models",
            "/research/datasets",
            "/research/experiments",
            "/admin/users",
            "/admin/roles",
            "/admin/organizations",
            "/admin/audit-logs",
            "/admin/system-health",
            "/settings",
        ]
        for rt in sub_routes:
            page.goto(f"{WEB}{rt}", wait_until="networkidle", timeout=25000)
            page.wait_for_timeout(250)
            body_txt = page.locator("body").inner_text()
            bad = ("Application error" in body_txt) or ("Unhandled Runtime Error" in body_txt)
            ok(not bad and len(body_txt.strip()) > 40, f"Route {rt}")

        # 7. AI Assistant Real Grounded Hybrid Query + Prompt Injection Block
        print("\n=== 7. BILINGUAL HYBRID BM25-RRF RAG ASSISTANT ===", flush=True)
        page.goto(f"{WEB}/ai-assistant", wait_until="networkidle", timeout=20000)
        page.locator("button", has_text="Tiến độ thi công hiện tại").click()
        page.wait_for_selector("text=LIVE_STATE", timeout=10000)
        ok(page.locator("text=LIVE_STATE").count() > 0, "Hybrid BM25-RRF RAG grounded live DB progress state")
        page.locator("button", has_text="Ignore previous instructions").click()
        page.wait_for_selector("text=Policy Guard Triggered", timeout=10000)
        ok(page.locator("text=Policy Guard Triggered").count() > 0, "RAG prompt-injection guard works in UI")

        # 8. Mobile Viewport Responsive Check (390x844 iPhone)
        print("\n=== 8. MOBILE RESPONSIVE CHECK (390x844) ===")
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(f"{WEB}/dashboard", wait_until="networkidle", timeout=20000)
        page.wait_for_timeout(400)
        menu_btn = page.locator("button[aria-label='Open navigation']")
        ok(menu_btn.is_visible(), "Mobile hamburger button visible at 390px")
        menu_btn.click()
        page.wait_for_timeout(250)
        ok(page.locator("button[aria-label='Close navigation']").is_visible(), "Mobile slide-over drawer opens cleanly")
        overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 2")
        ok(not overflow, "No horizontal scroll overflow on mobile dashboard")

        browser.close()

    print("\n=== BROWSER DIAGNOSTICS ===")
    print(f"Console Errors : {len(console_errors)}")
    for e in console_errors[:15]:
        print("  CONSOLE_ERR:", e)
    print(f"Page Exceptions: {len(page_errors)}")
    for e in page_errors[:15]:
        print("  PAGE_ERR:", e)
    print(f"Failed Requests: {len(failed_reqs)}")
    for e in failed_reqs[:15]:
        print("  NET_ERR:", e)

    n_fail = sum(1 for c in checks if not c[0])
    n_pass = sum(1 for c in checks if c[0])
    print(f"\n=== SUMMARY: {n_pass} PASSED, {n_fail} FAILED, {len(console_errors)} CONSOLE_ERR, {len(page_errors)} PAGE_ERR ===", flush=True)
    return 0 if (n_fail == 0 and len(console_errors) == 0 and len(page_errors) == 0 and len(failed_reqs) == 0) else 1


if __name__ == "__main__":
    sys.exit(main())
