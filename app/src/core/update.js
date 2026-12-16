/* Keeping the app current. A deploy changes sw.js (it carries a hash of every file), so the phone installs the new worker, which takes over
   at once. The pages come from the network first, so the new files are what loads; this file only decides WHEN to pick them up:

     - it asks for an update every time the app comes back to the front, not only at launch
     - when a new worker takes over while the app is open, the app reloads outside active levels */
let hadController = !!(navigator.serviceWorker && navigator.serviceWorker.controller);

export function startUpdates() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController) { hadController = true; return; }   // the first install taking control is not an update
    if (!location.hash.startsWith("#/play/")) location.reload();
  });
  addEventListener("load", async () => {
    let reg;
    try { reg = await navigator.serviceWorker.register("sw.js"); } catch (e) { return; }
    if (!reg) return;   // a browser that blocks workers can answer with nothing
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
    reg.update().catch(() => {});
  });
}
