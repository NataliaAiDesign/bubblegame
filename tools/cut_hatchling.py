#!/usr/bin/env python3
"""Cuts the loading screen's hatchling (app/art/hatchling-bubble.png) into the parts the first launch's story moves
(app/src/screens/intro.js): the bubble alone, which bursts; the dragon in its egg, left floating; and the egg's broken shell and its
cap, which fall away when the dragon flies out. Each part keeps the whole picture's canvas, so they lie over it exactly.

    python3 tools/cut_hatchling.py      after a new hatchling-bubble.png; then python3 tools/build.py

Motion only, like the dragon's waving paw: Figma keeps the whole picture (the Hatchling component). design-system/art.json lists
the parts with "from", so tools/art.py does not paint them. Needs Pillow.

The bubble is everything not joined to the middle of the picture (its inside is clear). The shell is the egg below a jagged crack
under the dragon's paws, and the cap the shell's top above the dragon's head: the lines are set by eye on the picture, in its own
pixels, scaled to its size, so a repaint in the same pose needs only a look at them (--show draws them on a copy).
"""
import os, sys
from PIL import Image, ImageChops, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'app', 'art')
SRC = os.path.join(ART, 'hatchling-bubble.png')

# The lines, on the 600 x 593 picture. The shell: the egg's lower half under a crack that zigzags below the paws, rising at the
# sides to the egg's own broken rim.
SHELL = [(118, 350), (150, 338), (176, 346), (204, 352), (224, 371), (243, 392), (259, 384), (271, 397), (292, 381), (309, 393),
         (318, 386), (338, 399), (360, 383), (377, 394), (396, 381), (412, 392), (430, 370), (446, 352), (488, 345), (488, 560), (118, 560)]
# The cap: the shell's top, tilted over the dragon's head on the right, above its ear and its crest.
CAP = [(248, 140), (262, 112), (300, 98), (350, 92), (398, 98), (432, 118), (452, 160), (452, 206), (441, 212), (428, 196),
       (414, 184), (392, 166), (366, 152), (340, 148), (318, 150), (296, 146), (274, 142)]


def mask(size, points, k=4):
    """the polygon as a mask, drawn k times bigger and scaled down, so the cut's edge is smooth"""
    w, h = size
    m = Image.new('L', (w * k, h * k), 0)
    ImageDraw.Draw(m).polygon([(x * w * k / 600, y * h * k / 593) for x, y in points], fill=255)
    return m.resize(size, Image.LANCZOS)


def keep(im, m):
    """the picture where the mask is; elsewhere clear, colour and all (so the file stays small)"""
    out, a = im.copy(), ImageChops.multiply(im.getchannel('A'), m)
    out.putalpha(a)
    return Image.composite(out, Image.new('RGBA', im.size, (0, 0, 0, 0)), a.point(lambda v: 255 if v else 0))


def main(args):
    im = Image.open(SRC).convert('RGBA')
    w, h = im.size
    # the egg: what is joined to the middle (the bubble's inside is clear, so its rim and glints are apart)
    solid = im.getchannel('A').point(lambda a: 255 if a > 0 else 0)
    ImageDraw.floodfill(solid, (w // 2, h // 2), 128)
    egg = solid.point(lambda a: 255 if a == 128 else 0)
    parts = {
        'hatchling-bubble-film': keep(im, ImageChops.invert(egg)),
        'hatchling-bubble-egg': keep(im, egg),
        'hatchling-shell': keep(im, ImageChops.multiply(egg, mask(im.size, SHELL))),
        'hatchling-cap': keep(im, ImageChops.multiply(egg, mask(im.size, CAP))),
    }
    if '--show' in args:
        out = os.path.join(ROOT, 'dist', 'hatchling-cuts.png')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        sheet = Image.new('RGBA', (w * len(parts), h), (40, 40, 90, 255))
        for i, p in enumerate(parts.values()): sheet.alpha_composite(p, (i * w, 0))
        sheet.save(out)
        print('wrote', os.path.relpath(out, ROOT))
        return
    for name, p in parts.items():
        p.save(os.path.join(ART, name + '.png'), optimize=True)
        print('cut', 'app/art/%s.png' % name)


if __name__ == '__main__':
    main(sys.argv[1:])
