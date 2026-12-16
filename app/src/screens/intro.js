/* The story of a first launch, on the journey map. The loading screen fades, and the baby dragon it showed, peeking out of its egg in
   a bubble, floats on over the lake: "A baby dragon is trapped! Tap the bubble to set it free". A tap, and the bubble bursts; the egg
   drops a little and shakes, cracks, and the dragon flies out of its shell (the shell and its cap fall away into the lake). It thanks
   you, and asks you to help it rescue the other dragon eggs trapped in bubbles. Then the levels appear, level 1 first, and the dragon
   swoops down to level 1, taps it open (it turns gold; Settings, the coins, the Egg Chest and PLAY come in, and PLAY bounces), waves
   and flies off. Once: a new player sees it, then save.see("intro") (at its end, or when the map is left before it).

   The beats (story.beat), each a state of the screen; the ones a designer needs have their frame (design-system/frames.json):
     bubble   the bubble floats, the caption over it, a hand tapping it: it waits for a tap        frame intro-bubble
     pop      it bursts; the egg drops a little and shakes, cracking                                frame intro-pop
     hatch    the dragon flies out of its shell to its perch on the left; the shell and its cap fall frame intro-hatch
     thanks   it waves: "Yay, I'm free! Thank you!"                                                  frame intro-freed
     rescue   "More dragon eggs are trapped in bubbles. Let's rescue them together!"               frame intro-rescue
     levels   the levels appear, level 1 first
     fly      the dragon swoops down to level 1 and taps it
     open     level 1 opens, the map's controls come in; the dragon waves and flies off              frame intro-level
   This file draws the story's own things over the map (Intro): the bubble, the caption, the hand, what the dragon says. The journey
   map (screens/home.js) plays the beats, as the map, its levels and its flying dragon are its own. A tap moves the talk on; frames hold
   a beat still. With reduced motion the story is the same, its beats shown rather than played out.
   Figma: Hatchling, Intro/Caption, Intro/Speech, Hand, and the map's Dragon (Pose=Flying). */
import { html, useLayoutEffect, useRef } from "../../vendor/htm-preact.js";
import { createStore } from "../core/store.js";
import { save } from "../core/save.js";
import { still } from "../core/platform.js";
import { track } from "../core/analytics.js";
import { Hatchling } from "../ui/art.js";
import { Hand } from "../ui/kit.js";

export const BEATS = ["bubble", "pop", "hatch", "thanks", "rescue", "levels", "fly", "open"];
// how long each beat lasts on its own (ms); bubble waits for its tap, and fly for the dragon to reach the level
export const BEAT_MS = { pop: 1350, hatch: 1100, thanks: 2300, rescue: 3400, levels: 750, open: 2900 };
// the dragon's perch while it talks: the top left of the map's flying dragon (135 points wide), on the stage
export const PERCH = { x: 28, y: 312 };
const TALK = {
  thanks: "Yay, I’m free! Thank you!",
  rescue: "More dragon eggs are trapped in bubbles. Let’s rescue them together!",
};

const store = createStore();
let beat = null;
export const story = {
  subscribe: store.subscribe,
  get version() { return store.version; },
  get beat() { return beat; },
  /** the beat is before b (the story is on, and has not reached it yet) */
  before: (b) => !!beat && BEATS.indexOf(beat) < BEATS.indexOf(b),
  /** a new player, on their first look at the map (a frame sets its own beat) */
  get due() { return !still && save.level === 1 && !save.seen("intro"); },
  go(b) {
    if (b === beat) return;
    if (!still && b === "bubble") track("ftue_action", { action: "intro_shown" });
    if (!still && b === "pop") track("ftue_action", { action: "bubble_popped" });
    beat = b; store.emit();
  },
  /** the story is over (done, or the map was left before its end): never again */
  end() {
    if (!beat) return;
    if (!still) { track("ftue_action", { action: beat === "open" ? "intro_done" : "intro_left", beat }); save.see("intro"); }
    beat = null; store.emit();
  },
};
if (story.due) beat = "bubble";   // it starts under the loading screen, so the bubble is there as it fades

// the droplets the bubble bursts into, around its rim: angle (deg), size (pt), how far out they fly (pt)
const DROPS = [[-80, 22, 52], [-52, 14, 70], [-20, 19, 48], [8, 12, 74], [34, 21, 56], [62, 15, 66], [96, 18, 50], [128, 13, 72],
  [154, 22, 54], [182, 14, 68], [210, 18, 58], [238, 12, 76], [266, 17, 60]];

/** Intro/Caption: the story's line over the map: an outlined title and a line under it */
const Caption = ({ title, text }) => html`<div class="intro-caption" role="status">
  <h2 class="t-extrabold-36 outlined">${title}</h2><p class="t-extrabold-20 outlined">${text}</p></div>`;

/** Intro/Speech: what the dragon says, in a white bubble whose tail points down at it */
export const Speech = ({ text, cls = "" }) => html`<p class=${"speech t-extrabold-20 " + cls} role="status">${text}</p>`;

/** The story's things over the map, for beats bubble to rescue: up, once the loading screen has gone; onPop, the bubble's tap;
    onNext, a tap while the dragon talks */
export function Intro({ beat, up, onPop, onNext }) {
  const hero = useRef(null);
  // the bubble carries on from the loading screen's: the same picture in the same place, bobbing in step with it
  useLayoutEffect(() => {
    const a = document.querySelector("#splash .hatchling")?.getAnimations?.()[0], b = hero.current?.querySelector(".hatchling")?.getAnimations?.()[0];
    if (a && b && a.currentTime != null) b.currentTime = a.currentTime;
  }, []);
  const talk = TALK[beat], popping = beat === "bubble" || beat === "pop" || beat === "hatch";
  return html`<div class=${`intro beat-${beat}${up ? " up" : ""}`} onClick=${beat === "bubble" ? onPop : talk ? onNext : undefined}>
    ${(beat === "bubble" || beat === "pop") && html`<${Caption} title="A baby dragon is trapped!" text="Tap the bubble to set it free" />`}
    ${popping && html`<div class="intro-hero" ref=${hero}>
      <button class="intro-bubble" disabled=${beat !== "bubble"} aria-label="Pop the bubble to free the baby dragon"><${Hatchling} /></button>
      ${beat !== "bubble" && html`<span class="intro-burst" aria-hidden="true">${DROPS.map(([a, s, d]) =>
        html`<i style=${`--a:${a}deg;--s:${s}px;--d:${d}px`}></i>`)}</span>`}
      ${beat === "hatch" && html`<i class="glint big" aria-hidden="true"></i>`}
    </div>`}
    ${beat === "bubble" && html`<${Hand} cls="intro-hand" />`}
    ${talk && html`<${Speech} key=${beat} text=${talk} cls="intro-speech" />`}
  </div>`;
}
