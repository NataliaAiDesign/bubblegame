/* Journey map: the levels climb the moonlit lake as glass bubbles joined by golden lights, each level won with its eggs under it; the
   next one is the gold bubble, floating, with the dragon flying ahead and ripples on the water under it (they stay on the water when the
   map scrolls; the lake's highlights shimmer and sparkle). Settings, coins and the Egg Chest's bar stay at the top (they count up as
   the map comes into view), PLAY at the bottom. After a win the map plays it out: the things won fly into their counters, the map
   climbs to the next level, then the dragon flies in and taps the next level open (it turns gold), and PLAY bounces.
   Figma: "Journey map" frames, built from IconButton, CoinCapsule, Map/Chest bar, Map/Level (LevelBubble), TrailLight,
   Ripple, Dragon (Pose=Flying) and Button (Size=Hero). */
import { html, useEffect, useLayoutEffect, useRef, useState } from "../../vendor/htm-preact.js";
import { useStore } from "../core/store.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { popups } from "../core/popups.js";
import { sound } from "../core/sound.js";
import { reducedMotion, still, tick } from "../core/platform.js";
import { onStage } from "../core/stage.js";
import { launched } from "../core/loading.js";
import { LEVELS } from "../game/levels.js";
import { flyCoins, flyEggs, FLY_MS } from "../ui/fly.js";
import { Button, IconButton, CoinCapsule, Icon, Badge } from "../ui/kit.js";
import { Dragon, Egg, Chest, LevelBubble, TrailLight, Ripple, Sparkles } from "../ui/art.js";

// The map is a column the levels climb: level 1 at the foot. STEP is the climb from one level to the next; each level leans a little
// left or right of the middle (SWAY, by its number), so the trail winds.
const STEP = 102, TOP = 210, BOTTOM = 277, MID = 196;
const SWAY = [39, -9, 15, -13, -2];
const AHEAD = 3;   // the levels after the next one that show bright; further ones are dim
const nodeX = (n) => MID + SWAY[n % SWAY.length];
const mapH = () => TOP + (LEVELS.length - 1) * STEP + BOTTOM;
const nodeY = (n) => mapH() - BOTTOM - (n - 1) * STEP;
const radius = (state) => (state === "current" ? 44 : 37);
const guideY = (n) => nodeY(Math.min(n + 2, LEVELS.length)) - 85;   // the dragon's top on the map, flying ahead of level n
// Where the map sits for level k: scrolled so the level is two thirds of the way down (LAKE of the view), above PLAY; the ripple on
// the water under it, never above the lake's edge (at the map's scroll `at`, or that scroll); the dragon's layer ahead of it. home.css
// starts the ripple at the same spot.
const LAKE = 0.675, RIPPLE_DROP = 53;
function placement(el, k, at) {
  const lake = el.clientHeight * LAKE, top = Math.max(0, Math.min(nodeY(k) - lake, el.scrollHeight - el.clientHeight));
  return { top, ripple: { top: Math.max(nodeY(k) - (at ?? top), lake) + RIPPLE_DROP, left: nodeX(k) }, guide: guideY(k) - top };
}
// the middle of the stage a little low, on the screen: where things won fly from when there is no level to fly from
function middle() {
  const st = document.getElementById("stage").getBoundingClientRect();
  return { left: st.left + st.width / 2, top: st.top + st.height * 0.55, width: 0, height: 0 };
}

function timeLeft(ms) {
  const h = Math.max(0, Math.floor(ms / 36e5)), d = Math.floor(h / 24);
  return d ? `${d}d ${h % 24}h` : `${h}h ${Math.max(0, Math.floor(ms / 6e4) % 60)}m`;
}

/** Map/Trail: the three golden lights between level n and n + 1, in the gap between their bubbles, on a slight curve */
function Trail({ n, state }) {
  const ax = nodeX(n), ay = nodeY(n), bx = nodeX(n + 1), by = nodeY(n + 1);
  const len = Math.hypot(bx - ax, by - ay), from = radius(state(n)) / len, to = 1 - radius(state(n + 1)) / len;
  const bend = (bx > ax ? -1 : 1) * 6;
  return [0, 1, 2].map((i) => {
    const t = from + ((to - from) * (i + 0.5)) / 3, k = Math.sin(t * Math.PI) * bend;
    const x = ax + (bx - ax) * t + ((by - ay) / len) * k, y = ay + (by - ay) * t - ((bx - ax) / len) * k;
    return html`<${TrailLight} key=${i} cls="map-light" style=${`left:${x.toFixed(1)}px;top:${y.toFixed(1)}px`} />`;
  });
}

const TINTS = ["r", "y", "b"];   // a level's three eggs, spotted as in the game's egg bar

/* the lake's rising sparkles: tiny lights, pink, purple and gold, rising off its reflections and fading (home.css). Each: where it
   starts on the stage (x, y, %), its colour, how far it rises and sways (pt), how long it takes and when it started (s, before now,
   so the lake is never empty); a few are four-point stars. Motion only: not in Figma. */
const MOTES = [
  [6, 64, "pink", 110, 5, 7.4, 0.4], [11, 71, "gold", 90, 4, 6.6, 2.9, 1], [17, 66, "purple", 130, 6, 8.2, 5.1], [9, 79, "gold", 120, 5, 7.8, 1.7],
  [22, 75, "pink", 95, 4, 6.9, 4.4], [15, 86, "purple", 140, 6, 8.8, 6.6, 1], [44, 63, "gold", 85, 3, 6.4, 3.3], [52, 67, "pink", 115, 5, 7.6, 0.9],
  [58, 62, "purple", 100, 4, 7.1, 5.8, 1], [48, 74, "gold", 125, 6, 8.4, 2.2], [70, 66, "pink", 105, 5, 7.3, 6.1], [76, 61, "gold", 90, 4, 6.8, 1.2, 1],
  [83, 70, "purple", 135, 6, 8.6, 3.9], [88, 64, "gold", 100, 4, 7.0, 5.4], [92, 76, "pink", 120, 5, 7.9, 0.2], [86, 83, "purple", 110, 5, 7.5, 4.8, 1],
  [79, 78, "gold", 95, 4, 6.7, 7.2], [95, 68, "purple", 115, 5, 8.0, 2.6],
];
const LakeMotes = () => html`<div class="lake-motes" aria-hidden="true">${MOTES.map(([x, y, c, rise, sway, t, d, star]) =>
  html`<i class=${c + (star ? " star" : "")} style=${`--x:${x}%;--y:${y}%;--rise:${rise}px;--sway:${sway}px;--t:${t}s;--d:-${d}s`}></i>`)}</div>`;

/** Map/Level: State=Done (glass, played again on a tap) | Current (gold) | Next (glass, locked) | Locked (dim); Hard (the HARD tag on the current level).
    A Done level has its eggs (its stars) along its foot: Egg 1–3 = Lit (won) or Grey (missed).
    eggs: the eggs it shows; intro: the delay of their pop as the game opens (0: none); unlock: it has just turned gold (after a win).
    A locked level answers a tap all the same: a tap sound and a little shake (it cannot be played yet). */
function MapNode({ n, state, onClick, eggs = 0, intro = 0, unlock = false }) {
  const current = state === "current", locked = state === "next" || state === "locked", done = state === "done";
  const label = `Level ${n}, ${locked ? "locked" : current ? "play" : `done, ${eggs} of 3 eggs`}`;
  const nudge = (e) => {
    const el = e.currentTarget;
    sound.tap(); el.classList.remove("nudge"); void el.offsetWidth; el.classList.add("nudge");
  };
  return html`<button class=${"node " + state + (unlock ? " unlock" : "")} style=${`left:${nodeX(n)}px;top:${nodeY(n)}px`}
      onClick=${locked ? nudge : onClick} onAnimationEnd=${(e) => e.animationName === "node-nudge" && e.currentTarget.classList.remove("nudge")}
      aria-disabled=${locked ? "true" : undefined} data-level=${n} aria-label=${label} aria-current=${current ? "step" : undefined}>
    <span class="node-float">
      <${LevelBubble} state=${current ? "current" : state === "locked" ? "locked" : "open"} />
      <b class=${current ? "t-extrabold-52" : "t-extrabold-36"}>${n}</b>
      ${LEVELS[n - 1].hard && !locked && !done && html`<span class="hard t-extrabold-16">HARD</span>`}
    </span>
    ${done && html`<span class="lvl-eggs" aria-hidden="true">${TINTS.map((tint, i) => {
      const got = i < eggs;
      return html`<span key=${i} class=${`lvl-egg e${i}${got ? " got" : ""}`} style=${intro && got ? `--d:${intro + i * 90}ms` : undefined}>
        <${Egg} state=${got ? "lit" : "grey"} tint=${tint} /></span>`;
    })}</span>`}
    ${unlock && html`<i class="glint big" aria-hidden="true"></i>`}
  </button>`;
}

/* After a win the map plays it out, as a real game's does: it opens on the level just won, its eggs already there, and the things
   won fly into their counters (useCountUp): the coins first, as the map slides in, then the eggs. The map then climbs to the next
   level, still glass, and once the eggs have landed the dragon flies in from off the left of the screen, taps
   the level with its raised paw, and the level turns gold with a pop (PLAY bounces); the dragon waves, then flies on and off the right
   of the screen, never turning round. It is on the map only for that: not when the game opens, not when the map opens after a
   win, and not once it has flown off. A better try at a level won before plays the same way, without the
   dragon, and the map glides back to the level you are on. It plays what is new since the map last showed (kept here), so a few
   levels won at once (the debug panel) play out as one: one climb. Frames and reduced motion show it done. After a win the player
   always comes back here (You won!: Continue), and PLAY starts the next level. */
const UNLOCK_MS = 700;
const SWOOP = { arrive: 1150, tap: 260, wave: 1300, leave: 1050 };   // the dragon's flight in to the next level, its tap (the level
                                                                     // opens 40% in), its wave there, its flight off the screen
const PAW = { x: 0.92, y: 0.38 };                   // its raised paw, in the flying dragon's picture
// a point along a curve from p0 to p1 bending toward c
const bez = (p0, c, p1, t) => ({ x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * c.x + t * t * p1.x, y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * c.y + t * t * p1.y });
const pose = (p, rot = 0, face = 1) => `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scaleX(${face.toFixed(2)})`;
const glide = (t) => (1 - Math.cos(Math.PI * t)) / 2;
/** the dragon's flight along a curve, as keyframes: speed(t) spaces it out in time; it leans with the way it is going (nose down
    diving, up climbing), level at both ends */
function flightPath(p0, c, p1, speed, steps = 14) {
  return Array.from({ length: steps + 1 }, (_, k) => {
    const t = speed(k / steps), p = bez(p0, c, p1, t);
    const dx = 2 * (1 - t) * (c.x - p0.x) + 2 * t * (p1.x - c.x), dy = 2 * (1 - t) * (c.y - p0.y) + 2 * t * (p1.y - c.y);
    const lean = Math.max(-14, Math.min(14, (Math.atan2(dy, Math.abs(dx) + 1e-6) * 180) / Math.PI * 0.45)) * Math.sin(Math.PI * (k / steps));
    return { transform: pose(p, lean), offset: k / steps };
  });
}
/** the dragon's swoop to the level node, in its layer's points (g: the layer, with no flight on it): where it comes in from, where its
    raised paw touches the bubble (spot), where it waves (hover), where it leaves to, and the keyframes of each part */
function swoopPlan(g, node) {
  const sr = document.getElementById("stage").getBoundingClientRect(), s = sr.width / 393, gr = g.getBoundingClientRect(), nr = node.getBoundingClientRect();
  const w = gr.width / s, h = gr.height / s, gx = (gr.left - sr.left) / s;
  const rad = nr.width / 2 / s, cx = (nr.left - gr.left) / s + rad, cy = (nr.top - gr.top) / s + rad;
  const spot = { x: cx - 0.95 * rad - PAW.x * w, y: cy - 0.5 * rad - PAW.y * h };
  const hover = { x: spot.x - 10, y: spot.y - 12 };   // a little back from the bubble, where it waves
  const start = { x: -gx - w - 16, y: spot.y - 130 }, out = { x: 393 - gx + 16, y: hover.y - 320 };
  return {
    spot, hover,
    arrive: flightPath(start, { x: (start.x + spot.x) / 2, y: spot.y + 40 }, spot, (t) => 1 - (1 - t) ** 1.6),
    tap: [{ transform: pose(spot) }, { transform: pose({ x: spot.x + 7, y: spot.y + 5 }), offset: 0.4 }, { transform: pose({ x: spot.x - 2, y: spot.y - 1 }), offset: 0.75 }, { transform: pose(spot) }],
    leave: flightPath(hover, { x: hover.x + 20, y: hover.y - 150 }, out, (t) => t ** 1.6),
  };
}
/** a frame of the swoop (core/frames-run.js, before the map opens): "arrive" (on its way in, the level still glass), "tap" (its paw on the
    level as it pops gold) or "wave" (waving beside it, the level open); null: the map as it is */
export const swoopFrame = { step: null };
const last = { level: 0, finished: false, eggs: {} };
const remember = () => {
  last.level = save.level; last.finished = save.finished;
  last.eggs = Object.fromEntries(LEVELS.map(({ n }) => [n, save.eggs(n)]));
};
/** what the map has not shown yet: { r: the level to show, to: its eggs now, unlock: a new level is open }, or null */
function whatsNew() {
  if (!last.level || still || reducedMotion()) return null;
  const n = save.level, finishing = save.finished && !last.finished;
  if (finishing || n > last.level) { const r = finishing ? LEVELS.length : n - 1; return { r, to: save.eggs(r), unlock: !save.finished }; }
  if (n < last.level) return null;
  const better = LEVELS.filter(({ n: k }) => save.eggs(k) > (last.eggs[k] || 0)).pop();
  return better ? { r: better.n, to: save.eggs(better.n), unlock: false } : null;
}
const ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);

/* On the map the coins and the Egg Chest bar count up: from what they last showed this session (from none at a
   launch) to what there is now, once the map is in view (the loading screen gone, or the slide back from a level over), quick at
   first and settling, with a pop and a rising blip as they go (the coins first, then the bar). Coming back with more, the coins and
   eggs fly in instead (ui/fly.js): the coins first, bursting out of the level up into the capsule as the map slides in, then the
   eggs, lifting off the level's eggs into the bar, and each counter goes up as each one lands (fly: when, after the map starts
   sliding in). Less than before (coins spent, a chest just opened) shows at once; so does everything in frames and with reduced motion. */
const COUNT = {
  coins: { delay: 450, fly: 450, ms: (d) => Math.min(1400, 500 + 3 * d), blip: (i) => sound.coin(i) },
  eggs: { delay: 750, fly: 1050, ms: (d) => Math.min(1600, 500 + 80 * d), blip: (i) => sound.pop(i) },
};
const TICK_MS = 70;   // a pop at most this often
const seen = { coins: 0, eggs: 0 };
const pops = { coins: 0, eggs: 0 };   // every pop so far: tick-0 and tick-1 take turns, so each starts its animation again
/** the class that plays a counter's last pop (it stays on once the count has stopped, so the last step pops too) */
const popCls = (c) => (c.tick ? "tick-" + (c.tick % 2) : "");
const counted = { coins: false, eggs: false };   // counted once already (the launch's count is over or under way)
/** fly(delta, land): instead of counting, something flies in (coins, eggs), and land(share) adds each one's share as it lands, with a pop
    (the landings make their own sound); it returns what stops the flight. Not at the launch's count. Leaving the map stops a count or a
    flight and ends it where it would end, so it never plays again later. */
function useCountUp(key, value, live, fly = null) {
  const [shown, setShown] = useState({ v: seen[key], tick: pops[key] });
  useEffect(() => {
    if (!live) return;
    const back = counted[key]; counted[key] = true;
    if (still || reducedMotion() || value <= seen[key]) { seen[key] = value; setShown({ v: value, tick: pops[key] }); return; }
    const flying = fly && back, { ms, blip } = COUNT[key], delay = (flying && COUNT[key].fly) || COUNT[key].delay, from = seen[key];
    let raf = 0, timer = 0, gone = false, at = from, ticks = 0, last = 0, stopFly = null;
    const count = (dur) => {
      const t0 = performance.now();
      const step = () => {
        const now = performance.now(), k = Math.min(1, (now - t0) / dur), v = from + (value - from) * (1 - (1 - k) ** 3);
        if (Math.floor(v) > Math.floor(at) && now - last >= TICK_MS) { ticks++; pops[key]++; last = now; blip(Math.min(12, ticks)); }
        at = v; setShown({ v, tick: pops[key] });
        if (k < 1) raf = requestAnimationFrame(step); else seen[key] = value;
      };
      raf = requestAnimationFrame(step);
    };
    launched.then(() => {
      if (gone) return;
      timer = setTimeout(() => {
        if (flying) stopFly = fly(value - from, (share) => {
          if (gone) return;
          at = from + (value - from) * share; pops[key]++; setShown({ v: at, tick: pops[key] });
          if (share >= 1) seen[key] = value;
        });
        else count(ms(value - from));
      }, delay);
    });
    return () => { gone = true; clearTimeout(timer); cancelAnimationFrame(raf); stopFly?.(); seen[key] = Math.max(seen[key], value); };
  }, [value, live]);
  return still ? { v: value, tick: 0 } : shown;
}

/** Map/Chest bar: the Egg Chest's eggs so far and its timer, on the map and in the Egg Chest popup; Locked before chestUnlock.
    shown, tick: the eggs it shows while it fills on the map, and its pops so far (useCountUp); the eggs there are, otherwise.
    The timer counts down as it shows (a frame holds it still). */
export function ChestBar({ onClick, shown, tick = 0 }) {
  useStore(save);
  const [, setNow] = useState(0);
  const c = save.chest, { chestEggs: need, chestUnlock } = config.get(), open = save.chestOpen;
  useEffect(() => {
    if (!open || still) return;
    const timer = setInterval(() => setNow(Date.now()), 20e3);
    return () => clearInterval(timer);
  }, [open]);
  const eggs = shown ?? c.eggs, count = Math.min(Math.floor(eggs), need), full = open && eggs >= need;
  const filling = open && eggs < c.eggs;
  const Tag = onClick ? "button" : "div";
  return html`<${Tag} class=${"chest-bar" + (open ? "" : " locked") + (filling ? " filling" : "") + (tick ? " tick-" + (tick % 2) : "")} onClick=${onClick}
      aria-label=${open ? `Egg Chest, ${Math.min(c.eggs, need)} of ${need} eggs, ends in ${timeLeft(c.endsAt - Date.now())}` : `Egg Chest, unlocks after level ${chestUnlock}`}>
    <span class="cb-frame" aria-hidden="true"></span>
    ${open && html`<span class="cb-tab t-bold-14" aria-hidden="true"><${Icon} name="clock" />${timeLeft(c.endsAt - Date.now())}</span>`}
    <span class="cb-track" aria-hidden="true"><i style=${`width:${open ? Math.min(100, (eggs / need) * 100) : 0}%`}></i></span>
    <${Egg} tint="r" cls="cb-egg" />
    <b class=${"cb-count outlined " + (open ? "t-extrabold-20" : "t-extrabold-16")} aria-hidden="true">${open ? `${count}/${need}` : `Unlocks after level ${chestUnlock}`}</b>
    <${Chest} open=${full} cls=${"cb-chest" + (full ? " bounce" : "")} />
    ${!open && html`<${Badge} cls="cb-lock"><${Icon} name="lock" /></${Badge}>`}
  </${Tag}>`;
}

export function Home({ nav }) {
  useStore(save);
  useStore(nav);
  useStore(popups);
  const scroller = useRef(null), water = useRef(null), guide = useRef(null), touched = useRef(false), stop = useRef(null);
  const n = save.level;
  const onMap = nav.path === "/";
  const news = whatsNew();
  const [unlocked, setUnlocked] = useState(0);    // the level that has just opened (its pop), for a moment
  const [hops, setHops] = useState(0);            // PLAY's bounces so far: it bounces each time a level opens
  const [stageSize, setStageSize] = useState(0);  // the stage changed size (a turn, a resize): the map is placed again
  useEffect(() => onStage(() => setStageSize((k) => k + 1)), []);
  // the dragon's flight (its animations, and the wave before it flies off): it plays on after the win, until it is off the screen or
  // the map is left
  const flight = useRef({ anims: [], timer: 0 });
  const grounded = () => {
    const f = flight.current;
    clearTimeout(f.timer); f.anims.forEach((a) => a.cancel()); f.anims = [];
    guide.current?.classList.remove("swoop", "waving");
  };
  useEffect(() => { if (!onMap) grounded(); }, [onMap]);
  const at = news ? news.r : n;                   // the level the map is on: until the win has played, the one just won
  const posed = still && !save.finished ? swoopFrame.step : null;   // a frame of the dragon's swoop
  const opening = news?.unlock || posed === "arrive";   // the next level is still shut until the dragon taps it
  useEffect(() => { if (!news) remember(); });

  // the level the map is on sits two thirds of the way down, above PLAY, and the ripples lie on the water under it, the dragon flying
  // ahead on the left; they stay there as the map scrolls. Near the top of the map (levels 27-30) it cannot scroll that far and the level sits higher; the ripples stay on the lake.
  useLayoutEffect(() => {
    const el = scroller.current, ripple = water.current;
    if (!el) return;
    const { top } = placement(el, at);
    if (!touched.current) el.scrollTop = top;
    touched.current = false;
    const spot = placement(el, at, el.scrollTop);
    if (ripple) Object.assign(ripple.style, { top: `${spot.ripple.top}px`, left: `${spot.ripple.left}px` });
    // the dragon's layer too (its flights start from there): on the left, where the level two ahead is when the map is on its level
    if (guide.current) guide.current.style.top = `${spot.guide}px`;
  }, [at, n, stageSize]);
  // a frame of the swoop holds the dragon where that moment has it: 7/14 of its way in, its paw pressing into the bubble, or waving
  useLayoutEffect(() => {
    const g = guide.current, node = scroller.current?.querySelector(`.node[data-level="${n}"]`);
    if (!posed || !g || !node) return;
    g.style.transform = "";
    const plan = swoopPlan(g, node);
    g.style.transform = posed === "arrive" ? plan.arrive[7].transform : posed === "tap" ? plan.tap[1].transform : pose(plan.hover);
    g.classList.add("swoop");
    g.classList.toggle("waving", posed === "wave");
  }, [posed, n, stageSize]);

  // the win, once the map is in view: the flights (the counters'), the climb, then the dragon flies in and taps the next level open.
  // Leaving the map ends it where it would end.
  useEffect(() => {
    if (!onMap || !news) return;
    const { r, unlock } = news;
    let gone = false, raf = 0, ended = false, climbed = false;
    const timers = [], later = (ms, fn) => timers.push(setTimeout(() => !gone && fn(), ms));
    const end = () => {
      if (ended) return;
      ended = true; stop.current = null; remember();
      if (unlock) { setUnlocked(n); setHops((h) => h + 1); sound.unlock(); tick(20, save.settings.vibrate); setTimeout(() => setUnlocked((u) => (u === n ? 0 : u)), UNLOCK_MS); }
    };
    const land = grounded, flown = (a) => { flight.current.anims.push(a); return a; };
    // a touch on the map while it plays ends it at once, the map staying where the finger has it; the level opens all the same
    stop.current = () => { gone = true; timers.forEach(clearTimeout); cancelAnimationFrame(raf); land(); touched.current = true; end(); };
    // the dragon flies in from off the left of the screen to the next level, taps it with its raised paw (it opens), waves, and flies
    // on, off the right of the screen; it faces the way it flies all along, leaning into the climb and the dive
    const swoop = () => {
      const g = guide.current, node = scroller.current?.querySelector(`.node[data-level="${n}"]`);
      if (!climbed) return later(100, swoop);
      if (!g || !node) return end();
      const { spot, hover, arrive, tap, leave } = swoopPlan(g, node);
      grounded();   // any flight still going ends first: it takes the dragon off the map, so it comes before the swoop shows it
      g.classList.add("swoop"); sound.whoosh();
      const a =flown(g.animate(arrive, { duration: SWOOP.arrive, fill: "forwards" }));
      a.finished.then(() => {
        if (gone) return;
        const b = flown(g.animate(tap, { duration: SWOOP.tap, easing: "ease-out", fill: "forwards" }));
        later(SWOOP.tap * 0.4, end);
        // the wave and the flight off are the dragon's own: the map's win is over once the level has opened
        b.finished.then(() => {
          if (!ended) return;
          flown(g.animate([{ transform: pose(spot) }, { transform: pose(hover) }], { duration: 260, easing: "ease-out", fill: "forwards" }));
          g.classList.add("waving");
          flight.current.timer = setTimeout(() => {
            g.classList.remove("waving"); sound.whoosh();
            flown(g.animate(leave, { duration: SWOOP.leave, fill: "forwards" })).finished.then(land, () => {});
          }, SWOOP.wave);
        }, () => {});
      }, () => {});
    };
    // it comes in as the eggs land, the climb over by then
    if (unlock) later(COUNT.eggs.fly + FLY_MS + 300, swoop);
    // the map climbs to the next level once the eggs have left the level won
    later(COUNT.eggs.fly + 300, () => {
      const el = scroller.current;
      if (r === n) return later(450, end);   // the last level: no climb
      const to = placement(el, n), y0 = el.scrollTop, y1 = to.top, dur = Math.min(1100, 500 + 120 * Math.abs(n - r));
      const g0 = guideY(r) - y0, g1 = to.guide;   // on the screen (the same spot, but near the top of the map)
      const w0 = parseFloat(water.current.style.top), w1 = to.ripple.top, x0 = nodeX(r), x1 = to.ripple.left, t0 = performance.now();
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / dur), e = ease(k);
        el.scrollTop = y0 + (y1 - y0) * e;
        if (guide.current) guide.current.style.top = `${g0 + (g1 - g0) * e}px`;
        Object.assign(water.current.style, { top: `${w0 + (w1 - w0) * e}px`, left: `${x0 + (x1 - x0) * e}px` });
        if (k < 1) raf = requestAnimationFrame(step);
        else if (unlock) climbed = true;   // the dragon opens it
        else end();
      };
      raf = requestAnimationFrame(step);
    });
    return () => {
      gone = true; timers.forEach(clearTimeout); cancelAnimationFrame(raf); stop.current = null;
      if (!ended) land();   // left before the tap: the dragon is gone (once the level is open its flight off plays on)
      if (whatsNew()) remember();
    };
  }, [onMap, news && `${news.r}:${news.to}:${n}`]);

  // as the game opens, the eggs of the levels won pop in, the nearest first
  const [intro, setIntro] = useState(false);
  useEffect(() => {
    if (still || reducedMotion()) return;
    let gone = false, timer = 0;
    launched.then(() => { if (gone) return; setIntro(true); timer = setTimeout(() => setIntro(false), 2400); });
    return () => { gone = true; clearTimeout(timer); };
  }, []);

  const chestReady = save.chestOpen && save.chest.eggs >= config.get().chestEggs;
  // coins won (a win, the Egg Chest) fly up into the capsule, out of the level just won or the middle of the screen; it counts as they land
  const flyUp = (delta, land) => {
    const k = Math.max(4, Math.min(10, Math.round(delta / 5)));
    const lvl = news && document.querySelector(`.node[data-level="${news.r}"] .level-bubble`);
    return flyCoins({ from: lvl ? lvl.getBoundingClientRect() : middle(), to: document.querySelector(".map-hud .coins .coin"), n: k, onLand: (i) => {
      land((i + 1) / k); sound.coin(i); tick(6, save.settings.vibrate);
    } });
  };
  // eggs won fly into the Egg Chest's bar, lifting off the level's eggs (or the middle of the screen); it fills as each one lands
  const eggsUp = (delta, land) => {
    const k = Math.max(1, Math.min(10, Math.round(delta)));
    const slots = news ? [...document.querySelectorAll(`.node[data-level="${news.r}"] .lvl-egg.got`)] : [];
    return flyEggs({ from: (i) => slots[i] || middle(), to: document.querySelector(".chest-bar .cb-egg"), n: k, onLand: (i) => {
      land((i + 1) / k); sound.pop(i); tick(6, save.settings.vibrate);
    } });
  };
  const coins = useCountUp("coins", save.coins, onMap, flyUp), eggs = useCountUp("eggs", save.chest.eggs, onMap && save.chestOpen, eggsUp);
  const filled = eggs.v >= save.chest.eggs;
  // a full chest opens itself once the bar has filled (and once a popup open then has been closed)
  useEffect(() => {
    if (!onMap || !chestReady || !filled || popups.name) return;
    const timer = setTimeout(() => {
      if (nav.path === "/" && !popups.name) popups.open("chest-open");
    }, 500);
    return () => clearTimeout(timer);
  }, [onMap, chestReady, filled, popups.name]);

  const play = (level) => { sound.tap(); nav.go("/play/" + level); };
  const state = (k) => (k < n || (save.finished && k <= n) ? "done" : k === n ? (opening ? "next" : "current") : k <= n + AHEAD - (opening ? 1 : 0) ? "next" : "locked");
  return html`<div class="screen home">
    <div class="sky shaded" aria-hidden="true"></div>
    <div class="map-water" aria-hidden="true">
      <div class="lake-glints"><i></i></div><${Sparkles} cls="lake-sparkles" /><${LakeMotes} />
      <div class="map-ripple" ref=${water}><${Ripple} /></div>
    </div>
    <div class="map-scroll" ref=${scroller} role="region" aria-label="Levels" tabIndex="0"
        onPointerDown=${() => stop.current?.()} onWheel=${() => stop.current?.()}>
      <div class=${"map" + (intro ? " intro" : "")} style=${`height:${mapH()}px`}>
        ${LEVELS.slice(1).map(({ n: level }) => html`<${Trail} key=${"t" + level} n=${level - 1} state=${state} />`)}
        ${LEVELS.map(({ n: level }) => html`<${MapNode} key=${level} n=${level} state=${state(level)} onClick=${() => play(level)}
          eggs=${save.eggs(level)} unlock=${unlocked === level || (posed === "tap" && level === n)}
          intro=${intro ? 350 + Math.min(Math.max(n - 1 - level, 0), 5) * 120 : 0} />`)}
      </div>
    </div>
    ${!save.finished && html`<div class="map-guide" ref=${guide}><${Dragon} pose="flying" /></div>`}
    <header class="map-hud">
      <${IconButton} icon="gear" label="Settings" onClick=${() => { sound.tap(); popups.open("settings"); }} />
      <${CoinCapsule} coins=${Math.floor(coins.v)} cls=${popCls(coins)} onAdd=${() => { sound.tap(); nav.go("/shop"); }} />
    </header>
    <${ChestBar} shown=${eggs.v} tick=${eggs.tick} onClick=${() => { sound.tap(); popups.open(chestReady ? "chest-open" : "chest-info"); }} />
    <footer class="home-foot">
      <${Button} kind="primary" size="hero" wide cls=${hops ? "hop-" + (hops % 2) : ""} onClick=${() => play(n)} label=${`Play level ${n}`}
        lead=${html`<span class="lvl-lead"><b class="t-extrabold-16">Level</b><b class="t-extrabold-24">${n}</b></span>`}>PLAY</${Button}>
    </footer>
  </div>`;
}
