# CLAUDE.md

The www.assetas.com marketing site: Eleventy v3 + Nunjucks on GitHub Pages, from the public repo `Assetas/Website`. Live at https://www.assetas.com since Dec 4, 2026 (`assetas.github.io/Website/` forwards there).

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
- Both crawl `sitemap.xml`, so `sitemap: false` pages (`/design-system`, `/contact-thanks`) need a manual check.
- **`import-media`** writes to `src/static/<dest>`: images → WebP (`--sharpen` for UI screenshots: light unsharp mask, quality 95); videos → H.264 mp4 (≤1280 wide, muted unless `--audio`) + jpg poster. Needs `ffmpeg` on PATH.
- **Skills:** `github-pages-usage` (site and repo size against Pages limits), `review-seo` (crawls a production build and ranks SEO fixes; reports only, nothing saved to the repo).

## Architecture

- **Environments:** `SITE_ENV` drives `src/_data/site.js` (`url`, `pathPrefix`, `noindex`, `gaId`). It also holds `formAction` and `formAccessKey` (Web3Forms; public by design) and `trekRelease`.
- **Links:** root-relative (`/contact`, `/static/...`). `HtmlBasePlugin` adds `/Website/` to HTML attributes but not inside `<script>`; there, use the `url` filter.
- **Pages:** one `src/*.njk` each, with `permalink: /slug.html`; Pages serves it extensionless. No folders under a page's slug: a `/platform/` folder would shadow `/platform.html`. `cleanUrl` strips `.html` for canonicals and the sitemap.
- **Front matter:** `layout: layouts/base.njk`, `title`, `description`, `permalink`. Optional: `canonicalPath`, `ogImage`, `sitemap: false`, `pageClass`, `cta: { heading, text, button, url, second: { button, url }, streams }` (`streams: true` puts the still hero streams behind the closing band; `/compliance`), `softwareApp: true` (SoftwareApplication JSON-LD), `noindex: true` (a `robots` noindex in production; `/design-system`, `/contact-thanks`, the 404 page), and the script flags below.
- **Shell:** `layouts/base.njk` (meta, OG, Organization and WebSite JSON-LD on home, SoftwareApplication where `softwareApp` is set, GA) + `_includes/partials/`. Menus, footer, social and legal links: `src/_data/nav.json` (`intro` per menu; `blurb` plus `icon` or `image` per child). From 64rem the header menus open as CSS-only panels; below, a drawer.
- **Static files:** `src/static/` publishes to `/static/` (`/assets` is a page).

### Scripts

`menu.js` loads everywhere; the rest load only with their front-matter flag. Each file's header comment documents its markup contract.

| Script | Flag | Used on | Does |
|---|---|---|---|
| `menu.js` | — | all | Drawer, menu bar, footer art, stat count-up, `data-play-once`, `data-loop` |
| `rail.js` | `rail: true` | home, `/industry`, `/defense`, `/municipality`, `/assets`, most Platform pages | Card rails: arrows, keys, mouse drag, slide tabs (`data-rail-to`), auto-advance that holds on hover or focus (`data-rail-auto`, `/reporting` views) |
| `flow.js` | `flow: true` | home | The product film; all timing is in the markup |
| `tour.js` | `tour: true` | `/assets`, `/trek` | Chapter list that jumps the tour video |
| `survey.js` | `survey: true` | `/ldar` | Canvas survey diagram with a pause button |
| `hstack.js` | `hstack: true` | `/forms` | Horizontal stack: arrows, slivers and arrow keys bring a panel forward |
| `compare.js` | `compare: true` | `/pricing` | Compare-table marks and row highlight |
| `burst.js` | `burst: true` | `/compliance` | Ray fan from the source asset to its destinations: labels at ray tips, packets, rays lean toward the pointer |

Shared behaviors in `menu.js`:
- **`data-play-once`:** adds `.is-armed`, then `.is-in` on scroll-in; the component's CSS defines both.
- **`data-loop`:** adds a pause button and `.is-paused` / `.is-offscreen`; the CSS pauses on both. Any motion over 5 s must use it (WCAG 2.2.2).
- **Stat count-up:** `.stat` figures of 10 or more (optional `$`/`+` before, `%`/`+`/`k`/`x` after) count up once. Prices and `data-count="off"` stay static. `data-count="decimal"` also counts a decimal figure of any size, keeping its places (`/compliance` registry).
- Without JS or with reduced motion, everything shows finished and still.

### Features

- **Contact form:** posts to Web3Forms, which emails the access key's inbox and redirects to `/contact-thanks` (free plan: same-domain only). Each field's `name` is its label in the email; `email` is required and becomes the reply-to. Spam control: the `botcheck` honeypot. `formAction: ""` disables the form.
- **No redirects** (removed Dec 4, 2026, before go-live): a moved or removed URL 404s, and the 404 page suggests the closest pages. The old meta-refresh setup (`src/_data/redirects.json`, `src/redirects.njk`) is in git history if one is needed.
- **404 page:** `src/404.njk`. Its inline script uses the `pageIndex` filter to forward near misses (case, trailing slash, `.htm`, dashes/underscores), else suggests the three closest pages. Works without JS.
- **Trek downloads:** zips live on the GitHub Release `trek-v4.0.2.0` (over git's 100 MB limit). New version: publish a release, update `site.trekRelease`.
- **Hidden pages** (not in nav): `/design-system` (the visual reference; not in the sitemap, `noindex`), `/ldar-rule-map` (in the sitemap since Dec 4, 2026; static as of Nov 19, 2026, linked from the `/ldar` stat row; recheck every status when you change its date).
- **Kept in step by hand:** the home pricing teaser, the SoftwareApplication offers in `base.njk` and `/pricing` (every figure and line).

## Design rules

- **Page systems:** every main page follows one of three models, built from shared components in `main.css` and shown on `/design-system`. All use `pageClass: page--spacious`, headline-run section heads, no eyebrows, white sections with at most one light gray band, no hero buttons (the call to action is in the header and the closing band), and end with `partials/cta-band.njk`. New pages take the system of their menu group.

  | System | Pages | Hero | Typical components |
  |---|---|---|---|
  | Home | home, `/industry`, the four industry pages, `/pricing`, `/contact` | navy (`.hero--engine` on home, `.hero--navy`) with a two-voice `.hero-statement` | `.rail--plain`, `.approach`, `.statement-panel`, `.rail--quotes`, `.price-cards`, proof band, `.feature-runs`, `.stat-row` |
  | Program | `/programs`, `/ldar`, `/spcc` | blue `.hero--poster.hero--product` | `.stat-row`, `.top-cards`, `.bento`, `.feature-runs`, `.story`, FAQ |
  | Platform | `/platform` and every Platform page | white `.hero--light` with `.hero-screen` (real screen) or `.hero-visual` (drawn card); `/platform` uses `.hero--desk` (real device screens grouped on a full-bleed grid, cropped by the edges, over an animated brand ribbon); `/workflows` `.hero--network` (a taller hero, headline centered over a network drawing whose colored hubs pulse, with a pause button; no visual); `/forms` adds `.hero--brush` (a curved, animated brush stroke behind the visual), `/ai` `.hero--parade` (after Stripe's payment-methods hero: the headline over a full-bleed row of product cards moving right to left, over a band of brand color that widens toward the right; one pause button for both), `/compliance` `.hero--streams` (lines fanning in from the left, pale behind the headline, converging into arrows behind the visual), `/trek` the dark `.hero--topo` (a contour map in a cyan-to-blue gradient on navy fading into the menu bar, a dashed route to the summit whose waypoint beacons pulse in turn, the summit amber, with a pause button; headline only; by request Dec 3, 2026), `/telemetry` the dark `.hero--night` (a dark photo of a pump jack against charts filling the hero edge to edge, its top fading into the menu bar's navy, whose charts wipe in from left to right once on load; headline only; one of two dark Platform heroes, with `/emissions`, by request; its closing band keeps the earlier sensor mesh, `partials/hero-mesh.njk`, still), `/emissions` the dark `.hero--station` (a compressor station photo filling the hero under a navy wash, its top fading into the menu bar, with home's glass dashboard panels, `.hud-panels`, beside the headline in a wider `.hero-split--wide` column, playing once on load; by request), `/reporting` the blue `.hero--data` (two triangulated meshes drifting slowly, pulsing nodes, packets along edge chains, a skyline of bars (some faint amber) drawing in left to right, and a scan band, `partials/hero-data.njk`, behind the headline (no visual); navy, blending into the menu bar, with a hint of blue toward the film; no pause button by request, as on `/ai`, which falls short of WCAG 2.2.2; by request Dec 3, 2026), and all three `.hero--film` (a taller hero that its `.film` video panel rises into, as on home) | `.feature-runs`, `.capability`, `.tour`, `.hstack` (a wide panel and its caption with the next panels as narrowing slivers, after Stripe; `/forms`), `.infographic` (bento cards on gradient stages, in `.section--wash`), `.stat-wave` (client-stats band over a photo under a navy gradient; `.stat-wave--grid` puts the intake grid in place of the photo, `/telemetry`), `.faq-stack` (numbered cards that stick and pile up as the page scrolls beside a sticky head: the FAQ, every answer open, on `/telemetry`; the calculation chain with a product screen per card, `.faq-card--shot`, on `/emissions`, whose last card is `.report-run`, three screens playing in order: data, agency template, generated file), `.proof-story` (client story after Stripe's: head and lead, client bar, wide photo, figures row; `/forms`), `.glide` (static text beside a row of cards that glides on its own, two in view, under a pause button; `/compliance`), `.program-grid` (compact tiles, one per compliance program; `/compliance`; its tiles also fill `/reporting`'s `.rail--views`, each led by a drawing of its view), `.registry` (a field photo with the asset's record card, its linked records down a spine, counting up; `/compliance`; `.registry--chart` puts a drawn chart in place of the photo, `/telemetry`), `.burst` (a ray fan from the source asset to its destinations on an amber-to-blue glow; `/compliance`), `.intake` (a dark scope panel: one lane per data source drawing its own kind of signal, merging on the asset's record card; CSS only; `/telemetry`), `.spec-sheet` (term and detail rows under hairline rules, the technical specifics; navy on `/security`, gray on `/trek`; `--code` under a quoted prompt for the query the report AI writes, in the wide card of `/reporting`'s `.bento--query`, one bento card per step around it), `.rail--cases` (after stripe.com/startups: head and arrows, tabs over a progress bar, wide cards running past the page edge; `/workflows`), `.approach` (home's sticky step cards: one failed berm check, `/workflows`; the five models, `/ai`, as `.approach--wide-cards` (the panel a band across the top, the cards full width under it, each stacked card showing only its top edge, so the screens are as large as the card allows) with reads and returns rows; the sentiment card's `.shot-pan` scrolls a tall screen down to one field, circles it in amber and scrolls back, on a 10 s loop with a pause button; the permit card's `.shot-pan--click` clicks from a permit to a requirement, circles its limit and shows a note, on a 14 s loop; the object recognition card's `.shot-detect` loads a photo, then draws each detection box and label and holds, on a 10 s loop; the AI Assistant card's `.shot-seq` types a question, shows the answer with its first sentence marked, types a follow-up and shows that answer, on a 20 s loop), `.rail--story`, `.statement` (navy; the light `.statement--fan` on `/assets` and `/platform`), `.story`, `.logo-strip` |

- **Components:** change a component in `main.css`, never per page, so every page improves together.
- **Section heads:** 60% of the container from 48rem up, except beside an image or the FAQ cards (`.split`, `.capability`, `.faq-split`), where they fill their column (Dec 3, 2026).
- **Tokens:** `src/static/css/tokens.css` holds every color, font, size and spacing value, with contrast notes. `main.css` uses only tokens; add one if the scale lacks it.
- **Color:** white page; light gray alternate sections (`--color-section-alt`) and ice panels (`--color-surface`); navy (`--color-dark`) for the header, dark bands and footer; brand blue (`--color-brand`) as a surface with a drafting grid on Program heroes; steel blue (`--color-brand-muted`) for the closing band. Small blue text: `--color-accent-text`. Amber (`--color-amber`) is the action on blue and the accent on navy, never text on white; big numbers on blue use `--color-amber-light`. Focus rings on navy are amber. Inter is the only font, self-hosted (`static/fonts/`, `@font-face` in `tokens.css`).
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

## Hosting and DNS

Live since Dec 4, 2026. Every push to `main` builds with `SITE_ENV: production` (set on the `build` job in `deploy.yml`; the check step's `eleventy --serve` rebuilds `_site`, and that rebuild is uploaded) and checks at `localhost:8080/`.
- **GitHub:** custom domain `www.assetas.com` (Settings → Pages; an Actions deploy needs no `CNAME` file), Enforce HTTPS on. The certificate covers `www.assetas.com` and `assetas.com`; `assetas.com` and `http://` forward to `https://www.assetas.com`.
- **DNS at GoDaddy:** `www` CNAME → `assetas.github.io`; apex `@` has the four GitHub Pages A records (185.199.108–111.153) and four AAAA records (2606:50c0:8000–8003::153). TTLs are at 30 minutes; raise them once things settle. **Email is Microsoft 365: leave MX, SPF, DKIM, autodiscover and other TXT records alone**, including `google-site-verification` (Search Console).
- **Local builds** still default to the preview settings (`/Website/` prefix, `noindex`, no GA); `SITE_ENV=production npm run build` matches what's deployed.

## Open items

**Waiting on assets or input:**
- `/ldar`: real screenshots for five bento mocks (follow-up chain, Delay of Repair, hierarchy roll-up, emissions, export) and the hero record card (`hero-leak-record.webp`, sample data). Nothing on the page marks them as placeholders.
- `/ai`: real product screens for the six hero parade cards. Until then they show drawn cards, sample data. The object recognition card (Dec 2, 2026) shows a tank battery photo (`img/ai/object-detection-tanks.webp`, 768 px wide, supplied Dec 2, 2026) with the model's detection boxes (Tank: 0.99) drawn over it by `.shot-detect`; confirm that 0.99 is the model's real output on it. Its stamp's GPS position (39.5038, -108.01939, given Dec 2, 2026) is in Garfield County, Colorado, near Parachute; the date and time (2026-07-18 18:42) are a placeholder: replace them with the photo's real capture time. The card, renamed "Reality capture with photos" (Dec 2, 2026), claims the model reads stencil ID, serial number, make and model, and GPS from field photos and reconciles them to the asset list; confirm. Its Reads row (Dec 2, 2026: texts, equipment type, counts, and location) adds counts; its Returns row (a match to the asset record or a discrepancy for user review) claims a review step for mismatches. The anomaly detection card has a real recording (`video/anomaly-expected-value.mp4`, Dec 2, 2026: Natural Gas Withdrawal by State, monthly mcf, against expected values); confirm that data is public and fine to show, and put a frame of it on the hero's anomaly card. The sentiment card has a real screen (`img/ai/sentiment-text-analysis.webp`, Dec 2, 2026: the Text Analysis of a FIM F2F Post Event Survey 2024 response, with a user photo in the header), panned and circled (`.shot-pan`); confirm the record is fine to publish. The card's Reads line says inspection and work order notes while the screen is a survey response; align one or the other. Put a frame of it on the hero's sentiment card. The permit requirements card has real screens (`img/ai/permit-compliance-item.webp` and `permit-requirement-limit.webp`, Dec 2, 2026: the Elm Ridge Refinery general permit, requirement I.A.1 with its VOC limit of 4.20 tpy on tanks 56 and A2, the demo names "Logevall, Fred" and "Del Verde, Jack", and a user photo), the same demo record as `/emissions`; confirm each is fine to publish. Its note, "Monitor emission limit and notify associated contacts before and at threshold." (Dec 2, 2026), is a product claim to confirm, as is the card's run (Dec 2, 2026: AI reads, extracts, and configures permit conditions with due dates, intervals, PTE limits, and compliance conditions, all cited). The AI Assistant card has real screens (`img/ai/assistant-step-1.webp` to `-3.webp`, Dec 2, 2026: a chat about NSPS JJJJ stack testing for the demo asset Orcutt AGC-ENG224, with a user photo in the header); confirm they are fine to publish. The follow-up question reads "What data is need to make this determination?" as typed in the app, and the animation types it the same way; re-capture if the typo should go. The panel head, "Five fine-tuned AI assistants." (Dec 2, 2026), claims fine-tuning; confirm.
- `/telemetry`: the hero has no visual (Dec 1, 2026, by request). The drawn tag card and its irregular glow are saved in `partials/telemetry-tags-card.njk` for later; a real tag or anomaly screen could go there instead.
- `/compliance` (rebuilt Dec 1, 2026 on the `/forms` model, with drawn cards only): real product screens for an `.hstack` after the authorities section (register, a permit and its conditions, requirements on an asset record, evidence, a submission), and a compliance client story with sourced figures and a photo for a `.proof-story` before the module rail.
- Real documents for "Download brief" (`/defense`) and "Read the full story" (`/oilandgas`); a destination for "Talk to our engineer" (`/ai`, `/reporting`, `/spcc`, `/telemetry`); both go to `/contact` for now.
- `/assets` build spec items waiting on product facts: asset-class coverage table, offline spec, architecture/integrations/security page, import limits and template, reference data library, position on each standard.
- Client quotes for home's Act and Report chapters.
- Legal review of `/privacy` (dated July 24, 2017; keep its wording until then). Its "Manage your GDPR Data Subject Rights" link (an app.assetas.com Form/CreateType form) returns 404 and needs the current form URL. The review should also cover GA4, which runs with no consent banner.
- After go-live (Dec 4, 2026; sitemap submitted and contact form tested the same day): watch Search Console's Indexing → Pages for 404s until Dec 18, 2026 (`/platform/about`, `/inquiry-services-page` and old `/_files/…` links are expected); keep the old host until about Jan 3, 2027 and confirm nothing depends on it before cancelling; raise the GoDaddy TTLs.
- Preview analytics: create a separate GA4 property if preview data is wanted.

**Copy to review:** the closing bands of Dec 4, 2026 (new on `/about`, `/privacy`, `/terms` and `/trek-app-downloads`; new lines on `/assets`, `/infrastructure` and `/programs`; `/privacy` and `/terms` use "Contact us" with "See security" as the second button); the `/trek` "The work happens where the signal doesn't." section of Dec 4, 2026 (by request; "native" using the device's own camera, GPS, and storage, and the same forms on phones, tablets, and laptops, are product claims to confirm); the `/trek` hero line of Dec 3, 2026 (native enterprise mobility for a deskless, offline workforce, by request); the `/trek` field-round section of Dec 3, 2026 (its head, changed Dec 4, 2026 to the clipboard made smart and digital and five step lines, and the "Download the app packages" link); the `/workflows` theme of Dec 3, 2026 (assets, data, and people joined by rules, by request): H1 "Where assets, data, and people meet." and hero line, the rules and module section heads, the review pass of Dec 3, 2026 (rule-part lines, "Wherever the work starts." head, task to work order wording), the benefits section ("Clear handoffs, owned work, fewer steps.", its three cards, and the CAPA line), the "Any record can start a workflow." row beside the old hero card (Dec 3, 2026, by request: workflows on platform data (transformation, processing, quality checks), on forms (environmental to operations and back), and on runtime, sensor codes, and alarms for preventive and condition-based maintenance; each a product claim to confirm; now a `.rail--cases` carousel with three drawn cards (`img/workflows/case-*.webp`, Dec 3, 2026, sample data: Elm Ridge Gas Plant daily gas volumes, tag LDR-1042, compressor K-101 at 2,000 and 4,000 hours and a vibration alarm) until real screens), and the description; `nav.json` intros and blurbs; the `/emissions` chain step 4 line (Dec 2, 2026: "The same data, in the format each destination requires, from eGGRT to the state portal."); the `/emissions` navy statement (Dec 2, 2026: "Accurate emissions in real time, governed by Workflow Automation. Every leak, gas analysis, and runtime feeds calculations."; "real time", Workflow Automation governing the emissions record, and leaks, gas analyses, and runtime feeding the calculations are product claims to confirm); the `/emissions` report-run labels (Dec 2, 2026: "Emissions in Assetas", "Template and year", "Agency format"); the `/emissions` hero line (Dec 2, 2026: "Where the asset meets its emissions.", equipment, operations, and emissions on one record, each informing the other); `/programs`; the `/reporting` rewrite of Dec 3, 2026 (all of it: H1 "Access all your data easily." and hero line (Dec 3, 2026, from the user's wording; copying a report to the clipboard is a product claim to confirm), section heads, step, tile and fan lines, film caption, description, closing band); the Platform rebuild of Dec 2, 2026 (all of `/ai`, `/workflows`, `/security`, `/trek` and `/emissions`: new H1 and hero lines on `/trek`, section heads, step and card lines, the spec sheets, the shortened emissions FAQ, closing band texts); the `/telemetry` rebuild of Dec 1, 2026 (all of it: H1 and hero line, section heads, the Tag/Reading/Unit/Flag row, bento and tile lines, FAQ head, description, closing band text); home's new section heads and feature lines; the `/forms` review pass of Dec 1, 2026 (feature rail: form designer, AI form assistant, versioning and push updates, cascading security, form rules, written from the feature names; the film caption's "under a minute", timed from `creating-a-new-form.mp4`; the AI pane's 330 languages and sentiment line; new section heads and the hero line); the SEO-pass lines of Nov 29, 2026 (category-first leads on the industry pages, `/ldar` and `/programs`; new titles and descriptions); the `/platform` rewrite of Nov 30, 2026 (hero line, infographic titles and captions, the "Assetas keeps one registry" band, module rail lines, "Proven in the field" band); the `/forms` rewrite of Nov 30, 2026 (all of it, including the new description and the closing band); the `/compliance` rebuild of Dec 1, 2026 (the shortened hero line, the registry section head and lead, the glide head, and the delivery section's head and format lines ("Captured once. Delivered everywhere it's owed."; XML, JSON, EDD, XLS); the film caption, read from `importing-compliance-regulations.mp4`; the program grid; the capability card lines, trimmed from the old capability rows; the closing band's text; the sector links).

**Backlog:**
- Sunrise animation (`partials/sunrise.njk` + `.statement--fan`, the ray fan behind a centered statement): on `/assets`, saved to reuse elsewhere; taken off `/platform` on Nov 30, 2026.
- Spacing: `page--spacious` is on every page-system page. Move its values into the base `.section`, `.section--dark`, `.cta-band`, hero and `.section-head` rules, then drop the class. `/about`, the legal pages, `/trek-app-downloads` and `/ldar-rule-map` still use the base rhythm.
- Closing bands: confirm `/contact`'s band. Every page but `/platform` (no band by request, Nov 30, 2026: it ends on the client-stats band; its `cta` front matter is unused), the 404, `/contact-thanks` and `/design-system` ends on `partials/cta-band.njk` with its own `cta.heading` and `cta.text` (Dec 4, 2026).
- Tokens: replace the raw spacing values and font sizes in `main.css`.
- Performance (Inter self-hosted and preloaded, hero `fetchpriority="high"`, layout shift fixed, `/compliance` and `/reporting` videos re-encoded, all Dec 4, 2026): 2x captures of the three `/platform` desk hero screens (the files are 314, 1246 and 799 px wide, about what they display at, so small text stays soft; import with `--quality 95`, no sharpening); `srcset` (`@11ty/eleventy-img`) needs a real `sizes` per component to pay off on phones, since a generic `100vw` picks the full file at 2.6x DPR; the closed menu panels still load their images (about 95 KB), because they are hidden with `visibility`, which `loading="lazy"` ignores; home's film loads its 13 screens (about 900 KB) up front. Target 95+ in every Lighthouse category (accessibility was 100 before the Blueprint redesign).
- Accessibility: captions or transcripts for any narrated video.
- SEO (from `review-seo`, Nov 29, 2026; rerun before going live): VideoObject and BreadcrumbList JSON-LD (SoftwareApplication is on `/platform`); more depth on `/trek`, `/reporting`, `/programs`; decide whether "See Compliance & Emissions" links to `/compliance` should read "See Compliance"; per-page og images; "OOOOB/C" → "OOOOb/c" in a `/programs` tag.
- Recreate the asset operations page (book value, depreciation, runtime, condition; removed from `/assets/operations` Dec 4, 2026, recover it from git history) under the root; then point the `/assets` "Asset association" card at it. Confirm runtime-vs-book-value reporting and depreciation methods besides declining balance.
- Contextual links to `/pricing` beyond the header, footer and home teaser.

**Decided, don't reopen without asking:** Industry, Programs and Platform stay the menu groups; `/oilandgas`, `/ldar` and `/spcc` stay separate pages; Pricing has no FAQ; Security stays under Platform. The claims, figures, client credits, demo data and regulatory statements on the site as of Dec 4, 2026 are confirmed. The images supplied for the site were created by Assetas (the `/forms` pump jack photo is a licensed iStock image); don't flag their source or license.
