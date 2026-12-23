---
name: review-seo
description: Reviews the Assetas website for organic search and AI answers, the whole site or chosen pages, and returns one ranked list of the changes that would help most. Covers indexing and crawler access, canonicals, the sitemap and internal links, the query each page should win, the questions it should answer, titles, descriptions and headings, content depth, structured data, page weight, and live URLs a deploy would break. Use whenever the user asks for an SEO, AEO or GEO review, audit or check, asks how to rank higher, get more organic traffic, or be found, cited or scraped by Google, AI Overviews, ChatGPT, Copilot, Claude or Perplexity, asks about titles, meta descriptions, keywords, schema, robots.txt or the sitemap across pages, or brings Search Console, Bing or GA4 data to act on. Not for rewriting one page's copy.
---

# SEO and AI search review

Review the production build of www.assetas.com and return one ranked list of the changes most likely to bring the right visitors from search and AI answers. Change no site files until the user picks from it.

CLAUDE.md and its two rule files, `.claude/rules/voice.md` and `.claude/rules/design.md`, govern every suggestion. Read both rule files before you propose copy or layout. This skill adds only what they don't say. Where they disagree with it, follow them and say so at the end of the report.

## 1. Set the scope

- **Whole site** (the default): every public page. A page is public when it is indexable in production and either in the sitemap or linked from another page.
- **Named pages:** the same review for those pages only. Still read the site-level facts, because links, duplicates, and competing pages are site-wide.
- **One topic** ("are our titles OK?", "can ChatGPT read our site?"): collect the facts, work only the checklist items on that topic, and answer in the report's form without the Page targets table.

## 2. Collect the facts

Run `git pull --rebase` (if uncommitted work blocks it, go on without it), then this from the repo root in the Bash tool. The output folder must be outside the repo, which is public; use the scratchpad if you have one.

```bash
node .claude/skills/review-seo/collect.mjs --out "<scratchpad>/seo"
```

The script builds with `SITE_ENV=production` into `<out>/site`, serves that build the way GitHub Pages does, and loads every page in a phone viewport, because Google indexes the mobile render. Every other host is blocked, so the crawl never counts as GA4 traffic. It takes about half a minute and writes:

- **`report.md`:** site-level findings, then one block per page. For a whole-site review, read all of it once with the Read tool, every part if it comes in parts. Bash cuts long output short, and you can't see that two pages compete if you read only one.
- **`text/<page>.txt`:** each page's text, with FAQ answers and collapsed register rows included. Open one when its block doesn't settle a question.
- **`pages.json`:** every link, image, video, heading, and JSON-LD object. Too big to read: query it with `node -e`.

For named pages, add `--pages home,ldar,emissions`, without leading slashes, because Git Bash rewrites them. It limits the page blocks; the crawl still covers the whole site. `--no-domain` skips the live sitemap, for offline use.

If Chromium is missing, run `npx playwright install chromium`. If the build fails, report the error and stop. Never review the preview build instead: its `noindex`, `/Website/` prefix, and `Disallow: /` are intentional.

The report's "Built from" line shows uncommitted files and commits that aren't on `origin/main`. If there are any, tell the user the review covers work that isn't live yet.

For a whole-site review, also fetch [Google's documentation changelog](https://developers.google.com/search/updates) while the script runs (through the web-fetch agent if you have no fetch tool), and read only the entries newer than the date at the top of the checklist. An entry that changes a check wins over the checklist.

## 3. Review

[references/checklist.md](references/checklist.md) lists what to check, ordered by impact, with where each fact sits in the report. It ends with how to use Search Console, Bing, and GA4 data if the user gives you any. Review in your own context, not in subagents: targets, competing pages, and links are judged across the whole site.

1. **Site level:** the report's first section.
2. **Targets:** name the one query each page should win (its *target query*), then check the title, H1, description, lead, depth, and inbound links against it.
3. **Questions:** for each money page and guide (section 4 defines both), write down the three to five questions its reader would put to a search engine or an AI assistant around that query: what the rule requires, who it reaches, how often, what the record must hold, what the software does, what it costs, what it connects to. Then find the passage that answers each one, in the `questions` line and the text file. A question with no answer, or with one only a reader of the whole page could piece together, is a finding. On this site these gaps usually matter more than anything technical.
4. **What ranks today:** for a whole-site review, search the web for up to ten target queries, the ones that matter most or are least certain, all in one turn. For named pages, search each page's own. Note what kind of page answers (product, guide, list, agency), and what those pages cover that ours doesn't. The search tool isn't Google, so never report a position from it.

The report's flags are leads, not findings. Confirm each one in the page's text file or template before it becomes a suggestion. `title terms`, for one, can't see synonyms.

### Target queries

- **Start from the current title.** Titles were written to name each page's query, so the title is the last decided target. Keeping it stable from one review to the next avoids churn.
- **Propose another target only when the current one is clearly wrong:** another page holds it, the page doesn't deliver it, or readers don't search that way. Mark it as a decision.
- **One query per page, never shared.** Home targets the brand plus the head category. Platform pages take the software category, Industry pages the category plus the industry, and Program pages the regulation or program plus "software". Resources guides take the informational query ("SPCC rule map", "state emissions inventory requirements") and leave the software query to the page they support.
- **Use the reader's words:** "LDAR software", "SPCC plan software", "OOOOb compliance", "municipal asset management software".
- **Never quote search volume or difficulty,** because there is no keyword tool here.

## 4. Rank

Before a finding becomes a row, say in one sentence what would change in search or AI answers if it were fixed. If you can't, it is housekeeping.

**Score = Impact × Reach.** Rank by score, then by impact, then by the smaller effort.

- **Impact:** 5 a page can't be found, read, or quoted at all (indexing, a blocked crawler, text missing from the HTML), or a URL that ranks would 404 · 4 what a page can rank or be cited for (target, intent, competing pages, unanswered questions, depth, proof) · 3 links, structured data, dates, and the title and description as the search snippet · 2 page experience and share cards · 1 hygiene.
- **Reach:** 3 every page (a template), the home page, or five or more money pages · 2 one to four money pages, or three or more guides · 1 anything less. When a fix touches several kinds of page, take the highest that applies.
- **Effort** (shown, not scored, so a cheap template fix can't outrank a real gap): *small*, a front-matter or template line, or one sentence on one page · *medium*, a section of copy, the same edit on several pages, a component, or new structured data · *large*, new content or media, or anything that waits on facts or a decision from someone else.
- **Evidence:** *data* (Search Console, Bing, or GA4 numbers) · *documented* (Google, Microsoft, or the AI company says so) · *judgment*. Say which, and never present a judgment as a known ranking factor.

*Money pages* are home, `/pricing`, and every page in the Industries, Programs, and Platform menus of `src/_data/nav.json`, each menu's own page included. *Guides* are the pages in the Resources menu.

- **The table holds impact 3 to 5.** Everything at impact 1 or 2 goes in Housekeeping, unless field data shows pages failing Core Web Vitals; that is impact 3.
- **Merge findings that share a fix:** eight long descriptions are one row that lists eight pages.
- **There is no target number of rows.** Never drop a confirmed finding to keep the list short, and don't pad it where the site is already sound. A short table is a good result.

## 5. Report

First measure every title, description, heading, and anchor you propose. Counts by eye come out wrong, so aim for about 55 characters in a title and 145 in a description, then rewrite until every line reads ok:

```bash
node .claude/skills/review-seo/measure.mjs <<'LINES'
title: LDAR Software for OOOOb & Subpart W Programs | Assetas
description: LDAR surveys dispatched offline, then repair attempts, repairs, and verification on one record for every site, mapped to NSPS OOOOb, state rules, and subpart W.
LINES
```

Then answer in chat, in the shape below. The user sees only this report, not the crawl or your notes, so put in every confirmed finding with the evidence for it. Don't stop to ask questions first: open questions go in the Notes.

**SEO and AI search review: production build, <date>.** The commit, the number of public pages, how many are in the sitemap, and how many are linked but not in it. Then two or three sentences: the overall state, the biggest lever, and which rows to do first for the least effort.

**Ranked suggestions**

| # | Suggestion | Pages | Helps | Score | Effort | Evidence |
|---|---|---|---|---|---|---|

*Helps* is search, AI answers, or both. Write the score with its parts: "12 (4 × 3)".

**Details:** one numbered entry per row, in the same order.
- **Why:** what it costs today, specific to the page, with the fact that shows it.
- **Fix:** the file and the change. Write proposed titles, descriptions, and headings in full, with their measured lengths. For an unanswered question, write the question and the answer itself, from facts the site already states.
- **Note**, only when it applies: it needs a decision, it waits on facts (say who must supply them), or it conflicts with a rule in CLAUDE.md or a rule file.

**Housekeeping:** the impact 1 and 2 findings, one line each: the page, the fact, the fix.

**Page targets:** a table with one row for each page in scope: its target query, then "ok" or the numbers of the suggestions that touch it. Check that no page is missing and no query appears twice.

**Not covered:** whatever this review couldn't see. Without data from the user, that is rankings, impressions, click-through, AI citations, and the old URLs Google still requests; name the report that shows each (checklist, last section). Always: backlinks and mentions on other sites, and real-world speed, because the crawl is local (PageSpeed Insights on the live URL shows field data).

If other people will read the report, offer once to publish it as a page. Keep the report and its data out of the repo.

## Limits on what to suggest

- **Never invent** a stat, client, quote, certification, or regulatory claim, and never add structured data for something the page doesn't show, such as ratings. If a fix needs a fact the site doesn't state, write a placeholder and say who must supply it.
- **Write for the reader, not the crawler.** An answer belongs on the page that owns its topic. Pages made one per question or per wording break Google's scaled content policy.
- **H1s keep their system's pattern** (`voice.md`, the H1 rows under Patterns). When an H1 misses the target query, first try the title, the description, the H1's softer second voice, or the first H2. Changing the bold statement is a decision. So is any change to the home H1, which is the company tagline.
- **The site's structure is decided:** one page per industry, program, module, and guide, in the menus of nav.json. When pages overlap, give each its own query and link them. Merging, splitting, moving, or adding pages is a decision; propose a new page only with its query, its reader, and what ranks for it today.
- **URLs stay as they are.** The site has no redirects, so a renamed page returns 404 and loses what it ranked for. Bringing back a redirect page is a decision.
- **Client logos stay anonymous:** their empty `alt` and the `robots.txt` block on `/static/img/logos/` are deliberate.
- **Not worth suggesting:** meta keywords, keyword density, a word count, FAQ or HowTo markup (Google shows neither result), `llms.txt` or special files and markup for AI (Google ignores them, and the AI companies' crawler docs don't mention them), copy rewritten or chopped up for AI, or "start a blog".

## After the review

When the user picks suggestions, change only those, in the templates and front matter. Then:

1. Measure every changed title, description, and heading with `measure.mjs`.
2. Do what CLAUDE.md's "When you change one thing, change the other" table asks: a new H1 needs its share card redrawn, and a changed guide needs its PDF rebuilt.
3. Rerun `collect.mjs --pages <changed pages>` and confirm that the flags you fixed are gone.
4. Run `npm run check` (CLAUDE.md, Commands, has the port).
5. Leave the work uncommitted, and list the picked items that still wait on facts or a decision.

If the review or the changelog showed that a check in this skill is wrong, stale, or missing, fix the skill in the same change, and move the checklist's date forward once you have read the changelog up to it.
