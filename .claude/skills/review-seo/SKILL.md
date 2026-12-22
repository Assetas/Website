---
name: review-seo
description: Reviews the Assetas website for organic search, the whole site or chosen pages, and returns one list of improvements ranked by impact, reach, and effort. Covers indexing and canonicals, the sitemap and internal links, the query each page should rank for, titles, descriptions and headings, content depth, structured data, page weight, AI search, and live URLs a deploy would break. Use whenever the user asks for an SEO review, audit or check, asks how to rank higher, get more organic traffic, or show up in Google, AI Overviews or ChatGPT, asks about titles, meta descriptions, keywords, schema or the sitemap across pages, or brings Search Console or GA4 data to act on. Not for rewriting one page's copy.
---

# SEO review

Review the production build of www.assetas.com and return one ranked list of suggestions. Change no site files until the user picks from it.

CLAUDE.md governs every suggestion, above all its Features, Design rules, and Voice and tone sections. This skill adds only what CLAUDE.md doesn't say. Where the two disagree, follow CLAUDE.md and say so at the end of the report.

## 1. Set the scope

- **Whole site** (the default): every public page. A page is public when it is indexable in production and either in the sitemap or linked from another page.
- **Named pages:** the same review for those pages only. Still read the site-level facts, because links, duplicates, and competing pages are site-wide.
- **One topic** ("are our titles OK?", "check the schema"): collect the facts, work only the checklist items on that topic, and answer in the report's form without the Page targets table.

## 2. Collect the facts

Run `git pull --rebase` (if uncommitted work blocks it, go on without it), then this from the repo root in the Bash tool. The output folder must be outside the repo, which is public; use the scratchpad if you have one.

```bash
node .claude/skills/review-seo/collect.mjs --out "<scratchpad>/seo"
```

The script builds with `SITE_ENV=production` into `<out>/site`, serves that build the way GitHub Pages does, and loads every page in a phone viewport, because Google indexes the mobile render. Every other host is blocked, so the crawl never counts as GA4 traffic. It takes under a minute and writes:

- **`report.md`:** site-level findings, then one block per page. For a whole-site review, read all of it with the Read tool, every part if it comes in parts. Bash cuts long output short, and you can't see that two pages compete if you read only one.
- **`text/<page>.txt`:** each page's visible text. Open one when its block doesn't settle a question.
- **`pages.json`:** every link, image, and video. Too big to read: query it with `node -e`.

For named pages, add `--pages home,ldar,emissions`, without leading slashes, because Git Bash rewrites them. It limits the page blocks; the crawl still covers the whole site. `--no-domain` skips the live sitemap, for offline use.

If Chromium is missing, run `npx playwright install chromium`. If the build fails, report the error and stop. Never review the preview build instead: its `noindex`, `/Website/` prefix, and `Disallow: /` are intentional.

The report's "Built from" line shows uncommitted files and commits that aren't on `origin/main`. If there are any, tell the user the review covers work that isn't live yet.

## 3. Review

Work through [references/checklist.md](references/checklist.md) from top to bottom. It is ordered by impact, says where each fact sits in the report, and ends with how to use Search Console and GA4 data if the user gives you any. Review in your own context, not in subagents: targets, competing pages, and links are judged across the whole site.

1. **Site level:** the report's first section.
2. **Page by page:** name the one query each page should win (its *target query*), then check the title, H1, description, lead, depth, and inbound links against it.

The report's flags are leads, not findings. Confirm each one in the page's text file or template before it becomes a suggestion. `title terms`, for one, can't see synonyms.

### Target queries

- **Start from the current title.** Titles were written to name each page's query, so the title is the last decided target. Keeping it stable from one review to the next avoids churn.
- **Propose another target only when the current one is clearly wrong:** another page holds it, the page doesn't deliver it, or readers don't search that way. Mark it as a decision.
- **One query per page, never shared.** Home targets the brand plus the head category. Platform pages take the software category, Industry pages the category plus the industry, and Program pages the regulation or program plus "software". Resources guides take the informational query ("SPCC rule map", "state emissions inventory requirements") and leave the software query to the page they support.
- **Use the reader's words:** "LDAR software", "SPCC plan software", "OOOOb compliance", "municipal asset management software".
- **Never quote search volume or difficulty,** because there is no keyword tool here. When a target is uncertain, or the user asks about demand or competitors, search the few queries that matter most and say what ranks today.

## 4. Score and rank

**Score = Impact × Reach ÷ Effort**, to one decimal. Rank by score, and break ties by impact. Calculate and sort with `node -e`, not by eye.

- **Impact:** 5 indexing, or URLs that 404 while they rank · 4 what a page can rank for (target, intent, competing pages, depth) · 3 links, structured data, and the title and description as the search snippet · 2 page experience and share cards · 1 hygiene.
- **Reach:** 3 every page (a template), the home page, or five or more money pages · 2 one to four money pages, or three or more guides · 1 anything less.
- **Effort:** 1 a front-matter or template line, or one sentence on one page · 2 a section of copy, the same edit on several pages, a component, or new structured data · 3 new content or media, or anything that waits on facts or a decision from someone else.

*Money pages* are home, `/pricing`, and every page in the Industries, Programs, and Platform menus of `src/_data/nav.json`, each menu's own page included. *Guides* are the pages in the Resources menu. When a fix touches several kinds of page, take the highest reach that applies.

- **Merge findings that share a fix:** eight long descriptions are one row that lists eight pages.
- **Fold anything that scores under 1 into one "Hygiene" row.** Never drop a confirmed finding to keep the list short.
- **There is no target number of rows.** Don't pad the list where the site is already sound.
- **Cheap fixes rise by design:** a one-line template change at impact 2 can outrank a rewrite at impact 4. When that happens near the top, say so, so the order doesn't look like a mistake.

## 5. Report

First measure every title, description, heading, and anchor you propose. Counts by eye come out wrong, so aim for about 55 characters in a title and 145 in a description, then rewrite until every line reads ok:

```bash
node .claude/skills/review-seo/measure.mjs <<'EOF'
title: LDAR Software for OOOOb & Subpart W Programs | Assetas
description: LDAR surveys dispatched offline, then repair attempts, repairs, and verification on one record for every site, mapped to NSPS OOOOb, state rules, and subpart W.
EOF
```

Then answer in chat, in the shape below. The user sees only this report, not the crawl or your notes, so put in every confirmed finding with the evidence for it. Don't stop to ask questions first: open questions go in the Notes.

**SEO review: production build, <date>.** The commit, the number of public pages, how many are in the sitemap, and how many are linked but not in it. Then one or two sentences on the overall state and the biggest lever.

**Ranked suggestions**

| # | Suggestion | Pages | Impact | Reach | Effort | Score |
|---|---|---|---|---|---|---|

**Details:** one numbered entry per row, in the same order.
- **Why:** what it costs in search, specific to the page, with the fact that shows it.
- **Fix:** the file and the change. Write proposed titles, descriptions, and headings in full, with their measured lengths.
- **Note**, only when it applies: it needs a decision, it waits on facts (say who must supply them), or it conflicts with a rule in CLAUDE.md.

**Page targets:** a table with one row for each page in scope: its target query, then "ok" or the numbers of the suggestions that touch it. Check that no page is missing and no query appears twice.

**Not covered:** whatever this review couldn't see. Without Search Console data, that is rankings, impressions, click-through, and the old URLs Google still requests. Always: backlinks, competitors' pages unless you searched, and real-world speed, because the crawl is local (PageSpeed Insights on the live URL shows field data).

If other people will read the report, offer once to publish it as a page. Keep the report and its data out of the repo.

## Limits on what to suggest

- **Never invent** a stat, client, quote, certification, or regulatory claim, and never add structured data for something the page doesn't show, such as ratings. If a fix needs a fact the site doesn't state, write a placeholder and say who must supply it.
- **H1s keep their system's pattern** (CLAUDE.md, the H1 row under Voice and tone). When an H1 misses the target query, first try the title, the description, the H1's softer second voice, or the first H2. Changing the bold statement is a decision. So is any change to the home H1, which is the company tagline and `footerTagline` in nav.json.
- **The site's structure is decided:** one page per industry, program, module, and guide, in the menus of nav.json. When pages overlap, give each its own query and link them. Merging, splitting, or moving pages is a decision.
- **URLs stay as they are.** The site has no redirects, so a renamed page returns 404 and loses what it ranked for. Bringing back a redirect page is a decision.
- **Client logos stay anonymous:** their empty `alt` and the `robots.txt` block on `/static/img/logos/` are deliberate.
- **Not worth suggesting:** meta keywords, keyword density, FAQ or HowTo markup (Google no longer shows either result), `llms.txt` or other files and markup for AI (Google says it ignores them), and "start a blog" without a named query and page.

## After the review

When the user picks suggestions, change only those, in the templates and front matter. Then:

1. Measure every changed title, description, and heading with `measure.mjs`.
2. Do what CLAUDE.md's "When you change one thing, change the other" table asks: a new H1 needs its share card redrawn, and a changed guide needs its PDF rebuilt.
3. Rerun `collect.mjs --pages <changed pages>` and confirm that the flags you fixed are gone.
4. Run `npm run check` (CLAUDE.md, Commands, has the port).
5. Leave the work uncommitted, and list the picked items that still wait on facts or a decision.

If the review showed that a check in this skill is wrong, stale, or missing, fix the skill in the same change.
