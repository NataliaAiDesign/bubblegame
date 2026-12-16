// Capture every design frame at 393 x 873 points (a 20:9 phone; Figma draws it at the same size) with extract.js, for screens_pack.py.
// A long frame shows a page that scrolls (the shop, its offers folded): it is captured as tall as its whole list, as a designer draws it.
// Usage: python3 tools/build.py --serve (or --site and any server on :4177), then node tools/figma/screens_capture.js [frame ids].
const { chromium } = require('playwright');
const fs = require('fs');
const REPO = require('path').resolve(__dirname, '../..');
const frames = require(REPO + '/design-system/frames.json').frames;
const extract = fs.readFileSync(REPO + '/tools/figma/extract.js', 'utf8');
const kit = fs.readFileSync(REPO + '/app/src/ui/kit.js', 'utf8');
const paths = kit.split('const PATHS = {')[1].split('};')[0];
const iconNames = Object.fromEntries([...paths.matchAll(/^\s*(\w+): "([^"]+)"/gm)].map(m => [m[2], m[1]]));
const only = process.argv.slice(2);
const OUT = require('path').join(REPO, 'dist/figma-capture.json');
const BASE = process.env.APP_URL || 'http://localhost:4177/app/';
const W = 393, H = 873, LONG = { shop: '.shop-scroll' };   // a long frame: its id, and the list that scrolls in it
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const out = [];
  for (const f of frames) {
    if (only.length && !only.includes(f.id)) continue;
    const open = async () => {
      await p.goto(BASE + '?frame=' + f.id, { waitUntil: 'networkidle' });
      if (f.id !== 'loading') { await p.locator('#layers > .layer:last-child > .screen').waitFor({ state: 'visible' }); await p.locator('#splash').waitFor({ state: 'detached' }); }
      await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.querySelectorAll('#stage img')].map(i => i.decode().catch(() => 0))); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
      await p.waitForTimeout(300);
    };
    await p.setViewportSize({ width: W, height: H });
    await open();
    if (LONG[f.id]) {   // the list's hidden part added to the screen's height, then the frame opened again at that height
      const more = await p.evaluate((sel) => { const el = document.querySelector(sel); return el ? el.scrollHeight - el.clientHeight : 0; }, LONG[f.id]);
      if (more > 0) { await p.setViewportSize({ width: W, height: H + Math.ceil(more) }); await open(); }
    }
    const snap = await p.evaluate(`(${extract})(${JSON.stringify({ frameId: f.id, iconNames })})`);
    out.push({ id: f.id, name: f.name, group: f.group, nodes: snap.nodes, urls: snap.urls });
  }
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(out.length, 'frames', errs.length ? errs : 'no errors', (fs.statSync(OUT).size / 1e6).toFixed(2) + ' MB');
  await b.close();
})();
