"""Capture the built Bubble Burst app as editable layer data for Figma."""

import base64
from contextlib import closing
import functools
import hashlib
import http.server
import io
import json
from pathlib import Path, PurePosixPath
import re
import threading
from urllib.parse import unquote, urlparse

from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
# The Figma masters are 1080 x 1920 (the studio template's size): the app at 393 x 699 points, scaled by 1080 / 393.
# TALL is the same screens on a 20:9 phone (1080 x 2400); comparing the two tells each layer how it resizes.
SIZE = {"width": 393, "height": 699}
TALL = {"width": 393, "height": 873}
FONT_WEIGHTS = (700, 800, 900)
POPUP_IDS = {"settings", "complete", "continue", "failed", "leave", "buy", "chest-locked",
             "chest-info", "chest-open", "rate", "debug"}


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def app_asset_path(url):
    path = PurePosixPath(unquote(urlparse(url).path))
    if "app" not in path.parts:
        raise ValueError(f"Expected a local app asset, got {url}")
    return Path(*path.parts[path.parts.index("app"):])


def open_asset(url, site):
    """Read only original app artwork from the local build directory."""
    relative = app_asset_path(url)
    source = (site / relative).resolve()
    if not source.is_relative_to(site.resolve()):
        raise ValueError(f"Asset escaped build directory: {url}")
    contents = source.read_bytes()
    with Image.open(io.BytesIO(contents)) as image:
        image.load()
        if image.format in ("PNG", "JPEG"):
            return relative.as_posix(), contents
        buffer = io.BytesIO()
        image.convert("RGBA").save(buffer, format="PNG")
        return relative.with_suffix(".png").as_posix(), buffer.getvalue()


def store_assets(capture, site, assets, hashes):
    asset_urls = {}
    for url in capture["urls"]:
        key, contents = open_asset(url, site)
        fingerprint = hashlib.sha256(contents).digest()
        if fingerprint in hashes:
            key = hashes[fingerprint]
        else:
            hashes[fingerprint] = key
            assets[key] = base64.b64encode(contents).decode("ascii")
        asset_urls[url] = key

    def visit(node):
        if "asset" in node:
            node["asset"] = asset_urls[node["asset"]]
        if "backgroundAssets" in node:
            backgrounds = {}
            for url in node["backgroundAssets"]:
                path = app_asset_path(url).as_posix()
                node["css"]["backgroundImage"] = node["css"]["backgroundImage"].replace(url, path)
                backgrounds[path] = asset_urls[url]
            node["backgroundAssets"] = backgrounds
        for child in node.get("children", []):
            visit(child)

    for root in capture["nodes"]:
        visit(root)


def descriptors_with_role(nodes, role):
    for node in nodes:
        if node.get("role") == role:
            yield node
        yield from descriptors_with_role(node.get("children", []), role)


def capture_library_samples(page, site, base, extract, icon_names, assets, hashes):
    samples = []
    page.goto(base + "?frame=home", wait_until="networkidle")
    page.locator(".map-scroll").evaluate("""el => {
        el.scrollTop += el.clientHeight;
    }""")
    page.locator(".map-jump").wait_for(state="visible")
    snapshot = page.evaluate(extract, {"frameId": "home", "iconNames": icon_names})
    store_assets(snapshot, site, assets, hashes)
    shortcut = list(descriptors_with_role(snapshot["nodes"], "Map/Current level shortcut"))
    if len(shortcut) != 1:
        raise RuntimeError(f"Expected one live Find level control, found {len(shortcut)}")
    samples.append({"id": "library-map-shortcut", "name": "Find level", "group": "Library samples", "nodes": shortcut})

    page.goto(base + "?frame=game-obstacles", wait_until="networkidle")
    page.evaluate("""async () => {
        const { save } = await import('./src/core/save.js');
        save.set({ shapes:true });
    }""")
    page.locator("#stage.shapes").wait_for(state="visible")
    snapshot = page.evaluate(extract, {"frameId": "game-obstacles", "iconNames": icon_names})
    store_assets(snapshot, site, assets, hashes)
    shaped = {}
    for bubble in descriptors_with_role(snapshot["nodes"], "Bubble"):
        variants = bubble["roleVariants"]
        has_color_mark = any(child.get("css", {}).get("clipPath") not in (None, "none")
                             for child in bubble.get("children", []))
        if variants["Shape"] and has_color_mark:
            shaped.setdefault((variants["Color"], variants["Chained"], variants["Cracked"]), bubble)
    if not shaped:
        raise RuntimeError("No bubbles with live accessibility shapes were captured")
    samples.append({"id": "library-bubble-shapes", "name": "Bubble colour shapes", "group": "Library samples", "nodes": list(shaped.values())})
    return samples


def capture(site, base, frames, extract, icon_names, executable_path):
    results, assets, hashes = [], {}, {}
    with sync_playwright() as playwright, closing(playwright.chromium.launch(executable_path=executable_path)) as browser:
        context = browser.new_context(
            viewport=SIZE, device_scale_factor=1, reduced_motion="reduce", ignore_https_errors=True,
            service_workers="block",
        )
        page = context.new_page()
        # Keep the Egg Chest timer identical across captures.
        page.add_init_script("Date.now = () => 1765713600000")
        page_errors = []
        page.on("pageerror", lambda error: page_errors.append(str(error)))
        page.goto(base + "?frame=title", wait_until="networkidle")
        loaded_fonts = page.evaluate("""async (weights) => {
            await Promise.all(weights.map(weight => document.fonts.load(weight + ' 16px Nunito', 'Dragon Rescue')));
            return [...document.fonts].filter(face => face.family.includes('Nunito') && face.status === 'loaded').map(face => face.weight);
        }""", FONT_WEIGHTS)
        if not all(str(weight) in loaded_fonts for weight in FONT_WEIGHTS):
            raise RuntimeError(f"Browser did not load all Nunito styles: {loaded_fonts}")
        def snap(frame_id, size):
            page.goto(base + "?frame=" + frame_id, wait_until="networkidle")
            if frame_id == "loading":
                page.locator("#app.hold-splash #splash").wait_for(state="visible")
            else:
                page.locator("#layers > .layer:last-child > .screen").wait_for(state="visible")
                page.locator("#splash").wait_for(state="detached")
            if frame_id in POPUP_IDS:
                page.locator("#overlay .popup").wait_for(state="visible")
            page.evaluate("""async () => {
                await document.fonts.ready;
                await Promise.all([...document.querySelectorAll('#stage img')].map(img => img.decode()));
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            }""")
            snapshot = page.evaluate(extract, {"frameId": frame_id, "iconNames": icon_names})
            if page_errors:
                raise RuntimeError(f"Browser errors during {frame_id}: {page_errors}")
            store_assets(snapshot, site, assets, hashes)
            stage = snapshot["nodes"][0]
            if (stage["w"], stage["h"]) != (size["width"], size["height"]):
                raise RuntimeError(f"Stage size did not match the design size in {frame_id}: {stage['w']} × {stage['h']}")
            return snapshot["nodes"]

        page.set_viewport_size(TALL)
        tall = {frame["id"]: snap(frame["id"], TALL) for frame in frames}
        page.set_viewport_size(SIZE)
        for frame in frames:
            results.append({**frame, "nodes": snap(frame["id"], SIZE), "tallNodes": tall[frame["id"]]})
        library_frames = capture_library_samples(page, site, base, extract, icon_names, assets, hashes)
        if page_errors:
            raise RuntimeError(f"Browser errors during library capture: {page_errors}")
    return {"frames": results, "libraryFrames": library_frames, "assets": assets}


def capture_app(site, executable_path=None):
    """Capture all design-system frames from the app built into site/app."""
    site = Path(site).resolve()
    if not (site / "app/index.html").is_file():
        raise FileNotFoundError(f"The built app was missing: {site / 'app/index.html'}")

    frames = json.loads((REPO / "design-system/frames.json").read_text(encoding="utf-8"))["frames"]
    extract = (HERE / "extract.js").read_text(encoding="utf-8")
    kit = (site / "app/src/ui/kit.js").read_text(encoding="utf-8")
    paths = kit.split("const PATHS = {", 1)[1].split("};", 1)[0]
    icon_names = {path: name for name, path in re.findall(r'^\s*(\w+): "([^"]+)"', paths, re.MULTILINE)}
    handler = functools.partial(QuietHandler, directory=site)
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            base = f"http://127.0.0.1:{server.server_port}/app/"
            return capture(site, base, frames, extract, icon_names, executable_path)
        finally:
            server.shutdown()
            worker.join()
