# SEO and AI search checklist for the Assetas site

Checked against Google's documentation changelog through December 22, 2026. Sources are at the end.

Ordered by impact, in the bands the score uses. Each item says where its facts sit in `report.md` and what a fix looks like on this site. General SEO you already know is left out.

**How AI search changes the review:** mostly it doesn't. Google's AI Overviews and AI Mode, and Microsoft's Copilot, draw on the same index as their search results, so a page that can't rank can't be cited there. AI search does put more weight on three things: other companies' crawlers have to be let in and see the text without JavaScript (impact 5), a passage has to answer the question by itself (impact 4), and facts need a source and a date (impacts 4 and 3).

## Impact 5: found, read, and quotable

- **Indexing blockers.** "Production pages with noindex" should list only utility pages, and "Sitemap problems" and "Canonical problems" should be empty. A canonical points to the page itself on `https://www.assetas.com/`.
- **Crawler access.** `robots.txt` names the sitemap and blocks only `/static/img/logos/`, on purpose. No rule may block a crawler that feeds search answers: Googlebot, Bingbot, OAI-SearchBot (ChatGPT), Claude-SearchBot, or PerplexityBot. The training crawlers (GPTBot, ClaudeBot, and the Google-Extended token) are separate. Blocking them doesn't remove a page from search answers, so allowing or blocking them is a business decision, not an SEO fix.
- **Text that needs JavaScript.** "Main text that only scripts add" should be empty. Google runs scripts; tests by several SEO firms find that most AI crawlers don't. Put the text in the template and let the script enhance it.
- **Snippets allowed.** No public page may carry `nosnippet`, `noarchive`, or `nocache`: Google and Bing use them to limit or drop a page in AI answers. The report flags all three. `data-nosnippet` belongs only on sample data (`.claude/rules/design.md`, Snippets), and works only on `div`, `span`, and `section`; the report flags any other element. Only Google and Bing document honoring it, so sample data must also read as sample data.
- **Live URLs this build would 404.** The live sitemap lists URLs that this build doesn't have. Deploying it would remove them, along with whatever they rank for. Usually a page was removed or renamed in work that isn't pushed yet, so make it a decision. Paths are case-sensitive on Pages. If the comparison couldn't run, say so under Not covered.
- **Old URLs that 404.** URLs from before the site moved to this build return 404 by design (CLAUDE.md, No redirects). Only Search Console shows which ones Google still requests: see the last section.
- **Orphans.** A sitemap page that no page links to may be crawled late or not at all. Link it from the menus or a related page. If it shouldn't rank, that is hygiene, and the fix is `noindex: true` and `sitemap: false`.
- **Linked pages outside the sitemap.** Google finds these anyway. Recommend one of two things: put the page in the sitemap with descriptive links, or add `noindex` while it stays out. Pages are often left out because their claims are unconfirmed, so make it a decision.

## Impact 4: what each page can rank or be cited for

- **One target query, carried in the right places.** The title leads with the query or its head term. The H1, its softer second voice, or the first H2 says it in plain words. The description and the opening text use it naturally. The `title terms` flag shows title words that the page's own text never uses.
- **Competing pages.** Two pages whose titles or H1s share a head term compete for it. "Title terms shared by two to eight pages" lists the candidates; most are harmless ("case", "order"). Where two pages would satisfy the same searcher, give each its own query (SKILL.md, Target queries), then link between them with those queries as the anchor text. Look hardest at each guide and the page it supports (the guide's `out` line names it), and at the reliability, emissions, and API pages, where two or three pages sit close together.
- **Search intent.** Does someone typing the query expect a product page, a guide, or a comparison? If the title promises a checklist or a guide, the page must deliver one. If it doesn't, change the promise or the page.
- **Unanswered questions** (SKILL.md, Review, step 3). A FAQ made only of product questions ("Can we reassign repairs?") leaves the questions people search ("How often does OOOOb require a survey?") to someone else's page. A rule question belongs on the program page in brief and on its guide in full, with a link between them.
- **Passages that stand alone.** Take the paragraph that answers a question and read it with nothing around it. It should name its subject (not "it" or "this"), answer in the first sentence, and carry the number, interval, or citation. Real text only: not in an image, a PDF alone, or a drawn mock-up. Tables and numbered steps suit intervals, thresholds, and comparisons. Text in a closed `<details>` counts, because it is in the HTML.
- **Headings that name their topic.** A bold statement such as "The file exists." says nothing by itself, so its softer second voice must name the subject. The report shows only the statement; `pages.json` has the whole heading.
- **Proof nobody else has.** Google asks for first-hand, "non-commodity" content. Here that is client results, field numbers, and the registers' row-by-row sourcing. Look for claims that could sit on any competitor's page, and replace or back them with a fact the site already states elsewhere. Rule statements link to the regulation or the agency; the `cites` count shows pages that name rules and link to none.
- **Thin pages.** The `thin` flag marks a page with under 400 words outside its drawn mock-ups. It says where to look: Google sets no minimum length, so the finding is the missing answer, never the count. On a money page or a guide, add depth from facts the site already states elsewhere: requirements, workflow steps, named regulations. When the facts aren't on the site yet, the effort is large. `/contact` is short on purpose.

## Impact 3: links, structured data, dates, and the search snippet

- **Links in the text.** "Sitemap pages linked from menus only" and each page's `in:` line show which pages are reachable only through the menus. "Dead ends" and the `out` line show pages whose own links lead nowhere useful. Suggest the source page, the sentence, and the anchor. Each guide and the page it supports should link to each other.
- **Anchor text.** Rewrite the generic link text the report lists to name its target (`.claude/rules/voice.md`, the Link row). Many identical anchors to one page are fine when they name its topic.
- **Broken links, and links to redirect pages.** Point them straight at the final URL.
- **Titles and descriptions.** Unique, within the lengths, and specific: record types, regulations, the industry.
- **Structured data.** `layouts/base.njk` generates all of it. The report lists the pages by type, and the recommended properties that are missing. It must match what the page shows. Google needs none of it for AI answers; it earns the search features below and states facts without ambiguity.
  - **`Organization` and `WebSite`** (home): the logo, `sameAs` from nav.json's social links, contact points, address, and the site name Google shows. The name and the one-line description of what Assetas is should agree across this markup, home, and `/about`.
  - **`BreadcrumbList`** (every page in the header menus). Pages outside the menus have none by design. Google shows breadcrumbs only on desktop, so a gap is worth little.
  - **`Article`** (each guide). Google requires nothing and recommends `headline`, `image`, `author` with a `url`, `datePublished`, and `dateModified`.
  - **`Dataset`** (guides with an Excel register). It feeds Google's Dataset Search, not the main results. It needs a `name` and a `description` of 50 to 5,000 characters. A `license` is recommended, but only if the page states one, so adding it is a decision.
  - **`SoftwareApplication`** (`/platform`). Its offers are kept in step with `/pricing` by hand, so compare them with `partials/price-cards.njk`. Google shows a software result only with real ratings or reviews, so this helps it understand the product, not the snippet.
  - **`VideoObject`** (pages with `videos` in their front matter, from `_data/videoData.json`). Google shows video results only for pages whose main purpose is the video, so a missing one on a product page is hygiene at most.
- **Dates.** A guide's visible date, its `dateModified`, and its sitemap `lastmod` should tell one story. `dateModified` and `lastmod` are the last commit to the page's template, which misleads in two ways: a markup-only sweep makes every page look new ("Sitemap lastmod dates" shows one or two dates across the site), and a change to a register's data file doesn't count at all. Google uses `lastmod` only while it proves accurate.

## Impact 2: page experience and sharing

- **LCP.** Each page block names the largest element painted. Look for a hero image over about 200 KB, one with `loading="lazy"`, and anything in the two LCP lists. An image set in CSS or an SVG is found late: preload it or make it an `<img>` with `fetchpriority="high"`. Re-import a heavy one with `tools/import-media.mjs`.
- **Layout shift.** The report flags CLS over 0.1, and images without width and height.
- **Page weight.** Autoplaying videos download in full. Flag a page over about 5 MB, and re-encode its videos from the source with `tools/import-media.mjs --crf <n>` (default 28; higher is smaller). Keep the `<video>` attributes `.claude/rules/design.md` requires.
- **Phone images.** The report flags raster images of 30 KB or more that load at over 1.5x the size a phone shows. Give each its smaller copies and a `srcset` (`.claude/rules/design.md`, Phone images). Report them as one line.
- **Render-blocking.** `tokens.css` and the page's own cut of `main.css` (`page-<name>.css`) block first paint on every page, and `base.njk` preloads the Inter font. Flag only something new.
- **Share cards.** The report lists the pages still on the default card. Each needs `node tools/og-images.mjs <slug>` after a build. Cards help click-through from LinkedIn and Teams, not rankings.
- **IndexNow.** A key file at the site root and a deploy step that posts only the changed URLs tell Bing, and so Copilot, about an edit as soon as it deploys. Google doesn't take part. It is a one-time addition to `deploy.yml`: suggest it once if it isn't there, as a decision.

## Impact 1: hygiene

- Images without `alt`, `alt` text that is a filename or starts "image of", and decorative images whose `alt` isn't empty.
- Skipped heading levels, and a page with no H1 or more than one.
- Utility pages that are indexable: they take `noindex: true` and `sitemap: false`, as `/contact-thanks` does.
- Template basics (`lang`, viewport, charset). One fix covers every page.
- Broken external links, which aren't in the report. `node tools/audit.mjs` checks them against a running preview server (CLAUDE.md, Commands). Don't point it at the live site: its visits would count in GA4. The citations in the guides matter most, because those pages are reference material.

## With Search Console, Bing, or GA4 data

Real data beats any judgment above. Name the date range, and quote the numbers in the Why.

**Search Console**
- **The query with the most impressions** is what Google thinks a page is about. If it isn't the target query, that is a targeting suggestion.
- **Positions 5 to 20 with steady impressions** are the closest wins: add depth, answers, and links (impact 4).
- **A good position with few clicks** means a weak title or description (impact 3), or an AI answer above the results. Check the page in the generative AI report before rewriting it.
- **Two pages with impressions for one query** are proven competitors.
- **Money pages that are "crawled" or "discovered" but not indexed** are impact 5.
- **Not found (404):** list the old URLs that still have traffic or backlinks, and the page that now answers each. Bringing one back at its old URL, or as a redirect page, is a decision. Score its reach on the page that now answers.
- **Generative AI performance report:** clicks, impressions, and click-through from AI Overviews and AI Mode, by page, country, date, and device, but not by query. If it is missing, the site has too few impressions there or was excluded under Settings, Search generative AI (sites are included by default).
- **Insights, the generative AI card:** groups of queries whose AI answers linked to the site, with the share of those answers that did. A group with a low share and a page that should own it is an impact 4 finding.

**Bing Webmaster Tools, AI Performance:** citations in Copilot and Bing's AI answers by page, the *grounding queries* they were retrieved for, and the site's share of citations for each. It is the nearest thing to a list of the questions AI asks about this field: match each grounding query to its page, and treat one with no good passage as an unanswered question.

**GA4:** organic landing pages and demo requests show which pages bring in leads, so between equal scores, put those pages first. Sessions from chatgpt.com, copilot.microsoft.com, perplexity.ai, claude.ai, and gemini.google.com show which pages AI assistants send people to. GA4 runs only with consent where that is required, so read both as a floor.

## Sources

Read the page itself before you argue from a rule here. Where this file gives no source, the rule is this site's own.

- Google: [AI features and how to appear in them](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [controls for generative AI](https://developers.google.com/search/docs/fundamentals/gen-ai-controls), [sitemaps and `lastmod`](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), [Article](https://developers.google.com/search/docs/appearance/structured-data/article), [Organization](https://developers.google.com/search/docs/appearance/structured-data/organization), [Dataset](https://developers.google.com/search/docs/appearance/structured-data/dataset), [SoftwareApplication](https://developers.google.com/search/docs/appearance/structured-data/software-app), [video](https://developers.google.com/search/docs/appearance/video), [generative AI performance report](https://support.google.com/webmasters/answer/16984139), [Insights report](https://support.google.com/webmasters/answer/16308503)
- Microsoft: [content for AI search answers](https://about.ads.microsoft.com/en/blog/post/october-2025/optimizing-your-content-for-inclusion-in-ai-search-answers), [AI Performance](https://blogs.bing.com/webmaster/February-2026/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview) and [its June 2026 additions](https://blogs.bing.com/search/2026/6/New-AI-Visibility-Insights-in-Bing-Webmaster-Tools-Intents-Topics-Citation-Share-Compare/), [IndexNow](https://www.indexnow.org/documentation)
- Crawlers: [OpenAI](https://developers.openai.com/api/docs/bots), [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler), [Perplexity](https://docs.perplexity.ai/guides/bots)
