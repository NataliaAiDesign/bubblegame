/* Sound: small synthesised blips (Web Audio), so the game has its feedback before the real sound design is in. Settings can turn sound
   off (save.settings.sound). The music (core/music.js) plays through the same audio context and has its own switch. */
import { save } from "./save.js";
import { still } from "./platform.js";

let ctx = null;
export function audioContext() {
  // browsers only allow sound after the player has touched the page; until then (and in Figma frames) stay silent
  const ua = navigator.userActivation;
  if (!ctx && ua && !ua.hasBeenActive) return null;
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function blip(freq, dur = 0.08, type = "sine", gain = 0.08, slide = 0) {
  if (!save.settings.sound || still) return;   // a frame is a still picture: no sound
  const a = audioContext(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sound = {
  shoot: () => blip(520, 0.09, "triangle", 0.06, 260),
  land: () => blip(220, 0.06, "sine", 0.06),
  pop: (i = 0) => blip(660 + i * 40, 0.07, "sine", 0.05, 200),
  coin: (i = 0) => blip(990 + i * 35, 0.05, "triangle", 0.035),
  whoosh: () => blip(240, 0.3, "sine", 0.035, 420),
  unlock: () => { blip(523, 0.1, "sine", 0.06, 260); setTimeout(() => blip(1047, 0.24, "triangle", 0.045), 90); },
  drop: () => blip(300, 0.25, "sine", 0.04, -180),
  egg: () => { blip(880, 0.12, "triangle", 0.06); setTimeout(() => blip(1320, 0.18, "triangle", 0.05), 90); },
  tap: () => blip(440, 0.04, "square", 0.025),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.2, "triangle", 0.06), i * 110)),
  lose: () => [392, 330, 262].forEach((f, i) => setTimeout(() => blip(f, 0.25, "sine", 0.05), i * 140)),
  fire: () => blip(160, 0.4, "sawtooth", 0.05, 400),
  boom: () => blip(120, 0.35, "square", 0.06, -80),
  // the blockers (game/board.js): a bubble bursting on thorns (burst, below), ice thawing (crack, below), the shifting bubbles turning
  // and the vines growing
  shift: () => { blip(740, 0.07, "sine", 0.03, 300); setTimeout(() => blip(990, 0.08, "sine", 0.025, -200), 60); },
  grow: () => blip(180, 0.18, "triangle", 0.04, 140),
  // the first launch's story (screens/intro.js): the dragon's bubble bursting, its egg cracking, the dragon flying out, and its chirp as
  // it talks; burst and crack are the thorns' and the ice's too
  burst: () => { blip(1250, 0.08, "sine", 0.08, -800); setTimeout(() => blip(1800, 0.1, "triangle", 0.035, 700), 35); },
  crack: () => blip(170, 0.05, "square", 0.035, -60),
  hatch: () => [659, 880, 1175, 1568].forEach((f, i) => setTimeout(() => blip(f, 0.16, "triangle", 0.045, 120), i * 70)),
  chirp: () => { blip(1100, 0.08, "sine", 0.045, 500); setTimeout(() => blip(1450, 0.1, "sine", 0.04, 650), 95); },
};
