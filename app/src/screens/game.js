/* Gameplay (design document, "Gameplay elements"): 1 the top bar (Pause, the level, coins), 2 the egg bar, 3 the board, 4 the aim line,
   5 the dragon shooter (loaded and next bubble, a free swap and the bubbles-left counter), 6 the eyrie, 7 the powerup bar, 8 the banner.
   Figma: "Gameplay" frames, built from Game/Top bar, Game/Egg bar, Bubble, Game/Shooter, Game/Eyrie, Game/Powerup slot (State=Owned |
   Buy | Locked | Armed | Glow), BannerAd. */
import { html, useEffect, useRef, useState } from "../../vendor/htm-preact.js";
import { useStore } from "../core/store.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { popups } from "../core/popups.js";
import { toStage, onStage } from "../core/stage.js";
import { sound } from "../core/sound.js";
import { game } from "../game/engine.js";
import * as B from "../game/board.js";
import { IconButton, CoinCapsule, Bubble, BannerAd, Icon } from "../ui/kit.js";
import { Dragon, Egg, Nest, PowerupIcon } from "../ui/art.js";

export const POWERUPS = [
  { id: "swap", name: "Swap colour", hint: "Turns the loaded bubble into any colour still on the board." },
  { id: "rainbow", name: "Rainbow bubble", hint: "Matches any colour it lands next to." },
  { id: "fire", name: "Fire breath", hint: "Burns every bubble along the aim line." },
  { id: "mega", name: "Mega bubble", hint: "Explodes where it lands and pops everything around." },
  { id: "plus10", name: "+10 bubbles", hint: "Adds 10 bubbles when 5 or fewer are left." },
];
const TEACH = {
  aim: null,   // the tutorial hand (Tutorial below)
  chains: { title: "Chains!", text: "Hit a chained bubble twice with its colour to free it." },
  rocks: { title: "Rocks!", text: "Nothing pops a rock. Pop what holds it up to drop it." },
};

function TopBar() {
  useStore(save);
  return html`<header class="topbar game-top">
    <${IconButton} icon="pause" label="Pause" onClick=${() => { sound.tap(); popups.open("leave"); }} />
    <span class="lvl capsule"><span class="cap-val t-extrabold-20 outlined-soft">Level ${game.level.n}</span>${game.level.hard && html`<b class="hard t-bold-11">HARD</b>`}</span>
    <${CoinCapsule} coins=${save.coins} />
  </header>`;
}

/** Game/Egg bar: how much of the board is cleared, with the three eggs at their rescue points; an egg out of reach is grey */
function EggBar() {
  const at = config.get().eggRescue;
  const progress = Math.round(game.cleared * 100);
  return html`<div class="egg-hud" role="img" aria-label=${`${progress}% cleared, ${game.eggsInReach} eggs in reach`}>
    <div class="egg-hud-label t-bold-14"><span>Egg rescue</span><span>${progress}%</span></div>
    <div class="egg-bar">
      <span class="bar"><i style=${`width:${game.cleared * 100}%`}></i></span>
      ${at.map((x, i) => html`<span class=${"bar-egg" + (game.rescued > i ? " got" : "")} style=${`left:${x * 100}%`}><${Egg} state=${game.inReach(i) ? "lit" : "grey"} tint=${["r", "y", "b"][i]} /></span>`)}
    </div>
  </div>`;
}

function Guide() {
  if (!game.guide) return null;
  const pts = game.guide.pts.map((p) => `${p.x},${p.y}`).join(" ");
  const fire = game.armed === "fire", end = game.guide.cell;
  return html`<svg class=${"guide" + (fire ? " fire" : "")} width=${B.BOARD_W} height="100%" aria-hidden="true">
    <polyline points=${pts} />
    ${end && !fire && html`<circle class="ghost" cx=${B.cx(end.r, end.c)} cy=${B.cy(end.r)} r=${B.R - 2} />`}
  </svg>`;
}

function Fx() {
  return game.fx.map((f) => {
    if (f.kind === "beam") return html`<svg key=${f.id} class="fx-beam" width=${B.BOARD_W} height="100%" aria-hidden="true"><polyline points=${f.pts.map((p) => `${p.x},${p.y}`).join(" ")} /></svg>`;
    if (f.kind === "blast") return html`<i key=${f.id} class="fx-blast" style=${`left:${f.x}px;top:${f.y}px`}></i>`;
    if (f.kind === "crack" || f.kind === "unchain") return html`<i key=${f.id} class=${"fx-" + f.kind} style=${`left:${f.x}px;top:${f.y}px`}></i>`;
    return html`<i key=${f.id} class=${`bubble b-${f.color} fx-${f.kind}`} style=${`left:${f.x - B.R}px;top:${f.y - B.R}px;animation-delay:${f.delay}ms;--dx:${((f.x * 7) % 40) - 20}px`}></i>`;
  });
}

/** the shot in the air: moved every frame without a Preact render */
function Shot() {
  const ref = useRef(null);
  useEffect(() => game.onFrame((s) => { if (ref.current) ref.current.style.transform = `translate(${s.x - B.R}px,${s.y - B.R}px)`; }), []);
  if (!game.shot) return null;
  return html`<i ref=${ref} class=${`bubble b-${game.shot.color} shot`} style=${`transform:translate(${game.shot.x - B.R}px,${game.shot.y - B.R}px)`}></i>`;
}

function Eyrie() {
  return html`<div class="eyrie" aria-label=${`Eyrie: ${game.rescued} eggs rescued`}>
    <div class="eyrie-eggs">${[0, 1, 2].map((i) => html`<${Egg} state=${game.rescued > i ? (game.inReach(i) ? "lit" : "grey") : "empty"} tint=${["r", "y", "b"][i]} cls=${game.rescued > i ? "landed" : ""} />`)}</div>
    <${Nest} />
  </div>`;
}

function Shooter({ onSwap }) {
  const loaded = game.armed === "rainbow" ? "w" : game.armed === "mega" ? "m" : game.current;
  const low = game.shots <= config.get().plus10At;
  const canSwap = game.phase === "ready" && game.next && config.get().freeSwap && !game.armed;
  return html`<div class="shooter" style=${`left:${game.launcher.x}px;top:${game.launcher.y}px`}>
    <button class="dragon-btn" aria-label="Swap bubbles with the dragon" tabIndex="-1" onClick=${onSwap} disabled=${!canSwap}>
      <${Dragon} mood=${game.phase === "won" ? "happy" : game.phase === "lost" ? "sad" : "idle"} cls=${game.armed === "fire" ? "breathing" : ""} />
    </button>
    ${loaded && !game.shot && game.armed !== "fire" && html`<${Bubble} v=${loaded} x=${0} y=${0} cls="loaded" />`}
    ${game.armed === "fire" && html`<i class="flame-ball" aria-hidden="true"></i>`}
    ${game.next && html`<button class="next" aria-label="Swap the loaded and next bubble" onClick=${onSwap} disabled=${!canSwap}>
      <${Bubble} v=${game.next} x=${0} y=${0} cls="mini" />
      <span class="next-label t-bold-11"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5h11m-3-3 3 3-3 3m4 3H3m3-3-3 3 3 3" /></svg>Swap</span>
    </button>`}
    <div class=${"counter" + (low ? " low" : "")}><b class="t-black-24 outlined-soft">${game.shots}</b><span class="t-bold-11">Shots left</span></div>
  </div>`;
}

function ColorPicker() {
  if (!game.picker) return null;
  const on = B.colorsOn(game.board);
  return html`<div class="picker" role="dialog" aria-label="Pick a colour" style=${`left:${game.launcher.x}px;top:${game.launcher.y - 86}px`}>
    ${on.map((c) => html`<button class="pick" aria-label=${"Colour " + c} onClick=${() => game.pickColor(c)}><${Bubble} v=${c} x=${0} y=${0} /></button>`)}
  </div>`;
}

function PowerupBar() {
  useStore(save);
  const { powerups: pu, plus10At, plus10MaxUses } = config.get(), n = game.level.n;
  return html`<nav class="pu-bar" aria-label="Powerups">${POWERUPS.map((p) => {
    const locked = n < pu[p.id].unlock, owned = save.owned(p.id), armed = game.armed === p.id || (p.id === "swap" && game.picker);
    const capped = p.id === "plus10" && game.plus10Used >= plus10MaxUses;
    const needsFewerShots = p.id === "plus10" && game.shots > plus10At;
    const unavailable = locked || capped || needsFewerShots;
    const state = locked ? "locked" : armed ? "armed" : unavailable ? "dim" : owned ? "owned" : "buy";
    const detail = locked ? `unlocks at level ${pu[p.id].unlock}` : capped ? "use limit reached for this level" :
      needsFewerShots ? `available at ${plus10At} shots or fewer` : owned ? `${owned} left` : "buy";
    const tap = () => { sound.tap(); if (!owned && !armed) popups.open("buy", { powerup: p.id }); else game.arm(p.id); };
    return html`<button class=${"pu " + state + (p.id === "plus10" && !unavailable ? " glow" : "")} onClick=${tap} disabled=${unavailable}
        aria-label=${`${p.name}, ${detail}`} aria-pressed=${owned && p.id !== "plus10" && p.id !== "swap" ? armed : undefined}
        aria-expanded=${p.id === "swap" && owned ? armed : undefined}>
      <${PowerupIcon} kind=${p.id} />
      ${locked || capped ? html`<span class="pu-badge lock"><${Icon} name="lock" /></span>` :
        needsFewerShots ? html`<span class="pu-badge t-bold-11">≤${plus10At}</span>` :
        armed ? html`<span class="pu-badge ready"><${Icon} name="check" /></span>` :
        owned ? html`<span class="pu-badge t-bold-14">${owned}</span>` : html`<span class="pu-badge plus"><${Icon} name="plus" /></span>`}
    </button>`;
  })}</nav>`;
}

/** Level 1: matching and aiming basics until the first shot */
function Tutorial() {
  return html`<div class="tutorial" aria-live="polite">
    <div class="hand" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M18 44c-4-4-9-10-10-14-1-3 2-5 5-3l4 4V10a3 3 0 0 1 6 0v12l1-4a3 3 0 0 1 6 1l1-1a3 3 0 0 1 5 2l1 1a3 3 0 0 1 5 2v9c0 6-3 10-6 12z" /></svg></div>
    <p class="tip"><b class="t-extrabold-16">Match 3 bubbles of the same colour</b><span class="t-bold-14">Drag to aim. Release to shoot.</span></p>
  </div>`;
}

function Hint({ title, text, icon, onClose }) {
  return html`<div class="hint" role="status"><button class="hint-card" onClick=${onClose} aria-label=${title + ". Tap to close"}>
    ${icon && html`<span class="hint-icon">${icon}</span>`}<span><b class="t-extrabold-16">${title}</b><span class="t-bold-14">${text}</span></span>
  </button></div>`;
}

export function Game({ params }) {
  useStore(game);
  const n = +params.n;
  const field = useRef(null);
  const aimingPointer = useRef(null);
  const [hint, setHint] = useState(null);

  useEffect(() => {
    if (game.prepared === n) game.prepared = null; else game.start(n);
    // what this level is the first of: a powerup's free uses and its hint, an obstacle's hint
    const t = game.level.teach;
    const p = POWERUPS.find((x) => x.id === t);
    if (p && save.giftIfDue(p.id, n)) setHint({ title: "New: " + p.name + "!", text: p.hint + " Here are 2 free.", icon: html`<${PowerupIcon} kind=${p.id} />` });
    else if (TEACH[t] && !save.seen(t)) { setHint(TEACH[t]); save.see(t); }
    return () => { game.hold(true); };
  }, [n]);

  // the launcher and the board's last row follow the playfield's height
  useEffect(() => {
    const fit = () => {
      if (field.current) game.fit(field.current.clientHeight);
    };
    fit();
    const ro = new ResizeObserver(fit); if (field.current) ro.observe(field.current);
    const off = onStage(fit);
    return () => { ro.disconnect(); off(); };
  }, []);
  useEffect(() => { game.hold(!!popups.name); });

  // aiming: drag above the dragon, let go to shoot; a mouse aims on hover too
  const angleAt = (e) => {
    const p = toStage(field.current, e.clientX, e.clientY);
    if (p.y > game.launcher.y - 24) return null;
    return Math.atan2(p.x - game.launcher.x, game.launcher.y - p.y);
  };
  const down = (e) => {
    if (e.button !== 0 || !e.isPrimary || aimingPointer.current !== null || e.target.closest("button")) return;
    aimingPointer.current = e.pointerId;
    field.current.setPointerCapture(e.pointerId);
    game.aim(angleAt(e));
  };
  const move = (e) => {
    if (e.pointerId === aimingPointer.current || (aimingPointer.current === null && e.pointerType === "mouse")) game.aim(angleAt(e));
  };
  const up = (e) => {
    if (e.pointerId !== aimingPointer.current) return;
    aimingPointer.current = null;
    const a = e.button === 0 ? angleAt(e) : null;
    if (a == null) { game.aim(null); return; }
    const before = game.shots;
    game.aim(a);
    game.fire();
    if (game.shots >= before) return;
    if (hint && game.level.n > 1) setHint(null);
    if (game.level.teach === "aim") save.see("aim");
  };
  const cancel = (e) => {
    if (e.pointerId !== aimingPointer.current) return;
    aimingPointer.current = null;
    game.aim(null);
  };
  const leave = (e) => { if (e.pointerType === "mouse" && aimingPointer.current === null) game.aim(null); };

  const shake = game.shake;
  const tutorial = game.level && game.level.teach === "aim" && !save.seen("aim") && game.shots === game.level.shots;
  // opened straight on /map/play/n (a link, a reload): the level starts in the effect above; until then, only the sky
  if (!game.board || !game.level || game.level.n !== n) return html`<div class="screen game"><div class="sky" aria-hidden="true"></div></div>`;
  return html`<div class="screen game">
    <div class="sky" aria-hidden="true"></div>
    <${TopBar} />
    <${EggBar} />
    <div class="playfield" ref=${field} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerLeave=${leave}
        onPointerCancel=${cancel} onLostPointerCapture=${cancel}>
      <div class=${"board shake-" + (shake % 2)} key=${"b" + shake}>
        ${B.cells(game.board).map((q) => html`<${Bubble} key=${q.r + "," + q.c} v=${q.v} x=${q.x} y=${q.y} />`)}
      </div>
      <i class="board-edge" style=${`top:${(game.maxRow || 11) * B.ROW_H + B.D + 4}px`} aria-hidden="true"></i>
      <${Guide} />
      <${Fx} />
      <${Shot} />
      <${Eyrie} />
      <${Shooter} onSwap=${() => game.swap()} />
      <${ColorPicker} />
      ${tutorial && html`<${Tutorial} />`}
      ${hint && html`<${Hint} ...${hint} onClose=${() => setHint(null)} />`}
    </div>
    <${PowerupBar} />
    <${BannerAd} />
  </div>`;
}
