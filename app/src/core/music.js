/* Music: two themes, synthesised (Web Audio) like the sound effects until the real score is in. "home", a music-box lullaby in 3/4
   for the moonlit lake of the journey map; "game", a bouncy tune in 4/4 for a level. The app asks for the theme of the screen on top
   (main.js: music.play("home")); the themes crossfade, dip under a popup, go quiet for an ad, follow Settings' Music switch, stop while the app is in the background,
   and never play in a frame. Browsers allow sound only after the player's first touch, so the map's theme starts there.
   Volume, the dip, the fade and the tempos are remote config (core/config.js: music). */
import { save } from "./save.js";
import { config } from "./config.js";
import { popups } from "./popups.js";
import { ads } from "./ads.js";
import { audioContext } from "./sound.js";
import { still } from "./platform.js";

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/* ---- Instruments: one note each, at time t, into a track: its dry path and a send to the reverb. ---- */
function out(track, node, send) {
  node.connect(track.dry);
  if (send) { const s = track.ctx.createGain(); s.gain.value = send; node.connect(s).connect(track.wet); }
}
function shape(g, t, peak, attack, len) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
}
const INSTRUMENTS = {
  // a music box: a sine and its overtones, the upper ones dying first
  bell(tr, t, m, len, vel) {
    const ctx = tr.ctx, g = ctx.createGain();
    shape(g, t, vel, 0.004, len);
    for (const [mul, amp, ring] of [[1, 1, 1], [2, 0.3, 0.4], [3.01, 0.12, 0.2], [4.17, 0.05, 0.12]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.value = hz(m) * mul;
      og.gain.setValueAtTime(amp, t); og.gain.exponentialRampToValueAtTime(0.0001, t + len * ring);
      o.connect(og).connect(g); o.start(t); o.stop(t + len + 0.05);
    }
    out(tr, g, 0.55);
  },
  // a soft string pad: two detuned saws through a low filter, swelling in and out
  pad(tr, t, m, len, vel) {
    const ctx = tr.ctx, g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 850; f.Q.value = 0.4;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + Math.min(0.6, len / 2));
    g.gain.setValueAtTime(vel, t + len);
    g.gain.linearRampToValueAtTime(0.0001, t + len + 0.9);
    for (const cents of [-8, 8]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth"; o.frequency.value = hz(m); o.detune.value = cents;
      o.connect(f); o.start(t); o.stop(t + len + 1);
    }
    f.connect(g); out(tr, g, 0.7);
  },
  // a round bass
  bass(tr, t, m, len, vel) {
    const ctx = tr.ctx, g = ctx.createGain(), o = ctx.createOscillator(), f = ctx.createBiquadFilter();
    o.type = "triangle"; o.frequency.value = hz(m);
    f.type = "lowpass"; f.frequency.value = 700;
    shape(g, t, vel, 0.01, len);
    o.connect(f).connect(g); o.start(t); o.stop(t + len + 0.05);
    out(tr, g, 0.1);
  },
  // the tune's lead: a plucked, bright note that softens as it sounds
  pluck(tr, t, m, len, vel) {
    const ctx = tr.ctx, g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = "lowpass"; f.Q.value = 2;
    f.frequency.setValueAtTime(4200, t); f.frequency.exponentialRampToValueAtTime(1100, t + 0.25);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + 0.005);
    g.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.16);
    g.gain.setValueAtTime(vel * 0.35, t + Math.max(0.17, len));
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.17, len) + 0.14);
    for (const [type, amp, cents] of [["triangle", 1, 0], ["square", 0.18, 6]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = hz(m); o.detune.value = cents; og.gain.value = amp;
      o.connect(og).connect(f); o.start(t); o.stop(t + len + 0.3);
    }
    f.connect(g); out(tr, g, 0.3);
  },
  // a wooden mallet for the off-beat chords
  marimba(tr, t, m, len, vel) {
    const ctx = tr.ctx, g = ctx.createGain();
    shape(g, t, vel, 0.003, 0.35);
    for (const [mul, amp, ring] of [[1, 1, 0.35], [3.9, 0.25, 0.08]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.value = hz(m) * mul;
      og.gain.setValueAtTime(amp, t); og.gain.exponentialRampToValueAtTime(0.0001, t + ring);
      o.connect(og).connect(g); o.start(t); o.stop(t + 0.4);
    }
    out(tr, g, 0.25);
  },
  kick(tr, t, _m, _len, vel) {
    const ctx = tr.ctx, g = ctx.createGain(), o = ctx.createOscillator();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    shape(g, t, vel, 0.002, 0.2);
    o.connect(g); o.start(t); o.stop(t + 0.22);
    out(tr, g, 0);
  },
  // noise through a filter: a shaker (high) or a finger snap (mid)
  shaker(tr, t, _m, _len, vel) { noise(tr, t, vel, "highpass", 7000, 0.05, 0.05); },
  snap(tr, t, _m, _len, vel) { noise(tr, t, vel, "bandpass", 1900, 0.09, 0.3); },
};
function noise(tr, t, vel, type, freq, len, send) {
  const ctx = tr.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = tr.noise; f.type = type; f.frequency.value = freq; f.Q.value = type === "bandpass" ? 1.4 : 0.7;
  shape(g, t, vel, 0.002, len);
  src.connect(f).connect(g); src.start(t, Math.random() * 0.5); src.stop(t + len + 0.02);
  out(tr, g, send);
}

/* ---- The themes: a bar at a time. A chord is its notes (MIDI numbers); a tune is [step, note, steps long] per bar. ---- */
const HOME_CHORDS = {
  F: [53, 57, 60, 64], CE: [52, 55, 60, 67], Dm: [50, 57, 60, 65], Bb: [46, 53, 57, 62], C: [48, 55, 60, 64],
  Am: [45, 52, 57, 60], Gm: [43, 50, 55, 58], C7: [48, 55, 58, 64],
};
const HOME_BASS = { F: 41, CE: 40, Dm: 38, Bb: 46, C: 36, Am: 45, Gm: 43, C7: 36 };
const HOME_BARS = ["F", "CE", "Dm", "Bb", "F", "C", "Bb", "C", "Dm", "Am", "Bb", "F", "Gm", "C", "F", "C7"];
const HOME_TUNE = [
  [[0, 81, 2], [2, 79, 1], [3, 77, 3]], [[0, 79, 2], [2, 76, 1], [3, 72, 3]], [[0, 74, 2], [2, 77, 2], [4, 81, 2]], [[0, 77, 4], [4, 74, 2]],
  [[0, 81, 2], [2, 84, 1], [3, 81, 3]], [[0, 79, 2], [2, 81, 1], [3, 79, 1], [4, 76, 2]], [[0, 77, 2], [2, 74, 2], [4, 77, 2]], [[0, 79, 6]],
  [[0, 81, 2], [2, 82, 1], [3, 81, 3]], [[0, 84, 2], [2, 81, 4]], [[0, 74, 2], [2, 77, 2], [4, 82, 2]], [[0, 81, 6]],
  [[0, 79, 2], [2, 82, 1], [3, 79, 3]], [[0, 76, 2], [2, 79, 2], [4, 84, 2]], [[0, 81, 3], [3, 79, 1], [4, 77, 2]], [[0, 76, 4], [4, 79, 2]],
];

const GAME_CHORDS = {
  C: [60, 64, 67], Am: [57, 60, 64], F: [57, 60, 65], G: [55, 59, 62], Dm: [57, 62, 65], Em: [55, 59, 64], G7: [55, 59, 65],
};
const GAME_BASS = { C: 48, Am: 45, F: 41, G: 43, Dm: 50, Em: 40, G7: 43 };
const GAME_BARS = ["C", "Am", "F", "G", "C", "Am", "Dm", "G", "F", "G", "Em", "Am", "Dm", "G", "C", "G7"];
const GAME_TUNE = [
  [[0, 76, 2], [2, 79, 2], [4, 84, 3], [8, 79, 2], [10, 84, 2], [12, 88, 4]],
  [[0, 81, 2], [2, 79, 2], [4, 76, 2], [6, 72, 2], [8, 72, 4], [12, 76, 4]],
  [[0, 77, 2], [2, 81, 2], [4, 84, 2], [6, 81, 2], [8, 81, 3], [11, 79, 1], [12, 77, 4]],
  [[0, 74, 2], [2, 79, 2], [4, 83, 4], [8, 79, 2], [10, 74, 2], [12, 71, 4]],
  [[0, 76, 2], [2, 79, 2], [4, 84, 3], [8, 88, 2], [10, 86, 2], [12, 84, 4]],
  [[0, 81, 3], [3, 84, 1], [4, 81, 2], [6, 79, 2], [8, 76, 4], [12, 72, 4]],
  [[0, 74, 2], [2, 77, 2], [4, 81, 2], [6, 77, 2], [8, 74, 2], [10, 77, 2], [12, 81, 4]],
  [[0, 79, 2], [2, 83, 2], [4, 86, 4], [8, 83, 2], [10, 79, 2], [12, 74, 2], [14, 71, 2]],
  [[0, 84, 4], [4, 81, 2], [6, 77, 2], [8, 81, 4], [12, 84, 4]],
  [[0, 86, 4], [4, 83, 2], [6, 79, 2], [8, 83, 8]],
  [[0, 83, 2], [2, 79, 2], [4, 76, 2], [6, 79, 2], [8, 83, 4], [12, 88, 4]],
  [[0, 84, 6], [6, 81, 2], [8, 76, 8]],
  [[0, 77, 2], [2, 81, 2], [4, 86, 2], [6, 84, 2], [8, 81, 2], [10, 77, 2], [12, 74, 4]],
  [[0, 79, 2], [2, 83, 2], [4, 86, 2], [6, 88, 2], [8, 86, 4], [12, 83, 4]],
  [[0, 84, 4], [4, 79, 2], [6, 76, 2], [8, 72, 4], [12, 76, 2], [14, 79, 2]],
  [[0, 77, 3], [3, 76, 1], [4, 74, 4], [8, 71, 2], [10, 74, 2], [12, 77, 2], [14, 79, 2]],
];

const THEMES = {
  // 3/4 in eighths: the pad holds the chord, the bass rocks root and fifth, the music box climbs and falls; every other time round
  // the bells sing the tune over it.
  home: {
    bpm: () => config.get().music.homeBpm, steps: 6, per: 2,
    bar(tr, i, t, step) {
      const n = i % 16, pass = Math.floor(i / 16) % 2, name = HOME_BARS[n], chord = HOME_CHORDS[name], bar = step * 6;
      chord.forEach((m) => INSTRUMENTS.pad(tr, t, m, bar, 0.022));
      INSTRUMENTS.bass(tr, t, HOME_BASS[name], step * 3.5, 0.16);
      INSTRUMENTS.bass(tr, t + step * 4, HOME_BASS[name] + 7, step * 2, 0.08);
      [1, 2, 3, 2, 3, 2].forEach((k, s) => {
        const up = s === 3 ? 24 : 12;
        INSTRUMENTS.bell(tr, t + s * step, chord[k] + up, 1.1, s === 0 ? 0.045 : 0.03);
      });
      if (pass === 0) for (const [s, m, len] of HOME_TUNE[n]) INSTRUMENTS.bell(tr, t + s * step, m + 12, Math.max(1.4, len * step * 1.6), 0.07);
    },
  },
  // 4/4 in sixteenths: a bouncing bass, mallet chords on the off-beats, a soft kick, shaker and snap, and the plucked tune; the
  // second time round the tune rests for eight bars and the music box answers.
  game: {
    bpm: () => config.get().music.gameBpm, steps: 16, per: 4,
    bar(tr, i, t, step) {
      const n = i % 16, pass = Math.floor(i / 16) % 2, name = GAME_BARS[n], chord = GAME_CHORDS[name], root = GAME_BASS[name];
      for (const [s, m, len, v] of [[0, root, 3, 0.2], [6, root, 1, 0.12], [8, root + 7, 3, 0.17], [12, root + 12, 2, 0.13], [14, root + 7, 2, 0.12]]) {
        INSTRUMENTS.bass(tr, t + s * step, m, len * step, v);
      }
      for (const s of [4, 12]) chord.forEach((m) => INSTRUMENTS.marimba(tr, t + s * step, m, 0.3, 0.035));
      for (const s of [0, 8]) INSTRUMENTS.kick(tr, t + s * step, 0, 0, 0.32);
      if (n % 4 === 3) INSTRUMENTS.kick(tr, t + 14 * step, 0, 0, 0.18);
      for (let s = 0; s < 16; s += 2) INSTRUMENTS.shaker(tr, t + s * step, 0, 0, s % 4 === 2 ? 0.05 : 0.025);
      for (const s of [4, 12]) INSTRUMENTS.snap(tr, t + s * step, 0, 0, 0.06);
      const sing = pass === 0 || n >= 8;
      if (sing) for (const [s, m, len] of GAME_TUNE[n]) INSTRUMENTS.pluck(tr, t + s * step, m, len * step, 0.075);
      else [0, 1, 2, 1].forEach((k, j) => INSTRUMENTS.bell(tr, t + (j * 4 + 2) * step, chord[k] + 12, 0.8, 0.035));
    },
  },
};

/* ---- The player ---- */
let ctx = null, master = null, verb = null, noiseBuf = null;
let wanted = null, track = null, timer = 0;

// the mix: every track into one gain, through a gentle compressor; the reverb's send comes back into the same gain
function mixer(c) {
  const comp = c.createDynamicsCompressor(), gain = c.createGain(), reverb = c.createConvolver();
  comp.threshold.value = -20; comp.ratio.value = 3;
  gain.connect(comp).connect(c.destination);
  reverb.buffer = impulse(c, 2.6); reverb.connect(gain);
  return { gain, reverb };
}
function setup(c) {
  if (ctx === c) return;
  ctx = c;
  ({ gain: master, reverb: verb } = mixer(c));
  master.gain.value = 0;
  noiseBuf = whiteNoise(c);
}
function impulse(c, secs) {
  const len = Math.floor(c.sampleRate * secs), buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  return buf;
}
function whiteNoise(c) {
  const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
function newTrack(c, name, destination, reverb, at) {
  const dry = c.createGain(), wet = c.createGain();
  dry.connect(destination); wet.connect(reverb);
  return { ctx: c, name, theme: THEMES[name], dry, wet, noise: noiseBuf || whiteNoise(c), bar: 0, next: at };
}
function fadeTo(tr, value, secs) {
  const t = tr.ctx.currentTime;
  for (const g of [tr.dry.gain, tr.wet.gain]) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(value, t + secs); }
}
function retire(tr, secs) {
  fadeTo(tr, 0, secs);
  setTimeout(() => { tr.dry.disconnect(); tr.wet.disconnect(); }, secs * 1000 + 100);
}
function schedule(tr, horizon) {
  while (tr.next < horizon) {
    const theme = tr.theme, beat = 60 / theme.bpm();
    // home: 3 beats a bar in six eighths; game: 4 beats in sixteen sixteenths
    const step = theme.steps === 6 ? beat / 2 : beat / 4;
    theme.bar(tr, tr.bar, tr.next, step);
    tr.next += step * theme.steps;
    tr.bar++;
  }
}

function level() {
  const m = config.get().music;
  return m.volume * (popups.name ? m.duck : 1) * (ads.current ? 0 : 1);
}
function tick() {
  const playing = wanted && save.settings.music && !still && !document.hidden;
  const c = playing ? audioContext() : ctx;
  if (!c) return;
  setup(c);
  master.gain.setTargetAtTime(playing ? level() : 0, c.currentTime, 0.12);
  const fade = config.get().music.fadeMs / 1000;
  if (!playing) {
    if (track) { retire(track, fade); track = null; }
    return;
  }
  if (!track || track.name !== wanted) {
    if (track) retire(track, fade);
    track = newTrack(c, wanted, master, verb, c.currentTime + 0.1);
    track.dry.gain.value = track.wet.gain.value = 0;
    fadeTo(track, 1, fade);
  }
  if (track.next < c.currentTime) track.next = c.currentTime + 0.05;   // back from the background: carry on from now
  schedule(track, c.currentTime + 0.6);
}

export const music = {
  /** The theme for the screen on show: "home", "game", or null for none. */
  play(name) {
    wanted = name;
    if (!timer && !still) {
      timer = setInterval(tick, 150);
      for (const store of [save, config, popups, ads]) store.subscribe(tick);
      document.addEventListener("visibilitychange", tick);
      // the first touch is what lets a browser make sound: start then, inside the gesture (iOS needs it there)
      for (const type of ["pointerdown", "pointerup", "keydown"]) addEventListener(type, tick, { capture: true, passive: true });
    }
    tick();
  },
  /** Render a theme into any audio context from bar 0 for secs seconds: into an OfflineAudioContext, to listen to it as a file (how
      the themes are checked and shared before they go in). */
  render(c, name, secs) {
    const { gain, reverb } = mixer(c);
    gain.gain.value = config.get().music.volume;
    schedule(newTrack(c, name, gain, reverb, 0.05), secs);
  },
};
