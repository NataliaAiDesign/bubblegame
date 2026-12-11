/* The popup that is open, if any: one at a time, over every screen. popups.open("buy", { powerup: "fire" }) / popups.close().
   The popups are drawn by PopupLayer (ui/popup.js) from the table in screens/popups.js, so a frame or the debug panel can open any of
   them by name. */
import { createStore } from "./store.js";

const store = createStore();
let name = null, data = {};

export const popups = {
  subscribe: store.subscribe,
  get version() { return store.version; },
  get name() { return name; },
  get data() { return data; },
  open(n, d = {}) { name = n; data = d; store.emit(); },
  close() { if (name) { name = null; data = {}; store.emit(); } },
};
