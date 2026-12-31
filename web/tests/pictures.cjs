// Takes the still pictures from the city itself: the first screen (before 3D loads, and when 3D is off) with the place of each
// building's name, the six industry cards and the share pictures.
// Usage: npm run build && node tests/pictures.cjs && npm run build
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const serve = require('./serve.cjs');
const pub = path.join(__dirname, '../public'), data = path.join(__dirname, '../src/data'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'urri-pics-'));
const SIZE = { wide: [1600, 720], tall: [720, 1040] };
const INDUSTRIES = { 'travel-aviation': 'travel', 'banking-insurance-finance': 'banking', 'retail-distribution-supply-chain': 'retail', 'hospitality-healthcare': 'hospitality', 'business-education-ai': 'business', 'manufacturing-workforce-wellness': 'garments' };
(async () => {
  const srv = await serve(path.join(__dirname, '../dist')), b = await chromium.launch(), labels = {};
  const shot = async (w, h, file, { time = 'dusk', view = 'home', spots, scale = 1 } = {}) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
    await p.goto(srv.url + `/?quality=high&debug&time=${time}`); await p.waitForSelector('#stage.live', { timeout: 90000 });
    // the city alone, filling the window
    await p.evaluate(() => { document.querySelectorAll('body > :not(.first), .first > :not(.stage), #stage > :not(canvas, .labels)').forEach((e) => e.remove()); document.querySelector('.first').style.height = `${innerHeight}px`; document.querySelector('.first').style.minHeight = '0'; document.querySelector('#stage').style.minHeight = '0'; });
    await p.waitForTimeout(600);
    await p.evaluate((v) => window.__city.view(v), view);
    await p.waitForTimeout(3200);
    if (spots) {
      labels[spots] = { size: SIZE[spots], at: await p.evaluate(() => Object.fromEntries(['travel', 'banking', 'retail', 'logistics', 'insurance', 'hospitality', 'healthcare', 'garments', 'fitness', 'business', 'yours'].map((id) => { const at = window.__city.where(id); return [id, { x: +(at.x * 100).toFixed(2), y: +(at.y * 100).toFixed(2) }]; }))) };
    }
    await p.evaluate(() => document.querySelector('.labels')?.remove());
    await p.screenshot({ path: path.join(tmp, file + '.png') });
    await p.close();
  };
  const jobs = [
    ...['dusk', 'day', 'night'].flatMap((time) => Object.entries(SIZE).map(([shape, [w, h]]) => [w, h, `city-${shape}${time === 'dusk' ? '' : `-${time}`}`, { time, spots: time === 'dusk' ? shape : undefined }])),
    [1200, 630, 'og', {}],
    ...Object.entries(INDUSTRIES).flatMap(([id, view]) => [[1200, 630, `share-${id}`, { view }], [800, 500, `card-${id}`, { view }]]),
  ];
  await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift());) await shot(...j); }));
  await b.close(); srv.close();
  fs.writeFileSync(path.join(data, 'labels.json'), JSON.stringify(labels) + '\n');
  execFileSync('python3', ['-c', `
import os, sys
from PIL import Image
tmp, pub = sys.argv[1], sys.argv[2]
os.makedirs(pub + '/share', exist_ok=True); os.makedirs(pub + '/cards', exist_ok=True)
for f in os.listdir(tmp):
    n, im = f[:-4], Image.open(os.path.join(tmp, f)).convert('RGB')
    if n.startswith('city-'): im.save(f'{pub}/{n}.webp', quality=78, method=6)
    elif n == 'og': im.save(f'{pub}/og.jpg', quality=84, optimize=True)
    elif n.startswith('share-'): im.save(f'{pub}/share/{n[6:]}.jpg', quality=82, optimize=True)
    else:
        for w in (400, 800):
            small = im if w == 800 else im.resize((400, 250), Image.LANCZOS)
            small.save(f'{pub}/cards/{n[5:]}-{w}.webp', quality=74, method=6); small.save(f'{pub}/cards/{n[5:]}-{w}.avif', quality=55)
`, tmp, pub]);
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
