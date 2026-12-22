// Measures this site against GitHub's limits and prints a Markdown table, then what drives each number.
//
//   node .claude/skills/github-pages-usage/usage.mjs
//
// Read-only. Needs the npm packages (npm ci) and a signed-in gh. A measurement that fails gets a "failed" row
// with the reason, the others still print, and the exit code is 1.
//
// - Site: a clean production build in a temp folder, deleted at the end. _site/ is neither used (the build never
//   deletes old files from it, so it holds pages the site no longer has) nor touched (a dev server may be serving
//   it). Uncommitted files count.
// - Largest file: every version in this branch's and GitHub's history, plus uncommitted files.
// - Deploy: only the workflow's deploy job, which is what the 10 minutes apply to. The build job is shown apart.
// - Bandwidth: GitHub reports none, so this is how many page views would use it up, counting only each page's
//   videos at full size.
//
// Limits, also listed under Hosting in CLAUDE.md (change both):
//   https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
//   https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const REPO = "Assetas/Website";
const RUNS = 20; // deploys to look back over
const GB = 1e9, MB = 1e6, MIB = 1024 ** 2; // GitHub states the Pages and repo limits in GB, the file limit in MiB
const LIMIT = { site: GB, repo: GB, file: 100 * MIB, deploy: 600, bandwidth: 100 * GB };
const FLAG_AT = 0.5; // also where git starts to warn about a file (50 MiB)

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const exec = promisify(execFile);
const run = async (cmd, args, opts = {}) => (await exec(cmd, args, { cwd: root, maxBuffer: 64 * MIB, ...opts })).stdout;
const gh = async (...args) => JSON.parse(await run("gh", args));
const mb = (bytes) => `${(bytes / MB).toFixed(1)} MB`;
const sum = (list) => list.reduce((a, b) => a + b, 0);
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)];
// Eleventy names the broken file on the lines after its first, so keep three.
const reason = (e) => String(e.stderr || e.message).replaceAll("[11ty]", "").replaceAll("|", "/").split("\n")
  .map((l) => l.trim()).filter(Boolean).slice(0, 3).join(" ").slice(0, 300);

async function measureSite() {
  const eleventy = join(root, "node_modules/@11ty/eleventy/cmd.cjs");
  if (!existsSync(eleventy)) throw new Error("Eleventy isn't installed; run npm ci");
  const dir = await mkdtemp(join(tmpdir(), "pages-usage-"));
  try {
    await run(process.execPath, [eleventy, `--output=${dir}`, "--quiet"],
      { env: { ...process.env, SITE_ENV: "production" } });
    const files = [];
    for (const name of await readdir(dir, { recursive: true })) {
      const s = await stat(join(dir, name));
      if (s.isFile()) files.push({ path: "/" + name.replaceAll("\\", "/"), size: s.size });
    }
    const size = new Map(files.map((f) => [f.path, f.size]));
    const videoPages = [];
    for (const { path } of files.filter((f) => f.path.endsWith(".html"))) {
      const html = await readFile(join(dir, path), "utf8");
      const videos = new Set([...html.matchAll(/\ssrc="(\/[^"?#]+\.mp4)/g)].map((m) => m[1]));
      if (videos.size) videoPages.push({ page: path.replace(/(index)?\.html$/, ""), bytes: sum([...videos].map((v) => size.get(v) ?? 0)) });
    }
    return { files, videoPages: videoPages.sort((a, b) => b.bytes - a.bytes) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function largestFile() {
  let top = { size: 0, path: "" };
  const consider = (size, path) => { if (size > top.size) top = { size, path }; };
  const list = spawn("git", ["rev-list", "--objects", "HEAD", "--remotes=origin"], { cwd: root });
  const info = spawn("git", ["cat-file", "--batch-check=%(objecttype) %(objectsize) %(rest)"], { cwd: root });
  list.stdout.pipe(info.stdin);
  for await (const line of createInterface({ input: info.stdout })) {
    const m = line.match(/^blob (\d+) (.*)$/);
    if (m) consider(Number(m[1]), m[2]);
  }
  if (!top.size) throw new Error("git listed no files");
  const uncommitted = (await run("git", ["ls-files", "-m", "-o", "--exclude-standard", "-z"])).split("\0").filter(Boolean);
  for (const path of uncommitted) {
    const s = await stat(join(root, path)).catch(() => null); // null: a deleted file
    if (s) consider(s.size, `${path}, uncommitted`);
  }
  return top;
}

async function deployTimes() {
  const runs = (await gh("run", "list", "-R", REPO, "--workflow", "deploy.yml", "--branch", "main", "--status", "completed",
    "--limit", String(RUNS), "--json", "databaseId,event,conclusion")).filter((r) => r.event !== "pull_request");
  const jobs = (await Promise.all(runs.map((r) => gh("api", `repos/${REPO}/actions/runs/${r.databaseId}/jobs`)))).flatMap((r) => r.jobs);
  const seconds = (name) => jobs.filter((j) => j.name === name && j.conclusion !== "skipped")
    .map((j) => (Date.parse(j.completed_at) - Date.parse(j.started_at)) / 1000);
  const times = { deploy: seconds("deploy"), build: seconds("build"), failed: runs.filter((r) => r.conclusion !== "success").length, runs: runs.length };
  if (!times.deploy.length) throw new Error("no deploy job found in the recent runs");
  return times;
}

async function release() {
  const tag = (await readFile(join(root, "src/_data/site.js"), "utf8")).match(/trek-v[\d.]*\d/)?.[0];
  if (!tag) throw new Error("no trek-v tag in src/_data/site.js");
  return { tag, assets: (await gh("release", "view", tag, "-R", REPO, "--json", "assets")).assets };
}

const settle = (p) => p.then((value) => ({ value }), (e) => ({ error: reason(e) }));
const [site, repo, file, deploy, trek, commit, dirty] = await Promise.all([
  settle(measureSite()),
  settle(gh("api", `repos/${REPO}`).then((r) => r.size * 1024)),
  settle(largestFile()),
  settle(deployTimes()),
  settle(release()),
  run("git", ["rev-parse", "--short", "HEAD"]),
  run("git", ["status", "--porcelain"]),
]);

const uncommitted = dirty.split("\n").filter(Boolean).length;
console.log(`Measured ${new Date().toLocaleDateString("en-CA")} at commit ${commit.trim()}${uncommitted ? `, plus ${uncommitted} uncommitted changes` : ""}.\n`);

const row = (name, result, used, text) => {
  if (result.error) return console.log(`| ${name} | failed: ${result.error} | | |`);
  const share = used(result.value);
  console.log(`| ${name} | ${text(result.value)} | ${share < 0.01 ? "under 1" : Math.round(share * 100)}% | ${share >= FLAG_AT ? "**over half**" : "ok"} |`);
};
const total = (v) => sum(v.files.map((f) => f.size));
console.log("| Limit | Now | Used | Status |\n|---|---|---|---|");
row("Published site, 1 GB", site, (v) => total(v) / LIMIT.site, (v) => `${mb(total(v))} in ${v.files.length} files`);
row("Repo, 1 GB recommended", repo, (v) => v / LIMIT.repo, mb);
row("Largest file in git, 100 MiB", file, (v) => v.size / LIMIT.file, (v) => `${(v.size / MIB).toFixed(1)} MiB (${v.path})`);
row("Deploy, 10 min", deploy, (v) => Math.max(...v.deploy) / LIMIT.deploy,
  (v) => `longest ${Math.max(...v.deploy)} s, median ${median(v.deploy)} s, last ${v.deploy.length} deploys`);
if (site.error) console.log("| Bandwidth, 100 GB a month | failed: the estimate needs the site build | | |");
else if (site.value.videoPages.length) {
  const pages = site.value.videoPages;
  const views = (bytes) => Math.floor(LIMIT.bandwidth / bytes / 1000) * 1000;
  const average = sum(pages.map((p) => p.bytes)) / pages.length;
  console.log(`| Bandwidth, 100 GB a month | not reported; room for about ${views(average).toLocaleString("en-US")} views of an average video page | unknown | estimate |`);
}

if (site.value) {
  const { files, videoPages } = site.value;
  const byType = new Map();
  for (const f of files) {
    const ext = extname(f.path).slice(1) || "other";
    const t = byType.get(ext) ?? { ext, n: 0, size: 0 };
    byType.set(ext, { ext, n: t.n + 1, size: t.size + f.size });
  }
  const types = [...byType.values()].sort((a, b) => b.size - a.size);
  console.log(`\nSite by type: ${types.slice(0, 5).map((t) => `${t.ext} ${mb(t.size)} (${t.n})`).join(", ")}`);
  console.log(`Largest published files: ${[...files].sort((a, b) => b.size - a.size).slice(0, 5).map((f) => `${f.path} ${mb(f.size)}`).join(", ")}`);
  console.log(`Video per page view: ${videoPages.map((p) => `${p.page} ${mb(p.bytes)}`).join(", ")}`);
}
if (deploy.value) {
  const { build, failed, runs } = deploy.value;
  console.log(`Build job, not part of the deploy limit: longest ${Math.max(...build)} s, median ${median(build)} s. ${failed} of the last ${runs} runs on main failed.`);
}
console.log(trek.error ? `Trek release: failed: ${trek.error}`
  : `Trek release ${trek.value.tag}, 2 GB per file: ${trek.value.assets.map((a) => `${a.name} ${mb(a.size)}, ${a.downloadCount} downloads`).join("; ")}`);

if ([site, repo, file, deploy, trek].some((r) => r.error)) process.exitCode = 1;
