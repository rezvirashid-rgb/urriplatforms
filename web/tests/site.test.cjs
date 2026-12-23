// Browser checks for the built site. Run: npm run build && npm test
const { chromium } = require('playwright'), assert = require('assert'), path = require('path'), fs = require('fs');
const serve = require('./serve.cjs');
const dist = path.join(__dirname, '../dist');

const next = (p) => p.click('.step:not([hidden]) [data-next]:not([disabled])', { timeout: 25000 });
const live = (p) => p.waitForSelector('#stage.live', { timeout: 30000 });

const tests = {
  async 'pages hold their text without JavaScript'() {
    for (const [f, words] of [['index.html', ['Step inside your industry', 'Who we build for']], ['travel/index.html', ['What the travel software does', 'Prepare the quote']]]) {
      const html = fs.readFileSync(path.join(dist, f), 'utf8');
      words.forEach((w) => assert(html.includes(w), `${f} lacks "${w}"`));
      assert.equal((html.match(/<h1/g) || []).length, 1, `${f} needs one h1`);
      assert(!/<script(?![^>]*(src=|ld\+json))/.test(html), `${f} has an inline script`);
    }
  },
  async 'no invented claims'() {
    const all = ['index.html', 'travel/index.html'].map((f) => fs.readFileSync(path.join(dist, f), 'utf8')).join();
    assert(!/150\+|99%|24\/7|12\+ |3×|within 24 hours|Urri Travels/i.test(all));
  },
  async 'nothing is wider than the screen'({ page }) {
    await Promise.all([[360, 740], [768, 1024], [1024, 640], [1440, 900]].flatMap(([w, h]) => ['/', '/travel/'].map(async (u) => {
      const p = await page({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
      await p.goto(p.site + u);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(over <= 0, `${u} at ${w}px is ${over}px too wide`);
      const clash = await p.evaluate(() => { const r = [...document.querySelectorAll('#dock li')].map((e) => e.getBoundingClientRect()); return r.some((a, i) => i && a.left < r[i - 1].right - 1); });
      assert(!clash, `menu overlaps at ${w}px`);
    })));
  },
  async 'the trip works without 3D, and the sums are right'({ page }) {
    const p = await page({ reducedMotion: 'reduce' });
    await p.goto(p.site + '/travel/');
    assert.equal(await p.getAttribute('#stage', 'data-mode'), 'still');
    await p.click('label:has(#city-dubai)'); await p.click('[data-pax="1"]'); await next(p);
    // 3 travellers x (62000 + 42000 + 6500 + 13500) = 372000, plus 12%
    assert.equal(await p.textContent('#qprofit'), 'BDT 44,640');
    assert.equal(await p.textContent('#qtotal'), 'BDT 4,16,640');
    await p.fill('#margin', '20'); assert.equal(await p.textContent('#qtotal'), 'BDT 4,46,400');
    await next(p); await next(p);
    assert.equal(await p.textContent('#pcode'), 'DXB'); assert.equal(await p.textContent('#ppax'), '3');
    await p.click('#again'); assert(await p.isVisible('.cities'));
  },
  async 'keyboard: open, move, close, and focus returns'({ page }) {
    const p = await page({ reducedMotion: 'reduce' });
    await p.goto(p.site + '/');
    await p.focus('#dock [data-go=insurance]'); await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => document.activeElement.id), 't-insurance');
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.go), 'insurance');
    await p.focus('#dock [data-go=travel]'); await p.keyboard.press('Enter');
    assert(p.url().endsWith('/travel/')); assert.match(await p.title(), /Travel agency/);
    await p.goBack(); assert(await p.isVisible('#hero .hl'));
    await p.goForward(); assert(await p.isVisible('#panel-travel'));
  },
  async 'a shared address opens its building'({ page }) {
    const p = await page({ reducedMotion: 'reduce' });
    await p.goto(p.site + '/#retail'); assert(await p.isVisible('#panel-retail'));
    const r = await p.goto(p.site + '/nowhere'); assert.equal(r.status(), 404); assert(await p.isVisible('text=No building at this address'));
  },
  async 'a device without 3D gets the still picture'({ page }) {
    const p = await page({}, ['--disable-3d-apis']);
    await p.goto(p.site + '/'); await p.waitForSelector('#stage[data-mode=still]');
    assert(await p.isVisible('.poster img')); await p.click('#dock [data-go=travel]'); assert(await p.isVisible('#panel-travel'));
    p.errors.length = 0; // the browser itself logs that WebGL is missing
  },
  async '3D: clicking the airport in the picture opens it, skip and return'({ page }) {
    const p = await page({ viewport: { width: 900, height: 560 } });
    await p.goto(p.site + '/?quality=low&debug'); await live(p);
    await p.evaluate(() => window.__city.view('home')); await p.waitForTimeout(400);
    const at = await p.evaluate(() => { const l = document.querySelector('.label.open').getBoundingClientRect(); return [l.x + l.width / 2, l.bottom + 26]; });
    await p.mouse.click(...at); await p.waitForSelector('#panel-travel:not([hidden])');
    await p.keyboard.press('Escape'); await p.click('#toggle3d'); assert.equal(await p.getAttribute('#stage', 'data-mode'), 'still');
    await p.click('#toggle3d'); await live(p);
  },
  async '3D: on a phone the building is in view above the sheet'({ page }) {
    const p = await page({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await p.goto(p.site + '/?quality=low&debug'); await live(p);
    for (const id of ['travel', 'retail', 'healthcare']) {
      await p.click(`#dock [data-go=${id}]`); await p.evaluate((v) => window.__city.view(v), id); await p.waitForTimeout(500);
      const at = await p.evaluate((v) => window.__city.where(v), id);
      assert(at.x > 0 && at.x < 1 && at.y > 0 && at.y < 0.42, `${id} is out of view: ${JSON.stringify(at)}`);
      await p.keyboard.press('Escape');
    }
  },
  async '3D: full trip lands, and leaving mid-flight is safe'({ page }) {
    const p = await page({ viewport: { width: 640, height: 400 } });
    await p.goto(p.site + '/travel/?quality=low&debug'); await live(p);
    await next(p); await next(p); await next(p);
    await p.waitForFunction(() => document.querySelector('#fly').textContent.startsWith('Arrived in Kathmandu'), null, { timeout: 40000 });
    await p.click('#again'); await next(p); await next(p); await next(p);
    await p.waitForTimeout(1200); await p.keyboard.press('Escape'); await p.waitForTimeout(800);
    await p.click('#dock [data-go=travel]'); assert(await p.isVisible('.step[data-step="0"]'));
  },
};

(async () => {
  const srv = await serve(dist), browsers = {};
  const open = async (opts, args = []) => {
    const key = args.join(); browsers[key] ??= chromium.launch({ args });
    const p = await (await (await browsers[key]).newContext(opts)).newPage();
    p.site = srv.url; p.errors = [];
    p.on('pageerror', (e) => p.errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) p.errors.push(m.text()); });
    return p;
  };
  const only = process.argv[2]; let bad = 0;
  const run = async ([name, fn]) => {
    const mine = [], t = Date.now();
    try { await fn({ page: async (o, a) => { const p = await open(o, a); mine.push(p); return p; } }); const e = mine.flatMap((p) => p.errors); assert(!e.length, 'browser errors: ' + e.join(' | ').slice(0, 500)); console.log('ok  ', name, `${((Date.now() - t) / 1000).toFixed(1)}s`); }
    catch (e) { bad++; console.log('FAIL', name, '\n    ', String(e.message).split('\n').slice(0, 6).join('\n     ')); }
    await Promise.all(mine.map((p) => p.context().close()));
  };
  const list = Object.entries(tests).filter(([n]) => !only || n.includes(only));
  await Promise.all(list.filter(([n]) => !n.startsWith('3D')).map(run));   // light checks together
  await Promise.all(list.filter(([n]) => n.startsWith('3D')).map(run));    // then the two heavy ones
  for (const b of Object.values(browsers)) await (await b).close();
  srv.close(); process.exit(bad ? 1 : 0);
})();
