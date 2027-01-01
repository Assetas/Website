# CLAUDE.md

The www.assetas.com marketing site: Eleventy v3 and Nunjucks, on GitHub Pages from the public repo `Assetas/Website`.

Read the matching rule file before you start. Both load on their own when you open a page or its data, but not when you draft copy in chat or edit from the shell.

| Rule file | Covers |
|---|---|
| `.claude/rules/voice.md` | Every word a visitor or search engine reads: voice, proof, and the pattern for each piece of copy |
| `.claude/rules/design.md` | Page systems, components, motion, images, and video |

## How to work here

- **Commit only when the user asks.** A push to `main` deploys the live site, so leave finished work uncommitted for review. When asked, commit straight to `main`, with no branch or PR.
- **Other people and sessions edit this checkout.** `git pull --rebase` before you start and before you push, stage only your own files (never `git add -A`), and never force-push.
- **The repo is public:** never commit drafts, internal notes, or secrets.
- **Code comments are the docs.** Pages, components, scripts, and tools are each documented in a comment: in the template, the `main.css` rule, or the script's header. Read it before a change and update it in the same change.
- **This file and the rule files hold only what spans files.** Git history is the change log, and open items are tracked outside the repo, so tell the user what you leave unresolved.

## Commands

Node 20+. Options are in each tool's header comment.

```bash
npm run dev                          # http://localhost:8080/Website/
npm run build                        # preview: /Website/ prefix, noindex, no analytics
SITE_ENV=production npm run build    # what CI deploys: root URLs, indexable, GA4 and LinkedIn tags
npm run clean                        # delete _site/
npm run check                        # broken links and assets, pages wider than 390 px, the 404 page
node tools/audit.mjs                 # titles, descriptions, headings, alt text, external links
node tools/digitize.mjs <src> <dest>       # turn a photo into the half photo, half drawing pictures
node tools/import-media.mjs <src> <dest>   # import every image and video with this; needs ffmpeg
node tools/strip-metadata.mjs               # remove hidden information from images added any other way
```

- `check` is the only gate: there are no unit tests, and a failure in CI blocks the deploy.
- `check` and `audit` need a running server, on port 8080 by default. The `site` server in `.claude/launch.json` uses 8090, so add `--base http://localhost:8090/Website/`.
- Change nothing under `src/` while `check` runs: the dev server recopies the static files, so good links return 404 for a moment.
- Both crawl the sitemap. Check `/design-system`, `/contact-thanks`, and `/trek-app-downloads` by hand.
- A build never deletes old output. After you remove or rename a page or file, run `clean` and rebuild, or `check` still finds the old one and passes.

### When you change one thing, change the other

| Change | Also |
|---|---|
| A page's H1 | Build, run `node tools/og-images.mjs <slug>`, and commit the share card |
| A price or tier feature | `partials/price-cards.njk`, the offers in `base.njk`, `_data/pricingCompare.json`, and the text of `/pricing` |
| A Platform page added, renamed, or moved in the menu | The card rails on `/assets` and `/platform`, which follow the menu's order. Home's rail is a chosen set in its own order, so carry over only renames |
| A captioned video added or re-cut | Its entry in `_data/videoData.json`, and `videos` in the page's front matter |
| `/ldar-rule-map`: a row or the as-of date | Recheck every rule's status, update the date on `/ldar`, build, and run `node tools/rule-map-pdf.mjs` |
| `/spcc-rule-map`: a step, a clock, or the as-of date | Update the date on `/spcc`, build, and run `node tools/spcc-rule-map-pdf.mjs` |
| Any other Resources guide, or a case study with a PDF (`/asset-data-quality-case-study`, `/laramie-energy-case-study`) | Build, run `node tools/resource-pdf.mjs <slug>`, set the page count in its `resource.format`, and commit the PDF |
| A register's data file (`_data/part98Inputs.json`, `emissionsInventory.json`, `pipelineRegister.json`) | Run `node tools/resource-xlsx.mjs <name>`, then the PDF as above |
| A Resources guide added or renamed | Its `nav.json` entry, its `resource.question`, and a tile scene in `tools/library-art.mjs` (run it with the slug); the `/resources` tiles follow the menu |
| A client quote or figure | Every page that uses it, its `*-case-study` page included: one quote, one wording |
| A Trek version | Publish a `trek-v*` GitHub Release, then update `trekRelease` in `_data/site.js` |

## Architecture

- **Pages:** one `src/<slug>.njk` each, with `permalink: /<slug>.html`, served without the extension. Never create a folder named after a page: `/platform/` would shadow `/platform.html`.
- **No redirects:** a moved or removed URL returns 404, and `src/404.njk` forwards near misses and the old addresses in `_data/moved.json`, and suggests pages for the rest. Keep URLs stable.
- **Links:** write them root-relative (`/contact`, `/static/...`). The build adds the preview's `/Website/` prefix to HTML attributes but not inside `<script>`; there, use the `url` filter.
- **Static files:** `src/static/` publishes to `/static/`, because `/assets` is a page.
- **Navigation:** `src/_data/nav.json` feeds the menus, footer, breadcrumbs, share cards, and 404 page. A page under a menu page (`/asset-record` under Assets) goes in that item's `pages`: it gets the breadcrumb and share card, and the menus leave it out.
- **Front matter:** every page sets `layout: layouts/base.njk`, `title`, `description`, and `permalink`. `cta` fills the closing band (`partials/cta-band.njk`). `sitemap: false` also drops the page from the 404 page's suggestions. `base.njk` shows the other keys.
- **Stylesheet:** edit `main.css` only. The build cuts each page its own `page-<name>.css` from it (`tools/page-css.mjs`), keeping rules whose class names appear in the page or in any script, so write class names whole in scripts, never built from parts.
- **Scripts:** `static/js/<name>.js` loads only on pages with that script's front matter key, through a line in `base.njk`. `menu.js` loads everywhere and holds the shared behaviors. Write plain paths: the build adds a version tag to every stylesheet and script link (`eleventy.config.js`).
- **Trackers:** only `static/js/consent.js` loads them, after consent where required. List any new one there and on `/privacy`.
- **Contact form:** posts to Web3Forms, whose key in `site.js` is public by design. Each field's `name` is its label in the email. Keep `email` (the visitor's address), `replyto` (sends replies to sales@), `botcheck` (the spam control), and the `?topic=` on the `/contact-thanks` redirect (LinkedIn counts demo requests by it).
- **Resources guides:** the page is the full guide, and `partials/resource-get.njk` documents its `resource` front matter. The PDF is the page printed, so write nothing for screen only that a reader would miss on paper. The two rule maps are the exception: their own tools draw a separate PDF from the page's data. Every guide and download carries the disclaimer: for information only, not advice.

## Hosting

- **GitHub Pages, free plan:** a public repo and a marketing site only. No e-commerce, passwords, payments, custom headers, access control, or server code.
- **Limits:** site and repo 1 GB each, 100 MB per file in git (larger downloads go on a GitHub Release), 10 minutes per deploy, 100 GB of bandwidth a month. Videos use most of the bandwidth. The `github-pages-usage` skill measures the rest.
- **Deploy** (`.github/workflows/deploy.yml`): only GitHub-owned Actions can run. Pages settings hold the custom domain, so there is no `CNAME` file.
- **Protected tags:** `v1-replica` (old-site fallback), `v1-beta` (Blueprint beta), and `trek-v*`.
- **DNS (GoDaddy):** `www` is a CNAME to `assetas.github.io`, and the apex points at GitHub Pages. Email is Microsoft 365, so leave the MX and TXT records (SPF, DKIM, `google-site-verification`) and autodiscover alone.
