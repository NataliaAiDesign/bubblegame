/* The shop: coins for money (six packs, from a handful to a hoard), boosters for coins, bundles of coins and boosters for money, and a
   few free coins a day for a video. Opened from the coin capsule's plus on the journey map; the back button returns there.

   The starter pack and the free video lead the list. Bundles, coins and boosters each open with one featured offer.
   The link at the bottom expands the full catalogue.
   What is bought lands where it counts: the coins fly from the pack into the coin capsule, which counts up as they land; the
   boosters pop on their card. Figma: the "Shop - ..." frames, built from Shop/Header, Shop/Free coins, Shop/Bundle, Shop/Coin pack,
   Shop/Booster pack, Shop/Tag, Shop/Bonus, Coin pack (art) and Button Kind=Buy. */
import { html, useState, useRef, useEffect } from "../../vendor/htm-preact.js";
import { useStore } from "../core/store.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { shop } from "../core/shop.js";
import { sound } from "../core/sound.js";
import { frameId, reducedMotion, still, tick } from "../core/platform.js";
import { IconButton, CoinCapsule, Button, Badge } from "../ui/kit.js";
import { Coin, CoinPack, PowerupIcon, Dragon } from "../ui/art.js";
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
/** Shop/Tag: Kind=Popular | Best value | One time only, on a card's top edge */
const TAGS = { popular: "Most popular", best: "Best value", once: "One time only" };
const Tag = ({ kind }) => kind && html`<span class=${"shop-tag tag-" + kind + " t-bold-14"}>${TAGS[kind]}</span>`;
const tagOf = (x) => (x.once ? "once" : x.best ? "best" : x.popular ? "popular" : null);
const featuredOffer = (offers) => offers.find((offer) => offer.popular) || offers[0];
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

/** Shop/Free coins: a few coins for a video, so many a day; none left: back tomorrow */
function FreeCoins({ onWatch }) {
  const left = save.shopVideosLeft, k = config.get().shop.freeCoins, none = left <= 0;
  return html`<button class=${"shop-free" + (none ? " none" : "")} onClick=${onWatch} disabled=${none}
      aria-label=${none ? "No free videos left today" : `Watch a video for ${k} coins, ${left} left today`}>
    <span class="free-dragon"><${Dragon} mood="happy" /></span>
    <span class="free-text">
      <b class="t-extrabold-20">${none ? "Come back tomorrow" : "Watch a video"}</b>
      <span class="t-bold-14">${none ? "More free coins tomorrow" : `${left} left today`}</span>
    </span>
    <span class="free-amount"><b class="t-extrabold-36">+${k}</b><${Coin} /></span>
    ${!none && html`<span class="ad-tag" aria-hidden="true"><svg viewBox="0 0 43 28"><path d="M17.5 7.5v13l11-6.5z" /></svg></span>`}
  </button>`;
}

/** the boosters in a bundle, each with how many */
const Items = ({ items }) => html`<ul class="shop-items">${Object.entries(items).map(([p, k]) => html`<li key=${p} aria-label=${`${k} ${NAME[p]}`}>
  <${PowerupIcon} kind=${p} /><b class="t-bold-14 outlined">×${k}</b></li>`)}</ul>`;

/** Shop/Bundle: Tag; its heap of coins, name and coins; its value; the price; its boosters under them */
function Bundle({ b, onBuy }) {
  const buy = html`<${Button} kind="buy" size="price" onClick=${(e) => onBuy(b, e)}
    label=${`Buy the ${b.name} for ${shop.price(b)}`}>${shop.price(b)}</${Button}>`;
  return html`<article class=${"bundle " + (tagOf(b) || "")}>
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

/** Shop/Coin pack: a row; Tag; the heap of coins; how many; the bonus; the price */
function CoinPackCard({ p, size, onBuy }) {
  const bonus = p.bonus > 0 && `+${p.bonus}%`;
  return html`<article class=${"pack " + (tagOf(p) || "")}>
    <${Tag} kind=${tagOf(p)} />
    <span class="pack-art"><${CoinPack} size=${size} /></span>
    <p class="pack-amount"><b class="t-extrabold-24 outlined">${n(p.coins)}</b><span class="t-bold-14">coins</span></p>
    <${Bonus}>${bonus}</${Bonus}>
    <${Button} kind="buy" size="price" onClick=${(e) => onBuy(p, e)} label=${`Buy ${n(p.coins)} coins for ${shop.price(p)}`}>${shop.price(p)}</${Button}>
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

function OfferSection({ id, title, offers, featured = featuredOffer(offers), expanded, listClass, renderOffer }) {
  if (!featured) return null;
  return html`<section class="shop-offers" aria-labelledby=${id + "-title"}>
    <h2 id=${id + "-title"} class="shop-h t-extrabold-24 outlined" tabIndex="-1">${title}</h2>
    <div id=${id} class=${listClass + (expanded ? "" : " featured")}>
      ${(expanded ? offers : [featured]).map(renderOffer)}
    </div>
  </section>`;
}

export function Shop({ nav }) {
  useStore(save); useStore(config);
  const [expanded, setExpanded] = useState(frameId === "shop-coins");
  const [pending, setPending] = useState(0);    // coins bought that are still flying to the capsule
  const [pop, setPop] = useState(0);
  const [got, setGot] = useState({});           // each booster's pops on its card
  const stops = useRef([]), root = useRef(null);
  useEffect(() => () => stops.current.forEach((s) => s()), []);

  const packs = shop.packs(), bundles = shop.bundles(), boosters = shop.boosters();
  const regularBundles = bundles.filter((bundle) => !bundle.once);
  const featuredBooster = boosters.find((pack) => save.level >= config.get().powerups[pack.id].unlock) || boosters[0];
  const hasMoreOffers = [regularBundles, packs, boosters].some((offers) => offers.length > 1);
  const toggleOffers = () => {
    sound.tap();
    setExpanded(!expanded);
    if (!expanded) {
      // Bring the first category into view after revealing offers above the link.
      requestAnimationFrame(() => {
        const firstHeading = root.current?.querySelector(".shop-h");
        firstHeading?.focus({ preventScroll: true });
        firstHeading?.scrollIntoView({ block: "start" });
      });
    }
  };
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
    setExpanded(true);
    requestAnimationFrame(() => {
      root.current?.querySelector("#shop-coin-packs-title")?.scrollIntoView({ behavior: reducedMotion() ? "instant" : "smooth", block: "start" });
    });
  };
  const watch = async (e) => {
    sound.tap();
    const from = artOf(e).getBoundingClientRect();
    if (await shop.freeCoins()) flyIn(from, config.get().shop.freeCoins);
  };

  return html`<div class="screen shop" ref=${root}>
    <div class="sky shaded" aria-hidden="true"></div>
    <${Header} coins=${save.coins - pending} pop=${pop} onBack=${back} />
    <div class="shop-scroll">
      ${bundles[0]?.once && html`<${Bundle} b=${bundles[0]} onBuy=${buyMoney} />`}
      <${FreeCoins} onWatch=${watch} />
      <div class="shop-catalogue" id="shop-catalogue">
        <${OfferSection} id="shop-bundles" title="Bundles" offers=${regularBundles}
            expanded=${expanded} listClass="shop-bundles"
            renderOffer=${(bundle) => html`<${Bundle} key=${bundle.id} b=${bundle} onBuy=${buyMoney} />`} />
        <${OfferSection} id="shop-coin-packs" title="Coins" offers=${packs}
            expanded=${expanded} listClass="shop-coin-packs"
            renderOffer=${(pack) => html`<${CoinPackCard} key=${pack.id} p=${pack} size=${packs.indexOf(pack) + 1} onBuy=${buyMoney} />`} />
        <${OfferSection} id="shop-boosters" title="Boosters" offers=${boosters} featured=${featuredBooster}
            expanded=${expanded} listClass="shop-boosters"
            renderOffer=${(pack) => html`<${BoosterPack} key=${pack.id} pack=${pack} got=${got[pack.id]} onBuy=${buyBoosters} />`} />
      </div>
      ${hasMoreOffers && html`<button type="button" class="shop-see-all t-bold-14" aria-controls="shop-catalogue"
          aria-expanded=${expanded} onClick=${toggleOffers}>${expanded ? "See fewer offers" : "See all offers"}</button>`}
    </div>
  </div>`;
}
