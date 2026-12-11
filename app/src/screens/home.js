/* Home: the journey map. A winding path up over floating islands, a node a level: done ones coloured, the current one with the baby
   dragon on it, the next ones locked. Top: coins and Settings. Bottom: the Egg Chest bar with its timer, Play ("Level 12") and the
   banner. Play starts the level at once: no pre-level popup, no lives (design document, "Journey map").
   Figma: "Home" frames, built from Home/Top bar, Map/Node (State=Done | Current | Locked), Map/Island header, Home/Chest bar, Button,
   BannerAd. */
import { html, useEffect, useRef } from "../../vendor/htm-preact.js";
import { useStore } from "../core/store.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { popups } from "../core/popups.js";
import { sound } from "../core/sound.js";
import { LEVELS, ISLANDS, islandOf } from "../game/levels.js";
import { Button, IconButton, CoinCapsule, BannerAd, Icon } from "../ui/kit.js";
import { Dragon, Island, Chest, Sparkles } from "../ui/art.js";

const STEP = 116, TOP = 150, BOTTOM = 120;                    // the map's spacing, its room above the last node and below the first
const nodeX = (n) => 196 + Math.sin(n * 0.95) * 104;
const mapH = () => TOP + (LEVELS.length - 1) * STEP + BOTTOM;
const nodeY = (n) => mapH() - BOTTOM - (n - 1) * STEP;

export function timeLeft(ms) {
  const h = Math.max(0, Math.floor(ms / 36e5)), d = Math.floor(h / 24);
  return d ? `${d}d ${h % 24}h` : `${h}h ${Math.max(0, Math.floor(ms / 6e4) % 60)}m`;
}

function MapPath() {
  const pts = LEVELS.map((l) => [nodeX(l.n), nodeY(l.n)]);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], my = (y0 + y1) / 2;
    d += ` C${x0} ${my} ${x1} ${my} ${x1} ${y1}`;
  }
  const doneTo = Math.min(save.level, LEVELS.length) - 1;
  let dDone = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i <= doneTo; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], my = (y0 + y1) / 2; dDone += ` C${x0} ${my} ${x1} ${my} ${x1} ${y1}`; }
  return html`<svg class="map-path" width="393" height=${mapH()} aria-hidden="true">
    <path d=${d} class="trail" /><path d=${dDone} class="trail done" />
  </svg>`;
}

export function MapNode({ n, state, onClick }) {
  const label = state === "locked" ? `Level ${n}, locked` : state === "current" ? `Level ${n}, play` : `Level ${n}, done`;
  return html`<button class=${"node " + state} style=${`left:${nodeX(n)}px;top:${nodeY(n)}px`} onClick=${onClick} disabled=${state === "locked"} aria-label=${label}>
    ${state === "current" && html`<i class="node-glow"></i><${Dragon} mood="happy" cls=${"node-dragon " + (nodeX(n) > 196 ? "left" : "right")} />`}
    <span class="node-face">${state === "locked" ? html`<${Icon} name="lock" />` : html`<b class="t-black-24 outlined-soft">${n}</b>`}</span>
    ${LEVELS[n - 1].hard && state !== "locked" && html`<span class="hard t-bold-11">HARD</span>`}
  </button>`;
}

export function ChestBar({ onClick }) {
  useStore(save);
  const c = save.chest, need = config.get().chestEggs, open = save.chestOpen;
  return html`<button class="chest-bar" onClick=${onClick} aria-label=${open ? `Egg Chest, ${c.eggs} of ${need} eggs` : `Egg Chest, unlocks at level ${config.get().chestUnlock}`}>
    <${Chest} open=${c.eggs >= need} cls=${c.eggs >= need ? "bounce" : ""} />
    <span class="cb-body">
      <span class="cb-top"><b class="t-extrabold-16">Egg Chest</b>${open && html`<span class="cb-time t-bold-14"><svg viewBox="0 0 24 24" class="icon"><path d="M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z" /></svg>${timeLeft(c.endsAt - Date.now())}</span>`}</span>
      ${open
        ? html`<span class="bar"><i style=${`width:${Math.min(100, (c.eggs / need) * 100)}%`}></i><b class="t-bold-14 outlined-soft">${Math.min(c.eggs, need)}/${need}</b></span>`
        : html`<span class="cb-lock t-bold-14">Unlocks at level ${config.get().chestUnlock}</span>`}
    </span>
  </button>`;
}

export function Home({ nav }) {
  useStore(save);
  const scroller = useRef(null);
  const n = save.level;
  // open on the current level
  useEffect(() => {
    const el = scroller.current; if (!el) return;
    el.scrollTop = nodeY(n) - el.clientHeight * 0.55;
  }, []);
  // a full chest opens itself
  useEffect(() => { if (save.chestOpen && save.chest.eggs >= config.get().chestEggs && !popups.name) setTimeout(() => popups.open("chest-open"), 500); }, [save.chest.eggs]);
  const play = () => { sound.tap(); nav.go("/play/" + n); };
  const state = (k) => (k < n || (save.finished && k <= n) ? "done" : k === n ? "current" : "locked");
  return html`<div class="screen home">
    <div class="sky" aria-hidden="true"><${Sparkles} n=${16} /><i class="cloud c1"></i><i class="cloud c2"></i><i class="cloud c3"></i></div>
    <div class="map-scroll" ref=${scroller}>
      <div class="map" style=${`height:${mapH()}px`}>
        ${ISLANDS.map((isl, i) => {
          const y0 = nodeY(isl.from) + 60, y1 = i + 1 < ISLANDS.length ? nodeY(ISLANDS[i + 1].from) + 60 : 0;
          return html`<div class=${"zone " + isl.sky} style=${`top:${y1}px;height:${y0 - y1}px`}></div>`;
        })}
        ${LEVELS.filter((l) => l.n % 2 === 0).map((l) => html`<div class=${"deco " + (l.n % 4 ? "l" : "r")} style=${`top:${nodeY(l.n) - 30}px`}><${Island} kind=${islandOf(l.n).sky} w=${l.n % 3 ? 120 : 96} /></div>`)}
        <${MapPath} />
        ${ISLANDS.map((isl) => html`<div class="island-head" style=${`top:${nodeY(isl.from) + 44}px`}><span class="t-extrabold-16 outlined-soft">${isl.name}</span></div>`)}
        ${LEVELS.map((l) => html`<${MapNode} key=${l.n} n=${l.n} state=${state(l.n)} onClick=${() => { sound.tap(); nav.go("/play/" + l.n); }} />`)}
      </div>
    </div>
    <header class="topbar">
      <${CoinCapsule} coins=${save.coins} />
      <span class="grow"></span>
      <${IconButton} icon="gear" label="Settings" onClick=${() => popups.open("settings")} />
    </header>
    <footer class="home-foot">
      <${ChestBar} onClick=${() => popups.open(save.chest.eggs >= config.get().chestEggs ? "chest-open" : "chest-info")} />
      <${Button} kind="primary" icon="play" wide onClick=${play}>${save.finished ? "Play again" : `Level ${n}`}</${Button}>
      <${BannerAd} />
    </footer>
  </div>`;
}
