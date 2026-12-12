/* Popup: a gilded card over a scrim, with an illustrated ribbon and a jewel close control.
   Tone is a variant of the heading colour.
   PopupLayer draws the open one (core/popups.js) from the table in screens/popups.js: { name: { view, dismiss } }, where dismiss
   (optional) is what a tap on the scrim or Escape does. */
import { html, useLayoutEffect, useRef } from "../../vendor/htm-preact.js";
import { ads } from "../core/ads.js";
import { popups } from "../core/popups.js";
import { useStore } from "../core/store.js";
import { Close } from "./kit.js";

export const Popup = ({ title, tone = "", onClose, children, rays, compactTitle }) => html`
  <div class=${"popup " + tone} role="dialog" aria-modal="true" aria-label=${title} tabIndex=${-1}>
    ${rays && html`<i class="rays" aria-hidden="true"></i>`}
    <div class="ribbon"><h2 class=${compactTitle ? "t-extrabold-20" : "t-black-24"}>${title}</h2></div>
    ${onClose && html`<${Close} onClick=${onClose} />`}
    <div class="popup-body">${children}</div>
  </div>`;

/** A small stage for the existing dragons, eggs and rewards. */
export const PopupArt = ({ kind = "", children }) => html`<div class=${"popup-art " + kind}>${children}</div>`;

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
