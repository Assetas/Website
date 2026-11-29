# SEO checklist for the Assetas site

Ordered by impact, the same bands the score uses. Each item says where its facts sit in `report.md` and what a fix looks like on this site.

## Impact 5: indexing, and rankings lost at launch

- **Indexing blockers.** The report's "Production pages with noindex", "Sitemap problems" and "Canonical problems" lists should all be empty. A canonical must point to the page itself on `https://www.assetas.com/`, never to another page, the preview, a redirect page or a 404. `robots.txt` must allow everything and name the sitemap.
- **URLs that break when DNS moves.** "www.assetas.com sitemap: paths this build neither serves nor redirects" lists URLs that already rank or carry backlinks. Each one 404s after go-live, and whatever it ranked for goes with it. Fix: add `{ "from", "to", "note" }` to `src/_data/redirects.json`, pointing at the closest page. Paths are case-sensitive on Pages, so each spelling needs its own entry. Score this on the reach of the target page. If the comparison couldn't run, say so under Not covered.
- **Orphans that should rank.** A sitemap page with no links from any page may be crawled late or not at all. Link it from the menus or a related page. An orphan that shouldn't rank (a utility page) is hygiene, and the fix is `noindex` and `sitemap: false`.

## Impact 4: what each money page can rank for

- **One target query per page, carried in the right places.** The title leads with it or its head term. The H1, its softer second voice, or the first H2 states it in plain words. The description and the first 100 words of the lead use it naturally. A page whose title is a slogan ("Assetas in your Pocket") or whose H1 never names the category is hard to rank, however good the page is.
- **Cannibalization.** Look for two pages whose titles or H1s share a head term: "compliance" (`/compliance`, `/programs`, `/assets/compliance`), "emissions" (`/compliance`, `/platform/emissions`), "telemetry" (`/telemetry`, `/assets/telemetry`), "asset management" (`/assets`, `/oilandgas`, `/municipality`, `/infrastructure`, home). Give each page a distinct query: the platform page targets the software category, the industry page targets the category plus the industry, and the program page targets the regulation. Then link between them using those queries as anchor text.
- **Search intent.** What does someone typing the query expect: a product page (what it does, screens, pricing), a guide (requirements, a checklist), or a comparison? If a title promises a checklist or a guide, the page must deliver one. If the page delivers something else, change the promise or the page.
- **Hidden pages worth ranking.** `/ldar-rule-map` is reference material other sites would link to, and the `/assets/*` children answer narrow queries. Recommend one of two things: put the page in the sitemap and link it with descriptive anchors, or add `noindex` while it stays hidden. Pages are often hidden because claims are unconfirmed (see Open items), so mark this as a decision.
- **Thin pages.** A money page with under about 400 visible words, or whose words are mostly labels inside drawn mocks, has little for a search engine to match. Add depth with substance from elsewhere on the site, such as requirements, the steps of the workflow and the named regulations, never padding. When the facts aren't on the site yet, the effort is 3.

## Impact 3: links, structured data, and the result snippet

- **Contextual links.** "Sitemap pages linked from menus only" and each page's `in:` line show which money pages are reachable only through the menus. "Dead ends" lists pages whose body links go nowhere but `/contact`, and each page's `out` line names its targets. Links from body copy, with anchors that name the topic, tell Google what a page is about. Suggest the specific source page, sentence and anchor.
- **Anchor text.** Rewrite the generic link text the report lists ("Learn more", "See more") to name the target ("See LDAR programs"). A kept "Learn more" needs a `visually-hidden` suffix (CLAUDE.md, Links). Too many identical anchors to one page from many places are fine. Anchors that don't name the topic at all are not.
- **Links to redirect pages, and broken links.** Point them straight at the final URL.
- **Structured data.** Mark up only what the page visibly shows, and check the shape against schema.org and Google's documentation for the type.
  - Home has `Organization`. Check `logo`, `sameAs` and contact details, and add `WebSite` (`name: "Assetas"`, `url`) so results show the site name.
  - `BreadcrumbList` on nested pages (`/platform/emissions`, `/assets/*`). Google shows breadcrumbs only in desktop results now, not on mobile, so it is worth less than it was.
  - `SoftwareApplication` for the platform and Trek, with `offers` from `/pricing`. Google shows a software rich result only with real ratings or reviews, so without them this helps entity understanding, not the snippet. Never add `aggregateRating` without real reviews.
  - `VideoObject` where a video is the page's main content (the `/assets` tour).
- **Titles and descriptions as the snippet.** Unique, within length (titles under 60 characters, descriptions 120–160), specific (record types, regulations, the industry), no call to action, no "with us!". Titles over 60 characters get cut in results. Descriptions far off length get rewritten by Google. Cross-check the voice items already in Open items.

## Impact 2: page experience and sharing

- **LCP.** The report gives each page's largest paint element, and lists the LCP images without `fetchpriority="high"`. A hero image over about 200 KB, an LCP image with `loading="lazy"`, or one that only CSS reveals slows the main metric. Fix: compress with `tools/import-media.mjs`, add `fetchpriority="high"` on the hero image, and never lazy-load it.
- **CLS over 0.1, and images without width and height,** cause layout shift.
- **Page weight.** Autoplaying videos download in full. Flag pages over about 5 MB on a phone. Re-encode from the source with `tools/import-media.mjs`, where `--crf` sets video quality (default 28; higher is smaller). Keep the `<video>` attributes `CLAUDE.md` requires: no `preload="none"`. Oversized images (over 1.5x their displayed size at phone pixel density) belong to the `srcset` backlog item.
- **Render-blocking.** The Google Fonts stylesheet loads from a third-party origin before first paint. Self-hosting Inter and preloading it is the "preloaded fonts" backlog item.
- **Social cards.** Every page sharing the default `og:image` makes LinkedIn and Teams shares look alike. Per-page cards (1200 x 630) help click-through from shares, though not rankings.

## Impact 1: hygiene

- Images without `alt`, alt text that's a filename or starts "image of", or decorative images with descriptive alt (they should use `alt=""`).
- Heading levels skipped, or a page with more than one H1 or none.
- Utility pages that are indexable but shouldn't be (`/contact-thanks`, `/design-system`): add `noindex`, or just confirm nothing links to them.
- Template basics (`lang`, viewport, charset). These are template-wide and normally fine; one fix covers every page.
