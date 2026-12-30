// Tiny static server for checks. Not used in production.
const http = require('http'), fs = require('fs'), path = require('path');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.mp3': 'audio/mpeg' };
// The policy the real server sends, read from its own settings so the two cannot differ.
const CSP = /Content-Security-Policy "([^"]+)"/.exec(fs.readFileSync(path.join(__dirname, '../../deploy/Caddyfile'), 'utf8'))[1];
/** `api` is the address of the enquiry service. The real server passes /api on in the same way. */
module.exports = (root, port = 0, api = null) => new Promise((ok) => {
  const s = http.createServer((q, r) => {
    const back = typeof api === 'function' ? api() : api;
    if (back && q.url.startsWith('/api/')) {
      const to = http.request(back + q.url, { method: q.method, headers: { ...q.headers, 'x-forwarded-for': '203.0.113.1' } }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); });
      to.on('error', () => r.writeHead(502).end()); q.pipe(to); return;
    }
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (!f.startsWith(root)) { r.writeHead(403).end(); return; }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    const found = fs.existsSync(f);
    if (!found) f = path.join(root, '404.html');
    r.writeHead(found ? 200 : 404, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'content-security-policy': CSP });
    fs.createReadStream(f).pipe(r);
  }).listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() }));
});
