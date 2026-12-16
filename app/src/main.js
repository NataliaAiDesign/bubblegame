/* The app starts here: the stage, the screens and their routes, the popups and the ad layer over them, the updates, and the end of the
   loading screen. Navigation: loading -> journey map -> level -> journey map; the first time, the journey map opens on its story
   (screens/intro.js: the dragon freed from its bubble opens level 1). No pre-level screen, no lives. ?frame=<id> opens the app on a frame of design-system/frames.json (core/frames-run.js). */
import { html, render, useEffect, useState } from "../vendor/htm-preact.js";
import { createNav } from "./core/nav.js";
import { startStage } from "./core/stage.js";
import { startUpdates } from "./core/update.js";
import { framed, frameId, reducedMotion } from "./core/platform.js";
import { popups } from "./core/popups.js";
import { save } from "./core/save.js";
import { useStore } from "./core/store.js";
import { showFrame } from "./core/frames-run.js";
import { playLoading, launchDone } from "./core/loading.js";
import { Home } from "./screens/home.js";
import { Game } from "./screens/game.js";
import { Shop } from "./screens/shop.js";
import { POPUPS, setPopupNav } from "./screens/popups.js";
import { PopupLayer, useModalFocus } from "./ui/popup.js";
import { AdLayer } from "./ui/ad-layer.js";
import { music } from "./core/music.js";

const app = document.getElementById("app"), stage = document.getElementById("stage"), layers = document.getElementById("layers");
const overlay = document.getElementById("overlay");
startStage(app, stage);

const routes = [
  { pattern: "/", screen: Home },
  { pattern: "/play/:n", screen: Game },
  { pattern: "/shop", screen: Shop },
];
const frame = frameId;
if (frame) history.replaceState(null, "", "#/");
// Keep older links working: the journey map was /map, a level /map/play/n.
function levelPath(path) {
  const normalized = path.replace(/^\/map(?=\/|$)/, "") || "/";
  if (!normalized.startsWith("/play/")) return normalized;
  const id = normalized.slice(6);
  return /^[1-9]\d*$/.test(id) && Number(id) <= save.level ? normalized : "/";
}
const nav = createNav(layers, routes, levelPath);
setPopupNav(nav);
// the map's theme on the map, the level's in a level (core/music.js; never in a frame)
const theme = () => music.play(nav.path.startsWith("/play/") ? "game" : "home");
nav.subscribe(theme);
theme();
// leaving a level (Home, the system back) closes what was open over it: Pause, Exit?, You won!, You failed!, a powerup to buy
const LEVEL_POPUPS = new Set(["complete", "continue", "failed", "leave", "exit", "buy"]);
nav.subscribe(() => { if (!nav.path.startsWith("/play/") && LEVEL_POPUPS.has(popups.name)) popups.close(); });

// the popups and the ad go over every screen; "Shapes on bubbles" is a class on the stage
function Overlay() {
  useStore(save);
  const [ready, setReady] = useState(false);
  const popup = POPUPS[popups.name];
  useModalFocus({ ready, layers, overlay, dismiss: popup?.dismiss });
  useEffect(() => {
    // The loading screen fills its bar as the game loads (core/loading.js), then fades into the first screen. A frame opens at
    // once; the Loading frame holds the bar still.
    let live = true;
    const launch = () => {
      if (!live || app.classList.contains("hold-splash")) return;
      app.classList.add("launched");
      const splash = document.getElementById("splash");
      if (splash) {
        splash.inert = true;
        splash.classList.add("gone");
        setTimeout(() => splash.remove(), 450);
      }
      setReady(true);
      launchDone();
    };
    if (frame) { const timer = setTimeout(launch, 0); return () => { live = false; clearTimeout(timer); }; }
    playLoading(document.querySelector("#splash .sp-bar i"), reducedMotion()).then(launch);
    return () => { live = false; };
  }, []);
  stage.classList.toggle("shapes", !!save.settings.shapes);
  return html`<${PopupLayer} popup=${popup} /><${AdLayer} />`;
}
render(html`<${Overlay} />`, overlay);

if (frame) { app.classList.add("frame"); showFrame(frame, nav); }
if (!framed && !frame) startUpdates();
