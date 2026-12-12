---
name: review-seo
description: Review every public page of the Assetas website for search and return one list of improvements ranked by impact and value. It covers indexing and canonicals, the sitemap and internal links, the query each page should rank for, titles, descriptions and headings, content depth, structured data, page weight, and live URLs a deploy would break. Use whenever the user asks for an SEO review, audit or check (of the whole site or one page), asks how to rank higher, get more organic traffic or improve search visibility, asks about titles, meta descriptions, keywords, schema or the sitemap across pages, or brings Search Console or GA4 data to act on.
---

# SEO review

Reviews what www.assetas.com serves, which is this repo's production build, and returns one list of suggestions ranked by score. It is a review: change nothing until the user picks what to do.

CLAUDE.md governs every suggestion, above all its Features, Design rules, and Voice and tone sections. Where this skill and CLAUDE.md disagree, follow CLAUDE.md and fix this skill.

## 1. Collect the facts

From the repo root, in the Bash tool, with an output folder outside the repo (the scratchpad, if you have one):

```bash
node .claude/skills/review-seo/collect.mjs --out "<scratchpad>/seo"
```

The script builds with `SITE_ENV=production` into `<out>/site` (the repo's `_site/` is left alone), serves that build the way GitHub Pages does, and loads every page in a phone viewport, because Google indexes the mobile render. Every other host is blocked, so the crawl never counts as GA4 traffic. It takes about a minute and writes:

- `report.md` (about 60 KB): site-level findings, then one block per page: title, description, H1, H2s, lead, word count, inbound links and their anchors, images, weight, LCP element, CLS, schema and flags. Read all of it.
- `text/<page>.txt`: each page's visible main text. Open one when its block doesn't settle a question.
- `pages.json` (about 1 MB): every link, image and video. Query it with `node -e` when you need a detail; don't read it whole.

Options: `--pages home,ldar,emissions` limits the page blocks to those pages. Leave off the leading slash, because Git Bash rewrites arguments that start with "/". The crawl still covers the whole site, because inbound links and duplicates are site-wide. `--no-domain` skips the comparison with the live sitemap, for offline use.

The script needs Playwright's Chromium, as `npm run check` does (`npx playwright install chromium` if it's missing). If the build fails, report the error and stop; never review the preview build instead.

If the user gives you Search Console or GA4 exports, read them too. Real queries, impressions, click-through and positions per page beat any judgment about targets, and the Not found (404) list in Search Console's Pages report shows the old URLs Google still requests.

**Scope.** A public page is indexable in production and either in the sitemap or linked from another page. Review every one, or only the pages the user named. A `sitemap: false` page that other pages link to is still public, because Google finds it through the links. The report lists those separately.

## 2. Review

Work through [references/checklist.md](references/checklist.md) from top to bottom. It is ordered by impact and says where each fact sits in the report. Review in your own context rather than splitting pages across subagents: target queries, cannibalization and links are judged across the whole site, and the report fits in context.

1. **Site level:** the report's first section covers indexing, the sitemap, canonicals, orphans, duplicates, links and the live sitemap comparison.
2. **Page by page:** for each public page, name the one query it should win (its *target query*), then check the title, H1, description, lead, depth and inbound links against it.

The report's flags are leads, not findings. Confirm each one in the page's text file or template before it becomes a suggestion; `title terms`, for one, can't see synonyms.

**Target queries.** Start from the page's current title. Titles were written to name each page's query, so the title is the last decided target, and keeping it stable across reviews avoids churn. Propose a different target only when the current one is clearly wrong: another page already holds it, the page doesn't deliver it, or readers don't search that way. Mark that as a decision. The readers are operations, maintenance and EHS leads who search the way they talk: "LDAR software", "SPCC plan software", "OOOOb compliance", "asset management software for oil and gas", "municipal asset management software". No two pages chase the same query. Home targets the brand plus the head category ("asset management and compliance software"), `/platform` the platform overview, and each module page its module. Industry pages add the industry, and program pages lead with the regulation.

There's no keyword tool here, so never quote search volumes or difficulty. When a target is genuinely uncertain, or the user asks about demand or competitors, search the few queries that matter most and say what ranks today. Real demand data comes from Search Console or a keyword tool: say so instead of guessing.

## 3. Score and rank

Score each suggestion as **Impact × Reach ÷ Effort**, rounded to one decimal. Rank by score, and break ties by impact.

- **Impact:** 5 indexing, or URLs that 404 while they rank · 4 what a money page can rank for (targeting, intent, cannibalization, depth) · 3 links, structured data, and the title and description as the result snippet · 2 page experience and social cards · 1 hygiene.
- **Reach:** 3 the template (every page), the home page, or 5+ money pages · 2 one to four money pages · 1 supporting or legal pages only.
- **Effort:** 1 a front-matter or template line, or one sentence on one page · 2 a section of copy, the same edit across several pages, a component, or new structured data · 3 new content or media, or it waits on facts or a decision from someone else.

Money pages are the home page, `/pricing`, and every page in the Industries, Programs and Platform menus of `src/_data/nav.json`, each menu's own page included (`/industry`, `/programs`, `/platform`). Legal pages are `/privacy` and `/terms`. Every other public page is a supporting page (`/about`, `/contact`, `/ldar-rule-map`, `/trek-app-downloads`). When one fix touches pages of different kinds, set Reach from the money pages it touches.

The formula is meant to put cheap fixes first: a one-line template change at impact 2 can outrank a copy rewrite at impact 4. That is the "value" in impact and value. When it happens high in the list, say so, so the reader doesn't take the order for a mistake.

Merge findings that share a fix into one suggestion: eight descriptions over 160 characters make one row listing the eight pages, not eight rows. Fold anything scoring under 1 into a single "Hygiene" row. A whole-site review usually comes to 10–20 rows; many more usually means findings that share a fix weren't merged.

## 4. Report

Measure every title and description you propose before you report it, because counting characters by eye is unreliable. Add headings and anchors too, for the word checks:

```bash
node .claude/skills/review-seo/measure.mjs <<'EOF'
title: LDAR Software for OOOOb & Subpart W Programs | Assetas
description: LDAR surveys dispatched offline, then repair attempts, repairs, and verification on one record for every site, mapped to NSPS OOOOb, state rules, and subpart W.
EOF
```

It prints each length and any house rule the line breaks: the length limits, the "| Assetas" pattern, a call to action, hype words, exclamation marks. Rewrite and measure again until every line reads ok.

Then answer in chat, in this shape:

**SEO review: production build, <date>.** Give the counts: public pages, how many are in the sitemap, and how many are linked but not in it. Then add one or two sentences on the overall state and the biggest lever.

**Ranked suggestions**

| # | Suggestion | Pages | Impact | Reach | Effort | Score |
|---|---|---|---|---|---|---|

**Details**: one numbered entry per row, in the same order:
- **Why:** one or two sentences on what it costs in search, specific to the page.
- **Fix:** concrete, naming the file and the change. Write proposed titles, descriptions and headings in full, in the house voice, with their measured lengths.
- **Note**, only when it applies: whether it needs a decision, waits on facts (and who must supply them), or conflicts with a rule in CLAUDE.md.

**Page targets**: a table of every public page with its target query and either "ok" or the numbers of the suggestions that touch it. This shows nothing was skipped.

**Not covered**: rankings, impressions and click-through, unless the user supplied Search Console data; backlinks; old URLs that 404 (Search Console's Not found (404) report); competitors' pages unless you searched; and real-world speed (the crawl is local, so run PageSpeed Insights on the live URL, which shows field data once Chrome has enough visits).

Don't stop to ask questions before the report; put open questions in the Notes. If the team will read it, offer once to publish the report as a page.

## Rules that shape the suggestions

- **Production only.** The preview's `noindex`, `/Website/` prefix and `Disallow: /` are intentional. Never flag them.
- **House voice for every proposed line** (CLAUDE.md, Voice and tone). Titles keep the site's pattern and its title case: "<What it is> | Assetas", under 60 characters. Descriptions run 120–160 characters, name the record types or regulations, and carry no call to action. Headings are sentence case. No hype words.
- **Never invent** stats, clients, quotes, certifications or regulatory claims, and don't add schema properties the page doesn't show, such as ratings or reviews. If a fix needs a fact the site doesn't state, write a placeholder and say who must supply it.
- **H1s** keep the house patterns: "Where X meets Y.", or a two-voice headline run. The home H1 is the company tagline, repeated as `footerTagline` in nav.json, so changing it is a decision. When an H1 misses the target query, put the query in the title, the description, the H1's softer second voice or the first H2 before you propose changing the H1. If changing it is still worth it, mark it as a decision, and note that its share card must be redrawn.
- **The site's structure is decided:** the menu groups and their pages in nav.json, with one page per industry, program and module. Resolve overlap by giving each page its own target query and linking between them, not by merging, splitting or moving pages. Any of those is a decision.
- **URLs stay stable.** Don't propose renaming a working URL for keywords. GitHub Pages has no server redirects and the site dropped its meta-refresh redirect pages, so a moved URL returns 404 and loses whatever it ranked for. Bringing a redirect page back is a decision.
- **Not worth suggesting:** meta keywords, keyword-density targets, FAQ or HowTo markup for rich results (Google stopped showing FAQ results for most sites and dropped HowTo in 2023), and "start a blog" without a named query and page.
- **The repo is public.** Keep the report and its data out of the repo, and don't commit them; `collect.mjs` refuses an `--out` inside the repo.

## After the review

When the user picks suggestions, make those changes in the templates and front matter. Copy rewrites are separate tasks under CLAUDE.md, so rewrite page text only for the items the user chose. Then:

1. Measure every changed title and description with `measure.mjs`.
2. Rerun `node tools/og-images.mjs <slug>` for each page whose H1 changed, and commit the cards.
3. Rerun `collect.mjs --pages <changed pages>` and confirm the flags you fixed are gone.
4. Run `npm run check` (see CLAUDE.md, Commands, for the port).

Tell the user which picked items wait on facts or a decision, so they can track them. If the review shows a check here is wrong or missing, fix this skill in the same change.
