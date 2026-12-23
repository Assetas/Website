# CLAUDE.md

The www.assetas.com marketing site: Eleventy v3 and Nunjucks, on GitHub Pages from the public repo `Assetas/Website`.

## How to work here

- **Commit only when the user asks.** A push to `main` deploys the live site, so leave finished work uncommitted for review. When asked, commit straight to `main`, with no branch or PR.
- **Other people and sessions edit this checkout.** `git pull --rebase` before you start and before you push, stage only your own files (never `git add -A`), and never force-push.
- **Code comments are the docs.** Pages, components, scripts and tools are each documented in a comment: in the template, the `main.css` rule or the script's header. Read it before a change and update it in the same change.
- **This file holds only rules that span files.** Git history is the change log, and open items are tracked outside the repo, so tell the user what you leave unresolved.
- **The repo is public:** never commit drafts, internal notes or secrets.

## Commands

Node 20+. Options are in each tool's header comment.

```bash
npm run dev                          # http://localhost:8080/Website/
npm run build                        # preview: /Website/ prefix, noindex, no analytics
SITE_ENV=production npm run build    # what CI deploys: root URLs, indexable, GA4 and LinkedIn tags
npm run check                        # broken links and assets, pages wider than 390 px, the 404 page
node tools/audit.mjs                 # titles, descriptions, headings, alt text, external links
node tools/import-media.mjs <src> <dest>   # import every image and video with this; needs ffmpeg
```

- `check` is the only gate: there are no unit tests, and a failure in CI blocks the deploy.
- `check` and `audit` need a running server, on port 8080 by default. The `site` server in `.claude/launch.json` uses 8090, so add `--base http://localhost:8090/Website/`.
- Both crawl the sitemap. Check `/design-system`, `/contact-thanks` and `/trek-app-downloads` by hand.

### When you change one thing, change the other

| Change | Also |
|---|---|
| A page's H1 | Build, run `node tools/og-images.mjs <slug>`, and commit the share card |
| A price or tier feature | `partials/price-cards.njk`, the offers in `base.njk`, `_data/pricingCompare.json`, and the text of `/pricing` |
| A Platform page added, renamed or moved in the menu | The card rails on home, `/assets` and `/platform`, which follow the menu's order |
| `/ldar-rule-map`: a row or the as-of date | Recheck every rule's status, update the date on `/ldar`, build, and run `node tools/rule-map-pdf.mjs` |
| `/spcc-rule-map`: a step, a clock or the as-of date | Update the date on `/spcc`, build, and run `node tools/spcc-rule-map-pdf.mjs` |
| Any other Resources guide | Build, run `node tools/resource-pdf.mjs <slug>`, set the page count in its `resource.format`, and commit the PDF |
| A register's data file (`_data/part98Inputs.json`, `emissionsInventory.json`, `pipelineRegister.json`) | Run `node tools/resource-xlsx.mjs <name>`, then the PDF as above |
| A Resources guide added or renamed | Its `nav.json` entry; the `/resources` cards follow the menu |
| A client quote or figure | Every page that uses it, its `*-case-study` page included: one quote, one wording |
| A Trek version | Publish a `trek-v*` GitHub Release, then update `trekRelease` in `_data/site.js` |

## Architecture

- **Pages:** one `src/<slug>.njk` each, with `permalink: /<slug>.html`, served without the extension. Never create a folder named after a page: `/platform/` would shadow `/platform.html`.
- **Links:** write them root-relative (`/contact`, `/static/...`). The build adds the preview's `/Website/` prefix to HTML attributes but not inside `<script>`; there, use the `url` filter.
- **Static files:** `src/static/` publishes to `/static/`, because `/assets` is a page.
- **Navigation:** `src/_data/nav.json` feeds the menus, footer, breadcrumbs, share cards and 404 page.
- **Front matter:** every page sets `layout: layouts/base.njk`, `title`, `description` and `permalink`. `cta` fills the closing band (`partials/cta-band.njk`). `sitemap: false` also drops the page from the 404 page's suggestions. `base.njk` shows the other keys.
- **Scripts:** `static/js/<name>.js` loads only on pages with `<name>: true`, through a line in `base.njk`. `menu.js` loads everywhere and holds the shared behaviors.

### Features

- **Motion:** `data-play-once` plays an element when it scrolls into view. `data-loop` adds a pause button; use it on any motion longer than 5 s (WCAG 2.2.2), and never hide the button while something moves. Without JS or with reduced motion, everything shows finished and still.
- **Phone images:** a raster image shown well below its width on phones gets copies at 800w (and 1200w when the original is 1500w or wider), made from the original with sharp at quality 80, and a `srcset` with `sizes` set to how wide it really shows: `(max-width: 47.99rem) <phone width>, <desktop px>`.
- **Snippets:** hero mock-ups full of sample data carry `data-nosnippet`, so search results never quote them; wrap SVG art in a `.nosnippet` div.
- **Trackers:** only `static/js/consent.js` loads them, after consent where required; list any new one there and on `/privacy`.
- **Contact form:** posts to Web3Forms, whose key in `site.js` is public by design. Each field's `name` is its label in the email. Keep `email` (the reply-to), `botcheck` (the spam control), and the `?topic=` on the `/contact-thanks` redirect (LinkedIn counts demo requests by it).
- **No redirects:** a moved or removed URL returns 404, and `src/404.njk` forwards near misses and suggests pages. Keep URLs stable.
- **Pages outside the menus:** `/design-system` is the visual reference (noindex). The `*-case-study` pages take the Home system and are linked from the client stories.
- **Resources:** each guide sets a `resource` block in its front matter (kind, cover, asOf, format, covers, pdf, optional xlsx, landscape, toc, related); `base.njk` turns it into Article markup, plus Dataset when there's an xlsx; `partials/resource-get.njk` documents it. The page is the full guide and its PDF is the page printed (`tools/resource-pdf.mjs`), so write nothing for screen only that the reader would miss on paper. Every guide and download carries the same disclaimer: for information only, not advice, use at your own discretion.

## Design rules

### Page systems

A new page takes the system of its menu group. Start from the model page; `/design-system` shows the components.

| System | Pages | Model | Hero |
|---|---|---|---|
| Home | home, `/industry` and its four pages, `/pricing`, `/contact`, `/about` | home | Navy: `.hero--engine` on home, `.hero--navy` elsewhere. White `.hero--light` on `/contact` and `/about` |
| Program | `/programs`, its menu, and `/ldar-rule-map` | `/ldar` | `.hero--poster.hero--product`: a photo under a navy scrim. `/ghg` washes its photo blue; `/industrial-hygiene` is light gray (`.hero--sign`) |
| Platform | `/platform` and its menu | `/assets` | White `.hero--light` with a real screen or a drawing, plus a per-page variant. Dark `.hero--night` on `/telemetry`, `/emissions` and `/trek`; navy `.hero--data` on `/reporting` |
| Resources | `/resources` and its menu | `/reliability-engineering` | White `.hero--light.hero--resource` with the drawn cover of the guide's PDF (`partials/doc-cover.njk`), then `partials/resource-get.njk`: the download panel and the disclaimer |

In all four:
- `pageClass: page--spacious`. White sections, with at most one light gray band.
- Every hero H1 and section head is a `.headline-run` (see Voice and tone), with no eyebrow or separate lead. Heroes share one type size and have no call-to-action button.
- The page ends with `partials/cta-band.njk` and its own `cta.heading` and `cta.text`, except `/contact` (its form) and `/about` (its game).

### Components

- **Shared styles:** change a component in `main.css`, never per page. Take every color, font, size and spacing value from `tokens.css`, which has contrast notes; if the scale lacks a value, add a token.
- **Plain rail cards** (`.rail-card--plain`): a card whose topic has a page links to it with the round arrow (`.rail-card-go`). `main.css` sets icon height and text rows for the whole rail.
- **Art cards** (the platform rails on home and `/assets`): one per Platform page, leaving out the page's own, with its menu icon in white (`#thin`). Neighbors never share a background.
- **Section heads:** `main.css` sets their width. `.section-head--wide` is for a long run that would wrap into a tall block.
- **Color:** white pages, navy header, dark bands and footer, steel blue closing band. Amber is the action color on navy and blue, never text on white. Small blue text uses `--color-accent-text`.
- **Icons:** draw them as masks from `--icon`, filled by the spectrum gradients that step along a row. Only art cards use an `<img>`.
- **Font:** Inter only, self-hosted.
- **Videos:** `<video autoplay muted loop playsinline controls poster="…" width="1280" height="720">`, alone in a `<div class="media media--video">`, which sets the size. Keep `controls`, and never use `preload="none"`. The `/ai` Assistant cards and home's film have their own frames.

## Voice and tone

For all new or rewritten copy: page text, headings, buttons, `nav.json`, titles, descriptions and alt text. Copy changes are their own task: don't reword existing copy while doing something else. Good examples: `index.njk`, `platform.njk`, `spcc.njk`, `about.njk`.

**Reader:** operations, maintenance and EHS/compliance leads at oil & gas operators, municipalities and utilities, defense installations and infrastructure owners. They know their regulations, so don't explain the basics.

**Voice:** an operator who has been through an audit: confident, plain, specific, a little dry. Not a software marketer.
- Name the real thing (berm, wellhead, work order, PE stamp, 40 CFR 98 subpart W, NPDES, DoDI 4151.22), not "solutions".
- Short declarative sentences; fragments are fine ("One data model. Full audit trail."). State the reader's problem, then what Assetas does.
- "You/your" for the reader, "we" for Assetas, "clients" for customers.
- AI is a tool that works on the record: say what each model does and what data it reads.
- No exclamation marks or hype words: best-in-class, cutting-edge, revolutionary, unlock, empower, leverage, game-changer, seamless, streamline, elevate, easily.
- Reuse these lines before inventing slogans: one record / one data model / one source of truth; capture once, report from the same record; from the field to the filing; audit-ready by default, not rebuilt when the auditor calls; offline, timestamped, geotagged field capture.

**Themes:** operational excellence, regulatory and environmental compliance, a digital workforce (field crews working in Trek, Smart Forms, Tasks, and Workflows instead of paper), and data aligned to assets. Each page speaks to the ones it serves; the footer line carries all four.

**Proof:**
- **Never invent** customers, stats, quotes, certifications or regulatory claims. Put a placeholder in the page and tell the user.
- Back every claim with a sourced number, a named regulation or a named client. A stat that claims an outcome (a percentage, dollars, time saved) needs a `.stat-source` naming its client or document, or it stays off the page.
- A `.stat` holds a figure, never a word.
- Quote clients word for word, shortened only with an ellipsis or [brackets].

| Element | Pattern |
|---|---|
| Headline run | A bold sentence-case statement ending in a period, then its explanation in a softer `<span>`. The strip of rule tags takes the statement alone ("Built on the permits your sites hold."). An FAQ head names who asks ("What security reviewers ask."), never "FAQ" |
| H1 | A headline run. Home and Platform: a plain statement of what the reader gets ("One registry for every asset."), then a span naming the records, work, or rules; never the old "Where X meets Y." Two short statements also work ("Run your assets. Prove your compliance."). Program: two parallel claims ("Every BMP inspected. <span>Every fix closed before the next storm.</span>") |
| Closing band | A "See …" sentence naming what the demo will show ("See a PHA from setup to sign-off."), then one sentence of text |
| Menu intro (`nav.json`) | Sentence-case statement, no period, then one sentence |
| H3, card title | Sentence-case noun phrase, no period |
| Explanation, lead | 1–2 sentences, up to about 35 words: what it does and for whom |
| Card text | 1–2 sentences, up to about 30 words |
| Buttons | Sentence case. Main: "Book a demo" → `/contact?topic=demo#contact`. Second: "See the platform" or a specific "See how it works". Technical pages may use "Talk to an engineer"; `/pricing` uses "Get a quote". Add a label only when none fits |
| Links | Say where they go ("Explore oil & gas"). A "Learn more" needs a `visually-hidden` suffix naming its target. Links to documents or other sites end with ↗ |
| Title | "<What it is> \| Assetas" in Title Case, under 60 characters, naming the page's search query |
| Description | 120–160 characters naming the record types or regulations; no call to action |
| Alt text | What the image shows in its operational context, without "image of". Decorative images get `alt=""` |

**Mechanics:**
- American English, the Oxford comma, and numerals for stats. No em dashes: use a comma, colon, period or parentheses.
- "&" in titles, nav labels and headings; "and" in sentences. No all-caps headings.
- Straight apostrophes ('), curly quotation marks (“ ”).
- Write regulations and agencies the way they write themselves (EPA, PHMSA, SPCC, Title V, OOOOb), with "subpart" lowercase in sentences. Don't expand acronyms the sector uses daily.
- Capitalize Assetas, Trek and Platform page names as `nav.json` writes them (Smart Forms, Applied AI). Features inside a module stay lowercase (anomaly detection, audit trail, repair clock).

## Hosting

- **GitHub Pages, free plan:** a public repo and a marketing site only. No e-commerce, passwords, payments, custom headers, access control or server code.
- **Limits:** site and repo 1 GB each, 100 MB per file in git (larger downloads go on a GitHub Release), 10 minutes per deploy, 100 GB of bandwidth a month. Videos use most of the bandwidth. The `github-pages-usage` skill measures the rest.
- **Deploy** (`.github/workflows/deploy.yml`): only GitHub-owned Actions can run. Pages settings hold the custom domain, so there is no `CNAME` file.
- **Protected tags:** `v1-replica` (old-site fallback), `v1-beta` (Blueprint beta) and `trek-v*`.
- **DNS (GoDaddy):** `www` is a CNAME to `assetas.github.io`, and the apex points at GitHub Pages. Email is Microsoft 365, so leave the MX and TXT records (SPF, DKIM, `google-site-verification`) and autodiscover alone.
