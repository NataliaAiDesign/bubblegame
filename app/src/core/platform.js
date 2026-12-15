/* What the phone is (iOS or Android, installed from the home screen or in a browser tab, set to reduce motion), and a tick under the
   finger. Everything here fails quietly where a browser does not have it. */
const ua = navigator.userAgent;
export const isIOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/.test(ua);
// opened from the home screen (full screen or standalone), not in a browser tab
export const installed = matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
// framed: by the website's phone (its Screens section), or anything else
export const framed = window.parent !== window;
// still: a design frame (?frame=<id>), a fixed picture, so nothing plays out on it
export const still = new URLSearchParams(location.search).has("frame");

// a light tick, where the phone can (Android; iOS has no web vibration). The game's Settings can turn it off (core/save.js passes it in).
export function tick(ms = 8, on = true) { if (!on) return; try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

// the phone is set to reduce motion: no flying, counting or bouncing, only the end of it. Asked each time, as it can change.
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
