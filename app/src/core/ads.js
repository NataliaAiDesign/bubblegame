/* Ads, simulated until an ad SDK is in: a rewarded video, an interstitial, and the banner (a placeholder strip, BannerAd in ui/kit.js).

     await ads.rewarded("continue")   true once the "video" has played (the overlay counts down; closing it early gives nothing)
     await ads.interstitial("afterWin")   shown only where remote config turns that placement on (core/config.js)

   The overlay is drawn by AdLayer (ui/ad-layer.js). The ad units and their rules are the AdMon team's. */
import { createStore } from "./store.js";
import { config } from "./config.js";
import { track } from "./analytics.js";

const store = createStore();
let current = null;   // { kind: "rewarded" | "interstitial", placement, left, done }

export const ads = {
  subscribe: store.subscribe,
  get version() { return store.version; },
  get current() { return current; },
  rewarded(placement) { return show("rewarded", placement, 3); },
  interstitial(placement) { return config.get().interstitials[placement] ? show("interstitial", placement, 2) : Promise.resolve(false); },
  close() { if (current && (current.kind === "interstitial" || current.left <= 0)) finish(current.left <= 0); else if (current) finish(false); },
};

function show(kind, placement, secs) {
  if (current) return Promise.resolve(false);
  track("ad_show", { kind, placement });
  return new Promise((resolve) => {
    current = { kind, placement, left: secs, done: resolve };
    const t = setInterval(() => { if (!current) return clearInterval(t); current.left--; store.emit(); if (current.left <= 0) clearInterval(t); }, 1000);
    store.emit();
  });
}
function finish(ok) { const c = current; current = null; store.emit(); c.done(ok); }
