/* The shop: coins for money (six packs, from a handful to a hoard), boosters for coins, bundles of coins and boosters for money, and a
   few free coins a day for a video. Opened from the coin capsule's plus on the journey map; the back button returns there.

   Three layouts are proposed, from the same goods and the same parts (config.shop.layout, the debug panel switches them):
     feed      one list, sorted from the offers down to the coins, as Royal Match: the one-time Starter pack first, then the free
               video, the bundles, the coin packs as rows, the boosters
     tabs      Offers, Coins and Boosters, each a grid of cards, as Candy Crush and the skins shop of the first design
     showcase  one screen, no scrolling down: the bundles large, one at a time (swipe), then a shelf of coin packs and a shelf of
               boosters, each scrolling sideways
   What is bought lands where it counts: the coins fly from the pack into the coin capsule, which counts up as they land; the
   boosters pop on their card. Figma: the "Shop - ..." frames, built from Shop/Header, Shop/Free coins (Size=Wide | Strip),
   Shop/Bundle (Size=Wide | Hero), Shop/Coin pack (Layout=Row | Tile), Shop/Booster pack, Shop/Tabs, Shop/Tag, Shop/Bonus,
   CoinPack (art) and Button Kind=Buy. */
import { html, useState, useRef, useEffect } from "../../vendor/htm-preact.js";
import { useStore } from "../core/store.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { shop } from "../core/shop.js";
import { sound } from "../core/sound.js";
import { still, tick } from "../core/platform.js";
import { IconButton, CoinCapsule, Button, Badge, Icon } from "../ui/kit.js";
import { Coin, CoinPack, PowerupIcon, Dragon, Sparkles } from "../ui/art.js";
import { flyCoins } from "../ui/fly.js";
import { POWERUPS } from "./game.js";

const NAME = Object.fromEntries(POWERUPS.map((p) => [p.id, p.name]));
const n = (k) => k.toLocaleString("en");
const ART = { starter: 3, hatchling: 4, dragon: 5, hoard: 6 };   // a bundle's heap of coins (CoinPack's size)
// the day's offer ends at midnight (a frame always shows the same time left)
const endsIn = () => {
  const ms = still ? (14 * 60 + 22) * 6e4 : new Date().setHours(24, 0, 0, 0) - Date.now(), h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  return `${h}h ${String(m).padStart(2, "0")}m`;
};
// which tab the tabs layout opens on (a frame sets it)
let firstTab = "coins";
export const showShopTab = (t) => { firstTab = t; };

/** Shop/Tag: Kind=Popular | Best value | One time only, on a card's top edge */
const TAGS = { popular: "Most popular", best: "Best value", once: "One time only" };
const Tag = ({ kind }) => kind && html`<span class=${"shop-tag tag-" + kind + " t-bold-14"}>${TAGS[kind]}</span>`;
const tagOf = (x) => (x.once ? "once" : x.best ? "best" : x.popular ? "popular" : null);
/** Shop/Bonus: the yellow sticker: a coin pack's extra coins (+20%), a bundle's value (x2 value) */
const Bonus = ({ children }) => children && html`<span class="shop-bonus t-bold-14">${children}</span>`;
const value = (b) => `x${(Math.floor(b.value * 10) / 10).toString()} value`;

/** Shop/Header: Back, the title, the coins (they count up as bought coins land) */
function Header({ coins, pop, onBack }) {
  return html`<header class="shop-head">
    <${IconButton} icon="back" label="Back to the journey map" onClick=${onBack} />
    <h1 class="t-extrabold-36 outlined">Shop</h1>
    <${CoinCapsule} coins=${coins} cls=${"shop-coins" + (pop ? " tick-" + (pop % 2) : "")} />
  </header>`;
}

/** Shop/Free coins: Size=Wide | Strip. A few coins for a video, so many a day; none left: back tomorrow */
function FreeCoins({ strip, onWatch }) {
  const left = save.shopVideosLeft, k = config.get().shop.freeCoins, none = left <= 0;
  return html`<button class=${"shop-free" + (strip ? " strip" : "") + (none ? " none" : "")} onClick=${onWatch} disabled=${none}
      aria-label=${none ? "No free videos left today" : `Watch a video for ${k} coins, ${left} left today`}>
    <span class="free-dragon"><${Dragon} mood="happy" /></span>
    <span class="free-text">
      <b class=${strip ? "t-extrabold-16" : "t-extrabold-20"}>${none ? "Come back tomorrow" : "Watch a video"}</b>
      ${!strip && html`<span class="t-bold-14">${none ? "More free coins tomorrow" : `${left} left today`}</span>`}
    </span>
    <span class="free-amount"><b class=${strip ? "t-extrabold-24" : "t-extrabold-32"}>+${k}</b><${Coin} /></span>
    ${!none && html`<span class="ad-tag" aria-hidden="true"><svg viewBox="0 0 43 28"><path d="M17.5 7.5v13l11-6.5z" /></svg></span>`}
  </button>`;
}

/** the boosters in a bundle, each with how many */
const Items = ({ items }) => html`<ul class="shop-items">${Object.entries(items).map(([p, k]) => html`<li key=${p} aria-label=${`${k} ${NAME[p]}`}>
  <${PowerupIcon} kind=${p} /><b class="t-bold-14 outlined">×${k}</b></li>`)}</ul>`;

/** Shop/Bundle: Size=Wide (a card in a list) | Hero (the showcase's one at a time); Tag; its coins and boosters; its value; the price */
function Bundle({ b, hero, onBuy }) {
  const buy = html`<${Button} kind="buy" size=${hero ? "small" : "price"} wide=${hero} onClick=${(e) => onBuy(b, e)}
    label=${`Buy the ${b.name} for ${shop.price(b)}`}>${shop.price(b)}</${Button}>`;
  if (hero) return html`<article class=${"bundle hero " + (tagOf(b) || "")}>
    <${Tag} kind=${tagOf(b)} />
    ${b.once && html`<span class="shop-timer t-bold-14">Ends in ${endsIn()}</span>`}
    <div class="hero-art"><${Sparkles} cls="hero-sparkles" /><span class="hero-dragon"><${Dragon} mood="happy" /></span><${CoinPack} size=${ART[b.id] || 4} /></div>
    <div class="hero-main">
      <h3 class="t-extrabold-24 outlined">${b.name}</h3>
      <p class="shop-coinline"><${Coin} /><b class="t-extrabold-32 outlined">${n(b.coins)}</b></p>
      <${Items} items=${b.items} />
      <div class="hero-buy"><${Bonus}>${value(b)}</${Bonus}>${buy}</div>
    </div>
  </article>`;
  return html`<article class=${"bundle wide " + (tagOf(b) || "")}>
    <${Tag} kind=${tagOf(b)} />
    <div class="bundle-top">
      <span class="bundle-art"><${CoinPack} size=${ART[b.id] || 4} /></span>
      <div class="bundle-name">
        <h3 class="t-extrabold-20 outlined">${b.name}</h3>
        <p class="shop-coinline"><${Coin} /><b class="t-extrabold-24 outlined">${n(b.coins)}</b></p>
      </div>
      <div class="bundle-buy"><${Bonus}>${value(b)}</${Bonus}>${buy}</div>
    </div>
    <${Items} items=${b.items} />
    ${b.once && html`<span class="shop-timer t-bold-14">Ends in ${endsIn()}</span>`}
  </article>`;
}

/** Shop/Coin pack: Layout=Row (the feed) | Tile (a grid, a shelf); Tag; the heap of coins; how many; the bonus; the price */
function CoinPackCard({ p, size, tile, onBuy }) {
  const bonus = p.bonus > 0 && `+${p.bonus}%`;
  return html`<article class=${"pack " + (tile ? "tile " : "row ") + (tagOf(p) || "")}>
    <${Tag} kind=${tagOf(p)} />
    <span class="pack-art"><${CoinPack} size=${size} /></span>
    <p class="pack-amount"><b class=${(tile ? "t-extrabold-20" : "t-extrabold-24") + " outlined"}>${n(p.coins)}</b>${!tile && html`<span class="t-bold-14">coins</span>`}</p>
    <${Bonus}>${bonus}</${Bonus}>
    <${Button} kind="buy" size="price" wide=${tile} onClick=${(e) => onBuy(p, e)} label=${`Buy ${n(p.coins)} coins for ${shop.price(p)}`}>${shop.price(p)}</${Button}>
  </article>`;
}

/** Shop/Booster pack: the booster, how many in the pack, how many the player has; its price in coins */
function BoosterPack({ pack, got, onBuy }) {
  return html`<article class=${"boost" + (got ? " got-" + (got % 2) : "")}>
    <span class="boost-art"><${PowerupIcon} kind=${pack.id} /><${Badge} cls="boost-n">×${pack.n}</${Badge}></span>
    <b class="boost-name t-bold-14">${NAME[pack.id]}</b>
    <span class="boost-have t-bold-11">You have ${save.owned(pack.id)}</span>
    <${Button} kind="buy" size="price" wide onClick=${(e) => onBuy(pack, e)} label=${`Buy ${pack.n} ${NAME[pack.id]} for ${pack.price} coins`}
      lead=${html`<${Coin} />`}>${n(pack.price)}</${Button}>
  </article>`;
}

/** Shop/Tabs: Offers | Coins | Boosters */
const TABS = [["offers", "Offers"], ["coins", "Coins"], ["boosters", "Boosters"]];
const Tabs = ({ tab, onTab }) => html`<div class="shop-tabs" role="tablist">${TABS.map(([id, label]) => html`<button key=${id} role="tab"
  aria-selected=${tab === id} class=${"shop-tab t-extrabold-20" + (tab === id ? " on outlined" : "")} onClick=${() => onTab(id)}>${label}</button>`)}</div>`;

export function Shop({ nav }) {
  useStore(save); useStore(config);
  const layout = config.get().shop.layout;
  const [tab, setTab] = useState(firstTab);
  const [pending, setPending] = useState(0);    // coins bought that are still flying to the capsule
  const [pop, setPop] = useState(0);
  const [got, setGot] = useState({});           // each booster's pops on its card
  const [hero, setHero] = useState(0);
  const stops = useRef([]), root = useRef(null);
  useEffect(() => () => stops.current.forEach((s) => s()), []);

  const packs = shop.packs(), bundles = shop.bundles(), boosters = shop.boosters();
  const sizeOf = (p) => packs.indexOf(p) + 1;
  const back = () => { sound.tap(); nav.back(); };
  // the coins bought fly from where they were bought into the capsule, which counts up by each one's share as it lands
  const flyIn = (from, k) => {
    const count = Math.max(5, Math.min(12, Math.round(k / 300)));
    setPending((x) => x + k);
    stops.current.push(flyCoins({ from, to: root.current.querySelector(".shop-coins .coin"), n: count, onLand: (i) => {
      setPending((x) => x - (Math.floor((k * (i + 1)) / count) - Math.floor((k * i) / count)));
      setPop((x) => x + 1); sound.coin(i); tick(8, save.settings.vibrate);
    } }));
  };
  const artOf = (e) => e.currentTarget.closest("article, .shop-free")?.querySelector(".coin-pack, .free-amount .coin") || e.currentTarget;
  const buyMoney = async (item, e) => {
    sound.tap();
    const from = artOf(e).getBoundingClientRect();
    if (!(await shop.buy(item))) return;
    sound.win(); flyIn(from, item.coins);
    if (item.items) setGot((g) => ({ ...g, ...Object.fromEntries(Object.keys(item.items).map((p) => [p, (g[p] || 0) + 1])) }));
  };
  const buyBoosters = (pack) => {
    if (shop.buyBoosters(pack.id)) { sound.pop(2); tick(8, save.settings.vibrate); setGot((g) => ({ ...g, [pack.id]: (g[pack.id] || 0) + 1 })); return; }
    // not enough coins: on to the coin packs
    sound.tap();
    if (layout === "tabs") setTab("coins");
    else root.current.querySelector(".shop-coin-packs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const watch = async (e) => {
    sound.tap();
    const from = artOf(e).getBoundingClientRect();
    if (await shop.freeCoins()) flyIn(from, config.get().shop.freeCoins);
  };

  const free = (strip) => html`<${FreeCoins} strip=${strip} onWatch=${watch} />`;
  const bundleList = bundles.map((b) => html`<${Bundle} key=${b.id} b=${b} onBuy=${buyMoney} />`);
  const packRows = html`<div class="shop-coin-packs rows">${packs.map((p) => html`<${CoinPackCard} key=${p.id} p=${p} size=${sizeOf(p)} onBuy=${buyMoney} />`)}</div>`;
  const packTiles = (cls) => html`<div class=${"shop-coin-packs " + cls}>${packs.map((p) => html`<${CoinPackCard} key=${p.id} p=${p} size=${sizeOf(p)} tile onBuy=${buyMoney} />`)}</div>`;
  const boosterTiles = (cls) => html`<div class=${"shop-boosters " + cls}>${boosters.map((b) => html`<${BoosterPack} key=${b.id} pack=${b} got=${got[b.id]} onBuy=${buyBoosters} />`)}</div>`;
  const title = (t) => html`<h2 class="shop-h t-extrabold-24 outlined">${t}</h2>`;

  let body;
  if (layout === "tabs") {
    body = html`<${Tabs} tab=${tab} onTab=${(t) => { sound.tap(); setTab(t); }} />
      <div class="shop-scroll" key=${tab}>
        ${tab === "offers" && html`${bundleList}`}
        ${tab === "coins" && html`${free(false)}${packTiles("grid")}`}
        ${tab === "boosters" && html`${boosterTiles("grid")}${title("Bundles with boosters")}${bundleList.filter((_, i) => !bundles[i].once)}`}
      </div>`;
  } else if (layout === "showcase") {
    const b = bundles[Math.min(hero, bundles.length - 1)];
    body = html`<div class="shop-scroll fixed">
      <div class="hero-wrap">
        ${b && html`<${Bundle} key=${b.id} b=${b} hero onBuy=${buyMoney} />`}
        ${bundles.length > 1 && html`
          <button class="hero-step prev" aria-label="Previous offer" onClick=${() => { sound.tap(); setHero((hero + bundles.length - 1) % bundles.length); }}><${Icon} name="back" /></button>
          <button class="hero-step next" aria-label="Next offer" onClick=${() => { sound.tap(); setHero((hero + 1) % bundles.length); }}><${Icon} name="back" /></button>
          <div class="hero-dots" aria-hidden="true">${bundles.map((_, i) => html`<i class=${i === hero ? "on" : ""} />`)}</div>`}
      </div>
      ${free(true)}
      ${title("Coins")}${packTiles("shelf")}
      ${title("Boosters")}${boosterTiles("shelf")}
    </div>`;
  } else {
    body = html`<div class="shop-scroll">
      ${bundles[0]?.once && html`<${Bundle} b=${bundles[0]} onBuy=${buyMoney} />`}
      ${free(false)}
      ${title("Bundles")}${bundleList.filter((_, i) => !bundles[i].once)}
      ${title("Coins")}${packRows}
      ${title("Boosters")}${boosterTiles("grid three")}
    </div>`;
  }
  return html`<div class=${"screen shop layout-" + layout} ref=${root}>
    <div class="sky shaded" aria-hidden="true"></div>
    <${Header} coins=${save.coins - pending} pop=${pop} onBack=${back} />
    ${body}
  </div>`;
}
