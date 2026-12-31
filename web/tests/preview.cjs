// Makes preview/ from dist/: every page as a flat file with relative links, for showing the site inside another page.
const fs = require('fs'), path = require('path');
const from = path.join(__dirname, '../dist'), to = path.join(__dirname, '../preview');
fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(path.join(to, 'files'), { recursive: true }); fs.mkdirSync(path.join(to, 'cards'));
const about = 'Website for Urri Platforms: technology and business transformation solutions for six industries, shown as a 3D island city where each industry is a building. Pick a building, try a sample job inside, read any of 39 products and ask for a demo. Purple, coral and yellow, like a small animated model town.';

// Every page, and the flat name it gets here
const pages = new Map([['/', 'index.html']]);
for (const d of fs.readdirSync(from, { withFileTypes: true })) if (d.isDirectory() && fs.existsSync(path.join(from, d.name, 'index.html')) && !['thanks', 'not-sent'].includes(d.name)) pages.set(`/${d.name}/`, `${d.name}.html`);
for (const d of fs.readdirSync(path.join(from, 'products'), { withFileTypes: true })) if (d.isDirectory()) pages.set(`/products/${d.name}/`, `product-${d.name}.html`);

// Some hosts reserve names that start with _
const assets = fs.readdirSync(path.join(from, '_astro')).filter((f) => !f.endsWith('.woff'));
const flat = (f) => f.replace(/^_+/, 'page-');
const scripts = (code) => assets.filter((f) => f.startsWith('_')).reduce((t, f) => t.replaceAll(f, flat(f)), code);
for (const f of assets) {
  const src = path.join(from, '_astro', f), out = path.join(to, 'files', flat(f));
  if (f.endsWith('.css')) fs.writeFileSync(out, fs.readFileSync(src, 'utf8').replace(/\/_astro\//g, './'));
  else if (f.endsWith('.js')) fs.writeFileSync(out, scripts(fs.readFileSync(src, 'utf8'))
    .replace(/\/_astro\/([\w.-]+\.mp3)/g, './files/$1') // sounds are fetched from the page's own folder
    .replace(/(["'`])_astro\//g, '$1').replace(/return`\/`\+(\w+)\}/, 'return`./`+$1}')); // and so are the scripts loaded later
  else fs.copyFileSync(src, out);
}

let bad = 0;
for (const [address, name] of pages) {
  let html = scripts(fs.readFileSync(path.join(from, address, 'index.html'), 'utf8'))
    .replace(/<link rel="canonical"[^>]*>/, '')
    .replace('</title>', address === '/' ? `</title><meta name="claude:search" content="${about}">` : '</title>')
    .replace('<body', '<body data-preview')
    .replace(/href="(\/[^"#?]*)(#[^"]*)?"/g, (all, to_, hash = '') => (pages.has(to_) ? `href="./${pages.get(to_)}${hash}"` : all))
    .replace(/(src|href)="\/(_astro\/|cards\/|city-|favicon|og)/g, '$1="./$2')
    .replace(/srcset="([^"]*)"/g, (all, set) => `srcset="${set.replace(/(^|,\s*)\//g, '$1./')}"`)
    .replaceAll('./_astro/', './files/')
    .replaceAll('class="social-off"', 'class="social-on"').replace(/(data-social="\w+") hidden/g, '$1'); // show the four icons, to judge the design
  const left = html.match(/(?:src|href)="\/[^"]*"/g); if (left) { console.error(name, 'absolute paths left:', left.slice(0, 5)); bad++; }
  fs.writeFileSync(path.join(to, name), html);
}
for (const f of fs.readdirSync(path.join(from, 'cards'))) fs.copyFileSync(path.join(from, 'cards', f), path.join(to, 'cards', f));
for (const f of [...['', '-day', '-night'].flatMap((t) => [`city-wide${t}.webp`, `city-tall${t}.webp`]), 'favicon.svg']) fs.copyFileSync(path.join(from, f), path.join(to, f));
const count = fs.readdirSync(to, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
console.log(pages.size, 'pages,', count, 'files'); if (bad) process.exit(1);
