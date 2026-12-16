/* The board: a grid of bubbles in rows that take turns at 9 and 8 (the short rows set half a bubble in), and what happens on it. Pure
   logic, no drawing: the engine (game/engine.js) moves the shot and calls these; the game screen draws what they return. The level
   tester (tools/levels_sim.mjs) plays the levels with the same rules.

   A cell holds nothing (null) or a string:
     "r" ... "p"   a bubble of that colour
     "R" ... "P"   the same in chains: two hits left;  "R1": cracked, one hit left. A chained bubble neither pops nor falls, and holds up
                   what hangs from it. A hit is a bubble of its colour landing next to it or popping next to it (one a shot), or a Fire
                   breath or a Mega bubble.
     "r~"          frozen (ice): it neither matches nor pops; a pop of any colour next to it, a Fire breath or a Mega bubble thaws it into
                   a bubble of its colour
     "r^"          shifting: a bubble of its colour that turns to the level's next colour after every shot
     "x"           a rock: nothing pops it; it falls when nothing holds it up
     "t"           thorns: a bubble that touches them bursts (but the Mega bubble blows them up); nothing else pops them, a Fire breath
                   burns them, and they fall when nothing holds them up
     "v"           a vine: a pop of any colour next to it clears it, and Fire breath and the Mega bubble; after a shot that pops
                   nothing, the vines grow onto a bubble next to them, up to twice as many as the level began with (remote config:
                   vineGrowth, vineMax, vineKeep)
   Rocks, thorns and vines are blocks: no colour. The last colour bubble's pop drops every block still on the board.

   Every length is in stage points (core/stage.js), from the board's top left: the board is 360 wide, nine 40-point bubbles. */
import { seeded, pick } from "../core/rng.js";

export const COLS = 9, D = 40, R = D / 2, ROW_H = D * Math.sqrt(3) / 2, BOARD_W = COLS * D;
export const MAX_ROW = 11;   // the lowest row a bubble may rest in until the game screen has measured the playfield (engine.fit)
export const STEP = 4;       // a shot moves this far at a time, the aim line and the real shot alike (engine.js)
const NEAR = (D * 0.82) ** 2;   // a shot stops this close (squared) to a bubble
/** a shot at (x, y) stops here: against the ceiling, or close enough to a bubble */
export const stops = (all, x, y) => y <= R || all.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < NEAR);

/** the bubble a shot touches at (x, y): the nearest within reach (null: none, against the ceiling) */
export function contact(all, x, y) {
  let best = null, d = NEAR;
  all.forEach((q) => { const e = (q.x - x) ** 2 + (q.y - y) ** 2; if (e < d) { d = e; best = q; } });
  return best;
}

/** a block: a rock, thorns or a vine (no colour) */
export const isBlock = (v) => v === "x" || v === "t" || v === "v";
export const colorOf = (v) => (!v ? null : isBlock(v) ? v : v[0].toLowerCase());
export const isChained = (v) => !!v && !isBlock(v) && v[0] !== v[0].toLowerCase();
export const isFrozen = (v) => !!v && v[1] === "~";
export const isShifting = (v) => !!v && v[1] === "^";
/** a bubble that matches and pops: a colour, shifting or not; not chained, frozen or a block */
export const isFree = (v) => !!v && !isBlock(v) && !isChained(v) && !isFrozen(v);
/** the colour a shifting bubble of `color` turns to: the next of the level's colours */
export const nextColor = (colors, color) => colors[(colors.indexOf(color) + 1) % colors.length];

/** a board from a level: { rows: [[cell]] } */
export function createBoard(level) {
  const rng = seeded(level.seed);
  const cols = level.colors.split("");
  const b = { rows: [], maxRow: MAX_ROW, vines: 0 };   // vines: how many the level begins with
  b.vines = level.rows.join("").split("v").length - 1;
  level.rows.forEach((line, r) => {
    if (line.length !== rowLen(r)) throw new Error(`level ${level.n}, row ${r}: ${line.length} cells, not ${rowLen(r)}`);
    const row = [];
    b.rows.push(row);
    line.split("").forEach((ch, c) => {
      if (ch === ".") { row.push(null); return; }
      if (ch === "i") { row.push(pick(rng, cols) + "~"); return; }   // ice and shifting bubbles: a colour of the level's, seeded
      if (ch === "s") { row.push(pick(rng, cols) + "^"); return; }
      if (ch !== "*") { row.push(ch); return; }
      const near = [c > 0 ? row[c - 1] : null, r > 0 ? b.rows[r - 1][Math.min(c, b.rows[r - 1].length - 1)] : null].filter(isFree);
      row.push(near.length && rng() < 0.45 ? colorOf(pick(rng, near)) : pick(rng, cols));
    });
  });
  return b;
}

export const odd = (r) => (r & 1) === 1;
export const rowLen = (r) => (odd(r) ? COLS - 1 : COLS);
export const cx = (r, c) => R + c * D + (odd(r) ? R : 0);
export const cy = (r) => R + r * ROW_H;
export const at = (b, r, c) => (b.rows[r] ? b.rows[r][c] : null) || null;
const key = (r, c) => r + "," + c;

/** the cells next to a cell (six at most) */
export function neighbours(r, c) {
  const sh = odd(r) ? 0 : -1;   // a short row's cell sits between c and c+1 of the rows beside it
  return [[r, c - 1], [r, c + 1], [r - 1, c + sh], [r - 1, c + sh + 1], [r + 1, c + sh], [r + 1, c + sh + 1]]
    .filter(([rr, cc]) => rr >= 0 && cc >= 0 && cc < rowLen(rr));
}

/** every occupied cell: [{ r, c, v, color, x, y }] */
export function cells(b) {
  const out = [];
  b.rows.forEach((row, r) => row.forEach((v, c) => { if (v) out.push({ r, c, v, color: colorOf(v), x: cx(r, c), y: cy(r) }); }));
  return out;
}

export const count = (b) => b.rows.reduce((n, row) => n + row.filter(Boolean).length, 0);
/** the colours the shooter can be given: those of the bubbles still on the board (chained ones too) */
export const colorsOn = (b) => [...new Set(cells(b).filter((q) => !isBlock(q.v)).map((q) => q.color))];

function ensureRow(b, r) { while (b.rows.length <= r) b.rows.push(new Array(rowLen(b.rows.length)).fill(null)); }
function trim(b) { while (b.rows.length && !b.rows[b.rows.length - 1].some(Boolean)) b.rows.pop(); }

/** where a shot at (x, y) comes to rest: the nearest empty cell that touches the ceiling or a bubble (null: below the board's last row) */
export function snap(b, x, y) {
  const r0 = Math.max(0, Math.round((y - R) / ROW_H));
  let best = null;
  for (let r = Math.max(0, r0 - 1); r <= r0 + 1; r++) {
    for (let c = 0; c < rowLen(r); c++) {
      if (at(b, r, c)) continue;
      if (r > 0 && !neighbours(r, c).some(([rr, cc]) => at(b, rr, cc))) continue;
      const d = Math.hypot(cx(r, c) - x, cy(r) - y);
      if (!best || d < best.d) best = { r, c, d };
    }
  }
  return best && best.r <= b.maxRow ? best : null;
}

export function place(b, r, c, v) { ensureRow(b, r); b.rows[r][c] = v; }
export function remove(b, list) { list.forEach(([r, c]) => { if (b.rows[r]) b.rows[r][c] = null; }); trim(b); }

/** the free bubbles of one colour joined to a cell, the cell included */
export function cluster(b, r, c, color = colorOf(at(b, r, c))) {
  const seen = new Set([key(r, c)]), out = [[r, c]];
  for (let i = 0; i < out.length; i++) {
    for (const [rr, cc] of neighbours(...out[i])) {
      const v = at(b, rr, cc), k = key(rr, cc);
      if (!seen.has(k) && isFree(v) && colorOf(v) === color) { seen.add(k); out.push([rr, cc]); }
    }
  }
  return out;
}

/** what hangs from nothing: not joined, through other cells, to the ceiling or to a chained bubble */
export function floating(b) {
  const seen = new Set(), queue = [];
  cells(b).forEach((q) => { if (q.r === 0 || isChained(q.v)) { seen.add(key(q.r, q.c)); queue.push([q.r, q.c]); } });
  for (let i = 0; i < queue.length; i++) {
    for (const [rr, cc] of neighbours(...queue[i])) {
      const k = key(rr, cc);
      if (!seen.has(k) && at(b, rr, cc)) { seen.add(k); queue.push([rr, cc]); }
    }
  }
  return cells(b).filter((q) => !seen.has(key(q.r, q.c))).map((q) => [q.r, q.c]);
}

/** one hit on each cell in `targets` that takes one (each at most once a shot: `done` keeps track): a chained bubble cracks, then breaks
    free; ice thaws; a vine is cleared; with `burn` (Fire breath, the Mega bubble) thorns are too. Returns [{ r, c, kind, color }], kind
    crack | unchain | thaw | vine | thorns */
export function hit(b, targets, done = new Set(), burn = false) {
  const out = [];
  targets.forEach(([r, c]) => {
    const v = at(b, r, c), k = key(r, c);
    if (!v || done.has(k)) return;
    if (isChained(v)) {
      const broke = v.length > 1;
      b.rows[r][c] = broke ? colorOf(v) : v[0] + "1";
      out.push({ r, c, kind: broke ? "unchain" : "crack", color: colorOf(v) });
    } else if (isFrozen(v)) {
      b.rows[r][c] = v[0];
      out.push({ r, c, kind: "thaw", color: v[0] });
    } else if (v === "v" || (v === "t" && burn)) {
      b.rows[r][c] = null;
      out.push({ r, c, kind: v === "v" ? "vine" : "thorns", color: v });
    } else return;
    done.add(k);
  });
  return out;
}
/** the chained bubbles of a colour next to any of these cells */
export const chainedNear = (b, list, color) => {
  const out = [];
  list.forEach(([r, c]) => neighbours(r, c).forEach(([rr, cc]) => { const v = at(b, rr, cc); if (isChained(v) && colorOf(v) === color) out.push([rr, cc]); }));
  return out;
};
/** the ice and vines next to any of these cells: a pop of any colour thaws or clears them */
export const meltNear = (b, list) => {
  const out = [];
  list.forEach(([r, c]) => neighbours(r, c).forEach(([rr, cc]) => { const v = at(b, rr, cc); if (isFrozen(v) || v === "v") out.push([rr, cc]); }));
  return out;
};

/** a rainbow bubble landing at (r, c): the colour of the touching group that pops the most (null: none would pop) */
export function rainbowColor(b, r, c) {
  let best = null;
  const colors = new Set(neighbours(r, c).map(([rr, cc]) => at(b, rr, cc)).filter((v) => v && !isBlock(v)).map(colorOf));
  colors.forEach((color) => {
    const n = cluster(b, r, c, color).length;
    if (n >= 3 && (!best || n > best.n)) best = { color, n };
  });
  if (best) return best.color;
  // nothing pops: it still takes the colour of a neighbour (it may be a chained one, which counts as a hit)
  return colors.size ? [...colors][0] : null;
}

/** the cells around (r, c) within `rings` rings */
export function area(b, r, c, rings) {
  const x = cx(r, c), y = cy(r), reach = rings * D + 2;
  return cells(b).filter((q) => Math.hypot(q.x - x, q.y - y) <= reach).map((q) => [q.r, q.c]);
}

/* The path of a shot from (x, y) at an angle (0 straight up, negative to the left), off the walls (at most `bounces` times, then it
   stops being drawn; Infinity for the real shot), to where it stops: against the ceiling or within reach of a bubble. Returns the
   points it turns at, where it ends, the cell it would land in, and (through: Fire breath's beam) the cells it passes through, [[r, c]]. */
export function trace(b, x, y, angle, { bounces = Infinity, through = false, maxLen = 3000 } = {}) {
  let dx = Math.sin(angle), dy = -Math.cos(angle), turns = 0;
  const pts = [{ x, y }], all = cells(b), crossed = new Map();
  // touch: the bubble it stops against (thorns: a bubble bursts there)
  const end = (ex, ey, cell = null, touch = null) => { pts.push({ x: ex, y: ey }); return { pts, end: { x: ex, y: ey }, cell, touch, crossed: [...crossed.values()] }; };
  for (let len = 0; len < maxLen; len += STEP) {
    x += dx * STEP; y += dy * STEP;
    const wall = x < R ? R : x > BOARD_W - R ? BOARD_W - R : null;
    if (wall !== null) {
      if (turns >= bounces) return end(wall, y);
      x = 2 * wall - x; dx = -dx; turns++; pts.push({ x: wall, y });
    }
    if (through) {   // Fire breath: everything it passes through, to the top
      all.forEach((q) => { if ((q.x - x) ** 2 + (q.y - y) ** 2 < (R * 0.95) ** 2) crossed.set(key(q.r, q.c), [q.r, q.c]); });
      if (y <= R) return end(x, y);
      continue;
    }
    if (stops(all, x, y)) return end(x, y, snap(b, x, Math.max(R, y)), contact(all, x, y));
  }
  return end(x, y);
}

/* A shot, start to end, on the board: the same rules for the game (engine.js, which draws and sounds what they return) and the level
   tester. Each returns what happened, in order: hits ({ r, c, kind, color }, as hit() above), pops and drops ([r, c, v]). */

/** what has nothing holding it up drops; once the last colour bubble is gone, every block still there drops with it */
function fall(b) {
  const loose = floating(b).map(([r, c]) => [r, c, at(b, r, c)]);
  remove(b, loose);
  if (!colorsOn(b).length) { const rest = cells(b).map((q) => [q.r, q.c, q.v]); remove(b, rest); loose.push(...rest); }
  return loose;
}

/** a shot of `color` (a colour, "w" the rainbow bubble, "m" the Mega bubble) stops at (x, y): it bursts on thorns (burst: the
    thorns' cell), or comes to rest (cell) and pops what it matches (the Mega bubble: everything within megaRings, blast) */
export function settle(b, x, y, color, { rng = Math.random, megaRings = 2 } = {}) {
  const out = { cell: null, burst: null, blast: false, color, hits: [], pops: [], drops: [] };
  const touch = contact(cells(b), x, y);
  if (touch && touch.v === "t" && color !== "m") { out.burst = { r: touch.r, c: touch.c }; return out; }
  const cell = snap(b, x, Math.max(R, y));
  if (!cell) return out;
  out.cell = cell;
  const done = new Set();
  if (color === "m") {   // everything within its rings pops (rocks stay; chains take a hit, ice thaws first)
    const zone = area(b, cell.r, cell.c, megaRings);
    out.blast = true;
    out.hits = hit(b, zone, done, true);
    out.pops = zone.filter(([r, c]) => isFree(at(b, r, c))).map(([r, c]) => [r, c, at(b, r, c)]);
    remove(b, out.pops);
  } else {
    const c0 = color === "w" ? rainbowColor(b, cell.r, cell.c) || pick(rng, colorsOn(b)) : color;
    out.color = c0;
    place(b, cell.r, cell.c, c0);
    // a bubble of its colour landing next to a chained one is a hit
    out.hits = hit(b, chainedNear(b, [[cell.r, cell.c]], c0), done);
    const group = cluster(b, cell.r, cell.c);
    if (group.length >= 3) {
      out.pops = group.map(([r, c]) => [r, c, at(b, r, c)]);
      // and so is a pop next to it; the pop thaws the ice and clears the vines next to it, whatever their colour
      out.hits.push(...hit(b, chainedNear(b, group, c0), done), ...hit(b, meltNear(b, group), done));
      remove(b, group);
    }
  }
  out.drops = fall(b);
  return out;
}

/** Fire breath: a beam through these cells ([[r, c]], the trace's crossed) burns every bubble in it (rocks stay; chains take a hit,
    ice thaws, thorns and vines burn) */
export function burn(b, crossed) {
  const hits = hit(b, crossed, new Set(), true);
  const pops = crossed.filter(([r, c]) => isFree(at(b, r, c))).map(([r, c]) => [r, c, at(b, r, c)]);
  remove(b, pops);
  return { hits, pops, drops: fall(b) };
}

/** did this shot (settle's or burn's result) pop nothing: no bubble popped or burnt, no vine or thorns cleared? Then the vines grow */
export const missed = (res) => !res.pops.length && !res.hits.some((h) => h.kind === "vine" || h.kind === "thorns");

/** after every shot: the shifting bubbles turn to the next colour, and the vines grow if the shot popped nothing (grow). Returns
    shifts [[r, c, from, to]] and grows [[r, c, from]] */
export function endTurn(b, { colors, grow = false, rng = Math.random, vineGrowth = 1, vineMax = 2, vineKeep = 6 }) {
  const shifts = [], grows = [];
  cells(b).forEach((q) => { if (isShifting(q.v)) { const to = nextColor(colors, q.color); b.rows[q.r][q.c] = to + "^"; shifts.push([q.r, q.c, q.color, to]); } });
  for (let k = 0; grow && k < vineGrowth; k++) {
    // never more than vineMax times the vines the level began with, nor onto the last few colour bubbles: the board stays winnable
    const all = cells(b);
    if (all.filter((q) => q.v === "v").length >= Math.round(b.vines * vineMax) || all.filter((q) => !isBlock(q.v)).length <= vineKeep) break;
    const spots = [];
    all.forEach((q) => { if (q.v === "v") neighbours(q.r, q.c).forEach(([r, c]) => { const v = at(b, r, c); if (v && v.length === 1 && !isBlock(v) && v === v.toLowerCase()) spots.push([r, c]); }); });
    if (!spots.length) break;
    const [r, c] = pick(rng, spots);
    grows.push([r, c, at(b, r, c)]);
    b.rows[r][c] = "v";
  }
  return { shifts, grows };
}
