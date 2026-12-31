# Urri Platforms — Website

A fast, fully self-contained **static website** for Urri Platforms — a studio that
builds tech products and business solutions for Travel, Retail, eCommerce, Fintech,
Logistics, Healthcare and more.

Built with plain **HTML, CSS and JavaScript** — no build step, no framework, no
`npm install`. Everything needed to deploy is already in this repository, so you can
push it straight to a hosting server (e.g. **Spaceship**) from GitHub.

> **The new 3D city site is being built in [`web/`](web/).** It replaces this page at launch.
> `cd web && npm install && npm run build` makes `web/dist`; `npm test` checks it in a browser. Phone, email, social links and other settings are in `web/src/data/site.ts`. The contact form's server part is in [`service/`](service/). The plan is in [`docs/PLAN.md`](docs/PLAN.md).

## ✨ Features

- Futuristic, refined cyan→violet aesthetic — premium and easy on the eyes
- **Light & dark themes** with a toggle (persists, respects system preference, no flash)
- **Live WebGL gradient-mesh background** — hand-written GLSL shader, theme-aware, with a graceful CSS fallback (and disabled for reduced-motion)
- **Advanced motion**: scroll-reveal with stagger, hero parallax, magnetic buttons, 3D card tilt, cursor glow, scroll-progress bar, animated counters
- Sections: Hero, Industries (bento grid), Solutions, Process, Why Urri, Impact, Quote, Contact
- Fully responsive (desktop, tablet, mobile) with an accessible mobile menu
- Accessibility: skip link, visible focus states, reduced-motion support, semantic landmarks
- Working contact form (opens the visitor's email client — no backend needed)
- **Full SEO**: meta + Open Graph + Twitter tags, canonical, JSON-LD structured data
  (Organization, ProfessionalService), generated OG share image, `robots.txt`,
  `sitemap.xml`, custom `404.html`, PWA `site.webmanifest`
- Performance: non-blocking fonts, deferred scripts, GPU-friendly animation
- Production `.htaccess`: HTTPS redirect, HSTS, CSP, gzip, caching, security headers
- Zero runtime dependencies (only Google Fonts, loaded non-blocking over CDN)

## 📁 Structure

```
.
├── index.html            # Main page (semantic, SEO + JSON-LD)
├── 404.html              # Custom not-found page
├── css/style.css         # Design system (light + dark themes)
├── js/main.js            # Interactions (theme, motion, counters, form)
├── js/webgl.js           # WebGL shader background (+ fallback)
├── assets/favicon.svg    # Favicon
├── assets/logo.svg       # Logo mark
├── assets/og-image.png   # Social share image (1200×630)
├── site.webmanifest      # PWA manifest
├── .htaccess             # Apache/LiteSpeed config (HTTPS, HSTS, CSP, cache)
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
