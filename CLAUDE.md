# CLAUDE.md

The www.assetas.com marketing site: Eleventy v3 + Nunjucks, deployed to GitHub Pages from the public repo `Assetas/Website`. Live since Dec 4, 2026; `assetas.github.io/Website/` forwards there.

- **Open items** (end of file): read before starting. Remove what you finish and add what you leave unresolved.
- **Component details live in code comments**: the template, the script's header comment, or the `main.css` rule. Read them before you change a component, and update them when you do. This file only names components.
- **Git history is the change log.** Keep dates and "by request" notes out of this file, except under Open items and Decided.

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
node tools/import-media.mjs <src> <dest> [--width 1600] [--quality 80] [--sharpen] [--audio]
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
- **Static files:** `src/static/` publishes to `/static/`, because `/assets` is a page.
- **Filters** (`eleventy.config.js`): `cleanUrl`, `absoluteUrl`, `lastmod` (git date for the sitemap; CI checks out full history), `ogImageFor`, `breadcrumbs`, `pageIndex` (the 404 page's index).

### Front matter

| Key | Use |
|---|---|
| `layout`, `title`, `description`, `permalink` | Required. `layout: layouts/base.njk` |
| `pageClass` | `page--spacious` on every page-system page. `page--no-pause` hides the pause buttons (`/ai`) |
| `cta` | Closing band text: `{ heading, text, button, url, second: { button, url } }`. Background: `streams: true` (the `/compliance` hero streams), `mesh` (`/telemetry`), `data` (`/reporting`); `ribbon: true` (`/ai`, with a pause button). Details are in `partials/cta-band.njk` |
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
| `menu.js` | — | all | Drawer, menu bar, footer art, stat count-up, `data-play-once`, `data-loop` |
| `rail.js` | `rail` | home, `/industry`, `/defense`, `/municipality`, `/assets`, `/platform`, `/forms`, `/telemetry`, `/reporting`, `/workflows`, `/design-system` | Card rails: arrows, keys, drag, slide tabs (`data-rail-to`), auto-advance that holds on hover or focus (`data-rail-auto`) |
| `flow.js` | `flow` | home | The product film; all its timing is in the markup |
| `tour.js` | `tour` | `/assets`, `/trek` | Chapter list that jumps the tour video |
| `survey.js` | `survey` | `/ldar` | Canvas survey diagram with a pause button |
| `hstack.js` | `hstack` | `/forms` | Horizontal stack; arrows, slivers and arrow keys bring a panel forward |
| `compare.js` | `compare` | `/pricing` | Compare-table marks and row highlight |
| `burst.js` | `burst` | `/compliance` | Ray fan from the source asset to its destinations |

Shared behaviors in `menu.js`:
- **`data-play-once`:** adds `.is-armed`, then `.is-in` when the element scrolls into view. The component's CSS defines both states.
- **`data-loop`:** adds a pause button and toggles `.is-paused` / `.is-offscreen`, and the CSS pauses on both. WCAG 2.2.2 requires it on any motion longer than 5 s.
- **Stat count-up:** `.stat` figures of 10 or more count up once. A figure may have `$` or `+` before it and `%`, `+`, `k` or `x` after it. Prices and `data-count="off"` stay static. `data-count="decimal"` also counts decimal figures of any size and keeps their decimal places.
- Without JS, or with reduced motion, everything shows finished and still.

### Features

- **Contact form:** posts to Web3Forms, which emails the access key's inbox and redirects to `/contact-thanks` (the free plan only allows redirects to the same domain). Each field's `name` becomes its label in the email; `email` is required and becomes the reply-to. The `botcheck` honeypot is the spam control. `formAction: ""` disables the form.
- **No redirects:** a moved or removed URL returns 404, and the 404 page suggests the closest pages. The old meta-refresh setup (`_data/redirects.json`, `redirects.njk`) is in git history.
- **404 page** (`src/404.njk`): its inline script uses the `pageIndex` filter to forward near misses (case, trailing slash, `.htm`, dashes or underscores). Otherwise it suggests the three closest pages, and those suggestions work without JS.
- **Trek downloads:** the zips are on the GitHub Release `trek-v4.0.2.0` because they exceed git's 100 MB limit. For a new version, publish a release and update `site.trekRelease`.
- **Hidden pages** (not in nav): `/design-system`, the visual reference, is noindex and out of the sitemap. `/ldar-rule-map` is in the sitemap and linked from the `/ldar` stat row; recheck every rule status whenever you change its date.
- **Kept in step by hand:** the home pricing teaser, the SoftwareApplication offers in `base.njk`, and `/pricing` (every figure and line).

## Design rules

### Page systems

Every main page follows one of three systems, built from shared components in `main.css` and shown on `/design-system`. All three share these rules:
- `pageClass: page--spacious` and headline-run section heads, no eyebrows.
- White sections, with at most one light gray band.
- No hero buttons: the call to action is in the header and the closing band.
- The page ends with `partials/cta-band.njk`, with its own `cta.heading` and `cta.text`. Every page outside the systems does too, except the 404, `/contact-thanks` and `/design-system`.

A new page takes the system of its menu group.

| System | Pages | Hero | Typical components |
|---|---|---|---|
| Home | home, `/industry`, the four industry pages, `/pricing`, `/contact` | Navy, with a two-voice `.hero-statement`: `.hero--engine` on home with the `.flow` film under it, `.hero--navy` elsewhere | `.rail--plain`, `.approach`, `.statement-panel`, `.rail--quotes`, `.price-cards`, proof band, `.feature-runs`, `.stat-row` |
| Program | `/programs`, `/ldar`, `/spcc` | Blue `.hero--poster.hero--product` | `.stat-row`, `.top-cards`, `.bento`, `.feature-runs`, `.story`, FAQ |
| Platform | `/platform` and every page in its menu | White `.hero--light` with a `.hero-screen` (a real screen) or a `.hero-visual` (a drawn card), or one of the variants below | `.feature-runs`, `.capability`, `.tour`, `.hstack`, `.infographic`, `.stat-wave`, `.faq-stack`, `.proof-story`, `.glide`, `.program-grid`, `.registry`, `.burst`, `.intake`, `.spec-sheet`, `.rail--cases`, `.approach` (with `.shot-pan`, `.shot-seq`, `.shot-detect`), `.rail--story`, `.statement`, `.story`, `.logo-strip` |

Platform hero variants. Each class's `main.css` comment describes it.

| Page | Hero | Notes |
|---|---|---|
| `/platform` | `.hero--light.hero--desk` | Real device screens over an animated brand ribbon |
| `/assets`, `/security` | `.hero--light` | `.hero-screen` on `/assets`, `.hero-visual` on `/security` |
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
- **Section heads:** 60% of the container from 48rem up. Beside an image or the FAQ cards (`.split`, `.capability`, `.faq-split`), they fill their column.
- **Tokens:** `src/static/css/tokens.css` holds every color, font, size and spacing value, with contrast notes. `main.css` uses only tokens; if the scale lacks a value, add a token.
- **Color:**
  - Page and surfaces: a white page, light gray alternate sections (`--color-section-alt`) and ice panels (`--color-surface`).
  - Navy (`--color-dark`) for the header, dark bands and the footer. Brand blue (`--color-brand`) as a surface with a drafting grid on Program heroes. Steel blue (`--color-brand-muted`) for the closing band.
  - Small blue text: `--color-accent-text`.
  - Amber (`--color-amber`) is the action color on blue and the accent on navy, never text on white. Big numbers on blue use `--color-amber-light`. Focus rings on navy are amber.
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
- Capitalize product and module names: Assetas, Trek, Unified Asset Intelligence, Smart Forms & Tasks, Workflow Automation, Compliance & Emissions.

**Never invent** customers, stats, quotes, certifications or regulatory claims. Put a placeholder in the page and add it to Open items.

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

## Open items

**Waiting on assets or input:**
- `/ldar`: real screenshots for the five bento mocks (follow-up chain, Delay of Repair, hierarchy roll-up, emissions, export) and the hero record card (`hero-leak-record.webp`, sample data). Nothing on the page marks them as placeholders.
- `/ai`:
  - Real product screens for the six hero parade cards, which now show drawn cards with sample data. Start with frames of the anomaly recording (`video/anomaly-expected-value.mp4`) and the sentiment screen (`img/ai/sentiment-text-analysis.webp`).
  - Object recognition card: the photo stamp's date and time (2026-07-18 18:42) is a placeholder. Replace it with the photo's real capture time; the GPS position is real.
  - Sentiment card: its Reads line says inspection and work order notes, but the screen shows a survey response. Align one with the other.
  - AI Assistant card: the follow-up question has the app's typo ("What data is need…"), and the animation types it the same way. Decide whether to re-capture.
- `/workflows`: real screens for the three `.rail--cases` cards (`img/workflows/case-*.webp`, now drawn with sample data).
- `/telemetry`: the hero has no visual. The drawn tag card is saved in `partials/telemetry-tags-card.njk`; a real tag or anomaly screen could go there instead.
- `/compliance`: real screens for an `.hstack` after the authorities section (register, a permit and its conditions, requirements on an asset record, evidence, a submission). Also a compliance client story with sourced figures and a photo, for a `.proof-story` before the module rail.
- Destinations that point to `/contact` for now:
  - Documents for "Download brief" (`/defense`) and "Read the full story" (`/oilandgas`).
  - A target for "Talk to our engineer" (`/ai`, `/reporting`, `/spcc`, `/telemetry`).
- `/assets` build spec items waiting on product facts: an asset-class coverage table, the offline spec, an architecture, integrations and security page, import limits and a template, a reference data library, and a position on each standard.
- Client quotes for home's Act and Report chapters.
- `/privacy`:
  - Needs legal review. It is dated July 24, 2017; keep its wording until the review. The review should also cover GA4, which runs with no consent banner.
  - Its "Manage your GDPR Data Subject Rights" link returns 404 and needs the current form URL.
- After go-live:
  - Until Dec 18, 2026, watch Search Console → Indexing → Pages for 404s. `/platform/about`, `/inquiry-services-page` and old `/_files/…` links are expected.
  - Keep the old host until about Jan 3, 2027, and confirm nothing depends on it before cancelling.
  - Raise the GoDaddy TTLs (30 minutes now).
- Preview analytics: create a separate GA4 property if preview data is wanted.

**Backlog:**
- **Spacing:** move the `page--spacious` values into the base `.section`, `.section--dark`, `.cta-band`, hero and `.section-head` rules, then drop the class. `/about`, the legal pages, `/trek-app-downloads` and `/ldar-rule-map` still use the base rhythm.
- **Tokens:** replace the raw spacing values and font sizes left in `main.css`.
- **Performance** (target 95+ in every Lighthouse category):
  - 2x captures of the three `/platform` desk hero screens. Import them with `--quality 95` and no sharpening.
  - `srcset` (`@11ty/eleventy-img`), with a real `sizes` per component.
  - The closed menu panels still load their images (about 95 KB): `visibility` hides them, and `loading="lazy"` ignores that.
  - Home's film loads its 13 screens (about 900 KB) up front.
- **Accessibility:** captions or transcripts for any narrated video.
- **Closing bands:** confirm `/contact`'s band.
- **Sunrise:** `partials/sunrise.njk` with `.statement--fan` is on `/assets`, saved to reuse elsewhere.
- **SEO:** rerun `review-seo` against the live site. "See Compliance & Emissions" links to `/compliance` keep the module name.
- **Asset operations page:** recreate it under the root (book value, depreciation, runtime, condition). It was removed from `/assets/operations` on Dec 4, 2026; recover it from git history. Then point the `/assets` "Asset association" card at it, and confirm runtime-vs-book-value reporting and any depreciation methods besides declining balance.
- **Pricing links:** add contextual links to `/pricing` beyond the header, footer and home teaser.

**Decided (don't reopen without asking):**
- Industry, Programs and Platform stay the menu groups. `/oilandgas`, `/ldar` and `/spcc` stay separate pages. Pricing has no FAQ. Security stays under Platform.
- Every claim, figure, client credit, piece of demo data and regulatory statement on the site as of Dec 4, 2026 is confirmed.
- The images supplied for the site were created by Assetas; the `/forms` pump jack photo is a licensed iStock image. Don't flag their source or license.
- By request:
  - No pause buttons on `/ai` (`page--no-pause`) or the `/reporting` hero. This falls short of WCAG 2.2.2; the comments in `main.css` say so.
  - No closing band on `/platform`: it ends on the client-stats band, and its `cta` front matter is unused.
  - Dark heroes on `/telemetry`, `/emissions` and `/trek`.
