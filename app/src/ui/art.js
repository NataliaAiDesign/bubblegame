/* The game's art, drawn as SVG in the palette's colours (var(--p-...)), so it scales cleanly and every colour is a token. It stands in
   until the illustrated art is made (design-system/art.json lists each piece and its brief; tools/art.py renders them with an image
   model). Each export is one future Figma component: Dragon (Mood), Egg (State), Coin, Chest (Open), Island (Kind), Nest, Logo,
   PowerupIcon (Kind), Chains. */
import { html } from "../../vendor/htm-preact.js";
import { made } from "../art-made.js";

const v = (name) => `var(--p-${name})`;
let uid = 0;
/** the painted picture app/art/<id>.png, once tools/art.py (or a designer) has made it; null until then, and the SVG below draws */
const painted = (id, cls) => made.has(id) ? html`<img class=${"art painted " + cls} src=${"art/" + id + ".png"} alt="" draggable="false" />` : null;

/** Dragon: Mood=Idle | Happy | Sad. The baby dragon who shoots: front view, sitting, hands up to hold the loaded bubble */
export function Dragon({ mood = "idle", cls = "" }) {
  const pic = painted("dragon-" + mood, "dragon " + cls); if (pic) return pic;
  const id = "dg" + ++uid;
  const eyes = mood === "happy"
    ? html`<path d="M38 50q8-9 16 0M66 50q8-9 16 0" fill="none" stroke=${v("ink-900")} stroke-width="4" stroke-linecap="round" />`
    : html`<g>
        <ellipse cx="46" cy="50" rx="10" ry="12" fill=${v("white")} /><ellipse cx="74" cy="50" rx="10" ry="12" fill=${v("white")} />
        <ellipse cx=${mood === "sad" ? 46 : 48} cy=${mood === "sad" ? 54 : 52} rx="6.5" ry="8" fill=${v("ink-900")} />
        <ellipse cx=${mood === "sad" ? 74 : 76} cy=${mood === "sad" ? 54 : 52} rx="6.5" ry="8" fill=${v("ink-900")} />
        <circle cx="50" cy="48" r="2.6" fill=${v("white")} /><circle cx="78" cy="48" r="2.6" fill=${v("white")} />
        ${mood === "sad" && html`<path d="M36 38l14 5M84 38l-14 5" stroke=${v("ink-900")} stroke-width="3" stroke-linecap="round" />`}
      </g>`;
  const mouth = mood === "sad" ? "M54 72q6-5 12 0" : "M52 68q8 8 16 0";
  return html`<svg class=${"art dragon " + cls} viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <radialGradient id=${id + "b"} cx=".4" cy=".3" r=".8"><stop offset="0" style=${`stop-color:${v("purple-300")}`} /><stop offset=".55" style=${`stop-color:${v("purple-500")}`} /><stop offset="1" style=${`stop-color:${v("purple-700")}`} /></radialGradient>
      <linearGradient id=${id + "w"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style=${`stop-color:${v("teal-400")}`} /><stop offset="1" style=${`stop-color:${v("blue-500")}`} /></linearGradient>
    </defs>
    <path class="tail" d="M86 100q26 4 24-18q-1-8 6-12q-4 14-14 18q8 10-16 16z" fill=${`url(#${id}b)`} />
    <path class="wing l" d="M34 78q-26-14-30-34q10 8 18 6q-2 10 8 12q-6 8 10 10z" fill=${`url(#${id}w)`} />
    <path class="wing r" d="M86 78q26-14 30-34q-10 8-18 6q2 10-8 12q6 8-10 10z" fill=${`url(#${id}w)`} />
    <ellipse cx="60" cy="90" rx="30" ry="25" fill=${`url(#${id}b)`} />
    <ellipse cx="60" cy="96" rx="18" ry="17" fill=${v("orange-300")} />
    <path d="M48 90h24M47 98h26M50 106h20" stroke=${v("orange-500")} stroke-width="2.4" stroke-linecap="round" opacity=".6" />
    <ellipse cx="42" cy="113" rx="10" ry="6" fill=${v("purple-700")} /><ellipse cx="78" cy="113" rx="10" ry="6" fill=${v("purple-700")} />
    <path d="M30 18q-2 14 10 20l6-8q-10-4-16-12zM90 18q2 14-10 20l-6-8q10-4 16-12z" fill=${v("yellow-300")} />
    <path d="M60 12l-5 10h10zM48 16l-3 9h8zM72 16l3 9h-8z" fill=${v("teal-400")} />
    <ellipse cx="60" cy="50" rx="36" ry="31" fill=${`url(#${id}b)`} />
    <path d="M24 46l-10-6 4 12zM96 46l10-6-4 12z" fill=${v("teal-400")} />
    <ellipse cx="60" cy="66" rx="17" ry="11" fill=${v("purple-300")} />
    <circle cx="54" cy="63" r="2" fill=${v("purple-700")} /><circle cx="66" cy="63" r="2" fill=${v("purple-700")} />
    <path d=${mouth} fill="none" stroke=${v("ink-900")} stroke-width="3" stroke-linecap="round" />
    <ellipse cx="34" cy="62" rx="6" ry="4" fill=${v("dawn-400")} opacity=".7" /><ellipse cx="86" cy="62" rx="6" ry="4" fill=${v("dawn-400")} opacity=".7" />
    ${eyes}
    <ellipse class="arm l" cx="38" cy="84" rx="8" ry="10" fill=${v("purple-500")} /><ellipse class="arm r" cx="82" cy="84" rx="8" ry="10" fill=${v("purple-500")} />
  </svg>`;
}

const EGG_SPOTS = { r: "red", o: "orange", y: "yellow", g: "green", b: "blue", p: "purple" };
/** Egg: State=Lit | Grey | Empty; Wings. A dragon egg: cream, with spots of a colour */
export function Egg({ state = "lit", tint = "p", wings = false, cls = "" }) {
  const id = "eg" + ++uid, spot = v(EGG_SPOTS[tint] + "-500");
  const pic = state !== "empty" && painted(wings ? "egg-flying" : { r: "egg-red", y: "egg-yellow", b: "egg-blue" }[tint], "egg " + state + " " + cls); if (pic) return pic;
  if (state === "empty") return html`<svg class=${"art egg empty " + cls} viewBox="0 0 48 56" aria-hidden="true"><ellipse cx="24" cy="31" rx="15" ry="19" fill="none" stroke=${v("alpha-white-30")} stroke-width="2.5" stroke-dasharray="4 4" /></svg>`;
  return html`<svg class=${"art egg " + state + " " + cls} viewBox="0 0 48 56" aria-hidden="true">
    <defs><radialGradient id=${id} cx=".38" cy=".3" r=".8"><stop offset="0" style=${`stop-color:${v("white")}`} /><stop offset=".55" style=${`stop-color:${v("cream-200")}`} /><stop offset="1" style=${`stop-color:${v("orange-300")}`} /></radialGradient></defs>
    ${wings && html`<path class="ewing l" d="M10 26q-10-10-10-20q6 6 12 6q-4 6 4 10z" fill=${v("teal-400")} /><path class="ewing r" d="M38 26q10-10 10-20q-6 6-12 6q4 6-4 10z" fill=${v("teal-400")} />`}
    <path d="M24 9c9 0 16 13 16 24a16 16 0 0 1-32 0C8 22 15 9 24 9z" fill=${`url(#${id})`} />
    <ellipse cx="18" cy="26" rx="4" ry="3" fill=${spot} /><ellipse cx="30" cy="34" rx="5" ry="3.6" fill=${spot} /><ellipse cx="20" cy="41" rx="3.2" ry="2.4" fill=${spot} /><circle cx="29" cy="20" r="2.2" fill=${spot} />
    <ellipse cx="18" cy="18" rx="3" ry="5" fill=${v("white")} opacity=".8" transform="rotate(-20 18 18)" />
  </svg>`;
}

/** Coin */
export const Coin = ({ cls = "" }) => {
  const pic = painted("coin", "coin " + cls); if (pic) return pic;
  const id = "cn" + ++uid;
  return html`<svg class=${"art coin " + cls} viewBox="0 0 32 32" aria-hidden="true">
    <defs><linearGradient id=${id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style=${`stop-color:${v("yellow-300")}`} /><stop offset="1" style=${`stop-color:${v("yellow-700")}`} /></linearGradient></defs>
    <circle cx="16" cy="16" r="15" fill=${v("yellow-700")} /><circle cx="16" cy="15" r="14" fill=${`url(#${id})`} />
    <circle cx="16" cy="15" r="10" fill="none" stroke=${v("yellow-700")} stroke-width="1.6" opacity=".6" />
    <path d="M16 8l3.2 7-3.2 7-3.2-7z" fill=${v("white")} opacity=".9" />
  </svg>`;
};

/** Chest: Open. The Egg Chest */
export function Chest({ open = false, cls = "" }) {
  const pic = painted(open ? "chest-open" : "chest-closed", "chest " + (open ? "open " : "") + cls); if (pic) return pic;
  const id = "ch" + ++uid;
  return html`<svg class=${"art chest " + (open ? "open " : "") + cls} viewBox="0 0 64 56" aria-hidden="true">
    <defs><linearGradient id=${id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style=${`stop-color:${v("purple-500")}`} /><stop offset="1" style=${`stop-color:${v("purple-700")}`} /></linearGradient></defs>
    ${open && html`<ellipse cx="32" cy="22" rx="26" ry="12" fill=${v("yellow-300")} opacity=".8" class="chest-glow" />`}
    <rect x="6" y="26" width="52" height="26" rx="5" fill=${`url(#${id})`} />
    <rect x="6" y="26" width="52" height="5" fill=${v("yellow-500")} /><rect x="28" y="26" width="8" height="26" fill=${v("yellow-500")} />
    ${open
      ? html`<path d="M8 24l6-16h36l6 16z" fill=${v("purple-300")} /><path d="M10 22l4-10h36l4 10z" fill=${v("purple-700")} opacity=".5" />`
      : html`<path d="M6 28v-6q0-14 26-14t26 14v6z" fill=${`url(#${id})`} /><path d="M6 24h52v4H6z" fill=${v("yellow-500")} />`}
    <rect x="27" y=${open ? 30 : 22} width="10" height="12" rx="3" fill=${v("yellow-300")} stroke=${v("yellow-700")} stroke-width="1.5" />
    <ellipse cx="32" cy=${open ? 38 : 30} rx="2" ry="2.6" fill=${v("yellow-700")} />
  </svg>`;
}

/** Island: Kind=Dawn | Ember | Moon. A floating island for the journey map */
export function Island({ kind = "dawn", landmark = false, cls = "", w = 140 }) {
  const pic = painted((landmark ? "landmark-" : "island-") + kind, "island " + cls); if (pic) return pic;
  const top = kind === "ember" ? "orange-500" : kind === "moon" ? "blue-300" : "green-500";
  const topL = kind === "ember" ? "yellow-300" : kind === "moon" ? "white" : "green-300";
  return html`<svg class=${"art island " + cls} viewBox="0 0 140 90" width=${w} aria-hidden="true">
    <path d="M10 34q0-10 14-12h92q14 2 14 12q-6 14-28 22q-10 30-32 34q-22-4-32-34Q16 48 10 34z" fill=${v("earth-500")} />
    <path d="M38 56q8 26 32 34q22-4 32-34q-30 10-64 0z" fill=${v("earth-700")} />
    <path d="M8 32q2-14 16-14h92q14 0 16 14q-30 10-62 10T8 32z" fill=${v(top)} />
    <path d="M18 26q10-6 30-6" stroke=${v(topL)} stroke-width="4" stroke-linecap="round" fill="none" opacity=".8" />
    ${kind === "moon" ? html`<path d="M100 22l6-16 6 16z" fill=${v("blue-300")} /><path d="M106 22l3-10 3 10z" fill=${v("white")} opacity=".7" />`
      : kind === "ember" ? html`<path d="M96 24l10-16 10 16z" fill=${v("stone-500")} /><path d="M104 10l2-6 2 6z" fill=${v("orange-500")} />`
      : html`<circle cx="104" cy="12" r="10" fill=${v("green-500")} /><rect x="102" y="16" width="4" height="10" fill=${v("earth-700")} /><circle cx="100" cy="9" r="3" fill=${v("green-300")} />`}
  </svg>`;
}

/** Nest: the eyrie, where rescued eggs land */
export const Nest = ({ cls = "" }) => painted("nest", "nest " + cls) || html`<svg class=${"art nest " + cls} viewBox="0 0 120 50" aria-hidden="true">
  <ellipse cx="60" cy="22" rx="52" ry="12" fill=${v("earth-700")} />
  <path d="M6 22q4 26 54 26t54-26q-20 10-54 10T6 22z" fill=${v("earth-500")} />
  <path d="M12 28q30 12 96 0M16 34q30 10 88 0M24 40q26 8 72 0" stroke=${v("earth-700")} stroke-width="2.4" fill="none" stroke-linecap="round" />
  <path d="M8 22q20-8 40-4M70 18q24-2 42 4" stroke=${v("yellow-700")} stroke-width="2" fill="none" stroke-linecap="round" opacity=".7" />
</svg>`;

/** PowerupIcon: Kind=Swap | Rainbow | Fire | Mega | Plus10 */
export function PowerupIcon({ kind }) {
  const pic = painted("pu-" + kind, "pu-icon"); if (pic) return pic;
  const id = "pu" + ++uid;
  const art = {
    swap: html`<circle cx="24" cy="24" r="15" fill=${v("blue-500")} /><path d="M24 9a15 15 0 0 1 15 15H24z" fill=${v("red-500")} /><path d="M24 24h15a15 15 0 0 1-15 15z" fill=${v("yellow-500")} /><path d="M24 24v15A15 15 0 0 1 9 24z" fill=${v("green-500")} />
      <circle cx="24" cy="24" r="6" fill=${v("white")} /><path d="M21 24h6M24 21v6" stroke=${v("ink-900")} stroke-width="2" stroke-linecap="round" />`,
    rainbow: html`<defs><linearGradient id=${id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" style=${`stop-color:${v("red-500")}`} /><stop offset=".25" style=${`stop-color:${v("yellow-500")}`} /><stop offset=".5" style=${`stop-color:${v("green-500")}`} /><stop offset=".75" style=${`stop-color:${v("blue-500")}`} /><stop offset="1" style=${`stop-color:${v("purple-500")}`} /></linearGradient></defs>
      <circle cx="24" cy="24" r="16" fill=${`url(#${id})`} /><ellipse cx="18" cy="17" rx="5" ry="3.4" fill=${v("white")} opacity=".8" transform="rotate(-30 18 17)" />`,
    fire: html`<path d="M24 6q12 12 10 24a10 10 0 0 1-20 0q0-8 6-12q0 6 4 8q-4-10 0-20z" fill=${v("orange-500")} /><path d="M24 22q6 6 5 11a5 5 0 0 1-10 0q0-6 5-11z" fill=${v("yellow-300")} />`,
    mega: html`<circle cx="24" cy="26" r="15" fill=${v("purple-700")} /><circle cx="24" cy="26" r="11" fill=${v("purple-500")} /><path d="M24 16l2.5 7.5H34l-6 4.5 2.4 7.5-6.4-4.6-6.4 4.6 2.4-7.5-6-4.5h7.5z" fill=${v("yellow-300")} /><path d="M33 12l4-6" stroke=${v("yellow-500")} stroke-width="3" stroke-linecap="round" />`,
    plus10: html`<circle cx="24" cy="24" r="16" fill=${v("green-500")} /><text x="24" y="30" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="900" font-size="16" fill=${v("white")}>+10</text>`,
  }[kind];
  return html`<svg class="art pu-icon" viewBox="0 0 48 48" aria-hidden="true">${art}</svg>`;
}

/** Chains: the links over a chained bubble; Cracked */
export const Chains = ({ cracked }) => html`<svg class=${"chains" + (cracked ? " cracked" : "")} viewBox="0 0 40 40" aria-hidden="true">
  <g fill="none" stroke=${v("stone-700")} stroke-width="4.5" stroke-linecap="round"><path d="M4 8l32 24" /><path d="M36 8L4 32" /></g>
  <g fill="none" stroke=${v("stone-300")} stroke-width="2.2" stroke-linecap="round" stroke-dasharray="5 4"><path d="M4 8l32 24" /><path d="M36 8L4 32" /></g>
  <circle cx="20" cy="20" r="5" fill=${v("stone-500")} stroke=${v("stone-700")} stroke-width="2" />
  ${cracked && html`<path d="M17 15l3 4-2 3 3 3" stroke=${v("white")} stroke-width="1.6" fill="none" />`}
</svg>`;

/** The illustrated Bubble Burst name with an accessible wordmark and live subtitle. */
export const Logo = () => html`<h1 class="game-name">
  <img class="game-wordmark" src="art/title-wordmark.png" alt="Bubble Burst" width="838" height="348" draggable="false" />
  <span class="game-subtitle t-black-24">Dragon Rescue</span>
</h1>`;

/** Sparkles: a few twinkling four-point stars, scattered over an area (decoration) */
export const Sparkles = ({ n = 8, cls = "" }) => html`<div class=${"sparkles " + cls} aria-hidden="true">${Array.from({ length: n }, (_, i) => html`<i class=${"sp s" + (i % 8)}></i>`)}</div>`;
