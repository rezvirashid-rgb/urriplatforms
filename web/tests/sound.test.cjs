// The sound of the site in a real browser: when it may start, what plays where, and what leaves the speakers.
// Run: npm run build && node tests/sound.test.cjs
const { chromium } = require('playwright'), assert = require('assert'), path = require('path'), fs = require('fs'), serve = require('./serve.cjs');
const live = (p) => p.waitForSelector('#stage.live', { timeout: 30000 }), state = (p) => p.evaluate(() => window.__sound?.state() ?? null);
const bed = (p, name) => p.waitForFunction((n) => window.__sound?.state().bed === n, name, { timeout: 15000 });
const next = (p) => p.click('.panel:not([hidden]) .step:not([hidden]) [data-next]:not([disabled])', { timeout: 25000 });
/** Listens at the last point before the speakers for `ms`, and gives the average level and the highest peak. */
const measure = (p, ms) => p.evaluate(async (t) => { const m = window.__sound.meter(), a = []; const end = performance.now() + t; while (performance.now() < end) { a.push(m()); await new Promise((r) => setTimeout(r, 80)); } return { rms: 10 * Math.log10(a.reduce((s, x) => s + 10 ** (x.rms / 10), 0) / a.length), peak: Math.max(...a.map((x) => x.peak)) }; }, ms);

const tests = {
  async 'every cue in the code has a sound, and every loop has a file'() {
    const src = path.join(__dirname, '../src'), have = new Set(fs.readdirSync(path.join(src, 'sound')).map((f) => f.replace(/(\.\d)?\.mp3$/, '')));
    const all = ['city', 'city/places', 'ui'].flatMap((d) => fs.readdirSync(path.join(src, d)).filter((f) => f.endsWith('.ts')).map((f) => fs.readFileSync(path.join(src, d, f), 'utf8'))).join('\n'), used = new Set();
    for (const m of all.matchAll(/\b(?:cue|\.ui|play)\(([^,)\n]*'[^'\n]+'[^,)\n]*)/g)) for (const n of m[1].matchAll(/'([\w-]+)'/g)) used.add(n[1]); for (const m of all.matchAll(/\bhum\('([\w-]+)'/g)) used.add('h-' + m[1]);
    assert(used.size > 45, `only ${used.size} cues found`); assert.deepEqual([...used].filter((n) => !have.has(n) && n !== 'none' && n !== 'runway'), []);
    for (const id of ['home', 'travel', 'banking', 'retail', 'logistics', 'insurance', 'hospitality', 'healthcare', 'garments', 'fitness', 'business', 'yours']) { assert(have.has('m-' + id)); if (id !== 'home') assert(have.has(id)); }
  },
  async 'silent and not even loaded until the first click, then it follows the visitor'({ page }) {
    const p = await page({ viewport: { width: 960, height: 480 } }), got = []; p.on('request', (r) => { if (/\.mp3|\/sound\./.test(r.url())) got.push(r.url()); });
    await p.goto(p.site + '/?quality=low&debug'); await live(p); await p.mouse.move(300, 200); await p.waitForTimeout(900); assert.deepEqual(got, [], 'nothing may load before a click'); assert.equal(await state(p), null); assert.equal(await p.textContent('#sound span'), 'Sound off');
    await p.click('#labels [data-go=retail]'); await bed(p, 'retail'); assert.equal(await p.textContent('#sound span'), 'Sound on'); assert.equal((await state(p)).context, 'running'); assert.equal((await state(p)).room, 'room');
    assert(!got.some((u) => /garments|fitness|hospitality/.test(u)), 'sounds of other buildings must wait'); assert(got.every((u) => u.startsWith(p.site)), 'only from our own address');
    await p.waitForTimeout(2600); const m = await measure(p, 1500); assert(m.rms > -48 && m.rms < -12, `level ${m.rms}`); assert(m.peak < 1, `peak ${m.peak}`);
    await p.keyboard.press('Escape'); await bed(p, 'city-dusk'); await p.click('.times [data-time=night]'); await bed(p, 'city-night'); await p.waitForFunction(() => window.__sound.state().music === 'pad-night', null, { timeout: 12000 });
  },
  async 'mute works by button and key, is really silent, and is remembered'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/?debug'); await p.click('#sound'); await bed(p, 'city-dusk'); await p.waitForTimeout(1500); assert((await measure(p, 500)).rms > -60);
    await p.click('#sound'); assert.equal(await p.textContent('#sound span'), 'Sound off'); await p.waitForFunction(() => window.__sound.state().context === 'suspended', null, { timeout: 5000 });
    await p.click('#labels [data-go=travel]'); await p.waitForTimeout(400); assert.equal((await state(p)).context, 'suspended');
    await p.goto(p.site + '/?debug'); await p.click('#labels [data-go=travel]'); await p.waitForTimeout(700); assert.equal(await state(p), null, 'muted stays muted on the next visit');
    await p.keyboard.press('m'); await bed(p, 'travel'); await p.keyboard.press('m'); assert.equal(await p.textContent('#sound span'), 'Sound off');
    await p.fill('#f-name', ''); await p.type('#f-name', 'mim'); assert.equal(await p.inputValue('#f-name'), 'mim'); assert.equal(await p.textContent('#sound span'), 'Sound off', 'typing an m is not a command');
  },
  async 'scrolling down to read turns the city down'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/retail-distribution-supply-chain/?debug#logistics'); await p.click('#sound'); await bed(p, 'logistics'); await p.waitForTimeout(3500); const near = await measure(p, 1200);
    await p.evaluate(() => document.getElementById('contact').scrollIntoView()); await p.waitForFunction(() => window.__sound.state().away, null, { timeout: 4000 }); await p.waitForTimeout(2500); const far = await measure(p, 1200); assert(far.rms < near.rms - 6, `${near.rms} then ${far.rms}`);
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForFunction(() => !window.__sound.state().away);
  },
  async 'engines are heard while they run: plane, drone, sewing machine'({ page }) {
    const p = await page({ viewport: { width: 960, height: 480 } }); await p.goto(p.site + '/retail-distribution-supply-chain/?quality=low&debug#logistics'); await live(p); await p.click('#sound'); await bed(p, 'logistics'); await p.waitForFunction(() => window.__sound.state().voices > 0, null, { timeout: 12000 });
    await next(p); await next(p); await next(p); await p.waitForTimeout(2500); const m = await measure(p, 2500); assert(m.peak < 1 && m.rms > -48, JSON.stringify(m)); const s = await state(p); assert(s.loaded.includes('h-drone') && s.voices <= 8, JSON.stringify(s));
  },
  async 'loud moments stay clean: the vault, the ship horn'({ page }) {
    for (const [id, at] of [['banking', 'banking-insurance-finance'], ['garments', 'manufacturing-workforce-wellness']]) {
      const p = await page({ viewport: { width: 960, height: 480 } }); await p.goto(`${p.site}/${at}/?quality=low&debug`); await live(p); await p.click('#sound'); await bed(p, id); await next(p); await next(p); const m = await measure(p, 4500); assert(m.peak < 1, `${id} clips at ${m.peak}`); assert(m.rms > -36 && m.rms < -15, `${id} is at ${m.rms} dB`); console.log(`      ${id}: ${m.rms.toFixed(1)} dB, peak ${m.peak.toFixed(2)}`); await p.close();
    }
  },
};
(async () => {
  const srv = await serve(path.join(__dirname, '../dist')), b = await chromium.launch(); let bad = 0; const list = Object.entries(tests).filter(([n]) => !process.argv[2] || n.includes(process.argv[2]));
  await Promise.all([0, 1, 2].map(async () => { for (let t; (t = list.shift());) {
    const [name, fn] = t, mine = [], from = Date.now();
    const page = async (o) => { const p = await (await b.newContext(o)).newPage(); p.site = srv.url; p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) p.errors.push(m.text()); }); mine.push(p); return p; };
    try { await fn({ page }); const e = mine.flatMap((p) => p.errors); assert(!e.length, 'browser errors: ' + e.join(' | ').slice(0, 500)); console.log('ok  ', name, `${((Date.now() - from) / 1000).toFixed(1)}s`); } catch (e) { bad++; console.log('FAIL', name, '\n    ', String(e.message).split('\n').slice(0, 6).join('\n     ')); }
    await Promise.all(mine.map((p) => p.context().close()));
  } }));
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
