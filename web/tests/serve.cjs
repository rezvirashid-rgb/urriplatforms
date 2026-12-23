// Tiny static server for checks. Not used in production.
const http = require('http'), fs = require('fs'), path = require('path');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };
// The same policy the real server will send.
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
module.exports = (root, port = 0) => new Promise((ok) => {
  const s = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (!f.startsWith(root)) { r.writeHead(403).end(); return; }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    const found = fs.existsSync(f);
    if (!found) f = path.join(root, '404.html');
    r.writeHead(found ? 200 : 404, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'content-security-policy': CSP });
    fs.createReadStream(f).pipe(r);
  }).listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() }));
});
