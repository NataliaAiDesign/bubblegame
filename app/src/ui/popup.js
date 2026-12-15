/* Popup: Kind=Panel (the blue panel: Settings, Pause, Streak, a powerup, the Egg Chest, Rate us, Exit) | Plain (no panel, over the
   dimmed game: You won!, You failed!, the chest opening). Properties: Title, Ribbon (the title on the pink ribbon, with a second line),
   Small (a long title, smaller), Top (art standing on the panel: the dragon, the flame), Close. A popup with no title (the chest
   opening) names itself for screen readers with Label.
   PopupLayer draws the open one (core/popups.js) from the table in screens/popups.js: { name: { view, dismiss } }, where dismiss
   (optional) is what a tap on the scrim or Escape does. */
import { html, useLayoutEffect, useRef } from "../../vendor/htm-preact.js";
import { ads } from "../core/ads.js";
import { popups } from "../core/popups.js";
import { useStore } from "../core/store.js";
import { Close } from "./kit.js";
import { Ribbon } from "./art.js";

export const Popup = ({ title, label, onClose, children, top, plain, ribbon, sub, small, cls = "" }) => html`
  <div class=${"popup " + (plain ? "plain " : "panel ") + cls} role="dialog" aria-modal="true" aria-label=${label || title} tabIndex=${-1}>
    ${top && html`<div class="popup-top" aria-hidden="true">${top}</div>`}
    <div class="popup-card">
      ${ribbon
        ? html`<div class="popup-ribbon"><${Ribbon} /><h2 class="t-extrabold-36 outlined">${title}</h2>${sub && html`<p class="t-extrabold-20 outlined">${sub}</p>`}</div>`
        : title && html`<h2 class=${"popup-title outlined " + (small ? "t-extrabold-24" : plain ? "t-extrabold-32" : "t-extrabold-36")}>${title}</h2>`}
      ${onClose && html`<${Close} onClick=${onClose} />`}
      <div class="popup-body">${children}</div>
    </div>
  </div>`;

/** Popup/Reward: what a win or the chest gives: its picture and the amount */
export const Reward = ({ icon, amount, cls = "" }) => html`<div class=${"reward " + cls}><span class="reward-icon">${icon}</span><b class="t-bold-28 outlined">${amount}</b></div>`;

export function PopupLayer({ popup }) {
  if (!popup) return null;
  return html`<div class="popup-wrap" key=${popups.name + popups.version}>
    <div class="scrim" onClick=${popup.dismiss}></div>
    <${popup.view} />
  </div>`;
}

const canTabTo = (el) => el?.isConnected && el.tabIndex >= 0 && !el.matches(":disabled") && !el.closest("[inert]") && el.getClientRects().length;
const tabStops = (el) => [...(el?.querySelectorAll("button, a[href], input, select, textarea, [tabindex]") || [])].filter(canTabTo);

/** The top dialog owns keyboard focus and suspends any dialog below it. */
export function useModalFocus({ ready, layers, overlay, dismiss }) {
  useStore(popups);
  useStore(ads);
  const focus = useRef({ dialog: null, opener: null, popupReturn: null });

  useLayoutEffect(() => {
    const popupWrap = overlay.querySelector(".popup-wrap");
    const popup = popupWrap?.querySelector(".popup") ?? null;
    const ad = overlay.querySelector(".ad-layer");
    const dialog = ready ? ad || popup : null;
    const state = focus.current;
    const previous = state.dialog;
    const active = document.activeElement;

    if (dialog && !previous && layers.contains(active)) state.opener = active;
    if (ad && previous === popup && popup?.contains(active)) state.popupReturn = active;
    layers.inert = !ready || Boolean(dialog);
    if (popupWrap) popupWrap.inert = Boolean(ad);

    if (dialog !== previous) {
      state.dialog = dialog;
      if (dialog) {
        const next = dialog === popup && popup.contains(state.popupReturn) && canTabTo(state.popupReturn) ? state.popupReturn : dialog;
        next.focus({ preventScroll: true });
        if (dialog === popup) state.popupReturn = null;
      } else {
        const next = canTabTo(state.opener) ? state.opener : tabStops(layers.querySelector(".layer:not([inert])"))[0];
        next?.focus({ preventScroll: true });
        state.opener = state.popupReturn = null;
      }
    }

    if (!dialog) return;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        if (ad) ad.querySelector(".close-x")?.click();
        else dismiss?.();
      }
      if (e.key !== "Tab") return;
      const stops = tabStops(dialog), first = stops[0], last = stops[stops.length - 1];
      const focused = document.activeElement;
      if (!first || !stops.includes(focused) || focused === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last || dialog : first || dialog).focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [ready, layers, overlay, popups.version, ads.version, dismiss]);
}
