# SEO checklist for the Assetas site

Ordered by impact, the same bands the score uses. Each item says where its facts sit in `report.md` and what a fix looks like on this site. General SEO you already know is left out.

## Impact 5: indexing, and URLs that 404 while they rank

- **Indexing blockers.** "Production pages with noindex" should list only utility pages, and "Sitemap problems" and "Canonical problems" should be empty. A canonical must point to the page itself on `https://www.assetas.com/`, never to another page, the preview, a redirect page or a 404. `robots.txt` must allow everything and name the sitemap.
- **Live URLs this build would 404.** The live sitemap comparison lists URLs that www.assetas.com serves today and this build doesn't. Deploying the build would 404 each one, and whatever it ranks for goes with it. It usually means a page was removed or renamed in work that isn't pushed yet, so make it a decision for the user. Paths are case-sensitive on Pages. If the comparison couldn't run, say so under Not covered.
- **Old URLs that 404.** URLs the site served before it moved to this build return 404 by design (CLAUDE.md, Features: no redirects, and the 404 page suggests the closest pages). Only Search Console's Not found (404) report shows which ones Google still requests. If the user supplied it, list the ones with traffic or backlinks and the page that now answers each. Restoring a page at its old URL, or bringing back a redirect page, is a decision. Score it on the reach of the page that now answers.
- **Orphans that should rank.** A sitemap page that no page links to may be crawled late or not at all. Link it from the menus or a related page. An orphan that shouldn't rank is hygiene, and the fix is `noindex: true` and `sitemap: false`.

## Impact 4: what each money page can rank for

- **One target query per page, carried in the right places.** The title leads with the query or its head term. The H1, its softer second voice, or the first H2 states it in plain words. The description and the first 100 words of the lead use it naturally. The `title terms` flag shows title words the page's own text never uses: a page whose text never names its category gives a search engine little to match beyond the title. A title that's a slogan, or an H1 that never names the category, is hard to rank, however good the page is.
- **Cannibalization.** Two pages whose titles or H1s share a head term compete for it. Look first at "GHG" and "emissions" (`/ghg`, `/emissions`, `/compliance`), "compliance" (`/compliance`, `/programs`), "asset management" (home, `/assets`, `/platform`, the industry pages) and "safety" (`/health-safety`, `/industrial-hygiene`). Give each page a distinct query: the platform page targets the software category, the industry page the category plus the industry, and the program page the regulation. Then link between them, using those queries as anchor text.
- **Search intent.** What does someone typing the query expect: a product page (what it does, screens, pricing), a guide (requirements, a checklist), or a comparison? If a title promises a checklist or a guide, the page must deliver one. If the page delivers something else, change the promise or the page.
- **Linked pages outside the sitemap.** The report's "Indexable, not in the sitemap, but linked" list names them. Recommend one of two things: put the page in the sitemap and link it with descriptive anchors, or add `noindex` while it stays out. Pages are often left out because their claims are unconfirmed, so mark this as a decision.
- **Thin pages.** A money page with under about 400 visible words, or whose words are mostly labels inside drawn mocks (the block's lead shows when those come first), has little for a search engine to match. Add depth with substance the site already states elsewhere, such as requirements, the steps of the workflow and the named regulations, never padding. When the facts aren't on the site yet, the effort is 3.

## Impact 3: links, structured data, and the result snippet

- **Contextual links.** "Sitemap pages linked from menus only" and each page's `in:` line show which money pages are reachable only through the menus. "Dead ends" and each page's `out` line show pages whose body links lead nowhere useful. Suggest the specific source page, sentence and anchor.
- **Anchor text.** Rewrite the generic link text the report lists ("Learn more", "See more") to name the target ("See LDAR programs"). A kept "Learn more" needs a `visually-hidden` suffix (CLAUDE.md, Links). Many identical anchors to one page are fine when they name its topic.
- **Broken links, and links to redirect pages.** Point them straight at the final URL.
- **Structured data.** `layouts/base.njk` generates all of it. Check each type against what its page shows, and its shape against schema.org and Google's documentation for the type.
  - Home has `Organization` (logo, `sameAs` from nav.json's social links, contact points, address) and `WebSite`, which gives Google the site name for results.
  - `BreadcrumbList` is on every page in the header menus, built from nav.json. Pages outside the menus have none by design, and Google shows breadcrumbs only in desktop results, so a gap here is worth little.
  - `SoftwareApplication` is on pages that set `softwareApp: true` (`/platform`). Its offers are kept in step with `/pricing` by hand, so check them against the tier cards. Google shows a software rich result only with real ratings or reviews, so without them this helps entity understanding, not the snippet. Never add `aggregateRating` without real reviews.
  - `VideoObject` comes from each `videos` entry in front matter, with its data in `_data/videoData.json`. A page whose main content is a video should list it.
- **Titles and descriptions as the snippet.** Unique, within length, specific (record types, regulations, the industry), and with no call to action. Google cuts titles over about 60 characters and rewrites descriptions far off length.

## Impact 2: page experience and sharing

- **LCP.** Each page block names the largest paint element, and the site level lists LCP images without `fetchpriority="high"`. A hero image over about 200 KB, an LCP image with `loading="lazy"`, or one that only CSS reveals slows the main metric. Fix: re-import it with `tools/import-media.mjs`, add `fetchpriority="high"` on the hero image, and never lazy-load it.
- **Layout shift:** CLS over 0.1, and images without width and height.
- **Page weight.** Autoplaying videos download in full. Flag pages over about 5 MB on a phone, and re-encode their videos from the source with `tools/import-media.mjs --crf <n>` (default 28; higher is smaller). Keep the `<video>` attributes CLAUDE.md requires: no `preload="none"`. Raster images over 1.5x their displayed width at phone density need a phone-sized copy and `srcset`, as home's hero image has (`src/index.njk`). Report those as one row.
- **Render-blocking.** `tokens.css` and `main.css` block first paint on every page, and `base.njk` preloads the self-hosted Inter. Flag only a new blocking resource, or a font used above the fold that isn't preloaded.
- **Social cards.** Each page's card comes from `tools/og-images.mjs`, drawn from its H1. The report's template line counts the public pages still on the default card; each needs `node tools/og-images.mjs <slug>`. Per-page cards help click-through from LinkedIn and Teams shares, not rankings.

## Impact 1: hygiene

- Images without `alt`, alt text that's a filename or starts "image of", or decorative images with descriptive alt (they should use `alt=""`).
- Heading levels skipped, or a page with more than one H1 or none.
- Utility pages that are indexable: they take `noindex: true` and `sitemap: false`, as `/contact-thanks` does.
- Template basics (`lang`, viewport, charset). These are template-wide and normally fine; one fix covers every page.
- Broken external links aren't in the report. `node tools/audit.mjs` checks each one against a running preview server (`npm run dev`, or `--base` for the 8090 server). Don't point it at the live site: it loads every page in a browser, so its visits would count in GA4. The citations on `/ldar-rule-map` matter most, because the page is reference material.
