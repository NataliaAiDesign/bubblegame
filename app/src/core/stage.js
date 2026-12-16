/* The stage: the app draws on a 393-point-wide frame, the width of the Figma frames, and that frame is scaled to fit the window. So a
   length in the app's CSS is a length in Figma: a 40 px bubble is a 40 pt bubble in the 393 x 852 frame.

   - On a phone (a tall window) the stage fills the width, and is as tall as the window allows (393 x 699 on a 16:9 phone, the 1080 x
     1920 Figma masters; 393 x 852 on an iPhone 15; 393 x 873 on a 20:9 one): the screens lay out top and bottom, and the middle (the
     playfield) takes what is left.
   - In a wide window (a desktop) the stage is a 393 x 852 column in the middle, scaled to the window's height.
   - The safe areas (the notch, the home bar) are measured in the window and given to the stage in its own points: --safe-t, --safe-b.

   The scale is on #stage as a CSS transform; toStage(clientX, clientY) turns a pointer's position into stage points. */
export const W = 393, H = 852;
const MIN_H = 680;   // shorter than this (a 16:9 phone is 699) at full width (a landscape or desktop window): show the compact portrait column or desktop stage

let scale = 1, left = 0;
const subs = new Set();

export function startStage(app, stage) {
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;top:0;left:0;" +
    "padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)";
  document.body.appendChild(probe);
  const fit = () => {
    const vw = app.clientWidth, vh = app.clientHeight;
    const cs = getComputedStyle(probe);
    const available = vh - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (available <= 0 || !vw) return;
    const s = Math.min(vw / W, available / (vh > vw ? MIN_H : H));
    const h = vh / s;
    scale = s; left = Math.max(0, (vw - W * s) / 2);
    stage.style.height = h + "px";
    stage.style.transform = `translate(${left}px, 0) scale(${s})`;
    stage.style.setProperty("--safe-t", parseFloat(cs.paddingTop) / s + "px");
    stage.style.setProperty("--safe-b", parseFloat(cs.paddingBottom) / s + "px");
    subs.forEach((f) => f());
  };
  fit();
  addEventListener("resize", fit);
  if (window.visualViewport) visualViewport.addEventListener("resize", fit);
}

/** a pointer's position (client px) in stage points, relative to an element of the stage */
export function toStage(el, clientX, clientY) {
  const r = el.getBoundingClientRect();
  return { x: (clientX - r.left) / scale, y: (clientY - r.top) / scale };
}

/** hear every change of the stage's size */
export function onStage(f) { subs.add(f); return () => subs.delete(f); }
