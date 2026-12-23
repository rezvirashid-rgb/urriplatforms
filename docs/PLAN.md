# Urri Platforms: 3D business district plan

Status, 23 December 2026: phases 1 and 2 are built: all six buildings with their demos, plus day, sunset and night. From phase 3, the contact form, its service ([`service/`](../service/README.md)) and a privacy page are built and tested against a stand-in for HubSpot. The real HubSpot is connected when the server exists. Pages per product and phases 4 and 5 have not started. eCommerce is shown as an idea because no product exists yet.

## The idea

The home page is a small city at dusk. Each industry has its own building, shaped and animated for what that industry does. Clicking a building flies the camera to it, opens it up, and lets the visitor try a short version of the real product. Every building also has a normal web page, so Google, screen readers and weak phones get the full content.

## The buildings

| Industry | Building | Always moving | When clicked, the visitor can | Product behind it | Stage today |
|---|---|---|---|---|---|
| Travel | Airport terminal and control tower | Planes take off, route lines glow | Pick a destination and follow a trip from quote to ticket | Urri Travels CRM | Runs; outside services in sandbox |
| Retail | Glass department store | Shoppers, shelves refilling | Scan items, print a receipt, see stock drop | RetailFlow | In development |
| Insurance | Domed vault | A shield of light opens and closes | File a claim and watch it being decided | Rokkhok | Proof of concept done, core platform growing |
| Healthcare | Hospital with helipad | Heartbeat line runs round the facade | Book a doctor, compare treatment abroad | ReVibe Care | Proof of concept |
| eCommerce | Parcel warehouse | Conveyors and delivery drones | Place an order and follow the parcel | None found in the repositories opened | To be decided |
| All industries | Urri Platforms tower, in the U shape of the Platforms mark | Light runs from the tower to every building | See how the systems connect, contact the team | ERP and custom work | ERP is in use internally |
| "Many more" | Empty lots with cranes | A building rises on hover | Name their industry and send an enquiry | Contact form | New |

Rules:

- Product demos in the district are scripted, with made-up data, and are labelled as demos.
- Each product shows its true stage. A proof of concept is never presented as a finished product.
- No statistic, client name or review appears unless it is real.

## Using it

- Click, tap, drag and pinch, plus a visible list of industries that does the same job.
- Full keyboard control. Escape always returns to the city.
- Every building has its own address, such as `/travel`, that can be shared and opened directly.
- "Skip 3D" is always visible. Visitors who ask their device for less motion get still images.
- Text, menu and contact button appear first. The city loads after them.
- Sound is off unless the visitor turns it on.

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
| Tests | Playwright | Checks clicks, keyboard use, phone layouts and fallback on every change |

React is left out: it adds weight and this site does not need it.

### Performance targets

Targets, to be measured in every phase:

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
3. **Pages and content.** A page per industry and product, search markup, contact form into HubSpot.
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
| Early products oversold | Stage label on every product |

## Needed from the owner

1. Which products may be shown publicly, and under which names.
2. What to show for eCommerce.
3. An official Urri Platforms logo, or approval of the provisional U mark.
4. VPS provider, size and operating system, before phase 4. No passwords in chat.
5. Any real figures or client names that may be published.
