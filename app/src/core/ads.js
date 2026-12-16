/* Ads, simulated until an ad SDK is in: a rewarded video and an interstitial for the design catalogue.

     await ads.rewarded("continue")   true once the "video" has played (the overlay counts down; closing it early gives nothing)
     await ads.interstitial("afterWin")   shown only where remote config turns that placement on (core/config.js)

   The overlay is drawn by AdLayer (ui/ad-layer.js). The ad units and their rules are the AdMon team's. */
import { createStore } from "./store.js";
import { config } from "./config.js";
import { track } from "./analytics.js";

const store = createStore();
let current = null;   // { kind: "rewarded" | "interstitial", placement, left, done, timer }

export const ads = {
  subscribe: store.subscribe,
  get version() { return store.version; },
  get current() { return current; },
  rewarded(placement) { return show("rewarded", placement, 3); },
  interstitial(placement) { return config.get().simulateServices && config.get().interstitials[placement] ? show("interstitial", placement, 2) : Promise.resolve(false); },
  /** the overlay's close: a rewarded ad pays only once it has played to the end */
  close() { if (current) finish(current.left <= 0); },
};

function show(kind, placement, secs) {
  if (!config.get().simulateServices || current) return Promise.resolve(false);
  track("ad_show", { kind, placement });
  return new Promise((resolve) => {
    const ad = { kind, placement, left: secs, done: resolve };
    // the countdown is this ad's own: closed early, it stops with it (and never counts down the next one)
    ad.timer = setInterval(() => { ad.left--; store.emit(); if (ad.left <= 0) clearInterval(ad.timer); }, 1000);
    current = ad;
    store.emit();
  });
}
function finish(ok) { const c = current; clearInterval(c.timer); current = null; store.emit(); c.done(ok); }
