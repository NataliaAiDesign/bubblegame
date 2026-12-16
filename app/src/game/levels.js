/* The levels: the design document's "level files". A level is a board drawn as text, a row a line, from the top:

     r o y g b p   a bubble of that colour (red, orange, yellow, green, blue, purple)
     R O Y G B P   the same, wrapped in chains: two hits of its colour free it (game/board.js)
     x             a rock: nothing pops it, it only falls
     i             ice: a bubble of one of the level's colours, frozen; a pop next to it thaws it
     t             thorns: a bubble that touches them bursts; nothing pops them, they only fall (or burn)
     s             a shifting bubble: one of the level's colours, and the next one after every shot
     v             a vine: a pop next to it clears it; after a shot that pops nothing, the vines grow onto a bubble next to them
     *             a bubble of one of the level's colours, chosen at random (seeded: the same every time), often the colour beside it
     .             nothing

   Rows take turns at 9 and 8 bubbles: rows 0, 2, 4... have 9, rows 1, 3, 5... are set half a bubble in and have 8.

     colors   the colours in play: the *, i and s, and the shooter's pool
     shots    the bubbles to shoot (the counter's start)
     eggs     optional: this level's shots-left thresholds for eggs 1-3, over the remote config's (core/config.js)
     hard     the difficulty label: 1 Hard, 2 Super hard (else Normal)
     teach    what this level is the first of: a tutorial line, a powerup's hint, an obstacle's hint
     seed     optional: another seed for the random colours (else the level's own, 7919 x its number)

   What unlocks when (design document, "Level design"): 1-2 three colours and the tutorial, 3 Swap colour, 6 Rainbow, 8 +10 bubbles,
   10 Fire breath, 14 Mega bubble, 15 chains, 25 rocks; then 31 ice, 41 thorns, 51 shifting bubbles, 61 vines, and 71-80 all of them
   together. Every ten levels from 31 have easy ones to breathe, Hard ones, and a Super hard one to end on. The order of the levels
   would come from remote config.

   Levels 31-80 are tuned with the level tester (tools/levels_sim.mjs): a bot plays each one many times with the game's own rules. A
   level's shots come from the shots the bot needs (about twice its median for a Normal level, more for an easy one, between its 75th
   and 90th percentile for a Hard one, a little over its median for a Super hard one), and its seed is the one, of a few, whose board
   the bot needs about as many shots for as the curve wants there: the work grows from level to level.

   From 31, a Hard level gives its eggs at fewer shots left (eggs: 10%, 30%, 50% of its shots) and a Super hard one at fewer still
   (5%, 20%, 35%): its shots are few, and a win should still rescue an egg or two.

   tools/build.py --check checks every level: rows of 9 and 8, known cells, colours from its own, nothing hanging loose at the start, no
   rock or thorns in the top row (the ceiling would hold them until the last pop), a known difficulty, and each hint taught once. */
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
  { colors: "rgbyo", shots: 54, hard: 1, rows: full(6) },
  { colors: "rgbyo", shots: 50, rows: ["*.*.*.*.*", "********", F9, ".******.", "..*****..", "...**..."] },
  { colors: "rgbyo", shots: 54, rows: full(6) },
  { colors: "rgbyo", shots: 56, teach: "mega", rows: full(7) },
  { colors: "rgbyo", shots: 54, teach: "chains", rows: [F9, "***RR***", "****B****", "**G..G**", F9] },
  { colors: "rgbyo", shots: 56, rows: [F9, "*Y****Y*", F9, "**O**O**", F9, F8] },
  { colors: "rgbyop", shots: 58, rows: full(6) },
  { colors: "rgbyop", shots: 58, rows: ["rrryyybbb", "rRyyYbbB", "ggg...ppp", "gG....pP", "ooo...rrr"] },
  { colors: "rgbyop", shots: 62, hard: 1, rows: full(7) },
  { colors: "rgbyop", shots: 62, rows: [F9, "**P**P**", "*G*****G*", F8, "**R***R**", F8, F9] },
  { colors: "rgbyop", shots: 62, rows: full(7) },
  { colors: "rgbyop", shots: 62, rows: ["*********", ".*******", "..*****..", ".*******", F9, F8] },
  { colors: "rgbyop", shots: 64, rows: [F9, "*B*Y*R*G", F9, "*O*P*B*Y", F9, F8] },
  { colors: "rgbyop", shots: 64, hard: 1, rows: full(8) },
  { colors: "rgbyop", shots: 62, teach: "rocks", rows: [F9, F8, "***x*x***", F8, "**x***x**", F8] },
  { colors: "rgbyop", shots: 64, rows: [F9, "*x****x*", F9, "**x**x**", F9, F8, F9] },
  { colors: "rgbyop", shots: 68, rows: [F9, "**RxxB**", F9, "*G*xx*Y*", F9, F8] },
  { colors: "rgbyop", shots: 68, rows: full(8) },
  { colors: "rgbyop", shots: 70, hard: 1, rows: [F9, "xR****Bx", "***x*x***", "*Y****G*", F9, F8, F9, F8] },
  { colors: "rgbyop", shots: 72, hard: 1, rows: [F9, "*P*xx*O*", "**R***B**", "*x*YG*x*", F9, F8, F9, F8] },
  // 31-40, ice: a pop next to a frozen bubble thaws it
  { colors: "rgbyo", shots: 49, teach: "ice", seed: 245501, rows: [F9, F8, "*i*i*i*i*", F8, F9] },
  { colors: "rgbyo", shots: 43, seed: 253415, rows: [F9, F8, "ii*****ii", "*i****i*", F9, ".******.", "..*****.."] },
  { colors: "rgbyop", shots: 50, seed: 261328, rows: [F9, F8, F9, "iiiiiiii", F9, F8, F9] },
  { colors: "rgbyo", shots: 38, seed: 269250, rows: ["***...***", "***..***", "**i***i**", ".******.", "..*****..", "..****..", "...***..."] },
  { colors: "rgbyop", shots: 42, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 277168, rows: [F9, "*R*ii*B*", "**iiiii**", "*G****Y*", F9, F8] },
  { colors: "rgbyop", shots: 49, rows: [F9, "*x****x*", "**i***i**", "*i*xx*i*", F9, F8] },
  { colors: "rgbyop", shots: 43, seed: 293004, rows: [F9, F8, "***iii***", "**iiii**", "***iii***", F8, F9] },
  { colors: "rgbyo", shots: 41, seed: 300926, rows: [F9, "i******i", F9, ".******.", "..*****.."] },
  { colors: "rgbyop", shots: 46, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 308844, rows: [F9, "*R*ii*G*", "**x*i*x**", "*iB**Yi*", F9, "*i****i*", F9, F8] },
  { colors: "rgbyop", shots: 44, hard: 2, eggs: [0.05, 0.2, 0.35], rows: [F9, "i*i*i*i*", "*i*i*i*i*", "i*i*i*i*", F9, "*R*ii*P*", "**iiiii**", F8, F9, F8] },
  // 41-50, thorns: a bubble that touches them bursts
  { colors: "rgbyo", shots: 43, teach: "thorns", rows: [F9, F8, F9, "*t****t*", "..*****.."] },
  { colors: "rgbyop", shots: 58, seed: 332606, rows: [F9, F8, "**t***t**", F8, "*t*****t*", ".******."] },
  { colors: "rgbyop", shots: 51, seed: 340524, rows: [F9, "*i*ii*i*", "**t***t**", F8, "*i*t*t*i*"] },
  { colors: "rgbyo", shots: 43, seed: 348447, rows: [F9, F8, ".*******.", "..****..", "..t***t.."] },
  { colors: "rgbyop", shots: 48, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 356360, rows: [F9, F8, "t*t*t*t*t", F8, "**PtttY**", "*i****i*"] },
  { colors: "rgbyop", shots: 65, seed: 364283, rows: [F9, F8, F9, ".******.", "..t*t*t..", "...tt..."] },
  { colors: "rgbyop", shots: 57, seed: 372204, rows: [F9, "*x****x*", F9, "*t*xx*t*", F9] },
  { colors: "rgbyo", shots: 43, seed: 380116, rows: [F9, F8, "t*******t", F8, F9] },
  { colors: "rgbyop", shots: 58, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 388041, rows: [F9, "*t*tt*t*", F9, "*R****G*", "**t***t**", F8, F9, ".t****t."] },
  { colors: "rgbyop", shots: 54, hard: 2, eggs: [0.05, 0.2, 0.35], seed: 395958, rows: [F9, F8, "***PPP***", "**tPPt**", F9, "t******t", F9, "*i****i*", F9] },
  // 51-60, shifting bubbles: a new colour after every shot
  { colors: "rgby", shots: 38, teach: "shift", seed: 403878, rows: [F9, F8, "**s***s**", F8] },
  { colors: "rgbyo", shots: 55, seed: 411793, rows: [F9, "*s****s*", F9, "**s**s**", F9, F8, F9] },
  { colors: "rgbyo", shots: 52, seed: 419716, rows: [F9, F8, "*s*iii*s*", "**i**i**", F9, "*s****s*", F9] },
  { colors: "rgbyo", shots: 43, seed: 427637, rows: [F9, ".******.", "..*s*s*..", "..****.."] },
  { colors: "rgbyop", shots: 58, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 435547, rows: [F9, "*s*tt*s*", "**i***i**", "s******s", "**t***t**", "*R****B*", F9, F8] },
  { colors: "rgbyop", shots: 65, seed: 443477, rows: [F9, F8, "***sss***", "**ssss**", "***sss***", F8] },
  { colors: "rgbyop", shots: 62, seed: 451386, rows: [F9, "*sR**Bs*", F9, "x*s**s*x", F9, F8] },
  { colors: "rgbyo", shots: 49, seed: 459313, rows: [F9, F8, "s*******s", F8] },
  { colors: "rgbyop", shots: 48, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 467225, rows: [F9, "s*s*s*s*", F9, "*t*ii*t*", F9, "s******s", F9, F8] },
  { colors: "rgbyop", shots: 59, hard: 2, eggs: [0.05, 0.2, 0.35], seed: 475142, rows: [F9, "ssssssss", "*i*i*i*i*", "*t****t*", F9, "*R*ss*B*", F9, F8, ".s*ttt*s."] },
  // 61-70, vines: they grow each shot that clears none
  { colors: "rgby", shots: 43, teach: "vines", seed: 483067, rows: [F9, F8, "**v***v**", F8, F9] },
  { colors: "rgbyo", shots: 35, seed: 490981, rows: [F9, "*v****v*", F9, F8, "*v*****v*", F8, F9] },
  { colors: "rgbyo", shots: 54, seed: 498909, rows: [F9, "*vi**iv*", F9, "**v**v**", F9, F8, F9] },
  { colors: "rgbyo", shots: 54, seed: 506825, rows: [F9, F8, "**.vvv.**", "*..**..*", "**.***.**"] },
  { colors: "rgbyop", shots: 56, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 514737, rows: [F9, "*v*tt*v*", F9, "v******v", "**t***t**", F8, F9, F8] },
  { colors: "rgbyop", shots: 58, seed: 522661, rows: [F9, F8, "vvv***vvv", F8, F9, F8, F9] },
  { colors: "rgbyop", shots: 74, seed: 530584, rows: [F9, "*s*vv*s*", F9, "*v*ss*v*", F9, F8, F9] },
  { colors: "rgbyo", shots: 56, seed: 538496, rows: [F9, F8, "****v****", F8, "..*****.."] },
  { colors: "rgbyop", shots: 68, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 546415, rows: [F9, "*v*RR*v*", F9, "v*i**i*v", "*B*****Y*", "*t****t*", F9, F8] },
  { colors: "rgbyop", shots: 50, hard: 2, eggs: [0.05, 0.2, 0.35], seed: 554340, rows: [F9, "vvvvvvvv", F9, "*i*ss*i*", "**t***t**", "*R****G*", F9, "v******v", F9, F8] },
  // 71-80, everything together
  { colors: "rgbyop", shots: 65, seed: 562262, rows: [F9, "*i*vv*i*", "**s***s**", "*t****t*", F9, F8] },
  { colors: "rgbyop", shots: 62, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 570179, rows: [F9, F8, "x*iiiii*x", "*s*RR*s*", F9, "t*v**v*t", F9, F8] },
  { colors: "rgbyo", shots: 48, seed: 578094, rows: [F9, F8, "**i*s*i**", ".******.", "..*****.."] },
  { colors: "rgbyop", shots: 72, seed: 586013, rows: [F9, "*v****v*", "**x*s*x**", "*i*tt*i*", F9, F8, F9] },
  { colors: "rgbyop", shots: 54, hard: 2, eggs: [0.05, 0.2, 0.35], seed: 593936, rows: [F9, "*s*ii*s*", "t*******t", "*vR**Bv*", F9, "*i*tt*i*", F9, "s******s", F9, F8] },
  { colors: "rgbyop", shots: 63, seed: 601845, rows: [F9, F8, "*i*****i*", "**s**s**", F9, "*v****v*", F9, F8] },
  { colors: "rgbyop", shots: 66, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 609773, rows: [F9, "iiiiiiii", F9, "*t*vv*t*", F9, "*s****s*", F9, F8] },
  { colors: "rgbyo", shots: 54, seed: 617690, rows: [F9, F8, F9, "*s****s*", F9, F8] },
  { colors: "rgbyop", shots: 54, hard: 1, eggs: [0.1, 0.3, 0.5], seed: 625607, rows: [F9, "*v*xx*v*", "**i*s*i**", "*R*tt*G*", F9, "s*i**i*s", F9, F8, "..t***t.."] },
  { colors: "rgbyop", shots: 72, hard: 2, eggs: [0.05, 0.2, 0.35], seed: 633522, rows: [F9, "*i*ss*i*", "t*v***v*t", F8, "**PiYiB**", "*s*tt*s*", F9, "i*v**v*i", F9, F8] },
].map((l, i) => ({ ...l, n: i + 1, seed: l.seed || 7919 * (i + 1) }));

export const level = (n) => LEVELS[Math.min(Math.max(1, n | 0), LEVELS.length) - 1];
