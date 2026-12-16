# Bubble Burst: Dragon Rescue

A dragon-themed bubble shooter for phones, by Bluetile Games. This repository holds the playable web app, the website that
presents it, and the design system both are built from, ready to be turned into Figma frames.

- **The game** (`app/`): match 3 or more bubbles of a colour to pop them; bubbles left hanging drop. Win with shots to spare to
  rescue up to 3 dragon eggs. A journey map of 80 levels up a moonlit lake (Normal, Hard and Super hard), five powerups,
  six obstacles (chains, rocks, ice, thorns, shifting bubbles, vines), the Egg Chest, coins, rewarded and interstitial ads (simulated), music and sound (synthesised stand-ins), Settings and a debug panel. The rules come from the game design document
  (draft v0.1).
- **The website** (`website/index.html`): what the game is, a playable phone, every screen as it will be in Figma, and the palette
  and type.
- **The design system** (`design-system/`): `tokens.json` (colours, type, sizes, motion), `frames.json` (every Figma frame),
  `components.md` (every Figma component), `art.json` (the painted artwork and its prompts).

## Run it

No build step and no packages: the app is ES modules with Preact and htm vendored in `app/vendor/`.

```bash
python3 tools/build.py --serve
```

Then open http://localhost:4177/ for the website and http://localhost:4177/app/ for the game. `tools/build.py` writes the
generated files (`design-system/tokens.css`, `app/src/frames.js`, `app/src/art-made.js` and the website's palette, type and
screens blocks) and, with `--site`, the deployable `dist/`. `--check` fails when a generated file is out of date, which is what
CI runs.

## Frames for Figma

Every screen and state worth a Figma frame is in `design-system/frames.json`, and the app opens on any of them:
`app/?frame=<id>` (for example `app/?frame=game-aim` or `app/?frame=complete`). A frame is always the same picture: the levels
are seeded and the sample progress is set in `app/src/core/frames-run.js`, never saved to the phone. The stage is 393 points
wide (iPhone 15/16) and scaled to the window, so 1 CSS pixel is 1 Figma point; a frame is 393 x 852.

The website's Screens section shows them all. The debug panel lists them too (Settings, tap the version 5 times).

To export the screens, component variants, and design tokens as editable Figma layers, install Pillow and Playwright,
then run the exporter. The game bundles Baloo 2 for offline play and capture.

```bash
python3 -m pip install Pillow playwright
python3 -m playwright install chromium
python3 tools/figma_export.py
```

The exporter writes `dist/bubble-burst-figma.zip`. Extract the ZIP, open your target file in Figma Desktop, and choose
**Plugins → Development → Import plugin from manifest**. Select `manifest.json`, then run **Bubble Burst: Dragon Rescue Import**.
The import adds one page, Bubble Burst, organised like the studio's template page ("Page  template") and at its sizes: Assets
to export (the painted artwork as image components), Components, UI screens (the template's screens, each a 1080 x 1920 component:
the app on a 16:9 phone, 393 x 699 points, scaled by 1080 / 393) and Visualization (the same screens as instances at 1080 x 2400
and at the tablet's 1440 x 1920). The screens the template has no counterpart for follow under Bubble Burst only, with their own
Visualization. Each layer carries constraints (`tools/figma/adapt.py`): the vertical ones read from a second capture at 393 x 873,
so a 1080 x 2400 instance lays out like the app on a 20:9 phone. Labels use editable Baloo 2 text; when the file has the template
page, the screens use its buttons (Btn_green, Btn_ad, Btn_close...) and its page colour, titles and Visualization frame. The plugin runs offline. Use `--output` to choose where the ZIP is saved or `--chromium` to use a local Chromium binary.

Claude can also write the screens straight into a Figma file through the Figma MCP, drawn the way the studio's own screens are:
each frame a plain 393 x 873 frame (the app's own points on a 20:9 phone, so every size and text style is the app's whole
number) of absolutely placed layers, no auto layout (a page that scrolls, the shop, is drawn as tall as its whole list),
the art as image fills, the text on the `Baloo 2/...` text styles and the colours bound to the palette's variables. A popup frame
keeps the screen under it, then the scrim and the popup. `node tools/figma/screens_capture.js` captures the frames from the
running site, `python3 tools/figma/screens_pack.py` packs them with the renderer (`tools/figma/screens.js`) into files Claude
uploads and runs in the Figma file, one batch of screens at a time (see the top of `screens_pack.py`).

## Levels

The levels are data in `app/src/game/levels.js`: a board drawn as text (the header lists the cells: colours, chains, rocks, ice,
thorns, shifting bubbles, vines), the colours, the shots and the difficulty (`hard: 1` Hard, `hard: 2` Super hard). `tools/build.py`
checks every board can be played. The level tester plays them with the game's own rules, a bot that aims every shot it can and
takes the best one, many times over:

```bash
node tools/levels_sim.mjs 31 80
```

It prints the shots each level gives, the shots the bot needed (median and percentiles), its wins, its eggs, and how much of the
board the luckiest first shot takes. The bot plays better than most people, so it compares levels rather than judging one: a
level's shots are set from what the bot needs (about twice its median for a Normal level, between its 75th and 90th percentile for
a Hard one, a little over its median for a Super hard one), and its seed (which colour each `*` gets) is picked so the boards'
work grows from level to level.

## Artwork

Until the painted art exists, the dragon, eggs, coin, chest, level bubbles and powerup icons are drawn as SVG in the palette's
colours (`app/src/ui/art.js`), so every screen works. `design-system/art.json` lists each painted piece with its prompt and the
size the app draws it at. To make them:

- with an OpenAI API key: `python3 tools/art.py --missing` (see the top of `tools/art.py`; in a Claude Code cloud session,
  add the key as a network secret for `api.openai.com` in the environment's settings), or
- by hand: paste the style line and an asset's prompt into ChatGPT and save the picture as `app/art/<id>.png`.

Then run `python3 tools/build.py`: the app uses each picture that exists and the SVG for the rest.

A few pictures are parts cut out of another, so they lie over it exactly as it moves (`"from"` in `art.json`; `art.py` does not
paint them). After a new `hatchling-bubble.png`, run `python3 tools/cut_hatchling.py` for the bubble, egg, shell and cap that the
first launch's story pops and breaks.

## Layout

```
app/                 the game (index.html, styles: styles.css, ui.css, home.css, intro.css, game.css, popups.css, shop.css)
  src/main.js        the stage, the routes (/ the journey map, /play/<n> a level, /shop the shop), the popups and the ad layer
  src/core/          stage scaling, navigation, save, config (remote config defaults), analytics, ads, the shop's catalogue and purchases, sound, music, frames
  src/game/          levels.js (the 80 levels), board.js (the hex grid and a shot's rules), engine.js (the game's state)
  src/screens/       home.js (the journey map), intro.js (the first launch's story on it), game.js (gameplay), shop.js (the shop),
                     popups.js (popups, Settings and Debug)
  src/ui/            kit.js (buttons, capsules, bubbles, toggles), art.js (the illustrations), popup.js, ad-layer.js
design-system/       tokens.json, frames.json, components.md, art.json; tokens.css is generated
website/index.html   the website
tools/               build.py, art.py, cut_hatchling.py (the hatchling's moving parts), make_icons.js (the app icons),
                     levels_sim.mjs (the level tester: a bot plays the levels to see how hard each one is)
.claude/             skills, agents and commands for Claude Code (copied from the BestPlay design system)
```

## Deploy

`.github/workflows/pages.yml` checks the generated files, builds `dist/` and deploys it to GitHub Pages on a push to `main`
(turn Pages on in the repository's settings, source: GitHub Actions).
