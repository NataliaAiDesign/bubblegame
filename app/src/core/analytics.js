/* Analytics: the design document's events (game_start, game_end, egg_rescued, powerup_used, resource_source, resource_sink,
   level_failed_action, star_chest, ftue_action). Until an analytics SDK is in, each event is logged to the console and kept (the last
   60) for the debug panel. track("game_start", { level: 3, attempt: 1 }) */
import { createStore } from "./store.js";

const store = createStore();
export const events = [];
export const analytics = { subscribe: store.subscribe, get version() { return store.version; } };

export function track(name, params = {}) {
  const e = { name, params, at: new Date().toISOString().slice(11, 19) };
  events.unshift(e); events.length = Math.min(events.length, 60);
  if (window.parent === window) console.info("[analytics]", name, params);
  store.emit();
}
