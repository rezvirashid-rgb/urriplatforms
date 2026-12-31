# Urri Platforms: 3D business district plan

Status, 31 December 2026: the site is built around six industries, with a page for each of the 39 products, the 3D city with its eleven places, a demo request form with its service ([`service/`](../service/README.md)), cookie-free visit counts and a privacy page. The server files and launch steps are in [`deploy/`](../deploy/README.md); nothing is on urriplatforms.com until those steps are done.

## What the site says

Urri Platforms is a global technology and business transformation solutions provider.
Headline: **Transform Operations. Accelerate Growth.**
Supporting line: *We help organisations increase revenue, reduce operational costs and improve business efficiency through intelligent technology solutions.*
Next steps offered everywhere: Request a Demo, Contact Sales, Explore Solutions, WhatsApp.

## Pages and addresses

| Page | Address | Buildings in it |
|---|---|---|
| Home | `/` | the whole city |
| Travel & Aviation | `/travel-aviation/` | Airport |
| Banking, Insurance & Financial Services | `/banking-insurance-finance/` | Bank, Insurance (`#insurance`) |
| Retail, Distribution & Supply Chain | `/retail-distribution-supply-chain/` | Store, Warehouse (`#logistics`) |
| Hospitality & Healthcare | `/hospitality-healthcare/` | Hotel, Hospital (`#healthcare`) |
| Business, Education & AI Services | `/business-education-ai/` | Tower |
| Manufacturing, Workforce & Wellness | `/manufacturing-workforce-wellness/` | Garment mill, Gym (`#fitness`) |
| Each product | `/products/<name>/` | none, so it opens fast |
| All products | `/products/` | none |

On first opening, only the industry names are over the city. The menu sits above it and the headline and buttons below it.

## Where to change things

| What | File in `web/src/data/` |
|---|---|
| Phone, WhatsApp, email, social page addresses, search verification codes, currency | `site.ts` |
| Industries, their titles and descriptions | `industries.ts` |
| Products | `products.ts` |

The four social icons always show; each becomes a link once its address is filled in. Each product's search title and description are in the `SEARCH` table in `products.ts`. After changing the city or the names on it, run `npm run build && npm run pictures && npm run build`. On the server, `npm run visits` in `service/` shows the visit counts.

## The idea

The home page is a small city at dusk. Each industry has its own building, shaped and animated for what that industry does. Clicking a building flies the camera to it, opens it up, and lets the visitor try a short version of the real product. Every building also has a normal web page, so Google, screen readers and weak phones get the full content.

## The buildings

| Industry | Building | Always moving | When clicked, the visitor can | Its sound |
|---|---|---|---|---|
| Travel | Airport terminal and control tower | Planes take off, route lines glow | Follow a trip from quote to ticket | Terminal hall, flap board, jet passing by |
| Banking | Stepped bank with a vault door | A gold coin turns on the roof | Prepare a letter of credit and let an officer decide | Marble hall, clock, the vault door |
| Retail | Glass department store | Shoppers, shelves refilling | Scan items, print a receipt, see stock drop | Shop floor, scanner, printer |
| Supply chain | Parcel warehouse | Conveyors and delivery drones | Place an order and follow the parcel | Rollers, tape, drone |
| Insurance | Domed vault | A shield of light opens and closes | File a claim and watch it being decided | Calm hall, glass, the dome opening |
| Hospitality | Hotel with a terrace | A lift rides up the outside | Check a guest in, take dinner, print one bill | Restaurant, piano, bell and lift |
| Healthcare | Hospital with helipad | Heartbeat line runs round the facade | Book a doctor, compare treatment abroad | Quiet ward, monitor, helicopter |
| Garments | Mill with a giant needle and a ship | Shirts travel round the roof | Plan a line, sew an order, ship it | Sewing machines, containers, ship horn |
| Fitness | Round gym with a track | Runners and a barbell | Let members in, fill a class | Treadmills, weights, music next door |
| Business and AI | Urri Platforms tower | Light runs to every building | Let one inbox and an AI agent answer | High office, wind, soft messages |
| Yours | Empty lot with a crane | A building rises | Name their industry and send an enquiry | Building site |

Rules:

- Product demos in the district are scripted, with made-up data, and are labelled as demos.
- The site says nothing about the stage of a product (owner's decision, 30 December 2026). A check fails if a status word appears.
- No statistic, client name or review appears unless it is real.

## Using it

- Click, tap, drag and pinch, plus a visible list of industries that does the same job.
- Full keyboard control. Escape always returns to the city.
- Every industry and product has its own address that can be shared and opened directly; a second building in an industry is reached with a `#`.
- "Skip 3D" is always visible. Visitors who ask their device for less motion, or to save data, get still images.
- Text, menu and contact button appear first. The city loads after them.
- Sound starts with the visitor's first click, never before. A button and the M key turn it off, and that is remembered. Nothing is downloaded for it until then.
- The words stand beside the building without a panel behind them, in lettering made for that industry, and swing with the building. "Hide text" clears the view.

## Brand

Taken from the Urri Travels and Urri Group websites, replacing the teal and blue palette used until now.

- Royal Purple `#4902BC`, Coral `#F97171` for buttons, Yellow for small highlights, Navy `#120B24` for the night sky.
- Poppins for text, Anton for large headings (as on the Urri Group site), hosted by us.
- The site is for Urri Platforms, not Urri Travels, so the travel wing mark is not used. A provisional Platforms mark (a U built from stacked bars) stands in until there is an official one.
- Day, sunset and night: the same city with different light. Sunset comes first; the visitor's choice is remembered.

## Technology

| Part | Choice | Why |
|---|---|---|
| Pages | Astro 7, TypeScript | Ships finished HTML: fast, good for search, very little to attack |
| 3D | three.js 0.188, WebGL 2 | Works in nearly all browsers. A minimal test scene measured 135 KB compressed, against 188 KB for the newer WebGPU version, which also has gaps on some browsers |
| Camera and motion | GSAP | Reliable timelines; free to use under its own licence |
| Buildings | Modelled in code, stylised | Small downloads and no 3D artist needed. An artist's models can replace them later |
| Contact form | Small Fastify service with SQLite, in `service/` | Saves the enquiry first, then sends it to HubSpot, as urrigroup.com already does |
| Server | Ubuntu LTS, Docker Compose, Caddy | Automatic HTTPS and easy rollback |
| Sound | Web Audio, 98 sounds made by `web/sound/render.py` | No licences to clear; every sound sits at its place in 3D and is fired by the movement it belongs to |
| Tests | Playwright | Checks clicks, keyboard use, phone layouts and fallback on every change |

React is left out: it adds weight and this site does not need it.

### Performance targets

Targets, to be measured in every phase. Measured on 31 December 2026 on a simulated slow phone (processor slowed four times, about 1.6 Mbit/s, software graphics): home page text in 1.4 s with nothing jumping, a product page in 0.8 s and 120 KB. The longest freeze while the city builds is about 2 s, down from 5.4 s; about 1.2 s of it is the test machine drawing in software. It still needs measuring on a real phone.

- Main text visible within 2.5 seconds on a mid-range phone on 4G.
- City download under 1.5 MB; each building's demo loads only when opened.
- 60 frames per second on a laptop, 30 or more on a mid-range Android phone. Quality drops automatically before smoothness does.

## Security

- The public site is plain files. The contact form is the only part that accepts input.
- Contact form: validation on the server, rate limits, spam traps, and nothing typed in ever shown back unescaped.
- Strict content security policy with no inline scripts, HSTS, and no third-party scripts by default.
- Server: login by SSH key only, no root login, firewall open on web ports and SSH, automatic security updates, containers running without root.
- Secrets live only on the server and in GitHub's secret store.
- Encrypted off-server backup of enquiries every night, with a restore test before launch.
- Dependency and secret scanning on every change. Deploys keep the previous version for instant rollback.
- The ERP and any live product demos stay off this server, so a fault in one cannot reach the others.
- The CRM and healthcare repositories are public and list their demo passwords. Change those before putting any demo online.

`.htaccess` and the Spaceship FTP workflow are removed, because the new server uses neither.

## Phases

Each phase ends with something to look at and a go-ahead.

1. **Prototype.** Real brand, night sky, Urri tower and the Travel airport, fully clickable, on desktop and phone. Fixes the known faults below. *Decision: is this the right look?*
2. **Full district.** Remaining buildings, each with its own animation and demo, plus day and night.
3. **Pages and content.** A page per industry and product, search markup, demo form into HubSpot. *Done.*
4. **Server and launch.** Harden the VPS, automatic deploys, backups, monitoring, test on real phones, go live.
5. **After launch.** Links to live product demos, Bangla version, more industries.

## Faults in the current site, fixed in phase 1

- Made-up figures: "150+ products shipped", "12+ industries", "99% client retention", "24/7 support", "3x faster", and the response-time promises.
- A grey smudge behind the heading in light mode.
- Colours and logo that are not the real Urri brand.
- A contact form that only opens the visitor's email app, so no enquiry is saved.
- A 731 KB sharing image, and FAQ search markup with no FAQ on the page.

## Risks

| Risk | Answer |
|---|---|
| 3D is slow on cheap phones | Quality levels, still-image fallback, tested from phase 1 |
| Visitors enjoy the city but do not enquire | Contact button always visible; every demo ends with one clear next step |
| Search engines cannot read 3D | All content exists as normal pages |
| A visitor asks for a product that is not ready | The site shows no stages, so the team has to say it in the first reply |

## Needed from the owner

1. Whether the bKash monitoring tool may carry that name. The site calls it Transaction Monitoring.
2. Mail for `info@urriplatforms.com`: the domain has no mail server yet.
3. An official Urri Platforms logo, or approval of the provisional U mark.
4. VPS provider, size and operating system, before phase 4. No passwords in chat.
5. Any real figures, client names, testimonials or certifications that may be published.
6. The addresses of the Facebook, LinkedIn, Instagram and YouTube pages.
7. Office address and company registration details, if they should be shown.
8. For the Remittance App, which licensed partner moves the money.
9. After launch: sign in to Google Search Console and Bing Webmaster Tools to confirm the site and submit the site map.
