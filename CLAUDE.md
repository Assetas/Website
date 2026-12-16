# CLAUDE.md

The www.assetas.com marketing site: Eleventy v3 and Nunjucks, deployed to GitHub Pages from the public repo `Assetas/Website`. `assetas.github.io/Website/` forwards to it.

## How to work here

- **Code comments are the docs.** Each component is documented in its template, its script's header comment or its `main.css` rule. Read that comment before you change a component, and update it in the same change. This file names things and states the rules.
- **Git history is the change log.** Keep dates, "by request" notes and to-dos out of this file. Open items are tracked outside the repo, so tell the user what you leave unresolved.
- **Public repo:** never commit drafts, internal notes or secrets.
- **Commit straight to `main`.** Only Dependabot opens PRs. Other people and sessions push too, so `git pull --rebase` before you start and before you push, stage only your own files (never `git add -A`), and never force-push.
- Rulesets protect `main` and the tags `v1-replica` (old-site fallback), `v1-beta` (Blueprint beta) and `trek-v*`.
- Workflows use only GitHub-owned Actions (`actions/*`, `github/*`).

## Commands

Node 20+ (CI uses 22). Each tool's options are in its header comment.

```bash
npm run dev                          # http://localhost:8080/Website/
npm run build                        # preview: /Website/ prefix, noindex, no GA or LinkedIn tag
SITE_ENV=production npm run build    # www.assetas.com: root, indexable, GA4, LinkedIn tag (what CI deploys)
npm run check                        # the only gate; needs a running server
node tools/audit.mjs [--base URL]    # titles, descriptions, headings, alt text, external links
node tools/import-media.mjs <src> <dest> [--sharpen] [--audio]   # into src/static/<dest>; needs ffmpeg
node tools/og-images.mjs [slug ...]  # share cards from each page's H1; build first
```

- **`check`** reports broken internal links and assets, pages wider than 390 px, and a broken 404 page. There are no unit tests. CI runs it on every push and PR to `main`, and a failure blocks the deploy.
- **Ports:** `check` and `audit` default to `localhost:8080`. The `site` server in `.claude/launch.json` runs on 8090: `npm run check -- --base http://localhost:8090/Website/`.
- `check` and `audit` crawl `sitemap.xml`, so check `sitemap: false` pages (`/design-system`, `/contact-thanks`, `/trek-app-downloads`) by hand.
- `import-media` makes images WebP (`--sharpen` for UI screenshots) and videos an H.264 mp4 plus a jpg poster. Import every image and video with it.
- Rerun `og-images` for any page whose H1 changes, and commit the cards.
- **Skills:** `github-pages-usage` (size against the Pages limits) and `review-seo` (ranks SEO fixes; reports only).

## Architecture

- **Environments:** `SITE_ENV=production` switches `src/_data/site.js`: `url`, `pathPrefix`, `noindex`, `gaId`, `linkedinPartnerId` (the LinkedIn Insight Tag). It also holds the contact form's Web3Forms settings (public by design) and `trekRelease`.
- **Links:** write them root-relative (`/contact`, `/static/...`). `HtmlBasePlugin` adds the `/Website/` prefix to HTML attributes but not inside `<script>`; there, use the `url` filter.
- **Pages:** one `src/<slug>.njk` per page with `permalink: /<slug>.html`; Pages serves it extensionless. Never create a folder under a page's slug: a `/platform/` folder would shadow `/platform.html`.
- **Shell:** `layouts/base.njk` holds the meta, OG and JSON-LD tags, GA, the LinkedIn Insight Tag and the script tags. Partials are in `_includes/partials/`.
- **Navigation:** menus, footer, social and legal links come from `src/_data/nav.json`. The header menus also drive breadcrumbs, share cards and the 404 page's labels.
- **Static files:** `src/static/` publishes to `/static/`, because `/assets` is a page. The build minifies the published CSS; the source keeps its comments.
- **Filters** (`eleventy.config.js`): `cleanUrl`, `absoluteUrl`, `lastmod`, `ogImageFor`, `breadcrumbs`, `pageIndex`.

### Front matter

| Key | Use |
|---|---|
| `layout`, `title`, `description`, `permalink` | Required. `layout: layouts/base.njk` |
| `pageClass` | `page--spacious` on every page-system page |
| `cta` | Closing band: `{ heading, text, button, url, second: { button, url } }`, plus a background (`streams`, `ribbon`, `grid`) documented in `partials/cta-band.njk` |
| `sitemap: false` | Leaves the page out of the sitemap and the 404 index |
| `noindex: true` | Adds `robots` noindex in production |
| `canonicalPath`, `ogImage` | Override the canonical URL or the share card |
| `softwareApp: true` | Adds SoftwareApplication JSON-LD (`/platform`) |
| `videos: ["<key>"]` | Adds a VideoObject per video, from `_data/videoData.json` |
| `rail`, `flow`, `tour`, … | Loads the script of that name (below) |

### Scripts

In `src/static/js/`. `menu.js` loads on every page; each other script loads only when the page sets its flag. Each header comment documents the script's markup contract.

| Script | Pages | Does |
|---|---|---|
| `menu.js` | all | Drawer, menu bar, footer art, shared behaviors (below) |
| `rail.js` | most pages | Card rails: arrows, drag, slide tabs, auto-advance |
| `flow.js` | home | The product film; its timing is in the markup |
| `tour.js` | `/assets`, `/trek` | Chapter list that jumps the tour video |
| `survey.js` | `/ldar` | Canvas survey diagram |
| `hstack.js` | `/forms` | Horizontal panel stack |
| `compare.js` | `/pricing` | Marks the capability group in view |
| `burst.js` | `/compliance` | Ray fan from the source asset to its destinations |
| `beacon.js` | `/contact` | Magnetic orbit dots in the hero |
| `leakhunt.js` | `/about` | Leak hunt: an aim-and-click game, repair bursts against rising leaks |
| `prints.js` | `/about` | Deals a random hand of photo prints onto the hero's table; "Shuffle" deals again |
| `wave.js` | `/security` | Line-ribbon wave in the hero and closing band |
| `hampel.js` | `/ai` | Hampel identifier figure: a window steps along a sample feed (data from `_data/hampelChart.js`) |
| `bonds.js` | `/analysis` | Molecules drift behind the hero, touch and react into new compounds |
| `pfcurve.js` | `/work` | Adds inspections one at a time along the hero's P-F curve, the newest in amber |

Shared behaviors in `menu.js`:
- **`data-play-once`:** adds `.is-armed`, then `.is-in` when the element scrolls into view. The component's CSS defines both states.
- **`data-loop`:** adds a pause button and toggles `.is-paused` and `.is-offscreen`; the CSS pauses on both. Use it on any motion longer than 5 s (WCAG 2.2.2). Every such motion shows its button: none is hidden.
- **Stat count-up:** `.stat` figures count up once. `data-count`, `data-count-ms` and `data-count-delay` tune or disable it; the header comment lists what counts.
- Without JS, or with reduced motion, everything shows finished and still.

### Features

- **Contact form:** posts to Web3Forms, which emails the access key's inbox and redirects to `/contact-thanks` (the free plan only redirects within the domain). Each field's `name` becomes its label in the email; `email` is required and becomes the reply-to. The `botcheck` honeypot is the spam control. Hidden `utm_*` and `landing_page` fields carry the campaign source: `menu.js` saves a landing page's UTMs for the session. `formAction: ""` disables the form.
- **No redirects:** a moved or removed URL returns 404, and the 404 page (`src/404.njk`) forwards near misses and suggests the closest pages, even without JS. The old meta-refresh redirects are in git history.
- **Trek downloads:** the zips exceed git's 100 MB limit, so they live on a GitHub Release. For a new version, publish a release and update `site.trekRelease`.
- **Hidden pages** (not in nav): `/design-system`, the visual reference, is noindex and out of the sitemap. `/ldar-rule-map` is in the sitemap, linked from `/ldar` and `/programs`; recheck every rule status whenever you change its as-of date.
- **Kept in step by hand:** the tier cards (`partials/price-cards.njk`, on home and `/pricing`), the SoftwareApplication offers in `base.njk`, and the rest of `/pricing`, including the comparison rows in `_data/pricingCompare.json`.

## Design rules

### Page systems

Every main page follows one of three systems, built from shared components in `main.css`. `/design-system` shows each system's components. A new page takes the system of its menu group.

| System | Pages | Model page | Hero |
|---|---|---|---|
| Home | home, `/industry` and its four pages, `/pricing`, `/contact`, `/about` | home | Navy: `.hero--engine` on home with the `.flow` film under it, `.hero--navy` elsewhere. `/contact` and `/about` have white `.hero--light` variants |
| Program | `/programs` and every page in its menu | `/ldar` | Blue `.hero--poster.hero--product` |
| Platform | `/platform` and every page in its menu | `/assets` | White `.hero--light` with a real screen (`.hero-screen`) or a drawn card (`.hero-visual`), plus a per-page variant (`.hero--desk`, `.hero--wave`, …). `/telemetry`, `/emissions` and `/trek` are dark (`.hero--night`), `/reporting` navy (`.hero--data`). `main.css` documents each variant |

All three systems:
- `pageClass: page--spacious`, and headline-run section heads with no eyebrows.
- White sections, with at most one light gray band.
- No hero buttons: the call to action is in the header and the closing band.
- The page ends with `partials/cta-band.njk`, with its own `cta.heading` and `cta.text`. `/contact` ends on its form and `/about` on its game. Pages outside the systems end with the band too, except the 404, `/contact-thanks` and `/design-system`.
- On a `.hero--film` page, the next section's `.film` video panel rises into the hero.

### Rules

- **Components:** change a component in `main.css`, never per page, so every page improves together.
- **Rail cards:** every plain card (`.rail-card--plain`) follows home's art cards: one icon height for every icon, and the name and line on rows the whole rail shares. A card whose topic has a page links to it with `.rail-card-go` in a notch cut from the bottom-right corner; a card with no page keeps its whole corner. Never size an icon or place the text per page.
- **Art cards** (home's platform rail, the `/assets` story rail): one card per Platform page, in the Platform menu's order (a page leaves out its own card). Each tile has a drawn background (`.rail-card-media--*`, a style, not a topic) and the page's menu icon in white, loaded with `#thin` for a 1.1-unit line, centered in the space above the name and line. The name and a short line in white sit at the tile's foot; the line is body size, or small in a narrow tile, so it never reaches the icon. The round arrow sits in the corner notch.
- **Section heads:** 60% of the container from 48rem up. Beside an image or the FAQ cards (`.split`, `.capability`, `.faq-split`), they fill their column.
- **Tokens:** `src/static/css/tokens.css` holds every color, font, size and spacing value, with contrast notes. `main.css` uses only tokens; if the scale lacks a value, add a token.
- **Color:**
  - White page, light gray alternate sections (`--color-section-alt`), ice panels (`--color-surface`).
  - Navy (`--color-dark`) for the header, dark bands and footer. Brand blue (`--color-brand`) with a drafting grid on Program heroes. Steel blue (`--color-brand-muted`) for the closing band.
  - Small blue text: `--color-accent-text`.
  - Amber (`--color-amber`) is the action color on blue and the accent on navy, never text on white. Big numbers on blue use `--color-amber-light`. Focus rings on navy are amber.
  - Icons and spectrum stat figures fill with the spectrum gradients (`--spectrum-1` to `-4`), stepping along a row by position. Draw an icon as a mask from `--icon`, never an `<img>` with a color filter. Icons on navy art-card panels stay white.
- **Font:** Inter only, self-hosted.
- **Videos:**
  - Markup: `<video autoplay muted loop playsinline controls poster="…" width="1280" height="720">`. Keep `controls`, and never use `preload="none"`.
  - Wrap each video, alone, in `<div class="media media--video">` inside the `.container`. Every one takes `--video-width`; never size one by itself.
  - Exceptions: a `.tour` video fills its stage, a `.film` video its gray panel, the `/ai` anomaly card's video its card, and `flow.js` drives the home film's chart clip.

## Voice and tone

Applies to all new or rewritten copy: page text, headings, buttons, `nav.json`, titles, descriptions and alt text. For examples, read `index.njk`, `platform.njk`, `spcc.njk` and `about.njk`.

**Reader:** operations, maintenance and EHS/compliance leads at oil & gas operators, municipalities and utilities, defense installations and infrastructure owners. They know their regulations, so don't explain the basics.

**Voice:** an operator who has been through an audit: confident, plain, specific, a little dry. Not a software marketer.
- Name the real thing (berm, wellhead, work order, PE stamp, 40 CFR 98 subpart W, PHMSA, NPDES, DoDI 4151.22), not "solutions" or "seamless".
- Short declarative sentences; fragments are fine ("One data model. Full audit trail."). State the reader's problem first, then what Assetas does.
- Back every claim with a sourced number, a named regulation or a named client. A stat that claims an outcome (a percentage, a dollar figure, time saved) carries a `.stat-source` naming its client or document; without one, it stays off the page. A `.stat` holds a figure; a word such as "Trigger" or "XML" is a label, not a stat.
- No hype words (best-in-class, cutting-edge, revolutionary, unlock, empower, leverage, game-changer, seamless, streamline, elevate, easily) and no exclamation marks.
- Quote clients word for word. Shorten only with an ellipsis or [brackets], and choose a passage that keeps these rules. One quote has one wording on every page that uses it.
- "You/your" for the reader, "we" for Assetas, "clients" for customers.
- AI is a tool that works on the record: say what each model does and what data it reads.
- Reuse these lines rather than inventing slogans: *Where X meets Y*; one record / one data model / one source of truth; capture once, report from the same record; from the field to the filing; audit-ready by default, not rebuilt when the auditor calls; offline, timestamped, geotagged field capture.

| Element | Pattern |
|---|---|
| H1 | Home and Platform systems: "Where X meets Y." (X operational, Y accountability, both concrete), or a two-voice headline run. Program system: two parallel claims, the second in the `<span>` ("Every BMP inspected. <span>Every fix closed before the next storm.</span>"). Every hero H1, on every system, is a `.headline-run` in the one hero type: no eyebrow or lead beside it, and no per-page size or color |
| Headline run (H1, H2, section heads) | A bold sentence-case statement ending in a period, then its explanation in the softer voice (`<span>`). It replaces a separate eyebrow and lead. Every section head is one, the rules and FAQ sections included: "Built on the permits your sites hold." The FAQ head names who asks ("What security reviewers ask."), never "FAQ" |
| Closing band | Heading: a "See …" sentence naming what the reader will see in the demo, ending in a period ("See a PHA from setup to sign-off."). Text: one sentence |
| Menu intro (`nav.json`) | Title: sentence-case statement, no period. Text: one sentence |
| H3, card title | Sentence-case noun phrase, no period |
| Explanation / lead | 1–2 sentences, ≤ ~35 words: what it does and for whom |
| Card text | 1–2 sentences, ≤ ~30 words |
| Buttons | Sentence case, from this list. Main: "Book a demo" → `/contact?topic=demo#contact`, which preselects the form's demo topic. Second: "See the platform" or a specific "See how it works". Technical pages may use "Talk to an engineer"; `/pricing` uses "Get a quote". Add a label only when none of these fits. End links to documents or other sites with ↗ |
| Links | Say where they go ("Explore oil & gas"). Give any "Learn more" you keep a `visually-hidden` suffix naming its target |
| Title | "<What it is> \| Assetas" in Title Case, under 60 characters, naming the page's search query |
| Description | 120–160 characters naming the record types or regulations; no call to action |
| Alt text | What the image shows in its operational context; no "image of". Decorative images get `alt=""` |

**Mechanics:** American English and the Oxford comma. No em dashes: set an aside off with a comma, colon, period or parentheses, and give a `.stat-source` no leading dash. "&" in titles, nav labels and headings; "and" in sentences. Numerals for stats. Straight apostrophes ('), curly quotation marks (“ ”). No all-caps headings, legal pages included. Write regulations, agencies and standards the way they write themselves (EPA, PHMSA, SPCC, LDAR, Title V, OOOOb, Zero Trust), with "subpart" lowercase in sentences (subpart W), and don't expand acronyms the sector uses daily. Capitalize Assetas, Trek and each Platform page's name as `nav.json` writes it (Assets, Documents, Smart Forms, Tasks & Work Orders, Maintenance, Compliance, Analysis, Telemetry, Emissions, Applied AI, Reporting, Workflow Automation, Data Integration). Features inside a module stay lowercase: anomaly detection, audit trail, repair clock.

**Never invent** customers, stats, quotes, certifications or regulatory claims. Put a placeholder in the page and tell the user.

**Copy changes are their own task.** Don't reword existing copy while you're doing something else.

## Hosting

- **GitHub Pages, free plan:** it needs a public repo and allows a marketing site only: no e-commerce, and no collecting passwords or payments. No redirects, custom headers, access control or server code.
- **Limits:** site ≤ 1 GB, repo under 1 GB, no file in git over 100 MB (large downloads go on a GitHub Release), deploy ≤ 10 minutes, and 100 GB of bandwidth a month. Videos use most of the bandwidth, so compress them. GitHub doesn't report bandwidth; watch GA4. Measure the rest with `github-pages-usage`.
- **Deploy** (`deploy.yml`): every push to `main` builds with `SITE_ENV=production`, runs `check` against `localhost:8080/`, and uploads `_site`. The check step's server rebuilds `_site`, and that rebuild is what ships. PRs get the same build and check but never deploy.
- **Domain:** `www.assetas.com` is set in Settings → Pages, so no `CNAME` file is needed. Enforce HTTPS is on, and the certificate covers `www.assetas.com` and `assetas.com`. The apex and `http://` forward to `https://www.assetas.com`.
- **DNS (GoDaddy):** `www` is a CNAME to `assetas.github.io`. The apex `@` has GitHub Pages' four A records (185.199.108–111.153) and four AAAA records (2606:50c0:8000–8003::153). Email is Microsoft 365: leave MX, SPF, DKIM, autodiscover and the other TXT records alone, including `google-site-verification` (Search Console).
