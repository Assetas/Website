---
name: github-pages-usage
description: Measures how much of GitHub's limits this site uses, covering published site size, repo size, largest file in git history, deploy time, an estimate of monthly bandwidth, and the Trek release files. Use whenever the user asks about GitHub Pages usage, limits, quotas, bandwidth, hosting capacity, or the size of the site or repo, asks whether a video, PDF, or other large file is safe to add or commit, or hits a push or deploy that fails on size or time. Not for page weight or speed, which review-seo covers.
---

# GitHub Pages usage

Measure the site against GitHub's limits and say how close it is. This is a check: change and commit nothing unless the user asks.

## Measure

From the repo root:

```bash
node .claude/skills/github-pages-usage/usage.mjs
```

It takes a few seconds and leaves `_site/` and any running dev server alone. It prints a table, then what drives the numbers.

Uncommitted files count. To judge a file the user wants to add, bring it in with `tools/import-media.mjs`, then run the script. Do this before the commit: git keeps every version, so a file that is committed and later deleted or compressed still counts toward the repo.

## Report

The user doesn't see the script's output, so put what matters in your answer:

1. The answer to their question, in a sentence or two. For a general check, that is whether anything is over half of its limit, and which limit is closest.
2. The table, as printed.
3. For each **over half** row, what drives it and one fix. If there are none, suggest nothing.
4. Any failed row, with its reason and what would fix it (`npm ci`, `gh auth login`).

Take percentages and estimates from the script. If you need another figure, calculate it with `node -e`.

## What the numbers mean

- **Hard limits:** a push with a file over 100 MiB is rejected, a deploy that runs past 10 minutes fails, and a published site can't be larger than 1 GB.
- **Soft limits:** the repo's 1 GB is a recommendation. Past 100 GB of bandwidth in a month, GitHub may email or stop serving the site.
- **Bandwidth is an estimate.** It assumes every view downloads the page's videos in full and leaves out images, PDFs, and repeat visits served from cache. For a better one, multiply each page's monthly GA4 views, if the user can supply them, by its figure on the "Video per page view" line.
- **Not limits here:** Pages' 10 builds an hour, because the site deploys through its own workflow, and downloads of release files, which don't count toward bandwidth or repo size.

## Fixes

- **Site or bandwidth:** import the largest videos again from the originals with a higher `--crf` (the default is 28).
- **A file too large for git:** publish it on a GitHub Release and link to it, as the Trek apps do.
- **Repo:** only rewriting history shrinks it, and that needs a force-push, which CLAUDE.md rules out. Present it as the user's decision.
- **Deploy:** look at the slow run's log first. The build job is separate and has its own timeout in `deploy.yml`.
