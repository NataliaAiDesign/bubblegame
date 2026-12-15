/* Journey map: the levels climb the moonlit lake as glass bubbles joined by golden lights; the next one is the gold bubble, floating,
   with the dragon flying ahead and ripples on the water under it (they stay on the water when the map scrolls). Settings, coins, the Egg Chest's bar and the win streak stay at the top (they count up as the map comes into view), PLAY at the bottom.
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

/* On the map the coins, the Egg Chest bar and the win streak count up: from what they last showed this session (from none at a
   launch) to what there is now, once the map is in view (the loading screen gone, or the slide back from a level over), quick at
   first and settling, with a pop and a rising blip as they go (the coins first, then the bar, then the streak). Less than before
   (coins spent, a chest just opened, a streak broken) shows at once; so does everything in frames and with reduced motion. */
const COUNT = {
  coins: { delay: 450, ms: (d) => Math.min(1400, 500 + 3 * d), blip: (i) => sound.coin(i) },
  eggs: { delay: 750, ms: (d) => Math.min(1600, 500 + 80 * d), blip: (i) => sound.pop(i) },
  streak: { delay: 1050, ms: (d) => Math.min(1400, 400 + 90 * d), blip: (i) => sound.streak(i) },
};
const TICK_MS = 70;   // a pop at most this often
const seen = { coins: 0, eggs: 0, streak: 0 };
const pops = { coins: 0, eggs: 0, streak: 0 };   // every pop so far: tick-0 and tick-1 take turns, so each starts its animation again
/** the class that plays a counter's last pop (it stays on once the count has stopped, so the last step pops too) */
const popCls = (c) => (c.tick ? "tick-" + (c.tick % 2) : "");
function useCountUp(key, value, live) {
  const [shown, setShown] = useState({ v: seen[key], tick: pops[key] });
  useEffect(() => {
    if (!live) return;
    if (still || reducedMotion() || value <= seen[key]) { seen[key] = value; setShown({ v: value, tick: pops[key] }); return; }
    const { delay, ms, blip } = COUNT[key], from = seen[key];
    let raf = 0, timer = 0, gone = false, at = from, ticks = 0, last = 0;
    launched.then(() => {
      if (gone) return;
      timer = setTimeout(() => {
        const t0 = performance.now(), dur = ms(value - from);
        const step = () => {
          const now = performance.now(), k = Math.min(1, (now - t0) / dur), v = from + (value - from) * (1 - (1 - k) ** 3);
          if (Math.floor(v) > Math.floor(at) && now - last >= TICK_MS) { ticks++; pops[key]++; last = now; blip(Math.min(12, ticks)); }
          at = v; setShown({ v, tick: pops[key] });
          if (k < 1) raf = requestAnimationFrame(step); else seen[key] = value;
        };
        raf = requestAnimationFrame(step);
      }, delay);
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
  const coins = useCountUp("coins", save.coins, onMap), eggs = useCountUp("eggs", save.chest.eggs, onMap && save.chestOpen);
  const streak = useCountUp("streak", save.streak, onMap);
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
      <${CoinCapsule} coins=${Math.floor(coins.v)} cls=${popCls(coins)} />
    </header>
    <${ChestBar} shown=${eggs.v} tick=${eggs.tick} onClick=${() => { sound.tap(); popups.open(chestReady ? "chest-open" : "chest-info"); }} />
    <button class="streak-btn" aria-label=${`Win streak: ${save.streak}`} onClick=${() => { sound.tap(); popups.open("streak"); }}>
      <${Streak} n=${Math.floor(streak.v)} cls=${popCls(streak)} />
    </button>
    <footer class="home-foot">
      <${Button} kind="primary" size="hero" wide onClick=${() => play(n)} label=${`Play level ${n}`}
        lead=${html`<span class="lvl-lead"><b class="t-extrabold-16">Level</b><b class="t-extrabold-24">${n}</b></span>`}>PLAY</${Button}>
    </footer>
  </div>`;
}
