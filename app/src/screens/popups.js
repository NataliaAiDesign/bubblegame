/* Every popup (design document, "Popups"): Level complete, Continue?, Level failed, Leave level?, Buy powerup, Egg Chest (info and open),
   Rate us, Settings, and the debug panel. Rules: the Close (X) is always shown; the main button is the free, safest choice; a
   rewarded-ad button carries the AD tag. Figma: one `Popup` component (ribbon title, card, Close), its frames named "Popup - ...". */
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
import { Popup, PopupArt } from "../ui/popup.js";
import { Button, Toggle, Icon, EggRow } from "../ui/kit.js";
import { Dragon, Coin, Chest, PowerupIcon, Egg, Sparkles } from "../ui/art.js";
import { POWERUPS } from "./game.js";
import { timeLeft } from "./home.js";

let nav = null;   // main.js gives the popups the navigation
export const setPopupNav = (n) => { nav = n; };
const close = () => popups.close();
const returnToMap = () => {
  if (nav.route?.pattern === "/map/play/:n") nav.back();
  else if (nav.path !== "/map") nav.replace("/map");
};
const CoinAmount = ({ n, cls = "" }) => html`<span class=${"coin-amount " + cls}><${Coin} /><b class="t-black-24">${n}</b></span>`;

// ---- Level complete: 0-3 eggs by shots left; +20 coins; Double coins (ad) or Back to map ----
function LevelComplete() {
  useStore(game);
  const [doubled, setDoubled] = useState(false);
  const own = game.own, start = game.level.shots;
  const next = async (wasDoubled) => {
    popups.close();
    if (!wasDoubled) await ads.interstitial("afterWin");
    if (save.shouldAskRate(game.level.n)) { popups.open("rate", { level: game.level.n }); return; }
    returnToMap();
  };
  const double = async () => {
    if (await ads.rewarded("double_coins")) {
      save.addCoins(game.coinsWon); setDoubled(true);
      track("resource_source", { resource: "coins", amount: game.coinsWon, source: "double" });
      setTimeout(() => next(true), 900);
    }
  };
  return html`<${Popup} title="Level complete!" tone="win" onClose=${() => next(doubled)} rays>
    <${PopupArt}>
      <${Sparkles} n=${5} cls="pop-sparkles" />
      <${EggRow} count=${game.eggsWon} size="l" />
    </${PopupArt}>
    <div>
      <p class="lead t-extrabold-20">${game.eggsWon} ${game.eggsWon === 1 ? "egg" : "eggs"} rescued</p>
      <p class="body t-bold-14">${own} of ${start} shots left</p>
    </div>
    <div class="reward-row"><${CoinAmount} n=${"+" + game.coinsWon * (doubled ? 2 : 1)} cls=${doubled ? "bump" : ""} /></div>
    <div class="popup-actions">
      ${config.get().doubleCoins && !doubled && html`<${Button} kind="ad" ad wide onClick=${double}>Double coins ×2</${Button}>`}
      <${Button} kind="primary" wide onClick=${() => next(doubled)}>Back to map</${Button}>
    </div>
  </${Popup}>`;
}

// ---- Continue?: out of bubbles; +5 by ad or for coins; X -> Level failed ----
function Continue() {
  useStore(save);
  const cfg = config.get(), price = cfg.continuePrice[Math.min(game.continues, cfg.continuePrice.length - 1)], k = cfg.continueBubbles;
  const giveUp = () => { track("level_failed_action", { level: game.level.n, choice: "give_up" }); failLevel("lose"); popups.open("failed"); };
  const byAd = async () => { if (await ads.rewarded("continue")) { track("level_failed_action", { level: game.level.n, choice: "ad" }); game.addShots(k, "continue"); } };
  const byCoins = () => {
    if (!save.spend(price)) return;
    track("level_failed_action", { level: game.level.n, choice: "coins" }); track("resource_sink", { resource: "coins", amount: price, sink: "continue" });
    game.addShots(k, "continue");
  };
  return html`<${Popup} title="Continue?" tone="warn" onClose=${giveUp}>
    <${PopupArt}><${Dragon} mood="sad" /></${PopupArt}>
    <p class="lead t-extrabold-20">Out of bubbles!</p>
    <p class="body t-bold-14">Get ${k} more and keep this board${game.rescued ? ` and the ${game.rescued} egg${game.rescued > 1 ? "s" : ""} in the eyrie` : ""}.</p>
    <div class="popup-actions">
      <${Button} kind="ad" ad wide onClick=${byAd}>+${k} bubbles</${Button}>
      <${Button} kind="gold" wide disabled=${save.coins < price} onClick=${byCoins}><span class="price"><${Coin} />${price}</span> +${k} bubbles</${Button}>
    </div>
  </${Popup}>`;
}

// ---- Level failed: eggs from this try are lost; Try again (free) or Home ----
function LevelFailed() {
  const again = async () => { popups.close(); await ads.interstitial("afterFail"); game.restart(); };
  const home = async () => { popups.close(); await ads.interstitial("afterFail"); returnToMap(); };
  return html`<${Popup} title="Level failed" tone="lose" onClose=${home}>
    <${PopupArt}><${Dragon} mood="sad" /></${PopupArt}>
    <p class="lead t-extrabold-20">Level ${game.level.n}</p>
    <p class="body t-bold-14">The eggs from this try are lost. Try again: no lives needed.</p>
    <div class="popup-actions">
      <${Button} kind="primary" icon="restart" wide onClick=${again}>Try again</${Button}>
      <${Button} kind="secondary" icon="home" wide onClick=${home}>Journey map</${Button}>
    </div>
  </${Popup}>`;
}

// ---- Leave level?: from Pause; leaving counts as failed; Keep playing is the main button ----
function LeaveLevel() {
  useStore(save);
  const leave = async () => { failLevel("quit"); popups.close(); await ads.interstitial("afterLeave"); returnToMap(); };
  const s = save.settings;
  return html`<${Popup} title="Paused" onClose=${close}>
    <p class="lead t-extrabold-20">Level ${game.level.n}</p>
    <p class="body t-bold-14">${game.rescued ? "If you leave, any eggs rescued in this level will be lost." : "If you leave, you’ll start this level over when you return."}</p>
    <div class="quick-toggles">
      <button class=${"qt" + (s.sound ? " on" : "")} aria-pressed=${s.sound} onClick=${() => save.set({ sound: !s.sound })}><${Icon} name="sound" /><span class="t-bold-11">Sound</span></button>
      <button class=${"qt" + (s.music ? " on" : "")} aria-pressed=${s.music} onClick=${() => save.set({ music: !s.music })}><${Icon} name="music" /><span class="t-bold-11">Music</span></button>
      <button class=${"qt" + (s.vibrate ? " on" : "")} aria-pressed=${s.vibrate} onClick=${() => save.set({ vibrate: !s.vibrate })}><${Icon} name="vibrate" /><span class="t-bold-11">Vibration</span></button>
    </div>
    <div class="popup-actions">
      <${Button} kind="primary" icon="play" wide onClick=${close}>Keep playing</${Button}>
      <${Button} kind="danger" size="small" wide onClick=${leave}>Leave level</${Button}>
    </div>
  </${Popup}>`;
}

// ---- Buy powerup: for coins, or +1 for an ad when short ----
function BuyPowerup() {
  useStore(save);
  const id = popups.data.powerup || "fire", p = POWERUPS.find((x) => x.id === id), price = config.get().powerups[id].price;
  const buy = () => {
    if (!save.spend(price)) return;
    save.give(id); track("resource_sink", { resource: "coins", amount: price, sink: "powerup_" + id }); track("resource_source", { resource: id, amount: 1, source: "buy" });
    sound.tap(); close();
  };
  const byAd = async () => { if (await ads.rewarded("powerup")) { save.give(id); track("resource_source", { resource: id, amount: 1, source: "ad" }); close(); } };
  const short = save.coins < price;
  return html`<${Popup} title=${p.name} onClose=${close}>
    <${PopupArt} kind="powerup"><${PowerupIcon} kind=${id} /><${Sparkles} n=${4} /></${PopupArt}>
    <p class="body t-bold-14">${p.hint}</p>
    <p class="have t-bold-14">You have <${Coin} /> <b>${save.coins}</b></p>
    <div class="popup-actions">
      <${Button} kind="gold" wide disabled=${short} onClick=${buy}><span class="price"><${Coin} />${price}</span> Buy 1</${Button}>
      ${short && html`<${Button} kind="ad" ad wide onClick=${byAd}>Get 1 free</${Button}>`}
    </div>
  </${Popup}>`;
}

// ---- Egg Chest: info (tap the bar), and open (at 25 eggs) ----
function ChestInfo() {
  useStore(save);
  const c = save.chest, { chestEggs: need, chestRewards: r, chestUnlock } = config.get();
  return html`<${Popup} title="Egg Chest" onClose=${close}>
    <${PopupArt}><${Chest} /></${PopupArt}>
    ${save.chestOpen ? html`
      <p class="body t-bold-14">Every egg you rescue goes into the chest. At ${need} eggs it opens!</p>
      <span class="bar big"><i style=${`width:${Math.min(100, (c.eggs / need) * 100)}%`}></i><b class="t-extrabold-16 outlined-soft">${c.eggs}/${need}</b></span>
      <p class="body t-bold-14 time">Ends in ${timeLeft(c.endsAt - Date.now())}</p>
      <ul class="rewards">
        <li><${Coin} /><b class="t-extrabold-16">${r.coins}</b></li>
        <li><${PowerupIcon} kind="fire" /><b class="t-extrabold-16">×${r.fire}</b></li>
        <li><${PowerupIcon} kind="rainbow" /><b class="t-extrabold-16">×${r.rainbow}</b></li>
      </ul>
    ` : html`<p class="lead t-extrabold-20">Unlocks after level ${chestUnlock}</p>`}
    <div class="popup-actions"><${Button} kind="primary" wide onClick=${close}>Got it</${Button}></div>
  </${Popup}>`;
}
function ChestOpen() {
  const r = config.get().chestRewards;
  const claim = async (times) => {
    if (times === 2 && !(await ads.rewarded("double_all"))) return;
    save.claimChest(times); track("star_chest", { action: "open", double: times === 2 }); sound.win(); close();
  };
  return html`<${Popup} title="Egg Chest!" tone="win" onClose=${() => claim(1)} rays>
    <${PopupArt} kind="big"><${Sparkles} n=${5} cls="pop-sparkles" /><${Chest} open cls="pop-in" /></${PopupArt}>
    <ul class="rewards big">
      <li><${Coin} /><b class="t-black-24">${r.coins}</b></li>
      <li><${PowerupIcon} kind="fire" /><b class="t-black-24">×${r.fire}</b></li>
      <li><${PowerupIcon} kind="rainbow" /><b class="t-black-24">×${r.rainbow}</b></li>
    </ul>
    <div class="popup-actions">
      <${Button} kind="ad" ad wide onClick=${() => claim(2)}>Double all ×2</${Button}>
      <${Button} kind="primary" wide onClick=${() => claim(1)}>Claim</${Button}>
    </div>
  </${Popup}>`;
}

// ---- Rate us: after a win at set levels ----
function RateUs() {
  const n = popups.data.level;
  const answer = (rated) => { save.askedRate(n, rated); track("rate_us", { level: n, choice: rated ? "rate" : "no" }); popups.close(); returnToMap(); };
  return html`<${Popup} title="Enjoying Bubble Burst?" compactTitle onClose=${() => answer(false)}>
    <${PopupArt}><${Dragon} mood="happy" /></${PopupArt}>
    <p class="body t-bold-14">Your baby dragon would love a few stars on the store.</p>
    <div class="stars-big" aria-hidden="true">${[0, 1, 2, 3, 4].map(() => html`<${Icon} name="star" fill />`)}</div>
    <div class="popup-actions">
      <${Button} kind="primary" wide onClick=${() => answer(true)}>Rate us</${Button}>
      <${Button} kind="secondary" size="small" wide onClick=${() => answer(false)}>No thanks</${Button}>
    </div>
  </${Popup}>`;
}

// ---- Settings: sound, music, vibration, bubble shapes, and version (tap it 5 times for the debug panel) ----
const SettingsRow = ({ icon, label, name, on }) => html`
  <li><${Icon} name=${icon} /><span class="t-extrabold-16">${label}</span><${Toggle} on=${on} label=${label} onChange=${(value) => save.set({ [name]: value })} /></li>`;

function Settings() {
  useStore(save);
  const s = save.settings;
  const [taps, setTaps] = useState(0);
  const tapVersion = () => { const t = taps + 1; setTaps(t); if (t >= 5) { setTaps(0); popups.open("debug"); } };
  return html`<${Popup} title="Settings" onClose=${close}>
    <ul class="rows">
      <${SettingsRow} icon="sound" label="Sound" name="sound" on=${s.sound} />
      <${SettingsRow} icon="music" label="Music" name="music" on=${s.music} />
      <${SettingsRow} icon="vibrate" label="Vibration" name="vibrate" on=${s.vibrate} />
      <${SettingsRow} icon="shapes" label="Shapes on bubbles" name="shapes" on=${s.shapes} />
    </ul>
    <button class="version t-bold-11" onClick=${tapVersion}>Version 0.1 · build ${build.id}${taps ? " · " + (5 - taps) : ""}</button>
  </${Popup}>`;
}

// ---- Debug panel (QA builds): set level, win, lose, bubbles left, coins and powerups, eggs and the chest, frames, the event log ----
function Debug() {
  useStore(save); useStore(analytics); useStore(config);
  const inGame = nav && nav.route && nav.route.pattern === "/map/play/:n" && game.level;
  const [lvl, setLvl] = useState(save.level);
  const cfg = config.get();
  const B = ({ onClick, children }) => html`<button class="dbg-b" onClick=${onClick}>${children}</button>`;
  return html`<${Popup} title="Debug" tone="debug" onClose=${close}>
    <div class="dbg-scroll">
      <section><h3 class="t-bold-11">Level</h3><div class="dbg-row">
        <label class="dbg-num"><input type="number" min="1" max=${LEVELS.length} value=${lvl} onInput=${(e) => setLvl(+e.target.value)} /></label>
        <${B} onClick=${() => { save.sample({ level: lvl, coins: save.coins }); close(); returnToMap(); }}>Set level</${B}>
        <${B} onClick=${() => { close(); nav.replace("/map/play/" + lvl); }}>Play it</${B}>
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
      <p class="dbg-note">Egg thresholds: ${cfg.eggThresholds.map((x) => Math.round(x * 100) + "%").join(" / ")} of shots left · rescue at ${cfg.eggRescue.map((x) => Math.round(x * 100) + "%").join(" / ")} cleared${inGame ? ` · now ${Math.round(game.own / game.level.shots * 100)}% left, ${Math.round(game.cleared * 100)}% cleared` : ""}</p></section>
      <section><h3 class="t-bold-11">Config preset</h3><div class="dbg-row">
        <${B} onClick=${() => config.reset()}>Defaults</${B}>
        <${B} onClick=${() => config.set({ eggThresholds: [0.1, 0.3, 0.5] })}>Easy eggs</${B}>
        <${B} onClick=${() => config.set({ interstitials: { afterWin: false, afterFail: false, afterLeave: false } })}>No interstitials</${B}>
        <${B} onClick=${() => config.set({ aimBounces: 3 })}>Long aim line</${B}>
      </div></section>
      <section><h3 class="t-bold-11">Frames (for Figma)</h3><div class="dbg-row">
        ${FRAMES.map((f) => html`<${B} onClick=${() => { close(); location.search = "?frame=" + f.id; }}>${f.name}</${B}>`)}
      </div></section>
      <section><h3 class="t-bold-11">Analytics (last ${events.length})</h3>
        <ol class="dbg-log">${events.slice(0, 12).map((e) => html`<li><code>${e.at}</code> <b>${e.name}</b> ${JSON.stringify(e.params)}</li>`)}</ol></section>
      <section><div class="dbg-row"><${B} onClick=${() => { save.reset(); location.reload(); }}>Start over</${B}></div></section>
    </div>
  </${Popup}>`;
}

/** the popups by name, and what a tap on the scrim or Escape does (nothing, where a choice has to be made) */
export const POPUPS = {
  complete: { view: LevelComplete },
  continue: { view: Continue },
  failed: { view: LevelFailed },
  leave: { view: LeaveLevel, dismiss: close },
  buy: { view: BuyPowerup, dismiss: close },
  "chest-info": { view: ChestInfo, dismiss: close },
  "chest-open": { view: ChestOpen },
  rate: { view: RateUs },
  settings: { view: Settings, dismiss: close },
  debug: { view: Debug, dismiss: close },
};
