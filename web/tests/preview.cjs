// Makes preview/ from dist/: the home page with relative paths, for showing the site inside another page.
const fs = require('fs'), path = require('path');
const from = path.join(__dirname, '../dist'), to = path.join(__dirname, '../preview');
fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(path.join(to, 'files'), { recursive: true });
const about = 'Prototype website for Urri Platforms: a 3D island city, by day, sunset or night, where each industry is a building. Pick a building, turn and zoom the city, and try a sample job inside: a trip, a shop till, an insurance claim, a hospital visit, a letter of credit, a hotel evening, a garment order, or a building of your own. Every building has its own sound. Purple, coral and yellow, like a small animated model town.';
let html = fs.readFileSync(path.join(from, 'index.html'), 'utf8');
html = html.replace('</title>', `</title><meta name="claude:search" content="${about}">`).replace('<body', '<body data-preview')
  .replace(/(src|href|srcset)="\/(_astro\/|city-|favicon|og)/g, '$1="./$2').replaceAll('href="/privacy/"', 'href="./privacy.html"').replace(/href="\/(?:[a-z]+\/)?(?:#[\w-]+)?"/g, 'href="#"').replace(/<link rel="canonical"[^>]*>/, '');
html = html.replaceAll('./_astro/', './files/'); // some hosts reserve names that start with _
fs.writeFileSync(path.join(to, 'index.html'), html);
fs.writeFileSync(path.join(to, 'privacy.html'), fs.readFileSync(path.join(from, 'privacy/index.html'), 'utf8').replace(/<link rel="canonical"[^>]*>/, '').replace(/(src|href)="\/(_astro\/|favicon|og)/g, '$1="./$2').replaceAll('./_astro/', './files/').replace(/href="\/"/g, 'href="./index.html"'));
for (const f of [...['', '-day', '-night'].flatMap((t) => [`city-wide${t}.webp`, `city-tall${t}.webp`]), 'favicon.svg']) fs.copyFileSync(path.join(from, f), path.join(to, f));
for (const f of fs.readdirSync(path.join(from, '_astro'))) {
  if (f.endsWith('.woff') || f.startsWith('_place_')) continue;
  const src = path.join(from, '_astro', f), out = path.join(to, 'files', f);
  if (f.endsWith('.css')) fs.writeFileSync(out, fs.readFileSync(src, 'utf8').replace(/\/_astro\//g, './'));
  else if (f.endsWith('.js')) fs.writeFileSync(out, fs.readFileSync(src, 'utf8').replace(/\/_astro\/([\w.-]+\.mp3)/g, './files/$1')); // sounds are fetched from the page's own folder
  else fs.copyFileSync(src, out);
}
const left = html.match(/(?:src|href)="\/[^"]*"/g); if (left) { console.error('absolute paths left:', left); process.exit(1); }
