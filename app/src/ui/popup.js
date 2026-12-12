/* Popup: a gilded card over a scrim, with an illustrated ribbon and a jewel close control.
   Tone is a variant of the heading colour.
   PopupLayer draws the open one (core/popups.js) from the table in screens/popups.js: { name: { view, dismiss } }, where dismiss
   (optional) is what a tap on the scrim or Escape does. */
import { html, useEffect } from "../../vendor/htm-preact.js";
import { popups } from "../core/popups.js";
import { useStore } from "../core/store.js";
import { Close } from "./kit.js";

export const Popup = ({ title, tone = "", onClose, children, rays, compactTitle }) => html`
  <div class=${"popup " + tone} role="dialog" aria-modal="true" aria-label=${title}>
    ${rays && html`<i class="rays" aria-hidden="true"></i>`}
    <div class="ribbon"><h2 class=${compactTitle ? "t-extrabold-20" : "t-black-24"}>${title}</h2></div>
    ${onClose && html`<${Close} onClick=${onClose} />`}
    <div class="popup-body">${children}</div>
  </div>`;

/** A small stage for the existing dragons, eggs and rewards. */
export const PopupArt = ({ kind = "", children }) => html`<div class=${"popup-art " + kind}>${children}</div>`;

export function PopupLayer({ table }) {
  useStore(popups);
  const p = popups.name && table[popups.name];
  useEffect(() => {
    if (!p || !p.dismiss) return;
    const esc = (e) => { if (e.key === "Escape") p.dismiss(); };
    document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc);
  }, [p]);
  if (!p) return null;
  return html`<div class="popup-wrap" key=${popups.name + popups.version}>
    <div class="scrim" onClick=${p.dismiss}></div>
    <${p.view} />
  </div>`;
}
