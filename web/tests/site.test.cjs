// Browser checks for the built site. Run: npm run build && npm test
const { chromium } = require('playwright'), assert = require('assert'), path = require('path'), fs = require('fs');
const serve = require('./serve.cjs');
const dist = path.join(__dirname, '../dist');

const next = (p) => p.click('.panel:not([hidden]) .step:not([hidden]) [data-next]:not([disabled])', { timeout: 25000 });
const PAGES = ['travel', 'banking', 'retail', 'logistics', 'insurance', 'hospitality', 'healthcare', 'garments', 'fitness', 'business'];
const { pathToFileURL } = require('url');
const HOMES = { travel: 'travel-aviation', banking: 'banking-insurance-finance', insurance: 'banking-insurance-finance', retail: 'retail-distribution-supply-chain', logistics: 'retail-distribution-supply-chain', hospitality: 'hospitality-healthcare', healthcare: 'hospitality-healthcare', business: 'business-education-ai', garments: 'manufacturing-workforce-wellness', fitness: 'manufacturing-workforce-wellness' };
const SECOND = ['insurance', 'logistics', 'healthcare', 'fitness'];
/** The address of a building, with anything to add before the #. */
const to = (id, query = '') => (id === 'yours' ? `/${query}#yours` : `/${HOMES[id]}/${query}${SECOND.includes(id) ? '#' + id : ''}`);
const INDUSTRY = [...new Set(Object.values(HOMES))];
const read = (f) => fs.readFileSync(path.join(dist, f), 'utf8');
const walk = (d = '') => fs.readdirSync(path.join(dist, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}${e.name}/`) : [`${d}${e.name}`]));
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
const data = async () => (await import(pathToFileURL(path.join(__dirname, '../src/data/products.ts')))).PRODUCTS;
const label = (id) => `#labels [data-go=${id}]`;
const live = (p) => p.waitForSelector('#stage.live', { timeout: 30000 });

/** Starts a 3D demo, then waits until its closing sentence says it is finished. */
const demo3d = async (page, id, act, last, words) => {
  const p = await page({ viewport: { width: 640, height: 400 } });
  await p.goto(p.site + to(id, '?quality=low&debug')); await live(p);
  await act(p);
  await p.waitForFunction(([s, w]) => document.querySelector(s).textContent.startsWith(w), [last, words], { timeout: 40000 });
  await p.click('.panel:not([hidden]) .step:not([hidden]) [data-again]'); assert(await p.isVisible(`#panel-${id} .step[data-step="0"]`));
  return p;
};

const tests = {
  async 'pages hold their text without JavaScript'() {
    const list = { '': ['Transform Operations. Accelerate Growth.', 'We help organisations increase revenue', 'Request a Demo', 'Explore Solutions', 'Step inside your industry', 'Find what you need', '+880 1895-610102', 'info@urriplatforms.com'],
      'travel-aviation': ['B2B Travel Platform', 'Prepare the quote'], 'banking-insurance-finance': ['LC Automation', 'Read the documents', 'File the claim'], 'retail-distribution-supply-chain': ['POS Software', 'Place the order'],
      'hospitality-healthcare': ['Check the guest in', 'Book the visit'], 'business-education-ai': ['AI App Bundle', 'Let the agent answer'], 'manufacturing-workforce-wellness': ['HRMS', 'Start the line', 'Open the classes'] };
    for (const [id, words] of Object.entries(list)) {
      const f = id ? `${id}/index.html` : 'index.html', html = read(f);
      words.forEach((w) => assert(html.includes(w), `${f} lacks "${w}"`));
    }
  },
  async 'search: every page has its own title, description, heading and address, and the site map lists them all'() {
    const pages = walk().filter((f) => f.endsWith('index.html')), seen = { title: new Set(), description: new Set() }, listed = [];
    for (const f of pages) {
      const html = read(f), url = `https://urriplatforms.com/${f.replace(/index\.html$/, '')}`;
      if (/name="robots" content="noindex"/.test(html)) continue;
      listed.push(url);
      const title = html.match(/<title>(.*?)<\/title>/)[1], description = html.match(/name="description" content="(.*?)"/)[1];
      assert(!seen.title.has(title), `${f} repeats a title`); assert(!seen.description.has(description), `${f} repeats a description`); seen.title.add(title); seen.description.add(description);
      assert(description.length >= 30 && description.length <= 220, `${f}: description is ${description.length} letters`);
      assert.equal((html.replace(/<template[^]*?<\/template>/g, '').match(/<h1[\s>]/g) || []).length, 1, `${f} needs one h1`);
      assert(html.includes(`<link rel="canonical" href="${url}">`), `${f} has no canonical address`);
      assert(!/<script(?![^>]*(src=|ld\+json))/.test(html), `${f} has an inline script`); assert(!/\sstyle="/.test(html), `${f} has an inline style, which the server refuses`);
      const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1])['@graph'], types = graph.map((x) => x['@type']);
      assert(types.includes('Organization') && types.includes('WebSite'), f);
      assert(!/"(AggregateRating|Review|price|aggregateRating)"/.test(JSON.stringify(graph)), `${f} claims a price or a rating`);
      const img = html.match(/property="og:image" content="https:\/\/urriplatforms\.com\/(.*?)"/)[1]; assert(fs.existsSync(path.join(dist, img)), `${f}: no share picture ${img}`);
      if (f.startsWith('products/') && f !== 'products/index.html') assert(types.includes('SoftwareApplication') && types.includes('BreadcrumbList'), f);
      if (INDUSTRY.some((i) => f === `${i}/index.html`)) assert(types.includes('Service') && types.includes('BreadcrumbList'), f);
    }
    assert.equal(listed.length, 48, 'home, 6 industries, 39 products, all products, privacy');
    const map = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]); assert.deepEqual(map.sort(), listed.sort());
    const counted = (await import(pathToFileURL(path.join(__dirname, '../../shared/pages.ts')))).PAGES; assert.deepEqual(counted.map((p) => `https://urriplatforms.com${p}`).sort(), listed, 'the server counts exactly these pages');
    assert.match(read('robots.txt'), /User-agent: \*\s+Allow: \//);
  },
  async 'every link leads somewhere, and there is one phone number'() {
    const html = walk().filter((f) => f.endsWith('.html')), missing = new Set();
    for (const f of html) {
      for (const [, url] of read(f).matchAll(/\s(?:href|src|action)="([^"]+)"/g)) {
        if (/^tel:/.test(url)) assert.equal(url, 'tel:+8801895610102', f);
        else if (/wa\.me|whatsapp/.test(url)) assert(url.startsWith('https://wa.me/8801895610102?text='), `${f}: ${url}`);
        else if (/^mailto:/.test(url)) assert(url.startsWith('mailto:info@urriplatforms.com'), `${f}: ${url}`);
        else if (url.startsWith('/') && !url.startsWith('/api/')) {
          const [file, hash] = url.split('#'), target = path.join(dist, file.split('?')[0]), page = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, 'index.html') : target;
          if (!fs.existsSync(page)) missing.add(`${f} → ${url}`); else if (hash && !fs.readFileSync(page, 'utf8').includes(`id="${hash}"`) && !['insurance', 'logistics', 'healthcare', 'fitness'].includes(hash)) missing.add(`${f} → ${url}`);
        } else if (/^https?:/.test(url)) assert(url.startsWith('https://urriplatforms.com'), `${f} points at another site: ${url}`);
      }
      for (const [, set] of read(f).matchAll(/\ssrcset="([^"]+)"/g)) for (const s of set.split(',')) assert(fs.existsSync(path.join(dist, s.trim().split(' ')[0])), `${f}: ${s}`);
    }
    assert.deepEqual([...missing], []);
    const everything = walk().filter((f) => /\.(html|js|css|xml|txt|json)$/.test(f)).map(read).join('\n');
    assert(!/1719[\s-]?923|1719923635/.test(everything), 'the old number is still on the site');
  },
  async 'nothing is lost: every product text from before is on its new page, and all 39 match the catalogue'() {
    const before = require('./fixtures/products-before.json'), renamed = require('./fixtures/renamed.json'), catalogue = require('./fixtures/catalogue.json'), now = await data();
    const lost = [];
    for (const old of before) {
      const id = renamed[old.id] ?? old.id, text = plain(read(`products/${id}/index.html`));
      for (const words of [old.what, ...old.parts, ...old.fixes, ...old.gains, ...old.who]) if (!text.includes(words.replace(/\s+/g, ' '))) lost.push(`${old.name}: ${words}`);
    }
    assert.deepEqual(lost, []); assert.equal(before.length, 39); assert.equal(now.length, 39); assert.equal(catalogue.length, 39);
    const industry = (await import(pathToFileURL(path.join(__dirname, '../src/data/industries.ts')))).industryOf;
    for (const c of catalogue) {
      const g = now.find((x) => x.name === c.name); assert(g, `${c.name} is missing`);
      assert.deepEqual([g.short, g.top, g.benefit], [c.short, c.features, c.benefit], c.name); assert.equal(industry(g.place).name, c.industry, c.name);
      const text = plain(read(`products/${g.id}/index.html`)); [c.name, c.short, c.benefit, ...c.features].forEach((w) => assert(text.includes(w), `${c.name}: ${w}`));
    }
  },
  async 'every product page is titled for what buyers search'() {
    const all = await data(), seen = new Set();
    for (const g of all) {
      const html = read(`products/${g.id}/index.html`), title = plain(html.match(/<title>(.*?)<\/title>/)[1]), description = plain(html.match(/name="description" content="(.*?)"/)[1]);
      const own = title.replace(' | Urri Platforms', ''), name = g.name.replace(/ (Software|System|App|Platform)$/, '');
      assert(own.startsWith(name), `${g.name}: the title "${own}" does not lead with the name`); assert(own.length > g.name.length && own.length <= 62, `${g.name}: title is ${own.length} letters`);
      assert(description.length >= 70 && description.length <= 160, `${g.name}: description is ${description.length} letters`);
      assert(!seen.has(own) && !seen.has(description)); seen.add(own).add(description);
    }
  },
  async 'no invented claims, and no status words'() {
    const all = walk().filter((f) => f.endsWith('.html')).map(read).join().replace(/<script[^]*?<\/script>/g, '');
    assert(!/proof of concept|in development|coming soon|\bplanned\b|\bprototype\b|\bpilot\b|to confirm|not built|not in shops|available now|now live|already live|admin@/i.test(all), 'a status word is on the site');
    assert(!/150\+|99%|12\+ |3×|within 24 hours|Urri Travels|MediTour|testimonial|ISO ?27001|BDT/i.test(all));
  },
  async 'a visitor saving data gets the still picture, and can still ask for 3D'({ page }) {
    const p = await page(); await p.addInitScript(() => Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true }) }));
    await p.goto(p.site + '/'); assert.equal(await p.getAttribute('#stage', 'data-mode'), 'still'); assert.equal(await p.textContent('#toggle3d'), 'Turn on 3D');
  },
  async 'nothing is wider than the screen'({ page }) {
    await Promise.all([[360, 740], [390, 844], [768, 1024], [1024, 640], [1280, 720], [1440, 900], [1920, 1080]].flatMap(([w, h]) => ['/', '/travel-aviation/', '/retail-distribution-supply-chain/#logistics', '/products/', '/products/hotel-property-management-system/', '/privacy/'].map(async (u) => {
      const p = await page({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
      await p.goto(p.site + u);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(over <= 0, `${u} at ${w}px is ${over}px too wide`);
      const head = await p.evaluate(() => { const r = [...document.querySelectorAll('#top > *, #top nav > *')].filter((e) => e.offsetParent && !e.matches('nav')).map((e) => e.getBoundingClientRect()).filter((r) => r.width); return { out: r.some((a) => a.left < 0 || a.right > innerWidth), clash: r.some((a, i) => r.some((b, k) => k > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)) }; });
      assert(!head.out && !head.clash, `the menu bar does not fit on ${u} at ${w}px`);
    })));
  },
  async 'first screen: only the names are over the city, each with its own space'({ page }) {
    await Promise.all([[360, 640], [390, 844], [768, 1024], [1024, 640], [1280, 720], [1440, 900], [1920, 1080]].map(async ([w, h]) => {
      const p = await page({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }); await p.goto(p.site + '/'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
      const r = await p.evaluate(() => {
        const s = document.querySelector('#stage').getBoundingClientRect(), box = (e) => e.getBoundingClientRect(), shown = (e) => { const r = box(e), c = getComputedStyle(e); return r.width > 1 && r.height > 1 && e.checkVisibility() && c.visibility === 'visible' && c.opacity !== '0'; };
        const over = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        const names = [...document.querySelectorAll('#labels [data-go]')].filter(shown);
        const other = [...document.querySelectorAll('body *')].filter((e) => !e.closest('#stage') && !e.contains(document.querySelector('#stage')) && shown(e) && over(box(e), s)).map((e) => e.tagName + '.' + e.className);
        const clash = names.flatMap((a, i) => names.slice(i + 1).filter((b) => over(box(a), box(b))).map((b) => `${a.textContent}/${b.textContent}`));
        const out = names.filter((a) => { const r = box(a); return r.left < 0 || r.right > innerWidth || r.top < s.top || r.bottom > s.bottom; }).map((a) => a.textContent);
        const cta = [...document.querySelectorAll('.say-it .btn, .say-it .hl')].map(box);
        return { n: names.length, other, clash, out, below: cta.some((c) => c.bottom > innerHeight), inside: [...document.querySelectorAll('#stage > :not(.poster, canvas, #labels, svg)')].filter(shown).map((e) => e.id) };
      });
      assert.deepEqual(r, { n: 11, other: [], clash: [], out: [], below: false, inside: [] }, `${w}×${h} ${JSON.stringify(r)}`);
    }));
  },
  async 'the trip works without 3D, and the sums are right'({ page }) {
    const p = await page({ reducedMotion: 'reduce' });
    await p.goto(p.site + to('travel'));
    assert.equal(await p.getAttribute('#stage', 'data-mode'), 'still');
    await p.click('label:has(#city-dubai)'); await p.click('[data-pax="1"]'); await next(p);
    // 3 travellers x (520 + 350 + 55 + 110) = 3105, plus 12%
    assert.equal(await p.textContent('#qprofit'), 'USD 373');
    assert.equal(await p.textContent('#qtotal'), 'USD 3,478');
    await p.fill('#margin', '20'); assert.equal(await p.textContent('#qtotal'), 'USD 3,726');
    await next(p); await next(p);
    assert.equal(await p.textContent('#pcode'), 'DXB'); assert.equal(await p.textContent('#ppax'), '3');
    await p.click('#panel-travel [data-again]'); assert(await p.isVisible('#panel-travel .cities'));
  },
  async 'retail sums and stock are right'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + to('retail'));
    assert(await p.isDisabled('#tpay'));
    for (const i of [0, 0, 1]) await p.locator('[data-scan]').nth(i).click();
    assert.equal(await p.textContent('#ttotal'), 'USD 20'); await next(p); // 2 x 8 + 4
    assert.equal(await p.textContent('#rchange'), 'USD 30'); await next(p);
    assert.match(await p.textContent('#slevels'), /Rice, 5 kg3 left.*Tea, 400 g8 left/); assert.match(await p.textContent('#snote'), /One shelf/);
    await next(p); assert.match(await p.textContent('#dnote'), /Delivered/);
    await p.click('#panel-retail [data-again]'); assert.equal(await p.textContent('#ttotal'), 'USD 0');
    for (let i = 0; i < 4; i++) await p.locator('[data-scan]').nth(3).click();
    assert(await p.locator('[data-scan]').nth(3).isDisabled(), 'cannot sell more than there is');
  },
  async 'insurance limits and approvals are right'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + to('insurance'));
    const file = async (bill) => { await p.fill('#camount', String(bill)); await next(p); await next(p); return [await p.textContent('#dpay'), await p.textContent('#dwho')]; };
    assert.deepEqual(await file(1200), ['USD 1,075', 'Approved by the claims officer']); await next(p); assert.match(await p.textContent('#pnote'), /^Paid/); await p.click('#panel-insurance [data-again]');
    assert.deepEqual(await file(1450), ['USD 1,325', 'Approved by the claims manager']); await next(p); await p.click('#panel-insurance [data-again]');
    assert.deepEqual(await file(7500), ['USD 4,875', 'Approved by the claims manager']); // capped at 5000, less 125
  },
  async 'healthcare quotes sort, and the choice carries through'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + to('healthcare'));
    await p.click('label:has(input[name=ward][value="3"])'); await next(p); assert.match(await p.textContent('#vadvice'), /valve repair/); await next(p);
    assert.match(await p.locator('#quotes label').first().textContent(), /India/);
    await p.click('label:has(input[name=sortby][value="1"])'); assert.match(await p.locator('#quotes label').first().textContent(), /Singapore/);
    await p.locator('#quotes label').first().click(); await next(p);
    assert.match(await p.textContent('#jplace'), /Singapore/); assert.equal(await p.textContent('#jcost'), 'USD 24,300');
  },
  async 'supply chain total is right'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + to('logistics'));
    await p.click('label:has(input[name=good][value="1"])'); await p.click('label:has(input[name=speed][value="1"])'); assert.equal(await p.textContent('#ototal'), 'USD 49');
    await next(p); await next(p); await next(p); assert.equal(await p.textContent('#fwhat'), 'Running shoes');
  },
  async 'banking: a late shipment goes back, a good file is approved'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + to('banking'));
    await p.click('label:has(input[name=shipdate][value="1"])'); await next(p); assert.equal(await p.locator('#lcchecks .ask').count(), 1); await next(p); assert.match(await p.textContent('#lcwho'), /^Sent back/); assert.match(await p.textContent('#lcwhy'), /18 April/);
    await p.click('#panel-banking [data-again]'); await p.click('label:has(input[name=shipdate][value="0"])'); await next(p); assert.equal(await p.locator('#lcchecks .ask').count(), 0); await next(p); assert.match(await p.textContent('#lcwho'), /^Approved/); assert.match(await p.textContent('#lcnote'), /MT700/); assert.match(await p.textContent('#lclines'), /USD 84,000/);
  },
  async 'hospitality: room and dinner add up on one bill'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + to('hospitality'));
    await p.click('label:has(input[name=room][value="1"])'); await p.click('[data-night="1"]'); await next(p); assert.equal(await p.textContent('#roomno'), '706'); await next(p); assert(await p.isDisabled('#tokitchen'));
    for (const i of [0, 0, 3]) await p.locator('[data-dish]').nth(i).click(); assert.equal(await p.textContent('#dtotal'), 'USD 23'); await next(p);
    assert.equal(await p.textContent('#htotal'), 'USD 293'); // 3 x 90 + 2 x 10 + 3
  },
  async 'garments: more lines make the date, and the money is right'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + to('garments'));
    assert.match(await p.textContent('#plandays'), /^12 days: too late/); await p.click('[data-line="1"]'); assert.match(await p.textContent('#plandays'), /^6 days: on time/); await next(p); assert.equal(await p.textContent('#cloth'), '2,160 kg'); assert.equal(await p.textContent('#cartons'), '300'); await next(p);
    assert.deepEqual(await Promise.all(['#svalue', '#scost', '#sleft'].map((q) => p.textContent(q))), ['USD 33,000', 'USD 26,400', 'USD 6,600']); assert.match(await p.textContent('#shipnote'), /^On board/);
  },
  async 'fitness: the door stops an ended membership until it is renewed'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + to('fitness')); const mim = p.locator('[data-member]').nth(1);
    await mim.click(); assert.match(await p.textContent('#doornote'), /stays shut/); assert.match(await mim.textContent(), /Renew, USD 25/); await mim.click(); assert(await mim.isDisabled()); await p.locator('[data-member]').nth(0).click(); await next(p);
    await p.click('label:has(input[name=gymclass][value="1"])'); assert.match(await p.textContent('#classnote'), /waiting list/); await p.click('label:has(input[name=gymclass][value="0"])'); await next(p);
    assert.deepEqual(await Promise.all(['#gin', '#gout', '#gmoney', '#gseats'].map((q) => p.textContent(q))), ['2', '1', 'USD 25', '13 of 15']);
  },
  async 'business: Bangla is answered in Bangla, a complaint goes to a person'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + to('business'));
    await p.click('label:has(input[name=channel][value="1"])'); await next(p); assert.equal(await p.getAttribute('#atext', 'lang'), 'bn'); assert.match(await p.textContent('#atext'), /রাত ৯টা/); await next(p); assert.equal(await p.textContent('#rlang'), 'Bangla');
    await p.click('#panel-business [data-again]'); await p.click('label:has(input[name=channel][value="3"])'); await next(p); await next(p); assert.match(await p.textContent('#rwho'), /person/);
  },
  async 'products: 39, found by words, each two clicks from the front page'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + '/'); assert.equal(await p.locator('#index li').count(), 39);
    await p.fill('#search', 'whatsapp'); const some = await p.locator('#index li:visible').count(); assert(some > 0 && some < 39); assert.match(await p.textContent('#found'), new RegExp(`^${some} product`)); await p.fill('#search', 'zebra'); assert.match(await p.textContent('#found'), /Nothing fits/);
    await p.evaluate(() => scrollTo(0, 0));
    await p.click('.solutions summary'); assert.equal(await p.locator('.mega li a:visible').count(), 39);
    await p.keyboard.press('Escape'); assert.equal(await p.locator('.mega li a:visible').count(), 0); assert.equal(await p.evaluate(() => document.activeElement.tagName), 'SUMMARY');
    await p.click('.solutions summary'); await p.click('.mega a[href="/products/trade-operations/"]'); await p.waitForURL('**/products/trade-operations/'); assert.equal(await p.textContent('h1'), 'Trade Operations');
    assert.equal(await p.getAttribute('#f-product', 'value'), 'Trade Operations'); assert.equal(await p.inputValue('#f-industry'), 'banking-insurance-finance');
    assert.equal(await p.locator('#solutions .card-list a').count(), 0);
    const phone = await page({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' }); await phone.goto(phone.site + '/');
    await phone.click('#menu'); assert.equal(await phone.getAttribute('#menu', 'aria-expanded'), 'true'); assert.equal(await phone.locator('.mega li a:visible').count(), 39);
    await phone.click('.mega a[href="/products/hrms/"]'); await phone.waitForURL('**/products/hrms/');
    await phone.goto(phone.site + '/'); assert.equal(await phone.locator('#solutions .card-list a').count(), 39);
  },
  async 'an industry page: both buildings, the sign, and the way to the form'({ page }) {
    const p = await page({ reducedMotion: 'reduce' }); await p.goto(p.site + to('banking'));
    await p.click('#panel-banking [data-tab=goods]'); assert.equal(await p.locator('#panel-banking .rows > li').count(), 9); assert(!(await p.isVisible('#panel-banking .steps')));
    await p.click('#panel-banking [data-fold]'); assert(!(await p.isVisible('#panel-banking .rows'))); assert(await p.isVisible('#t-banking')); await p.click('#panel-banking [data-fold]'); assert(await p.isVisible('#panel-banking .rows'));
    await p.click('#panel-banking summary >> nth=0'); await p.click('#panel-banking details[open] [data-more]'); assert(await p.evaluate(() => document.activeElement.matches('[data-good] .gname')), 'the product text has the focus');
    await p.evaluate(() => scrollTo(0, 0)); await p.click('#panel-banking .pair [data-go=insurance]'); assert(p.url().endsWith('/banking-insurance-finance/#insurance')); assert(await p.isVisible('#panel-insurance'));
    await next(p); assert.equal(await p.locator('#checks li').count(), 4);
    await p.click('[data-content=banking-insurance-finance] [data-about="Swap App"]'); assert.equal(await p.inputValue('#f-product'), 'Swap App'); assert.equal(await p.textContent('#about-name'), 'Swap App'); assert.equal(await p.inputValue('#f-industry'), 'banking-insurance-finance');
    assert.match(await p.getAttribute('#contact a[data-event=whatsapp]', 'href'), /Swap%20App/);
    await p.click('#about-clear'); assert.equal(await p.inputValue('#f-product'), ''); assert(!(await p.isVisible('#about')));
    const shared = await page({ reducedMotion: 'reduce' }); await shared.goto(shared.site + '/#pos-software'); assert(await shared.isVisible('#panel-retail')); await shared.goto(shared.site + to('logistics')); assert(await shared.isVisible('#panel-logistics'));
  },
  async 'the phone bar appears after the first screen, and counts hold no one\'s details'({ page }) {
    const p = await page({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }), sent = [];
    await p.route('**/api/seen', (r) => { sent.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 204 }); });
    await p.goto(p.site + '/products/pos-software/'); await p.evaluate(() => scrollTo(0, 0)); assert(!(await p.isVisible('#actbar')));
    await p.evaluate(() => scrollTo(0, innerHeight)); await p.waitForSelector('#actbar.on'); await p.click('#actbar [data-topic=demo]'); await p.waitForSelector('#actbar:not(.on)', { state: 'attached' });
    await p.waitForTimeout(300); assert.deepEqual(sent, [{ e: 'view', p: '/products/pos-software/' }, { e: 'request-demo', p: '/products/pos-software/' }]);
    const quiet = await page({ reducedMotion: 'reduce' }); let n = 0; await quiet.addInitScript(() => Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' })); await quiet.route('**/api/seen', (r) => { n++; return r.fulfill({ status: 204 }); });
    await quiet.goto(quiet.site + '/'); await quiet.waitForTimeout(500); assert.equal(n, 0);
    assert.equal(await quiet.locator('.social a').count(), 0, 'no icon may point nowhere'); assert.equal(await quiet.locator('.social li:visible').count(), 8, 'four channels in the contact area and four in the footer');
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
    await p.click(label('retail')); assert(await p.isVisible('.times'));
    await p.goto(p.site + to('insurance')); assert.equal(await pressed(), 'day'); assert.equal(await src(), '/city-wide-day.webp');
    await p.click('.times [data-time=dusk]'); assert.equal(await src(), '/city-wide.webp');
  },
  async 'phone: the menu button holds the time of day and the sound'({ page }) {
    const p = await page({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' }); await p.goto(p.site + '/');
    assert(!(await p.isVisible('.times'))); assert(!(await p.isVisible('#sound')));
    await p.click('#menu'); assert.equal(await p.locator('.times button:visible').count(), 3); assert(await p.isVisible('#sound'));
    for (const t of ['night', 'day', 'dusk']) { const b = p.locator(`.times [data-time=${t}]`), box = await b.boundingBox(); assert(box.width >= 40 && box.height >= 44); await b.click(); assert.equal(await p.getAttribute('#stage', 'data-time'), t); }
    await p.keyboard.press('Escape'); assert(!(await p.isVisible('.times'))); assert.equal(await p.evaluate(() => document.activeElement.id), 'menu');
  },
  async 'keyboard: open, move, close, and focus returns'({ page }) {
    const p = await page({ reducedMotion: 'reduce' });
    await p.goto(p.site + '/');
    await p.focus(label('insurance')); await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => document.activeElement.id), 't-insurance');
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.go), 'insurance');
    await p.focus(label('travel')); await p.keyboard.press('Enter');
    assert(p.url().endsWith('/travel-aviation/')); assert.match(await p.title(), /Travel/);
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
    assert(await p.isVisible('.poster img')); await p.click(label('travel')); assert(await p.isVisible('#panel-travel'));
    p.errors.length = 0; // the browser itself logs that WebGL is missing
  },
  async '3D: clicking the airport in the picture opens it, skip and return'({ page }) {
    const p = await page({ viewport: { width: 900, height: 560 } });
    await p.goto(p.site + '/?quality=low&debug'); await live(p);
    await p.evaluate(() => window.__city.view('home')); await p.waitForTimeout(400);
    const at = await p.evaluate(() => { const e = document.querySelector('.label[data-go=travel]'), l = e.getBoundingClientRect(); return [l.x + l.width / 2, l.bottom + parseFloat(e.style.getPropertyValue('--stem')) + 10]; });
    await p.mouse.click(...at); await p.waitForSelector('#panel-travel:not([hidden])');
    await p.keyboard.press('Escape'); await p.click('#toggle3d'); assert.equal(await p.getAttribute('#stage', 'data-mode'), 'still');
    await p.click('#toggle3d'); await live(p);
  },
  async '3D: on a phone the building is in view above the sheet'({ page }) {
    const p = await page({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await p.goto(p.site + '/?quality=low&debug'); await live(p);
    for (const id of [...PAGES, 'yours']) {
      await p.click(label(id)); await p.evaluate((v) => window.__city.view(v), id); await p.waitForTimeout(500);
      const at = await p.evaluate((v) => window.__city.where(v), id);
      assert(at.x > 0 && at.x < 1 && at.y > 0 && at.y < 0.46, `${id} is out of view: ${JSON.stringify(at)}`);
      await p.keyboard.press('Escape');
    }
  },
  async '3D: full trip lands, and leaving mid-flight is safe'({ page }) {
    const p = await page({ viewport: { width: 640, height: 400 } });
    await p.goto(p.site + to('travel', '?quality=low&debug')); await live(p);
    await next(p); await next(p); await next(p);
    await p.waitForFunction(() => document.querySelector('#fly').textContent.startsWith('Arrived in Kathmandu'), null, { timeout: 40000 });
    await p.click('#panel-travel [data-again]'); await next(p); await next(p); await next(p);
    await p.waitForTimeout(1200); await p.keyboard.press('Escape'); await p.waitForTimeout(800);
    await p.click(label('travel')); assert(await p.isVisible('#panel-travel .step[data-step="0"]'));
  },
  async '3D: day turns to night through sunset, also in the middle of a demo'({ page }) {
    const p = await page({ viewport: { width: 960, height: 480 } }); await p.goto(p.site + to('insurance', '?quality=low&debug&time=day')); await live(p);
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
    const p = await page({ viewport: { width: 1200, height: 700 } }); await p.goto(p.site + to('retail', '?quality=low&debug')); await live(p); await p.waitForSelector('#stage.tied', { timeout: 20000 });
    const at = () => p.$eval('#panel-retail', (e) => e.style.transform); await p.waitForTimeout(1500); const rest = await at(); await p.waitForTimeout(700); assert.equal(await at(), rest, 'the sign must be still when nothing moves');
    await p.click('[data-tool=left]'); await p.waitForFunction((a) => document.querySelector('#panel-retail').style.transform !== a, rest, { timeout: 8000 });
    const free = await p.evaluate(() => { const s = document.querySelector('#stage').getBoundingClientRect(), x = document.querySelector('#panel-retail').getBoundingClientRect(); return x.left / s.width; }); assert(free > 0.5, `the sign covers the city from ${free}`);
    assert.equal(await p.evaluate(() => { const r = document.querySelector('#panel-retail .pair').getBoundingClientRect(); return document.elementFromPoint(r.right + 40, r.top + r.height / 2)?.id; }), 'city', 'between the words you can still take hold of the city');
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
