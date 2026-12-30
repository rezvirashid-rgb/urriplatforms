// Browser checks for the built site. Run: npm run build && npm test
const { chromium } = require('playwright'), assert = require('assert'), path = require('path'), fs = require('fs');
const serve = require('./serve.cjs');
const dist = path.join(__dirname, '../dist');

const next = (p) => p.click('.panel:not([hidden]) .step:not([hidden]) [data-next]:not([disabled])', { timeout: 25000 });
const PAGES = ['travel', 'banking', 'retail', 'logistics', 'insurance', 'hospitality', 'healthcare', 'garments', 'fitness', 'business'];
const live = (p) => p.waitForSelector('#stage.live', { timeout: 30000 });

/** Starts a 3D demo, then waits until its closing sentence says it is finished. */
const demo3d = async (page, id, act, last, words) => {
  const p = await page({ viewport: { width: 640, height: 400 } });
  await p.goto(`${p.site}/${id === 'yours' ? '' : id + '/'}?quality=low&debug${id === 'yours' ? '#yours' : ''}`); await live(p);
  await act(p);
  await p.waitForFunction(([s, w]) => document.querySelector(s).textContent.startsWith(w), [last, words], { timeout: 40000 });
  await p.click('.panel:not([hidden]) .step:not([hidden]) [data-again]'); assert(await p.isVisible(`#panel-${id} .step[data-step="0"]`));
  return p;
};

const tests = {
  async 'pages hold their text without JavaScript'() {
    const list = { index: ['Step inside your industry', 'Find what you need', '+880 1719-923635', 'info@urriplatforms.com'], travel: ['B2B Travel Platform', 'Prepare the quote'], banking: ['LC Automation', 'Read the documents'], retail: ['POS Software'], logistics: ['Place the order'], insurance: ['File the claim'], hospitality: ['Check the guest in'], healthcare: ['Book the visit'], garments: ['Start the line'], fitness: ['Open the classes'], business: ['Omnizen', 'Let the agent answer'] };
    const titles = new Set();
    for (const [id, words] of Object.entries(list)) {
      const f = id === 'index' ? 'index.html' : `${id}/index.html`;
      const html = fs.readFileSync(path.join(dist, f), 'utf8');
      titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
      words.forEach((w) => assert(html.includes(w), `${f} lacks "${w}"`));
      assert.equal((html.match(/<h1/g) || []).length, 1, `${f} needs one h1`);
      assert(!/<script(?![^>]*(src=|ld\+json))/.test(html), `${f} has an inline script`);
    }
    assert.equal(titles.size, 11, 'every page needs its own title');
    const map = fs.readFileSync(path.join(dist, 'sitemap.xml'), 'utf8'); [...PAGES, 'privacy'].forEach((id) => assert(map.includes(`/${id}/<`), `${id} is missing from the site map`));
  },
  async 'no invented claims'() {
    const all = ['index.html', 'privacy/index.html', 'thanks/index.html', ...PAGES.map((id) => `${id}/index.html`)].map((f) => fs.readFileSync(path.join(dist, f), 'utf8')).join();
    assert(!/proof of concept|in development|coming soon|\bplanned\b|\bprototype\b|\bpilot\b|to confirm|not built|not in shops|available now|now live|already live|admin@/i.test(all.replace(/<script[^]*?<\/script>/g, '')), 'a status word is on the site');
    assert(!/150\+|99%|24\/7|12\+ |3×|within 24 hours|Urri Travels|MediTour/i.test(all));
  },
  async 'nothing is wider than the screen'({ page }) {
    await Promise.all([[360, 740], [768, 1024], [1024, 640], [1440, 900]].flatMap(([w, h]) => ['/', '/travel/', '/logistics/', '/hospitality/', '/business/', '/privacy/'].map(async (u) => {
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
    await p.click('#panel-travel [data-again]'); assert(await p.isVisible('#panel-travel .cities'));
  },
  async 'retail sums and stock are right'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/retail/');
    assert(await p.isDisabled('#tpay'));
    for (const i of [0, 0, 1]) await p.locator('[data-scan]').nth(i).click();
    assert.equal(await p.textContent('#ttotal'), 'BDT 1,160'); await next(p); // 2 x 460 + 240
    assert.equal(await p.textContent('#rchange'), 'BDT 340'); await next(p);
    assert.match(await p.textContent('#slevels'), /Rice, 5 kg3 left.*Tea, 400 g8 left/); assert.match(await p.textContent('#snote'), /One shelf/);
    await next(p); assert.match(await p.textContent('#dnote'), /Delivered/);
    await p.click('#panel-retail [data-again]'); assert.equal(await p.textContent('#ttotal'), 'BDT 0');
    for (let i = 0; i < 4; i++) await p.locator('[data-scan]').nth(3).click();
    assert(await p.locator('[data-scan]').nth(3).isDisabled(), 'cannot sell more than there is');
  },
  async 'insurance limits and approvals are right'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/insurance/');
    const file = async (bill) => { await p.fill('#camount', String(bill)); await next(p); await next(p); return [await p.textContent('#dpay'), await p.textContent('#dwho')]; };
    assert.deepEqual(await file(48000), ['BDT 43,000', 'Approved by the claims officer']); await next(p); assert.match(await p.textContent('#pnote'), /^Paid/); await p.click('#panel-insurance [data-again]');
    assert.deepEqual(await file(56000), ['BDT 51,000', 'Approved by the claims manager']); await next(p); await p.click('#panel-insurance [data-again]');
    assert.deepEqual(await file(300000), ['BDT 1,95,000', 'Approved by the claims manager']); // capped at 200000, less 5000
  },
  async 'healthcare quotes sort, and the choice carries through'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/healthcare/');
    await p.click('label:has(input[name=ward][value="3"])'); await next(p); assert.match(await p.textContent('#vadvice'), /valve repair/); await next(p);
    assert.match(await p.locator('#quotes label').first().textContent(), /India/);
    await p.click('label:has(input[name=sortby][value="1"])'); assert.match(await p.locator('#quotes label').first().textContent(), /Singapore/);
    await p.locator('#quotes label').first().click(); await next(p);
    assert.match(await p.textContent('#jplace'), /Singapore/); assert.equal(await p.textContent('#jcost'), 'BDT 27,00,000');
  },
  async 'supply chain total is right'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/logistics/');
    await p.click('label:has(input[name=good][value="1"])'); await p.click('label:has(input[name=speed][value="1"])'); assert.equal(await p.textContent('#ototal'), 'BDT 4,650');
    await next(p); await next(p); await next(p); assert.equal(await p.textContent('#fwhat'), 'Running shoes');
  },
  async 'banking: a late shipment goes back, a good file is approved'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/banking/');
    await p.click('label:has(input[name=shipdate][value="1"])'); await next(p); assert.equal(await p.locator('#lcchecks .ask').count(), 1); await next(p); assert.match(await p.textContent('#lcwho'), /^Sent back/); assert.match(await p.textContent('#lcwhy'), /18 April/);
    await p.click('#panel-banking [data-again]'); await p.click('label:has(input[name=shipdate][value="0"])'); await next(p); assert.equal(await p.locator('#lcchecks .ask').count(), 0); await next(p); assert.match(await p.textContent('#lcwho'), /^Approved/); assert.match(await p.textContent('#lcnote'), /MT700/); assert.match(await p.textContent('#lclines'), /USD 84,000/);
  },
  async 'hospitality: room and dinner add up on one bill'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/hospitality/');
    await p.click('label:has(input[name=room][value="1"])'); await p.click('[data-night="1"]'); await next(p); assert.equal(await p.textContent('#roomno'), '706'); await next(p); assert(await p.isDisabled('#tokitchen'));
    for (const i of [0, 0, 3]) await p.locator('[data-dish]').nth(i).click(); assert.equal(await p.textContent('#dtotal'), 'BDT 2,120'); await next(p);
    assert.equal(await p.textContent('#htotal'), 'BDT 31,520'); // 3 x 9800 + 2 x 950 + 220
  },
  async 'garments: more lines make the date, and the money is right'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/garments/');
    assert.match(await p.textContent('#plandays'), /^12 days: too late/); await p.click('[data-line="1"]'); assert.match(await p.textContent('#plandays'), /^6 days: on time/); await next(p); assert.equal(await p.textContent('#cloth'), '2,160 kg'); assert.equal(await p.textContent('#cartons'), '300'); await next(p);
    assert.deepEqual(await Promise.all(['#svalue', '#scost', '#sleft'].map((q) => p.textContent(q))), ['USD 33,000', 'USD 26,400', 'USD 6,600']); assert.match(await p.textContent('#shipnote'), /^On board/);
  },
  async 'fitness: the door stops an ended membership until it is renewed'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/fitness/'); const mim = p.locator('[data-member]').nth(1);
    await mim.click(); assert.match(await p.textContent('#doornote'), /stays shut/); assert.match(await mim.textContent(), /Renew, BDT 2,500/); await mim.click(); assert(await mim.isDisabled()); await p.locator('[data-member]').nth(0).click(); await next(p);
    await p.click('label:has(input[name=gymclass][value="1"])'); assert.match(await p.textContent('#classnote'), /waiting list/); await p.click('label:has(input[name=gymclass][value="0"])'); await next(p);
    assert.deepEqual(await Promise.all(['#gin', '#gout', '#gmoney', '#gseats'].map((q) => p.textContent(q))), ['2', '1', 'BDT 2,500', '13 of 15']);
  },
  async 'business: Bangla is answered in Bangla, a complaint goes to a person'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/business/');
    await p.click('label:has(input[name=channel][value="1"])'); await next(p); assert.equal(await p.getAttribute('#atext', 'lang'), 'bn'); assert.match(await p.textContent('#atext'), /রাত ৯টা/); await next(p); assert.equal(await p.textContent('#rlang'), 'Bangla');
    await p.click('#panel-business [data-again]'); await p.click('label:has(input[name=channel][value="3"])'); await next(p); await next(p); assert.match(await p.textContent('#rwho'), /person/);
  },
  async 'products: 39, found by words, opened from the list and in the sign'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/'); assert.equal(await p.locator('#index li').count(), 39);
    await p.fill('#search', 'whatsapp'); const some = await p.locator('#index li:visible').count(); assert(some > 0 && some < 39); assert.match(await p.textContent('#found'), new RegExp(`^${some} product`)); await p.fill('#search', 'zebra'); assert.match(await p.textContent('#found'), /Nothing fits/);
    await p.fill('#search', 'garment buyer'); await p.fill('#search', ''); await p.click('#index [data-go=banking][data-more]'); assert(p.url().endsWith('/banking/')); assert(await p.evaluate(() => document.activeElement.matches('[data-good] h3')), 'the product text has the focus');
    await p.evaluate(() => scrollTo(0, 0)); await p.click('#panel-banking [data-tab=goods]'); assert.equal(await p.locator('#panel-banking .rows > li').count(), 9); assert(!(await p.isVisible('#panel-banking .steps')));
    await p.click('#panel-banking [data-fold]'); assert(!(await p.isVisible('#panel-banking .rows'))); assert(await p.isVisible('#t-banking')); await p.click('#panel-banking [data-fold]'); assert(await p.isVisible('#panel-banking .rows'));
    await p.click('#panel-banking [data-pane=goods] .btn'); assert.equal(await p.inputValue('#f-industry'), 'banking'); await p.click('[data-content=banking] [data-about]'); assert.match(await p.inputValue('#f-message'), /^We are interested in /);
    const shared = await page({ reducedMotion: 'reduce' }); await shared.goto(shared.site + '/#' + await p.$eval('[data-content=retail] [data-good]', (g) => g.id)); assert(await shared.isVisible('#panel-retail'));
  },
  async 'the empty lot takes a name, and treats it as text'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/#yours');
    await p.click('#yform button'); assert(await p.isVisible('#yerr'));
    await p.fill('#trade', '<img src=x>&a=b'); await p.press('#trade', 'Enter');
    assert.equal(await p.textContent('#ytrade'), '<img src=x>&a=b'); assert.equal(await p.locator('#ytrade img').count(), 0);
    await p.click('#panel-yours [data-enquire]'); assert.equal(await p.inputValue('#f-industry'), 'other'); assert.equal(await p.inputValue('#f-message'), 'We run: <img src=x>&a=b\n');
  },
  async 'day, sunset and night work without 3D and are remembered'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/');
    const src = () => p.getAttribute('.poster img', 'src'), pressed = () => p.locator('.times [aria-pressed=true]').evaluateAll((b) => b.map((x) => x.dataset.time).join());
    assert.equal(await src(), '/city-wide.webp'); assert.equal(await pressed(), 'dusk');
    for (const [t, file] of [['night', '/city-wide-night.webp'], ['day', '/city-wide-day.webp']]) {
      await p.click(`.times [data-time=${t}]`); assert.equal(await src(), file); assert.equal(await pressed(), t);
      assert(await p.evaluate(async () => { const i = document.querySelector('.poster img'); await i.decode(); return i.naturalWidth > 0; }), `${file} does not load`);
    }
    await p.click('#dock [data-go=retail]'); assert(await p.isVisible('.times'));
    await p.goto(p.site + '/insurance/'); assert.equal(await pressed(), 'day'); assert.equal(await src(), '/city-wide-day.webp');
    await p.click('.times [data-time=dusk]'); assert.equal(await src(), '/city-wide.webp');
  },
  async 'phone: one button moves through day, sunset and night, and keeps the focus'({ page }) {
    const p = await page({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' }); await p.goto(p.site + '/');
    for (const t of ['night', 'day', 'dusk']) {
      const b = p.locator('.times button:visible'); assert.equal(await b.count(), 1); assert.equal(await b.getAttribute('data-time'), t);
      const box = await b.boundingBox(); assert(box.width >= 44 && box.height >= 44);
      await b.focus(); await p.keyboard.press('Enter'); assert.equal(await p.getAttribute('#stage', 'data-time'), t);
      assert.equal(await p.evaluate(() => !!document.activeElement.closest('.times')), true, 'focus was lost');
    }
    const [a, b] = await p.evaluate(() => ['.brand', '.top nav'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.right]; })); assert(a[1] < b[0] && b[1] <= 360, 'the header does not fit');
  },
  async 'words over the city can be read at every hour'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/');
    for (const [t, dark] of [['day', true], ['dusk', false], ['night', false]]) {
      await p.click(`.times [data-time=${t}]`);
      const c = await p.evaluate(() => getComputedStyle(document.querySelector('#hero p')).color.match(/\d+/g).slice(0, 3).map(Number)); assert.equal(c[0] + c[1] + c[2] < 200, dark, `${t}: ${c}`);
    }
  },
  async 'keyboard: open, move, close, and focus returns'({ page }) {
    const p = await page({ reducedMotion: 'reduce' });
    await p.goto(p.site + '/');
    await p.focus('#dock [data-go=insurance]'); await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => document.activeElement.id), 't-insurance');
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.go), 'insurance');
    await p.focus('#dock [data-go=travel]'); await p.keyboard.press('Enter');
    assert(p.url().endsWith('/travel/')); assert.match(await p.title(), /Travel/);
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
    const at = await p.evaluate(() => { const l = document.querySelector('.label[data-go=travel]').getBoundingClientRect(); return [l.x + l.width / 2, l.bottom + 26]; });
    await p.mouse.click(...at); await p.waitForSelector('#panel-travel:not([hidden])');
    await p.keyboard.press('Escape'); await p.click('#toggle3d'); assert.equal(await p.getAttribute('#stage', 'data-mode'), 'still');
    await p.click('#toggle3d'); await live(p);
  },
  async '3D: on a phone the building is in view above the sheet'({ page }) {
    const p = await page({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await p.goto(p.site + '/?quality=low&debug'); await live(p);
    for (const id of [...PAGES, 'yours']) {
      await p.click(`#dock [data-go=${id}]`); await p.evaluate((v) => window.__city.view(v), id); await p.waitForTimeout(500);
      const at = await p.evaluate((v) => window.__city.where(v), id);
      assert(at.x > 0 && at.x < 1 && at.y > 0 && at.y < 0.46, `${id} is out of view: ${JSON.stringify(at)}`);
      await p.keyboard.press('Escape');
    }
  },
  async '3D: full trip lands, and leaving mid-flight is safe'({ page }) {
    const p = await page({ viewport: { width: 640, height: 400 } });
    await p.goto(p.site + '/travel/?quality=low&debug'); await live(p);
    await next(p); await next(p); await next(p);
    await p.waitForFunction(() => document.querySelector('#fly').textContent.startsWith('Arrived in Kathmandu'), null, { timeout: 40000 });
    await p.click('#panel-travel [data-again]'); await next(p); await next(p); await next(p);
    await p.waitForTimeout(1200); await p.keyboard.press('Escape'); await p.waitForTimeout(800);
    await p.click('#dock [data-go=travel]'); assert(await p.isVisible('.step[data-step="0"]'));
  },
  async '3D: day turns to night through sunset, also in the middle of a demo'({ page }) {
    const p = await page({ viewport: { width: 640, height: 400 } }); await p.goto(p.site + '/insurance/?quality=low&debug&time=day'); await live(p);
    assert.equal(await p.evaluate(() => window.__city.hour()), 0); await next(p);
    await p.click('.times [data-time=night]'); await p.waitForFunction(() => { const h = window.__city.hour(); return h > 0.2 && h < 1.8; }, null, { timeout: 9000 });
    await p.waitForFunction(() => window.__city.hour() === 2, null, { timeout: 15000 });
    await next(p); assert(await p.isVisible('#dpay'));
    await p.click('.times [data-time=day]'); await p.click('.times [data-time=dusk]'); await p.waitForFunction(() => window.__city.hour() === 1, null, { timeout: 15000 });
  },
  async '3D: retail demo finishes'({ page }) {
    await demo3d(page, 'retail', async (p) => { for (const i of [0, 0, 3]) await p.locator('[data-scan]').nth(i).click(); await next(p); await next(p); await next(p); }, '#dnote', 'Delivered');
  },
  async '3D: insurance demo finishes'({ page }) {
    await demo3d(page, 'insurance', async (p) => { await next(p); await next(p); await next(p); }, '#pnote', 'Paid');
  },
  async '3D: healthcare demo finishes, and leaving mid-flight is safe'({ page }) {
    const p = await demo3d(page, 'healthcare', async (p) => { await next(p); await next(p); await next(p); }, '#jnote', 'On the way');
    await next(p); await next(p); await next(p); await p.waitForTimeout(1500); await p.keyboard.press('Escape'); await p.waitForTimeout(1500);
    const at = await p.evaluate(() => { window.__city.view('home'); return window.__city.where('healthcare'); }); assert(at.x > 0 && at.x < 1 && at.y > 0 && at.y < 1, 'camera did not come home');
  },
  async '3D: supply chain demo finishes'({ page }) {
    await demo3d(page, 'logistics', async (p) => { await next(p); await next(p); await next(p); }, '#fnote', 'Stock, order');
    // the parcel is dropped at the door only at the end, so the button above proves the flight could be left as well
  },
  async '3D: banking demo opens the vault'({ page }) { await demo3d(page, 'banking', async (p) => { await next(p); await next(p); }, '#lcnote', 'The MT700'); },
  async '3D: hospitality demo finishes'({ page }) { await demo3d(page, 'hospitality', async (p) => { await next(p); await next(p); await p.locator('[data-dish]').nth(1).click(); await next(p); }, '#hnote', 'Served'); },
  async '3D: garments demo finishes'({ page }) { await demo3d(page, 'garments', async (p) => { await p.click('[data-line="1"]'); await next(p); await next(p); }, '#shipnote', 'On board'); },
  async '3D: fitness and business demos finish'({ page }) {
    await demo3d(page, 'fitness', async (p) => { await p.locator('[data-member]').nth(1).click(); await p.locator('[data-member]').nth(1).click(); await next(p); await next(p); }, '#gnote', 'Entry');
    await demo3d(page, 'business', async (p) => { await next(p); await next(p); }, '#rwhat', 'Stock');
  },
  async '3D: the sign hangs beside its building, swings with it and rests again'({ page }) {
    const p = await page({ viewport: { width: 1200, height: 700 } }); await p.goto(p.site + '/retail/?quality=low&debug'); await live(p); await p.waitForSelector('#stage.tied', { timeout: 20000 });
    const at = () => p.$eval('#panel-retail', (e) => e.style.transform); await p.waitForTimeout(1500); const rest = await at(); await p.waitForTimeout(700); assert.equal(await at(), rest, 'the sign must be still when nothing moves');
    await p.click('[data-tool=left]'); await p.waitForFunction((a) => document.querySelector('#panel-retail').style.transform !== a, rest, { timeout: 8000 });
    const free = await p.evaluate(() => { const s = document.querySelector('#stage').getBoundingClientRect(), x = document.querySelector('#panel-retail').getBoundingClientRect(); return x.left / s.width; }); assert(free > 0.5, `the sign covers the city from ${free}`);
    assert.equal(await p.evaluate(() => document.elementFromPoint(1000, 116)?.id), 'city', 'between the words you can still take hold of the city');
  },
  async '3D: a building goes up on the empty lot'({ page }) {
    await demo3d(page, 'yours', async (p) => { await p.fill('#trade', 'Bakery'); await p.click('#yform button'); }, '#ytrade', 'Bakery');
  },
};

// Usage: node tests/site.test.cjs [words] runs the checks whose name holds the words; "light" and "3D" are the two halves.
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
  const list = Object.entries(tests).filter(([n]) => !only || (only === 'light' ? !n.startsWith('3D') : only === '3D' ? n.startsWith('3D') : n.includes(only)));
  await Promise.all(list.filter(([n]) => !n.startsWith('3D')).map(run));   // light checks together
  const heavy = list.filter(([n]) => n.startsWith('3D')); // then the 3D ones, three at a time
  await Promise.all([0, 1, 2].map(async () => { for (let t; (t = heavy.shift());) await run(t); }));
  for (const b of Object.values(browsers)) await (await b).close();
  srv.close(); process.exit(bad ? 1 : 0);
})();
