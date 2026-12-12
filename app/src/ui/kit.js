/* The small components every screen uses. Each is one future Figma component (design-system/components.md), its props the component's
   properties: Button (Kind, Size, Ad), IconButton (Icon), Capsule (the coin and level counters), Bubble (Color, Chained, Rock),
   Toggle (On), Icon, BannerAd, EggRow. */
import { html } from "../../vendor/htm-preact.js";
import { R } from "../game/board.js";
import { Coin, Chains, Egg } from "./art.js";

const PATHS = {
  pause: "M9 6v12M15 6v12",
  back: "M15 5l-7 7 7 7",
  gear: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM19.4 13.5l1.6 1.2-1.8 3.2-1.9-.7a7.6 7.6 0 0 1-2 1.2l-.3 2h-3.6l-.3-2a7.6 7.6 0 0 1-2-1.2l-1.9.7L3 14.7l1.6-1.2a7.7 7.7 0 0 1 0-3L3 9.3l1.8-3.2 1.9.7a7.6 7.6 0 0 1 2-1.2l.3-2h3.6l.3 2a7.6 7.6 0 0 1 2 1.2l1.9-.7L21 9.3l-1.6 1.2a7.7 7.7 0 0 1 0 3Z",
  home: "M4 11l8-7 8 7M6.5 9.5V20h11V9.5",
  restart: "M5 12a7 7 0 1 0 2.1-5M5 4v4h4",
  play: "M8 5.5v13l11-6.5z",
  locate: "M12 2v4m0 12v4M2 12h4m12 0h4M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm0-5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z",
  plus: "M12 5v14M5 12h14",
  close: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  check: "M5 12.5l4.5 4.5L19 7.5",
  sound: "M4 9.5h4l5-4v13l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7",
  music: "M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  vibrate: "M8 4h8v16H8zM4 8v8M20 8v8",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  doc: "M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5",
  shapes: "M4 20l4-8 4 8zM14 4h6v6h-6zM8 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  star: "M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z",
};

/** Icon: Name */
export const Icon = ({ name, fill }) => html`<svg class=${"icon" + (fill ? " fill" : "")} viewBox="0 0 24 24" aria-hidden="true"><path d=${PATHS[name]} /></svg>`;

/** Button: Kind=Primary | Secondary | Ad (with the AD tag) | Gold | Danger; Size=Large | Small */
export const Button = ({ kind = "primary", size = "large", icon, onClick, children, label, wide, ad, disabled }) => html`
  <button class=${`btn btn-${kind} btn-${size}${wide ? " wide" : ""}`} onClick=${onClick} aria-label=${label} disabled=${disabled}>
    <span class=${"face " + (size === "small" ? "t-extrabold-16" : "t-black-24")}>
      ${ad && html`<b class="ad-tag t-bold-11">AD</b>`}
      ${icon && html`<${Icon} name=${icon} fill=${icon === "play"} />`}
      <span class="label outlined-soft">${children}</span>
    </span>
  </button>`;

/** IconButton: Icon. A sculpted jewel control on the sky */
export const IconButton = ({ icon, label, onClick, cls = "" }) => html`<button class=${"ibtn " + cls} aria-label=${label} onClick=${onClick}><${Icon} name=${icon} /></button>`;

/** Close: the popup close control */
export const Close = ({ onClick, label = "Close" }) => html`<button class="close-x" aria-label=${label} onClick=${onClick}><${Icon} name="close" /></button>`;

/** Capsule: an icon, a value, and an optional + (the coin balance) */
export const Capsule = ({ icon, children, onPlus, cls = "", label }) => html`
  <span class=${"capsule " + cls} aria-label=${label}>
    <span class="cap-icon">${icon}</span><span class="cap-val t-extrabold-20 outlined-soft">${children}</span>
    ${onPlus && html`<button class="cap-plus" aria-label="Get more" onClick=${onPlus}><${Icon} name="plus" /></button>`}
  </span>`;
export const CoinCapsule = ({ coins, onPlus }) => html`<${Capsule} cls="coins" icon=${html`<${Coin} />`} onPlus=${onPlus} label=${coins + " coins"}>${coins.toLocaleString("en")}</${Capsule}>`;

/** Bubble: Color (r o y g b p, w rainbow, m mega, x rock), Chained, Cracked; placed by its centre */
export const Bubble = ({ v, x, y, cls = "", style = "" }) => {
  const color = v === "x" ? "x" : v[0].toLowerCase(), chained = v !== "x" && v[0] !== v[0].toLowerCase();
  return html`<i class=${`bubble b-${color} ${cls}`} style=${`transform:translate(${x - R}px,${y - R}px);${style}`}>${chained && html`<${Chains} cracked=${v.length > 1} />`}</i>`;
};

/** Toggle: On */
export const Toggle = ({ on, onChange, label }) => html`
  <button class=${"toggle" + (on ? " on" : "")} role="switch" aria-checked=${on} aria-label=${label} onClick=${() => onChange(!on)}><i></i></button>`;

/** EggRow: Count (lit) of 3, the rest grey: the results' eggs */
export const EggRow = ({ count, size = "l", flying }) => html`<div class=${"egg-row egg-" + size} role="img" aria-label=${`${count} of 3 eggs`}>
  ${[0, 1, 2].map((i) => html`<${Egg} state=${i < count ? "lit" : "grey"} tint=${["r", "y", "b"][i]} wings=${flying && i < count} cls=${"n" + i} />`)}
</div>`;

/** BannerAd: the bottom 320 x 50 banner's place (the ad SDK fills it) */
export const BannerAd = () => html`<div class="banner-ad" role="complementary" aria-label="Advertisement"><span class="t-bold-11">Advertisement</span></div>`;
