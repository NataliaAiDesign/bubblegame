/* The loading screen's bar (index.html: #splash). It fills as the game really loads: the font, and every picture the first screen
   draws (the journey map is already built under the loading screen), fetched and decoded so the map shows whole the moment the
   loading screen fades. It is paced as well, so it is always seen: it takes at least MIN_MS, moving in bursts with short holds as
   loading does, and it never runs ahead of what has loaded. A slow network still starts the game after MAX_MS. Full, it holds a
   moment, then playLoading resolves, and the rest of the art (the levels' and the popups') loads in the background. With reduced
   motion it shows only what has loaded, with no pacing and no easing. */
import { made } from "../art-made.js";

let markLaunched;
/** resolves when the loading screen goes (main.js calls launchDone), so what plays on the first screen is seen */
export const launched = new Promise((resolve) => { markLaunched = resolve; });
export const launchDone = () => markLaunched();

const MIN_MS = 1800, MAX_MS = 8000, HOLD_MS = 280, REDUCED_MS = 500;
/* The pace: the share of the bar it may reach at a share of MIN_MS. Bursts, then holds, then the last stretch. */
const PACE = [[0, 0.04], [0.1, 0.26], [0.2, 0.31], [0.34, 0.55], [0.48, 0.6], [0.64, 0.82], [0.78, 0.86], [0.9, 0.97], [1, 1]];

function pace(t) {
  for (let i = 1; i < PACE.length; i++) {
    const [t1, p1] = PACE[i];
    if (t <= t1) { const [t0, p0] = PACE[i - 1]; return p0 + (p1 - p0) * (t - t0) / (t1 - t0); }
  }
  return 1;
}

/** a picture fetched and decoded; it never fails the loading (a missing one draws its stand-in) */
function picture(id) {
  const img = new Image();
  img.src = `art/${id}.png`;
  return img.decode().catch(() => {});
}

/** Fill the bar (the splash's <i>) as the first screen loads; resolves when it is full. */
export function playLoading(bar, reduced = false) {
  const font = document.fonts ? document.fonts.load('800 20px "Baloo 2"').catch(() => {}) : Promise.resolve();
  const shown = [...document.querySelectorAll("#stage img")];
  const first = new Set(shown.map((img) => img.getAttribute("src").replace(/^.*\/|\.png$/g, "")));
  const jobs = [font, picture("sky"), ...shown.map((img) => img.decode().catch(() => {}))];   // the sky is the map's CSS background
  let loaded = 0;
  for (const job of jobs) job.then(() => { loaded++; });
  const rest = () => { for (const id of made) if (!first.has(id) && id !== "sky") new Image().src = `art/${id}.png`; };
  return new Promise((resolve) => {
    const done = () => { resolve(); setTimeout(rest, 400); };
    const start = performance.now();
    let fill = 0, last = start;
    const step = () => {
      const now = performance.now(), t = now - start, real = t >= MAX_MS ? 1 : loaded / jobs.length;
      const target = reduced ? real : Math.min(real, pace(t / MIN_MS));
      // eased toward the target, never back
      fill = reduced ? target : Math.max(fill, fill + (target - fill) * (1 - Math.exp(-(now - last) / 110)));
      last = now;
      const full = target >= 1 && t >= (reduced ? REDUCED_MS : MIN_MS) && (reduced || fill > 0.995);
      if (bar) bar.style.width = `${(full ? 1 : Math.max(0.04, fill)) * 100}%`;
      if (full) setTimeout(done, reduced ? 0 : HOLD_MS);
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
