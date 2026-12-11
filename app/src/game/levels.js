/* The levels: the design document's "level files". A level is a board drawn as text, a row a line, from the top:

     r o y g b p   a bubble of that colour (red, orange, yellow, green, blue, purple)
     R O Y G B P   the same, wrapped in chains: two hits of its colour free it (game/board.js)
     x             a rock: nothing pops it, it only falls
     *             a bubble of one of the level's colours, chosen at random (seeded: the same every time), often the colour beside it
     .             nothing

   Rows take turns at 9 and 8 bubbles: rows 0, 2, 4... have 9, rows 1, 3, 5... are set half a bubble in and have 8.

     colors   the colours in play: the * and the shooter's pool
     shots    the bubbles to shoot (the counter's start)
     eggs     optional: this level's shots-left thresholds for eggs 1-3, over the remote config's (core/config.js)
     hard     the difficulty label: Hard (else Normal)
     teach    what this level is the first of: a tutorial line, a powerup's hint, an obstacle's hint

   What unlocks when (design document, "Level design"): 1-2 three colours and the tutorial, 3 Swap colour, 6 Rainbow, 8 +10 bubbles,
   10 Fire breath, 14 Mega bubble, 15 chains, 25 rocks. The order of the levels would come from remote config. */
const F9 = "*********", F8 = "********";
const full = (n) => Array.from({ length: n }, (_, i) => (i % 2 ? F8 : F9));

export const LEVELS = [
  { colors: "rgb", shots: 34, teach: "aim", rows: ["rrrgggbbb", "rrgggbbb", "bbbrrrggg", "bbrrrggg"] },
  { colors: "rgb", shots: 36, rows: full(4) },
  { colors: "rgby", shots: 42, teach: "swap", rows: full(4) },
  { colors: "rgby", shots: 42, rows: ["****.****", "***..***", "***...***", "**...***", "***...***"] },
  { colors: "rgby", shots: 44, rows: full(5) },
  { colors: "rgby", shots: 44, teach: "rainbow", rows: [F9, F8, ".*******.", ".******.", "..*****..", "..****.."] },
  { colors: "rgbyo", shots: 48, rows: full(5) },
  { colors: "rgbyo", shots: 48, teach: "plus10", rows: ["rr.bb.yy.", "r.bb.yy.", "rr.bb.yy.", "r.bb.yy.", "oo.gg.rr.", "o.gg.rr."] },
  { colors: "rgbyo", shots: 50, rows: full(6) },
  { colors: "rgbyo", shots: 50, teach: "fire", rows: ["rbrbrbrbr", "yoyoyoyo", "gogogogog", "brbrbrbr", "yryryryry"] },
  { colors: "rgbyo", shots: 54, hard: true, rows: full(6) },
  { colors: "rgbyo", shots: 50, rows: ["*.*.*.*.*", "********", F9, ".******.", "..*****..", "...**..."] },
  { colors: "rgbyo", shots: 54, rows: full(6) },
  { colors: "rgbyo", shots: 56, teach: "mega", rows: full(7) },
  { colors: "rgbyo", shots: 54, teach: "chains", rows: [F9, "***RR***", "****B****", "**G..G**", F9] },
  { colors: "rgbyo", shots: 56, rows: [F9, "*Y****Y*", F9, "**O**O**", F9, F8] },
  { colors: "rgbyop", shots: 58, rows: full(6) },
  { colors: "rgbyop", shots: 58, rows: ["rrryyybbb", "rRyyYbbB", "ggg...ppp", "gG....pP", "ooo...rrr"] },
  { colors: "rgbyop", shots: 62, hard: true, rows: full(7) },
  { colors: "rgbyop", shots: 62, rows: [F9, "**P**P**", "*G*****G*", F8, "**R***R**", F8, F9] },
  { colors: "rgbyop", shots: 62, rows: full(7) },
  { colors: "rgbyop", shots: 62, rows: ["*********", ".*******", "..*****..", ".*******", F9, F8] },
  { colors: "rgbyop", shots: 64, rows: [F9, "*B*Y*R*G", F9, "*O*P*B*Y", F9, F8] },
  { colors: "rgbyop", shots: 64, hard: true, rows: full(8) },
  { colors: "rgbyop", shots: 62, teach: "rocks", rows: [F9, F8, "***x*x***", F8, "**x***x**", F8] },
  { colors: "rgbyop", shots: 64, rows: [F9, "*x****x*", F9, "**x**x**", F9, F8, F9] },
  { colors: "rgbyop", shots: 68, rows: [F9, "**RxxB**", F9, "*G*xx*Y*", F9, F8] },
  { colors: "rgbyop", shots: 68, rows: full(8) },
  { colors: "rgbyop", shots: 70, hard: true, rows: ["x*******x", "*R****B*", "***x*x***", "*Y****G*", F9, F8, F9, F8] },
  { colors: "rgbyop", shots: 72, hard: true, rows: [F9, "*P*xx*O*", "**R***B**", "*x*YG*x*", F9, F8, F9, F8] },
].map((l, i) => ({ ...l, n: i + 1, seed: 7919 * (i + 1) }));

export const level = (n) => LEVELS[Math.min(Math.max(1, n | 0), LEVELS.length) - 1];

/** the journey's islands: a themed island every 10 levels on the map (the document says every [20]: tbd) */
export const ISLANDS = [
  { from: 1, name: "Sunny Shores", sky: "dawn" },
  { from: 11, name: "Emberpeak", sky: "ember" },
  { from: 21, name: "Moonlit Isles", sky: "moon" },
];
export const islandOf = (n) => [...ISLANDS].reverse().find((i) => n >= i.from);
