/* Every popup (design document, "Popups", as the Figma design arranges them): You won!, You failed! (with or without a continue),
   Pause, Exit?, a powerup, the Egg Chest (info, and the opening), Rate us, Settings and its legal pages, and the debug
   panel. Rules: one yellow (primary) button, the free and safest choice; a rewarded-ad button carries the AD tag; a choice that loses
   progress asks first. Figma: the Popup component (Kind=Panel | Plain), its frames named "Popup - ...". */
import { html, useState, useEffect } from "../../vendor/htm-preact.js";
import { useStore } from "../core/store.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { popups } from "../core/popups.js";
import { ads } from "../core/ads.js";
import { track, events, analytics } from "../core/analytics.js";
import { sound } from "../core/sound.js";
import { build } from "../build-info.js";
import { FRAMES } from "../frames.js";
import { game, failLevel } from "../game/engine.js";
import { LEVELS } from "../game/levels.js";
import { Popup, Reward } from "../ui/popup.js";
import { Button, Toggle, Icon, Divider, Badge } from "../ui/kit.js";
import { Dragon, Coin, Chest, PowerupIcon, Egg, Star, Confetti } from "../ui/art.js";
import { POWERUPS } from "./game.js";
import { flyCoins, flyEggs } from "../ui/fly.js";
import { tick, still, reducedMotion } from "../core/platform.js";
import { ChestBar } from "./home.js";

let nav = null;   // main.js gives the popups the navigation
export const setPopupNav = (n) => { nav = n; };
const close = () => popups.close();
const inLevel = () => nav?.route?.pattern === "/play/:n";
const returnToMap = () => {
  if (inLevel()) nav.back();
  else if (nav.path !== "/") nav.replace("/");
};
/** a popup's way on: it closes, the interstitial at this placement shows (where remote config turns it on; none: no ad), then next */
const onward = async (placement, next) => {
  popups.close();
  if (placement) await ads.interstitial(placement);
  next();
};

// ---- You won!: the dragon cheers over the ribbon (it pops up from behind it as the popup opens, then floats there: popups.css); the eggs and the coins won; x2 coins (ad), then Continue: back to the map,
//      where the win plays out and the next level opens (PLAY starts it). As it opens the level's eggs fly off the Egg rescue bar into
//      the egg, and after the x2 coins ad the second lot of coins flies from the button into the coin, each amount counting up as they
//      land ----
const EGGS_AT = 520;   // ms after You won! opens, once it has popped in, that its eggs fly in
function LevelComplete() {
  useStore(game); useStore(save);
  const [doubled, setDoubled] = useState(!!popups.data.doubled);   // a frame can open it doubled
  const [coins, setCoins] = useState(game.coinsWon * (doubled ? 2 : 1)), [landed, setLanded] = useState(0);
  const won = game.eggsWon, [eggLanded, setEggLanded] = useState(0);
  const n = game.level.n;
  const final = n === LEVELS.length;
  const showDouble = config.get().simulateServices && config.get().doubleCoins && !doubled;
  // as it opens, the eggs the level gave lift off the Egg rescue bar behind it and fly into its egg, which counts up as they land
  useEffect(() => {
    if (!won || still || reducedMotion()) return;
    let stop = () => {};
    const timer = setTimeout(() => {
      const slots = [0, 1, 2].filter((i) => game.inReach(i)).map((i) => document.querySelectorAll(".egg-bar .bar-egg")[i]);
      stop = flyEggs({ from: (i) => slots[i] || document.querySelector(".egg-bar"), to: document.querySelector(".popup.won .eggs-won .reward-icon"), n: won, stagger: 140, end: 1.6, onLand: (i) => {
        setEggLanded((l) => l + 1); sound.pop(2 + i * 2); tick(8, save.settings.vibrate);
      } });
    }, EGGS_AT);
    return () => { clearTimeout(timer); stop(); };
  }, []);
  // after the popup: the interstitial (not after an ad), then Rate us at its levels, then the map
  const leave = () => onward(!doubled && "afterWin", () => {
    if (save.shouldAskRate(n)) popups.open("rate", { level: n }); else returnToMap();
  });
  const double = async (e) => {
    const from = e.currentTarget.getBoundingClientRect(), won = game.coinsWon;
    if (await ads.rewarded("double_coins")) {
      save.addCoins(won); setDoubled(true); sound.win();
      track("resource_source", { resource: "coins", amount: won, source: "double" });
      const k = Math.max(4, Math.min(10, Math.round(won / 4)));
      flyCoins({ from, to: document.querySelector(".popup.won .coins-won .reward-icon"), n: k, onLand: (i) => {
        setCoins(won + Math.round((won * (i + 1)) / k)); setLanded((l) => l + 1); sound.coin(i); tick(8, save.settings.vibrate);
      } });
    }
  };
  return html`<${Popup} title=${final ? "All clear!" : "You won!"} sub=${"Level " + n} ribbon plain cls="won" onClose=${leave}
      top=${html`<${Confetti} /><span class="won-hero"><${Dragon} mood="happy" /></span>`}>
    <div class="rewards">
      <${Reward} icon=${html`<${Egg} tint="r" />`} amount=${"+" + won} cls=${"eggs-won" + (eggLanded ? " land-" + (eggLanded % 2) : "")} />
      <${Reward} icon=${html`<${Coin} />`} amount=${"+" + coins} cls=${"coins-won" + (landed ? " land-" + (landed % 2) : "")} />
    </div>
    <div class="popup-actions">
      ${showDouble && html`<${Button} kind="primary" ad onClick=${double}>x2 coins</${Button}>`}
      <${Button} kind=${showDouble ? "secondary" : "primary"} size=${showDouble ? "small" : "large"} onClick=${leave}>${final ? "Map" : "Continue"}</${Button}>
    </div>
  </${Popup}>`;
}

/** You failed!: the sad dragon; the buttons below are the popup's own */
function Failed({ text, children }) {
  return html`<${Popup} title="Out of shots" plain cls="lost">
    <div class="lost-art">
      <${Dragon} mood="sad" />
    </div>
    <p class="lost-text t-extrabold-20 outlined">${text}</p>
    <div class="popup-actions">${children}</div>
  </${Popup}>`;
}

// ---- You failed! with a continue: out of bubbles; +5 by ad (the yellow one) or for coins; Home or Restart give up ----
function Continue() {
  useStore(save);
  const cfg = config.get(), price = cfg.continuePrice[Math.min(game.continues, cfg.continuePrice.length - 1)], k = cfg.continueBubbles;
  const giveUp = (then) => {
    track("level_failed_action", { level: game.level.n, choice: "give_up" }); failLevel("lose");
    onward("afterFail", then === "home" ? returnToMap : game.restart);
  };
  const byAd = async () => { if (await ads.rewarded("continue")) { track("level_failed_action", { level: game.level.n, choice: "ad" }); game.addShots(k, "continue"); } };
  const byCoins = () => {
    if (!save.spend(price)) return;
    track("level_failed_action", { level: game.level.n, choice: "coins" }); track("resource_sink", { resource: "coins", amount: price, sink: "continue" });
    game.addShots(k, "continue");
  };
  return html`<${Failed} text=${`Keep playing with ${k} more shots?`}>
    ${cfg.simulateServices && html`<${Button} kind="primary" ad wide onClick=${byAd} label=${`Continue: ${k} more bubbles for an ad`}
      lead=${html`<span class="more-lead"><${PowerupIcon} kind="plus10" /><b class="t-bold-20 outlined">+${k}</b></span>`}>Continue</${Button}>`}
    <${Button} kind=${cfg.simulateServices ? "secondary" : "primary"} size=${cfg.simulateServices ? "small" : "large"} disabled=${save.coins < price} onClick=${byCoins} label=${`Continue: ${k} more bubbles for ${price} coins`}
      lead=${html`<${Coin} />`}>${price}</${Button}>
    <div class="action-row">
      <${Button} kind="secondary" size="small" icon="home" label="Give up and go to the journey map" onClick=${() => giveUp("home")} />
      <${Button} kind="secondary" size="small" onClick=${() => giveUp("restart")}>Restart</${Button}>
    </div>
  </${Failed}>`;
}

// ---- You failed!, no continue left (the level has ended: game/engine.js): Restart (free, no lives) or the journey map ----
function LevelFailed() {
  const again = () => onward("afterFail", game.restart);
  const home = () => onward("afterFail", returnToMap);
  return html`<${Failed} text="Try a bank shot to reach the bubbles at the top.">
    <${Button} kind="primary" wide icon="restart" onClick=${again}>Restart</${Button}>
    <${Button} kind="secondary" size="small" icon="home" onClick=${home}>Home</${Button}>
  </${Failed}>`;
}

/** Sound, music, vibration (and shapes on bubbles in Settings): the toggles of Pause and Settings */
function Toggles({ shapes }) {
  useStore(save);
  const s = save.settings, set = (name) => (on) => { save.set({ [name]: on }); sound.tap(); };
  return html`<div class="toggles">
    <${Toggle} icon="sound" label="Sound" on=${s.sound} onChange=${set("sound")} />
    <${Toggle} icon="music" label="Music" on=${s.music} onChange=${set("music")} />
    <${Toggle} icon="vibrate" label="Vibration" on=${s.vibrate} onChange=${set("vibrate")} />
    ${shapes && html`<${Toggle} icon="shapes" label="Shapes on bubbles" on=${s.shapes} onChange=${set("shapes")} />`}
  </div>`;
}
/** the version and build at a popup's foot; in Settings it is the way to the debug panel (tap it 5 times), elsewhere only words */
const Version = ({ onClick, taps = 0 }) => {
  const text = "0.1 · " + build.id + (taps ? " · " + (5 - taps) : "");
  return onClick ? html`<button class="version t-bold-14" onClick=${onClick}>${text}</button>` : html`<p class="version t-bold-14">${text}</p>`;
};

// ---- Pause: the toggles, Restart, Home (asks first: Exit?); X keeps playing ----
function Pause() {
  const restart = () => { sound.tap(); failLevel("quit"); close(); game.restart(); };
  return html`<${Popup} title="Pause" onClose=${close}>
    <${Toggles} shapes />
    <${Divider} />
    <div class="popup-actions roomy">
      <${Button} onClick=${close}>Resume</${Button}>
      <${Button} kind="secondary" icon="restart" wide onClick=${restart}>Restart</${Button}>
      <${Button} kind="secondary" icon="home" wide onClick=${() => { sound.tap(); popups.open("exit"); }}>Home</${Button}>
    </div>
  </${Popup}>`;
}

// ---- Exit?: leaving counts as failed; Cancel is the yellow one ----
function Exit() {
  const leave = () => { failLevel("quit"); onward("afterLeave", returnToMap); };
  return html`<${Popup} title="Exit?" onClose=${close} top=${html`<${Dragon} mood="wondering" />`} cls="has-top">
    <p class="popup-text t-bold-20">Are you sure you want to leave the game?</p>
    <div class="popup-actions">
      <${Button} kind="primary" onClick=${close}>Cancel</${Button}>
      <${Button} kind="secondary" size="small" onClick=${leave}>Leave game</${Button}>
    </div>
  </${Popup}>`;
}

// ---- a powerup with none left: buy one for coins (the yellow one), or, short of coins, one for a video (so many a level) ----
function BuyPowerup() {
  useStore(save);
  const id = popups.data.powerup || "fire", p = POWERUPS.find((x) => x.id === id), price = config.get().powerups[id].price;
  const buy = () => {
    if (!save.spend(price)) return;
    save.give(id); track("resource_sink", { resource: "coins", amount: price, sink: "powerup_" + id }); track("resource_source", { resource: id, amount: 1, source: "buy" });
    sound.tap(); close();
  };
  const byAd = async () => {
    if (game.powerupAdsLeft <= 0 || !(await ads.rewarded("powerup"))) return;
    game.powerupAds++; save.give(id); track("resource_source", { resource: id, amount: 1, source: "ad" }); close();
  };
  const short = save.coins < price, videos = config.get().simulateServices ? game.powerupAdsLeft : 0;
  return html`<${Popup} title=${p.name} onClose=${close} top=${html`<${Dragon} mood="idle" />`} cls="has-top">
    <${Reward} icon=${html`<${PowerupIcon} kind=${id} />`} amount="+1" cls="big" />
    <p class="popup-text t-bold-20">${p.hint}</p>
    <div class="popup-actions">
      <${Button} kind="primary" disabled=${short} onClick=${buy} label=${`Buy ${p.name} for ${price} coins`} lead=${html`<${Coin} />`}>${price}</${Button}>
      ${short && videos > 0 && html`<${Button} kind="secondary" size="small" ad onClick=${byAd}>Get 1 free</${Button}>
        <p class="popup-note t-bold-14">${videos} free ${videos === 1 ? "video" : "videos"} left this level</p>`}
      ${short && videos <= 0 && html`<p class="popup-note t-bold-14">Earn ${price - save.coins} more coins by clearing levels.</p>`}
    </div>
  </${Popup}>`;
}

// ---- Egg Chest: the bar and how it fills (tap the bar on the map); locked until chestUnlock, with the lock a locked powerup has ----
function ChestInfo() {
  useStore(save);
  const { chestUnlock } = config.get();
  return html`<${Popup} title="Egg Chest" onClose=${close}>
    <span class="chest-hero-wrap"><${Chest} cls="chest-hero" />${!save.chestOpen && html`<${Badge} cls="chest-lock"><${Icon} name="lock" /></${Badge}>`}</span>
    ${save.chestOpen
      ? html`<div class="cb-wrap"><${ChestBar} /></div><p class="popup-text t-bold-20">Collect eggs by winning levels to open this chest!</p>`
      : html`<p class="popup-text t-bold-20">Unlocks after level ${chestUnlock}. Then every egg you rescue goes into it!</p>`}
  </${Popup}>`;
}

// ---- the Egg Chest opening: Stage=Closed (tap it) | Open (the rewards; Double by ad, or Continue) | Doubled ----
function ChestOpen() {
  const r = config.get().chestRewards;
  const [stage, setStage] = useState(popups.data.stage || "closed");
  const open = () => { sound.win(); setStage("open"); };
  const claim = (times) => {
    if (!save.claimChest(times)) { close(); return; }
    track("star_chest", { action: "open", double: times === 2 });
    for (const [resource, amount] of [["coins", r.coins], ["fire", r.fire], ["rainbow", r.rainbow]]) track("resource_source", { resource, amount: amount * times, source: "chest" });
    close();
  };
  const double = async () => { if (await ads.rewarded("double_all")) { sound.win(); setStage("doubled"); } };
  useEffect(() => { if (stage === "doubled" && !popups.data.stage) { const t = setTimeout(() => claim(2), 1400); return () => clearTimeout(t); } }, [stage]);
  const twice = stage === "doubled";
  const items = [
    { icon: html`<${PowerupIcon} kind="rainbow" />`, k: r.rainbow },
    { icon: html`<${PowerupIcon} kind="fire" />`, k: r.fire },
    { icon: html`<${Coin} />`, k: r.coins },
  ];
  return html`<${Popup} label="Egg Chest" plain cls=${"chest-seq " + stage} top=${stage === "closed" && html`<${Confetti} />`}>
    ${stage === "closed"
      ? html`<button class="chest-tap" onClick=${open} aria-label="Open the Egg Chest"><${Chest} cls="chest-hero" /><span class="t-extrabold-20 outlined">Tap to open!</span></button>`
      : html`
        <div class="fan">${items.map((it, i) => html`<div class=${"fan-item f" + i}>
          ${it.icon}${twice ? html`<b class="t-extrabold-24 outlined">+${it.k}</b><b class="t-extrabold-24 doubled">+${it.k}</b>` : html`<${Badge} round cls="fan-badge">${it.k}</${Badge}>`}
        </div>`)}</div>
        <${Chest} open cls="chest-hero" />
        <div class="popup-actions">
          ${config.get().simulateServices && !twice && html`<${Button} kind="primary" ad onClick=${double}>Double</${Button}>`}
          <${Button} kind=${config.get().simulateServices ? "secondary" : "primary"} size=${config.get().simulateServices ? "small" : "large"} onClick=${() => claim(twice ? 2 : 1)}>Collect</${Button}>
        </div>`}
  </${Popup}>`;
}

// ---- Rate us: after a win at set levels ----
function RateUs() {
  const n = popups.data.level;
  const answer = (rated) => {
    save.askedRate(n, rated); track("rate_us", { level: n, choice: rated ? "rate" : "no" }); popups.close();
    returnToMap();
  };
  return html`<${Popup} title="Are you enjoying the game?" small onClose=${() => answer(false)} top=${html`<${Dragon} mood="happy" />`} cls="has-top">
    <div class="stars" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => html`<${Star} key=${i} />`)}</div>
    <div class="popup-actions">
      <${Button} kind="primary" onClick=${() => answer(true)}>Rate us</${Button}>
      <button class="text-btn t-extrabold-24 outlined" onClick=${() => answer(false)}>No thanks</button>
    </div>
  </${Popup}>`;
}

// ---- Settings: the toggles, the legal pages, and the version (tap it 5 times for the debug panel) ----
function Settings() {
  const [taps, setTaps] = useState(0);
  const tapVersion = () => { const t = taps + 1; setTaps(t); if (t >= 5) { setTaps(0); popups.open("debug"); } };
  const legal = (kind) => {
    sound.tap();
    const url = config.get().legal[kind];
    if (url) window.open(url, "_blank", "noopener"); else popups.open("legal", { kind });
  };
  return html`<${Popup} title="Settings" onClose=${close}>
    <${Toggles} shapes />
    <${Divider} />
    <div class="popup-actions legal">
      <${Button} kind="primary" size="long" onClick=${() => legal("rules")}>How to play</${Button}>
      <${Button} kind="secondary" size="long" onClick=${() => legal("storage")}>Saved progress</${Button}>
      ${Object.keys(config.get().legal).filter((key) => config.get().legal[key]).map((key) =>
        html`<${Button} kind="secondary" size="long" onClick=${() => legal(key)}>${LEGAL[key].title}</${Button}>`)}
    </div>
    <${Version} onClick=${tapVersion} taps=${taps} />
  </${Popup}>`;
}

// Locally available help. Legal links appear only when the publisher supplies a URL.
const LEGAL = {
  terms: { title: "Terms and conditions" },
  privacy: { title: "Privacy policy" },
  consent: { title: "Consent form" },
  rules: { title: "How to play", text: [
    "Drag to aim and release to shoot. Drag back down to cancel. Tap Swap to switch colours for free.",
    "Match 3 or more of one colour. Aim off the walls to cut groups loose from above.",
    "Use the arrow keys to aim, Space to shoot and S to swap. Hold Shift for fine aim.",
    "Hit chains twice with their colour. Drop rocks by clearing their supports.",
    "Clear the board for one egg. Save shots to earn up to three. Extra shots don’t count towards eggs.",
  ] },
  storage: { title: "Saved progress", text: [
    "This browser saves your levels, coins, boosters and settings on this device.",
    "Clearing site data removes your progress. Private browsing can erase it when you close the window.",
  ] },
};
function Legal() {
  const page = LEGAL[popups.data.kind];
  const back = () => popups.open("settings");
  return html`<${Popup} title=${page.title} small onClose=${back}>
    ${page.text.map((line) => html`<p class="popup-text t-extrabold-16">${line}</p>`)}
    <div class="popup-actions"><${Button} kind="primary" onClick=${back}>OK</${Button}></div>
  </${Popup}>`;
}

// ---- Debug panel (QA builds): set level, win, lose, bubbles left, coins and powerups, eggs and the chest, the music, the shop, frames, the event log ----
function Debug() {
  useStore(save); useStore(analytics); useStore(config);
  const inGame = inLevel() && game.level;
  const [lvl, setLvl] = useState(save.level);
  const cfg = config.get(), m = cfg.music, tune = (patch) => config.set({ music: { ...m, ...patch } });
  const B = ({ onClick, children }) => html`<button class="dbg-b t-bold-14" onClick=${onClick}>${children}</button>`;
  return html`<${Popup} title="Debug" cls="debug" onClose=${close}>
    <div class="dbg-scroll">
      <section><h3 class="t-bold-11">Level</h3><div class="dbg-row">
        <label class="dbg-num"><input class="t-bold-14" type="number" min="1" max=${LEVELS.length} value=${lvl} onInput=${(e) => setLvl(+e.target.value)} /></label>
        <${B} onClick=${() => { save.sample({ level: lvl, coins: save.coins }); close(); returnToMap(); }}>Set level</${B}>
        <${B} onClick=${() => { close(); nav.replace("/play/" + lvl); }}>Play it</${B}>
        ${inGame && html`<${B} onClick=${() => { close(); game.end("win"); }}>Win level</${B}><${B} onClick=${() => { close(); game.end("lose"); }}>Lose level</${B}>
          <${B} onClick=${() => { close(); game.setShots(5); }}>5 bubbles left</${B}><${B} onClick=${() => { close(); game.setShots(1); }}>1 left</${B}>`}
      </div></section>
      <section><h3 class="t-bold-11">Coins & powerups</h3><div class="dbg-row">
        <${B} onClick=${() => save.addCoins(500)}>+500 coins</${B}>
        <${B} onClick=${() => POWERUPS.forEach((p) => save.give(p.id, 3))}>+3 each powerup</${B}>
      </div></section>
      <section><h3 class="t-bold-11">Eggs & Egg Chest</h3><div class="dbg-row">
        <${B} onClick=${() => save.setChest(save.chest.eggs + 5)}>+5 eggs</${B}>
        <${B} onClick=${() => save.setChest(cfg.chestEggs)}>Fill the chest</${B}>
        <${B} onClick=${() => save.setChest(save.chest.eggs, 60e3)}>Chest ends in 1 min</${B}>
      </div>
      <p class="dbg-note t-bold-11">Egg thresholds: ${cfg.eggThresholds.map((x) => Math.round(x * 100) + "%").join(" / ")} of shots left · rescue at ${cfg.eggRescue.map((x) => Math.round(x * 100) + "%").join(" / ")} cleared${inGame ? ` · now ${Math.round(game.own / game.level.shots * 100)}% left, ${Math.round(game.cleared * 100)}% cleared` : ""}</p></section>
      <section><h3 class="t-bold-11">Config preset</h3><div class="dbg-row">
        <${B} onClick=${() => config.reset()}>Defaults</${B}>
        <${B} onClick=${() => config.set({ eggThresholds: [0.1, 0.3, 0.5] })}>Easy eggs</${B}>
        <${B} onClick=${() => config.set({ interstitials: { afterWin: false, afterFail: false, afterLeave: false } })}>No interstitials</${B}>
        <${B} onClick=${() => config.set({ aimBounces: 3 })}>Long aim line</${B}>
      </div></section>
      <section><h3 class="t-bold-11">Music</h3><div class="dbg-row">
        <${B} onClick=${() => tune({ volume: Math.max(0, +(m.volume - 0.1).toFixed(2)) })}>Quieter</${B}>
        <${B} onClick=${() => tune({ volume: Math.min(1, +(m.volume + 0.1).toFixed(2)) })}>Louder</${B}>
        <${B} onClick=${() => tune({ homeBpm: m.homeBpm - 6, gameBpm: m.gameBpm - 6 })}>Slower</${B}>
        <${B} onClick=${() => tune({ homeBpm: m.homeBpm + 6, gameBpm: m.gameBpm + 6 })}>Faster</${B}>
      </div>
      <p class="dbg-note t-bold-11">Volume ${Math.round(m.volume * 100)}% (${Math.round(m.duck * 100)}% of it under a popup, like this one) · map ${m.homeBpm} bpm, level ${m.gameBpm} bpm</p></section>
      <section><h3 class="t-bold-11">Shop</h3><div class="dbg-row">
        <${B} onClick=${() => { close(); if (inLevel()) return; nav.go("/shop"); }}>Open the shop</${B}>
      </div></section>
      <section><h3 class="t-bold-11">Frames (for Figma)</h3><div class="dbg-row">
        ${FRAMES.map((f) => html`<${B} onClick=${() => { close(); location.search = "?frame=" + f.id; }}>${f.name}</${B}>`)}
      </div></section>
      <section><h3 class="t-bold-11">Analytics (last ${events.length})</h3>
        <ol class="dbg-log t-bold-11">${events.slice(0, 12).map((e) => html`<li><code>${e.at}</code> <b>${e.name}</b> ${JSON.stringify(e.params)}</li>`)}</ol></section>
      <section><div class="dbg-row"><${B} onClick=${() => { save.reset(); location.reload(); }}>Start over</${B}></div></section>
    </div>
  </${Popup}>`;
}

/** the popups by name, and what a tap on the scrim or Escape does (nothing, where a choice has to be made) */
export const POPUPS = {
  complete: { view: LevelComplete },
  continue: { view: Continue },
  failed: { view: LevelFailed },
  leave: { view: Pause, dismiss: close },
  exit: { view: Exit, dismiss: close },
  buy: { view: BuyPowerup, dismiss: close },
  "chest-info": { view: ChestInfo, dismiss: close },
  "chest-open": { view: ChestOpen },
  rate: { view: RateUs },
  settings: { view: Settings, dismiss: close },
  legal: { view: Legal, dismiss: () => popups.open("settings") },
  debug: { view: Debug, dismiss: close },
};
