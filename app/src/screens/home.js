/* Journey map: 30 levels across three floating islands. The chest, coins and next playable level stay within reach. */
import { html, useEffect, useRef, useState } from "../../vendor/htm-preact.js";
import { useStore } from "../core/store.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { popups } from "../core/popups.js";
import { sound } from "../core/sound.js";
import { LEVELS, ISLANDS, islandOf } from "../game/levels.js";
import { Button, IconButton, CoinCapsule, BannerAd, Icon } from "../ui/kit.js";
import { Dragon, Island, Chest } from "../ui/art.js";

const STEP = 111, TOP = 124, BOTTOM = 105;
// Levels go right, centre, left, centre and so on, so every step of the trail is the same piece, or its mirror.
const SWING = 93;
const nodeX = (n) => 196 + Math.round(Math.sin((n * Math.PI) / 2)) * SWING;
const mapH = () => TOP + (LEVELS.length - 1) * STEP + BOTTOM;
const nodeY = (n) => mapH() - BOTTOM - (n - 1) * STEP;

export function timeLeft(ms) {
  const h = Math.max(0, Math.floor(ms / 36e5)), d = Math.floor(h / 24);
  return d ? `${d}d ${h % 24}h` : `${h}h ${Math.max(0, Math.floor(ms / 6e4) % 60)}m`;
}

/* One step of the trail, between two levels, as it shows between their islands: the ends under the art are left out.
   VISIBLE is the part of the step's curve (0 at the lower level, 1 at the upper) that can show, measured on the map. */
const VISIBLE = [0.12, 0.6], EDGE = 9;
const piece = (() => {
  const p = [[0, STEP], [0, STEP / 2], [SWING, STEP / 2], [SWING, 0]];
  const at = (t) => {
    let q = p;
    while (q.length > 1) q = q.slice(1).map((b, i) => [q[i][0] + (b[0] - q[i][0]) * t, q[i][1] + (b[1] - q[i][1]) * t]);
    return q[0];
  };
  // The curve between VISIBLE[0] and VISIBLE[1], as its own cubic.
  const [t0, t1] = VISIBLE, d = (t) => {
    const e = 1e-4, a = at(Math.max(0, t - e)), b = at(Math.min(1, t + e)), k = (t1 - t0) / 3 / (Math.min(1, t + e) - Math.max(0, t - e));
    return [(b[0] - a[0]) * k, (b[1] - a[1]) * k];
  };
  const s = at(t0), f = at(t1), ds = d(t0), df = d(t1);
  const curve = [s, [s[0] + ds[0], s[1] + ds[1]], [f[0] - df[0], f[1] - df[1]], f];
  const pts = Array.from({ length: 41 }, (_, i) => at(t0 + ((t1 - t0) * i) / 40));
  const x = Math.floor(Math.min(...pts.map((q) => q[0])) - EDGE), y = Math.floor(Math.min(...pts.map((q) => q[1])) - EDGE);
  const w = Math.ceil(Math.max(...pts.map((q) => q[0])) + EDGE) - x, h = Math.ceil(Math.max(...pts.map((q) => q[1])) + EDGE) - y;
  const path = (flip) => {
    const c = curve.map(([cx, cy]) => [(flip ? SWING - cx : cx) - (flip ? SWING - x - w : x), cy - y]);
    const f2 = (q) => `${+q[0].toFixed(2)} ${+q[1].toFixed(2)}`;
    return `M${f2(c[0])} C${f2(c[1])} ${f2(c[2])} ${f2(c[3])}`;
  };
  return { x, y, w, h, right: path(false), left: path(true) };
})();

/* The step from level n to n + 1: Direction is the way it turns going up, Done once n + 1 is reached. */
export function MapPath({ n, done }) {
  const right = nodeX(n + 1) > nodeX(n), d = right ? piece.right : piece.left;
  const left = Math.min(nodeX(n), nodeX(n + 1)) + (right ? piece.x : SWING - piece.x - piece.w);
  return html`<svg class=${`map-path ${right ? "right" : "left"}${done ? " done" : ""}`} width=${piece.w} height=${piece.h}
      style=${`left:${left}px;top:${nodeY(n + 1) + piece.y}px`} aria-hidden="true">
    ${done
      ? html`<path d=${d} class="trail gold" />`
      : html`<path d=${d} class="trail edge" /><path d=${d} class="trail ice" />`}
    <path d=${d} class="trail lights" />
  </svg>`;
}

function MapIsland({ island, next }) {
  const y = nodeY(island.from), start = next ? nodeY(next.from) + 93 : 0;
  const side = nodeX(island.from) > 196 ? "left" : "right";
  return html`
    <div class=${"zone " + island.sky} style=${`top:${start}px;height:${y + 93 - start}px`} aria-hidden="true"></div>
    <div class=${"island-landmark " + side} style=${`top:${y - 117}px`} aria-hidden="true">
      <${Island} kind=${island.sky} landmark cls="landmark-art" />
    </div>
    <div class=${`island-head ${island.sky} ${side}`} style=${`top:${y + 42}px`}>
      <h2 class="t-extrabold-16">${island.name}</h2>
    </div>`;
}

export function MapNode({ n, state, onClick }) {
  const x = nodeX(n), current = state === "current", locked = state === "locked", island = islandOf(n);
  const label = `Level ${n}, ${locked ? "locked" : current ? "play" : "done"}`;
  return html`<button class=${"node " + state} style=${`left:${x}px;top:${nodeY(n)}px`}
      onClick=${onClick} disabled=${locked} data-level=${n} aria-label=${label} aria-current=${current ? "step" : undefined}>
    <${Island} kind=${island.sky} cls="node-island" />
    ${current && html`<${Dragon} cls=${"node-guide " + (x > 196 ? "left" : "right")} />`}
    <span class="node-face"><b class=${locked ? "t-extrabold-16" : "t-black-24"}>${n}</b></span>
    ${locked && html`<span class="node-lock"><${Icon} name="lock" /></span>`}
    ${LEVELS[n - 1].hard && !locked && html`<span class="hard t-bold-11">HARD</span>`}
  </button>`;
}

export function ChestBar({ onClick }) {
  useStore(save);
  const c = save.chest, need = config.get().chestEggs, open = save.chestOpen;
  return html`<button class="chest-bar" onClick=${onClick} aria-label=${open ? `Egg Chest, ${c.eggs} of ${need} eggs` : `Egg Chest, unlocks after level ${config.get().chestUnlock}`}>
    <${Chest} open=${c.eggs >= need} cls=${c.eggs >= need ? "bounce" : ""} />
    <span class="cb-body">
      <span class="cb-top"><b class="t-extrabold-16">Egg Chest</b>${open && html`<span class="cb-time t-bold-14"><svg viewBox="0 0 24 24" class="icon"><path d="M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" /></svg>${timeLeft(c.endsAt - Date.now())}</span>`}</span>
      ${open
        ? html`<span class="bar"><i style=${`width:${Math.min(100, (c.eggs / need) * 100)}%`}></i><b class="t-bold-14 outlined-soft">${Math.min(c.eggs, need)}/${need}</b></span>`
        : html`<span class="cb-lock t-bold-14">Unlocks after level ${config.get().chestUnlock}</span>`}
    </span>
  </button>`;
}

export function Home({ nav }) {
  useStore(save);
  useStore(nav);
  const scroller = useRef(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const n = save.level;
  const reached = Math.min(n, LEVELS.length);
  const onMap = nav.path === "/map";

  const updateCurrent = () => {
    const el = scroller.current;
    if (!el) return;
    const top = nodeY(reached) - el.scrollTop;
    setShowCurrent(top < 52 || top > el.clientHeight - 47);
  };
  const centerCurrent = () => {
    const el = scroller.current;
    el.scrollTop = nodeY(reached) - el.clientHeight * .59;
    updateCurrent();
  };
  useEffect(() => {
    centerCurrent();
    const observer = new ResizeObserver(updateCurrent);
    observer.observe(scroller.current);
    return () => observer.disconnect();
  }, [reached]);
  const findCurrent = () => {
    sound.tap();
    centerCurrent();
    scroller.current.querySelector(`[data-level="${reached}"]`)?.focus({ preventScroll: true });
  };

  const chestReady = save.chestOpen && save.chest.eggs >= config.get().chestEggs;
  useEffect(() => {
    if (!onMap || !chestReady || popups.name) return;
    const timer = setTimeout(() => {
      if (nav.path === "/map" && !popups.name) popups.open("chest-open");
    }, 500);
    return () => clearTimeout(timer);
  }, [onMap, chestReady]);

  const play = (level) => { sound.tap(); nav.go("/map/play/" + level); };
  const state = (k) => (k < n || (save.finished && k <= n) ? "done" : k === n ? "current" : "locked");
  return html`<div class="screen home">
    <div class="sky" aria-hidden="true"></div>
    <header class="topbar map-top">
      <${IconButton} icon="back" label="Back to title" onClick=${() => { sound.tap(); nav.back(); }} />
      <h1 class="t-extrabold-20">Journey map</h1>
      <${CoinCapsule} coins=${save.coins} />
      <${IconButton} icon="gear" label="Settings" onClick=${() => popups.open("settings")} />
    </header>
    <div class="map-viewport">
      <div class="map-scroll" ref=${scroller} onScroll=${updateCurrent} role="region" aria-label="Levels" tabIndex="0">
        <div class="map" style=${`height:${mapH()}px`}>
          ${ISLANDS.map((island, i) => html`<${MapIsland} key=${island.sky} island=${island} next=${ISLANDS[i + 1]} />`)}
          ${LEVELS.slice(1).map(({ n: level }) => html`<${MapPath} key=${level} n=${level - 1} done=${level <= reached} />`)}
          ${LEVELS.map(({ n: level }) => html`<${MapNode} key=${level} n=${level} state=${state(level)} onClick=${() => play(level)} />`)}
        </div>
      </div>
      ${showCurrent && html`<button class="map-jump t-extrabold-16" onClick=${findCurrent}>
        <${Icon} name="locate" /> Find level ${reached}
      </button>`}
    </div>
    <footer class="home-foot">
      <${ChestBar} onClick=${() => popups.open(chestReady ? "chest-open" : "chest-info")} />
      <${Button} kind="primary" icon="play" wide onClick=${() => play(reached)}>${save.finished ? "Play again" : `Play level ${reached}`}</${Button}>
      <${BannerAd} />
    </footer>
  </div>`;
}
