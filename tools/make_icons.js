/* Draws the app icons (app/icons/) with the same Chromium that renders the game: a glossy purple bubble on the night sky, holding a
   dragon egg, with a sparkle. Run it when the icon changes, and commit the PNGs:

     node tools/make_icons.js

     icon-192.png, icon-512.png    rounded square, transparent corners ("any" in the manifest)
     icon-maskable-512.png         a full square, the art inside the safe zone: Android cuts its own shape ("maskable")
     apple-touch-icon.png          180 px, full square: iOS rounds it itself

   The colours are the palette's (design-system/tokens.json). Needs Playwright with Chromium. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'app', 'icons');
const pal = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system', 'tokens.json'), 'utf8')).palette.map((c) => [c.name, c.value]));

const art = (size, rounded, inset) => `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent}svg{display:block}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal['night/600']}"/><stop offset="1" stop-color="${pal['night/950']}"/></linearGradient>
  <radialGradient id="bub" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="${pal['purple/300']}"/><stop offset=".55" stop-color="${pal['purple/500']}"/><stop offset="1" stop-color="${pal['purple/700']}"/></radialGradient>
  <radialGradient id="egg" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="${pal['cream/200']}"/><stop offset="1" stop-color="${pal['orange/300']}"/></radialGradient>
</defs>
<rect width="100" height="100" rx="${rounded ? 22 : 0}" fill="url(#sky)"/>
<g transform="translate(50 52) scale(${inset}) translate(-50 -52)">
  <circle cx="50" cy="52" r="34" fill="url(#bub)"/>
  <ellipse cx="38" cy="36" rx="10" ry="6" fill="#ffffff" opacity=".7" transform="rotate(-35 38 36)"/>
  <path d="M50 34c7 0 12 10 12 18a12 12 0 0 1-24 0c0-8 5-18 12-18z" fill="url(#egg)"/>
  <ellipse cx="46" cy="47" rx="3" ry="2.2" fill="${pal['purple/500']}"/><ellipse cx="55" cy="54" rx="3.6" ry="2.6" fill="${pal['purple/500']}"/><circle cx="47" cy="59" r="2" fill="${pal['purple/500']}"/>
  <path d="M78 18l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="${pal['yellow/300']}"/>
</g>
</svg>`;

const ICONS = [['icon-192.png', 192, true, 1], ['icon-512.png', 512, true, 1], ['icon-maskable-512.png', 512, false, 0.78], ['apple-touch-icon.png', 180, false, 0.92]];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [file, size, rounded, inset] of ICONS) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(art(size, rounded, inset));
    fs.writeFileSync(path.join(OUT, file), await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } }));
    await page.close();
    console.log('wrote app/icons/' + file);
  }
  await browser.close();
})();
