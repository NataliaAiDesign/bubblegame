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
  // vines: so many grow after a shot that pops nothing, up to vineMax times as many as the level began with, never onto the last
  // vineKeep colour bubbles
  vineGrowth: 1, vineMax: 2, vineKeep: 6,
  powerupAdsPerLevel: 2,              // a booster for a video when short of coins (Buy powerup): so many a level, again on the next level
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
  // The shop (screens/shop.js). Prices in money are the store's own (localised by the App Store or Google Play); these stand in for
  // them, in US dollars. A pack's bonus and the Best value tag are worked out from the amounts, so the labels always tell the truth.
  shop: {
    freeCoins: 20, freePerDay: 5,     // Watch a video: coins for a rewarded ad, so many times a day
    coinPacks: [                      // coins for money; the first is the bonus's yardstick
      { id: "coins-1", coins: 250, price: 0.99 },
      { id: "coins-2", coins: 560, price: 1.99 },
      { id: "coins-3", coins: 1550, price: 4.99, popular: true },
      { id: "coins-4", coins: 3300, price: 9.99 },
      { id: "coins-5", coins: 7100, price: 19.99 },
      { id: "coins-6", coins: 20500, price: 49.99 },
    ],
    bundles: [                        // coins and boosters for money; once: bought one time only, first in the list until then
      { id: "starter", name: "Starter pack", price: 1.99, coins: 800, items: { swap: 2, rainbow: 2, fire: 1 }, once: true },
      { id: "hatchling", name: "Hatchling pack", price: 4.99, coins: 1500, items: { swap: 2, rainbow: 2, fire: 2, mega: 1 } },
      { id: "dragon", name: "Dragon pack", price: 9.99, coins: 3500, items: { swap: 3, rainbow: 3, fire: 3, mega: 3, plus10: 2 }, popular: true },
      { id: "hoard", name: "Dragon’s hoard", price: 19.99, coins: 8000, items: { swap: 5, rainbow: 5, fire: 5, mega: 5, plus10: 5 } },
    ],
    boosterPack: { n: 3, off: 15 },   // boosters for coins: so many at once, so many percent under three single buys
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
