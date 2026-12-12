/* Navigation: screens are layers that slide over each other, the way a native app's do, and the address (#/map) says where you are,
   so a link, a home-screen shortcut and the system back all work. Written after the BestPlay app's (natalivm/design-system, app/src/core/nav.js).

   A path is a stack: /map/play/3 is the title, then the map, then level 3. Back from a direct level link still leads to the map. Screens are Preact components; a route is { pattern, screen }, and pattern may have :params.

     const nav = createNav(layersEl, routes)
     nav.go("/map")          push (adds a history entry)
     nav.back()                 pop
     nav.replace("/map/play/4")     swap the top screen, without an animation
     nav.home()                 back to the title
     nav.path / nav.route       where we are; nav.subscribe(fn) hears every change (core/store.js)

   Framed (the website's phone), the app adds no history entries: the frame's history is the page's, so a step back could land on one of
   the page's own. There, go, back and home rewrite the one entry the app has. */
import { html, render } from "../../vendor/htm-preact.js";
import { createStore } from "./store.js";
import { framed } from "./platform.js";

function compile(pattern) {
  const names = [], re = pattern.replace(/\/:([a-z]+)/g, (_, n) => { names.push(n); return "/([^/]+)"; });
  return { re: new RegExp("^" + re + "$"), names };
}

export function createNav(layersEl, routes, normalizePath = (path) => path) {
  const table = routes.map((r) => ({ ...r, ...compile(r.pattern) }));
  const layers = [];   // [{ path, route, params, el }], bottom first
  const store = createStore();
  let still = false;   // the next change happens without a slide

  const match = (path) => {
    for (const r of table) { const m = r.re.exec(path); if (m) return { route: r, params: Object.fromEntries(r.names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) }; }
    return null;
  };
  const readPath = () => location.hash.slice(1).replace(/\/+$/, "") || "/";
  const here = () => normalizePath(readPath());
  // every prefix of a path that is a screen
  function stackFor(path) {
    const parts = path.split("/").filter(Boolean), out = [];
    for (let i = 0; i <= parts.length; i++) {
      const p = "/" + parts.slice(0, i).join("/"), m = match(p);
      if (m) out.push({ path: p, route: m.route, params: m.params });
    }
    return out;
  }

  function mount(entry, cls) {
    const el = document.createElement("div");
    el.className = "layer " + cls;
    layersEl.appendChild(el);
    render(html`<${entry.route.screen} params=${entry.params} nav=${api} />`, el);
    return { ...entry, el };
  }
  function destroy(l) { render(null, l.el); l.el.remove(); }
  // only the layer under the top one needs to be there to slide back to; the rest are hidden
  function settle() {
    layers.forEach((l, i) => {
      const hidden = i !== layers.length - 1;
      l.el.inert = hidden;
      l.el.setAttribute("aria-hidden", String(hidden));
      l.el.classList.toggle("hide", i < layers.length - 2);
      l.el.classList.toggle("under", i === layers.length - 2);
    });
  }

  function sync() {
    const path = here();
    if (path !== readPath()) history.replaceState(history.state, "", "#" + path);
    const next = stackFor(path);
    if (!next.length || next[next.length - 1].path !== path) {
      history.replaceState(history.state, "", "#" + (next.length ? next[next.length - 1].path : "/"));
      if (!next.length) return sync();
    }
    let i = 0;
    while (i < layers.length && i < next.length && layers[i].path === next[i].path) i++;
    if (i === layers.length && i === next.length) { still = false; return; }
    const animate = !still && layers.length > 0;
    const gone = layers.splice(i);
    gone.slice(0, -1).forEach(destroy);
    const top = gone[gone.length - 1];
    const pushing = next.length > i;
    if (top) {
      if (animate && !pushing) {
        top.el.inert = true;
        top.el.setAttribute("aria-hidden", "true");
        top.el.classList.remove("on");
        top.el.classList.add("leave");
        setTimeout(() => destroy(top), 450);
      }
      else destroy(top);
    }
    next.slice(i).forEach((entry, k, all) => {
      const slide = animate && k === all.length - 1 && i > 0 && gone.length === 0;
      const l = mount(entry, slide ? "" : "on");
      layers.push(l);
      if (slide) { void l.el.offsetWidth; requestAnimationFrame(() => l.el.classList.add("on")); }
    });
    still = false;
    settle();
    store.emit();
  }

  const set = (path, push) => {
    if (push && !framed) history.pushState({ app: ((history.state && history.state.app) || 0) + 1, from: here() }, "", "#" + path);
    else history.replaceState(history.state, "", "#" + path);
    sync();
  };
  const api = {
    get path() { return here(); },
    get route() { const l = layers[layers.length - 1]; return l ? l.route : null; },
    get depth() { return layers.length; },
    subscribe: store.subscribe,
    get version() { return store.version; },
    go(path) { set(path, true); },
    replace(path) { still = true; set(path, false); },
    back() {
      const up = layers.length > 1 ? layers[layers.length - 2].path : "/";
      if (!framed && history.state?.from === up) history.back(); else set(up, false);
    },
    home() {
      const k = (history.state && history.state.app) || 0;
      if (!framed && k > 0) history.go(-k); else set("/", false);
    },
  };
  addEventListener("popstate", sync);
  addEventListener("hashchange", sync);
  sync();
  return api;
}
