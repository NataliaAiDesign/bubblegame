"""Pack a capture for tools/figma/screens.js: the app's 393 x 873 points as they are (1 CSS px = 1 Figma pt, as CLAUDE.md has it, so
every size and text style is the app's whole number), keep only what the renderer reads, and write
carrier SVGs, each one text holding base64 JSON {code, data}. Claude uploads a carrier to the Figma file (the Figma MCP's
upload_assets), then a use_figma call reads its text, removes it and runs renderScreens: one batch of screens per carrier.

  node tools/figma/screens_capture.js                      # dist/figma-capture.json
  python3 tools/figma/screens_pack.py --page 107:16849 --hashes hashes.json   # dist/figma-carriers/carrier-N.svg

--hashes maps each art id to its image hash in the target file (upload app/art/<id>.png there first: `--art` lists the ids).
"""
import argparse, base64, json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
sys.path.insert(0, str(HERE.parent))
import build
from figma.adapt import scale_capture

W, H, GAP, TITLE, ROW = 393, 873, 80, 100, 240   # a screen (a long one is taller: screens_capture.js), the space between two, a row's
                                                  # title above it, between two rows
ART_TOP = -1800                                   # the Art row's pictures (the image fills' sources) sit above, from here down
ROWS = [("Main screens", ["loading", "home-first", "home", "home-done", "home-end", "settings", "legal"]),
        ("First launch: the baby dragon freed from its bubble", ["intro-bubble", "intro-pop", "intro-hatch", "intro-freed", "intro-rescue",
                                                                 "intro-level"]),
        ("After a win: the dragon opens the next level", ["home-arrive", "home-tap", "home-wave"]),
        ("Gameplay", ["game-tutorial", "game-start", "game-aim", "game-eggs", "game-low", "game-picker", "game-fire", "game-rainbow",
                      "game-mega", "game-obstacles", "game-hint"]),
        ("Popups", ["complete", "complete-doubled", "continue", "failed", "leave", "exit", "buy", "buy-short", "buy-no-videos",
                    "chest-locked"]),
        ("Popups: the Egg Chest, Rate, Debug", ["chest-info", "chest-opening", "chest-open", "chest-doubled", "rate", "debug"]),
        ("Shop", ["shop", "shop-coins"])]
def art(url):
    m = re.search(r"/art/([\w-]+)\.png", url or "")
    return m.group(1) if m else None

KEEP = """backgroundImage backgroundSize backgroundPosition backgroundColor borderRadius borderTopLeftRadius borderTopRightRadius
borderBottomRightRadius borderBottomLeftRadius overflow filter boxShadow textShadow backdropFilter opacity mixBlendMode clipPath
color webkitTextFillColor webkitTextStrokeWidth webkitTextStrokeColor paintOrder fontWeight fontSize lineHeight letterSpacing
textAlign textDecorationLine textUnderlineOffset objectFit whiteSpace""".split()
SIDES = ["Top", "Right", "Bottom", "Left"]
DEFAULT = {"none", "normal", "rgba(0, 0, 0, 0)", "0px", "visible", "auto", "start", "fill"}
TEXT_ONLY = {"color", "webkitTextFillColor", "webkitTextStrokeWidth", "webkitTextStrokeColor", "paintOrder", "fontWeight", "fontSize",
             "lineHeight", "letterSpacing", "textAlign", "whiteSpace", "textShadow", "textDecorationLine", "textUnderlineOffset"}


def compact_css(n):
    css, out = n.get("css", {}), {}
    text = n["kind"] == "text"
    for k in KEEP:
        v = css.get(k)
        if v is None or (k in TEXT_ONLY and not text) or (k == "objectFit" and n["kind"] != "image"):
            continue
        if k == "opacity" and v == "1":
            continue
        if k in ("backgroundImage", "backgroundSize", "backgroundPosition") and css.get("backgroundImage", "none") == "none":
            continue
        if v in DEFAULT and k not in ("fontWeight", "fontSize", "lineHeight", "color"):
            continue
        out[k] = v
    if not text:
        out.pop("color", None)
    for s in SIDES:                      # borders only where drawn
        w = css.get(f"border{s}Width", "0px")
        if w != "0px" and css.get(f"border{s}Style") not in ("none", "hidden"):
            out[f"border{s}Width"] = w
            out[f"border{s}Color"] = css.get(f"border{s}Color")
            out[f"border{s}Style"] = css.get(f"border{s}Style")
    corners = [out.get(f"border{c}Radius") for c in ("TopLeft", "TopRight", "BottomRight", "BottomLeft")]
    if len(set(corners)) == 1:
        for c in ("TopLeft", "TopRight", "BottomRight", "BottomLeft"):
            out.pop(f"border{c}Radius", None)
        if corners[0]: out["borderRadius"] = corners[0]
        else: out.pop("borderRadius", None)
    if text and out.get("color") == out.get("webkitTextFillColor"):
        out.pop("webkitTextFillColor", None)
    return out


def inside(n, h):
    return n["x"] < W and n["y"] < h and n["x"] + n["w"] > 0 and n["y"] + n["h"] > 0


def compact(n, h=H):
    kids = [c for c in (compact(c, h) for c in n.get("children", [])) if c]
    if not inside(n, h) and not kids:
        return None
    o = {"k": n["kind"][0], "n": n.get("name") or n["kind"], "x": round(n["x"], 2), "y": round(n["y"], 2), "w": round(n["w"], 2), "h": round(n["h"], 2)}
    css = compact_css(n)
    if css: o["css"] = css
    for key in ("text", "textStyle", "svg", "matrix"):
        if n.get(key) is not None: o[key] = n[key]
    if n.get("asset"): o["a"] = art(n["asset"])
    if n.get("backgroundAssets"): o["ba"] = {u: art(u) for u in n["backgroundAssets"]}
    if kids: o["c"] = kids
    return o


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--capture", type=Path, default=REPO / "dist/figma-capture.json")
    parser.add_argument("--page", help="the Figma page to draw on")
    parser.add_argument("--hashes", type=Path, help="JSON: art id -> image hash in the target file")
    parser.add_argument("--limit", type=int, default=150_000, help="the most frame JSON per carrier, in bytes")
    parser.add_argument("--out", type=Path, default=REPO / "dist/figma-carriers")
    parser.add_argument("--art", action="store_true", help="only list the art ids the screens use")
    args = parser.parse_args()

    cap = {"frames": json.loads(args.capture.read_text())}
    scale_capture(cap, W / 393)
    frames = []
    for f in cap["frames"]:
        h = max(H, round(f["nodes"][0]["h"]))   # the stage: the screen, or a long screen's whole list
        roots = [r for r in (compact(n, h) for n in f["nodes"]) if r]
        frames.append({"id": f["id"], "name": f["name"], "h": h, "nodes": roots})
    text = json.dumps(frames, separators=(",", ":"))
    used = sorted(set(re.findall(r'"a":"([\w-]+)"', text)) | set(re.findall(r'"ba":\{"[^"]*":"([\w-]+)"', text)))
    if args.art:
        print("\n".join(used))
        return
    hashes = json.loads(args.hashes.read_text())
    missing = [a for a in used if a not in hashes]
    if missing:
        sys.exit(f"No image hash for: {', '.join(missing)}")

    fig = HERE
    render = (fig / "render.js").read_text()
    helpers = render[render.index("function bubbleTypeKey"):render.index("function assertBubbleCapture")]
    code = "\n".join(['"use strict";', (fig / "paints.js").read_text(), helpers, (fig / "screens.js").read_text()])
    tokens = build.tokens()
    tokens = {"palette": [{k: t[k] for k in ("name", "value", "usage") if k in t} for t in tokens["palette"]],
              "type": {"styles": tokens["type"]["styles"]}}
    title_color = next(t["value"] for t in tokens["palette"] if t["name"] == "royal/700")

    titles, place, y = [{"text": "Art", "x": 0, "y": ART_TOP - TITLE}], {}, 0
    by_id = {f["id"]: f for f in frames}
    for title, ids in ROWS:
        titles.append({"text": title, "x": 0, "y": y})
        for i, fid in enumerate(ids):
            place[fid] = (i * (W + GAP), y + TITLE)
        y += TITLE + max((by_id[i]["h"] for i in ids if i in by_id), default=H) + ROW
    if set(place) != set(by_id):
        sys.exit(f"Lay out every frame in ROWS: {sorted(set(place) ^ set(by_id))}")

    batches, batch, size = [], [], 0
    for _, ids in ROWS:
        for fid in ids:
            f = {**by_id[fid], "px": place[fid][0], "py": place[fid][1]}
            n = len(json.dumps(f, separators=(",", ":")))
            if batch and size + n > args.limit:
                batches.append(batch); batch, size = [], 0
            batch.append(f); size += n
    batches.append(batch)
    args.out.mkdir(parents=True, exist_ok=True)
    for i, batch in enumerate(batches, 1):
        data = {"pageId": args.page, "scale": W / 393, "tokens": tokens, "hashes": hashes, "titleColor": title_color,
                "titles": titles if i == 1 else [], "frames": batch}
        blob = base64.b64encode(json.dumps({"code": code, "data": data}, separators=(",", ":")).encode()).decode()
        (args.out / f"carrier-{i}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="20"><text x="0" y="15" font-size="4">{blob}</text></svg>')
        print(f"carrier-{i}: {', '.join(f['id'] for f in batch)} ({len(blob) // 1000} KB)")


if __name__ == "__main__":
    main()
