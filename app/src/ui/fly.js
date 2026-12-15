/* Coins flying: the coins won burst out of one place, hang there a moment, then fly one after another in an arc into their counter (the
   coin on You won! after the x2 coins ad; the map's coin capsule when you come back from a win). Motion only, nothing in Figma: the
   coins are Coin pictures on a layer over the stage, gone when they land.

     flyCoins({ from, to, n, onLand })   from: a DOMRect (or an element), to: the element they land in; onLand(i) as coin i lands,
                                         so the counter counts up and pops with each one. Frames and reduced motion: every coin lands at once. */
import { html, render } from "../../vendor/htm-preact.js";
import { Coin } from "./art.js";
import { reducedMotion, still } from "../core/platform.js";

const BURST = 300, HOLD = 90, TRAVEL = 480, SIZE = 30;

export function flyCoins({ from, to, n = 8, stagger = 75, onLand = () => {} }) {
  const stage = document.getElementById("stage");
  if (!stage || !to || still || reducedMotion()) { for (let i = 0; i < n; i++) onLand(i); return; }
  const sr = stage.getBoundingClientRect(), s = sr.width / 393;
  const mid = (r) => ({ x: (r.left + r.width / 2 - sr.left) / s, y: (r.top + r.height / 2 - sr.top) / s });
  const a = mid(from.getBoundingClientRect ? from.getBoundingClientRect() : from), b = mid(to.getBoundingClientRect());
  const layer = document.createElement("div");
  layer.className = "fly-layer";
  layer.setAttribute("aria-hidden", "true");
  stage.appendChild(layer);
  const at = (p, k) => `translate(${(p.x - SIZE / 2).toFixed(1)}px, ${(p.y - SIZE / 2).toFixed(1)}px) scale(${k})`;
  let left = n;
  for (let i = 0; i < n; i++) {
    const el = document.createElement("div");
    el.className = "fly-coin";
    render(html`<${Coin} />`, el);
    layer.appendChild(el);
    // the burst: all at once, out in a ring around where they come from
    const ang = (i / n) * Math.PI * 2 + Math.random() * 0.7, r = 34 + Math.random() * 22;
    const p1 = { x: a.x + Math.cos(ang) * r, y: a.y + Math.sin(ang) * r * 0.75 };
    // the flight: a curve to the counter, bending to one side or the other, quickening as it goes
    const dx = b.x - p1.x, dy = b.y - p1.y, len = Math.hypot(dx, dy) || 1, bend = (i % 2 ? 1 : -1) * Math.min(70, len * 0.22);
    const c = { x: (p1.x + b.x) / 2 - (dy / len) * bend, y: (p1.y + b.y) / 2 + (dx / len) * bend };
    const leave = BURST + HOLD + i * stagger, total = leave + TRAVEL;
    const frames = [
      { transform: at(a, 0.3), opacity: 0, offset: 0, easing: "cubic-bezier(.2, .8, .3, 1)" },
      { transform: at(p1, 1.1), opacity: 1, offset: BURST / total },
      { transform: at(p1, 1), offset: leave / total },
    ];
    for (let k = 1; k <= 8; k++) {
      const t = k / 8, e = t * t, u = 1 - e;   // along the curve, slow then fast
      frames.push({ transform: at({ x: u * u * p1.x + 2 * u * e * c.x + e * e * b.x, y: u * u * p1.y + 2 * u * e * c.y + e * e * b.y }, 1 - 0.3 * e), offset: (leave + TRAVEL * t) / total });
    }
    el.animate(frames, { duration: total, fill: "both" }).finished.then(() => {
      el.remove(); onLand(i);
      if (--left === 0) layer.remove();
    }, () => {});
  }
}
