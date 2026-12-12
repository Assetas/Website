---
name: review-seo
description: Review every public page of the Assetas website for search and return one list of improvements ranked by impact and value. It covers indexing and canonicals, the sitemap and internal links, the query each page should rank for, titles, descriptions and headings, content depth, structured data, page weight, and URLs that would break when the domain moves. Use whenever the user asks for an SEO review, audit or check (of the whole site or one page), asks how to rank higher, get more organic traffic or improve search visibility, asks about titles, meta descriptions, keywords, schema or the sitemap across pages, or wants the site ready for search before going live on www.assetas.com.
---

# SEO review

Reviews what www.assetas.com will actually serve, which is the production build, not the preview. It returns one list of suggestions ranked by score. This is a review only: change nothing until the user picks what to do.

## 1. Collect the facts

From the repo root, in the Bash tool, with an output folder outside the repo (use the scratchpad if you have one):

```bash
node .claude/skills/review-seo/collect.mjs --out "<scratchpad>/seo"
```

The script builds with `SITE_ENV=production` into `<out>/site` (the repo's `_site/` is left alone) and serves that build the way GitHub Pages does. It loads every built page in a phone viewport, because Google indexes the mobile render. GA4 and other third-party hosts are blocked, so the crawl never counts as traffic. It takes a minute or two and writes:

- `report.md`: site-level findings, then one block per page (title, description, H1, H2s, lead text, word count, inbound links and their anchor text, images, weight, LCP, CLS, schema and flags). Read all of it first.
- `text/<page>.txt`: each page's visible main text. Open it when the block isn't enough to judge what a page targets or how deep it goes.
- `pages.json`: everything collected, including every link and image, for when you need a detail the report leaves out.

Options: `--pages home,ldar,platform/emissions` limits the page blocks to those pages. Leave off the leading slash, because Git Bash rewrites arguments that start with "/". The crawl still covers the whole site, because inbound links and duplicates are site-wide. `--no-domain` skips the www.assetas.com sitemap comparison, for offline use.

The script needs Playwright's Chromium, as `npm run check` does. If the build fails, report the error and stop; don't review the preview instead.

**Scope.** A public page is indexable in production and either listed in the sitemap or linked from another page. Review every one, or only the pages the user named. `sitemap: false` pages that other pages link to are still public: Google finds them through those links, whatever the sitemap says. The report lists them separately.

## 2. Review

Work through [references/checklist.md](references/checklist.md) from top to bottom. It is ordered by impact and says what to look for in the report. Two passes:

1. **Site level**: the report's first section covers indexing, the sitemap, canonicals, orphans, duplicates, links and the domain comparison.
2. **Page by page**: for each public page, name the one query it should win (its *target query*), then check the title, H1, description, lead, depth and inbound links against it. Each page block's `title terms` flag lists title words that never appear on the page. Base each target query on the page's subject, its menu group, and the words the reader actually types. Those readers are operations, maintenance and EHS leads, so think "LDAR software", "SPCC plan software", "OOOOb compliance", "asset management software for oil and gas", "municipal asset management software". Two pages should not chase the same query. Home targets the brand plus the head category ("asset management and compliance software"). `/platform` targets the platform overview, and each module page targets its own module. Industry pages add the industry, and program pages lead with the regulation.

There's no keyword tool here, so never quote search volumes or difficulty. If a target query is genuinely uncertain, or the user asks about demand or competitors, use WebSearch on the few queries that matter most and say what ranks today. Real demand data needs Search Console (after launch) or a keyword tool. Say so instead of guessing.

## 3. Score and rank

Score each suggestion as **Impact × Reach ÷ Effort**, rounded to one decimal. Rank by score, and break ties by impact.

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| **Impact** | hygiene | page experience, social cards | links, schema, title and description click-through | what a money page can rank for (targeting, intent, cannibalization, depth) | indexing, or rankings lost at launch |
| **Reach** | supporting, legal or hidden pages only | 1–4 money pages | the template (every page), the home page, or 5+ money pages | | |
| **Effort** | a front-matter or template line, or one sentence on one page | a section of copy, the same edit across several pages, a component, or new structured data | new content or media, or it waits on facts or a decision from someone else | | |

Money pages are the home page, every page in the Industry, Programs and Platform menus of `src/_data/nav.json` (including the group pages `/industry`, `/programs` and `/platform`), and `/pricing`. Supporting pages are `/about`, `/contact`, `/trek-app-downloads` and the hidden pages. Legal pages are `/privacy` and `/terms`. When one fix touches pages of different kinds, set Reach from the money pages it touches.

The formula is meant to put cheap fixes first: a one-line template change at impact 2 can outrank a copy rewrite at impact 4. That is the "value" in impact and value. Say so in the report when it happens high in the list, so the reader doesn't take the order for a mistake.

Merge findings that share a fix into one suggestion. For example, eight descriptions over 160 characters make one row listing the eight pages, not eight rows. Fold anything scoring under 1 into a single "Hygiene" row.

## 4. Report

Answer in chat, in this shape:

**SEO review: production build, <date>.** Give the counts: public pages, how many are in the sitemap, how many are hidden but linked, and redirects. Then add one or two sentences on the overall state and the biggest lever.

**Ranked suggestions**

| # | Suggestion | Pages | Impact | Reach | Effort | Score |
|---|---|---|---|---|---|---|

**Details**: one numbered entry per row, in the same order:
- **Why:** one or two sentences on what it costs in search, specific to the page.
- **Fix:** concrete, naming the file and the change. Write proposed titles, descriptions and headings in full, in the house voice, with their character counts.
- **Note**, only when it applies: whether it needs a decision, waits on facts (and who must supply them), or conflicts with a rule in `CLAUDE.md`.

**Page targets**: a table of every public page with its target query and either "ok" or the numbers of the suggestions that touch it. This shows nothing was skipped.

**Not covered**: rankings, traffic and backlinks (no Search Console data before launch), URLs that rank or carry backlinks but aren't in www.assetas.com's sitemap, competitors' pages unless you searched, and real-world speed (the crawl is local; PageSpeed Insights on the preview gives field-like numbers).

If the team will read it, offer once to publish the report as a page.

## Rules that shape the suggestions

These come from `CLAUDE.md`. Re-read its Features, Design rules, and Voice and tone sections before writing suggestions, because they change.

- **Production only.** The preview's `noindex`, `/Website/` prefix and `Disallow: /` are intentional. Never flag them.
- **House voice for every proposed line.** Titles follow "<What it is> | Assetas" in under 60 characters. Descriptions run 120–160 characters, name the record types or regulations, and carry no call to action. American English, sentence case, no hype words.
- **Never invent** stats, clients, quotes, certifications or regulatory claims, and don't invent schema properties such as ratings or reviews. If a fix needs a fact the site doesn't state, write a placeholder and say who must supply it.
- **H1s** follow the house pattern ("Where X meets Y.", or the two-voice `.hero-statement`), and the home H1 is the user's own wording. When an H1 misses the target query, put the query in the title, the description, the H1's softer second voice or the first H2 before you propose changing the H1. If changing it is still worth it, mark it as a decision.
- **Decided items stay decided:** separate `/oilandgas`, `/ldar` and `/spcc` pages, the Industry, Programs and Platform menu groups, Security under Platform, and no pricing FAQ. Resolve overlap by giving each page its own target query and linking between them, not by merging pages.
- **URLs stay stable.** Don't propose renaming a working URL for keywords. The site has no redirects: a moved URL returns 404 and the 404 page suggests the closest pages, so a move loses whatever the old URL ranked for. Treat one as a decision.
- **GitHub Pages limits:** no server redirects, headers, `.htaccess` or 301s. The old meta-refresh redirect pages were removed (see `CLAUDE.md`, Features); proposing to bring one back is a decision.
- **Not worth suggesting:** meta keywords, keyword-density targets, FAQ or HowTo markup for rich results (Google stopped showing FAQ results for most sites and dropped HowTo in 2023), and "start a blog" without a named query and page.
- **The repo is public.** Keep the report out of the repo and don't commit it.

## After the review

When the user picks suggestions, make the changes in the templates and front matter, then run `npm run check` (with `--base` for the 8090 server, see `CLAUDE.md`). Copy rewrites are separate tasks under `CLAUDE.md`, so rewrite page text only for the items the user chose. Tell the user which picked items wait on facts or a decision, so they can track them. If the review shows a check here is wrong or missing, fix this skill too.
