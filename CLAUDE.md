# Working rules for this repo

The app (`app/`) will be turned into Figma frames and a Figma component library. Build it so that the step is direct: every
colour, text style and component in the app is one the Figma file will have, under the same name.

## The design system is the source

- Colours, type, sizes and motion live in `design-system/tokens.json`. `python3 tools/build.py` writes `design-system/tokens.css`;
  never edit that file. `--check` fails when a generated file is out of date, and when the app or website uses a design variable
  tokens.css does not define (`var(--p-…)` and the rest): an unknown name silently draws nothing.
- **Palette only.** Every fill, stroke, text colour, gradient stop and shadow is a palette colour (`var(--p-<name>)`, Figma
  `<group>/<shade>`), including the alpha ones (`alpha/white-30`). No hex in CSS or JS and no colour keywords (a mask's `black` is not a colour). A palette
  colour at an opacity is fine (`color-mix(in srgb, var(--p-x) 40%, transparent)`: in Figma, the variable with an opacity); a mix
  of two palette colours is not. A new colour goes into the palette only when a new state needs one it does not have.
- **Type styles only.** Baloo 2 in Bold (700) and ExtraBold (800) at the sizes in tokens.json, as the classes
  `t-<weight>-<size>` (`t-extrabold-36`, `t-extrabold-20`, `t-bold-14`). No other size or weight; a text takes the nearest style.
  Figma names them `Baloo 2/ExtraBold/36` and so on.
- The stage is 393 points wide and scaled to the window: 1 CSS px = 1 Figma pt. Sizes in CSS are the Figma sizes.

## Components

- `design-system/components.md` lists every Figma component, its properties and the function that draws it. A component is one
  exported function (or one function in a screen file) and is drawn by calling it everywhere; never copy its markup.
- Properties, not variants, where only a part shows or hides or a text changes (a boolean, a text property). A variant only
  where the layout or the drawing changes (`Dragon` Mood, `Button` Kind).
- What is on more than one screen is one component (the coin capsule, the egg row, the banner, the popup frame).

## Frames

- `design-system/frames.json` lists every frame; `app/src/core/frames-run.js` has one setup per frame (build.py checks they
  match), and the app opens on it at `?frame=<id>`. A frame is a fixed picture: seeded levels, sample progress set in the setup,
  never written to the phone's save, no sound.
- A new screen, popup or state worth designing gets its frame in both files, then shows on the website and in the debug panel.
- Keep states to what a designer needs: none, some, all (the egg bar: start, two eggs in reach, low on shots), not every step.

## The game

- The rules follow the game design document (Bubble Burst: Dragon Rescue, draft v0.1). Every tunable number is in
  `app/src/core/config.js` (the remote config's defaults); the debug panel changes them at run time. Never hard-code one.
- Analytics events are the GDD's (`app/src/core/analytics.js`): name and parameters as the document has them.
- Levels are data (`app/src/game/levels.js`): rows of cells, seeded, checked to have no floating bubbles.

## Art

- Illustrations (the dragon, eggs, coin, chest, level bubbles, the flame, powerup icons, the sky) are pictures once painted: Figma image
  fills, no tokens. `design-system/art.json` holds each one's prompt and size; `app/src/ui/art.js` draws the SVG stand-in until
  `app/art/<id>.png` exists.

## Quality

- Game UI: big tap targets (44 pt at least, the main button 64), the main action at the bottom in reach of a thumb, one primary
  button per popup, outlined titles that read on any background, feedback on every tap (sound, a press, a sparkle).
- Respect `prefers-reduced-motion` and the sound, music and vibration settings.
- Check a change on the frames it touches: run the site (`python3 tools/build.py --serve`) and look at `?frame=<id>`.
