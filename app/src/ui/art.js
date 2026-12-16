/* The game's art: the painted pictures of design-system/art.json (app/art/<id>.png, image fills in Figma), each with a simple SVG
   stand-in in the palette's colours that draws until its picture exists. Each export is one Figma component: Dragon (Mood, Pose, Eyes),
   Egg (State, Tint), Coin, CoinPack (Size), Star, Chest (Open), PowerupIcon (Kind), LevelBubble (State), TrailLight, Ripple, Confetti, Ribbon,
   Chains, Ice, Shift, Hatchling, Sparkles. The loading screen's Hatchling, Logo and Studio logo are plain HTML in app/index.html: it shows before any
   script. */
import { html } from "../../vendor/htm-preact.js";
import { made, sizes } from "../art-made.js";

const v = (name) => `var(--p-${name})`;
let uid = 0;
/** the painted picture app/art/<id>.png once it is made; null until then, and the SVG below draws */
const painted = (id, cls) => made.has(id) ? html`<img class=${"art painted " + cls} src=${"art/" + id + ".png"} alt="" draggable="false" />` : null;
const grad = (id, a, b) => html`<linearGradient id=${id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style=${`stop-color:${v(a)}`} /><stop offset="1" style=${`stop-color:${v(b)}`} /></linearGradient>`;

/** Dragon: Mood=Idle | Happy | Sad | Wondering; Pose=Standing | Flying (the map's guide) | Shooter (gameplay); Eyes=Open | Closed.
    The orange baby dragon, alive: it breathes and sways a little, and now and then it blinks (its Eyes=Closed picture, the "-blink"
    one, shows over the open-eyed one for a moment; Happy's eyes are closed already). Happy waves its raised paw: two pictures cut
    from its whole one, "-body" without the paw and "-paw" alone, draw in its place and the paw swings (frames keep the whole one,
    as Figma has it). Flying has them too, and waves when its place asks (the map, after it taps a level open: ui.css). The box keeps the picture's shape, so a place sizes it by one side as it would the picture. */
export function Dragon({ mood = "idle", pose = "standing", cls = "" }) {
  const id = pose === "standing" ? "dragon-" + mood : "dragon-" + pose;
  if (made.has(id)) {
    const [w, h] = sizes[id], waves = made.has(id + "-body") && made.has(id + "-paw");
    return html`<span class=${`dragon alive ${waves ? "waves " : ""}pose-${pose} ${mood} ${cls}`} style=${`aspect-ratio:${w}/${h}`} aria-hidden="true">${
      painted(id, waves ? "whole" : "eyes-open")}${waves && painted(id + "-body", "part body")}${waves && painted(id + "-paw", "part paw")}${
      made.has(id + "-blink") && painted(id + "-blink", "eyes-shut")}</span>`;
  }
  const g = "dg" + ++uid, closed = mood === "happy";
  const shut = html`<path d="M38 50q8 9 16 0M66 50q8 9 16 0" fill="none" stroke=${v("glass-950")} stroke-width="4" stroke-linecap="round" />`;
  return html`<svg class=${`art dragon pose-${pose} ${mood} ${cls}`} viewBox="0 0 120 140" aria-hidden="true">
    <defs>${grad(g, "orange-300", "orange-500")}</defs>
    <path d="M30 70q-28-6-26-34q12 12 26 10zM90 70q28-6 26-34q-12 12-26 10z" fill=${v("purple-300")} />
    <path d="M84 118q30 6 28-18q-6 10-20 8z" fill=${`url(#${g})`} />
    <ellipse cx="60" cy="100" rx="30" ry="32" fill=${`url(#${g})`} />
    <ellipse cx="60" cy="106" rx="18" ry="22" fill=${v("orange-300")} />
    <path d="M40 18q-6-14 6-16q2 10 8 12zM60 12q0-14 10-12q-2 10 2 14zM78 18q8-12 16-6q-8 6-8 12z" fill=${v("red-300")} />
    <ellipse cx="60" cy="50" rx="36" ry="32" fill=${`url(#${g})`} />
    ${closed
      ? html`<path d="M38 50q8-9 16 0M66 50q8-9 16 0" fill="none" stroke=${v("glass-950")} stroke-width="4" stroke-linecap="round" />`
      : html`<ellipse cx="46" cy="50" rx="10" ry="12" fill=${v("green-500")} /><ellipse cx="74" cy="50" rx="10" ry="12" fill=${v("green-500")} />
        <circle cx="46" cy="52" r="5" fill=${v("glass-950")} /><circle cx="74" cy="52" r="5" fill=${v("glass-950")} />
        <circle cx="49" cy="47" r="2.6" fill=${v("white")} /><circle cx="77" cy="47" r="2.6" fill=${v("white")} />`}
    ${!closed && html`<g class="eyes-shut"><ellipse cx="46" cy="50" rx="12" ry="14" fill=${v("orange-300")} /><ellipse cx="74" cy="50" rx="12" ry="14" fill=${v("orange-300")} />${shut}</g>`}
    <path d=${mood === "sad" ? "M52 70q8-6 16 0" : mood === "wondering" ? "M56 68a4 4 0 1 0 8 0a4 4 0 1 0-8 0" : "M50 66q10 10 20 0"} fill="none" stroke=${v("glass-950")} stroke-width="3" stroke-linecap="round" />
  </svg>`;
}

const SPOTS = { r: "red-500", y: "orange-500", b: "teal-400" };
/** Egg: State=Lit | Grey | Empty; Tint=r | y | b. A dragon egg: cream, with spots of a colour */
export function Egg({ state = "lit", tint = "r", cls = "" }) {
  if (state === "empty") return html`<svg class=${"art egg empty " + cls} viewBox="0 0 48 56" aria-hidden="true"><ellipse cx="24" cy="31" rx="15" ry="19" fill="none" stroke=${v("alpha-white-30")} stroke-width="2.5" stroke-dasharray="4 4" /></svg>`;
  const pic = painted({ r: "egg-red", y: "egg-yellow", b: "egg-teal" }[tint], "egg " + state + " " + cls); if (pic) return pic;
  const spot = v(SPOTS[tint] || "red-500");
  return html`<svg class=${"art egg " + state + " " + cls} viewBox="0 0 48 56" aria-hidden="true">
    <path d="M24 9c9 0 16 13 16 24a16 16 0 0 1-32 0C8 22 15 9 24 9z" fill=${v("ice-50")} />
    <ellipse cx="18" cy="26" rx="4" ry="3" fill=${spot} /><ellipse cx="30" cy="34" rx="5" ry="3.6" fill=${spot} /><ellipse cx="20" cy="41" rx="3.2" ry="2.4" fill=${spot} /><circle cx="29" cy="20" r="2.2" fill=${spot} />
  </svg>`;
}

/** Coin */
export const Coin = ({ cls = "" }) => painted("coin", "coin " + cls) || html`<svg class=${"art coin " + cls} viewBox="0 0 32 32" aria-hidden="true">
  <circle cx="16" cy="16" r="15" fill=${v("yellow-700")} /><circle cx="16" cy="15" r="13" fill=${v("yellow-500")} />
  <path d="M16 8v14M19.5 11.5q-1-1.8-3.5-1.8t-3.5 1.8 1.5 3 4 1.6 1.6 3.2-3.6 1.9-3.8-1.8" fill="none" stroke=${v("yellow-700")} stroke-width="2" stroke-linecap="round" />
</svg>`;

/** CoinPack: Size=1..6. The shop's coin packs, a bigger heap of coins each (painted "coins-<size>"; until then the coin, piled up) */
const PILES = [[2, 1], [3, 2], [3, 2, 1], [4, 3, 2], [4, 3, 2, 1], [5, 4, 3, 2, 1]];   // coins in each row, from the bottom
export function CoinPack({ size = 1, cls = "" }) {
  const pic = painted("coins-" + size, "coin-pack s" + size + " " + cls); if (pic) return pic;
  const rows = PILES[size - 1], d = 100 / (0.62 * (rows[0] - 1) + 1);   // a coin's width, in percent of the pile's
  return html`<span class=${"art coin-pack s" + size + " " + cls} aria-hidden="true">${rows.flatMap((k, r) => Array.from({ length: k }, (_, i) => {
    const x = 50 + (i - (k - 1) / 2) * 0.62 * d - d / 2, y = 4 + r * 0.46 * d, turn = ((i + r) % 3 - 1) * 12;
    return html`<i style=${`left:${x.toFixed(1)}%;bottom:${y.toFixed(1)}%;width:${d.toFixed(1)}%;transform:rotate(${turn}deg)`}><${Coin} /></i>`;
  }))}</span>`;
}

/** Star: the rating star */
export const Star = ({ cls = "" }) => painted("star", "star " + cls) || html`<svg class=${"art star " + cls} viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z" fill=${v("yellow-500")} stroke=${v("orange-500")} stroke-width="1.5" stroke-linejoin="round" />
</svg>`;

/** Chest: Open. The Egg Chest */
export function Chest({ open = false, cls = "" }) {
  const pic = painted(open ? "chest-open" : "chest-closed", "chest " + (open ? "open " : "") + cls); if (pic) return pic;
  return html`<svg class=${"art chest " + (open ? "open " : "") + cls} viewBox="0 0 64 56" aria-hidden="true">
    ${open && html`<ellipse cx="32" cy="22" rx="26" ry="12" fill=${v("yellow-300")} opacity=".8" />`}
    <rect x="6" y="26" width="52" height="26" rx="5" fill=${v("ice-50")} stroke=${v("yellow-700")} stroke-width="2" />
    <path d="M14 34q6 10 12 0M38 34q6 10 12 0" fill="none" stroke=${v("blue-700")} stroke-width="3" />
    ${open ? html`<path d="M8 24l6-16h36l6 16z" fill=${v("ice-200")} stroke=${v("yellow-700")} stroke-width="2" />`
      : html`<path d="M6 28v-6q0-14 26-14t26 14v6z" fill=${v("ice-50")} stroke=${v("yellow-700")} stroke-width="2" />`}
    <path d="M32 22l5 6-5 6-5-6z" fill=${v("teal-400")} stroke=${v("yellow-700")} stroke-width="1.5" />
  </svg>`;
}

/** PowerupIcon: Kind=Swap | Rainbow | Fire | Mega | Plus10 */
export function PowerupIcon({ kind, cls = "" }) {
  const pic = painted("pu-" + kind, "pu-icon " + cls); if (pic) return pic;
  const art = {
    swap: html`<circle cx="24" cy="24" r="17" fill=${v("yellow-500")} /><path d="M24 10a14 14 0 0 1 14 14H24z" fill=${v("red-500")} /><path d="M24 24h14a14 14 0 0 1-14 14z" fill=${v("yellow-300")} /><path d="M24 24v14a14 14 0 0 1-14-14z" fill=${v("blue-500")} /><path d="M10 24a14 14 0 0 1 14-14v14z" fill=${v("green-500")} />`,
    rainbow: html`<circle cx="24" cy="24" r="16" fill=${v("purple-500")} /><path d="M10 28q14-14 28 0" fill="none" stroke=${v("yellow-500")} stroke-width="4" /><path d="M12 33q12-12 24 0" fill="none" stroke=${v("green-500")} stroke-width="4" />`,
    fire: html`<path d="M24 6q12 12 10 24a10 10 0 0 1-20 0q0-8 6-12q0 6 4 8q-4-10 0-20z" fill=${v("orange-500")} /><path d="M24 22q6 6 5 11a5 5 0 0 1-10 0q0-6 5-11z" fill=${v("yellow-300")} />`,
    mega: html`<circle cx="24" cy="27" r="15" fill=${v("purple-500")} /><path d="M24 17l2.5 7.5H34l-6 4.5 2.4 7.5-6.4-4.6-6.4 4.6 2.4-7.5-6-4.5h7.5z" fill=${v("yellow-500")} /><path d="M30 13l4-6" stroke=${v("stone-500")} stroke-width="3" stroke-linecap="round" />`,
    plus10: html`<circle cx="17" cy="18" r="9" fill=${v("red-500")} /><circle cx="31" cy="18" r="9" fill=${v("yellow-500")} /><circle cx="22" cy="31" r="9" fill=${v("blue-500")} /><path d="M33 28v12M27 34h12" stroke=${v("green-500")} stroke-width="5" stroke-linecap="round" />`,
  }[kind];
  return html`<svg class=${"art pu-icon " + cls} viewBox="0 0 48 48" aria-hidden="true">${art}</svg>`;
}

/** LevelBubble: State=Open | Current | Locked. The glass bubble a level number sits in on the journey map */
export function LevelBubble({ state = "open", cls = "" }) {
  const pic = painted({ open: "level-glass", current: "level-gold", locked: "level-dim" }[state], "level-bubble " + cls); if (pic) return pic;
  const fill = { open: "blue-500", current: "yellow-500", locked: "alpha-white-15" }[state];
  return html`<svg class=${"art level-bubble " + cls} viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="22" fill=${v(fill)} stroke=${v("alpha-white-70")} stroke-width="2" />
    <ellipse cx="16" cy="13" rx="6" ry="3.5" fill=${v("alpha-white-70")} transform="rotate(-30 16 13)" />
  </svg>`;
}

/** TrailLight: one golden light of the trail between two levels */
export const TrailLight = ({ cls = "", style = "" }) => made.has("trail-light")
  ? html`<img class=${"art painted trail-light " + cls} style=${style} src="art/trail-light.png" alt="" draggable="false" />`
  : html`<i class=${"trail-light dot " + cls} style=${style}></i>`;

/** Ripple: the rings on the lake under the current level, and its reflection */
export const Ripple = ({ cls = "" }) => painted("ripple", "ripple " + cls) || html`<svg class=${"art ripple " + cls} viewBox="0 0 175 111" aria-hidden="true">
  <ellipse cx="87" cy="20" rx="80" ry="12" fill="none" stroke=${v("ice-400")} stroke-width="2" /><ellipse cx="87" cy="20" rx="48" ry="7" fill="none" stroke=${v("yellow-300")} stroke-width="2" />
</svg>`;

/** Confetti: ribbons, bubbles and glints over a happy moment */
export const Confetti = ({ cls = "" }) => painted("confetti", "confetti " + cls) || html`<div class=${"confetti " + cls} aria-hidden="true"></div>`;

/** Ribbon: the pink title ribbon of the win popup (the title is live text on it) */
export const Ribbon = ({ cls = "" }) => painted("ribbon-pink", "ribbon-art " + cls) || html`<svg class=${"art ribbon-art " + cls} viewBox="0 0 410 138" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 40h40v70H0l14-35zM410 40h-40v70h40l-14-35z" fill=${v("red-700")} /><rect x="30" y="20" width="350" height="80" rx="12" fill=${v("red-500")} />
</svg>`;

/** Chains: the links over a chained bubble; Cracked */
export const Chains = ({ cracked }) => html`<svg class=${"chains" + (cracked ? " cracked" : "")} viewBox="0 0 40 40" aria-hidden="true">
  <g fill="none" stroke=${v("stone-700")} stroke-width="4.5" stroke-linecap="round"><path d="M4 8l32 24" /><path d="M36 8L4 32" /></g>
  <g fill="none" stroke=${v("stone-300")} stroke-width="2.2" stroke-linecap="round" stroke-dasharray="5 4"><path d="M4 8l32 24" /><path d="M36 8L4 32" /></g>
  <circle cx="20" cy="20" r="5" fill=${v("stone-500")} stroke=${v("stone-700")} stroke-width="2" />
  ${cracked && html`<path d="M17 15l3 4-2 3 3 3" stroke=${v("white")} stroke-width="1.6" fill="none" />`}
</svg>`;

/** Ice: the frost over a frozen bubble (Bubble Frozen): its colour shows through */
export const Ice = () => html`<svg class="ice" viewBox="0 0 40 40" aria-hidden="true">
  <path d="M20 .8 33.6 6.4 39.2 20 33.6 33.6 20 39.2 6.4 33.6.8 20 6.4 6.4Z" fill=${v("ice-200")} fill-opacity=".42" stroke=${v("white")} stroke-width="1.6" stroke-linejoin="round" />
  <path d="M6.4 6.4 20 13l13.6-6.6M20 13v13M.8 20l9.4 4.6L20 26l9.8-1.4 9.4-4.6M20 26v13.2M10.2 24.6 6.4 33.6M29.8 24.6l3.8 9" fill="none" stroke=${v("white")} stroke-opacity=".55" stroke-width="1" />
  <path d="M9 10.5l6.5-3M13 14.5l3.5-1.5" stroke=${v("white")} stroke-width="2.4" stroke-linecap="round" />
</svg>`;

/** Shift: the two arrows turning round a shifting bubble, and at its foot the colour it turns to after the next shot (Bubble Shifting;
    Next) */
const SHIFT_ARROWS = "M23 3.5a19.5 19.5 0 0 1 18.4 13M37.2 14.8l4.4 3.8 3-4.6M23 42.5a19.5 19.5 0 0 1-18.4-13M8.8 31.2l-4.4-3.8-3 4.6";
export const Shift = ({ next }) => html`<span class="shift" aria-hidden="true">
  <svg class="shift-ring" viewBox="0 0 46 46">
    <path d=${SHIFT_ARROWS} fill="none" stroke=${v("glass-950")} stroke-opacity=".45" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
    <path d=${SHIFT_ARROWS} fill="none" stroke=${v("white")} stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
  ${next && html`<i class=${"shift-next b-" + next}></i>`}
</span>`;

/** Hatchling: the baby dragon peeking out of its cracked egg, inside a bubble. The loading screen's is plain HTML (app/index.html: it
    shows before any script); this one floats on over the journey map on a first launch (screens/intro.js), where it is popped. In
    motion it is its parts, cut from it by tools/cut_hatchling.py so they lie over it exactly: the egg, the bubble's film over it (it
    bursts), and the egg's shell and cap, which show only as the dragon flies out (they fall away). Frames keep the whole picture, as
    Figma has it. The box keeps the picture's shape. */
const HATCH_PARTS = [["hatchling-bubble-egg", "h-egg"], ["hatchling-shell", "h-shell"], ["hatchling-cap", "h-cap"], ["hatchling-bubble-film", "h-film"]];
export function Hatchling({ cls = "" }) {
  if (made.has("hatchling-bubble")) {
    const [w, h] = sizes["hatchling-bubble"], parts = HATCH_PARTS.every(([id]) => made.has(id));
    return html`<span class=${`hatchling${parts ? " parts" : ""} ${cls}`} style=${`aspect-ratio:${w}/${h}`} aria-hidden="true">${
      painted("hatchling-bubble", "whole")}${parts && HATCH_PARTS.map(([id, part]) => painted(id, "part " + part))}</span>`;
  }
  const g = "hb" + ++uid;
  return html`<svg class=${"art hatchling " + cls} viewBox="0 0 262 259" aria-hidden="true">
    <defs><radialGradient id=${g} cx=".35" cy=".3" r=".75"><stop offset=".55" style=${`stop-color:${v("alpha-white-15")}`} /><stop offset="1" style=${`stop-color:${v("ice-400")}`} /></radialGradient></defs>
    <circle cx="131" cy="129" r="124" fill=${`url(#${g})`} stroke=${v("alpha-white-70")} stroke-width="4" />
    <path d="M96 140q0-46 35-46t35 46a35 40 0 0 1-70 0z" fill=${v("ice-50")} />
    <circle cx="118" cy="150" r="7" fill=${v("teal-400")} /><circle cx="146" cy="160" r="9" fill=${v("teal-400")} /><circle cx="132" cy="122" r="5" fill=${v("teal-400")} />
    <ellipse cx="82" cy="58" rx="28" ry="11" fill=${v("alpha-white-70")} transform="rotate(-32 82 58)" />
  </svg>`;
}

/** Sparkles: a few twinkling four-point stars, scattered over an area (decoration) */
export const Sparkles = ({ n = 8, cls = "" }) => html`<div class=${"sparkles " + cls} aria-hidden="true">${Array.from({ length: n }, (_, i) => html`<i class=${"sp s" + (i % 8)}></i>`)}</div>`;
