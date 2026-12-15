/* Journey map: the levels climb the moonlit lake as glass bubbles joined by golden lights, each level won with its eggs under it; the
   next one is the gold bubble, floating, with the dragon flying ahead and ripples on the water under it (they stay on the water when the
   map scrolls; the lake's highlights shimmer and sparkle). Settings, coins, the Egg Chest's bar and the win streak stay at the top (they count up as the map comes into view), PLAY
   at the bottom. After a win the map plays it out: the level's eggs pop in, the map climbs to the next level, the things won fly into
   their counters, then the dragon swoops down and taps the next level open (it turns gold), and PLAY bounces.
   Figma: "Journey map" frames, built from IconButton, CoinCapsule, Map/Chest bar, Map/Streak, Map/Level (LevelBubble), TrailLight,
   Ripple, Dragon (Pose=Flying) and Button (Size=Hero). */
import { html, useEffect, useLayoutEffect, useRef, useState } from "../../vendor/htm-preact.js";
import { useStore } from "../core/store.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { popups } from "../core/popups.js";
import { sound } from "../core/sound.js";
import { reducedMotion, still, tick } from "../core/platform.js";
import { launched } from "../core/loading.js";
import { LEVELS } from "../game/levels.js";
import { flyCoins, flyEggs, flyFlame, FLY_MS } from "../ui/fly.js";
import { Button, IconButton, CoinCapsule, Streak, Icon, Badge } from "../ui/kit.js";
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

export function timeLeft(ms) {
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

/** Map/Level: State=Done (glass, played again on a tap) | Current (gold) | Next (glass, locked) | Locked (dim); Hard (the levels ahead).
    A Done level has its eggs (its stars) along its foot: Egg 1–3 = Lit (won) or Grey (missed).
    eggs: the eggs it shows; fresh: the first of them that pops in now (the map's win: a chime and a glint each); intro: the delay of
    their pop as the game opens (0: none); unlock: it has just turned gold (after a win) */
export function MapNode({ n, state, onClick, eggs = 0, fresh = 3, intro = 0, unlock = false }) {
  const current = state === "current", locked = state === "next" || state === "locked", done = state === "done";
  const label = `Level ${n}, ${locked ? "locked" : current ? "play" : `done, ${eggs} of 3 eggs`}`;
  return html`<button class=${"node " + state + (unlock ? " unlock" : "")} style=${`left:${nodeX(n)}px;top:${nodeY(n)}px`}
      onClick=${onClick} disabled=${locked} data-level=${n} aria-label=${label} aria-current=${current ? "step" : undefined}>
    <span class="node-float">
      <${LevelBubble} state=${current ? "current" : state === "locked" ? "locked" : "open"} />
      <b class=${current ? "t-extrabold-52" : "t-bold-40"}>${n}</b>
      ${LEVELS[n - 1].hard && !locked && !done && html`<span class="hard t-bold-11">HARD</span>`}
    </span>
    ${done && html`<span class="lvl-eggs" aria-hidden="true">${TINTS.map((tint, i) => {
      const got = i < eggs, pop = got && i >= fresh;
      return html`<span key=${i} class=${`lvl-egg e${i}${got ? " got" : ""}${pop ? " pop" : ""}`} style=${intro && got ? `--d:${intro + i * 90}ms` : undefined}>
        <${Egg} state=${got ? "lit" : "grey"} tint=${tint} />${pop && html`<i class="glint"></i>`}</span>`;
    })}</span>`}
    ${unlock && html`<i class="glint big" aria-hidden="true"></i>`}
  </button>`;
}

/* After a win the map plays it out, as a real game's does: it opens on the level just won, whose eggs pop in one by one (a chime and a
   glint each), then it climbs to the next level, still glass, the dragon flying along. The eggs, coins and streak won fly into their
   counters (useCountUp), and once the streak's flame has landed the dragon swoops down from where it hovers, taps the next level with
   its raised paw, and the level turns gold with a pop (PLAY bounces); the dragon waves, then turns and flies back up. A better try at a level won
   before plays the same way, without the dragon, and the map glides back to the level you are on. It plays what is new since the map
   last showed (kept here), so a few levels won at once (the debug panel) play out as one: the last one's eggs, one climb. Frames and
   reduced motion show it done. After a win the player always comes back here (You won!: Continue), and PLAY starts the next level. */
const EGG_AT = 480, EGG_GAP = 300, CLIMB_AFTER = 250, UNLOCK_MS = 700;
const SWOOP = { down: 720, tap: 260, wave: 1300, back: 880 };   // the dragon's dive to the next level, its tap (the level opens 40% in),
                                                                // its wave there, its flight back
const PAW = { x: 0.92, y: 0.38 };                   // its raised paw, in the flying dragon's picture
// a point along a curve from p0 to p1 bending toward c
const bez = (p0, c, p1, t) => ({ x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * c.x + t * t * p1.x, y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * c.y + t * t * p1.y });
const pose = (p, rot = 0, face = 1) => `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scaleX(${face.toFixed(2)})`;
const glide = (t) => (1 - Math.cos(Math.PI * t)) / 2;
const last = { level: 0, finished: false, eggs: {} };
const remember = () => {
  last.level = save.level; last.finished = save.finished;
  last.eggs = Object.fromEntries(LEVELS.map(({ n }) => [n, save.eggs(n)]));
};
/** what the map has not shown yet: { r: the level to show, from: the eggs it showed there, to: its eggs now, unlock: a new level is open }, or null */
function whatsNew() {
  if (!last.level || still || reducedMotion()) return null;
  const n = save.level, finishing = save.finished && !last.finished;
  if (finishing || n > last.level) { const r = finishing ? LEVELS.length : n - 1; return { r, from: last.eggs[r] || 0, to: save.eggs(r), unlock: !save.finished }; }
  if (n < last.level) return null;
  const better = LEVELS.filter(({ n: k }) => save.eggs(k) > (last.eggs[k] || 0)).pop();
  return better ? { r: better.n, from: last.eggs[better.n] || 0, to: save.eggs(better.n), unlock: false } : null;
}
const ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);

/* On the map the coins, the Egg Chest bar and the win streak count up: from what they last showed this session (from none at a
   launch) to what there is now, once the map is in view (the loading screen gone, or the slide back from a level over), quick at
   first and settling, with a pop and a rising blip as they go (the coins first, then the bar, then the streak). Coming back with more,
   the eggs, coins and streak fly in instead (ui/fly.js): the eggs first, lifting off the level's eggs into the bar, then the coins,
   bursting out of the level up into the capsule, then the streak's flame, rising out of the level into the streak, and each counter
   goes up as each one lands (fly: when, after the map is in view). Less than
   before (coins spent, a chest just opened, a streak broken) shows at once; so does everything in frames and with reduced motion. */
const COUNT = {
  coins: { delay: 450, fly: 950, ms: (d) => Math.min(1400, 500 + 3 * d), blip: (i) => sound.coin(i) },
  eggs: { delay: 750, fly: 450, ms: (d) => Math.min(1600, 500 + 80 * d), blip: (i) => sound.pop(i) },
  streak: { delay: 1050, fly: 1750, ms: (d) => Math.min(1400, 400 + 90 * d), blip: (i) => sound.streak(i) },
};
const TICK_MS = 70;   // a pop at most this often
const seen = { coins: 0, eggs: 0, streak: 0 };
const pops = { coins: 0, eggs: 0, streak: 0 };   // every pop so far: tick-0 and tick-1 take turns, so each starts its animation again
/** the class that plays a counter's last pop (it stays on once the count has stopped, so the last step pops too) */
const popCls = (c) => (c.tick ? "tick-" + (c.tick % 2) : "");
const counted = { coins: false, eggs: false, streak: false };   // counted once already (the launch's count is over or under way)
/** fly(delta, land): instead of counting, something flies in (coins, eggs, the flame), and land(share) adds each one's share as it lands, with a pop
    (the landings make their own sound). Not at the launch's count. */
function useCountUp(key, value, live, wait = 0, fly = null) {
  const [shown, setShown] = useState({ v: seen[key], tick: pops[key] });
  useEffect(() => {
    if (!live) return;
    const back = counted[key]; counted[key] = true;
    if (still || reducedMotion() || value <= seen[key]) { seen[key] = value; setShown({ v: value, tick: pops[key] }); return; }
    const flying = fly && back, { ms, blip } = COUNT[key], delay = (flying && COUNT[key].fly) || COUNT[key].delay, from = seen[key];
    let raf = 0, timer = 0, gone = false, at = from, ticks = 0, last = 0;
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
        if (flying) fly(value - from, (share) => {
          if (gone) return;
          at = from + (value - from) * share; pops[key]++; setShown({ v: at, tick: pops[key] });
          if (share >= 1) seen[key] = value;
        });
        else count(ms(value - from));
      }, delay + wait);
    });
    return () => { gone = true; clearTimeout(timer); cancelAnimationFrame(raf); seen[key] = Math.max(seen[key], at); };
  }, [value, live]);
  return still ? { v: value, tick: 0 } : shown;
}

/** Map/Chest bar: the Egg Chest's eggs so far and its timer, on the map and in the Egg Chest popup; Locked before chestUnlock.
    shown, tick: the eggs it shows while it fills on the map, and its pops so far (useCountUp); the eggs there are, otherwise */
export function ChestBar({ onClick, shown, tick = 0 }) {
  useStore(save);
  const c = save.chest, { chestEggs: need, chestUnlock } = config.get(), open = save.chestOpen;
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
  const scroller = useRef(null), water = useRef(null), guide = useRef(null), touched = useRef(false), stop = useRef(null);
  const n = save.level;
  const onMap = nav.path === "/";
  const news = whatsNew();
  const [shown, setShown] = useState(null);       // while the win plays: { eggs: the eggs shown on news.r so far }
  const [unlocked, setUnlocked] = useState(0);    // the level that has just opened (its pop), for a moment
  const [hops, setHops] = useState(0);            // PLAY's bounces so far: it bounces each time a level opens
  const at = news ? news.r : n;                   // the level the map is on: until the win has played, the one just won
  const opening = news?.unlock;                   // the next level is still shut until the dragon taps it
  useEffect(() => { if (!news) remember(); });

  // the level the map is on sits two thirds of the way down, above PLAY, and the ripples lie on the water under it, the dragon flying
  // ahead on the left; they stay there as the map scrolls. Near the top of the map (levels 27-30) it cannot scroll that far and the level sits higher; the ripples stay on the lake.
  useLayoutEffect(() => {
    const el = scroller.current, ripple = water.current;
    if (!el) return;
    const lake = el.clientHeight * 0.675, top = Math.max(0, Math.min(nodeY(at) - lake, el.scrollHeight - el.clientHeight));
    if (!touched.current) el.scrollTop = top;
    touched.current = false;
    if (ripple) Object.assign(ripple.style, { top: `${Math.max(nodeY(at) - el.scrollTop, lake) + 53}px`, left: `${nodeX(at)}px` });
    // the dragon too: it hovers on the left, where the level two ahead is when the map is on its level, and stays there as you scroll
    if (guide.current) guide.current.style.top = `${guideY(at) - top}px`;
  }, [at, n]);

  // the win, once the map is in view: the eggs, the climb, then (after the flights) the dragon taps the next level open. Leaving the map
  // ends it where it would end.
  useEffect(() => {
    if (!onMap || !news) return;
    const { r, from, to, unlock } = news;
    let gone = false, raf = 0, ended = false, climbed = false, flight = [];
    const timers = [], later = (ms, fn) => timers.push(setTimeout(() => !gone && fn(), ms));
    setShown({ eggs: from });
    for (let i = from; i < to; i++) later(EGG_AT + (i - from) * EGG_GAP, () => { setShown({ eggs: i + 1 }); sound.mapEgg(i); tick(12, save.settings.vibrate); });
    const end = () => {
      if (ended) return;
      ended = true; stop.current = null; remember(); setShown(null);
      if (unlock) { setUnlocked(n); setHops((h) => h + 1); sound.unlock(); tick(20, save.settings.vibrate); setTimeout(() => setUnlocked((u) => (u === n ? 0 : u)), UNLOCK_MS); }
    };
    const land = () => { flight.forEach((a) => a.cancel()); flight = []; guide.current?.classList.remove("swoop", "waving"); };
    // a touch on the map while it plays ends it at once, the map staying where the finger has it; the level opens all the same
    stop.current = () => { gone = true; timers.forEach(clearTimeout); cancelAnimationFrame(raf); land(); touched.current = true; end(); };
    // the dragon dives from where it hovers to the next level, taps it with its raised paw (it opens), waves, turns and flies back up
    const swoop = () => {
      const g = guide.current, node = scroller.current?.querySelector(`.node[data-level="${n}"]`);
      if (!climbed) return later(100, swoop);
      if (!g || !node) return end();
      const s = document.getElementById("stage").getBoundingClientRect().width / 393, gr = g.getBoundingClientRect(), nr = node.getBoundingClientRect();
      const rad = nr.width / 2 / s, cx = (nr.left - gr.left) / s + rad, cy = (nr.top - gr.top) / s + rad;
      const o = { x: 0, y: 0 }, up = { x: -4, y: -16 }, spot = { x: cx - 0.95 * rad - PAW.x * gr.width / s, y: cy - 0.5 * rad - PAW.y * gr.height / s };
      const down = [{ transform: pose(o), offset: 0 }, { transform: pose(up, -6), offset: 0.16 }];
      for (let k = 1; k <= 10; k++) { const t = k / 10; down.push({ transform: pose(bez(up, { x: -34, y: spot.y * 0.8 }, spot, glide(t)), 10 * Math.sin(Math.PI * t) - 6 * (1 - t)), offset: 0.16 + 0.84 * t }); }
      const tap = [{ transform: pose(spot) }, { transform: pose({ x: spot.x + 7, y: spot.y + 5 }), offset: 0.4 }, { transform: pose({ x: spot.x - 2, y: spot.y - 1 }), offset: 0.75 }, { transform: pose(spot) }];
      const hover = { x: spot.x - 10, y: spot.y - 12 };   // a little back from the bubble, where it waves
      const lift = { x: hover.x - 6, y: hover.y - 14 }, back = [{ transform: pose(hover), offset: 0 }, { transform: pose(lift, 6, -1), offset: 0.18 }];
      for (let k = 1; k <= 10; k++) { const t = k / 10; back.push({ transform: pose(bez(lift, { x: -64, y: spot.y * 0.4 }, o, glide(t)), 8 * Math.sin(Math.PI * t), t < 0.8 ? -1 : -1 + 2 * ((t - 0.8) / 0.2)), offset: 0.18 + 0.82 * t }); }
      g.classList.add("swoop"); sound.whoosh();
      const a = g.animate(down, { duration: SWOOP.down, fill: "forwards" });
      flight = [a];
      a.finished.then(() => {
        if (gone) return;
        const b = g.animate(tap, { duration: SWOOP.tap, easing: "ease-out", fill: "forwards" });
        flight.push(b);
        later(SWOOP.tap * 0.4, end);
        // the wave and the flight back are the dragon's own: the map's win is over once the level has opened
        b.finished.then(() => {
          if (!ended) return;
          const h = g.animate([{ transform: pose(spot) }, { transform: pose(hover) }], { duration: 260, easing: "ease-out", fill: "forwards" });
          flight.push(h);
          g.classList.add("waving");
          setTimeout(() => {
            g.classList.remove("waving"); sound.whoosh();
            const c = g.animate(back, { duration: SWOOP.back, fill: "forwards" });
            flight.push(c);
            c.finished.then(land, () => {});
          }, SWOOP.wave);
        }, () => {});
      }, () => {});
    };
    if (unlock && r !== n) later((to - from) * EGG_GAP + 150 + COUNT.streak.fly + FLY_MS, swoop);
    later(EGG_AT + (to - from) * EGG_GAP + CLIMB_AFTER, () => {
      const el = scroller.current, lake = el.clientHeight * 0.675, max = el.scrollHeight - el.clientHeight;
      if (r === n) return later(450, end);   // the last level: no climb
      const y0 = el.scrollTop, y1 = Math.max(0, Math.min(nodeY(n) - lake, max)), dur = Math.min(1100, 500 + 120 * Math.abs(n - r));
      const g0 = guideY(r) - y0, g1 = guideY(n) - y1;   // on the screen (the same spot, but near the top of the map)
      const w0 = parseFloat(water.current.style.top), w1 = Math.max(nodeY(n) - y1, lake) + 53, x0 = nodeX(r), x1 = nodeX(n), t0 = performance.now();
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
      if (!ended) land();   // left before the tap: the dragon is back where it hovers (once the level is open its flight back plays on)
      if (whatsNew()) { remember(); setShown(null); }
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
  // the counters wait for the level's eggs when a win plays
  const wait = news ? (news.to - news.from) * EGG_GAP + 150 : 0;
  // coins won (a win, the Egg Chest) fly up into the capsule, out of the level just won or the middle of the screen; it counts as they land
  const flyUp = (delta, land) => {
    const k = Math.max(4, Math.min(10, Math.round(delta / 5))), stage = document.getElementById("stage").getBoundingClientRect();
    const lvl = news && document.querySelector(`.node[data-level="${news.r}"] .level-bubble`);
    const from = lvl ? lvl.getBoundingClientRect() : { left: stage.left + stage.width / 2, top: stage.top + stage.height * 0.55, width: 0, height: 0 };
    flyCoins({ from, to: document.querySelector(".map-hud .coins .coin"), n: k, onLand: (i) => {
      land((i + 1) / k); sound.coin(i); tick(6, save.settings.vibrate);
    } });
  };
  // eggs won fly into the Egg Chest's bar, lifting off the level's eggs (or the middle of the screen); it fills as each one lands
  const eggsUp = (delta, land) => {
    const k = Math.max(1, Math.min(10, Math.round(delta))), stage = document.getElementById("stage").getBoundingClientRect();
    const slots = news ? [...document.querySelectorAll(`.node[data-level="${news.r}"] .lvl-egg.got`)] : [];
    const centre = { left: stage.left + stage.width / 2, top: stage.top + stage.height * 0.55, width: 0, height: 0 };
    flyEggs({ from: (i) => slots[i] || centre, to: document.querySelector(".chest-bar .cb-egg"), n: k, onLand: (i) => {
      land((i + 1) / k); sound.pop(i); tick(6, save.settings.vibrate);
    } });
  };
  // the streak's flame rises out of the level won (or the middle of the screen) and flies into the streak, which goes up as it lands
  const flameUp = (delta, land) => {
    const k = Math.max(1, Math.min(3, Math.round(delta))), stage = document.getElementById("stage").getBoundingClientRect();
    const lvl = news && document.querySelector(`.node[data-level="${news.r}"] .level-bubble`);
    const from = lvl ? lvl.getBoundingClientRect() : { left: stage.left + stage.width / 2, top: stage.top + stage.height * 0.55, width: 0, height: 0 };
    flyFlame({ from, to: document.querySelector(".streak-btn .flame"), n: k, stagger: 160, onLand: (i) => {
      land((i + 1) / k); sound.streak(4 + i); tick(10, save.settings.vibrate);
    } });
  };
  const coins = useCountUp("coins", save.coins, onMap, wait, flyUp), eggs = useCountUp("eggs", save.chest.eggs, onMap && save.chestOpen, wait, eggsUp);
  const streak = useCountUp("streak", save.streak, onMap, wait, flameUp);
  const filled = eggs.v >= save.chest.eggs;
  // a full chest opens itself once the bar has filled
  useEffect(() => {
    if (!onMap || !chestReady || !filled || popups.name) return;
    const timer = setTimeout(() => {
      if (nav.path === "/" && !popups.name) popups.open("chest-open");
    }, 500);
    return () => clearTimeout(timer);
  }, [onMap, chestReady, filled]);

  const play = (level) => { sound.tap(); nav.go("/play/" + level); };
  const state = (k) => (k < n || (save.finished && k <= n) ? "done" : k === n ? (opening ? "next" : "current") : k <= n + AHEAD - (opening ? 1 : 0) ? "next" : "locked");
  const eggsOn = (k) => (news && k === news.r ? (shown?.eggs ?? news.from) : save.eggs(k));
  return html`<div class="screen home">
    <div class="sky shaded" aria-hidden="true"></div>
    <div class="map-water" aria-hidden="true">
      <div class="lake-glints"><i></i></div><${Sparkles} cls="lake-sparkles" />
      <div class="map-ripple" ref=${water}><${Ripple} /></div>
    </div>
    <div class="map-scroll" ref=${scroller} role="region" aria-label="Levels" tabIndex="0"
        onPointerDown=${() => stop.current?.()} onWheel=${() => stop.current?.()}>
      <div class=${"map" + (intro ? " intro" : "")} style=${`height:${mapH()}px`}>
        ${LEVELS.slice(1).map(({ n: level }) => html`<${Trail} key=${"t" + level} n=${level - 1} state=${state} />`)}
        ${LEVELS.map(({ n: level }) => html`<${MapNode} key=${level} n=${level} state=${state(level)} onClick=${() => play(level)}
          eggs=${eggsOn(level)} fresh=${news && level === news.r ? news.from : 3} unlock=${unlocked === level}
          intro=${intro ? 350 + Math.min(Math.max(n - 1 - level, 0), 5) * 120 : 0} />`)}
      </div>
    </div>
    ${!save.finished && html`<div class="map-guide" ref=${guide}><${Dragon} pose="flying" /></div>`}
    <header class="map-hud">
      <${IconButton} icon="gear" label="Settings" onClick=${() => { sound.tap(); popups.open("settings"); }} />
      <${CoinCapsule} coins=${Math.floor(coins.v)} cls=${popCls(coins)} />
    </header>
    <${ChestBar} shown=${eggs.v} tick=${eggs.tick} onClick=${() => { sound.tap(); popups.open(chestReady ? "chest-open" : "chest-info"); }} />
    <button class="streak-btn" aria-label=${`Win streak: ${save.streak}`} onClick=${() => { sound.tap(); popups.open("streak"); }}>
      <${Streak} n=${Math.floor(streak.v)} cls=${popCls(streak)} />
    </button>
    <footer class="home-foot">
      <${Button} kind="primary" size="hero" wide cls=${hops ? "hop-" + (hops % 2) : ""} onClick=${() => play(n)} label=${`Play level ${n}`}
        lead=${html`<span class="lvl-lead"><b class="t-extrabold-16">Level</b><b class="t-extrabold-24">${n}</b></span>`}>PLAY</${Button}>
    </footer>
  </div>`;
}
