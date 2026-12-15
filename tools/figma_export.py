"""Export the game’s design frames to an offline Figma development plugin."""

import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import tempfile
import zipfile

import build
from figma.adapt import add_constraints, scale_capture
from figma.extract import capture_app


REPO = Path(__file__).resolve().parent.parent
FIGMA = REPO / "tools/figma"


def package(capture, output, revision):
    expected = [frame["id"] for frame in build.frames()]
    if [frame["id"] for frame in capture["frames"]] != expected:
        raise ValueError("The capture must match every design frame, in order.")

    roles = set()
    used_assets = set()

    def count_nodes(nodes, counts):
        for node in nodes:
            counts[node["kind"]] += 1
            if node.get("role"):
                roles.add(node["role"])
            if node.get("asset"):
                used_assets.add(node["asset"])
            used_assets.update(node.get("backgroundAssets", {}).values())
            count_nodes(node.get("children", []), counts)

    screens = []
    for frame in capture["frames"]:
        counts = Counter()
        count_nodes(frame["nodes"], counts)
        if not counts["text"]:
            raise ValueError(f"Frame {frame['id']} has no editable text.")
        screens.append({key: frame[key] for key in ("id", "name", "group")} | dict(counts))
    for sample in capture["libraryFrames"]:
        count_nodes(sample["nodes"], Counter())
    capture["assets"] = {key: capture["assets"][key] for key in sorted(used_assets)}

    data = json.dumps(capture, separators=(",", ":"), ensure_ascii=True)
    fingerprint = hashlib.sha256(data.encode()).hexdigest()[:12]
    options = {
        "expectedFrameCount": len(expected),
        "runId": f"bubble-burst-{fingerprint}",
        "tokens": build.tokens(),
        "scale": capture["scale"],
    }
    script = "\n\n".join([
        '"use strict";',
        *[(FIGMA / name).read_text(encoding="utf-8") for name in ("paints.js", "components.js", "template-buttons.js", "render.js")],
        f"const bubbleCapture = {data};",
        f"const bubbleOptions = {json.dumps(options, ensure_ascii=True)};",
        """(async () => {
  // The studio template's buttons stand in for the game's when the file has the template page.
  const template = figma.root.children.some(page => page.name === "Page  template") ? await bubbleTemplateButtons(figma) : {};
  return renderBubbleCapture(figma, bubbleCapture, { ...bubbleOptions, ...template });
})().then(report => {
  console.log("Bubble Burst Import", report);
  figma.closePlugin(report.reused ? "Bubble Burst is already imported." :
    "Imported " + report.screens.length + " editable Bubble Burst screens.");
}, error => {
  console.error(error);
  figma.closePlugin("Bubble Burst import stopped: " + error.message);
});""",
    ]) + "\n"
    manifest = {
        "name": "Bubble Burst: Dragon Rescue Import",
        "id": "1549920000000600425",
        "api": "1.0.0",
        "main": "code.js",
        "editorType": ["figma"],
        "documentAccess": "dynamic-page",
        "networkAccess": {"allowedDomains": ["none"]},
    }
    readme = f"""Bubble Burst: Dragon Rescue Figma import
Game revision {revision}

1. Extract the entire ZIP to one folder.
2. Open the destination file in Figma Desktop with edit access.
3. Choose Plugins → Development → Import plugin from manifest and select manifest.json.
4. Run Bubble Burst: Dragon Rescue Import from Plugins → Development.

The plugin adds one page, Bubble Burst, organised like the studio template and at its sizes:
Assets to export, Components, UI screens (each screen a 1080 x 1920 component) and Visualization
(the screens again at 1080 x 2400 and at the tablet's 1440 x 1920). Screens the template has no
counterpart for are listed under Bubble Burst only, with their own Visualization. It uses Baloo 2
for editable text, keeps the painted artwork as image components, and, when the file has the
"Page  template" page, uses that template's buttons (Btn_green, Btn_ad, Btn_close...).
Existing pages are preserved. The same capture can be run again without creating duplicates.
To import a newer capture alongside an earlier one, rename the earlier screens page first.
The import runs offline in Figma Desktop.
"""
    index = {
        "gameRevision": revision,
        "screens": screens,
        "componentFamilies": sorted(roles),
        "embeddedArtwork": len(used_assets),
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", json.dumps(manifest, indent=2) + "\n")
        archive.writestr("code.js", script)
        archive.writestr("README.txt", readme)
        archive.writestr("Included screens.json", json.dumps(index, indent=2, ensure_ascii=False) + "\n")
    print(f"Wrote {len(screens)} screens and {len(roles)} component families to {output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=REPO / "dist/bubble-burst-figma.zip")
    parser.add_argument("--chromium", type=Path, help="Use an existing Chromium executable")
    args = parser.parse_args()

    build.build_all()
    with tempfile.TemporaryDirectory(prefix="bubble-burst-figma-") as directory:
        build.build_app(directory)
        capture = capture_app(directory, executable_path=args.chromium)
    add_constraints(capture)
    scale_capture(capture)
    package(capture, args.output, build.build_info()["id"])


if __name__ == "__main__":
    main()
