/* Popup: a card over a scrim, in the middle of the stage, its title on a ribbon across its top, and the round red Close (X), always
   shown. Tone (Figma: a variant of the ribbon's colour): default blue, win gold (with light rays behind), warn orange, lose red, debug.
   PopupLayer draws the open one (core/popups.js) from the table in screens/popups.js: { name: { view, dismiss } }, where dismiss
   (optional) is what a tap on the scrim or Escape does. */
import { html, useEffect } from "../../vendor/htm-preact.js";
import { popups } from "../core/popups.js";
import { useStore } from "../core/store.js";
import { Close } from "./kit.js";

export const Popup = ({ title, tone = "", onClose, children, rays }) => html`
  <div class=${"popup " + tone} role="dialog" aria-modal="true" aria-label=${title}>
    ${rays && html`<i class="rays" aria-hidden="true"></i>`}
    <div class="ribbon"><h2 class="t-black-32 outlined">${title}</h2></div>
    ${onClose && html`<${Close} onClick=${onClose} />`}
    <div class="popup-body">${children}</div>
  </div>`;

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
