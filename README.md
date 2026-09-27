# Urri Platforms — Website

A fast, fully self-contained **static website** for Urri Platforms — a studio that
builds tech products and business solutions for Travel, Retail, eCommerce, Fintech,
Logistics, Healthcare and more.

Built with plain **HTML, CSS and JavaScript** — no build step, no framework, no
`npm install`. Everything needed to deploy is already in this repository, so you can
push it straight to a hosting server (e.g. **Spaceship**) from GitHub.

## ✨ Features

- Futuristic dark UI with animated particle background and neon gradient accents
- Fully responsive (desktop, tablet, mobile) with a mobile menu
- Sections: Hero, Industries, Solutions, Process, Impact stats, Contact
- Scroll-reveal animations and animated counters
- Working contact form (opens the visitor's email client — no backend needed)
- SEO-ready: meta tags, Open Graph, `robots.txt`, `sitemap.xml`, custom `404.html`
- Production `.htaccess`: HTTPS redirect, gzip, caching, security headers
- Zero external dependencies (only Google Fonts, loaded over CDN)

## 📁 Structure

```
.
├── index.html            # Main page
├── 404.html              # Custom not-found page
├── css/style.css         # All styles
├── js/main.js            # Interactions + particle background
├── assets/favicon.svg    # Logo / favicon
├── .htaccess             # Apache/LiteSpeed config (HTTPS, cache, headers)
├── robots.txt            # SEO
├── sitemap.xml           # SEO
└── .github/workflows/deploy.yml  # Optional auto-deploy (FTP)
```

## 🚀 Deploy to Spaceship

### Option A — Spaceship "Deploy from GitHub" (simplest)

1. Push this repository to GitHub.
2. In your Spaceship hosting panel, connect your GitHub repository.
3. Set the **build command** to *none* and the **publish/output directory** to the
   repository root (`/`). This is a static site — there is nothing to build.
4. Deploy. Your site is live. 🎉

### Option B — Upload the files

Upload the entire contents of this repository to your hosting **web root**
(usually `public_html/`) via the Spaceship File Manager or FTP. Because everything
is static, the site works the moment the files are in place.

### Option C — Automatic FTP deploy on every push

A GitHub Actions workflow is included at `.github/workflows/deploy.yml`. To enable it:

1. In GitHub: **Settings → Secrets and variables → Actions**, add secrets:
   - `FTP_SERVER` — e.g. `ftp.yourdomain.com` (from the Spaceship panel)
   - `FTP_USERNAME` — your hosting FTP username
   - `FTP_PASSWORD` — your hosting FTP password
2. Add a repository **variable** `ENABLE_FTP_DEPLOY` set to `true`.
3. Confirm `server-dir` in the workflow matches your web root (default `public_html/`).

Every push to `main` then uploads the site automatically.

## 🛠 Local preview

No tooling required — just open `index.html` in a browser. For a local server:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## ✏️ Customising

- **Text / sections** → edit `index.html`
- **Colours / fonts / layout** → edit the variables at the top of `css/style.css`
- **Email address** → replace `hello@urriplatforms.com` in `index.html` and `js/main.js`
- **Domain** → update the URLs in `robots.txt` and `sitemap.xml`

---

© Urri Platforms. Engineered for the future.
