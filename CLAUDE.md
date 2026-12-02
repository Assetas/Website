# CLAUDE.md

The www.assetas.com marketing site: Eleventy v3 + Nunjucks on GitHub Pages, from the public repo `Assetas/Website`. Preview until go-live: https://assetas.github.io/Website/.

Check **Open items** (end of file) before starting; add what you leave unresolved and remove what you finish. Git history is the change log. Component details live in comments in the template, script or `main.css` rule they describe; read those before changing a component.

## Repo rules

- Public repo: never commit drafts, internal notes or secrets.
- Commit straight to `main` (only Dependabot opens PRs). Others push too: `git pull --rebase` before starting and before pushing. No force-push.
- Tags `v1-replica` (old-site fallback), `v1-beta` (Blueprint beta) and `trek-v*` are protected.
- Workflows may only use GitHub-owned Actions (`actions/*`, `github/*`).

## Commands

Node 20+ (CI uses 22).

```bash
npm run dev                          # http://localhost:8080/Website/
npm run build                        # preview: /Website/ prefix, noindex, no GA
SITE_ENV=production npm run build    # www.assetas.com: no prefix, indexable, GA4
npm run check                        # the gate (needs a running server)
node tools/audit.mjs [--base URL]    # titles, descriptions, headings, alt text, external links
node tools/import-media.mjs <src> <dest> [--width 1600] [--quality 80] [--sharpen] [--audio]
```

- **`check`** (no unit tests; this is the gate): broken internal links and assets, pages wider than 390px, and the 404 page (loads `/spc`, expects a 404 and a suggestion). CI runs it on every push and PR to `main`; a failure blocks the deploy.
- **Port:** `check` and `audit` default to `localhost:8080`. The `site` server in `.claude/launch.json` is on 8090: `npm run check -- --base http://localhost:8090/Website/`.
- Both crawl `sitemap.xml`, so `sitemap: false` pages (`/ldar-rule-map`, `/assets/*`) need a manual check.
- **`import-media`** writes to `src/static/<dest>`: images → WebP (`--sharpen` for UI screenshots: light unsharp mask, quality 95); videos → H.264 mp4 (≤1280 wide, muted unless `--audio`) + jpg poster. Needs `ffmpeg` on PATH.
- **Skills:** `github-pages-usage` (site and repo size against Pages limits), `review-seo` (crawls a production build and ranks SEO fixes; reports only, nothing saved to the repo).

## Architecture

- **Environments:** `SITE_ENV` drives `src/_data/site.js` (`url`, `pathPrefix`, `noindex`, `gaId`). It also holds `formAction` and `formAccessKey` (Web3Forms; public by design) and `trekRelease`.
- **Links:** root-relative (`/contact`, `/static/...`). `HtmlBasePlugin` adds `/Website/` to HTML attributes but not inside `<script>`; there, use the `url` filter.
- **Pages:** one `src/*.njk` (or `src/platform/`, `src/assets/`) each, with `permalink: /slug.html`; Pages serves it extensionless. Keep URLs stable; add a redirect if one moves. `/platform` and `/assets` build twice (`x.html` and `x/index.html`) because their folders hold child pages; the duplicates stay out of the sitemap and the 404 index. `cleanUrl` strips `.html` for canonicals and the sitemap.
- **Front matter:** `layout: layouts/base.njk`, `title`, `description`, `permalink`. Optional: `canonicalPath`, `ogImage`, `sitemap: false`, `pageClass`, `cta: { heading, text, button, url, second: { button, url }, streams }` (`streams: true` puts the still hero streams behind the closing band; `/compliance`), `softwareApp: true` (SoftwareApplication JSON-LD), and the script flags below.
- **Shell:** `layouts/base.njk` (meta, OG, Organization and WebSite JSON-LD on home, SoftwareApplication where `softwareApp` is set, GA) + `_includes/partials/`. Menus, footer, social and legal links: `src/_data/nav.json` (`intro` per menu; `blurb` plus `icon` or `image` per child). From 64rem the header menus open as CSS-only panels; below, a drawer.
- **Static files:** `src/static/` publishes to `/static/` (`/assets` is a page).

### Scripts

`menu.js` loads everywhere; the rest load only with their front-matter flag. Each file's header comment documents its markup contract.

| Script | Flag | Used on | Does |
|---|---|---|---|
| `menu.js` | — | all | Drawer, menu bar, footer art, stat count-up, `data-play-once`, `data-loop` |
| `rail.js` | `rail: true` | home, `/industry`, `/defense`, `/municipality`, `/assets`, most Platform pages | Card rails: arrows, keys, mouse drag, slide tabs (`data-rail-to`) |
| `flow.js` | `flow: true` | home | The product film; all timing is in the markup |
| `tour.js` | `tour: true` | `/assets`, `/trek` | Chapter list that jumps the tour video |
| `survey.js` | `survey: true` | `/ldar` | Canvas survey diagram with a pause button |
| `hstack.js` | `hstack: true` | `/forms` | Horizontal stack: arrows, slivers and arrow keys bring a panel forward |
| `compare.js` | `compare: true` | `/pricing` | Compare-table marks and row highlight |
| `burst.js` | `burst: true` | `/compliance` | Ray fan from the source asset to its destinations: labels at ray tips, packets, rays lean toward the pointer |
| `stepper.js` | `stepper: true` | none since Dec 2, 2026 | Step switcher: each step's title opens it and shows its card on one stage |

Shared behaviors in `menu.js`:
- **`data-play-once`:** adds `.is-armed`, then `.is-in` on scroll-in; the component's CSS defines both.
- **`data-loop`:** adds a pause button and `.is-paused` / `.is-offscreen`; the CSS pauses on both. Any motion over 5 s must use it (WCAG 2.2.2).
- **Stat count-up:** `.stat` figures of 10 or more (optional `$`/`+` before, `%`/`+`/`k`/`x` after) count up once. Prices and `data-count="off"` stay static. `data-count="decimal"` also counts a decimal figure of any size, keeping its places (`/compliance` registry).
- Without JS or with reduced motion, everything shows finished and still.

### Features

- **Contact form:** posts to Web3Forms, which emails the access key's inbox and redirects to `/contact-thanks` (free plan: same-domain only). Each field's `name` is its label in the email; `email` is required and becomes the reply-to. Spam control: the `botcheck` honeypot. `formAction: ""` disables the form.
- **Redirects:** no server redirects. Add `{ from, to, note }` to `src/_data/redirects.json`; `src/redirects.njk` builds meta-refresh + JS forwarding pages.
- **404 page:** `src/404.njk`. Its inline script uses the `pageIndex` filter and `redirects.json` to forward near misses (case, trailing slash, `.htm`, dashes/underscores), else suggests the three closest pages. Works without JS.
- **Trek downloads:** zips live on the GitHub Release `trek-v4.0.2.0` (over git's 100 MB limit). New version: publish a release, update `site.trekRelease`.
- **Hidden pages** (not in nav or sitemap): `/design-system` (the visual reference), `/ldar-rule-map` (static as of Nov 19, 2026, linked from the `/ldar` stat row; recheck every status when you change its date) and `/assets/telemetry`, `/assets/compliance`, `/assets/operations` (their values come from the demo records in `managing-assets.mp4` and `telemetry-and-anomaly-detection.mp4`; keep them in step, and `/telemetry` with them).
- **Kept in step by hand:** the home pricing teaser, the SoftwareApplication offers in `base.njk` and `/pricing` (every figure and line).

## Design rules

- **Page systems:** every main page follows one of three models, built from shared components in `main.css` and shown on `/design-system`. All use `pageClass: page--spacious`, headline-run section heads, no eyebrows, white sections with at most one light gray band, no hero buttons (the call to action is in the header and the closing band), and end with `partials/cta-band.njk`. New pages take the system of their menu group.

  | System | Pages | Hero | Typical components |
  |---|---|---|---|
  | Home | home, `/industry`, the four industry pages, `/pricing`, `/contact` | navy (`.hero--engine` on home, `.hero--navy`) with a two-voice `.hero-statement` | `.rail--plain`, `.approach`, `.statement-panel`, `.rail--quotes`, `.price-cards`, proof band, `.feature-runs`, `.stat-row` |
  | Program | `/programs`, `/ldar`, `/spcc` | blue `.hero--poster.hero--product` | `.stat-row`, `.top-cards`, `.bento`, `.feature-runs`, `.story`, FAQ |
  | Platform | `/platform` and every Platform page, `/assets/*` | white `.hero--light` with `.hero-screen` (real screen) or `.hero-visual` (drawn card); `/platform` uses `.hero--desk` (real device screens grouped on a full-bleed grid, cropped by the edges, over an animated brand ribbon); `/forms` adds `.hero--brush` (a curved, animated brush stroke behind the visual), `/ai` `.hero--parade` (after Stripe's payment-methods hero: the headline over a full-bleed row of product cards moving right to left, over a band of brand color that widens toward the right; one pause button for both), `/compliance` `.hero--streams` (lines fanning in from the left, pale behind the headline, converging into arrows behind the visual), `/telemetry` the dark `.hero--night` (a dark photo of a pump jack against charts filling the hero edge to edge, its top fading into the menu bar's navy, whose charts wipe in from left to right once on load; headline only; one of two dark Platform heroes, with `/platform/emissions`, by request; its closing band keeps the earlier sensor mesh, `partials/hero-mesh.njk`, still), `/platform/emissions` the dark `.hero--station` (a compressor station photo filling the hero under a navy wash, its top fading into the menu bar, with home's glass dashboard panels, `.hud-panels`, beside the headline in a wider `.hero-split--wide` column, playing once on load; by request), and all three `.hero--film` (a taller hero that its `.film` video panel rises into, as on home) | `.feature-runs`, `.capability`, `.tour`, `.hstack` (a wide panel and its caption with the next panels as narrowing slivers, after Stripe; `/forms`), `.infographic` (bento cards on gradient stages, in `.section--wash`), `.stat-wave` (client-stats band over a photo under a navy gradient; `.stat-wave--grid` puts the intake grid in place of the photo, `/telemetry`), `.faq-stack` (numbered cards that stick and pile up as the page scrolls beside a sticky head: the FAQ, every answer open, on `/telemetry`; the calculation chain with a product screen per card, `.faq-card--shot`, on `/platform/emissions`, whose last card is `.report-run`, three screens playing in order: data, agency template, generated file), `.proof-story` (client story after Stripe's: head and lead, client bar, wide photo, figures row; `/forms`), `.glide` (static text beside a row of cards that glides on its own, two in view, under a pause button; `/compliance`), `.program-grid` (compact tiles, one per compliance program; `/compliance`), `.registry` (a field photo with the asset's record card, its linked records down a spine, counting up; `/compliance`; `.registry--chart` puts a drawn chart in place of the photo, `/telemetry`), `.burst` (a ray fan from the source asset to its destinations on an amber-to-blue glow; `/compliance`), `.intake` (a dark scope panel: one lane per data source drawing its own kind of signal, merging on the asset's record card; CSS only; `/telemetry`), `.spec-sheet` (term and detail rows under hairline rules, the technical specifics; navy on `/security`, gray on `/trek`; `--code` in a `.spec-card` under a quoted prompt for the query the report AI writes, `/reporting`), `.approach` (home's sticky step cards: one failed berm check, `/workflows`; the five models, `/ai`, as `.approach--tight` (one line showing per stacked card) and `.approach--wide-cards` (panel 40%, cards 60%) with reads and returns rows), `.rail--story`, `.statement` (navy; the light `.statement--fan` on `/assets` and `/platform`), `.story`, `.logo-strip` |

- **Components:** change a component in `main.css`, never per page, so every page improves together.
- **Tokens:** `src/static/css/tokens.css` holds every color, font, size and spacing value, with contrast notes. `main.css` uses only tokens; add one if the scale lacks it.
- **Color:** white page; light gray alternate sections (`--color-section-alt`) and ice panels (`--color-surface`); navy (`--color-dark`) for the header, dark bands and footer; brand blue (`--color-brand`) as a surface with a drafting grid on Program heroes; steel blue (`--color-brand-muted`) for the closing band. Small blue text: `--color-accent-text`. Amber (`--color-amber`) is the action on blue and the accent on navy, never text on white; big numbers on blue use `--color-amber-light`. Focus rings on navy are amber. Inter is the only font.
- **Videos:** `<video autoplay muted loop playsinline controls poster="…" width="1280" height="720">`, keep `controls`, no `preload="none"`. Wrap each, alone, in `<div class="media media--video">` inside the `.container`; size all of them with `--video-width`, never per video. Exceptions: the `.tour` video fills its stage; the `.film` video (`/forms`) fills its gray panel; the home film's chart clip is driven by `flow.js`. Import with `import-media.mjs`.

## Voice and tone

For all new or rewritten copy: page text, headings, buttons, `nav.json`, titles, descriptions, alt text. Best examples: `index.njk`, `platform.njk`, `spcc.njk`, `about.njk`.

**Reader:** operations, maintenance and EHS/compliance leads at oil & gas operators, municipalities and utilities, defense installations and infrastructure owners. They know their regulations; don't explain the basics.

**Voice:** an operator who has been through an audit. Confident, plain, specific, a little dry; not a software marketer.
- Name the real thing (berm, wellhead, work order, PE stamp, 40 CFR 98 subpart W, PHMSA, NPDES, DoDI 4151.22), not "solutions" or "seamless".
- Short declarative sentences; fragments are fine ("One data model. Full audit trail."). The reader's problem first, then what Assetas does.
- Back every claim with a sourced number, a named regulation or a named client. No hype words (best-in-class, cutting-edge, revolutionary, unlock, empower, leverage, game-changer), no exclamation marks.
- "You/your" for the reader, "we" for Assetas. Customers are "clients".
- AI is a tool that works on the record: say what each model does and what data it reads.
- Reuse, don't invent slogans: *Where X meets Y*; one record / one data model / one source of truth; capture once, report from the same record; from the field to the filing; audit-ready by default, not rebuilt when the auditor calls; offline, timestamped, geotagged field capture.

| Element | Pattern |
|---|---|
| H1 | "Where X meets Y." (X operational, Y accountability, both concrete), or a two-voice headline run |
| Headline run (H1, H2, section heads) | Bold sentence-case statement with a period, then its explanation in the softer voice (`<span>`, or `<em>` on the hero statement). Replaces a separate eyebrow and lead |
| H3, card title | Sentence-case noun phrase, no period |
| Explanation / lead | 1–2 sentences, ≤ ~35 words: what it does and for whom |
| Card text | 1–2 sentences, ≤ ~30 words |
| Buttons | Sentence case. Main: "Book a demo" → `/contact`. Second: "See the platform" or a specific "See how it works". Links to documents or other sites end in ↗ |
| Links | Say where they go ("Explore oil & gas"). A kept "Learn more" gets a `visually-hidden` suffix naming the target |
| Title | "<What it is> \| Assetas", under 60 characters, naming the page's search query |
| Description | 120–160 characters naming the record types or regulations; no call to action |
| Alt text | What the image shows in its operational context, no "image of". Decorative: `alt=""` |

**Mechanics:** American English, Oxford comma. Spaced em dash ( — ) for asides. "&" in titles, nav labels and headings; "and" in sentences. Numerals for stats. Write regulations and agencies as they write themselves (EPA, PHMSA, SPCC, LDAR, Title V, OOOOb); don't expand acronyms the sector uses daily. Capitalize product and module names: Assetas, Trek, Unified Asset Intelligence, Smart Forms & Tasks, Workflow Automation, Compliance & Emissions.

**Never invent** customers, stats, quotes, certifications or regulatory claims: put a placeholder in the page and add it to Open items. Don't reword existing copy while doing something else; copy rewrites are separate tasks.

## GitHub Pages limits

The free plan needs a public repo. On Nov 29, 2026 the built site was about 46 MB (videos 39 MB) and the repo about 45 MB; measure with the `github-pages-usage` skill.
- **Hard:** site ≤ 1 GB; repo under 1 GB; git rejects files over 100 MB (large downloads go on a GitHub Release); a deploy fails after 10 minutes.
- **Soft:** 100 GB bandwidth a month, mostly videos, so compress them. GitHub doesn't report bandwidth; watch GA4.
- **Policy:** a marketing site only; no e-commerce or collecting passwords or payments.
- **No server features:** no redirects, custom headers, access control or server code.

## Going live on www.assetas.com

Nothing changes in DNS until we decide to go live. Then:
1. Verify `assetas.com` in the GitHub org settings (Pages → verified domains).
2. Set the repo's custom domain to `www.assetas.com` (commits `CNAME`). In `deploy.yml`, set `SITE_ENV: production` in the `build` job's `env` (the check step's `eleventy --serve` rebuilds `_site`, and that rebuild is uploaded), and change both `localhost:8080/Website/` URLs in the check step to `localhost:8080/`.
3. DNS at GoDaddy: `www` CNAME → `assetas.github.io`; apex A/AAAA → GitHub Pages IPs. Lower TTLs a day ahead. **Email is Microsoft 365: leave MX, SPF, DKIM, autodiscover and other TXT records alone.**
4. Enforce HTTPS once the certificate is issued (up to an hour).
5. Submit the sitemap in Google Search Console; watch 404s for two weeks.
6. Keep the old host about 30 days; confirm nothing still depends on it before cancelling.

## Open items

**Confirm before going live** (claims and data):
- `/ldar` stat row and subpart W point: 25+ Method 21 standards (EPA-305-D-07-001 §3.2; the "+" counts VVa, GGGa, OOOOa, OOOOb; its source line credits EPA but links our own `/ldar-rule-map`); $1,500 Waste Emissions Charge (CAA §136(c); delayed to 2034 and 40 CFR 99 repealed, so nothing is collected now); 28x GWP (40 CFR 98 Table A-1); leak duration (98.233(q), Eq. W-30); the EU Methane Regulation FAQ answer.
- `/ldar` export card due dates (checked Nov 20, 2026): subpart W Mar 31 (RY2025 extended to Mar 10, 2027); OOOOb "Startup anniversary" wording (60.5420b(b) text unverified); Texas EI Mar 31; Colorado ONGAEIR Jun 30.
- `/ldar-rule-map` rows (as of Nov 19, 2026), with whoever owns regulatory claims. Watch: OOOOb/c reconsideration, OOOOc state plans (due Jan 22, 2027), BLM 3179 replacement, withdrawn PHMSA LDAR rule, proposed subpart W suspension to 2034. Swap CA, NM and WY secondary sources for rule text. Unmapped: OH, WV, ND, OK, LA, NJ/IL/DE refineries.
- `/forms` client story (`.proof-story`, from `smart-forms-case-study.pdf`, which names no client: "a midsize upstream operator in Colorado's Piceance Basin"): confirm we may credit Laramie Energy with its figures. The page no longer quotes it; home and `/ldar` still end its quote "…tailored perfectly to our unique needs" where the PDF ends it "…stay ahead of ever-changing regulations", so confirm the client's words. The PDF gives 33% less inspection time where the site says 32%, and calls 16,776 hours both "annually" and the total (16,776 × $100 ≈ the 3-year $1.7M, so total); `/forms` says only "hours saved". The lead's modules (Trek, Smart Forms & Tasks, Workflow Automation, Compliance & Emissions, and what each did) are read from the PDF's rollout phases; confirm. The photo (`img/forms/proof-pumpjack-tablet.webp`, engineer with a tablet at a pump jack, Dec 1, 2026) is a licensed iStock image (SimonSkafar; license confirmed Dec 1, 2026); it is not Laramie's site. Product claims from `creating-a-new-form.mp4` and nav: AI builds a form from a PDF, image, spreadsheet or document; over 100 languages; photos, GPS and signatures offline.
- `/ldar` proof: Laramie's quote is the generic "game-changer" line; get an LDAR-specific one. 45% and 53% (also on `/programs`, `/oilandgas`) have no source; only 32% is credited.
- Page-system restructure (Nov 28, 2026): `/ai` credits a permit extraction to Wind River Resources (not a client); `/security` certification-like tags (SOC 2, ISO 27001, Azure Government, HIPAA); home's approach image (`one-data-model.webp`, no longer on `/platform`) shows "Requirement mapping: 100% of records" and its alt repeats it; re-render the image or confirm; `/municipality` CIP/GASB 34 wording; unsourced stats on `/municipality` (18%, 60%, 12k) and `/infrastructure` (28%, 35%, 60%, $1.8B+); tag shading on `/compliance` and `/platform/emissions`; emissions FAQ WEC dates.
- `/forms` AI pane: "330 languages" and sentiment analysis on free-text notes (stated Dec 1, 2026). The form video still says "over 100 languages"; confirm 330 and re-cut the video's last step if it changed. The pane's drawing (`img/forms/ai-languages-sentiment.webp`) is sample data.
- `/forms` QR codes (Daily Compressor Inspection, Well Bradenhead Test, Employee Injury): each opens an app.assetas.com Form/CreateType link. The note under them says they work offline, without a login, and on any modern device (stated Dec 1, 2026); confirm these three forms are fine to expose publicly.
- `/forms` horizontal stack screens (demo account): the demo name "Roberts, Jane", a user photo, Gas Plant 10 / Clark Compressor #10 and facility CC 697-08A, and the Elm-02 Production Facility record; confirm each is fine to publish. The stack covers inspections, LDAR, MOC and the asset's associated forms; work orders and testing no longer have their own lines on the page.
- `/platform` desk hero screens (demo account): they show Travis AFB, Valencia WRP Outfall 100, BMGG Pipelines, CW&EP, the demo name "Roberts, Jane" and a user photo. Confirm each is fine to publish.
- `/assets` hub: historical location tracking, "parent/child/flow associations", the regulation tags, bulk import and the Trek walkdown in "Start from the records you have". "No Operational Excellence without an asset" keeps its capitals as requested.
- `/assets` children: runtime-vs-book-value reporting (the utilization panel is a drawn placeholder), depreciation methods besides declining balance, the `/assets/compliance` regulatory lines.
- Home: Enterprise apps line (ERP, GIS, Active Directory, SharePoint sync); hero image is AI-generated and its panel figures made up; flow film demo names (Roberts, Jane; Duong, Tom is a real Assetas name; Logevall, Fred) and the edited Title V permit (no Meeker County exists, and Region 8 wouldn't issue that permit); Water Mission figure shows scale, not an outcome.
- `/platform` infographic: the P-F curve spacing, Pump P-101 work order and January–June tCO₂e bars are illustrative and no longer labeled as such; "default models" for anomaly detection and the Connect card's connectors (data historian, production accounting, GIS, Microsoft Graph, EAM/ERP two-way) are product claims to confirm; so is "pipelines across North America" in the "Proven in the field" band. In the same band: "24,800 digital, offline inspections" (Laramie Energy) and "19+ countries" (18 countries in a recent-connections export that looks capped at 50 rows, plus the US; recount from a full export).
- `/defense` Air Force stats: 92% (check-in time) and 80% (lost-tool search) pairings (92% also on home; 80% also on `/platform`).
- `/compliance` registry stage (Dec 1, 2026): the tank photo (`img/compliance/registry-tank.webp`, a tank shell and staircase, supplied Dec 1, 2026) has no recorded source or license; confirm it before going live. The panels' figures (Cedar Ridge tank battery TB-07, the Title V limits and actuals, the RY2026 inventory, 14 tanks and 50k bbl (crude oil, distillate fuel oil, gasoline), the flare status) are sample data and nothing on the page marks them so; the lead's claim that readings roll up to the permit limit and the state inventory from the same record is a product claim to confirm.
- `/compliance` program grid (Dec 1, 2026): the twelve programs were given as compliance work Assetas has done, and the head says clients run them on Assetas. Each tile's line is written from the program and its rule (40 CFR 98 and subpart W, NSPS OOOO through OOOOb, NPDES and DMRs, UIC, PHMSA 192 and 195, PSM and API, OSHA); confirm each line describes what clients actually track.
- `/ai` stacking-card panel background (`img/ai/lead-regression-chart.webp`, supplied Dec 2, 2026): a TV-vs-Sales regression plot that looks like Figure 3.1 of *An Introduction to Statistical Learning* (its Advertising data); no recorded source or license, so confirm permission or redraw it before going live.
- `/telemetry` hero photo (`img/telemetry/hero-pumpjack-charts.webp`, a pump jack against market-style charts, supplied Dec 1, 2026): no recorded source or license; it looks like a stock composite, so confirm the license before going live.
- `/telemetry` hero line (Dec 2, 2026): readings landing on "the asset's process model", and Anomaly Detection catching an off reading before it feeds an emissions calculation, are product claims to confirm.
- `/telemetry` intake card (Dec 1, 2026): the asset tag CDRTR-EG-MD-ENG1B (given Dec 1, 2026), the daily tags (PGEN.FuelUse.MCF.Daily 9.8 mcf/day, PGEN.Runtime.Hours.Daily 21.6 hr/day; the demo record's tags are monthly) and the OEE line (78.4%) are sample values, not from the demo record; the OEE line also claims Assetas reports Overall Equipment Effectiveness on the asset; confirm the product does.
- `/telemetry` anomaly section (Dec 1, 2026): the head line (alerts to staff, a custom historical window and sensitivity threshold, "auto assistant mode") and the paragraph under the chart (machine learning that fits nonlinear patterns rather than a simple moving average) were stated Dec 1, 2026; confirm both with whoever owns the model, and the mode's name. The FAQ's anomaly answer (a model learns each tag's normal pattern; auto assistant mode) and the feeds answer (digital inspections from Trek forms) follow the same claims. The chart's candlestick body (296.0–311.9) assumes threshold 3 means three standard deviations, so one either side is 7.96 mcf; confirm.
- `/telemetry` (rebuilt Dec 1, 2026): the proof row repeats `/ai`'s 2,488 flow-meter anomalies (Steam Cogen Facility) and 2.9x (Benchmark Study); confirm both sources. The "What the readings feed" tiles (emissions calculation groups, runtime beside book value, condition scores from sensor data) are product claims carried from `/assets/telemetry`. The generator's chart and record card are the demo record from the video, not client data, and nothing on the page marks them so.
- `/platform/emissions` chain screens (demo account, Dec 2, 2026; `img/emissions/step-*.webp`): the Elm-02 Comp Engine record (DJ Basin, Corken nameplate photo, QR code), the Engine Emissions calculation group (managed by the demo name "Logevall, Fred"), requirement I.A.1 at Elm Ridge Refinery (VOC ≤ 4.20 tpy on tanks 56 and A2), the Orcutt AGC-ENG224 emission list (header shows "Roberts, Jane" and a user photo), and the CO inventory state template (another user photo). The generated spreadsheet is the state's Stationary Engines or Turbines sheet for "Orcutt CS" with AIRS ID 045-1580-001: confirm that facility and ID are demo data, not a client's, and that each screen is fine to publish. The navy statement's background (`img/emissions/statement-preview-emissions.webp`, Dec 2, 2026) is the emissions preview of ORCUTT GCS-ENG-K6 with its formulas and a user photo; same check.
- `/pricing` compare table tier values for the ten newer rows (bulk import through security documentation).
- Platform pages rebuilt Dec 2, 2026 (`/ai`, `/reporting`, `/workflows`, `/security`, `/trek`, `/platform/emissions`): figures and claims carried from the earlier pages, plus these to confirm. `/reporting`: the spec card, the steps and the film caption are read from `building-a-report-with-ai.mp4` (demo account); "dates written relative to the year stay current" is inferred from its `{YearStartDate -18}` filter; the eight view tiles' lines (pivot totals by site, type, status, or month; Gantt for work orders and tasks; calendar for inspections and due dates; map; headline number) are written from the view names. `/trek`: the chapters and spec rows are read from `trek-overview.mp4` (tasks, evaluations, data types, documents, the outbox) and from `/forms` (offline sync, versions, field-level security). `/ai`: each model's Reads and Returns lines are written from its earlier capability row; the AI Assistant reading the requirement register and asset records is a product claim. `/emissions`: the six regime lines (now the fan's outputs) and the chain are the earlier rows, trimmed; the FAQ answers are shortened with their figures and sources kept.
- `/platform/emissions` review (Dec 2, 2026): the FAQ's Waste Emissions Charge answer names only the March 2025 CRA disapproval, where `/ldar` says Congress delayed the charge to 2034 (One Big Beautiful Bill Act); its question also blends that with EPA's proposal to suspend subpart W to 2034; it says "March 2027" where `/ldar-rule-map` says March 10, 2027. Name the study behind the 96% gap (20.5 vs 508 scfh) and the 940-facility study the IEA tracker cites; confirm the October 2026 extension and UT Austin's CEESA protocol (August 2026). The hero (Dec 2, 2026): the compressor station photo (`img/emissions/hero-compressor-station.webp`, supplied Dec 2, 2026) has no recorded source or license; confirm it before going live. Its panels (a rolling 12-month NOₓ total, Sep to Oct, at 83.3 tpy against a PTE of 89.0 tpy; methane by source; permit statuses: Title V within limit, subpart W RY2026 on track, Texas PBR amendment filed Aug) are illustrative and nothing on the page marks them so.

**Waiting on assets or input:**
- `/ldar`: real screenshots for five bento mocks (follow-up chain, Delay of Repair, hierarchy roll-up, emissions, export) and the hero record card (`hero-leak-record.webp`, sample data). Nothing on the page marks them as placeholders.
- `/ai`: real product screens for the six hero parade cards and four of the five stacking cards (AI activity, sentiment analysis, permit retrieval, AI Assistant, object recognition). Until then they show drawn cards, sample data. The anomaly detection card has a real recording (`video/anomaly-expected-value.mp4`, Dec 2, 2026: Natural Gas Withdrawal by State, monthly mcf, against expected values); confirm that data is public and fine to show, and put a frame of it on the hero's anomaly card.
- `/telemetry`: the hero has no visual (Dec 1, 2026, by request). The drawn tag card and its irregular glow are saved in `partials/telemetry-tags-card.njk` for later; a real tag or anomaly screen could go there instead.
- `/compliance` (rebuilt Dec 1, 2026 on the `/forms` model, with drawn cards only): real product screens for an `.hstack` after the authorities section (register, a permit and its conditions, requirements on an asset record, evidence, a submission), and a compliance client story with sourced figures and a photo for a `.proof-story` before the module rail.
- Real documents for "Download brief" (`/defense`) and "Read the full story" (`/oilandgas`); a destination for "Talk to our engineer" (`/ai`, `/reporting`, `/spcc`, `/telemetry`); both go to `/contact` for now.
- `/assets` build spec items waiting on product facts: asset-class coverage table, offline spec, architecture/integrations/security page, import limits and template, reference data library, position on each standard.
- Client quotes for home's Act and Report chapters.
- Legal review of `/privacy` (dated July 24, 2017; keep its wording until then).
- Contact form: send one test from the preview and confirm it reaches sales@assetas.com.
- Preview analytics: create a separate GA4 property if preview data is wanted.

**Copy to review:** `nav.json` intros and blurbs; the `/platform/emissions` chain step 4 line (Dec 2, 2026: "The same data, in the format each destination requires, from eGGRT to the state portal."); the `/platform/emissions` navy statement (Dec 2, 2026: "Accurate emissions in real time, governed by Workflow Automation. Every leak, gas analysis, and runtime feeds calculations."; "real time", Workflow Automation governing the emissions record, and leaks, gas analyses, and runtime feeding the calculations are product claims to confirm); the `/platform/emissions` report-run labels (Dec 2, 2026: "Emissions in Assetas", "Template and year", "Agency format"); the `/platform/emissions` hero line (Dec 2, 2026: "Where the asset meets its emissions.", equipment, operations, and emissions on one record, each informing the other); `/programs`; the Platform rebuild of Dec 2, 2026 (all of `/ai`, `/reporting`, `/workflows`, `/security`, `/trek` and `/platform/emissions`: new H1 and hero lines on `/reporting` and `/trek`, section heads, step and card lines, the spec sheets, the shortened emissions FAQ, closing band texts); the `/telemetry` rebuild of Dec 1, 2026 (all of it: H1 and hero line, section heads, the Tag/Reading/Unit/Flag row, bento and tile lines, FAQ head, description, closing band text); home's new section heads and feature lines; the `/forms` review pass of Dec 1, 2026 (feature rail: form designer, AI form assistant, versioning and push updates, cascading security, form rules, written from the feature names; the film caption's "under a minute", timed from `creating-a-new-form.mp4`; the AI pane's 330 languages and sentiment line; new section heads and the hero line); the SEO-pass lines of Nov 29, 2026 (category-first leads on the industry pages, `/ldar` and `/programs`; new titles and descriptions); the `/platform` rewrite of Nov 30, 2026 (hero line, infographic titles and captions, the "Assetas keeps one registry" band, module rail lines, "Proven in the field" band); the `/forms` rewrite of Nov 30, 2026 (all of it, including the new description and the closing band); the `/compliance` rebuild of Dec 1, 2026 (the shortened hero line, the registry section head and lead, the glide head, and the delivery section's head and format lines ("Captured once. Delivered everywhere it's owed."; XML, JSON, EDD, XLS); the film caption, read from `importing-compliance-regulations.mp4`; the program grid; the capability card lines, trimmed from the old capability rows; the closing band's text; the sector links).

**Backlog:**
- Sunrise animation (`partials/sunrise.njk` + `.statement--fan`, the ray fan behind a centered statement): on `/assets`, saved to reuse elsewhere; taken off `/platform` on Nov 30, 2026.
- Unused since the Platform rebuild (Dec 2, 2026): `img/security/identity-access.webp`, `encryption-keys.webp`, `incident-response.webp`, `secure-sdlc.webp`, `continuity-recovery.webp`, `audit-trail.webp` (their facts are in the `/security` spec sheet), `img/workflows/this-week-summary.webp`, `img/emissions/rolling-limit.webp` and `emissions-fan.webp`; since the regime cards were folded into the fan (Dec 2, 2026), `img/emissions/ghg.webp`, `state-inventories.webp`, `criteria-pollutants.webp`, `haps.webp`, `permit-limits.webp` and `esg.webp` (drawn at about 1,150 px, illegible at card size; `permit-limits`'s alt said "detection, not discovery", fix if reused); since the chain got product screens (Dec 2, 2026), `img/emissions/lineage.webp` (sample data: R. Alvarez, facility 07, DEHY-04, where the fan now starts from a compressor blowdown). Reuse or delete.
- Unused since the `/platform` restructure: `img/platform/integrations-panel.webp`, `mobile-capture-phone.webp`, `compliance-record-panel.webp` (names an invented operator, Northridge Energy); since the `/compliance` rebuild (Dec 1, 2026), `img/compliance/emissions-vs-limits.webp` (its SO₂ bar at 89% runs past the limit mark), `compliance-register.webp`, and `electronic-submissions.webp`; since the `/forms` horizontal stack (Dec 1, 2026), `img/forms/sync-status.webp`. Reuse or delete.
- Spacing: `page--spacious` is on every page-system page. Move its values into the base `.section`, `.section--dark`, `.cta-band`, hero and `.section-head` rules, then drop the class. `/about`, the legal pages, `/trek-app-downloads` and `/ldar-rule-map` still use the base rhythm.
- Closing bands: `/ldar` hand-writes its band (with `cta-band--accent`, which has no CSS); `/about`, the legal pages and `/trek-app-downloads` have none. The partial's lead always prints, so pages that set only `cta.heading` show the default line; give each a `cta.text`. Confirm `/contact`'s band. `/platform` has no closing band by request (Nov 30, 2026): it ends on the client-stats band.
- Dead CSS and JS: `.stepper` and `stepper.js` (no page since `/ai` moved to stacking cards, Dec 2, 2026; reuse or delete), `.tile*`, `.testimonial*`, `.steps`, `.chip-band`, old `.card` grids, `.split-card` outside `/spcc`. Audit and remove.
- Tokens: replace the raw spacing values and font sizes in `main.css`.
- `video/realtime-chart.mp4` is an unprocessed screen recording; run it through `import-media.mjs`.
- Performance: 2x captures of the three `/platform` desk hero screens (the files are 314, 1246 and 799 px wide, about what they display at, so small text stays soft; import with `--quality 95`, no sharpening); `srcset` (`@11ty/eleventy-img`), self-hosted and preloaded Inter, no layout shift, `fetchpriority="high"` on hero images, `hero-engine.webp` under 200 KB, re-encode the videos on `/trek`, `/compliance`, `/reporting`. Target 95+ in every Lighthouse category (accessibility was 100 before the Blueprint redesign).
- Accessibility: captions or transcripts for any narrated video.
- SEO (from `review-seo`, Nov 29, 2026; rerun before going live): VideoObject and BreadcrumbList JSON-LD (SoftwareApplication is on `/platform`); more depth on `/trek`, `/reporting`, `/programs`; decide whether "See Compliance & Emissions" links to `/compliance` should read "See Compliance"; per-page og images; sitemap or `noindex` for the hidden pages once confirmed; per-page `noindex` for `/design-system` and `/contact-thanks`; link `/trek-app-downloads` from `/trek` or drop it from the sitemap; "OOOOB/C" → "OOOOb/c" in a `/programs` tag.
- Contextual links to `/pricing` beyond the header, footer and home teaser.

**Decided, don't reopen without asking:** Industry, Programs and Platform stay the menu groups; `/oilandgas`, `/ldar` and `/spcc` stay separate pages; Pricing has no FAQ; Security stays under Platform.
