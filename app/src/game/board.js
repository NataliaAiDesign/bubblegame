/* The board: a grid of bubbles in rows that take turns at 9 and 8 (the short rows set half a bubble in), and what happens on it. Pure
   logic, no drawing: the engine (game/engine.js) moves the shot and calls these; the game screen draws what they return.

   A cell holds nothing (null) or a string:
     "r" ... "p"   a bubble of that colour
     "R" ... "P"   the same in chains: two hits left;  "R1": cracked, one hit left. A chained bubble neither pops nor falls, and holds up
                   what hangs from it. A hit is a bubble of its colour landing next to it or popping next to it (one a shot), or a Fire
                   breath or a Mega bubble.
     "x"           a rock: nothing pops it; it falls when nothing holds it up

   Every length is in stage points (core/stage.js), from the board's top left: the board is 360 wide, nine 40-point bubbles. */
import { seeded, pick } from "../core/rng.js";

export const COLS = 9, D = 40, R = D / 2, ROW_H = D * Math.sqrt(3) / 2, BOARD_W = COLS * D;
export const MAX_ROW = 11;   // the lowest row a bubble may rest in until the game screen has measured the playfield (engine.fit)
export const STEP = 4;       // a shot moves this far at a time, the aim line and the real shot alike (engine.js)
const NEAR = (D * 0.82) ** 2;   // a shot stops this close (squared) to a bubble
/** a shot at (x, y) stops here: against the ceiling, or close enough to a bubble */
export const stops = (all, x, y) => y <= R || all.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < NEAR);

export const colorOf = (v) => (!v ? null : v === "x" ? "x" : v[0].toLowerCase());
export const isChained = (v) => !!v && v !== "x" && v[0] !== v[0].toLowerCase();
export const isFree = (v) => !!v && v !== "x" && !isChained(v);

/** a board from a level: { rows: [[cell]] } */
export function createBoard(level) {
  const rng = seeded(level.seed);
  const cols = level.colors.split("");
  const b = { rows: [], maxRow: MAX_ROW };
  level.rows.forEach((line, r) => {
    if (line.length !== rowLen(r)) throw new Error(`level ${level.n}, row ${r}: ${line.length} cells, not ${rowLen(r)}`);
    const row = [];
    b.rows.push(row);
    line.split("").forEach((ch, c) => {
      if (ch === ".") { row.push(null); return; }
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
export const colorsOn = (b) => [...new Set(cells(b).filter((q) => q.v !== "x").map((q) => q.color))];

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

/** one hit on each chained bubble in `targets` (each at most once a shot: `done` keeps track). Returns [{ r, c, broke }] */
export function hit(b, targets, done = new Set()) {
  const out = [];
  targets.forEach(([r, c]) => {
    const v = at(b, r, c), k = key(r, c);
    if (!isChained(v) || done.has(k)) return;
    done.add(k);
    const broke = v.length > 1;
    b.rows[r][c] = broke ? colorOf(v) : v[0] + "1";
    out.push({ r, c, broke });
  });
  return out;
}
/** the chained bubbles of a colour next to any of these cells */
export const chainedNear = (b, list, color) => {
  const out = [];
  list.forEach(([r, c]) => neighbours(r, c).forEach(([rr, cc]) => { const v = at(b, rr, cc); if (isChained(v) && colorOf(v) === color) out.push([rr, cc]); }));
  return out;
};

/** a rainbow bubble landing at (r, c): the colour of the touching group that pops the most (null: none would pop) */
export function rainbowColor(b, r, c) {
  let best = null;
  const colors = new Set(neighbours(r, c).map(([rr, cc]) => at(b, rr, cc)).filter((v) => v && v !== "x").map(colorOf));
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
  const end = (ex, ey, cell = null) => { pts.push({ x: ex, y: ey }); return { pts, end: { x: ex, y: ey }, cell, crossed: [...crossed.values()] }; };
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
    if (stops(all, x, y)) return end(x, y, snap(b, x, Math.max(R, y)));
  }
  return end(x, y);
}
