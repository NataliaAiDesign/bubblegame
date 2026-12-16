/* The small components every screen uses. Each is one Figma component (design-system/components.md), its props the component's
   properties: Button (Kind, Size, Lead, Ad), AdTag, IconButton (Icon), Close, CoinCapsule (Pill), Toggle (On, Icon), Divider, Badge (Kind),
   Bubble (Color, Chained, Cracked, Frozen, Shifting), DifficultyTag (Kind, Size), Icon, Hand, BannerAd. */
import { html } from "../../vendor/htm-preact.js";
import { R, colorOf, isChained, isFrozen, isShifting } from "../game/board.js";
import { Coin, Chains, Ice, Shift } from "./art.js";

const PATHS = {
  pause: "M8.5 5.5v13M15.5 5.5v13",
  back: "M15 5l-7 7 7 7",
  gear: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM19.4 13.5l1.6 1.2-1.8 3.2-1.9-.7a7.6 7.6 0 0 1-2 1.2l-.3 2h-3.6l-.3-2a7.6 7.6 0 0 1-2-1.2l-1.9.7L3 14.7l1.6-1.2a7.7 7.7 0 0 1 0-3L3 9.3l1.8-3.2 1.9.7a7.6 7.6 0 0 1 2-1.2l.3-2h3.6l.3 2a7.6 7.6 0 0 1 2 1.2l1.9-.7L21 9.3l-1.6 1.2a7.7 7.7 0 0 1 0 3Z",
  home: "M3.5 11.5 12 4l8.5 7.5M6 9.5V20h4.5v-5.5h3V20H18V9.5",
  restart: "M5.5 12a6.5 6.5 0 1 0 2-4.7M5 3.5v4.5h4.5",
  play: "M8 5.5v13l11-6.5z",
  locate: "M12 2v4m0 12v4M2 12h4m12 0h4M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm0-5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z",
  plus: "M12 5v14M5 12h14",
  close: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  check: "M5 12.5l4.5 4.5L19 7.5",
  sound: [["f", "M3 10a1 1 0 0 1 1-1h3l4.3-3.7c.6-.5 1.7-.1 1.7.8v11.8c0 .9-1.1 1.3-1.7.8L7 15H4a1 1 0 0 1-1-1z"],
    ["s", "M16.2 9.3a3.8 3.8 0 0 1 0 5.4"], ["s", "M19 6.5a7.8 7.8 0 0 1 0 11"]],
  music: [["f", "M7 20.3a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6zM17 18.3a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6z"],
    ["f", "M8.3 17.5V7.3a1 1 0 0 1 .8-1l10.6-2.2a1 1 0 0 1 1.2 1v10.4h-2V8.1l-8.6 1.8v7.6z"]],
  vibrate: [["s", "M9.5 3.5h5a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z"], ["f", "M11 6.2h2a.8.8 0 0 1 0 1.6h-2a.8.8 0 0 1 0-1.6z"],
    ["s", "M4.3 9 2.6 12l1.7 3"], ["s", "M19.7 9l1.7 3-1.7 3"]],
  shapes: [["f", "M7 11.2a3.7 3.7 0 1 1 0-7.4 3.7 3.7 0 0 1 0 7.4zM14.6 3.8h4.8a1.2 1.2 0 0 1 1.2 1.2v4.8a1.2 1.2 0 0 1-1.2 1.2h-4.8a1.2 1.2 0 0 1-1.2-1.2V5a1.2 1.2 0 0 1 1.2-1.2z"],
    ["f", "M11.1 13.6a1 1 0 0 1 1.8 0l4.3 6.9a1 1 0 0 1-.9 1.5H7.7a1 1 0 0 1-.9-1.5z"]],
  clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  swap: "M2 5h11m-3-3 3 3-3 3m4 3H3m3-3-3 3 3 3",
};

/** Icon: Name */
/* A path, or parts: ["f", d] solid, ["s", d] a line (the toggles' pictures: solid shapes, lines where they read better) */
export const Icon = ({ name, fill, cls = "" }) => {
  const d = PATHS[name];
  return html`<svg class=${"icon" + (fill ? " fill " : " ") + cls} viewBox="0 0 24 24" aria-hidden="true" data-icon=${name}>${Array.isArray(d)
    ? d.map(([kind, part]) => html`<path class=${kind} d=${part} />`) : html`<path d=${d} />`}</svg>`;
};

/** Hand: the pointing hand that shows what to do (level 1's drag to aim, the first launch's tap on the dragon's bubble); its place
    and its motion are its screen's */
export const Hand = ({ cls = "" }) => html`<span class=${"hand " + cls} aria-hidden="true"><svg viewBox="0 0 48 48">
  <path d="M18 44c-4-4-9-10-10-14-1-3 2-5 5-3l4 4V10a3 3 0 0 1 6 0v12l1-4a3 3 0 0 1 6 1l1-1a3 3 0 0 1 5 2l1 1a3 3 0 0 1 5 2v9c0 6-3 10-6 12z" /></svg></span>`;

/** AdTag: the watch-an-ad mark on a rewarded button's corner */
export const AdTag = () => html`<span class="ad-tag" aria-hidden="true"><svg viewBox="0 0 43 28"><path d="M17.5 7.5v13l11-6.5z" /></svg></span>`;

/** Button: Kind=Primary (yellow) | Secondary (blue) | Buy (green: the shop's prices); Size=Hero (PLAY) | Large | Small | Long (a link: the legal
    pages) | Price (the shop's compact price button); Lead (an icon, a coin, a powerup or the level,
    left of a divider); Ad (the AD tag); with no label and an icon, a square icon button */
export function Button({ kind = "primary", size = "large", icon, lead, onClick, children, label, wide, ad, disabled, cls = "" }) {
  const front = lead || (icon && html`<${Icon} name=${icon} fill=${icon === "play"} />`);
  const square = !children && front;
  const type = { hero: "t-extrabold-52", small: "t-extrabold-24", long: "t-bold-20", price: "t-extrabold-20" }[size] || "t-extrabold-36";
  return html`<button class=${`btn btn-${kind} btn-${size}${wide ? " wide" : ""}${square ? " square" : ""} ${cls}`} onClick=${onClick}
      aria-label=${label} disabled=${disabled}>
    <span class="face">
      ${front && html`<span class="btn-lead">${front}</span>`}${front && !square && html`<i class="btn-div" aria-hidden="true"></i>`}
      ${children && html`<span class=${"label outlined " + type}>${children}</span>`}
    </span>
    ${ad && html`<${AdTag} />`}
  </button>`;
}

/** IconButton: Icon. A round jewel control: Pause, Settings */
export const IconButton = ({ icon, label, onClick, cls = "" }) => html`<button class=${"ibtn " + cls} aria-label=${label} onClick=${onClick}><${Icon} name=${icon} fill=${icon === "gear"} /></button>`;

/** Close: the popup's round jewel close control */
export const Close = ({ onClick, label = "Close" }) => html`<button class="ibtn close-x" aria-label=${label} onClick=${onClick}><${Icon} name="close" /></button>`;

/** CoinCapsule: the coin balance; Pill (on the map) or bare (in a level); Add (the green plus: a tap opens the shop) */
export const CoinCapsule = ({ coins, pill = true, onAdd, cls = "" }) => {
  const Tag = onAdd ? "button" : "span";
  return html`<${Tag} class=${"coins" + (pill ? " pill" : "") + (onAdd ? " add " : " ") + cls} onClick=${onAdd}
      aria-label=${coins + " coins" + (onAdd ? ". Get more in the shop" : "")}>
    <${Coin} /><span class=${"cap-val " + (pill ? "t-extrabold-16" : "t-extrabold-20 outlined")}>${coins.toLocaleString("en")}</span>
    ${onAdd && html`<span class="cap-add" aria-hidden="true"><${Icon} name="plus" /></span>`}
  </${Tag}>`;
};

/** Toggle: On; Icon (the setting's picture above the switch). On: the green knob on the left of a violet track; off: red, right */
export const Toggle = ({ on, onChange, label, icon }) => html`<button class=${"toggle" + (on ? " on" : "")} role="switch" aria-checked=${on}
    aria-label=${label} onClick=${() => onChange(!on)}>
  ${icon && html`<${Icon} name=${icon} cls="toggle-icon" />`}<span class="track"><i></i></span>
</button>`;

/** Divider: the rule between a popup's settings and its buttons */
export const Divider = () => html`<hr class="divider" />`;

/** Badge: Kind=Tag (the white count on a powerup slot) | Round (the blue count on a reward in the chest) */
export const Badge = ({ children, round, cls = "" }) => html`<span class=${(round ? "badge round t-extrabold-20 outlined " : "badge t-bold-14 ") + cls}>${children}</span>`;

/** Bubble: Color (r o y g b p, w rainbow, m mega; the blocks x rock, t thorns, v vine), Chained, Cracked, Frozen (ice), Shifting (next:
    the colour it turns to); placed by its centre. The cell values are the board's (game/board.js) */
export const Bubble = ({ v, x, y, next, cls = "", style = "" }) => {
  const chained = isChained(v), shifting = isShifting(v);
  return html`<i class=${`bubble b-${colorOf(v)} ${cls}`} style=${`transform:translate(${x - R}px,${y - R}px);${style}`}>
    ${chained && html`<${Chains} cracked=${v.length > 1} />`}${isFrozen(v) && html`<${Ice} />`}${shifting && html`<${Shift} next=${next} />`}
  </i>`;
};

/** DifficultyTag: Kind = Hard (red), Super hard (purple), from a level's hard (1, 2; nothing for a normal level); Size = Small (the
    level's top bar), Large (under the level's bubble on the journey map) */
export const DifficultyTag = ({ hard, large }) => hard
  ? html`<b class=${`hard${hard > 1 ? " super" : ""} ${large ? "t-extrabold-16" : "t-bold-11"}`}>${hard > 1 ? "SUPER HARD" : "HARD"}</b>` : null;

/** BannerAd: the bottom 320 x 50 banner's place (the ad SDK fills it) */
export const BannerAd = () => html`<div class="banner-ad" role="complementary" aria-label="Advertisement"><span class="t-bold-11">Advertisement</span></div>`;
