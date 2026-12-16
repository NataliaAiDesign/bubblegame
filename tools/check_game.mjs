/* Run with Node 22+. Play each board using only visible colours, free swaps and the
   real flight loop. A greedy player clearing the board is a regression check on
   shot budgets, not an estimate of the typical player's win rate. */
import assert from "node:assert/strict";
import { LEVELS } from "../app/src/game/levels.js";
import * as board from "../app/src/game/board.js";

// Use a design frame for isolated storage and silent audio. Advance one frame
// at a time and skip timers for effects and end-of-level dialogs.
globalThis.window = {};
globalThis.location = { search: "?frame=test" };
globalThis.matchMedia = () => ({ matches: true });
globalThis.setTimeout = () => 0;
let frame;
globalThis.requestAnimationFrame = (callback) => { frame = callback; return 1; };
globalThis.cancelAnimationFrame = () => { frame = null; };
const { game } = await import("../app/src/game/engine.js");
const { save } = await import("../app/src/core/save.js");

function score(cell, color, angle) {
  const { r, c } = cell;
  const trial = { ...game.board, rows: game.board.rows.map((row) => row.slice()) };
  board.place(trial, r, c, color);
  const hits = board.hit(trial, board.chainedNear(trial, [[r, c]], color));
  const group = board.cluster(trial, r, c);
  // Favour pops and chain hits, preferring high anchors and direct shots on ties.
  let value = hits.length * 4 + group.length * 0.7 - r * 0.12 - Math.abs(angle) * 0.3;
  if (group.length >= 3) {
    board.remove(trial, group);
    value += group.length + board.floating(trial).length + 4;
  }
  return value;
}

function chooseShot() {
  const { x, y } = game.launcher;
  const seen = new Set();
  let best = null;
  for (let i = 0; i <= 152; i++) {
    const angle = Math.ceil(i / 2) * 0.014 * (i % 2 ? -1 : 1);
    const { cell } = board.trace(game.board, x, y, angle, { bounces: 1 });
    if (!cell) continue;
    const key = cell.r * board.COLS + cell.c;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const color of new Set([game.current, game.next])) {
      const value = score(cell, color, angle);
      if (!best || value > best.value) best = { angle, color, value };
    }
  }
  return best;
}

function play(level, height) {
  const label = `level ${level.n}, playfield ${height}`;
  game.start(level.n);
  const coins = save.coins;
  while (game.phase === "ready") {
    game.fit(height);
    const shot = chooseShot();
    assert.ok(shot, label + " has no reachable cell");
    if (shot.color !== game.current) game.swap();
    game.aim(shot.angle);
    assert.ok(game.guide.cell, label + " missing landing preview");
    const before = game.shots;
    game.fire();
    let now = performance.now();
    while (frame) {
      const advance = frame;
      frame = null;
      now += 34;
      advance(now);
    }
    assert.equal(game.shots, before - 1, label);
    assert.equal(board.floating(game.board).length, 0, label);
  }
  assert.equal(game.phase, "won", label);
  assert.ok(game.eggsWon >= 1 && game.eggsWon <= 3, label);
  assert.equal(save.coins, coins + game.coinsWon, label);
}

const heights = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [464, 483, 636, 657];
for (const height of heights) {
  assert.ok(Number.isFinite(height) && height > 0);
  for (const level of LEVELS) play(level, height);
  assert.ok(save.finished);
}
console.log(`Cleared ${LEVELS.length} levels at ${heights.length} heights without boosters.`);
