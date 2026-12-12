"""Fit a capture to the studio template's screen sizes.

The app is captured at 393 x 699 points (a 16:9 phone) and again at 393 x 873 (a 20:9 phone). The Figma masters are 1080 x 1920, as
in the template, so every length is scaled by 1080 / 393. The Visualization shows each master again as an instance at 1080 x 2400 and
at the tablet's 1440 x 1920; Figma resizes an instance's layers by their constraints, so every layer gets one:

- vertical, read from the two captures: a layer that keeps its distance to its parent's top is Top, to the bottom Bottom, to both Top &
  Bottom, half way Center; one that keeps its size
  and moves (the scrolled map) takes the nearest of those, and one that grows in proportion Scale;
- horizontal, by the layer's place (the app is always 393 points wide, so the captures cannot show it): full-width backgrounds, layers,
  bars and docks at the top or bottom stretch; the buttons of a bar keep to their side; everything else (the playfield, the map, a
  popup, a row of slots) stays centred.
"""

from difflib import SequenceMatcher
import re

SCALE = 1080 / 393
TOLERANCE = 1.5
BAR_HEIGHT = 120   # a full-width strip this tall or less is a bar (the top bar, the powerup bar, the banner)
EDGE = 24          # a layer this close to both sides, with even margins, counts as full width


def _key(node):
    return node["kind"], node.get("name"), node.get("role")


def _match(a_children, b_children):
    pairs = {}
    matcher = SequenceMatcher(a=[_key(n) for n in a_children], b=[_key(n) for n in b_children], autojunk=False)
    for block in matcher.get_matching_blocks():
        for offset in range(block.size):
            pairs[block.a + offset] = b_children[block.b + offset]
    return pairs


def _close(a, b):
    return abs(a - b) < TOLERANCE


def _full_width(node, parent):
    left, right = node["x"] - parent["x"], parent["x"] + parent["w"] - node["x"] - node["w"]
    return left > -TOLERANCE and right > -TOLERANCE and left <= EDGE and right <= EDGE and _close(left, right)


def _vertical(a, pa, b, pb):
    if b is None or pb is None or _close(pa["h"], pb["h"]):
        return "STRETCH" if _close(a["y"], pa["y"]) and _close(a["h"], pa["h"]) else "MIN"
    top = (b["y"] - pb["y"]) - (a["y"] - pa["y"])
    bottom = (pb["y"] + pb["h"] - b["y"] - b["h"]) - (pa["y"] + pa["h"] - a["y"] - a["h"])
    if _close(top, 0) and _close(bottom, 0):
        return "STRETCH"
    if _close(top, 0):
        return "MIN"
    if _close(bottom, 0):
        return "MAX"
    if _close(a["h"], b["h"]):   # it keeps its size and moves (a scrolled map): the nearest of top, centre and bottom
        grown = pb["h"] - pa["h"]
        return min((abs(top - target), name) for target, name in ((0, "MIN"), (grown / 2, "CENTER"), (grown, "MAX")))[1]
    return "SCALE"


def _horizontal(node, parent, siblings, parent_is_bar, vertical):
    if _full_width(node, parent):
        if not node.get("children") or _close(node["h"], parent["h"]) or node["h"] <= BAR_HEIGHT:
            return "STRETCH"
        edge_to_edge = _close(node["x"], parent["x"]) and _close(node["w"], parent["w"])
        if edge_to_edge and vertical in ("MIN", "MAX"):   # a dock at the top or bottom (the map's chest bar, Play and banner)
            return "STRETCH"
        return "CENTER"
    if parent_is_bar:
        alike = sum(1 for other in siblings if _close(other["w"], node["w"]) and _close(other["h"], node["h"]))
        if alike < 4:   # a row of slots stays together; a lone button keeps to its side
            middle = node["x"] + node["w"] / 2 - (parent["x"] + parent["w"] / 2)
            if abs(middle) >= 2:
                return "MIN" if middle < 0 else "MAX"
    return "CENTER"


def _constrain(nodes, parent, tall_nodes, tall_parent, parent_is_bar):
    pairs = _match(nodes, tall_nodes or []) if tall_nodes else {}
    for index, node in enumerate(nodes):
        twin = pairs.get(index)
        vertical = _vertical(node, parent, twin, tall_parent if twin else None)
        horizontal = _horizontal(node, parent, nodes, parent_is_bar, vertical)
        node["constraints"] = [horizontal, vertical]
        is_bar = horizontal == "STRETCH" and node["h"] <= BAR_HEIGHT and not _close(node["h"], parent["h"])
        _constrain(node.get("children", []), node, twin.get("children") if twin else None, twin, is_bar)


def add_constraints(capture):
    """Give every layer its Figma constraints; the 393 x 873 capture is dropped once read."""
    for frame in capture["frames"]:
        root = {"x": 0, "y": 0, "w": frame["nodes"][0]["w"], "h": frame["nodes"][0]["h"]}
        tall = frame.pop("tallNodes", None)
        tall_root = {"x": 0, "y": 0, "w": tall[0]["w"], "h": tall[0]["h"]} if tall else None
        _constrain(frame["nodes"], root, tall, tall_root, False)
    for sample in capture.get("libraryFrames", []):
        nodes = sample["nodes"]
        right = max(n["x"] + n["w"] for n in nodes)
        bottom = max(n["y"] + n["h"] for n in nodes)
        _constrain(nodes, {"x": 0, "y": 0, "w": right, "h": bottom}, None, None, False)


_PX = re.compile(r"(-?\d*\.?\d+(?:e-?\d+)?)px")
_MATRIX = re.compile(r"(matrix(?:3d)?)\(([^)]*)\)")
_SVG_SIZE = re.compile(r'(\s(?:width|height)=")(\d*\.?\d+)(")')


def _number(value):
    return f"{round(value, 3):g}"


def _scale_matrix(match, k):
    values = [float(v) for v in match.group(2).split(",")]
    moves = (4, 5) if match.group(1) == "matrix" else (12, 13, 14)
    return match.group(1) + "(" + ", ".join(_number(v * k) if i in moves else _number(v) for i, v in enumerate(values)) + ")"


def _scale_css(value, k):
    if not isinstance(value, str):
        return value
    parts = re.split(r"(url\([^)]*\))", value)
    for index, part in enumerate(parts):
        if part.startswith("url("):
            continue
        part = _PX.sub(lambda m: _number(float(m.group(1)) * k) + "px", part)
        parts[index] = _MATRIX.sub(lambda m: _scale_matrix(m, k), part)
    return "".join(parts)


def _scale_svg(svg, k):
    tag_end = svg.index(">")
    return _SVG_SIZE.sub(lambda m: m.group(1) + _number(float(m.group(2)) * k) + m.group(3), svg[:tag_end]) + svg[tag_end:]


def _scale_node(node, k):
    for key in ("x", "y", "w", "h"):
        node[key] = round(node[key] * k, 3)
    node["css"] = {key: value if key == "sourceText" else _scale_css(value, k) for key, value in node.get("css", {}).items()}
    if node.get("svg"):
        node["svg"] = _scale_svg(node["svg"], k)
    for child in node.get("children", []):
        _scale_node(child, k)


def scale_capture(capture, k=SCALE):
    """Every length in the capture, times k: positions, sizes, and the px values of the CSS and the SVG sizes."""
    for frame in capture["frames"] + capture.get("libraryFrames", []):
        for node in frame["nodes"]:
            _scale_node(node, k)
    capture["scale"] = k
