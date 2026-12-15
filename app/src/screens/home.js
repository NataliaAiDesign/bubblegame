/* Journey map: the levels climb the moonlit lake as glass bubbles joined by golden lights; the next one is the gold bubble, floating,
   with the dragon flying ahead and ripples on the water under it (they stay on the water when the map scrolls). Settings, coins, the Egg Chest's bar (it fills up as the map comes into view) and the win streak stay at the top, PLAY at the bottom.
   Figma: "Journey map" frames, built from IconButton, CoinCapsule, Map/Chest bar, Map/Streak, Map/Level (LevelBubble), TrailLight,
   Ripple, Dragon (Pose=Flying) and Button (Size=Hero). */
import { html, useEffect, useLayoutEffect, useRef, useState } from "../../vendor/htm-preact.js";
import { useStore } from "../core/store.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { popups } from "../core/popups.js";
import { sound } from "../core/sound.js";
import { reducedMotion, still } from "../core/platform.js";
import { launched } from "../core/loading.js";
import { LEVELS } from "../game/levels.js";
import { Button, IconButton, CoinCapsule, Streak, Icon } from "../ui/kit.js";
import { Dragon, Egg, Chest, LevelBubble, TrailLight, Ripple } from "../ui/art.js";

// The map is a column the levels climb: level 1 at the foot. STEP is the climb from one level to the next; each level leans a little
// left or right of the middle (SWAY, by its number), so the trail winds.
const STEP = 102, TOP = 210, BOTTOM = 277, MID = 196;
const SWAY = [39, -9, 15, -13, -2];
const AHEAD = 3;   // the levels after the next one that show bright; further ones are dim
const nodeX = (n) => MID + SWAY[n % SWAY.length];
const mapH = () => TOP + (LEVELS.length - 1) * STEP + BOTTOM;
const nodeY = (n) => mapH() - BOTTOM - (n - 1) * STEP;
const radius = (state) => (state === "current" ? 44 : 37);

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

/** Map/Level: State=Done (glass, played again on a tap) | Current (gold) | Next (glass, locked) | Locked (dim) */
export function MapNode({ n, state, onClick }) {
  const current = state === "current", locked = state === "next" || state === "locked";
  const label = `Level ${n}, ${locked ? "locked" : current ? "play" : "done"}`;
  return html`<button class=${"node " + state} style=${`left:${nodeX(n)}px;top:${nodeY(n)}px`}
      onClick=${onClick} disabled=${locked} data-level=${n} aria-label=${label} aria-current=${current ? "step" : undefined}>
    <span class="node-float">
      <${LevelBubble} state=${current ? "current" : state === "locked" ? "locked" : "open"} />
      <b class=${current ? "t-extrabold-52" : "t-bold-40"}>${n}</b>
      ${LEVELS[n - 1].hard && !locked && html`<span class="hard t-bold-11">HARD</span>`}
    </span>
  </button>`;
}

/* On the map the Egg Chest bar fills up: from what it last showed this session (from none at a launch) to the eggs there are now,
   once the map is in view (the loading screen gone, or the slide back from a level over), quick at first and settling, the count
   ticking up egg by egg with a pop. Fewer eggs (a chest just opened) show at once; so does everything in frames and with reduced
   motion. */
const FILL_DELAY = 450, FILL_MS = 500, FILL_PER_EGG = 80, FILL_MAX_MS = 1600;
let seen = 0;
function useEggFill(eggs, live) {
  const [shown, setShown] = useState(seen);
  useEffect(() => {
    if (!live) return;
    if (still || reducedMotion() || eggs <= seen) { seen = eggs; setShown(eggs); return; }
    const from = seen;
    let raf = 0, timer = 0, gone = false, at = from;
    launched.then(() => {
      if (gone) return;
      timer = setTimeout(() => {
        const t0 = performance.now(), dur = Math.min(FILL_MAX_MS, FILL_MS + FILL_PER_EGG * (eggs - from));
        const step = () => {
          const k = Math.min(1, (performance.now() - t0) / dur), v = from + (eggs - from) * (1 - (1 - k) ** 3);
          if (Math.floor(v) > Math.floor(at)) sound.pop(Math.min(12, Math.floor(v) - Math.floor(from)));
          at = v; setShown(v);
          if (k < 1) raf = requestAnimationFrame(step); else seen = eggs;
        };
        raf = requestAnimationFrame(step);
      }, FILL_DELAY);
    });
    return () => { gone = true; clearTimeout(timer); cancelAnimationFrame(raf); seen = Math.max(seen, at); };
  }, [eggs, live]);
  return still ? eggs : shown;
}

/** Map/Chest bar: the Egg Chest's eggs so far and its timer, on the map and in the Egg Chest popup; Locked before chestUnlock.
    shown: the eggs it shows while it fills on the map (useEggFill); the eggs there are, otherwise */
export function ChestBar({ onClick, shown }) {
  useStore(save);
  const c = save.chest, { chestEggs: need, chestUnlock } = config.get(), open = save.chestOpen;
  const eggs = shown ?? c.eggs, count = Math.min(Math.floor(eggs), need), full = open && eggs >= need;
  const filling = open && eggs < c.eggs;
  const Tag = onClick ? "button" : "div";
  return html`<${Tag} class=${"chest-bar" + (open ? "" : " locked") + (filling ? " filling tick-" + (count % 2) : "")} onClick=${onClick}
      aria-label=${open ? `Egg Chest, ${Math.min(c.eggs, need)} of ${need} eggs, ends in ${timeLeft(c.endsAt - Date.now())}` : `Egg Chest, unlocks after level ${chestUnlock}`}>
    <span class="cb-frame" aria-hidden="true"></span>
    ${open && html`<span class="cb-tab t-bold-14" aria-hidden="true"><${Icon} name="clock" />${timeLeft(c.endsAt - Date.now())}</span>`}
    <span class="cb-track" aria-hidden="true"><i style=${`width:${open ? Math.min(100, (eggs / need) * 100) : 0}%`}></i></span>
    <${Egg} tint="r" cls="cb-egg" />
    <b class=${"cb-count outlined " + (open ? "t-extrabold-20" : "t-extrabold-16")} aria-hidden="true">${open ? `${count}/${need}` : `Unlocks after level ${chestUnlock}`}</b>
    <${Chest} open=${full} cls=${"cb-chest" + (full ? " bounce" : "")} />
  </${Tag}>`;
}

export function Home({ nav }) {
  useStore(save);
  useStore(nav);
  const scroller = useRef(null), water = useRef(null);
  const n = save.level;
  const onMap = nav.path === "/";

  // the next level sits two thirds of the way down, above PLAY, and the ripples lie on the water under it; they stay there as the map
  // scrolls. Near the top of the map (levels 27-30) it cannot scroll that far and the level sits higher, but the ripples stay on the lake.
  useLayoutEffect(() => {
    const el = scroller.current, ripple = water.current;
    if (!el) return;
    const lake = el.clientHeight * 0.675;
    el.scrollTop = nodeY(n) - lake;
    if (ripple) Object.assign(ripple.style, { top: `${Math.max(nodeY(n) - el.scrollTop, lake) + 53}px`, left: `${nodeX(n)}px` });
  }, [n]);

  const chestReady = save.chestOpen && save.chest.eggs >= config.get().chestEggs;
  const eggs = useEggFill(save.chest.eggs, onMap && save.chestOpen), filled = eggs >= save.chest.eggs;
  // a full chest opens itself once the bar has filled
  useEffect(() => {
    if (!onMap || !chestReady || !filled || popups.name) return;
    const timer = setTimeout(() => {
      if (nav.path === "/" && !popups.name) popups.open("chest-open");
    }, 500);
    return () => clearTimeout(timer);
  }, [onMap, chestReady, filled]);

  const play = (level) => { sound.tap(); nav.go("/play/" + level); };
  const state = (k) => (k < n || (save.finished && k <= n) ? "done" : k === n ? "current" : k <= n + AHEAD ? "next" : "locked");
  const guideY = nodeY(Math.min(n + 2, LEVELS.length)) - 85;
  return html`<div class="screen home">
    <div class="sky shaded" aria-hidden="true"></div>
    <div class="map-water" aria-hidden="true"><div class="map-ripple" ref=${water}><${Ripple} /></div></div>
    <div class="map-scroll" ref=${scroller} role="region" aria-label="Levels" tabIndex="0">
      <div class="map" style=${`height:${mapH()}px`}>
        ${LEVELS.slice(1).map(({ n: level }) => html`<${Trail} key=${"t" + level} n=${level - 1} state=${state} />`)}
        ${LEVELS.map(({ n: level }) => html`<${MapNode} key=${level} n=${level} state=${state(level)} onClick=${() => play(level)} />`)}
        ${!save.finished && html`<div class="map-guide" style=${`top:${guideY}px`}><${Dragon} pose="flying" /></div>`}
      </div>
    </div>
    <header class="map-hud">
      <${IconButton} icon="gear" label="Settings" onClick=${() => { sound.tap(); popups.open("settings"); }} />
      <${CoinCapsule} coins=${save.coins} />
    </header>
    <${ChestBar} shown=${eggs} onClick=${() => { sound.tap(); popups.open(chestReady ? "chest-open" : "chest-info"); }} />
    <button class="streak-btn" aria-label=${`Win streak: ${save.streak}`} onClick=${() => { sound.tap(); popups.open("streak"); }}>
      <${Streak} n=${save.streak} />
    </button>
    <footer class="home-foot">
      <${Button} kind="primary" size="hero" wide onClick=${() => play(n)} label=${`Play level ${n}`}
        lead=${html`<span class="lvl-lead"><b class="t-extrabold-16">Level</b><b class="t-extrabold-24">${n}</b></span>`}>PLAY</${Button}>
    </footer>
  </div>`;
}
