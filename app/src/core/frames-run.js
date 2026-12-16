/* How the app opens on each frame of design-system/frames.json (?frame=<id>): sample progress (never written to the phone), the screen,
   and the state of the level or the popup. A frame is a fixed picture of the app for Figma and the website, so it is always the same:
   the levels are seeded, and the sample is set here. tools/build.py checks that every frame in frames.json has its line here. */
import { save } from "./save.js";
import { popups } from "./popups.js";
import { game, failLevel } from "../game/engine.js";
import { config } from "./config.js";
import { swoopFrame } from "../screens/home.js";
import { story } from "../screens/intro.js";
import { LEVELS } from "../game/levels.js";

const later = (f, ms = 120) => new Promise((r) => setTimeout(() => { f(); r(); }, ms));
function play(nav, n) { game.start(n); game.prepared = n; nav.replace("/play/" + n); return later(() => {}); }
const home = (nav, sample) => { save.sample(sample); nav.replace("/"); };
const FIRST = { level: 1, coins: 0, chestEggs: 0, fresh: true };   // a new player
// the first launch's story, held at a beat (screens/intro.js)
const told = (nav, beat) => { home(nav, FIRST); story.go(beat); };
const MID = { level: 12, coins: 650, chestEggs: 17 };   // a player some way in: the journey map's frames and most popups'
const level = (n, more) => ({ ...MID, level: n, ...more });
// the shop, with the sample progress's coins
const shop = (nav) => { save.sample(MID); nav.replace("/shop"); };
const BLOCKERS_AIM = 0.36;   // at level 79's right-hand thorns, in its bottom row
// level 12 just won (MID, and its 20 coins and 2 eggs): the map on level 13, at one moment of the dragon opening it (home.js)
const swoop = (nav, step) => { swoopFrame.step = step; home(nav, level(13, { coins: 670, chestEggs: 19 })); };

export const SETUPS = {
  "loading": () => { document.getElementById("app").classList.add("hold-splash"); },
  "intro-bubble": (nav) => told(nav, "bubble"),
  "intro-pop": (nav) => told(nav, "pop"),
  "intro-hatch": (nav) => told(nav, "hatch"),
  "intro-freed": (nav) => told(nav, "thanks"),
  "intro-rescue": (nav) => told(nav, "rescue"),
  "intro-level": (nav) => told(nav, "open"),
  "home-first": (nav) => home(nav, FIRST),
  "home": (nav) => home(nav, MID),
  "home-late": (nav) => home(nav, level(67, { coins: 1840, chestEggs: 14 })),
  "home-end": (nav) => home(nav, level(LEVELS.length, { coins: 2480, chestEggs: 22 })),
  "home-done": (nav) => home(nav, level(LEVELS.length + 1, { coins: 2730, chestEggs: 24 })),
  "home-arrive": (nav) => swoop(nav, "arrive"),
  "home-tap": (nav) => swoop(nav, "tap"),
  "home-wave": (nav) => swoop(nav, "wave"),
  "settings": (nav) => { home(nav, MID); popups.open("settings"); },
  "legal": (nav) => { home(nav, MID); popups.open("legal", { kind: "terms" }); },
  "game-tutorial": async (nav) => { save.sample(FIRST); await play(nav, 1); },
  "game-start": async (nav) => { save.sample(MID); await play(nav, 12); },
  "game-aim": async (nav) => { save.sample(MID); await play(nav, 12); game.aim(-0.62); },
  "game-eggs": async (nav) => { save.sample(MID); await play(nav, 12); game.thin(0.74, 20); },
  "game-low": async (nav) => { save.sample(MID); await play(nav, 12); game.thin(0.5, 4); },
  "game-picker": async (nav) => { save.sample(MID); await play(nav, 12); game.arm("swap"); },
  "game-fire": async (nav) => { save.sample(MID); await play(nav, 12); game.arm("fire"); game.aim(0.18); },
  "game-rainbow": async (nav) => { save.sample(MID); await play(nav, 12); game.arm("rainbow"); },
  "game-mega": async (nav) => { save.sample(level(15, { owned: { mega: 1 } })); await play(nav, 15); game.arm("mega"); },
  "game-obstacles": async (nav) => { save.sample(level(27)); await play(nav, 27); },
  "game-hint": async (nav) => { save.sample(level(6, { coins: 480, chestEggs: 4 })); await play(nav, 6); },
  // level 79 as it opens, aimed at thorns: the aim line ends in the red cross
  "game-blockers": async (nav) => { save.sample(level(79, { coins: 1620 })); await play(nav, 79); game.aim(BLOCKERS_AIM); },
  "game-blocker-hint": async (nav) => { save.sample(level(31, { coins: 1210, chestEggs: 6 })); await play(nav, 31); },
  "complete": async (nav) => { save.sample(MID); await play(nav, 12); game.thin(0, 26); game.end("win"); await later(() => popups.open("complete"), 50); },
  "complete-doubled": async (nav) => { save.sample(MID); await play(nav, 12); game.thin(0, 26); game.end("win"); await later(() => { save.addCoins(game.coinsWon); popups.open("complete", { doubled: true }); }, 50); },
  "continue": async (nav) => { save.sample(MID); await play(nav, 12); game.thin(0.6, 0); game.rescued = 1; game.end("lose"); await later(() => popups.open("continue"), 50); },
  "failed": async (nav) => { save.sample(MID); await play(nav, 12); game.thin(0.4, 0); game.end("lose"); await later(() => { failLevel("lose"); popups.open("failed"); }, 50); },
  "leave": async (nav) => { save.sample(MID); await play(nav, 12); game.thin(0.4, 22); popups.open("leave"); },
  "exit": async (nav) => { save.sample(MID); await play(nav, 12); game.thin(0.4, 22); popups.open("exit"); },
  "buy": async (nav) => { save.sample(level(15, { owned: { mega: 0 } })); await play(nav, 15); popups.open("buy", { powerup: "mega" }); },
  "buy-short": async (nav) => { save.sample(level(15, { coins: 40, owned: { mega: 0 } })); await play(nav, 15); popups.open("buy", { powerup: "mega" }); },
  "buy-no-videos": async (nav) => { save.sample(level(15, { coins: 40, owned: { mega: 0 } })); await play(nav, 15); game.powerupAds = 2; popups.open("buy", { powerup: "mega" }); },
  "chest-locked": (nav) => { home(nav, FIRST); popups.open("chest-info"); },
  "chest-info": (nav) => { home(nav, MID); popups.open("chest-info"); },
  "chest-opening": (nav) => { home(nav, MID); save.setChest(25); popups.open("chest-open", { stage: "closed" }); },
  "chest-open": (nav) => { home(nav, MID); save.setChest(25); popups.open("chest-open", { stage: "open" }); },
  "chest-doubled": (nav) => { home(nav, MID); save.setChest(25); popups.open("chest-open", { stage: "doubled" }); },
  "rate": (nav) => { home(nav, level(9, { coins: 860, chestEggs: 9 })); popups.open("rate", { level: 8 }); },
  "debug": (nav) => { home(nav, MID); popups.open("debug"); },
  "shop": (nav) => shop(nav),
  "shop-coins": async (nav) => { shop(nav); await later(() => { document.getElementById("shop-coin-packs-title")?.scrollIntoView({ block: "start" }); }, 300); },
};

export async function showFrame(id, nav) {
  const f = SETUPS[id];
  if (!f) { console.warn("No frame " + id); return; }
  await f(nav);
}
