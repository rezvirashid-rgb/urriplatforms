# Urri Platforms website

**Transform Operations. Accelerate Growth.** The website of Urri Platforms: a 3D city where each industry is a building, a page for every industry and product, and a demo request form.

| Folder | What is in it |
|---|---|
| [`web/`](web/) | The website (Astro, TypeScript, three.js) |
| [`service/`](service/) | Receives the enquiry form, keeps a copy and passes it to HubSpot |
| `shared/` | What the two agree on |
| [`deploy/`](deploy/README.md) | The server, and **the steps to put the site online** |
| [`brand/`](brand/) | Logo files for designers |
| [`docs/PLAN.md`](docs/PLAN.md) | What the site is and why |

## Change the site

Phone, WhatsApp, email, social page addresses and search verification codes are in `web/src/data/site.ts`. Industries are in `web/src/data/industries.ts`, products in `web/src/data/products.ts`.

```
cd web && npm install
npm run dev      # see it while you work
npm run build    # the finished site, in web/dist
npm test         # checks it in a browser; needs Playwright with Chromium on the computer
```

Do not publish the top folder of this repository as a website. The site is delivered by the steps in [`deploy/README.md`](deploy/README.md).
