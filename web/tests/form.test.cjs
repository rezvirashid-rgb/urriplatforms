// The contact form in a real browser, against the real enquiry service, with a stand-in for HubSpot. Nothing leaves this computer.
// Run: npm run build && node tests/form.test.cjs
const { chromium } = require('playwright'), assert = require('assert'), path = require('path'), fs = require('fs'), os = require('os');
const serve = require('./serve.cjs'), dist = path.join(__dirname, '../dist');
const visible = (p, s) => p.locator(s).isVisible();
const fill = async (p, o = {}) => { for (const [k, v] of Object.entries({ name: 'Nadia Karim', email: 'nadia@example.com', message: 'We run three shops and lose track of stock.', ...o })) await p.fill(`#f-${k}`, v); };
const person = (p) => p.waitForFunction(() => performance.now() > 2100); // quicker than this looks like a robot

const tests = {
  async 'a visitor sends an enquiry from a building'({ page, s }) {
    const p = await page({ reducedMotion: 'no-preference', viewport: { width: 640, height: 400 } }); await p.goto(p.site + '/retail-distribution-supply-chain/?quality=low'); assert.equal(await p.inputValue('#f-industry'), 'retail-distribution-supply-chain'); assert.equal(await p.inputValue('#f-topic'), 'demo');
    await fill(p, { business: 'Karim Stores', phone: '+880 1700 000000' }); await person(p); await p.click('#send'); await p.waitForSelector('#sent:not([hidden])');
    assert.equal(await p.textContent('#sent-title'), 'Thank you, Nadia Karim'); assert.equal(await p.textContent('#sent-to'), 'nadia@example.com'); assert.equal(await p.evaluate(() => document.activeElement.id), 'sent-title');
    await s.post.wake(); assert.equal([...s.hs.deals.values()][0].dealname, 'Urri Platforms, Retail, distribution and supply chain: Karim Stores'); assert.equal(s.store.all()[0].spam, null);
    await p.click('#more'); assert.equal(await p.inputValue('#f-name'), ''); assert(!(await visible(p, '#e-name')));
  },
  async 'mistakes are explained next to the field'({ page, s }) {
    const p = await page(); await p.goto(p.site + '/'); assert.equal(await p.inputValue('#f-industry'), ''); await p.click('#send');
    for (const f of ['name', 'email', 'industry']) assert(await visible(p, `#e-${f}`), f);
    assert(!(await visible(p, '#e-message')), 'a demo needs no message'); await p.selectOption('#f-topic', 'sales'); assert(await visible(p, '#e-message'));
    assert.equal(await p.evaluate(() => document.activeElement.id), 'f-name'); assert.equal(await p.getAttribute('#f-name', 'aria-invalid'), 'true');
    await p.fill('#f-name', 'Nadia'); assert(!(await visible(p, '#e-name'))); assert.equal(await p.getAttribute('#f-name', 'aria-invalid'), null);
    assert.equal(s.store.all().length, 0);
  },
  async 'after a lost connection the words stay, and trying again sends once'({ page, s }) {
    const p = await page(); await p.goto(p.site + '/travel-aviation/'); await fill(p); await person(p);
    let first = true; // the enquiry arrives, the answer does not
    await p.route('**/api/enquiry', async (r) => { if (first) { first = false; await r.fetch(); await r.abort(); } else await r.continue(); });
    await p.click('#send'); await p.waitForSelector('#oops:not([hidden])'); assert.equal(await p.inputValue('#f-message'), 'We run three shops and lose track of stock.');
    const mail = new URL(await p.getAttribute('#oops a', 'href')); assert.equal(mail.pathname, 'info@urriplatforms.com'); assert(mail.searchParams.get('body').includes('lose track of stock'));
    await p.click('#send'); await p.waitForSelector('#sent:not([hidden])'); assert.equal(s.store.all().length, 1); p.errors.length = 0; // the cut connection is reported by the browser
  },
  async 'a demo request from a product page reaches HubSpot with the product'({ page, s }) {
    const p = await page(); await p.goto(p.site + '/products/pos-software/'); assert.equal(await p.textContent('#about-name'), 'POS Software');
    await fill(p, { message: '' }); await person(p); await p.click('#send'); await p.waitForSelector('#sent:not([hidden])'); await s.post.wake();
    assert.equal([...s.hs.deals.values()][0].dealname, 'Urri Platforms, POS Software: Nadia Karim'); assert.deepEqual([s.store.all()[0].topic, s.store.all()[0].product], ['demo', 'POS Software']);
    assert.deepEqual(s.store.visits('2000-01-01').map((r) => [r.page, r.event, r.n]), [['/products/pos-software/', 'form-sent', 1], ['/products/pos-software/', 'view', 1]]);
    await p.click('#more'); assert.equal(await p.inputValue('#f-product'), 'POS Software');
  },
  async 'every demo leads to the form with its industry chosen'({ page }) {
    const p = await page(); await p.goto(p.site + '/'); await p.click('#labels [data-go=travel]'); await p.keyboard.press('Escape');
    const ids = { travel: 'travel-aviation', banking: 'banking-insurance-finance', retail: 'retail-distribution-supply-chain', logistics: 'retail-distribution-supply-chain', insurance: 'banking-insurance-finance', hospitality: 'hospitality-healthcare', healthcare: 'hospitality-healthcare', garments: 'manufacturing-workforce-wellness', fitness: 'manufacturing-workforce-wellness', business: 'business-education-ai' };
    assert.deepEqual([...new Set(await p.$$eval('.panel .step [data-enquire]', (l) => l.map((a) => a.dataset.enquire)))].sort(), [...Object.keys(ids), 'yours'].sort());
    assert.equal(await p.locator('.panel a[href^="mailto:"]').count(), 0);
    for (const [id, industry] of Object.entries(ids)) { await p.$eval(`.panel [data-enquire=${id}]`, (a) => a.click()); assert.equal(await p.inputValue('#f-industry'), industry, id); }
    assert.equal(await p.evaluate(() => document.activeElement.id), 'f-name'); assert.equal(new URL(p.url()).hash, '');
    const top = await p.$eval('#contact', (e) => e.getBoundingClientRect().top); assert(Math.abs(top) < 200, `the form is ${top}px away`);
  },
  async 'it works without JavaScript'({ page, s }) {
    const p = await page({ javaScriptEnabled: false }); await p.goto(p.site + '/banking-insurance-finance/'); await fill(p); await Promise.all([p.waitForURL('**/thanks/'), p.click('#send')]);
    assert.match(await p.textContent('h1'), /with our team/); assert.equal(s.store.all()[0].industry, 'banking-insurance-finance'); assert.equal(s.store.all()[0].spam, null);
  },
  async 'keyboard only, on a phone screen'({ page, s }) {
    const p = await page({ viewport: { width: 360, height: 740 } }); await p.goto(p.site + '/hospitality-healthcare/'); await p.focus('#f-name');
    for (const t of ['Nadia', 'nadia@example.com', null, '', '', null, 'Patients wait too long for a slot.']) { if (t) await p.keyboard.type(t); await p.keyboard.press('Tab'); }
    assert.equal(await p.evaluate(() => document.activeElement.id), 'send', 'the hidden field must be skipped'); await person(p); await p.keyboard.press('Enter'); await p.waitForSelector('#sent:not([hidden])'); assert.equal(s.store.all()[0].spam, null);
  },
};

(async () => {
  const { makeApp } = await import('../../service/src/app.ts'), { readConfig } = await import('../../service/src/config.ts'), { fakeHubSpot } = await import('../../service/tests/hubspot-double.ts');
  const browser = await chromium.launch(); let bad = 0;
  await Promise.all(Object.entries(tests).filter(([n]) => !process.argv[2] || n.includes(process.argv[2])).map(async ([name, fn]) => {
    const t = Date.now(), hs = await fakeHubSpot(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'urri-'));
    // The site's address is only known once it runs, so it starts first and learns the service's address after.
    const front = await serve(dist, 0, () => api), s = { hs, ...(await makeApp(readConfig({ DATA_DIR: dir, SITE_ORIGIN: front.url, HUBSPOT_API_BASE: hs.url, HUBSPOT_TOKEN: 'test-token' }), true)) };
    const api = await s.app.listen({ port: 0, host: '127.0.0.1' }), pages = [];
    const page = async (o) => { const p = await (await browser.newContext({ reducedMotion: 'reduce', ...o })).newPage(); p.setDefaultTimeout(15000); p.site = front.url; p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.errors.push(m.text())); pages.push(p); return p; };
    try { await fn({ page, s }); const e = pages.flatMap((p) => p.errors); assert(!e.length, 'browser errors: ' + e.join(' | ')); console.log('ok  ', name, `${((Date.now() - t) / 1000).toFixed(1)}s`); }
    catch (e) { bad++; console.log('FAIL', name, '\n    ', String(e.message).split('\n').slice(0, 6).join('\n     ')); }
    for (const p of pages) await p.context().close();
    await s.app.close(); await hs.close(); front.close(); fs.rmSync(dir, { recursive: true });
  }));
  await browser.close(); process.exit(bad ? 1 : 0);
})();
