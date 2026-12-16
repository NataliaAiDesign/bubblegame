/* What the player has, kept on the phone (localStorage): the level they are on, the eggs won on each level, coins, powerups owned, the
   Egg Chest, and the settings. A store (core/store.js): screens that draw from it call useStore(save).

     save.level             the level Play starts (the first not yet won; after the last, the last)
     save.eggs(n)           the eggs won on level n (its best try)
     save.won(n, eggs)      level n won: the level moves on, the eggs go to the Egg Chest
     save.coins / save.addCoins(k) / save.spend(k) -> false if there are not enough
     save.owned(p) / save.give(p, k) / save.use(p)   powerups: swap, rainbow, fire, mega, plus10
     save.chest             { eggs, endsAt }: the Egg Chest's bar and its timer
     save.settings          { sound, music, vibrate, shapes }
     save.shopVideosLeft / save.watchedShopVideo()   the shop's free coins for a video, so many a day
     save.bought(id) / save.addBundle(bundle)        what the shop sold: a bundle's coins and boosters (and a one-time one, once)
     save.sample(state)     show made-up progress (a frame, the debug panel) without writing anything until reload
   A frame (?frame=<id>) never writes the phone's save, not even the debug panel's Start over. */
import { createStore } from "./store.js";
import { config } from "./config.js";
import { still } from "./platform.js";
import { LEVELS } from "../game/levels.js";

const KEY = "bubble-burst/v1";
// A save older than this starts over: the level, eggs, coins, powerups and chest go back to a new game's; the settings stay, and so does
// a "rate us" already answered.
// Raise it to give every player a fresh start (2: the redesign, everything from level 1 again).
const EPOCH = 2;
const DAY = 864e5;
const today = () => new Date().toDateString();
const newChest = (eggs = 0) => ({ eggs, endsAt: Date.now() + config.get().chestDays * DAY });
const fresh = () => ({
  level: 1, eggs: {}, coins: config.get().startCoins, owned: {}, gifted: {},
  chest: newChest(),
  settings: { sound: true, music: true, vibrate: true, shapes: false },
  seen: {}, rateAsked: [], rated: false, epoch: EPOCH,
  shop: { day: "", videos: 0, bought: {} },   // the shop's videos watched on that day, and the one-time packs bought
});

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && typeof d === "object") {
      const f = fresh(), kept = { settings: { ...f.settings, ...d.settings }, rated: !!d.rated, rateAsked: Array.isArray(d.rateAsked) ? d.rateAsked : [] };
      if ((d.epoch || 1) < EPOCH) return { ...f, ...kept };
      const level = Number.isInteger(d.level) ? Math.max(1, Math.min(LEVELS.length + 1, d.level)) : 1;
      const coins = Number.isSafeInteger(d.coins) && d.coins >= 0 ? d.coins : f.coins;
      const chest = Number.isFinite(d.chest?.endsAt) && Number.isInteger(d.chest.eggs) ? d.chest : f.chest;
      return { ...f, ...kept, level, coins, chest, epoch: EPOCH,
        eggs: { ...d.eggs }, seen: { ...d.seen }, owned: { ...d.owned }, gifted: { ...d.gifted },
        shop: { ...f.shop, ...d.shop, bought: { ...d.shop?.bought } } };
    }
  } catch (e) {}
  return fresh();
}

let data = load(), sampled = false;
const store = createStore();
const write = () => { if (!sampled && !still) try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} };
const keep = () => { write(); store.emit(); };
// the Egg Chest now: once its time is up a new, empty one starts (and is kept, so a reload does not start yet another)
function chest() {
  if (Date.now() > data.chest.endsAt) { data.chest = newChest(); write(); }
  return data.chest;
}

export const save = {
  subscribe: store.subscribe,
  get version() { return store.version; },
  get level() { return Math.min(data.level, LEVELS.length); },
  get finished() { return data.level > LEVELS.length; },
  eggs(n) { return data.eggs[n] || 0; },
  won(n, eggs, coins = 0) {
    data.coins += coins;
    if (eggs > (data.eggs[n] || 0)) data.eggs = { ...data.eggs, [n]: eggs };
    if (n === data.level) data.level = n + 1;
    if (n >= config.get().chestUnlock) data.chest = { ...chest(), eggs: chest().eggs + eggs };
    keep();
  },
  get coins() { return data.coins; },
  addCoins(k) { data.coins += k; keep(); },
  spend(k) { if (data.coins < k) return false; data.coins -= k; keep(); return true; },

  /** powerups: the free uses come once, on the level that unlocks each */
  owned(p) { return data.owned[p] || 0; },
  giftIfDue(p, n) {
    const pu = config.get().powerups[p];
    if (n >= pu.unlock && !data.gifted[p]) { data.gifted = { ...data.gifted, [p]: true }; data.owned = { ...data.owned, [p]: (data.owned[p] || 0) + pu.free }; keep(); return true; }
    return false;
  },
  give(p, k = 1) { data.owned = { ...data.owned, [p]: (data.owned[p] || 0) + k }; keep(); },
  use(p) { if (!data.owned[p]) return false; data.owned = { ...data.owned, [p]: data.owned[p] - 1 }; keep(); return true; },

  get chest() { return chest(); },
  get chestOpen() { return data.level > config.get().chestUnlock; },
  /** the chest is full: its rewards are taken, and a new one starts with what was over */
  claimChest(times = 1) {
    if (!save.chestOpen || chest().eggs < config.get().chestEggs) return false;
    const r = config.get().chestRewards;
    data.coins += r.coins * times;
    data.owned = { ...data.owned, fire: (data.owned.fire || 0) + r.fire * times, rainbow: (data.owned.rainbow || 0) + r.rainbow * times };
    data.chest = newChest(Math.max(0, chest().eggs - config.get().chestEggs));
    keep();
    return true;
  },
  setChest(eggs, endsInMs) { data.chest = { eggs, endsAt: Date.now() + (endsInMs ?? data.chest.endsAt - Date.now()) }; keep(); },

  /** the shop: free videos left today (a new day starts again), the one-time packs bought, a bundle's contents */
  get giftReady() { return data.shop.giftDay !== today(); },
  claimGift() {
    if (!save.giftReady || config.get().simulateServices) return false;
    data.shop.giftDay = today();
    data.coins += config.get().shop.dailyGift;
    keep();
    return true;
  },
  get shopVideosLeft() { const s = data.shop; return config.get().shop.freePerDay - (s.day === today() ? s.videos : 0); },
  watchedShopVideo() { const s = data.shop, d = today(); data.shop = { ...s, day: d, videos: (s.day === d ? s.videos : 0) + 1 }; keep(); },
  bought(id) { return !!data.shop.bought[id]; },
  addBundle({ id, coins = 0, items = {}, once }) {
    data.coins += coins;
    data.owned = { ...data.owned, ...Object.fromEntries(Object.entries(items).map(([p, k]) => [p, (data.owned[p] || 0) + k])) };
    if (once) data.shop = { ...data.shop, bought: { ...data.shop.bought, [id]: true } };
    keep();
  },

  get settings() { return data.settings; },
  set(s) { data.settings = { ...data.settings, ...s }; keep(); },
  seen(id) { return !!data.seen[id]; },
  see(id) { if (!data.seen[id]) { data.seen = { ...data.seen, [id]: true }; keep(); } },
  /** ask "Enjoying Bubble Burst?" after winning this level? */
  shouldAskRate(n) { return config.get().simulateServices && !data.rated && config.get().rateUsLevels.includes(n) && !data.rateAsked.includes(n); },
  askedRate(n, rated) { data.rateAsked = [...data.rateAsked, n]; if (rated) data.rated = true; keep(); },

  /** made-up progress for a frame: { level, coins, chestEggs, owned } */
  sample({ level = 1, coins = 640, chestEggs = 12, owned = {}, eggs, fresh: isNew = false } = {}) {
    sampled = true;
    const e = eggs || Object.fromEntries(Array.from({ length: level - 1 }, (_, i) => [i + 1, [3, 2, 3, 1, 3, 2][i % 6]]));
    const pu = config.get().powerups;
    data = { ...fresh(), level, coins, eggs: e, chest: { eggs: chestEggs, endsAt: Date.now() + 2 * DAY + 14 * 36e5 },
      owned: isNew ? {} : { swap: 2, rainbow: 1, plus10: 1, fire: 3, mega: 0, ...owned },
      gifted: isNew ? {} : Object.fromEntries(Object.keys(pu).filter((p) => pu[p].unlock < level).map((p) => [p, true])),
      seen: isNew ? {} : Object.fromEntries(["aim", "chains", "rocks"].map((k) => [k, true])), settings: data.settings };
    store.emit();
  },
  reset() { data = fresh(); sampled = false; keep(); },
};
