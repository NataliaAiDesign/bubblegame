/* A level being played: the board, the shot in the air, the counter, the eggs, the powerups, and how it ends. One at a time, so it is a
   single store (core/store.js) the game screen draws from: useStore(game).

     game.start(n)            open level n (the same board and the same first shots every time: they are seeded)
     game.aim(angle)          show the aim line (0 straight up, negative to the left); game.aim(null) hides it
     game.fire()              shoot along the aim (or breathe fire, with Fire breath armed)
     game.swap()              the free swap: loaded and next change places (tap the dragon)
     game.arm(p) / disarm()   a powerup ready for the next shot: rainbow, fire, mega (swap opens the colour picker; plus10 acts at once)
     game.pickColor(c)        Swap colour: the loaded bubble becomes c
     game.addShots(k, how)    +10 bubbles or Continue: k bubbles that never count as shots left for eggs
     game.launcher            where shots start, in board points: the game screen sets it from its layout

   Eggs (design document, "Dragon eggs"): egg i is in reach while the level's own shots left are at least
   eggThresholds[i] of its start; it lights up in the egg bar (rescued) when eggRescue[i] of the board is cleared. On a win the eggs are the thresholds
   still met. The shot moves in a requestAnimationFrame loop drawn straight from game.onFrame (no Preact render a frame). */
import { createStore } from "../core/store.js";
import { seeded, pick } from "../core/rng.js";
import { tick, reducedMotion } from "../core/platform.js";
import { save } from "../core/save.js";
import { config } from "../core/config.js";
import { popups } from "../core/popups.js";
import { track } from "../core/analytics.js";
import { sound } from "../core/sound.js";
import { level as levelOf, LEVELS } from "./levels.js";
import * as B from "./board.js";

const MAX_ANGLE = 1.4;   // about 80 degrees either side of straight up
const store = createStore();
let rng = Math.random, raf = 0, last = 0, fxId = 0, attempt = {};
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
  streakReward: null,               // the powerup this win's streak earned (save.won), or null
  lostStreak: 0,                    // the streak this level's give-up ended (failLevel)
  launcher: { x: B.BOARD_W / 2, y: 560 },
  shake: 0,
  fired: 0,                         // shots fired this level: the dragon hops after each one

  get shots() { return game.own + game.extra; },
  get cleared() { return game.total ? Math.max(0, 1 - B.count(game.board) / game.total) : 0; },
  /** egg i (0-2) still in reach: enough of the level's own shots left */
  inReach(i) { const th = (game.level.eggs || config.get().eggThresholds)[i]; return game.own / game.level.shots >= th - 1e-9; },
  get eggsInReach() { return [0, 1, 2].filter((i) => game.inReach(i)).length; },
  get hasNext() { return game.level && game.level.n < LEVELS.length; },

  start(n) {
    stop();
    const lv = levelOf(n);
    rng = seeded(lv.seed + 1);
    attempt[n] = (attempt[n] || 0) + 1;
    Object.assign(game, {
      level: lv, board: B.createBoard(lv), own: lv.shots, extra: 0, phase: "ready",
      angle: null, guide: null, shot: null, armed: null, picker: false, fx: [], rescued: 0,
      eggsWon: 0, coinsWon: 0, continues: 0, plus10Used: 0, shake: 0, fired: 0, streakReward: null, lostStreak: 0,
    });
    game.board.maxRow = game.maxRow || 11;
    game.total = B.count(game.board);
    game.current = shotColor(); game.next = shotColor();
    popups.close();
    track("game_start", { level: n, attempt: attempt[n], bubbles: lv.shots, colours: lv.colors.length, obstacles: /[A-Zx]/.test(lv.rows.join("")), coins: save.coins });
    store.emit();
  },
  /** play this level again; giving up a level not won ends the win streak */
  restart() { if (game.phase !== "won") save.breakStreak(); game.start(game.level.n); },

  /** the game screen's layout: the playfield is h points tall; the launcher sits near its foot and the board may grow down to above it */
  fit(h) {
    const y = h - 62, maxRow = Math.max(6, Math.floor((y - 64 - B.D) / B.ROW_H));
    if (game.launcher.y === y && game.maxRow === maxRow) return;
    game.launcher = { x: B.BOARD_W / 2, y }; game.maxRow = maxRow;
    if (game.board) game.board.maxRow = maxRow;
    if (game.angle != null) game.aim(game.angle);
    store.emit();
  },

  aim(angle) {
    if (game.phase !== "ready" || angle == null || game.picker) { if (game.angle != null) { game.angle = null; game.guide = null; store.emit(); } return; }
    game.angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle));
    const fire = game.armed === "fire";
    game.guide = B.trace(game.board, game.launcher.x, game.launcher.y, game.angle,
      { bounces: fire && !config.get().fireBounce ? 0 : config.get().aimBounces * 2, through: fire });
    store.emit();
  },
  fire() {
    if (game.phase !== "ready" || game.angle == null || !game.current || game.shots <= 0) return;
    const a = game.angle, kind = game.armed;
    game.angle = null; game.guide = null;
    spendShot(); game.fired++;
    sound.shoot(); tick(6, save.settings.vibrate);
    if (kind) { save.use(kind); track("powerup_used", { powerup: kind, how: "owned", bubbles_left: game.shots }); }
    game.armed = null;
    if (kind === "fire") { breathe(a); return; }
    const color = kind === "rainbow" ? "w" : kind === "mega" ? "m" : game.current;
    if (!kind) { game.current = game.next; game.next = shotColor(); }
    game.shot = { x: game.launcher.x, y: game.launcher.y, color, dx: Math.sin(a), dy: -Math.cos(a) };
    game.phase = "flying";
    store.emit();
    run();
  },
  swap() {
    if (game.phase !== "ready" || !game.next || !config.get().freeSwap || game.armed) return;
    [game.current, game.next] = [game.next, game.current];
    sound.tap();
    store.emit();
  },
  arm(p) {
    if (game.phase !== "ready") return;
    if (game.armed === p) { game.armed = null; store.emit(); return; }   // tap again to cancel, at no cost
    if (p === "swap") { game.picker = !game.picker; game.armed = null; store.emit(); return; }
    if (p === "plus10") { if (game.shots <= config.get().plus10At && game.plus10Used < config.get().plus10MaxUses && save.use("plus10")) { game.plus10Used++; game.addShots(10, "plus10"); track("powerup_used", { powerup: "plus10", how: "owned", bubbles_left: game.shots }); } return; }
    game.armed = p; game.picker = false;
    if (game.angle != null) game.aim(game.angle);
    store.emit();
  },
  disarm() { game.armed = null; game.picker = false; store.emit(); },
  pickColor(c) {
    if (!save.use("swap")) return;
    track("powerup_used", { powerup: "swap", how: "owned", bubbles_left: game.shots });
    game.current = c; game.picker = false; sound.tap();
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

function spendShot() { if (game.extra > 0) game.extra--; else game.own--; }

function shotColor() {
  const on = game.board ? B.colorsOn(game.board) : [];
  return on.length ? pick(rng, on) : null;
}
// a colour no longer on the board is not shot: the loaded bubble and the next one are chosen again
function fixColors() {
  const on = B.colorsOn(game.board);
  if (!on.includes(game.current)) game.current = on.length ? pick(rng, on) : null;
  if (!on.includes(game.next)) game.next = on.length ? pick(rng, on) : null;
}

function stop() { cancelAnimationFrame(raf); raf = 0; }
function run() {
  if (raf) return;
  last = performance.now();
  const frame = (now) => {
    raf = 0;
    const dt = Math.min(0.034, (now - last) / 1000); last = now;
    if (!game.shot) return;
    if (move(dt * config.get().shotSpeed)) return;
    frameSubs.forEach((f) => f(game.shot));
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

// move the shot this far, a few points at a time; true if it landed
function move(dist) {
  const s = game.shot, near = (B.D * 0.82) ** 2, all = B.cells(game.board);
  for (let k = Math.ceil(dist / 4), step = dist / k; k > 0; k--) {
    s.x += s.dx * step; s.y += s.dy * step;
    if (s.x < B.R) { s.x = 2 * B.R - s.x; s.dx = -s.dx; }
    if (s.x > B.BOARD_W - B.R) { s.x = 2 * (B.BOARD_W - B.R) - s.x; s.dx = -s.dx; }
    if (s.y <= B.R || all.some((q) => (q.x - s.x) ** 2 + (q.y - s.y) ** 2 < near)) { land(); return true; }
  }
  return false;
}

const fxAt = (r, c, kind, delay, color = B.colorOf(B.at(game.board, r, c))) => ({ x: B.cx(r, c), y: B.cy(r), color, kind, delay });

function land() {
  const s = game.shot, b = game.board, cell = B.snap(b, s.x, Math.max(B.R, s.y));
  game.shot = null;
  const fx = [], done = new Set();
  let popped = 0, dropped = 0;
  if (!cell) { addFx([{ x: s.x, y: s.y, color: s.color === "w" || s.color === "m" ? "b" : s.color, kind: "pop", delay: 0 }]); return after(fx); }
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
      group.forEach(([r, c], i) => fx.push(fxAt(r, c, "pop", i * 35)));
      hitsToFx(B.hit(b, B.chainedNear(b, group, color), done), fx);   // and so is a pop next to it
      B.remove(b, group); popped = group.length;
      group.slice(0, 6).forEach((_, i) => setTimeout(() => sound.pop(i), i * 35));
    }
  }
  if (popped) {
    const loose = B.floating(b);
    loose.forEach(([r, c]) => fx.push(fxAt(r, c, "drop", popped * 30 + 40 + (c % 3) * 30)));
    B.remove(b, loose); dropped = loose.length;
    if (dropped) setTimeout(sound.drop, 200);
    tick(popped + dropped > 6 ? 18 : 10, save.settings.vibrate);
  }
  addFx(fx);
  after(fx, popped + dropped);
}

// Fire breath: a straight beam along the aim to the top; every bubble in it burns (rocks stay; chains take a hit), what hangs drops
function breathe(angle) {
  const b = game.board, t = B.trace(b, game.launcher.x, game.launcher.y, angle, { bounces: config.get().fireBounce ? 2 : 0, through: true });
  const fx = [{ kind: "beam", pts: t.pts, delay: 0 }], done = new Set();
  hitsToFx(B.hit(b, t.crossed, done), fx);
  const burn = t.crossed.filter(([r, c]) => B.isFree(B.at(b, r, c)));
  burn.forEach(([r, c], i) => fx.push(fxAt(r, c, "burn", 60 + i * 25)));
  B.remove(b, burn);
  const loose = B.floating(b);
  loose.forEach(([r, c]) => fx.push(fxAt(r, c, "drop", 260 + (c % 3) * 30)));
  B.remove(b, loose);
  sound.fire(); game.shake++;
  addFx(fx);
  after(fx, burn.length + loose.length);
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
  game.rescued = at.filter((x) => game.cleared >= x - 1e-9).length;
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
  if (B.count(game.board) === 0) {
    game.phase = "won";
    game.rescued = 3;
    game.eggsWon = game.eggsInReach;
    game.coinsWon = config.get().coinsPerWin;
    game.streakReward = save.won(game.level.n, game.eggsWon);
    save.addCoins(game.coinsWon);
    track("game_end", { level: game.level.n, result: "win", shots_left: game.own, eggs: game.eggsWon, continues: game.continues });
    track("resource_source", { resource: "coins", amount: game.coinsWon, source: "win" });
    if (game.streakReward) track("resource_source", { resource: game.streakReward, amount: config.get().streak.count, source: "streak" });
    setTimeout(() => { sound.win(); if (game.phase === "won") popups.open("complete"); }, wait);
  } else if (game.shots <= 0) {
    game.phase = "lost";
    setTimeout(() => {
      if (game.phase !== "lost") return;
      sound.lose();
      popups.open(game.continues < config.get().maxContinues ? "continue" : "failed");
    }, wait);
  }
  store.emit();
}

/** the level is given up (Continue's Home or Restart, or Exit?): the win streak ends */
export function failLevel(how) {
  game.lostStreak = save.streak;
  save.breakStreak();
  track("game_end", { level: game.level.n, result: how, shots_left: game.own, cleared: Math.round(game.cleared * 100), continues: game.continues });
  game.phase = "lost";
  store.emit();
}
