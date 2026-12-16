/* The shop's goods and how they are bought; screens/shop.js draws them, and the catalogue is remote config (config.shop).

     shop.packs()            the coin packs, each with its bonus (percent more coins a dollar than the first pack) and best (the most)
     shop.bundles()          the bundles on sale (a one-time one leaves once bought), each with its value (what its coins and boosters
                             would cost, at the first coin pack's rate and the boosters' coin prices, over its price) and best
     shop.boosters()         the boosters for coins: { id, n, price } (n at once, under n single buys)
     shop.price(item)        "$4.99"
     await shop.buy(item)    money: the store's purchase sheet stands in as an instant yes; the coins and boosters are given
     shop.buyBoosters(id)    coins: false if there are not enough
     await shop.freeCoins()  a rewarded video: true once it has played (its coins are given); false if closed early or none left today

   Until the store's SDK is in, buy() always succeeds; the real one waits for the player's answer in the store's own sheet. */
import { config } from "./config.js";
import { save } from "./save.js";
import { ads } from "./ads.js";
import { track } from "./analytics.js";

const cfg = () => config.get().shop;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const rate = () => { const p = cfg().coinPacks[0]; return p.coins / p.price; };   // the yardstick: coins a dollar in the first pack
const down5 = (x) => Math.floor(x / 5) * 5;

export const shop = {
  packs() {
    const r = rate(), packs = cfg().coinPacks.map((p) => ({ ...p, kind: "coins", perDollar: p.coins / p.price, bonus: down5((p.coins / p.price / r - 1) * 100) }));
    const top = Math.max(...packs.map((p) => p.perDollar));
    return packs.map((p) => ({ ...p, best: p.perDollar === top && packs.length > 1 }));
  },
  bundles() {
    const r = rate(), pu = config.get().powerups;
    const list = cfg().bundles.filter((b) => !(b.once && save.bought(b.id))).map((b) => {
      const worth = b.coins + Object.entries(b.items).reduce((s, [p, k]) => s + k * pu[p].price, 0);
      return { ...b, kind: "bundle", value: worth / r / b.price };
    });
    const top = Math.max(...list.filter((b) => !b.once).map((b) => b.value));
    return list.map((b) => ({ ...b, best: !b.once && b.value === top }));
  },
  boosters() {
    const { n, off } = cfg().boosterPack, pu = config.get().powerups;
    return Object.keys(pu).map((id) => ({ id, n, price: Math.round((pu[id].price * n * (100 - off)) / 500) * 5 }));
  },
  price: (item) => money.format(item.price),

  async buy(item) {
    if (!config.get().simulateServices || (item.once && save.bought(item.id))) return false;
    const b = { id: item.id, coins: item.coins, items: item.items || {}, once: item.once };
    save.addBundle(b);
    track("resource_source", { resource: "coins", amount: b.coins, source: "shop" });
    for (const [p, k] of Object.entries(b.items)) track("resource_source", { resource: p, amount: k, source: "shop" });
    return true;
  },
  buyBoosters(id) {
    const pack = shop.boosters().find((x) => x.id === id);
    if (!pack || !save.spend(pack.price)) return false;
    save.give(id, pack.n);
    track("resource_sink", { resource: "coins", amount: pack.price, sink: "shop_" + id });
    track("resource_source", { resource: id, amount: pack.n, source: "shop" });
    return true;
  },
  async freeCoins() {
    if (save.shopVideosLeft <= 0 || !(await ads.rewarded("shop_coins"))) return false;
    const k = cfg().freeCoins;
    save.watchedShopVideo(); save.addCoins(k);
    track("resource_source", { resource: "coins", amount: k, source: "ad" });
    return true;
  },
};
