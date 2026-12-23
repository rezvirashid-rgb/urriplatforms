// Takes the still pictures (shown before 3D loads, and when 3D is off) from the city itself.
// Usage: npm run build && node tests/pictures.cjs && npm run build
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), path = require('path');
const serve = require('./serve.cjs');
const pub = path.join(__dirname, '../public');
(async () => {
  const srv = await serve(path.join(__dirname, '../dist')), b = await chromium.launch();
  const shot = async (w, h, file, type, dpr = 1) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
    await p.goto(srv.url + '/?quality=high&debug'); await p.waitForSelector('#stage.live');
    await p.addStyleTag({ url: srv.url + '/none.css' }).catch(() => {});
    await p.evaluate(() => { document.querySelectorAll('#stage > :not(canvas)').forEach((e) => e.remove()); window.__city.view('home'); });
    await p.waitForTimeout(3500);
    await p.screenshot({ path: path.join(pub, file), type, quality: type === 'jpeg' ? 84 : undefined });
    await p.close();
  };
  await Promise.all([shot(1600, 900, 'wide.png', 'png'), shot(720, 1440, 'tall.png', 'png'), shot(1200, 630, 'og.jpg', 'jpeg')]);
  await b.close(); srv.close();
  const py = "from PIL import Image;import sys,os\nfor n in('wide','tall'):\n p=os.path.join(sys.argv[1],n+'.png');Image.open(p).convert('RGB').save(os.path.join(sys.argv[1],'city-'+n+'.webp'),quality=80,method=6);os.remove(p)";
  execFileSync('python3', ['-c', py, pub]);
})().catch((e) => { console.error(e); process.exit(1); });
