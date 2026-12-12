/* The app starts here: the stage, the screens and their routes, the popups and the ad layer over them, the updates, and the end of the
   loading screen. Navigation: title -> journey map -> level -> journey map. No pre-level screen, no lives. ?frame=<id> opens the app on a frame of design-system/frames.json (core/frames-run.js). */
import { html, render, useEffect, useState } from "../vendor/htm-preact.js";
import { createNav } from "./core/nav.js";
import { startStage } from "./core/stage.js";
import { startUpdates } from "./core/update.js";
import { framed, reducedMotion } from "./core/platform.js";
import { popups } from "./core/popups.js";
import { save } from "./core/save.js";
import { useStore } from "./core/store.js";
import { showFrame } from "./core/frames-run.js";
import { Title } from "./screens/title.js";
import { Home } from "./screens/home.js";
import { Game } from "./screens/game.js";
import { POPUPS, setPopupNav } from "./screens/popups.js";
import { PopupLayer, useModalFocus } from "./ui/popup.js";
import { AdLayer } from "./ui/ad-layer.js";

const app = document.getElementById("app"), stage = document.getElementById("stage"), layers = document.getElementById("layers");
const overlay = document.getElementById("overlay");
startStage(app, stage);

const routes = [
  { pattern: "/", screen: Title },
  { pattern: "/map", screen: Home },
  { pattern: "/map/play/:n", screen: Game },
];
const frame = new URLSearchParams(location.search).get("frame");
if (frame) history.replaceState(null, "", "#/");
// Keep older level links working, with the journey map as their parent.
const levelPath = (path) => /^\/play\/\d+$/.test(path) ? "/map" + path : path;
const nav = createNav(layers, routes, levelPath);
setPopupNav(nav);

// the popups and the ad go over every screen; "Shapes on bubbles" is a class on the stage
function Overlay() {
  useStore(save);
  const [ready, setReady] = useState(false);
  const popup = POPUPS[popups.name];
  useModalFocus({ ready, layers, overlay, dismiss: popup?.dismiss });
  useEffect(() => {
    // The loading screen plays its bar, then fades into the first screen.
    const delay = frame ? 0 : reducedMotion() ? 500 : 1500;
    const timer = setTimeout(() => {
      if (app.classList.contains("hold-splash")) return;
      app.classList.add("launched");
      const splash = document.getElementById("splash");
      if (splash) {
        splash.inert = true;
        splash.classList.add("gone");
        setTimeout(() => splash.remove(), 450);
      }
      setReady(true);
    }, delay);
    return () => clearTimeout(timer);
  }, []);
  stage.classList.toggle("shapes", !!save.settings.shapes);
  return html`<${PopupLayer} popup=${popup} /><${AdLayer} />`;
}
render(html`<${Overlay} />`, overlay);

if (frame) { app.classList.add("frame"); showFrame(frame, nav); }
if (!framed && !frame) startUpdates();
