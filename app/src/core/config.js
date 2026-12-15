/* Remote config: every number the design document marks [RC], with its default. The debug panel can change them for this session
   (config.set), and a remote-config service would replace DEFAULTS when the game ships. Read them as config.get().eggThresholds. */
import { createStore } from "./store.js";

export const DEFAULTS = {
  shotSpeed: 1250,                    // points a second
  aimBounces: 1,                      // the aim line bounces once off each wall
  freeSwap: true,                     // tap the dragon: loaded and next swap
  eggThresholds: [0.2, 0.5, 0.8],     // shots left at the win (of the level's own) for egg 1, 2 and 3
  eggRescue: [0.35, 0.7, 1],          // share of the board cleared when each egg is rescued (lights up in the egg bar)
  coinsPerWin: 20, doubleCoins: true, startCoins: 0,   // a new game starts with none; the coins come from playing
  continueBubbles: 5, continuePrice: [100, 200], maxContinues: 2,
  plus10At: 5, plus10MaxUses: 1, plus10Bubbles: 10,   // +10 bubbles: usable at this many shots left or fewer, so often a level, adds this many
  megaRings: 2, fireBounce: false,
  chestEggs: 25, chestDays: 3, chestUnlock: 5, chestRewards: { coins: 100, fire: 1, rainbow: 1 },
  rateUsLevels: [8, 25],
  legal: { terms: "", privacy: "" },  // Settings' Terms and conditions and Privacy policy pages (empty: not yet written)
  interstitials: { afterWin: true, afterFail: true, afterLeave: true },
  // the map's and the level's themes (core/music.js): loudness 0-1, the share left under a popup, the crossfade, and the tempos
  music: { volume: 0.6, duck: 0.4, fadeMs: 900, homeBpm: 84, gameBpm: 108 },
  powerups: {
    swap:    { unlock: 3,  free: 2, price: 60 },
    rainbow: { unlock: 6,  free: 2, price: 90 },
    plus10:  { unlock: 8,  free: 2, price: 150 },
    fire:    { unlock: 10, free: 2, price: 120 },
    mega:    { unlock: 14, free: 2, price: 120 },
  },
};

const store = createStore();
let values = structuredClone(DEFAULTS);
export const config = {
  subscribe: store.subscribe,
  get version() { return store.version; },
  get: () => values,
  set(patch) { values = { ...values, ...patch }; store.emit(); },
  reset() { values = structuredClone(DEFAULTS); store.emit(); },
};
