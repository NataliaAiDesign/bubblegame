/* Things won flying into their counter: they burst out of where they were won (or lift off it), hang there a moment, then fly one after
   another in an arc into the counter. Motion only, nothing in Figma: they are the pictures themselves (Coin, Egg) on a layer over the
   stage, gone when they land.

     flyCoins({ from, to, n, onLand })   the coins won, bursting out in a ring: into the coin on You won! after the x2 coins ad, and
                                         up into the map's coin capsule when you come back from a win
     flyEggs({ from, to, n, onLand })    the eggs won, lifting off the level's eggs: into the egg on You won! as it opens, off the
                                         Egg rescue bar, and up into the map's Egg Chest bar off the level's eggs there
     flyFlame({ from, to, n, onLand })   the win streak's flame, rising out of the level won: up into the map's streak, growing into it

   from: a DOMRect or an element, or (i) => one, for each its own place; to: the element they land in; onLand(i) as each one lands, so
   the counter counts up and pops with it; end: their size as they land (by default a little smaller). Returns stop(), which clears
   whatever is still flying (no more landings). Frames and reduced motion: everything lands at once. */
import { html, render } from "../../vendor/htm-preact.js";
import { Coin, Egg, Flame } from "./art.js";
import { reducedMotion, still } from "../core/platform.js";

const BURST = 300, HOLD = 90, TRAVEL = 480;
export const FLY_MS = BURST + HOLD + TRAVEL;   // one flight, from its burst to its landing
const TINTS = ["r", "y", "b"];

export const flyCoins = (o) => fly({ ...o, draw: () => html`<${Coin} />`, w: 30, h: 28, out: (i, n) => ring(i, n, 34, 22) });
export const flyEggs = (o) => fly({ ...o, draw: (i) => html`<${Egg} tint=${TINTS[i % 3]} />`, w: 22, h: 27, out: () => ({ x: (Math.random() - 0.5) * 10, y: -20 }) });
export const flyFlame = (o) => fly({ ...o, draw: () => html`<${Flame} />`, w: 58, h: 64, out: () => ({ x: 0, y: -44 }), end: 1.2 });

// out in a ring around the place, a little flattened
const ring = (i, n, r, spread) => { const a = (i / n) * Math.PI * 2 + Math.random() * 0.7, d = r + Math.random() * spread; return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.75 }; };

function fly({ from, to, n = 8, stagger = 75, onLand = () => {}, draw, w, h, out, end = 0.7 }) {
  const stage = document.getElementById("stage");
  if (!stage || !to || still || reducedMotion()) { for (let i = 0; i < n; i++) onLand(i); return () => {}; }
  const sr = stage.getBoundingClientRect(), s = sr.width / 393;
  const mid = (r) => { r = r.getBoundingClientRect ? r.getBoundingClientRect() : r; return { x: (r.left + r.width / 2 - sr.left) / s, y: (r.top + r.height / 2 - sr.top) / s }; };
  const b = mid(to);
  const layer = document.createElement("div");
  layer.className = "fly-layer";
  layer.setAttribute("aria-hidden", "true");
  stage.appendChild(layer);
  const at = (p, k) => `translate(${(p.x - w / 2).toFixed(1)}px, ${(p.y - h / 2).toFixed(1)}px) scale(${k})`;
  let left = n, stopped = false;
  for (let i = 0; i < n; i++) {
    const el = document.createElement("div");
    el.className = "fly-item";
    el.style.cssText = `width:${w}px;height:${h}px`;
    render(draw(i), el);
    layer.appendChild(el);
    const a = mid(typeof from === "function" ? from(i) : from), o = out(i, n), p1 = { x: a.x + o.x, y: a.y + o.y };
    // the flight: a curve to the counter, bending to one side or the other, quickening as it goes
    const dx = b.x - p1.x, dy = b.y - p1.y, len = Math.hypot(dx, dy) || 1, bend = (i % 2 ? 1 : -1) * Math.min(70, len * 0.22);
    const c = { x: (p1.x + b.x) / 2 - (dy / len) * bend, y: (p1.y + b.y) / 2 + (dx / len) * bend };
    const leave = BURST + HOLD + i * stagger, total = leave + TRAVEL;
    const frames = [
      { transform: at(a, 0.3), opacity: 0, offset: 0, easing: "cubic-bezier(.2, .8, .3, 1)" },
      { transform: at(p1, 1.1), opacity: 1, offset: BURST / total },
      { transform: at(p1, 1), offset: leave / total },
    ];
    for (let k = 1; k <= 8; k++) {   // end: its size as it lands (smaller into a coin, bigger into the streak's flame)
      const t = k / 8, e = t * t, u = 1 - e;   // along the curve, slow then fast
      frames.push({ transform: at({ x: u * u * p1.x + 2 * u * e * c.x + e * e * b.x, y: u * u * p1.y + 2 * u * e * c.y + e * e * b.y }, 1 + (end - 1) * e), offset: (leave + TRAVEL * t) / total });
    }
    el.animate(frames, { duration: total, fill: "both" }).finished.then(() => {
      if (stopped) return;
      el.remove(); onLand(i);
      if (--left === 0) layer.remove();
    }, () => {});
  }
  return () => { stopped = true; layer.remove(); };
}
