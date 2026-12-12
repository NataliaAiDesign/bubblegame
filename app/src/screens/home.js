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
// The trail winds through SECTION levels and then repeats, so the map is one section stacked.
const SECTION = 6;
const nodeX = (n) => 196 + Math.sin(((n - 0.5) * Math.PI * 2) / SECTION) * 93;
const mapH = () => TOP + (LEVELS.length - 1) * STEP + BOTTOM;
const nodeY = (n) => mapH() - BOTTOM - (n - 1) * STEP;

export function timeLeft(ms) {
  const h = Math.max(0, Math.floor(ms / 36e5)), d = Math.floor(h / 24);
  return d ? `${d}d ${h % 24}h` : `${h}h ${Math.max(0, Math.floor(ms / 6e4) % 60)}m`;
}

// One section of the trail, from a section's first level (bottom) to the next section's first (top).
const SECTION_H = SECTION * STEP;
const sectionPath = (() => {
  let path = `M${nodeX(1)} ${SECTION_H}`;
  for (let k = 1; k <= SECTION; k++) {
    const x0 = nodeX(k), x1 = nodeX(k + 1), y0 = SECTION_H - (k - 1) * STEP, y1 = SECTION_H - k * STEP;
    const bend = (y0 + y1) / 2;
    path += ` C${x0} ${bend} ${x1} ${bend} ${x1} ${y1}`;
  }
  return path;
})();

export function MapPath({ done }) {
  return html`<svg class=${"map-path" + (done ? " done" : "")} width="393" height=${SECTION_H} aria-hidden="true">
    ${done
      ? html`<path d=${sectionPath} class="trail gold" />`
      : html`<path d=${sectionPath} class="trail edge" /><path d=${sectionPath} class="trail ice" />`}
    <path d=${sectionPath} class="trail lights" />
  </svg>`;
}

/* The trail is MapPath repeated from level 1 up; the reached part is the Done kind, cut off at the current level. */
function MapTrail({ level }) {
  const count = Math.ceil((LEVELS.length - 1) / SECTION), top = nodeY(1 + count * SECTION);
  const sections = (done) => Array.from({ length: count }, (_, i) => html`<${MapPath} key=${i} done=${done} />`);
  return html`
    <div class="map-trail" style=${`top:${top}px;height:${nodeY(1) - top}px`} aria-hidden="true">${sections(false)}</div>
    <div class="map-trail reached" style=${`top:${nodeY(level)}px;height:${nodeY(1) - nodeY(level)}px`} aria-hidden="true">
      ${sections(true)}
    </div>`;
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
          <${MapTrail} level=${reached} />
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
