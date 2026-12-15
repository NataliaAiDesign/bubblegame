/* What the player has, kept on the phone (localStorage): the level they are on, the eggs won on each level, coins, powerups owned, the
   Egg Chest, and the settings. A store (core/store.js): screens that draw from it call useStore(save).

     save.level             the level Play starts (the first not yet won; after the last, the last)
     save.eggs(n)           the eggs won on level n (its best try)
     save.won(n, eggs)      level n won: the level moves on, the eggs go to the Egg Chest, the win streak grows
                            (-> the streak reward's powerup when the streak reaches a milestone, else null)
     save.streak / save.breakStreak()   wins in a row; a fail, a give-up or a restart ends it (save.setStreak(k): the debug panel)
     save.coins / save.addCoins(k) / save.spend(k) -> false if there are not enough
     save.owned(p) / save.give(p, k) / save.use(p)   powerups: swap, rainbow, fire, mega, plus10
     save.chest             { eggs, endsAt }: the Egg Chest's bar and its timer
     save.settings          { sound, music, vibrate, shapes }
     save.sample(state)     show made-up progress (a frame, the debug panel) without writing anything until reload */
import { createStore } from "./store.js";
import { config } from "./config.js";
import { LEVELS } from "../game/levels.js";

const KEY = "bubble-burst/v1";
// A save older than this starts over: the level, eggs, coins, powerups, chest and streak go back to a new game's, the settings stay.
// Raise it to give every player a fresh start (2: the redesign, everything from level 1 again).
const EPOCH = 2;
const DAY = 864e5;
const fresh = () => ({
  level: 1, eggs: {}, coins: config.get().startCoins, owned: {}, gifted: {},
  chest: { eggs: 0, endsAt: Date.now() + config.get().chestDays * DAY },
  settings: { sound: true, music: true, vibrate: true, shapes: false },
  seen: {}, rateAsked: [], rated: false, streak: 0, epoch: EPOCH,
});

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && typeof d === "object") { const f = fresh(); return { ...f, ...((d.epoch || 1) >= EPOCH ? d : {}), settings: { ...f.settings, ...d.settings } }; }
  } catch (e) {}
  return fresh();
}

let data = load(), sampled = false;
const store = createStore();
const keep = () => { if (!sampled) try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} store.emit(); };

export const save = {
  subscribe: store.subscribe,
  get version() { return store.version; },
  get level() { return Math.min(data.level, LEVELS.length); },
  get finished() { return data.level > LEVELS.length; },
  eggs(n) { return data.eggs[n] || 0; },
  won(n, eggs) {
    if (eggs > (data.eggs[n] || 0)) data.eggs = { ...data.eggs, [n]: eggs };
    if (n >= data.level) data.level = n + 1;
    if (n >= config.get().chestUnlock) data.chest = { ...data.chest, eggs: data.chest.eggs + eggs };
    data.streak = (data.streak || 0) + 1;
    const st = config.get().streak, due = st.every > 0 && data.streak % st.every === 0;
    if (due) data.owned = { ...data.owned, [st.powerup]: (data.owned[st.powerup] || 0) + st.count };
    keep();
    return due ? st.powerup : null;
  },
  get streak() { return data.streak || 0; },
  breakStreak() { if (data.streak) { data.streak = 0; keep(); } },
  setStreak(k) { data.streak = Math.max(0, k); keep(); },
  get coins() { return data.coins; },
  addCoins(k) { data.coins += k; keep(); },
  spend(k) { if (data.coins < k) return false; data.coins -= k; keep(); return true; },

  /** powerups: the free uses come once, on the level that unlocks each */
  owned(p) { return data.owned[p] || 0; },
  unlocked(p, n = data.level) { return n >= config.get().powerups[p].unlock; },
  giftIfDue(p, n) {
    const pu = config.get().powerups[p];
    if (n >= pu.unlock && !data.gifted[p]) { data.gifted = { ...data.gifted, [p]: true }; data.owned = { ...data.owned, [p]: (data.owned[p] || 0) + pu.free }; keep(); return true; }
    return false;
  },
  give(p, k = 1) { data.owned = { ...data.owned, [p]: (data.owned[p] || 0) + k }; keep(); },
  use(p) { if (!data.owned[p]) return false; data.owned = { ...data.owned, [p]: data.owned[p] - 1 }; keep(); return true; },

  get chest() {
    if (Date.now() > data.chest.endsAt) data.chest = { eggs: 0, endsAt: Date.now() + config.get().chestDays * DAY };   // a new chest
    return data.chest;
  },
  get chestOpen() { return data.level > config.get().chestUnlock; },
  /** the chest is full: its rewards are taken, and a new one starts with what was over */
  claimChest(times = 1) {
    const r = config.get().chestRewards;
    data.coins += r.coins * times;
    data.owned = { ...data.owned, fire: (data.owned.fire || 0) + r.fire * times, rainbow: (data.owned.rainbow || 0) + r.rainbow * times };
    data.chest = { eggs: Math.max(0, data.chest.eggs - config.get().chestEggs), endsAt: Date.now() + config.get().chestDays * DAY };
    keep();
  },
  setChest(eggs, endsInMs) { data.chest = { eggs, endsAt: Date.now() + (endsInMs ?? data.chest.endsAt - Date.now()) }; keep(); },

  get settings() { return data.settings; },
  set(s) { data.settings = { ...data.settings, ...s }; keep(); },
  seen(id) { return !!data.seen[id]; },
  see(id) { if (!data.seen[id]) { data.seen = { ...data.seen, [id]: true }; keep(); } },
  /** ask "Enjoying Bubble Burst?" after winning this level? */
  shouldAskRate(n) { return !data.rated && config.get().rateUsLevels.includes(n) && !data.rateAsked.includes(n); },
  askedRate(n, rated) { data.rateAsked = [...data.rateAsked, n]; if (rated) data.rated = true; keep(); },

  get isSample() { return sampled; },
  /** made-up progress for a frame: { level, coins, chestEggs, owned, streak } */
  sample({ level = 1, coins = 640, chestEggs = 12, owned = {}, eggs, streak = 0, fresh: isNew = false } = {}) {
    sampled = true;
    const e = eggs || Object.fromEntries(Array.from({ length: level - 1 }, (_, i) => [i + 1, [3, 2, 3, 1, 3, 2][i % 6]]));
    const pu = config.get().powerups;
    data = { ...fresh(), level, coins, eggs: e, chest: { eggs: chestEggs, endsAt: Date.now() + 2 * DAY + 14 * 36e5 },
      owned: isNew ? {} : { swap: 2, rainbow: 1, plus10: 1, fire: 3, mega: 0, ...owned },
      gifted: isNew ? {} : Object.fromEntries(Object.keys(pu).filter((p) => pu[p].unlock < level).map((p) => [p, true])),
      seen: isNew ? {} : Object.fromEntries(["aim", "chains", "rocks"].map((k) => [k, true])), settings: data.settings, streak };
    store.emit();
  },
  reset() { data = fresh(); sampled = false; keep(); },
};
