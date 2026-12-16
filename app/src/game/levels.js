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
   10 Fire breath, 14 Mega bubble, 15 chains, 25 rocks. The order of the levels would come from remote config.

   tools/build.py --check checks every level: rows of 9 and 8, known cells, colours from its own, nothing hanging loose at the start, and no
   rock in the top row (the ceiling would hold it for ever, and the board could never be cleared). */

export const LEVELS = [
  // Broad groups, two hanging wings, then a new colour separating the supports.
  { colors: "rgb", shots: 14, teach: "aim", rows: ["rrrgggrrr", "rrggggrr", "bbggrggbb", "bbgrrgbb", ".bbrrrbb.", "...rr..."] },
  { colors: "rgb", shots: 15, rows: ["gggbbbggg", "ggb..bgg", "rrb...brr", "brr..rrb", "bbb...bbb", ".gg..gg."] },
  { colors: "rgby", shots: 15, teach: "swap", rows: ["rrrbbbggg", "rrybbygg", ".yy...yy.", ".gg..rr.", "..gbbbr..", "...bb..."] },
  { colors: "rgby", shots: 17, rows: ["bbbyyyrrr", "byyggyyr", "ygygggyby", "gg.rr.bb", "rrg...gbb", "rrg..gbb"] },
  { colors: "rgby", shots: 19, rows: ["rrygggyrr", "ryyggyyr", ".bbryrbb.", ".bbrrbb.", "..gyyyg..", "..gggg..", "....b...."] },
  // Cut narrow bridges, use the side walls and open the central channel.
  { colors: "rgby", shots: 18, teach: "rainbow", rows: ["ggbrrrbgg", "gbbyybbg", ".rryyyrr.", ".grbbrg.", "..gbbbg..", "..gyyg..", "...rrr..."] },
  { colors: "rgbyo", shots: 22, rows: ["yyggrbboo", "oyg..bro", "oo.....rr", "gg....bb", ".gg...bb.", ".ry..yo.", ".rryyyoo."] },
  { colors: "rgbyo", shots: 20, teach: "plus10", rows: ["rr.bb.yy.", "r.bb.yy.", "gg.oo.rr.", "g.oo.rr.", "oo.gg.bb.", "o.gg.bb.", "yy.rr.gg."] },
  { colors: "rgbyo", shots: 22, rows: ["..brrrb..", ".bbggbb.", "yyggoggyy", "yyooooyy", ".rrbgbrr.", "..bbgb..", "...ggg..."] },
  { colors: "rgbyo", shots: 26, teach: "fire", rows: ["bbogggobb", "booyyoob", "ggyyryygg", "grrbbrrg", "oobbybboo", "ooryyroo", ".rrgggrr."] },
  { colors: "rgbyo", shots: 22, hard: true, rows: ["rbbgrgooy", "ryggooyy", ".yyborbb.", ".rboogr.", "rrg...goo", "bgg..gyo", "bb.....yy"] },
  { colors: "rgbyo", shots: 23, rows: ["rr.gg.bb.", "rygggybb", "yyborobyy", "ybboobby", ".ggrrrgg.", "..grrg..", "...ooo..."] },
  { colors: "rgbyo", shots: 23, rows: ["bbrr.yygg", "boorybbg", "goo...bbr", "gg....rr", "yyg...orr", "bygooorb", ".bbgggbb."] },
  { colors: "rgbyo", shots: 33, eggs: [0, 0.1, 0.25], teach: "mega", rows: ["yybogobyy", "ybbggbby", "rrogygorr", "rboyyobr", "gbooroobg", "ggyrrygg", ".yybbbyy.", "...bb..."] },
  // Chains anchor hanging islands. Break them in pairs or bypass the outer groups.
  { colors: "rgbyo", shots: 23, teach: "chains", rows: ["gggoooggg", "gyyooyyg", ".yyrrryy.", ".bbrrbb.", "..b.R.b..", "..orro..", "..oo.oo.."] },
  { colors: "rgbyo", shots: 34, eggs: [0, 0.1, 0.25], rows: ["yyggoggyy", "ybroorby", "bbrr.rrbb", "bYg..gYb", "gyg...gyg", "oog..goo", ".rr...rr."] },
  { colors: "rgbyop", shots: 26, rows: ["ppyygyypp", "pggooggp", "bbgo.ogbb", "brg..grb", ".rrppprr.", ".ybppby.", "..bbobb..", "...oo..."] },
  { colors: "rgbyop", shots: 25, rows: ["rrryyybbb", "rRyyYbbB", "ggg...ppp", "gg....pp", "ooo...rrr", "yob..pgy", "yybb.ppgg"] },
  { colors: "rgbyop", shots: 33, eggs: [0, 0.1, 0.25], hard: true, rows: ["pggoboyyr", "ppobbror", "yrPo.oGbb", "yrr..ggb", ".bbyoypp.", ".gbyyop.", ".ggR.ooy.", "..rr.yy."] },
  { colors: "rgbyop", shots: 32, eggs: [0, 0.1, 0.25], rows: ["gg.rrr.gg", "gyyppyyg", "bbyP.Pybb", ".roogor.", "..rooor..", ".bbggbb.", ".yyrpryy.", "...rr..."] },
  { colors: "rgbyop", shots: 29, rows: ["yggpprrbb", "yypproob", "..bbrryoo", "..gbbryy", ".ggoyyp..", "ppoogg..", "brPgg....", "brr....."] },
  { colors: "rgbyop", shots: 36, eggs: [0, 0.1, 0.25], rows: ["boppgppob", "booyyoob", ".rrybyrr.", "..RbbR..", ".ggpypgg.", "ggppyybb", "rryo.orbb", "yyoo.orr"] },
  { colors: "rgbyop", shots: 38, eggs: [0, 0.1, 0.25], rows: ["ggrrooyyb", "gBppbbYb", ".bpyybgg.", ".roYYog.", "rrogggopp", "bpGooGrb", "bbp...rrb"] },
  { colors: "rgbyop", shots: 32, eggs: [0, 0.1, 0.25], hard: true, rows: ["ppyygborr", "porggbbr", "ooryPyggo", ".ryppog.", ".bbRrooy.", "ggbrrbyy", "gppoobyrr", "pyo..yyr"] },
  // Rocks fall only when their supports disappear. Cut above the stone shelves.
  { colors: "rgbyop", shots: 30, teach: "rocks", rows: ["gggpppyyy", "gbbppbby", ".bbrrrbb.", ".xr..rx.", ".oo...oo.", ".gy..yg.", ".ggy.yygg"] },
  { colors: "rgbyop", shots: 39, eggs: [0, 0.1, 0.25], rows: ["rrggpggrr", "ryyppyyr", "oyxxbxxyo", "oobbbboo", ".ppgggpp.", ".rgoogr.", ".rrooorr.", "..yyyy.."] },
  { colors: "rgbyop", shots: 34, eggs: [0, 0.1, 0.25], rows: ["bbryyyrgg", "brRxxRrg", ".oogpgoo.", ".ggppgg.", "rrxbybxrr", "rybbbyyr", ".yyooopp.", "..goog.."] },
  { colors: "rgbyop", shots: 41, eggs: [0, 0.1, 0.25], rows: ["rr.bb.oyy", "pprbgooy", "pxrgggyxb", "ggR..Ybb", ".ggy.yyoo", ".boxxop.", "bboppporr", "byy..yyr"] },
  { colors: "rgbyop", shots: 35, eggs: [0, 0.1, 0.25], hard: true, rows: ["ogpprggby", "oYppogBy", "yyxrroxbb", "gbrryopp", ".bgYyBpg.", "bggxxbgg", "rrpo.obyy", "rpp..ooy"] },
  { colors: "rgbyop", shots: 48, eggs: [0, 0.1, 0.25], hard: true, rows: ["rrpygypbb", "rgPxxPgb", "oggypybbo", "oYbppbRo", "yyxgggxrr", "bpgoogpy", "bbroooyyp", ".rrbbpp."] },
].map((l, i) => ({ ...l, n: i + 1, seed: 7919 * (i + 1) }));

export const level = (n) => LEVELS[Math.min(Math.max(1, n | 0), LEVELS.length) - 1];
