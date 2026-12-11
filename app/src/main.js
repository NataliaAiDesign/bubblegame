/* The app starts here: the stage, the screens and their routes, the popups and the ad layer over them, the updates, and the end of the
   loading screen. Navigation (design document, "Gameplay loop"): Home (the journey map) -> Play -> the level -> Home. No pre-level
   screen, no lives. ?frame=<id> opens the app on a frame of design-system/frames.json (core/frames-run.js). */
import { html, render } from "../vendor/htm-preact.js";
import { createNav } from "./core/nav.js";
import { startStage } from "./core/stage.js";
import { startUpdates } from "./core/update.js";
import { framed, reducedMotion } from "./core/platform.js";
import { save } from "./core/save.js";
import { useStore } from "./core/store.js";
import { showFrame } from "./core/frames-run.js";
import { Home } from "./screens/home.js";
import { Game } from "./screens/game.js";
import { POPUPS, setPopupNav } from "./screens/popups.js";
import { PopupLayer } from "./ui/popup.js";
import { AdLayer } from "./ui/ad-layer.js";

const app = document.getElementById("app"), stage = document.getElementById("stage");
startStage(app, stage);

const routes = [
  { pattern: "/", screen: Home },
  { pattern: "/play/:n", screen: Game },
];
const frame = new URLSearchParams(location.search).get("frame");
if (frame) history.replaceState(null, "", "#/");
const nav = createNav(document.getElementById("layers"), routes);
setPopupNav(nav);

// the popups and the ad go over every screen; "Shapes on bubbles" is a class on the stage
function Overlay() {
  useStore(save);
  stage.classList.toggle("shapes", !!save.settings.shapes);
  return html`<${PopupLayer} table=${POPUPS} /><${AdLayer} />`;
}
render(html`<${Overlay} />`, document.getElementById("overlay"));

if (frame) { app.classList.add("frame"); showFrame(frame, nav); }
if (!framed && !frame) startUpdates();

// The loading screen (index.html) plays its bar for about 1.4 s, then fades into the Home
const SPLASH_MS = frame ? 0 : reducedMotion() ? 500 : 1500;
setTimeout(() => {
  if (app.classList.contains("hold-splash")) return;
  app.classList.add("launched");
  const splash = document.getElementById("splash");
  if (splash) { splash.classList.add("gone"); setTimeout(() => splash.remove(), 450); }
}, SPLASH_MS);
