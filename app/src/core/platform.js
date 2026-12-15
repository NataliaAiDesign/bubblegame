/* Where the game is running (in the website's phone, as a design frame, set to reduce motion), and a tick under the finger.
   Everything here fails quietly where a browser does not have it. */
// framed: by the website's phone (its Screens section), or anything else
export const framed = window.parent !== window;
// still: a design frame (?frame=<id>), a fixed picture, so nothing plays out on it (no motion, no sound, nothing saved)
export const frameId = new URLSearchParams(location.search).get("frame");
export const still = frameId !== null;

// a light tick, where the phone can (Android; iOS has no web vibration). The game's Settings can turn it off (core/save.js passes it in).
export function tick(ms = 8, on = true) { if (!on) return; try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

// the phone is set to reduce motion: no flying, counting or bouncing, only the end of it. Asked each time, as it can change.
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
