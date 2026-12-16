/* A level being played: the board, the shot in the air, the counter, the eggs, the powerups, and how it ends. One at a time, so it is a
   single store (core/store.js) the game screen draws from: useStore(game).

     game.start(n)            open level n (the same board and the same first shots every time: they are seeded)
     game.aim(angle)          show the aim line (0 straight up, negative to the left); game.aim(null) hides it
     game.fire()              shoot along the aim (or breathe fire, with Fire breath armed)
     game.swap()              the free swap: loaded and next change places (tap the dragon)
     game.arm(p)              a powerup ready for the next shot: rainbow, fire, mega (swap opens the colour picker; plus10 acts at once)
     game.pickColor(c)        Swap colour: the loaded bubble becomes c
     game.addShots(k, how)    +10 bubbles or Continue: k bubbles that never count as shots left for eggs (the level's own go first)
     game.powerupAdsLeft      boosters still to be had for a video on this level (Buy powerup, short of coins)
     game.leave()             the level's screen has gone (Home, the system back): the shot stops, a level not yet over counts as quit
     game.launcher            where shots start, in board points: the game screen sets it from its layout

   Eggs (design document, "Dragon eggs"): egg i is in reach while the level's own shots left are at least
   eggThresholds[i] of its start; it lights up in the egg bar (rescued) when eggRescue[i] of the board is cleared. On a win the eggs are the thresholds
   still met. The shot moves in a requestAnimationFrame loop drawn straight from game.onFrame (no Preact render a frame), in the same
   steps as the aim line (board.trace), so it lands in the cell the aim line's ghost shows.

   A level that has run out of colour bubbles is won: rocks the ceiling still holds drop with the last pop. */
import { createStore } from "../core/store.js";
import { seeded, pick } from "../core/rng.js";
import { tick, reducedMotion } from "../core/platform.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { popups } from "../core/popups.js";
import { track } from "../core/analytics.js";
import { sound } from "../core/sound.js";
import { level as levelOf } from "./levels.js";
import * as B from "./board.js";

const MAX_ANGLE = 1.4;   // about 80 degrees either side of straight up
const store = createStore();
let rng = Math.random, raf = 0, last = 0, fxId = 0, attempt = {};
let ended = false, endTimer = 0;   // this try has its game_end; the wait before You won! / You failed!
const frameSubs = new Set();

export const game = {
  subscribe: store.subscribe,
  get version() { return store.version; },
  level: null, board: null, total: 0,
  own: 0, extra: 0,                 // shots left: the level's own, and those added by +10 or Continue
  current: null, next: null,
  phase: "idle",                    // idle | ready | flying | won | lost (out of bubbles: Continue? or Level failed)
  angle: null, guide: null,         // the aim, and its path (board.trace) while aiming
  shot: null,                       // { x, y, color, dx, dy } in the air
  armed: null,                      // rainbow | fire | mega, for the next shot
  picker: false,                    // Swap colour's picker is open
  fx: [],                           // [{ id, kind, x, y, color, delay }]: pops, drops, cracks, the fire beam, the blast
  rescued: 0,                       // eggs rescued so far (lit in the egg bar)
  eggsWon: 0, coinsWon: 0, continues: 0, plus10Used: 0,
  powerupAds: 0, adsLevel: 0,   // boosters got for a video on this level (a restart keeps the count; the next level starts it again)
  get powerupAdsLeft() { return Math.max(0, config.get().powerupAdsPerLevel - game.powerupAds); },
  zoom: 1,
  launcher: { x: B.BOARD_W / 2, y: 560 },
  shake: 0,
  fired: 0,                         // shots fired this level: the dragon hops after each one

  get shots() { return game.own + game.extra; },
  get cleared() { return game.total ? Math.max(0, 1 - B.count(game.board) / game.total) : 0; },
  /** egg i (0-2) still in reach: enough of the level's own shots left */
  inReach(i) { return game.own >= game.shotsForEgg(i); },
  shotsForEgg(i) {
    const threshold = (game.level.eggs || config.get().eggThresholds)[i];
    return Math.ceil(game.level.shots * threshold - 1e-9);
  },
  get eggsInReach() { return [0, 1, 2].filter((i) => game.inReach(i)).length; },

  start(n) {
    stop(); clearTimeout(endTimer); ended = false;
    const lv = levelOf(n);
    rng = seeded(lv.seed + 1);
    if (game.adsLevel !== n) { game.powerupAds = 0; game.adsLevel = n; }
    attempt[n] = (attempt[n] || 0) + 1;
    Object.assign(game, {
      level: lv, board: B.createBoard(lv), own: lv.shots, extra: 0, phase: "ready",
      angle: null, guide: null, shot: null, armed: null, picker: false, fx: [], rescued: 0,
      eggsWon: 0, coinsWon: 0, continues: 0, plus10Used: 0, shake: 0, fired: 0,
    });
    game.board.maxRow = game.maxRow || B.MAX_ROW;
    game.total = B.count(game.board);
    game.current = shotColor(); game.next = shotColor(game.current);
    popups.close();
    track("game_start", { level: n, attempt: attempt[n], bubbles: lv.shots, colours: lv.colors.length, obstacles: /[A-Zx]/.test(lv.rows.join("")), coins: save.coins });
    store.emit();
  },
  /** play this level again */
  restart() { game.start(game.level.n); },

  /** the game screen's layout: the playfield is h points tall; the launcher sits near its foot and the board may grow down to above it */
  fit(h) {
    // Allow one more shot even on a compact screen. Zoom out by rows only as needed.
    if (!game.board || h <= 0) return;
    const required = game.board.rows.length * B.ROW_H + B.D + 142;
    const zoom = Math.min(1, h / required);
    const y = h / zoom - 74;
    const maxRow = Math.max(game.board.rows.length, Math.floor((y - 68 - B.D) / B.ROW_H));
    if (zoom === game.zoom && game.launcher.y === y && game.maxRow === maxRow && game.board.maxRow === maxRow) return;
    game.zoom = zoom;
    game.launcher = { x: B.BOARD_W / 2, y }; game.maxRow = maxRow;
    game.board.maxRow = maxRow;
    if (game.angle != null) game.aim(game.angle);
    store.emit();
  },

  aim(angle) {
    if (popups.name || game.phase !== "ready" || angle == null || game.picker) { if (game.angle != null) { game.angle = null; game.guide = null; store.emit(); } return; }
    game.angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle));
    const fire = game.armed === "fire";
    game.guide = B.trace(game.board, game.launcher.x, game.launcher.y, game.angle, { bounces: fire ? beamBounces() : config.get().aimBounces * 2, through: fire });
    store.emit();
  },
  fire() {
    if (popups.name || game.picker || game.phase !== "ready" || game.angle == null || !game.current || game.shots <= 0) return;
    const a = game.angle, kind = game.armed;
    game.angle = null; game.guide = null;
    spendShot(); game.fired++;
    sound.shoot(); tick(6, save.settings.vibrate);
    if (kind) { save.use(kind); track("powerup_used", { powerup: kind, how: "owned", bubbles_left: game.shots }); }
    game.armed = null;
    if (kind === "fire") { breathe(a); return; }
    const color = kind === "rainbow" ? "w" : kind === "mega" ? "m" : game.current;
    if (!kind) { game.current = game.next; game.next = shotColor(game.current); }
    game.shot = { x: game.launcher.x, y: game.launcher.y, color, dx: Math.sin(a), dy: -Math.cos(a) };
    game.phase = "flying";
    store.emit();
    run();
  },
  swap() {
    if (game.picker || game.phase !== "ready" || !game.next || !config.get().freeSwap || game.armed) return;
    [game.current, game.next] = [game.next, game.current];
    sound.tap();
    store.emit();
  },
  arm(p) {
    if (game.phase !== "ready" || !save.owned(p) || game.level.n < config.get().powerups[p].unlock) return;
    if (game.armed === p) { game.armed = null; game.aim(game.angle); store.emit(); return; }   // tap again to cancel, at no cost
    if (p === "swap") { game.picker = !game.picker; game.armed = null; game.aim(null); store.emit(); return; }
    if (p === "plus10") {
      const { plus10At, plus10MaxUses, plus10Bubbles } = config.get();
      if (game.shots <= plus10At && game.plus10Used < plus10MaxUses && save.use("plus10")) {
        game.plus10Used++; game.addShots(plus10Bubbles, "plus10"); track("powerup_used", { powerup: "plus10", how: "owned", bubbles_left: game.shots });
      }
      return;
    }
    game.armed = p; game.picker = false;
    if (game.angle != null) game.aim(game.angle);
    store.emit();
  },
  pickColor(c) {
    if (!game.picker || !B.colorsOn(game.board).includes(c)) return;
    if (c === game.current) { game.picker = false; store.emit(); return; }
    if (!save.use("swap")) return;
    track("powerup_used", { powerup: "swap", how: "owned", bubbles_left: game.shots });
    game.current = c; game.picker = false; fixColors(); sound.tap();
    store.emit();
  },
  addShots(k, how) {
    game.extra += k;
    if (game.phase === "lost") { game.phase = "ready"; popups.close(); }
    if (how === "continue") game.continues++;
    store.emit();
  },
  /** the popup over the level opened or shut: the shot in the air waits */
  hold(on) { if (on) stop(); else if (game.phase === "flying") run(); },
  leave() { stop(); clearTimeout(endTimer); game.shot = null; failLevel("quit"); },
  onFrame(f) { frameSubs.add(f); return () => frameSubs.delete(f); },

  // ---- for the frames and the debug panel (core/frames-run.js) ----
  /** take a share of the board off, from the bottom up, as if it had been played; own: the level's own shots left */
  thin(share, own) {
    const all = B.cells(game.board).sort((a, b) => b.r - a.r || a.c - b.c);
    B.remove(game.board, all.slice(0, Math.round(all.length * share)).map((q) => [q.r, q.c]));
    B.remove(game.board, B.floating(game.board));
    if (own != null) game.own = own;
    fixColors(); rescue(true); store.emit();
  },
  setShots(own) { game.own = own; game.extra = 0; store.emit(); },
  /** end the level now, as if the last shot had done it */
  end(how) {
    stop(); game.shot = null;
    if (how === "win") B.remove(game.board, B.cells(game.board).map((q) => [q.r, q.c]));
    else { game.own = 0; game.extra = 0; }
    check(true);
  },
};

// the level's own shots go first: the added ones never keep an egg in reach
function spendShot() { if (game.own > 0) game.own--; else game.extra--; }
// Fire breath's beam: straight to the top, or off the walls as the aim line does where remote config lets it bounce
const beamBounces = () => (config.get().fireBounce ? config.get().aimBounces * 2 : 0);

function shotColor(other) {
  const on = game.board ? B.colorsOn(game.board) : [];
  // The free swap should offer a real choice whenever two colours remain.
  return on.length > 1 ? pick(rng, on.filter((c) => c !== other)) : on[0] || null;
}
// a colour no longer on the board is not shot: the loaded bubble and the next one are chosen again
function fixColors() {
  const on = B.colorsOn(game.board);
  if (!on.includes(game.current)) game.current = shotColor(game.next);
  if (!on.includes(game.next) || (game.current === game.next && on.length > 1)) game.next = shotColor(game.current);
}

function stop() { cancelAnimationFrame(raf); raf = 0; }
function run() {
  if (raf) return;
  last = performance.now();
  const frame = (now) => {
    raf = 0;
    const dt = Math.min(0.034, (now - last) / 1000); last = now;
    if (!game.shot) return;
    if (move(game.shot, dt * config.get().shotSpeed)) return;
    frameSubs.forEach((f) => f(game.shot));
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

// move the shot this far in the aim line's steps (what is left over waits for the next frame); true if it landed
function move(s, dist) {
  const all = B.cells(game.board);
  for (s.carry = (s.carry || 0) + dist; s.carry >= B.STEP; s.carry -= B.STEP) {
    s.x += s.dx * B.STEP; s.y += s.dy * B.STEP;
    if (s.x < B.R) { s.x = 2 * B.R - s.x; s.dx = -s.dx; }
    if (s.x > B.BOARD_W - B.R) { s.x = 2 * (B.BOARD_W - B.R) - s.x; s.dx = -s.dx; }
    if (B.stops(all, s.x, s.y)) { land(); return true; }
  }
  return false;
}

const fxAt = (r, c, kind, delay, color = B.colorOf(B.at(game.board, r, c))) => ({ x: B.cx(r, c), y: B.cy(r), color, kind, delay });

function land() {
  const s = game.shot, b = game.board, cell = B.snap(b, s.x, Math.max(B.R, s.y));
  game.shot = null;
  const fx = [], done = new Set();
  let popped = 0, dropped = 0;
  if (!cell) { addFx([{ x: s.x, y: s.y, color: s.color === "w" || s.color === "m" ? "b" : s.color, kind: "pop", delay: 0 }]); return after(); }
  sound.land();

  if (s.color === "m") {   // Mega bubble: everything within its rings pops (rocks stay; chains take a hit)
    const zone = B.area(b, cell.r, cell.c, config.get().megaRings);
    fx.push({ x: B.cx(cell.r, cell.c), y: B.cy(cell.r), kind: "blast", delay: 0 });
    hitsToFx(B.hit(b, zone, done), fx);
    const pops = zone.filter(([r, c]) => B.isFree(B.at(b, r, c)));
    pops.forEach(([r, c], i) => fx.push(fxAt(r, c, "pop", 40 + i * 12)));
    B.remove(b, pops); popped = pops.length;
    sound.boom(); game.shake++;
  } else {
    const color = s.color === "w" ? B.rainbowColor(b, cell.r, cell.c) || pick(rng, B.colorsOn(b)) : s.color;
    B.place(b, cell.r, cell.c, color);
    // a bubble of its colour landing next to a chained one is a hit
    hitsToFx(B.hit(b, B.chainedNear(b, [[cell.r, cell.c]], color), done), fx);
    const group = B.cluster(b, cell.r, cell.c);
    if (group.length >= 3) {
      group.forEach(([r, c], i) => fx.push(fxAt(r, c, "pop", Math.min(i * 32, 210))));
      hitsToFx(B.hit(b, B.chainedNear(b, group, color), done), fx);   // and so is a pop next to it
      B.remove(b, group); popped = group.length;
      group.slice(0, 6).forEach((_, i) => setTimeout(() => sound.pop(i), i * 35));
    }
  }
  // what hangs from nothing drops: after a pop, and after a chain breaks (a freed bubble no longer holds anything up)
  const loose = B.floating(b);
  loose.forEach(([r, c]) => fx.push(fxAt(r, c, "drop", Math.min(popped * 30, 210) + 40 + (c % 3) * 30)));
  B.remove(b, loose); dropped = loose.length;
  dropped += dropRocks(fx, Math.min(popped * 30, 210) + 40);
  if (dropped) setTimeout(sound.drop, 200);
  if (popped || dropped) tick(popped + dropped > 6 ? 18 : 10, save.settings.vibrate);
  addFx(fx);
  after();
}

// the last colour bubble is gone: the rocks the ceiling still holds drop too, and the level is won
function dropRocks(fx, delay) {
  if (B.colorsOn(game.board).length) return 0;
  const rocks = B.cells(game.board).map((q) => [q.r, q.c]);
  rocks.forEach(([r, c]) => fx.push(fxAt(r, c, "drop", delay + (c % 3) * 30)));
  B.remove(game.board, rocks);
  return rocks.length;
}

// Fire breath: a straight beam along the aim to the top; every bubble in it burns (rocks stay; chains take a hit), what hangs drops
function breathe(angle) {
  const b = game.board, t = B.trace(b, game.launcher.x, game.launcher.y, angle, { bounces: beamBounces(), through: true });
  const fx = [{ kind: "beam", pts: t.pts, delay: 0 }], done = new Set();
  hitsToFx(B.hit(b, t.crossed, done), fx);
  const burn = t.crossed.filter(([r, c]) => B.isFree(B.at(b, r, c)));
  burn.forEach(([r, c], i) => fx.push(fxAt(r, c, "burn", 60 + i * 25)));
  B.remove(b, burn);
  const loose = B.floating(b);
  loose.forEach(([r, c]) => fx.push(fxAt(r, c, "drop", 260 + (c % 3) * 30)));
  B.remove(b, loose);
  dropRocks(fx, 260);
  sound.fire(); game.shake++;
  addFx(fx);
  after();
}

function hitsToFx(hits, fx) { hits.forEach((h) => fx.push(fxAt(h.r, h.c, h.broke ? "unchain" : "crack", 0))); }

function after() {
  fixColors();
  game.phase = "ready";
  rescue();
  check();
  store.emit();
}

// eggs are rescued as the board clears
function rescue(quiet) {
  const at = config.get().eggRescue, before = game.rescued;
  game.rescued = at.filter((x, i) => game.inReach(i) && game.cleared >= x - 1e-9).length;
  if (game.rescued > before && !quiet) {
    setTimeout(sound.egg, 300);
    for (let i = before; i < game.rescued; i++) track("egg_rescued", { egg: i + 1, cleared: Math.round(game.cleared * 100), shots_left: game.own });
  }
}

function addFx(list) {
  if (reducedMotion() || !list.length) return;
  const items = list.map((f) => ({ ...f, id: ++fxId }));
  game.fx = game.fx.concat(items);
  const longest = Math.max(...items.map((f) => f.delay)) + (items.some((f) => f.kind === "drop") ? 1000 : 700);
  setTimeout(() => { const ids = new Set(items.map((f) => f.id)); game.fx = game.fx.filter((f) => !ids.has(f.id)); store.emit(); }, longest);
}

// after a shot: cleared (a win), or out of bubbles (Continue?, or Level failed when no more continues are allowed)
function check(now) {
  const wait = now || reducedMotion() ? 0 : 700;
  if (ended) return;
  if (B.count(game.board) === 0) {
    game.phase = "won";
    game.rescued = game.eggsInReach;
    game.eggsWon = game.eggsInReach;
    game.coinsWon = config.get().coinsPerWin;
    save.won(game.level.n, game.eggsWon, game.coinsWon);
    track("game_end", { level: game.level.n, result: "win", shots_left: game.own, eggs: game.eggsWon, continues: game.continues });
    track("resource_source", { resource: "coins", amount: game.coinsWon, source: "win" });
    ended = true;
    endTimer = setTimeout(() => { if (game.phase === "won") { sound.win(); popups.open("complete"); } }, wait);
  } else if (game.shots <= 0) {
    game.phase = "lost";
    endTimer = setTimeout(() => {
      if (game.phase !== "lost") return;
      sound.lose();
      const cfg = config.get();
      const price = cfg.continuePrice[Math.min(game.continues, cfg.continuePrice.length - 1)];
      if (game.continues < cfg.maxContinues && (cfg.simulateServices || save.coins >= price)) popups.open("continue");
      else { failLevel("lose"); popups.open("failed"); }   // no continue left: the level is over
    }, wait);
  }
  store.emit();
}

/** the level is over without a win: given up (Continue's Home or Restart, Pause's Restart, Exit?, leaving the screen) or lost with no
    continue left. Once a try: a try that has ended already (won, or failed) sends nothing more. */
export function failLevel(how) {
  if (ended) return;
  ended = true;
  track("game_end", { level: game.level.n, result: how, shots_left: game.own, cleared: Math.round(game.cleared * 100), continues: game.continues });
  game.phase = "lost";
  store.emit();
}
