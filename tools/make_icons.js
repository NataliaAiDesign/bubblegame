/* Draws the app icons (app/icons/) with the same Chromium that renders the game, from the painted art (app/art/): the dragon waving,
   close up, in front of a glass level bubble, on the night sky with a soft purple glow. Run it when the icon or that art changes, and
   commit the PNGs:

     node tools/make_icons.js

     icon-192.png, icon-512.png    rounded square, transparent corners ("any" in the manifest)
     icon-maskable-512.png         a full square, the dragon's face and paw inside the safe zone: Android cuts its own shape ("maskable")
     apple-touch-icon.png          180 px, full square: iOS rounds it itself

   The colours are the palette's (design-system/tokens.json). Needs Playwright with Chromium. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'app', 'icons');
const pal = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'design-system', 'tokens.json'), 'utf8')).palette.map((c) => [c.name, c.value]));
const picture = (id) => 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'app', 'art', id + '.png')).toString('base64');
const BUBBLE = picture('level-glass'), DRAGON = picture('dragon-idle');

// on a 100 x 100 box; inset shrinks the bubble and the dragon round the middle (the sky stays full), so they fit a mask's safe zone.
// The dragon runs off the foot of the icon whatever the inset.
const art = (size, rounded, inset) => `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent}svg{display:block}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal['royal/500']}"/><stop offset=".55" stop-color="${pal['night/600']}"/><stop offset="1" stop-color="${pal['night/950']}"/></linearGradient>
  <radialGradient id="glow" cx=".5" cy=".45" r=".5"><stop offset="0" stop-color="${pal['purple/300']}" stop-opacity=".55"/><stop offset="1" stop-color="${pal['purple/300']}" stop-opacity="0"/></radialGradient>
  <clipPath id="shape"><rect width="100" height="100" rx="${rounded ? 22 : 0}"/></clipPath>
</defs>
<g clip-path="url(#shape)">
  <rect width="100" height="100" fill="url(#sky)"/>
  <g transform="translate(50 50) scale(${inset}) translate(-50 -50)">
    <circle cx="50" cy="46" r="44" fill="url(#glow)"/>
    <image href="${BUBBLE}" x="8" y="6" width="84" height="84" opacity=".9"/>
    <image href="${DRAGON}" x="10" y="16" width="81" height="${81 * 520 / 422}"/>
  </g>
</g>
</svg>`;

const ICONS = [['icon-192.png', 192, true, 1], ['icon-512.png', 512, true, 1], ['icon-maskable-512.png', 512, false, 0.8], ['apple-touch-icon.png', 180, false, 1]];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [file, size, rounded, inset] of ICONS) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(art(size, rounded, inset));
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode?.().catch(() => {}))));
    fs.writeFileSync(path.join(OUT, file), await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } }));
    await page.close();
    console.log('wrote app/icons/' + file);
  }
  await browser.close();
})();
