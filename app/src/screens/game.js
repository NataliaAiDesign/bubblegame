/* Gameplay (design document, "Gameplay elements"): 1 the top bar (Pause, the level, coins), 2 the egg bar (the eggs light up there as
   they are rescued), 3 the board, 4 the aim line, 5 the dragon shooter (loaded and next bubble, a free swap and the shots-left counter),
   6 the powerup bar. The dragon blinks now and then, and hops for joy after every shot. Figma: "Gameplay" frames,
   built from Game/Top bar, Game/Egg bar, Bubble, Game/Shooter, Game/Hint, Game/Powerup slot (State=Owned | Locked | Armed | Dim;
   Glow), Badge. */
import { html, useEffect, useLayoutEffect, useRef, useState } from "../../vendor/htm-preact.js";
import { useStore } from "../core/store.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { popups } from "../core/popups.js";
import { toStage, onStage } from "../core/stage.js";
import { sound } from "../core/sound.js";
import { track } from "../core/analytics.js";
import { game } from "../game/engine.js";
import * as B from "../game/board.js";
import { IconButton, CoinCapsule, Bubble, Badge, Icon } from "../ui/kit.js";
import { Dragon, Egg, PowerupIcon } from "../ui/art.js";

export const POWERUPS = [
  { id: "swap", name: "Swap colour", hint: "Turns the loaded bubble into any colour still on the board." },
  { id: "rainbow", name: "Rainbow bubble", hint: "Matches any colour it lands next to." },
  { id: "fire", name: "Fire breath", hint: "Burns every bubble along the aim line." },
  { id: "mega", name: "Mega bubble", hint: "Explodes where it lands and pops everything around." },
  { id: "plus10", name: "+10 bubbles", get hint() { const c = config.get(); return `Adds ${c.plus10Bubbles} bubbles when ${c.plus10At} or fewer are left.`; } },
];
const TEACH = {
  aim: null,   // the matching example (Tutorial below)
  chains: { title: "Chains!", text: "Hit a chained bubble twice with its colour to free it." },
  rocks: { title: "Rocks!", text: "Nothing pops a rock. Pop what holds it up to drop it." },
};

// Pause, while the level is being played (not in the moment between the last shot and You won! or You failed!)
const pause = () => { if (game.phase !== "ready" && game.phase !== "flying") return; sound.tap(); popups.open("leave"); };

function TopBar() {
  useStore(save);
  return html`<header class="game-top">
    <${IconButton} icon="pause" label="Pause" onClick=${pause} />
    <h1 class="lvl t-extrabold-24">Level ${game.level.n}${game.level.hard && html` <b class="hard t-bold-11">HARD</b>`}</h1>
    <${CoinCapsule} coins=${save.coins} pill />
  </header>`;
}

/** Game/Egg bar: how much of the board is cleared, with the three eggs at their rescue points; an egg out of reach is grey, a rescued
    one pops and sparkles */
function EggBar() {
  const at = config.get().eggRescue;
  const target = game.eggsInReach;
  const need = target ? game.shotsForEgg(target - 1) : 0;
  const progress = Math.round(game.cleared * 100);
  return html`<div class="egg-hud" role="img" aria-label=${`${progress}% cleared, ${game.eggsInReach} eggs in reach`}>
    <div class="egg-hud-label t-bold-14"><span>${need ? `Finish with ${need}+ shots for ${target} eggs` : "Clear the board to rescue an egg"}</span><span>${progress}%</span></div>
    <div class="egg-bar">
      <span class="bar"><i style=${`width:${game.cleared * 100}%`}></i></span>
      ${at.map((x, i) => html`<span class=${"bar-egg" + (game.rescued > i ? " got" : "")} style=${`left:${x * 100}%`}><${Egg} state=${game.inReach(i) ? "lit" : "grey"} tint=${["r", "y", "b"][i]} />${game.rescued > i && html`<i class="glint" aria-hidden="true"></i>`}</span>`)}
    </div>
  </div>`;
}

function Guide() {
  if (!game.guide) return null;
  const pts = game.guide.pts.map((p) => `${p.x},${p.y}`).join(" ");
  const fire = game.armed === "fire", end = game.guide.cell;
  const colour = end && game.armed === "rainbow" ? B.rainbowColor(game.board, end.r, end.c) : game.current;
  const match = end && colour && game.armed !== "mega" && B.cluster(game.board, end.r, end.c, colour).length >= 3;
  return html`<svg class=${"guide" + (fire ? " fire" : "")} width=${B.BOARD_W} height="100%" aria-hidden="true">
    <polyline points=${pts} />
    ${game.guide.pts.slice(1, -1).map((point) => html`<circle class="bank" cx=${point.x} cy=${point.y} r="6" />`)}
    ${end && !fire && html`<circle class=${`ghost b-${colour}${match ? " match" : ""}`} cx=${B.cx(end.r, end.c)} cy=${B.cy(end.r)} r=${B.R - 2} />`}
  </svg>`;
}

function Fx() {
  return game.fx.map((f) => {
    if (f.kind === "beam") return html`<svg key=${f.id} class="fx-beam" width=${B.BOARD_W} height="100%" aria-hidden="true"><polyline points=${f.pts.map((p) => `${p.x},${p.y}`).join(" ")} /></svg>`;
    if (f.kind === "blast") return html`<i key=${f.id} class="fx-blast" style=${`left:${f.x}px;top:${f.y}px`}></i>`;
    if (f.kind === "crack" || f.kind === "unchain") return html`<i key=${f.id} class=${"fx-" + f.kind} style=${`left:${f.x}px;top:${f.y}px`}></i>`;
    const drift = Math.sin(f.x + f.y) * 45;
    const style = `left:${f.x - B.R}px;top:${f.y - B.R}px;--delay:${f.delay}ms;--dx:${drift}px`;
    return html`<span key=${f.id} class=${`impact b-${f.color}`} style=${style}>
      <i class=${`bubble b-${f.color} fx-${f.kind}`}></i>
      ${f.kind === "pop" && html`<i class="spray"></i>`}
    </span>`;
  });
}

/** the shot in the air: moved every frame without a Preact render */
function Shot() {
  const ref = useRef(null);
  useEffect(() => game.onFrame((s) => { if (ref.current) ref.current.style.transform = `translate(${s.x - B.R}px,${s.y - B.R}px)`; }), []);
  if (!game.shot) return null;
  return html`<i ref=${ref} class=${`bubble b-${game.shot.color} shot`} style=${`transform:translate(${game.shot.x - B.R}px,${game.shot.y - B.R}px)`}></i>`;
}

function Shooter({ onSwap }) {
  const loaded = game.armed === "rainbow" ? "w" : game.armed === "mega" ? "m" : game.current;
  const low = game.shots <= config.get().plus10At;
  const canSwap = game.phase === "ready" && game.next && config.get().freeSwap && !game.armed && !game.picker;
  // after each shot the dragon hops for joy (hop-0 / hop-1 take turns, so every shot starts the hop again)
  const hop = game.fired ? " hop-" + (game.fired % 2) : "";
  return html`<div class=${"shooter" + hop} style=${`left:${game.launcher.x}px;top:${game.launcher.y}px`}>
    <i class="shooter-shadow" aria-hidden="true"></i>
    <div class="shooter-hop">
      <button class="dragon-btn" aria-label="Swap bubbles with the dragon" tabIndex="-1" onClick=${onSwap} disabled=${!canSwap}>
        <${Dragon} pose="shooter" cls=${game.armed === "fire" ? "breathing" : ""} />
      </button>
      ${loaded && !game.shot && game.armed !== "fire" && html`<${Bubble} v=${loaded} x=${0} y=${0} cls="loaded" />`}
      ${game.armed === "fire" && html`<i class="flame-ball" aria-hidden="true"></i>`}
    </div>
    ${game.next && html`<button class="next-bubble" aria-label="Swap the loaded and next bubble" onClick=${onSwap} disabled=${!canSwap}>
      <${Bubble} v=${game.next} x=${37} y=${26} cls="mini" />
      <span class="next-label t-bold-14"><${Icon} name="swap" />Swap</span>
    </button>`}
    <div class=${"counter" + (low ? " low" : "")}><b class="t-extrabold-36 outlined-soft">${game.shots}</b><span class="t-bold-14">Shots left</span></div>
  </div>`;
}

function ColorPicker() {
  if (!game.picker) return null;
  const on = B.colorsOn(game.board);
  const names = { r: "Red", b: "Blue", g: "Green", y: "Yellow", p: "Purple", o: "Orange" };
  return html`<div class="picker" role="dialog" aria-label="Pick a colour" style=${`left:${game.launcher.x}px;top:${game.launcher.y - 156}px`}>
    ${on.map((c) => html`<button class="pick" aria-label=${names[c]} aria-pressed=${c === game.current} onClick=${() => game.pickColor(c)}><${Bubble} v=${c} x=${22} y=${22} /></button>`)}
  </div>`;
}

function PowerupBar() {
  useStore(save);
  const { powerups: pu, plus10At, plus10MaxUses } = config.get(), n = game.level.n;
  return html`<nav class="pu-bar" aria-label="Powerups">${POWERUPS.map((p) => {
    const locked = n < pu[p.id].unlock, owned = save.owned(p.id), armed = game.armed === p.id || (p.id === "swap" && game.picker);
    const capped = p.id === "plus10" && game.plus10Used >= plus10MaxUses;
    const needsFewerShots = p.id === "plus10" && game.shots > plus10At;
    const unavailable = locked || capped || needsFewerShots || game.phase !== "ready";
    const state = locked ? "locked" : armed ? "armed" : unavailable ? "dim" : owned ? "owned" : "buy";
    const detail = locked ? `unlocks at level ${pu[p.id].unlock}` : capped ? "use limit reached for this level" :
      needsFewerShots ? `available at ${plus10At} shots or fewer` : owned ? `${owned} left` : "buy";
    const tap = () => { sound.tap(); if (!owned && !armed) popups.open("buy", { powerup: p.id }); else game.arm(p.id); };
    return html`<button class=${"pu " + state + (p.id === "plus10" && !unavailable ? " glow" : "")} onClick=${tap} disabled=${unavailable}
        aria-label=${`${p.name}, ${detail}`} aria-pressed=${owned && p.id !== "plus10" && p.id !== "swap" ? armed : undefined}
        aria-expanded=${p.id === "swap" && owned ? armed : undefined}>
      <${PowerupIcon} kind=${p.id} />
      ${locked ? html`<span class="unlock-at t-bold-11">Lv. ${pu[p.id].unlock}</span>` : capped ? html`<${Badge} cls="pu-badge lock"><${Icon} name="lock" /></${Badge}>` :
        armed ? html`<${Badge} cls="pu-badge ready"><${Icon} name="check" /></${Badge}>` :
        html`<${Badge} cls="pu-badge">${owned || "+"}</${Badge}>`}
    </button>`;
  })}</nav>`;
}

/** Level 1: matching and aiming basics until the first shot */
function Tutorial() {
  return html`<div class="tutorial" aria-live="polite">
    <div class="tip">
      <span class="example" aria-hidden="true">${[0, 1, 2].map((i) => html`<${Bubble} v=${game.current} x=${20 + i * 40} y=${20} />`)}</span>
      <div><b class="t-extrabold-20">Match 3 to pop</b><p class="t-bold-14">Drag to aim. Release to shoot.</p></div>
    </div>
  </div>`;
}

function Hint({ title, text, icon, onClose }) {
  return html`<div class="hint" role="status"><button class="hint-card" onClick=${onClose} aria-label=${title + ". Tap to close"}>
    ${icon && html`<span class="hint-icon">${icon}</span>`}<span><b class="t-extrabold-16">${title}</b><span class="t-bold-14">${text}</span></span>
  </button></div>`;
}

export function Game({ params, nav }) {
  useStore(game); useStore(popups);
  const n = +params.n;
  const arena = useRef(null), field = useRef(null);
  const aimingPointer = useRef(null);
  const [hint, setHint] = useState(null);

  useEffect(() => {
    if (nav.path !== "/play/" + n) return;
    if (game.prepared === n) game.prepared = null; else game.start(n);
    // what this level is the first of: a powerup that unlocks here (remote config's unlock level) gives its free uses and its hint;
    // an obstacle's first level (the level's teach) its hint
    const t = game.level.teach, pu = config.get().powerups;
    const p = POWERUPS.find((x) => save.giftIfDue(x.id, n));
    if (p) {
      track("resource_source", { resource: p.id, amount: pu[p.id].free, source: "gift" });
      setHint({ title: p.name + " unlocked", text: `${p.hint} ${pu[p.id].free} free uses.`, icon: html`<${PowerupIcon} kind=${p.id} />` });
    }
    else if (TEACH[t] && !save.seen(t)) { setHint(TEACH[t]); save.see(t); }
    // Stop immediately on navigation, before the departing layer finishes sliding out.
    let active = true;
    const stop = () => {
      if (!active) return;
      active = false;
      game.leave();
    };
    const unsubscribe = nav.subscribe(stop);
    return () => { unsubscribe(); stop(); };
  }, [n]);

  // Measure once the field exists, including on direct level links.
  const rows = game.level?.n === n ? game.board.rows.length : null;
  useLayoutEffect(() => {
    if (rows === null || nav.path !== "/play/" + n) return;
    const fit = () => {
      if (arena.current && nav.path === "/play/" + n) game.fit(arena.current.clientHeight);
    };
    fit();
    const ro = new ResizeObserver(fit); if (arena.current) ro.observe(arena.current);
    const off = onStage(fit);
    return () => { ro.disconnect(); off(); };
  }, [rows]);
  useEffect(() => { if (nav.path === "/play/" + n) game.hold(!!popups.name); }, [popups.name]);

  // aiming: drag above the dragon, let go to shoot; a mouse aims on hover too
  const angleAt = (e) => {
    const p = toStage(field.current, e.clientX, e.clientY);
    p.x /= game.zoom; p.y /= game.zoom;
    if (p.y > game.launcher.y - 24) return null;
    return Math.atan2(p.x - game.launcher.x, game.launcher.y - p.y);
  };
  const down = (e) => {
    if (game.phase !== "ready" || e.button !== 0 || !e.isPrimary || aimingPointer.current !== null || e.target.closest("button")) return;
    if (game.picker) { game.arm("swap"); return; }
    setHint(null);
    aimingPointer.current = e.pointerId;
    field.current.setPointerCapture(e.pointerId);
    game.aim(angleAt(e));
  };
  const move = (e) => {
    if (e.target.closest("button") && aimingPointer.current === null) { game.aim(null); return; }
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
    setHint(null);
    if (game.level.teach === "aim") save.see("aim");
  };
  const cancel = (e) => {
    if (e.pointerId !== aimingPointer.current) return;
    aimingPointer.current = null;
    game.aim(null);
  };
  const leave = (e) => { if (e.pointerType === "mouse" && aimingPointer.current === null) game.aim(null); };

  useEffect(() => {
    const key = (event) => {
      if (!field.current || event.defaultPrevented || field.current.closest("[inert]") || popups.name || game.phase !== "ready" || aimingPointer.current !== null || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === "Escape") {
        if (game.picker) game.arm("swap");
        else if (game.armed) game.arm(game.armed);
        else pause();
        return;
      }
      if (game.picker) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        field.current.focus({ preventScroll: true });
        setHint(null);
        const step = event.shiftKey ? 0.005 : 0.025;
        game.aim((game.angle || 0) + (event.key === "ArrowLeft" ? -step : step));
      } else if (event.code === "KeyS" && !event.repeat) {
        game.swap();
      } else if (event.code === "Space" && !event.target.closest("button")) {
        event.preventDefault();
        if (event.repeat) return;
        setHint(null);
        game.aim(game.angle || 0);
        game.fire();
        if (game.level.teach === "aim") save.see("aim");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const shake = game.shake;
  const tutorial = game.level && game.level.teach === "aim" && !save.seen("aim") && game.shots === game.level.shots && game.angle == null;
  // opened straight on /play/n (a link, a reload): the level starts in the effect above; until then, only the backdrop
  if (!game.board || !game.level || game.level.n !== n) return html`<div class="screen game"><div class="backdrop" aria-hidden="true"></div></div>`;
  return html`<div class="screen game">
    <div class="backdrop" aria-hidden="true"></div>
    <${TopBar} />
    <${EggBar} />
    <div class="arena" ref=${arena}>
      <div class="playfield" ref=${field} tabIndex="0" role="group" aria-label="Left and right to aim, Space to shoot, S to swap" style=${`height:${100 / game.zoom}%;transform:scale(${game.zoom})`} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerLeave=${leave}
          onPointerCancel=${cancel} onLostPointerCapture=${cancel}>
        <div class=${"board" + (shake ? " shake-" + (shake % 2) : "")}>
          ${B.cells(game.board).map((q) => html`<${Bubble} key=${q.r + "," + q.c} v=${q.v} x=${q.x} y=${q.y} style=${`--arrival:${game.fired ? 0 : q.r * 24}ms`} />`)}
        </div>

        <${Guide} />
        <${Fx} />
        <${Shot} />
        <${Shooter} onSwap=${() => game.swap()} />
        <${ColorPicker} />
        ${tutorial && html`<${Tutorial} />`}
        ${hint && game.angle == null && !game.picker && !game.armed && html`<${Hint} ...${hint} onClose=${() => setHint(null)} />`}
      </div>
    </div>
    <${PowerupBar} />
  </div>`;
}
