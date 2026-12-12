# CLAUDE.md

The www.assetas.com marketing site: Eleventy v3 + Nunjucks, deployed to GitHub Pages from the public repo `Assetas/Website`. Live since Dec 4, 2026; `assetas.github.io/Website/` forwards there.

- **Open items are tracked outside this repo.** Tell the user what you leave unresolved; don't record to-dos here.
- **Component details live in code comments**: the template, the script's header comment, or the `main.css` rule. Read them before you change a component, and update them when you do. This file only names components.
- **Git history is the change log.** Keep dates and "by request" notes out of this file.

## Repo rules

- Public repo: never commit drafts, internal notes or secrets.
- Commit straight to `main`; only Dependabot opens PRs. Other people and sessions push too: `git pull --rebase` before you start and before you push, stage only your own files (never `git add -A`), and never force-push.
- Rulesets protect `main` and the tags `v1-replica` (old-site fallback), `v1-beta` (Blueprint beta) and `trek-v*`.
- Workflows use only GitHub-owned Actions (`actions/*`, `github/*`).

## Commands

Node 20+ (CI uses 22).

```bash
npm run dev                          # http://localhost:8080/Website/
npm run build                        # preview: /Website/ prefix, noindex, no GA
SITE_ENV=production npm run build    # www.assetas.com: no prefix, indexable, GA4 (what CI deploys)
npm run check                        # the gate; needs a running server
node tools/audit.mjs [--base URL]    # titles, descriptions, headings, alt text, external links
node tools/import-media.mjs <src> <dest> [--width 1600] [--quality 80] [--alpha-quality 100] [--sharpen] [--audio]
node tools/og-images.mjs [slug ...]  # share cards from each page's H1; build first; rerun when an H1 changes
```

- **`check`** is the only gate; there are no unit tests. It reports broken internal links and assets, pages wider than 390 px, and a broken 404 page (it loads `/spc` and expects a 404 with suggestions). CI runs it on every push and PR to `main`, and a failure blocks the deploy.
- **Ports:** `check` and `audit` default to `localhost:8080`. The `site` server in `.claude/launch.json` runs on 8090, so use `npm run check -- --base http://localhost:8090/Website/`.
- **Sitemap-only crawl:** `check` and `audit` follow `sitemap.xml`, so check `sitemap: false` pages (`/design-system`, `/contact-thanks`) by hand.
- **`import-media`** writes to `src/static/<dest>` and needs `ffmpeg` on PATH. Images become WebP (`--sharpen` for UI screenshots: light unsharp mask, quality 95). Videos become an H.264 mp4 (at most 1280 wide, muted unless `--audio`) plus a jpg poster.
- **Skills:** `github-pages-usage` (site and repo size against the Pages limits); `review-seo` (crawls a production build and ranks SEO fixes; it only reports).

## Architecture

- **Environments:** `SITE_ENV` drives `src/_data/site.js`: `url`, `pathPrefix`, `noindex`, `gaId`. It also holds `formAction` and `formAccessKey` (Web3Forms; public by design) and `trekRelease`.
- **Links:** write them root-relative (`/contact`, `/static/...`). `HtmlBasePlugin` adds the `/Website/` prefix to HTML attributes but not inside `<script>`; there, use the `url` filter.
- **Pages:** one `src/<slug>.njk` per page with `permalink: /<slug>.html`; Pages serves it extensionless. Never create a folder under a page's slug: a `/platform/` folder would shadow `/platform.html`. `cleanUrl` strips `.html` for canonicals and the sitemap.
- **Shell:** `layouts/base.njk` holds the meta tags, the OG tags (with the page's card from `static/img/og/` when one exists), the JSON-LD and GA, plus `_includes/partials/`. JSON-LD: Organization and WebSite on home, SoftwareApplication where `softwareApp` is set, BreadcrumbList on every page in the header menus, and a VideoObject per `videos` entry.
- **Navigation:** menus, footer, social and legal links come from `src/_data/nav.json` (`intro` per menu; `blurb` plus `icon` or `image` per child). From 64rem the header menus open as CSS-only panels; below that, as a drawer.
- **Static files:** `src/static/` publishes to `/static/`, because `/assets` is a page. The build minifies the published CSS (`tools/minify-css.mjs`); the source keeps its comments.
- **Filters** (`eleventy.config.js`): `cleanUrl`, `absoluteUrl`, `lastmod` (git date for the sitemap; CI checks out full history), `ogImageFor`, `breadcrumbs`, `pageIndex` (the 404 page's index).

### Front matter

| Key | Use |
|---|---|
| `layout`, `title`, `description`, `permalink` | Required. `layout: layouts/base.njk` |
| `pageClass` | `page--spacious` on every page-system page. `page--no-pause` hides the pause buttons (`/ai`) |
| `cta` | Closing band text: `{ heading, text, button, url, second: { button, url } }`. Background: `streams: true` (the `/compliance` hero streams), `mesh` (`/telemetry`), `data` (`/reporting`); `ribbon: true` (`/ai`, with a pause button) or `ribbon: wave` (`/security`, needs `wave: true`); `grid: true` (`/pricing`: the navy run hero's grid and sweep, with a pause button). Details are in `partials/cta-band.njk` |
| `canonicalPath`, `ogImage` | Override the canonical URL or the share card |
| `sitemap: false` | Keeps the page out of the sitemap and the 404 index |
| `noindex: true` | Adds `robots` noindex in production (`/design-system`, `/contact-thanks`, the 404 page) |
| `softwareApp: true` | Adds SoftwareApplication JSON-LD (`/platform`) |
| `videos: ["<key>"]` | Adds one VideoObject per video the page plays, from `_data/videoData.json` |
| Script flags | Load a script; see below |

### Scripts

`menu.js` loads on every page. The others load only when the page sets their front-matter flag. Each file's header comment documents its markup contract.

| Script | Flag | Pages | Does |
|---|---|---|---|
| `menu.js` | — | all | Drawer, menu bar, footer art (telemetry trace, animated alpha logo), stat count-up, `data-play-once`, `data-loop` |
| `rail.js` | `rail` | home, `/about`, `/industry`, `/defense`, `/municipality`, `/oilandgas`, `/ghg`, `/industrial-hygiene`, `/remediation`, `/bradenhead`, `/pipeline-integrity`, `/stormwater`, `/pha`, `/assets`, `/platform`, `/forms`, `/telemetry`, `/reporting`, `/workflows`, `/security`, `/trek`, `/design-system` | Card rails: arrows, keys, drag, slide tabs (`data-rail-to`), auto-advance that holds on hover or focus (`data-rail-auto`, per-slide `data-rail-hold`) |
| `flow.js` | `flow` | home | The product film; all its timing is in the markup |
| `tour.js` | `tour` | `/assets`, `/trek` | Chapter list that jumps the tour video |
| `survey.js` | `survey` | `/ldar` | Canvas survey diagram with a pause button |
| `hstack.js` | `hstack` | `/forms` | Horizontal stack; arrows, slivers and arrow keys bring a panel forward |
| `compare.js` | `compare` | `/pricing` | Marks the capability group in view in the comparison's side menu |
| `burst.js` | `burst` | `/compliance` | Ray fan from the source asset to its destinations |
| `beacon.js` | `beacon` | `/contact` | Magnetic orbit dots in the hero: they lean toward the cursor, warm to amber and link to it |
| `wave.js` | `wave` | `/security` | Twisting line-ribbon wave with pulsing dots, in the hero and the closing band |

Shared behaviors in `menu.js`:
- **`data-play-once`:** adds `.is-armed`, then `.is-in` when the element scrolls into view. The component's CSS defines both states.
- **`data-loop`:** adds a pause button and toggles `.is-paused` / `.is-offscreen`, and the CSS pauses on both. WCAG 2.2.2 requires it on any motion longer than 5 s.
- **Stat count-up:** `.stat` figures of 10 or more count up once. A figure may have `$` or `+` before it and `%`, `+`, `k` or `x` after it. Prices and `data-count="off"` stay static. `data-count="decimal"` also counts decimal figures of any size and keeps their decimal places. `data-count="any"` counts whole figures under 10; `data-count-ms` and `data-count-delay` slow and stagger a count.
- Without JS, or with reduced motion, everything shows finished and still.

### Features

- **Contact form:** posts to Web3Forms, which emails the access key's inbox and redirects to `/contact-thanks` (the free plan only allows redirects to the same domain). Each field's `name` becomes its label in the email; `email` is required and becomes the reply-to. The `botcheck` honeypot is the spam control. `formAction: ""` disables the form.
- **No redirects:** a moved or removed URL returns 404, and the 404 page suggests the closest pages. The old meta-refresh setup (`_data/redirects.json`, `redirects.njk`) is in git history.
- **404 page** (`src/404.njk`): its inline script uses the `pageIndex` filter to forward near misses (case, trailing slash, `.htm`, dashes or underscores). Otherwise it suggests the three closest pages, and those suggestions work without JS.
- **Team roster and quotes:** `/about`'s team grid and quote rail read `_data/team.js`. Entries marked `placeholder: true` show only in preview builds, and a section with no real entries is left out of production.
- **Trek downloads:** the zips are on the GitHub Release `trek-v4.0.2.0` because they exceed git's 100 MB limit. For a new version, publish a release and update `site.trekRelease`.
- **Hidden pages** (not in nav): `/design-system`, the visual reference, is noindex and out of the sitemap. `/ldar-rule-map` is in the sitemap and linked from the `/ldar` stat row; recheck every rule status whenever you change its date.
- **Kept in step by hand:** the tier cards (`partials/price-cards.njk`, shared by home and `/pricing`), the SoftwareApplication offers in `base.njk`, and the rest of `/pricing` (every figure and line, with the comparison rows in `_data/pricingCompare.json`).

## Design rules

### Page systems

Every main page follows one of three systems, built from shared components in `main.css` and shown on `/design-system`. All three share these rules:
- `pageClass: page--spacious` and headline-run section heads, no eyebrows.
- White sections, with at most one light gray band.
- No hero buttons: the call to action is in the header and the closing band.
- The page ends with `partials/cta-band.njk`, with its own `cta.heading` and `cta.text`, except `/contact`, where the form is the call to action, and `/about`, which ends on its clients section. Every page outside the systems does too, except the 404, `/contact-thanks` and `/design-system`.

A new page takes the system of its menu group.

| System | Pages | Hero | Typical components |
|---|---|---|---|
| Home | home, `/industry`, the four industry pages, `/pricing`, `/contact`, `/about` | Navy, with a two-voice `.hero-statement`: `.hero--engine` on home with the `.flow` film under it, `.hero--navy` elsewhere. `/contact` and `/about` are the exceptions: on `/contact` a white `.hero--light.hero--beacon`, a headline run beside an animated drawing; on `/about` a white `.hero--light.hero--team`, a centered headline run over a mosaic of team photos | `.rail--plain`, `.approach`, `.statement-panel`, `.rail--quotes`, `.price-cards`, proof band, `.feature-runs`, `.stat-row` |
| Program | `/programs`, `/ldar`, `/spcc`, `/ghg`, `/health-safety`, `/industrial-hygiene`, `/remediation`, `/bradenhead`, `/pipeline-integrity`, `/stormwater`, `/moc`, `/pha` | Blue `.hero--poster.hero--product` | `.stat-row`, `.top-cards`, `.bento`, `.feature-runs`, `.promo-cards`, `.story`, FAQ |
| Platform | `/platform` and every page in its menu | White `.hero--light` with a `.hero-screen` (a real screen) or a `.hero-visual` (a drawn card), or one of the variants below | `.feature-runs`, `.capability`, `.tour`, `.hstack`, `.infographic`, `.stat-wave`, `.faq-stack`, `.proof-story`, `.glide`, `.program-grid`, `.registry`, `.burst`, `.intake`, `.spec-sheet`, `.rail--cases`, `.approach` (with `.shot-pan`, `.shot-seq`, `.shot-detect`), `.rail--story`, `.statement`, `.story`, `.logo-strip` |

Platform hero variants. Each class's `main.css` comment describes it.

| Page | Hero | Notes |
|---|---|---|
| `/platform` | `.hero--light.hero--desk` | Real device screens over an animated brand ribbon |
| `/assets` | `.hero--light.hero--stripes` | `.hero-screen--stack` (record screen with six panels cycling over its edges, pause button) over a static band of brand-color stripes |
| `/security` | `.hero--light.hero--wave` | `.hero-visual` over a line-ribbon wave (`wave.js`); the closing band mirrors it (`ribbon: wave`) |
| `/forms` | `.hero--light.hero--brush.hero--film` | |
| `/compliance` | `.hero--light.hero--streams.hero--film` | |
| `/ai` | `.hero--light.hero--parade` | Pause buttons hidden (`page--no-pause`) |
| `/workflows` | `.hero--light.hero--network` | Headline only, centered |
| `/telemetry` | `.hero--night.hero--film` | Dark; headline only |
| `/emissions` | `.hero--night.hero--station` | Dark; `.hud-panels` beside the headline |
| `/trek` | `.hero--night.hero--topo` | Dark; headline only |
| `/reporting` | `.hero--data.hero--film` | Navy; pause button hidden |

On a `.hero--film` page, the next section's `.film` video panel rises into the hero.

### Rules

- **Components:** change a component in `main.css`, never per page, so every page improves together.
- **Rail cards:** every plain card (`.rail-card--plain`) follows home's art cards: one icon height for every icon, and the name and line toward the foot of the card, on rows the whole rail shares, so names and lines start level across cards. The icon tilts when the card is hovered or focused. A card whose topic has a page links to it with the round arrow button (`.rail-card-go`) in a notch cut from the bottom-right corner; a card with no page keeps its whole corner. Never size an icon or place the text per page.
- **Art cards** (home's platform rail, the `/assets` story rail): one card per Platform page, in the Platform menu's order (a page leaves out its own card). Each tile has a drawn background (`.rail-card-media--*`, a style, not a topic) and the page's menu icon in white, loaded with `#thin` for a 1.1-unit line, centered in the space above the name and line. The name and a short line in white sit at the tile's foot; the line is body size, or small in a narrow tile, so it never reaches the icon. The round arrow sits in the corner notch.
- **Section heads:** 60% of the container from 48rem up. Beside an image or the FAQ cards (`.split`, `.capability`, `.faq-split`), they fill their column.
- **Tokens:** `src/static/css/tokens.css` holds every color, font, size and spacing value, with contrast notes. `main.css` uses only tokens; if the scale lacks a value, add a token.
- **Color:**
  - Page and surfaces: a white page, light gray alternate sections (`--color-section-alt`) and ice panels (`--color-surface`).
  - Navy (`--color-dark`) for the header, dark bands and the footer. Brand blue (`--color-brand`) as a surface with a drafting grid on Program heroes. Steel blue (`--color-brand-muted`) for the closing band.
  - Small blue text: `--color-accent-text`.
  - Amber (`--color-amber`) is the action color on blue and the accent on navy, never text on white. Big numbers on blue use `--color-amber-light`. Focus rings on navy are amber.
  - Icons and spectrum stat figures: filled with the spectrum gradients (`--spectrum-1` to `-4`, amber-dark through brand blue to navy), stepping along a row by position. Draw an icon as a mask from `--icon`, never an `<img>` with a color filter. Icons on navy art-card panels stay white.
- **Font:** Inter is the only font, self-hosted (`static/fonts/`, with `@font-face` in `tokens.css`).
- **Videos:**
  - Markup: `<video autoplay muted loop playsinline controls poster="…" width="1280" height="720">`. Keep `controls`, and never use `preload="none"`.
  - Wrap each video, alone, in `<div class="media media--video">` inside the `.container`, and size every one with `--video-width`, never per video.
  - Exceptions: a `.tour` video fills its stage, a `.film` video fills its gray panel, the `/ai` anomaly card's video fills its card, and `flow.js` drives the home film's chart clip.
  - Import every video with `import-media.mjs`.

## Voice and tone

Applies to all new or rewritten copy: page text, headings, buttons, `nav.json`, titles, descriptions and alt text. For examples, read `index.njk`, `platform.njk`, `spcc.njk` and `about.njk`.

**Reader:** operations, maintenance and EHS/compliance leads at oil & gas operators, municipalities and utilities, defense installations and infrastructure owners. They know their regulations, so don't explain the basics.

**Voice:** an operator who has been through an audit: confident, plain, specific, a little dry. Not a software marketer.
- Name the real thing (berm, wellhead, work order, PE stamp, 40 CFR 98 subpart W, PHMSA, NPDES, DoDI 4151.22), not "solutions" or "seamless".
- Short declarative sentences; fragments are fine ("One data model. Full audit trail."). State the reader's problem first, then what Assetas does.
- Back every claim with a sourced number, a named regulation or a named client.
- No hype words (best-in-class, cutting-edge, revolutionary, unlock, empower, leverage, game-changer) and no exclamation marks.
- Use "you/your" for the reader and "we" for Assetas. Call customers "clients".
- AI is a tool that works on the record: say what each model does and what data it reads.
- Reuse these lines rather than inventing slogans:
  - *Where X meets Y*
  - one record / one data model / one source of truth
  - capture once, report from the same record
  - from the field to the filing
  - audit-ready by default, not rebuilt when the auditor calls
  - offline, timestamped, geotagged field capture

| Element | Pattern |
|---|---|
| H1 | "Where X meets Y." (X operational, Y accountability, both concrete), or a two-voice headline run |
| Headline run (H1, H2, section heads) | A bold sentence-case statement ending in a period, then its explanation in the softer voice (`<span>`, or `<em>` in the hero statement). It replaces a separate eyebrow and lead |
| H3, card title | Sentence-case noun phrase, no period |
| Explanation / lead | 1–2 sentences, ≤ ~35 words: what it does and for whom |
| Card text | 1–2 sentences, ≤ ~30 words |
| Buttons | Sentence case. Main: "Book a demo" → `/contact`. Second: "See the platform" or a specific "See how it works". End links to documents or other sites with ↗ |
| Links | Say where they go ("Explore oil & gas"). Give any "Learn more" you keep a `visually-hidden` suffix naming its target |
| Title | "<What it is> \| Assetas", under 60 characters, naming the page's search query |
| Description | 120–160 characters naming the record types or regulations; no call to action |
| Alt text | What the image shows in its operational context; no "image of". Decorative images get `alt=""` |

**Mechanics:**
- American English and the Oxford comma.
- A spaced em dash ( — ) for asides.
- "&" in titles, nav labels and headings; "and" in sentences.
- Numerals for stats.
- Write regulations and agencies the way they write themselves (EPA, PHMSA, SPCC, LDAR, Title V, OOOOb), and don't expand acronyms the sector uses daily.
- Capitalize product and module names: Assetas, Trek, Assets, Smart Forms & Tasks, Workflow Automation, Compliance & Emissions.

**Never invent** customers, stats, quotes, certifications or regulatory claims. Put a placeholder in the page and tell the user.

**Copy changes are their own task.** Don't reword existing copy while you're doing something else.

## Hosting

**GitHub Pages:** the free plan needs a public repo.
- **Size baseline:** on Dec 4, 2026, the built site was about 47 MB (videos 27 MB) and the repo about 64 MB. Measure with the `github-pages-usage` skill.
- **Hard limits:** site ≤ 1 GB; repo under 1 GB; git rejects files over 100 MB, so large downloads go on a GitHub Release; a deploy fails after 10 minutes.
- **Soft limits:** 100 GB of bandwidth a month, mostly videos, so compress them. GitHub doesn't report bandwidth; watch GA4.
- **No server features:** no redirects, custom headers, access control or server code.
- **Policy:** a marketing site only; no e-commerce and no collecting passwords or payments.

**Deploy:** every push to `main` builds with `SITE_ENV: production` (set on the `build` job in `deploy.yml`), runs `check` against `localhost:8080/`, and uploads `_site`. The check step's `eleventy --serve` rebuilds `_site`, and that rebuild is what gets uploaded. PRs get the same build and check but never deploy.

**Domain:** `www.assetas.com` is set in Settings → Pages; an Actions deploy needs no `CNAME` file. Enforce HTTPS is on, and the certificate covers `www.assetas.com` and `assetas.com`. `assetas.com` and `http://` forward to `https://www.assetas.com`.

**DNS at GoDaddy:**
- `www` is a CNAME to `assetas.github.io`.
- The apex `@` has the four GitHub Pages A records (185.199.108–111.153) and four AAAA records (2606:50c0:8000–8003::153).
- **Email is Microsoft 365. Leave MX, SPF, DKIM, autodiscover and the other TXT records alone**, including `google-site-verification` (Search Console).
