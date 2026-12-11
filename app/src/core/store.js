/* Something the screens watch (a state machine, the debug menu, the navigation): subscribe(f) hears every change and emit() says there was
   one. useStore(thing) draws a component again on each change of anything with subscribe() (and version, to catch a change that came
   between the component's first draw and the moment it started listening: the website starts a flow before the screens are listening).

     const store = createStore();
     export const machine = { subscribe: store.subscribe, get version() { return store.version; }, ... };   // and store.emit() on a change
     function Screen() { useStore(machine); return html`...${machine.state}...`; } */
import { useState, useEffect } from "../../vendor/htm-preact.js";

export function createStore() {
  const subs = new Set();
  let version = 0;
  return {
    emit() { version++; subs.forEach((f) => f()); },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    get version() { return version; },
  };
}

/** draw again on every change of thing (anything with subscribe) */
export function useStore(thing) {
  const [, tick] = useState(0);
  const drawn = thing.version;
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    const off = thing.subscribe(f);
    if (thing.version !== drawn) f();
    return off;
  }, [thing]);
}
