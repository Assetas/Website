# SEO checklist for the Assetas site

Ordered by impact, in the bands the score uses. Each item says where its facts sit in `report.md` and what a fix looks like on this site. General SEO you already know is left out.

## Impact 5: indexing, and URLs that 404 while they rank

- **Indexing blockers.** "Production pages with noindex" should list only utility pages, and "Sitemap problems" and "Canonical problems" should be empty. A canonical points to the page itself on `https://www.assetas.com/`. `robots.txt` names the sitemap and blocks only `/static/img/logos/`, on purpose, so AI search crawlers can read the site too.
- **Live URLs this build would 404.** The live sitemap lists URLs that this build doesn't have. Deploying it would remove them, along with whatever they rank for. Usually a page was removed or renamed in work that isn't pushed yet, so make it a decision. Paths are case-sensitive on Pages. If the comparison couldn't run, say so under Not covered.
- **Old URLs that 404.** URLs from before the site moved to this build return 404 by design (CLAUDE.md, Features). Only Search Console shows which ones Google still requests: see the last section.
- **Orphans.** A sitemap page that no page links to may be crawled late or not at all. Link it from the menus or a related page. If it shouldn't rank, that is hygiene, and the fix is `noindex: true` and `sitemap: false`.
- **Linked pages outside the sitemap.** Google finds these anyway. Recommend one of two things: put the page in the sitemap with descriptive links, or add `noindex` while it stays out. Pages are often left out because their claims are unconfirmed, so make it a decision.

## Impact 4: what each page can rank for

- **One target query, carried in the right places.** The title leads with the query or its head term. The H1, its softer second voice, or the first H2 says it in plain words. The description and the opening text use it naturally. The `title terms` flag shows title words that the page's own text never uses.
- **Competing pages.** Two pages whose titles or H1s share a head term compete for it. Give each its own query (SKILL.md, Target queries), then link between them with those queries as the anchor text. Look first at:
  - "GHG" and "emissions": `/ghg`, `/emissions`, `/compliance`
  - "compliance": `/compliance`, `/programs`
  - "asset management": home, `/assets`, `/platform`, `/work`, the Industry pages
  - "safety": `/health-safety`, `/industrial-hygiene`
  - each guide and the page it supports, such as `/ldar-rule-map` and `/ldar`, `/spcc-rule-map` and `/spcc`, `/pipeline-integrity-register` and `/pipeline-integrity`, `/ghg-asset-registry` and `/ghg`, `/emissions-inventory-requirements` and `/emissions`, `/digital-inspection-program` and `/forms`, `/reliability-engineering` and `/work`, `/water-reliability` and `/municipality`
- **Search intent.** Does someone typing the query expect a product page, a guide, or a comparison? If the title promises a checklist or a guide, the page must deliver one. If it doesn't, change the promise or the page.
- **Thin pages.** The `thin` flag marks a page with under 400 words outside its drawn mock-ups. On a money page or a guide, add depth from facts the site already states elsewhere: requirements, workflow steps, named regulations. Never pad. When the facts aren't on the site yet, the effort is 3. `/contact` is short on purpose.

## Impact 3: links, structured data, and the search snippet

- **Links in the text.** "Sitemap pages linked from menus only" and each page's `in:` line show which pages are reachable only through the menus. "Dead ends" and the `out` line show pages whose own links lead nowhere useful. Suggest the source page, the sentence, and the anchor. Each guide and the page it supports should link to each other.
- **Anchor text.** Rewrite the generic link text the report lists to name its target (CLAUDE.md, the Links row). Many identical anchors to one page are fine when they name its topic.
- **Broken links, and links to redirect pages.** Point them straight at the final URL.
- **Structured data.** `layouts/base.njk` generates all of it, and the report lists the pages by type. Check that each type matches what its page shows:
  - **`Organization` and `WebSite`** (home): the logo, `sameAs` from nav.json's social links, contact points, address, and the site name Google shows.
  - **`BreadcrumbList`** (every page in the header menus). Pages outside the menus have none by design. Google shows breadcrumbs only on desktop, so a gap is worth little.
  - **`Article`** (each guide). Google requires nothing and recommends `headline`, `image`, `author` with a `url`, `datePublished`, and `dateModified`.
  - **`Dataset`** (guides with an Excel register). It feeds Google's Dataset Search, not the main results. It needs a `name` and a `description` of 50 to 5,000 characters. A `license` is recommended, but only if the page states one, so adding it is a decision.
  - **`SoftwareApplication`** (`/platform`). Its offers are kept in step with `/pricing` by hand, so compare them with `partials/price-cards.njk`. Google shows a software result only with real ratings or reviews, so this helps it understand the product, not the snippet.
  - **`VideoObject`** (pages with `videos` in their front matter, from `_data/videoData.json`). Google shows video results only for pages whose main purpose is the video, so a missing one on a product page is hygiene at most.
- **Titles and descriptions.** Unique, within the lengths, and specific: record types, regulations, the industry.
- **AI Overviews and AI Mode.** Google asks for nothing beyond normal search: the page must be indexed and allowed to show a snippet. What helps is what helps ranking: facts stated plainly in the text, with the regulation named. Two things to check here:
  - No public page may carry `nosnippet`, which also keeps it out of AI answers. The report flags it.
  - `data-nosnippet` belongs only on sample data (CLAUDE.md, Snippets) and works only on `div`, `span`, and `section`. The report flags any other element.

## Impact 2: page experience and sharing

- **LCP.** Each page block names the largest element painted. Look for a hero image over about 200 KB, one with `loading="lazy"`, and anything in the two LCP lists. An image set in CSS or an SVG is found late: preload it or make it an `<img>` with `fetchpriority="high"`. Re-import a heavy one with `tools/import-media.mjs`.
- **Layout shift.** CLS over 0.1, and images without width and height.
- **Page weight.** Autoplaying videos download in full. Flag a page over about 5 MB, and re-encode its videos from the source with `tools/import-media.mjs --crf <n>` (default 28; higher is smaller). Keep the `<video>` attributes CLAUDE.md requires.
- **Phone images.** The report flags raster images of 30 KB or more that load at over 1.5x the size a phone shows. Give each its smaller copies and a `srcset` (CLAUDE.md, Phone images). Report them as one row.
- **Render-blocking.** `tokens.css` and `main.css` block first paint on every page, and `base.njk` preloads the Inter font. Flag only something new.
- **Share cards.** The report lists the pages still on the default card. Each needs `node tools/og-images.mjs <slug>` after a build. Cards help click-through from LinkedIn and Teams, not rankings.

## Impact 1: hygiene

- Images without `alt`, `alt` text that is a filename or starts "image of", and decorative images whose `alt` isn't empty.
- Skipped heading levels, and a page with no H1 or more than one.
- Utility pages that are indexable: they take `noindex: true` and `sitemap: false`, as `/contact-thanks` does.
- Template basics (`lang`, viewport, charset). One fix covers every page.
- Broken external links, which aren't in the report. `node tools/audit.mjs` checks them against a running preview server (CLAUDE.md, Commands). Don't point it at the live site: its visits would count in GA4. The citations in the guides matter most, because those pages are reference material.

## With Search Console or GA4 data

Real data beats any judgment above. Name the date range, and quote the numbers in the Why.

- **The query with the most impressions** is what Google thinks a page is about. If it isn't the target query, that is a targeting suggestion.
- **Positions 5 to 20 with steady impressions** are the closest wins: add depth and links (impact 4).
- **A good position with few clicks** means a weak title or description (impact 3).
- **Two pages with impressions for one query** are proven competitors.
- **Money pages that are "crawled" or "discovered" but not indexed** are impact 5.
- **Not found (404):** list the old URLs that still have traffic or backlinks, and the page that now answers each. Bringing one back at its old URL, or as a redirect page, is a decision. Score its reach on the page that now answers.
- **The generative AI performance report** shows clicks and impressions from AI Overviews and AI Mode by page, not by query. If it is missing, the site has too few impressions there or was excluded under Settings, Search generative AI (sites are included by default).
- **GA4 organic landing pages and demo requests** show which pages bring in leads. Between equal scores, put those pages first.
