/* The level tester: a bot plays each level of app/src/game/levels.js many times, with the game's own rules (app/src/game/board.js: the
   same shot, landing, pops, drops, ice, thorns, shifting bubbles and vines), to see how hard each one is.

     node tools/levels_sim.mjs              every level
     node tools/levels_sim.mjs 31 80        levels 31 to 80
     node tools/levels_sim.mjs 31 80 --runs 60
     node tools/levels_sim.mjs 31 80 --seeds    the levels whose board one lucky shot takes too much of, and seeds that do not

   For each level it prints the shots the level gives, the shots the bot needed to clear it (the median, and the 10th, 25th, 75th and
   90th percentiles), its wins with the level's shots, its eggs on a win (the remote config's thresholds, core/config.js), and how much
   of the board the luckiest first shot takes (open: at most 45% for a Normal level, 35% Hard, 25% Super hard; a level picks another
   seed when its own gives more, the levels from 31 on).

   The bot is a fair player, not a perfect one: for the loaded and the next bubble (the free swap) it tries every aim from wall to wall,
   bank shots included, and takes the one that pops, drops, thaws and clears the most (and, when nothing pops, the one that builds a
   group), never looking further ahead than that shot; and it aims a little off, as a thumb does. Its shooter colours are seeded like
   the game's, but differently on each run. A level's shots are set from what it needs: a Normal level gives about its 90th
   percentile, a Hard one about its median, a Super hard one about its 30th percentile, so that the bot wins those about 90%, 50% and
   30% of the time (people have the powerups and Continue too). */
import * as B from "../app/src/game/board.js";
import { LEVELS } from "../app/src/game/levels.js";
import { DEFAULTS } from "../app/src/core/config.js";
import { seeded, pick } from "../app/src/core/rng.js";

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i < 0 ? dflt : +args[i + 1]; };
const nums = args.filter((a, i) => /^\d+$/.test(a) && !/^--/.test(args[i - 1] || ""));
const FROM = +(nums[0] || 1), TO = +(nums[1] || nums[0] || LEVELS.length);
const RUNS = opt("--runs", 32), AIM_NOISE = opt("--noise", 0.01), CAP = 220;

// a 393 x 852 phone: where the dragon shoots from, and the lowest row a bubble may rest in (engine.fit measures these)
const LAUNCH = { x: B.BOARD_W / 2, y: 536 }, MAX_ROW = 12;
const ANGLES = [];
for (let a = -1.4; a <= 1.4001; a += 0.018) ANGLES.push(a);
const NEAR = (B.D * 0.82) ** 2;

/** where a shot at this angle stops: the engine's move() loop, step for step, with a quick look-up of the bubbles near the shot */
function flight(b, angle) {
  let x = LAUNCH.x, y = LAUNCH.y, dx = Math.sin(angle), dy = -Math.cos(angle);
  const low = B.cy(b.rows.length - 1) + B.D;
  for (let len = 0; len < 4000; len += B.STEP) {
    x += dx * B.STEP; y += dy * B.STEP;
    if (x < B.R) { x = 2 * B.R - x; dx = -dx; }
    if (x > B.BOARD_W - B.R) { x = 2 * (B.BOARD_W - B.R) - x; dx = -dx; }
    if (y <= B.R) return { x, y };
    if (y > low) continue;
    const r0 = Math.round((y - B.R) / B.ROW_H);
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      const row = b.rows[r];
      if (!row) continue;
      const c0 = Math.round((x - B.R - (B.odd(r) ? B.R : 0)) / B.D);
      for (let c = c0 - 1; c <= c0 + 1; c++) if (row[c] && (B.cx(r, c) - x) ** 2 + (B.cy(r) - y) ** 2 < NEAR) return { x, y };
    }
  }
  return { x, y };
}

const clone = (b) => ({ ...b, rows: b.rows.map((r) => r.slice()) });
const KIND = { thaw: 1.3, vine: 1.6, unchain: 1.3, crack: 0.9, thorns: 2 };

/** how good a shot's outcome is, for the bot */
function value(b, res, vines, colors) {
  if (res.burst) return -3;
  if (!res.cell) return -6;
  let v = res.pops.length + 1.5 * res.drops.length;
  res.hits.forEach((h) => { v += KIND[h.kind] || 0; });
  if (!res.pops.length) {
    // nothing popped: better next to its own colour (a group to pop later), worse low down
    // (a shifting bubble counts by the colour it turns to after this shot: its dot shows it)
    v += 0.45 * B.neighbours(res.cell.r, res.cell.c).filter(([r, c]) => {
      const q = B.at(b, r, c);
      return B.isFree(q) && (B.isShifting(q) ? B.nextColor(colors, B.colorOf(q)) : B.colorOf(q)) === res.color;
    }).length;
    if (res.cell.r >= MAX_ROW - 1) v -= 3;
  }
  if (vines && B.missed(res)) v -= 0.8;
  return v;
}

/** one game of a level: the shots it took to clear it (CAP: not cleared) */
export function play(level, k) {
  const b = B.createBoard(level);
  b.maxRow = MAX_ROW;
  const rng = seeded(level.seed + 1 + k * 7919), boardRng = seeded(level.seed + 2 + k * 7919), hand = seeded(level.seed + 3 + k * 7919);
  const colors = level.colors.split("");
  const shooter = () => { const on = B.colorsOn(b); return on.length ? pick(rng, on) : null; };
  let cur = shooter(), nxt = shooter(), shots = 0;
  while (B.count(b) && shots < CAP) {
    const vines = B.cells(b).some((q) => q.v === "v");
    let best = null;
    const all = B.cells(b);
    for (const swap of [false, true]) {
      const color = swap ? nxt : cur;
      if (!color || (swap && nxt === cur)) continue;
      const seen = new Map();
      for (const a of ANGLES) {
        const p = flight(b, a);
        const touch = B.contact(all, p.x, p.y);
        const cell = touch && touch.v === "t" ? "t" + touch.r + "," + touch.c : JSON.stringify(B.snap(b, p.x, Math.max(B.R, p.y)));
        let v = seen.get(cell);
        if (v === undefined) { const t = clone(b); v = value(t, B.settle(t, p.x, p.y, color, { rng: () => 0 }), vines, colors); seen.set(cell, v); }
        v += hand() * 0.05;
        if (!best || v > best.v) best = { v, a, swap };
      }
    }
    // the thumb is a little off
    const g = (hand() + hand() + hand() - 1.5) * 2 * AIM_NOISE;
    const color = best.swap ? nxt : cur;
    const p = flight(b, best.a + g);
    const res = B.settle(b, p.x, p.y, color, { rng });
    shots++;
    if (best.swap) nxt = shooter(); else { cur = nxt; nxt = shooter(); }
    B.endTurn(b, { colors, grow: B.missed(res), rng: boardRng, vineGrowth: DEFAULTS.vineGrowth, vineMax: DEFAULTS.vineMax, vineKeep: DEFAULTS.vineKeep });
    const on = B.colorsOn(b);
    if (!on.includes(cur)) cur = on.length ? pick(rng, on) : null;
    if (!on.includes(nxt)) nxt = on.length ? pick(rng, on) : null;
  }
  if (B.count(b) && args.includes("--stuck")) console.log(`level ${level.n} run ${k}: not cleared\n` + b.rows.map((r, i) => (i % 2 ? " " : "") + r.map((v) => (v || ".").padEnd(2)).join("")).join("\n"));
  return B.count(b) ? CAP : shots;
}

/** the most of the board one shot can take at the start: a pop of a group (two or more, the shot makes three) and what then drops.
    A board where that is half of it is luck, not play: --seeds finds the level another */
export function opening(level) {
  const b = B.createBoard(level), total = B.count(b), seen = new Set();
  let most = 0;
  for (const q of B.cells(b)) {
    if (seen.has(q.r + "," + q.c) || !B.isFree(q.v)) continue;
    const group = B.cluster(b, q.r, q.c);
    group.forEach(([r, c]) => seen.add(r + "," + c));
    if (group.length < 2) continue;
    const t = { ...b, rows: b.rows.map((r) => r.slice()) };
    B.remove(t, group);
    most = Math.max(most, (group.length + B.floating(t).length) / total);
  }
  return most;
}

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
const pad = (s, n) => String(s).padStart(n);
const label = (l) => (l.hard === 2 ? "SUPER" : l.hard ? "hard" : "");
export const OPEN = (l) => (l.hard === 2 ? 0.25 : l.hard ? 0.35 : 0.45);
if (import.meta.url !== "file://" + process.argv[1]) { /* imported: no run */ } else if (args.includes("--seeds")) {
  for (const level of LEVELS.filter((l) => l.n >= FROM && l.n <= TO && opening(l) > OPEN(l))) {
    let k = 1;
    while (opening({ ...level, seed: level.seed + k }) > OPEN(level) * 0.8) k++;
    console.log(`level ${level.n}: opens ${Math.round(opening(level) * 100)}%; seed: ${level.seed + k} opens ${Math.round(opening({ ...level, seed: level.seed + k }) * 100)}%`);
  }
} else {
console.log(" lvl colours   tier  shots |  p10  p25  med  p75  p90 | wins  eggs | open | teach");
const out = [];
for (const level of LEVELS.filter((l) => l.n >= FROM && l.n <= TO)) {
  const need = Array.from({ length: RUNS }, (_, k) => play(level, k)).sort((a, b) => a - b);
  const wins = need.filter((s) => s <= level.shots);
  const th = level.eggs || DEFAULTS.eggThresholds;
  const eggs = wins.length ? wins.reduce((n, s) => n + th.filter((t) => (level.shots - s) / level.shots >= t - 1e-9).length, 0) / wins.length : 0;
  const row = { n: level.n, shots: level.shots, p10: pct(need, 0.1), p25: pct(need, 0.25), med: pct(need, 0.5), p75: pct(need, 0.75), p90: pct(need, 0.9), wins: wins.length / RUNS, eggs };
  out.push(row);
  const f = (v) => pad(v >= CAP ? "-" : v, 4);
  console.log(`${pad(level.n, 4)} ${level.colors.padEnd(8)} ${label(level).padStart(5)} ${pad(level.shots, 6)} | ${f(row.p10)} ${f(row.p25)} ${f(row.med)} ${f(row.p75)} ${f(row.p90)} | ${pad(Math.round(row.wins * 100) + "%", 4)} ${eggs.toFixed(1).padStart(5)} | ${pad(Math.round(opening(level) * 100) + "%", 4)} | ${level.teach || ""}`);
}
if (args.includes("--json")) console.log(JSON.stringify(out));
}
