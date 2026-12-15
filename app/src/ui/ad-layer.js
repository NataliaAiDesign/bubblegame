/* The simulated ad (core/ads.js): a rewarded video counts down and then can be closed with its reward; an interstitial can be closed
   after its countdown. Stands in for the ad SDK's own full-screen ad. */
import { html } from "../../vendor/htm-preact.js";
import { ads } from "../core/ads.js";
import { Close } from "./kit.js";

export function AdLayer() {
  const a = ads.current;
  if (!a) return null;
  const done = a.left <= 0;
  return html`<div class="ad-layer" role="dialog" aria-modal="true" aria-label="Advertisement" tabIndex=${-1}>
    <p class="t-bold-11">${a.kind === "rewarded" ? "REWARDED VIDEO" : "INTERSTITIAL"} · ${a.placement}</p>
    <p class="t-extrabold-32">Ad</p>
    <p class="t-extrabold-16">${done ? (a.kind === "rewarded" ? "Reward ready" : "You can close the ad") : `${a.left} s`}</p>
    ${(done || a.kind === "rewarded") && html`<${Close} label=${done ? "Close the ad" : "Close the ad without the reward"} onClick=${() => ads.close()} />`}
  </div>`;
}
