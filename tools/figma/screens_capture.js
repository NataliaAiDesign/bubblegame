// Capture every design frame at 393 x 873 points (a 20:9 phone; Figma draws it at the same size) with extract.js, for screens_pack.py.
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
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 393, height: 873 }, deviceScaleFactor: 1, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const out = [];
  for (const f of frames) {
    if (only.length && !only.includes(f.id)) continue;
    await p.goto(BASE + '?frame=' + f.id, { waitUntil: 'networkidle' });
    if (f.id !== 'loading') { await p.locator('#layers > .layer:last-child > .screen').waitFor({ state: 'visible' }); await p.locator('#splash').waitFor({ state: 'detached' }); }
    await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.querySelectorAll('#stage img')].map(i => i.decode().catch(() => 0))); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
    await p.waitForTimeout(300);
    const snap = await p.evaluate(`(${extract})(${JSON.stringify({ frameId: f.id, iconNames })})`);
    out.push({ id: f.id, name: f.name, group: f.group, nodes: snap.nodes, urls: snap.urls });
  }
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(out.length, 'frames', errs.length ? errs : 'no errors', (fs.statSync(OUT).size / 1e6).toFixed(2) + ' MB');
  await b.close();
})();
