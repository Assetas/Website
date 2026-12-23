// Collects the facts for an SEO review of the production build.
//
//   node .claude/skills/review-seo/collect.mjs --out <dir> [--pages home,ldar,emissions] [--no-domain]
//
// Builds the site with SITE_ENV=production into <out>/site (the repo's _site/ is left alone), serves
// it the way GitHub Pages does (extensionless URLs, 404.html with a 404 status), and loads every built
// page in a phone viewport, a few at a time, with every other host blocked, analytics included. Writes
// <out>/report.md (site-level findings, then one block per page), <out>/pages.json (everything collected)
// and <out>/text/<slug>.txt (each page's main text, with every closed <details> opened, because crawlers
// read the FAQ answers and register rows inside). <out> must be outside the repo, which is public.
// Unless --no-domain, it also reads the live https://www.assetas.com/sitemap.xml and lists the URLs a
// deploy of this build would add, and those it would 404.
import { execFileSync, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, devices } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; };
const out = resolve(opt("--out") || join(process.env.TEMP || process.env.TMPDIR || "/tmp", "assetas-seo"));
// The report is internal and the repo is public, so keep it (and the rmSync below) out of the repo.
const within = (a, b) => { const [x, y] = process.platform === "win32" ? [a.toLowerCase(), b.toLowerCase()] : [a, b]; return x === y || x.startsWith(y + sep); };
if (within(out, root)) { console.error(`--out ${out} is inside the repo, which is public. Choose a folder outside it.`); process.exit(1); }
// Git Bash rewrites arguments that start with "/" into Windows paths, so pages are also accepted
// without the slash ("ldar,spcc"), with "home" for the home page.
const only = opt("--pages") ? new Set(opt("--pages").split(",").map((p) => (/^(home|\/)$/i.test(p.trim()) ? "/" : norm(p.trim())))) : null;
const checkDomain = !args.includes("--no-domain");
const DOMAIN = "https://www.assetas.com/";
const TABS = 4; // pages crawled at once: about three times faster than one, with the same LCP and CLS
const OVERSIZED_MIN = 30 * 1024; // below this, a phone-sized copy saves too little to report (client logos)
const SCRIPT_WORDS_MIN = 50; // main-content words that only scripts add: fewer is a counter or a button label, not content
// The properties Google's docs require or recommend that this site could fill in. Ratings are left out: it has none to show.
const SCHEMA = {
  Organization: ["name", "url", "logo", "description", "sameAs", "address", "telephone"],
  Article: ["headline", "image", "author", "datePublished", "dateModified"],
  Dataset: ["name", "description", "license", "creator", "distribution"],
  SoftwareApplication: ["name", "offers", "applicationCategory", "operatingSystem"],
  VideoObject: ["name", "thumbnailUrl", "uploadDate", "description", "duration", "contentUrl"],
};

function norm(p) {
  // "/contact.html", "/contact/", "contact" -> "/contact"; "/" stays "/".
  let s = "/" + String(p).replace(/^\/+/, "").replace(/[?#].*$/, "");
  s = s.replace(/index\.html$/, "").replace(/\.html$/, "");
  if (s.length > 1) s = s.replace(/\/+$/, "");
  return s || "/";
}

// ---- 1. Production build ---------------------------------------------------------------------
const siteDir = join(out, "site");
rmSync(siteDir, { recursive: true, force: true });
mkdirSync(join(out, "text"), { recursive: true });
console.log(`Building production into ${siteDir} ...`);
const build = spawnSync(process.execPath, [join(root, "node_modules/@11ty/eleventy/cmd.cjs"), `--output=${siteDir}`, "--quiet"], {
  cwd: root, env: { ...process.env, SITE_ENV: "production" }, stdio: ["ignore", "inherit", "inherit"],
});
if (build.status !== 0) { console.error("Build failed."); process.exit(1); }

// ---- 2. Serve it like GitHub Pages -----------------------------------------------------------
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".xml": "application/xml", ".txt": "text/plain", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".ico": "image/x-icon", ".mp4": "video/mp4",
  ".webm": "video/webm", ".pdf": "application/pdf", ".woff2": "font/woff2" };
const fileFor = (urlPath) => {
  let p;
  try { p = decodeURIComponent(urlPath.split(/[?#]/)[0]); } catch { return null; }
  const base = resolve(siteDir, "." + p);
  if (base !== siteDir && !base.startsWith(siteDir + sep)) return null;
  const isFile = (f) => existsSync(f) && statSync(f).isFile();
  if (p.endsWith("/")) return isFile(join(base, "index.html")) ? join(base, "index.html") : null;
  if (isFile(base)) return base;
  if (isFile(base + ".html")) return base + ".html";
  if (isFile(join(base, "index.html"))) return join(base, "index.html");
  return null;
};
const server = createServer((req, res) => {
  const f = fileFor(req.url);
  if (!f) { res.writeHead(404, { "content-type": TYPES[".html"] }); res.end(readFileSync(join(siteDir, "404.html"))); return; }
  res.writeHead(200, { "content-type": TYPES[extname(f).toLowerCase()] || "application/octet-stream" });
  res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;
const bytesOf = (url) => {
  try { const u = new URL(url); if (u.origin !== origin) return 0; const f = fileFor(u.pathname); return f ? statSync(f).size : 0; } catch { return 0; }
};

// ---- 3. Site-level inputs --------------------------------------------------------------------
const robots = readFileSync(join(siteDir, "robots.txt"), "utf8").trim();
const sitemapXml = readFileSync(join(siteDir, "sitemap.xml"), "utf8");
const sitemapLocs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
const sitemap = new Set(sitemapLocs.map((l) => norm(new URL(l).pathname)));
const nav = JSON.parse(readFileSync(join(root, "src/_data/nav.json"), "utf8"));
// The site has no redirects (a moved URL returns 404); read redirects.json only if it comes back.
const redirectsFile = join(root, "src/_data/redirects.json");
const redirects = existsSync(redirectsFile) ? JSON.parse(readFileSync(redirectsFile, "utf8")) : [];
const redirectFrom = new Map(redirects.map((r) => [norm(r.from), norm(r.to)]));
const group = new Map();
for (const item of nav.header) {
  if (item.children?.length) { group.set(norm(item.url), item.label); for (const c of item.children) if (!group.has(norm(c.url))) group.set(norm(c.url), item.label); }
  else if (item.url && !group.has(norm(item.url))) group.set(norm(item.url), "Header");
}
for (const g of nav.footer) for (const l of g.links) if (l.url?.startsWith("/") && !group.has(norm(l.url))) group.set(norm(l.url), "Footer");
for (const l of nav.legal) if (!group.has(norm(l.url))) group.set(norm(l.url), "Legal");

// Every built HTML page is a candidate; links found while crawling add any the walk misses.
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (e.name === "static" ? [] : walk(join(d, e.name))) : e.name.endsWith(".html") ? [join(d, e.name)] : []);
const queue = [...new Set(["/", ...walk(siteDir).map((f) => norm(relative(siteDir, f).split(sep).join("/")))])];
const seen = new Set(queue);

// ---- 4. Crawl --------------------------------------------------------------------------------
const browser = await chromium.launch();
// Reduced motion so count-up stats read as written, not caught mid-count.
const ctx = await browser.newContext({ ...devices["Pixel 7"], reducedMotion: "reduce" });
// Keep the crawl on the local server, out of GA4. The site self-hosts its fonts and images, so layout and CLS stay real.
await ctx.route(/^https?:\/\//, (route) => (new URL(route.request().url()).origin === origin ? route.continue() : route.abort()));
const recs = new Map();

async function crawl(page, path) {
  const url = origin + (path === "/" ? "/" : path);
  const res = await fetch(url);
  const html = await res.text();
  const rec = { path, status: res.status, htmlBytes: Buffer.byteLength(html), inSitemap: sitemap.has(path), group: group.get(path) || null };
  recs.set(path, rec);
  if (path === "/404") { rec.kind = "404"; return; }
  const refresh = html.match(/http-equiv=["']refresh["'][^>]*content=["'][^"']*url=([^"']+)["']/i);
  if (refresh) { rec.kind = "redirect"; rec.to = norm(refresh[1]); return; }
  if (res.status !== 200) { rec.kind = "missing"; return; }
  rec.kind = "page";

  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(400);
  const d = await page.evaluate(async (served) => {
    const meta = (sel) => document.querySelector(sel)?.getAttribute("content") ?? null;
    const main = document.querySelector("main") || document.body;
    const count = (s) => (s.match(/[A-Za-z0-9][\w'’&.-]*/g) || []).length;
    const where = (el) => el.closest("main") ? "main" : el.closest("header, footer, nav") ? "nav" : "other";
    const anchor = (a) => (a.innerText || a.textContent.trim() || a.getAttribute("aria-label") || a.querySelector("img")?.alt || a.title || "").replace(/\s+/g, " ").trim();
    const lcp = await new Promise((r) => {
      let last = null;
      new PerformanceObserver((l) => { const e = l.getEntries(); last = e[e.length - 1]; }).observe({ type: "largest-contentful-paint", buffered: true });
      setTimeout(() => r(last && { tag: last.element?.tagName.toLowerCase() || null, url: last.url || null, size: last.size,
        lazy: last.element?.getAttribute?.("loading") === "lazy", fetchpriority: last.element?.getAttribute?.("fetchpriority") || null,
        text: last.url ? null : (last.element?.innerText || "").slice(0, 60) }), 300);
    });
    const cls = await new Promise((r) => {
      let sum = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) sum += e.value; }).observe({ type: "layout-shift", buffered: true });
      setTimeout(() => r(Math.round(sum * 1000) / 1000), 200);
    });
    const dpr = window.devicePixelRatio;
    const images = [...document.querySelectorAll("img")].map((img) => ({
      src: img.currentSrc || img.src, alt: img.getAttribute("alt"), where: where(img),
      sized: img.hasAttribute("width") && img.hasAttribute("height"), loading: img.getAttribute("loading"),
      natural: img.naturalWidth, shown: Math.round(img.getBoundingClientRect().width),
      // Vector images scale cleanly, so only raster images can be oversized.
      oversized: !/\.svg(\?|$)/i.test(img.currentSrc || img.src) && img.naturalWidth > 0 && img.getBoundingClientRect().width > 0
        && img.naturalWidth > img.getBoundingClientRect().width * dpr * 1.5,
    }));
    const videos = [...document.querySelectorAll("video")].map((v) => ({
      src: v.currentSrc || v.querySelector("source")?.src || v.src || null, poster: v.getAttribute("poster"),
      autoplay: v.autoplay, preload: v.getAttribute("preload"), where: where(v),
    }));
    const resources = performance.getEntriesByType("resource").map((r) => r.name);
    // Everything above is the page as it first loads. Now open every <details>, since innerText skips a closed one.
    // Dropping `name` first keeps an exclusive accordion from closing one row as the next opens.
    for (const el of main.querySelectorAll("details")) { el.removeAttribute("name"); el.open = true; }
    const text = main.innerText.replace(/\n{3,}/g, "\n\n").trim();
    const line = (el) => el.innerText.replace(/\s+/g, " ").trim();
    const mocks = [...main.querySelectorAll("[data-nosnippet]")];
    const headings = [...main.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((h) => ({ level: +h.tagName[1], text: line(h) }));
    const questions = [...new Set([...main.querySelectorAll("summary, h2, h3, h4, dt")].filter((el) => !el.closest("[data-nosnippet]")).map(line).filter((t) => /\?$/.test(t)))];
    // The first full sentence after the H1: a section head with its softer second voice, or a paragraph. It skips
    // mock-ups, lists, a guide's download panel with its disclaimer, and the closing band.
    const h1 = main.querySelector("h1");
    const lead = [...main.querySelectorAll("h2, p")].find((el) => (!h1 || h1.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
      && !el.closest("[data-nosnippet], [aria-hidden=true], li, figure, form, .resource-get, .cta-band") && count(el.innerText) >= 12);
    // Words in the served HTML against the finished page: most AI crawlers don't run JavaScript.
    const bare = (doc) => { const m = (doc.querySelector("main") || doc.body).cloneNode(true); m.querySelectorAll("script, style, template, noscript").forEach((el) => el.remove()); return count(m.textContent); };
    const scriptWords = bare(document) - bare(new DOMParser().parseFromString(served, "text/html"));
    return {
      lang: document.documentElement.lang || null,
      viewport: !!document.querySelector('meta[name="viewport"]'),
      title: document.title,
      description: meta('meta[name="description"]'),
      robots: meta('meta[name="robots"]'),
      canonical: document.querySelector('link[rel="canonical"]')?.href || null,
      og: { title: meta('meta[property="og:title"]'), description: meta('meta[property="og:description"]'),
        image: meta('meta[property="og:image"]'), url: meta('meta[property="og:url"]'), type: meta('meta[property="og:type"]') },
      twitter: meta('meta[name="twitter:card"]'),
      hreflang: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].length,
      jsonld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => {
        try { const j = JSON.parse(s.textContent); const g = Array.isArray(j) ? j : j["@graph"] || [j]; return { types: g.map((x) => x["@type"]).flat(), items: g }; }
        catch (e) { return { error: String(e.message) }; }
      }),
      headings,
      questions,
      lead: lead ? line(lead) : "",
      scriptWords,
      text,
      words: count(text),
      // Sample data in drawn mock-ups (.claude/rules/design.md, Snippets). Google honors the attribute on these three elements only.
      mockWords: mocks.filter((m) => !m.parentElement.closest("[data-nosnippet]")).reduce((n, m) => n + count(m.innerText || ""), 0),
      badNosnippet: mocks.filter((m) => !/^(div|span|section)$/i.test(m.tagName)).length,
      resources,
      links: [...document.querySelectorAll("a[href]")].map((a) => ({ href: a.href, text: anchor(a), where: where(a), rel: a.rel || null })),
      images,
      videos,
      css: [...document.querySelectorAll('head link[rel="stylesheet"]')].map((l) => l.href),
      syncScripts: [...document.querySelectorAll("head script[src]:not([async]):not([defer]):not([type=module])")].map((s) => s.src),
      lcp, cls,
    };
  }, html);
  Object.assign(rec, d);
  for (const img of rec.images) img.bytes = bytesOf(img.src);
  for (const v of rec.videos) v.bytes = v.src ? bytesOf(v.src) : 0;
  if (rec.lcp?.url) rec.lcp.bytes = bytesOf(rec.lcp.url);
  for (const img of rec.images) img.oversized &&= img.bytes >= OVERSIZED_MIN;
  // Everything the page loaded (CSS backgrounds, posters and fonts included), plus the lazy images and videos it would.
  const assets = new Set([...rec.resources, ...rec.images.map((i) => i.src), ...rec.videos.map((v) => v.src).filter(Boolean)]);
  delete rec.resources;
  rec.weight = { html: rec.htmlBytes, images: 0, videos: 0, other: 0 };
  for (const u of assets) rec.weight[/\.(webp|png|jpe?g|gif|svg|ico)$/i.test(u) ? "images" : /\.(mp4|webm)$/i.test(u) ? "videos" : "other"] += bytesOf(u);
  for (const l of rec.links) {
    try {
      const u = new URL(l.href);
      if (u.origin === origin) {
        l.internal = norm(u.pathname);
        const isPage = !/\.[a-z0-9]{2,5}$/i.test(u.pathname) || /\.html$/i.test(u.pathname);
        l.file = !isPage;
        if (isPage && !u.pathname.startsWith("/static/") && !seen.has(l.internal)) { seen.add(l.internal); queue.push(l.internal); }
      }
    } catch {}
  }
  writeFileSync(join(out, "text", (path === "/" ? "home" : path.slice(1).replace(/\//g, "__")) + ".txt"), rec.text);
  process.stdout.write(".");
}

// A page can add links to the queue while other tabs are idle, so a tab stops only when every tab is done.
let active = 0;
await Promise.all(Array.from({ length: TABS }, async () => {
  const page = await ctx.newPage();
  while (queue.length || active) {
    const path = queue.shift();
    if (!path) { await new Promise((r) => setTimeout(r, 50)); continue; }
    active++;
    try { await crawl(page, path); } finally { active--; }
  }
}));
console.log("");
await browser.close();
const pages = [...seen].map((p) => recs.get(p)); // in the order found, whichever tab finished first

// ---- 5. The domain's current URLs --------------------------------------------------------------
let domain = null;
if (checkDomain) {
  domain = { checked: [], missing: [], added: [], error: null };
  try {
    const locs = [];
    const read = async (url, depth) => {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; site-review)" }, redirect: "follow" });
      if (!r.ok) throw new Error(`${url} returned ${r.status}`);
      const xml = await r.text();
      const found = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
      if (/<sitemapindex/i.test(xml) && depth < 2) { for (const s of found.slice(0, 25)) await read(s, depth + 1); }
      else locs.push(...found);
    };
    await read(new URL("sitemap.xml", DOMAIN).href, 0);
    for (const loc of [...new Set(locs)]) {
      const p = new URL(loc).pathname;
      const n = norm(p);
      domain.checked.push(p);
      const served = !!fileFor(p) || pages.some((x) => x.path === n && x.kind === "page");
      if (!served && !redirectFrom.has(n)) {
        const ci = pages.find((x) => x.kind === "page" && x.path.toLowerCase() === n.toLowerCase());
        domain.missing.push({ path: p, hint: ci ? `case differs from ${ci.path}` : null });
      }
    }
    const live = new Set(domain.checked.map(norm));
    domain.added = [...sitemap].filter((p) => !live.has(p));
  } catch (e) { domain.error = String(e.message || e); }
}
server.close();

// ---- 6. Derive site-level findings -------------------------------------------------------------
const real = pages.filter((p) => p.kind === "page");
const byPath = new Map(pages.map((p) => [p.path, p]));
const inbound = new Map(real.map((p) => [p.path, { main: new Map(), nav: new Set(), anchors: new Map() }]));
const toRedirect = [], broken = [], generic = [];
const GENERIC = /^(learn more|read more|see more|more|click here|here|details|explore|continue|go|this page|link)$/i;
for (const p of real) {
  for (const l of p.links) {
    if (!l.internal || l.file) continue;
    const target = byPath.get(l.internal);
    if (!target || target.kind === "missing") { broken.push(`${p.path} -> ${l.internal}`); continue; }
    if (target.kind === "redirect") { toRedirect.push(`${p.path} -> ${l.internal} (forwards to ${target.to})`); continue; }
    if (l.internal === p.path) continue;
    const t = inbound.get(l.internal);
    if (!t) continue;
    if (l.where === "main") {
      t.main.set(p.path, (t.main.get(p.path) || 0) + 1);
      const a = l.text || "(no text)";
      t.anchors.set(a, (t.anchors.get(a) || 0) + 1);
      if (GENERIC.test(a.replace(/[→↗›»]/g, "").trim())) generic.push(`${p.path}: "${a}" -> ${l.internal}`);
    } else t.nav.add(p.path);
  }
}
const indexable = (p) => !/noindex/i.test(p.robots || "");
const linked = (p) => { const t = inbound.get(p.path); return t && (t.main.size || t.nav.size); };
const publicPages = real.filter((p) => indexable(p) && (p.inSitemap || linked(p) || p.path === "/"));
const hiddenLinked = real.filter((p) => !p.inSitemap && indexable(p) && linked(p) && p.path !== "/");
const unlinked = real.filter((p) => !linked(p) && p.path !== "/");
const dupes = (key) => {
  const m = new Map();
  for (const p of publicPages) { const v = key(p); if (v) (m.get(v) || m.set(v, []).get(v)).push(p.path); }
  return [...m].filter(([, ps]) => ps.length > 1);
};
const sitemapIssues = [];
for (const loc of sitemapLocs) {
  const u = new URL(loc);
  const p = byPath.get(norm(u.pathname));
  if (u.origin + "/" !== DOMAIN) sitemapIssues.push(`${loc}: not on ${DOMAIN}`);
  if (!p || p.kind !== "page") { sitemapIssues.push(`${loc}: ${p ? p.kind : "not built"}`); continue; }
  if (!indexable(p)) sitemapIssues.push(`${loc}: noindex`);
  if (p.canonical && p.canonical !== loc) sitemapIssues.push(`${loc}: canonical is ${p.canonical}`);
}
const canonicalIssues = [];
for (const p of publicPages) {
  if (!p.canonical) { canonicalIssues.push(`${p.path}: no canonical`); continue; }
  const c = new URL(p.canonical);
  if (c.origin + "/" !== DOMAIN) canonicalIssues.push(`${p.path}: canonical on ${c.origin}`);
  const t = byPath.get(norm(c.pathname));
  if (!t || t.kind !== "page") canonicalIssues.push(`${p.path}: canonical ${c.pathname} is ${t ? t.kind : "not built"}`);
  else if (t.path !== p.path) canonicalIssues.push(`${p.path}: canonical points to ${t.path}`);
}

// ---- 7. Write the report -----------------------------------------------------------------------
const kb = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.round(b / 1024) + " KB");
const file = (u) => { try { return decodeURIComponent(new URL(u).pathname.split("/").pop()); } catch { return u; } };
const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const redirectPages = pages.filter((p) => p.kind === "redirect");
// Which commit was built, and how it differs from origin/main (what CI deploys), as of the last fetch.
const git = (...a) => { try { return execFileSync("git", a, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
const [behind, ahead] = git("rev-list", "--left-right", "--count", "origin/main...HEAD").split(/\s+/);
const dirty = git("status", "--porcelain", "--", "src", "eleventy.config.js").split("\n").filter(Boolean).length;
const STOP = new Set(("a an and the for of to in on with your our every per what we by at from is one need today it its how all you " +
  "who did are was not but this that than into over under about has have can will").split(" "));
// "Follow one leak through the record. From the field..." -> "Follow one leak through the record."
const statement = (h) => (h.match(/^.+?[.?](?=\s|$)/) || [h])[0].slice(0, 80);
const flat = (s) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
// "tracking" and "tracks" -> "track", "planning" -> "plan"; "analysis" and "process" keep their s.
const stem = (w) => (w.length > 4 ? w.replace(/(ies|(?<![is])es|(?<![is])s|(?<=..[a-z])ing)$/, "").replace(/([npt])\1$/, "$1") : w);
const term = (w) => w.length > 2 && w !== "assetas" && !STOP.has(w);
const L = [];
L.push(`# SEO facts: production build (${today})`, "");
L.push(`Built from ${git("rev-parse", "--short", "HEAD") || "an unknown commit"} · uncommitted site files: ${dirty} · commits ahead of origin/main: ${ahead || "?"}, behind: ${behind || "?"}`, "");
L.push(`Pages built: ${real.length} · public (indexable and in the sitemap or linked): ${publicPages.length} · in sitemap: ${sitemap.size} · linked but not in the sitemap: ${hiddenLinked.length}${redirectPages.length ? ` · redirect pages: ${redirectPages.length}` : ""}`, "");
L.push("## Site level", "");
L.push("**robots.txt**", "```", robots, "```", "");
const list = (title, items, none = "none") => { L.push(`**${title}** (${items.length})`); L.push(items.length ? items.map((i) => `- ${i}`).join("\n") : `- ${none}`); L.push(""); };
list("Sitemap problems", sitemapIssues);
list("Canonical problems", canonicalIssues);
list("Production pages with noindex", real.filter((p) => !indexable(p)).map((p) => `${p.path} (${p.robots})`));
list("Indexable, not in the sitemap, but linked (Google finds them anyway)", hiddenLinked.map((p) => {
  const t = inbound.get(p.path); return `${p.path}: linked from ${[...t.main.keys(), ...t.nav].slice(0, 6).join(", ")}`; }));
list("Indexable but not linked from any page", unlinked.filter(indexable).map((p) => `${p.path}${p.inSitemap ? " (in sitemap: an orphan)" : ""}`));
list("Sitemap pages linked from menus only, never from another page's main content", publicPages.filter((p) => p.inSitemap && p.path !== "/" && !inbound.get(p.path).main.size && inbound.get(p.path).nav.size).map((p) => p.path));
const outMain = (p) => [...new Set(p.links.filter((l) => l.where === "main" && l.internal && !l.file && l.internal !== p.path).map((l) => l.internal))];
list("Dead ends: public pages whose main content links nowhere but /contact", publicPages.filter((p) => outMain(p).every((t) => t === "/contact")).map((p) => p.path));
const lcpImg = publicPages.filter((p) => p.lcp?.tag === "img");
list("LCP images set in CSS or an SVG (the browser finds these late; <img fetchpriority> or a preload fixes it)", publicPages.filter((p) => p.lcp?.url && p.lcp.tag !== "img").map((p) => `${p.path} (${file(p.lcp.url)} ${kb(p.lcp.bytes || 0)}, on <${p.lcp.tag}>)`));
list("LCP images without fetchpriority=\"high\"", lcpImg.filter((p) => p.lcp.fetchpriority !== "high").map((p) => `${p.path} (${file(p.lcp.url)}${p.lcp.lazy ? ", loading=lazy" : ""})`));
list("Duplicate titles", dupes((p) => p.title).map(([v, ps]) => `"${v}": ${ps.join(", ")}`));
list("Duplicate descriptions", dupes((p) => p.description).map(([v, ps]) => `"${v.slice(0, 70)}…": ${ps.join(", ")}`));
list("Duplicate H1s", dupes((p) => p.headings.filter((h) => h.level === 1).map((h) => h.text).join(" | ")).map(([v, ps]) => `"${v}": ${ps.join(", ")}`));
// Pages whose titles share a term may compete for it. Words on this many titles or more name the site, not a page.
const byTerm = new Map();
for (const p of publicPages) for (const w of new Set(flat(p.title).trim().split(" ").filter(term).map(stem))) (byTerm.get(w) || byTerm.set(w, []).get(w)).push(p.path);
list("Title terms shared by two to eight pages (possible competitors)", [...byTerm].filter(([, ps]) => ps.length > 1 && ps.length < 9).sort((a, b) => b[1].length - a[1].length).map(([w, ps]) => `${w}: ${ps.join(", ")}`));
list(`Main text that only scripts add, ${SCRIPT_WORDS_MIN}+ words (most AI crawlers never see it)`, publicPages.filter((p) => p.scriptWords >= SCRIPT_WORDS_MIN).map((p) => `${p.path}: ${p.scriptWords} words`));
list("Generic link text in main content", generic);
// The site has no redirect pages; list links to them only if they come back.
if (redirectPages.length) list("Links to redirect pages", [...new Set(toRedirect)]);
list("Broken internal links", [...new Set(broken)]);
if (domain) {
  if (domain.error) list("Live sitemap comparison (www.assetas.com)", [`not checked: ${domain.error}`]);
  else {
    list(`Live sitemap (www.assetas.com): URLs this build would 404 (of ${domain.checked.length} listed)`,
      domain.missing.map((m) => m.path + (m.hint ? ` (${m.hint})` : "")));
    list("In this build's sitemap but not the live one (new pages, not deployed yet)", domain.added);
  }
}
const tpl = real.find((p) => p.path === "/") || real[0];
L.push(`**Template** (home): lang=${tpl.lang}, viewport=${tpl.viewport}, twitter:card=${tpl.twitter}, hreflang links=${tpl.hreflang}`);
const navImgs = tpl.images.filter((i) => i.where !== "main");
L.push(`Header and footer images (on every page, so counted here, not per page): ${navImgs.length}, ${navImgs.filter((i) => i.alt === null).length} without alt, ${navImgs.filter((i) => !i.sized).length} without width/height, ${navImgs.filter((i) => i.oversized).length} raster over 1.5x display size`);
L.push(`Render-blocking stylesheets in <head>: ${tpl.css.map((c) => c.startsWith(origin) ? file(c) : new URL(c).hostname).join(", ")}; sync scripts: ${tpl.syncScripts.length}`);
const ogDefault = publicPages.filter((p) => /og-default/.test(p.og.image || "")).map((p) => p.path);
L.push(`Public pages on the default share card (${ogDefault.length}): ${ogDefault.join(", ") || "none"}`);
const byType = new Map();
for (const p of publicPages) for (const t of new Set(p.jsonld.flatMap((j) => j.types || ["PARSE ERROR"]))) (byType.get(t) || byType.set(t, []).get(t)).push(p.path);
L.push(`JSON-LD by type: ${[...byType].map(([t, ps]) => `${t} ${ps.length > 12 ? `on ${ps.length} pages` : `(${ps.join(", ")})`}`).join("; ") || "none"}. No JSON-LD: ${publicPages.filter((p) => !p.jsonld.length).map((p) => p.path).join(", ") || "none"}`);
const gaps = new Map();
for (const p of publicPages) for (const item of p.jsonld.flatMap((j) => j.items || [])) for (const key of SCHEMA[item["@type"]] || []) {
  if (item[key] === undefined || item[key] === "") (gaps.get(`${item["@type"]}.${key}`) || gaps.set(`${item["@type"]}.${key}`, new Set()).get(`${item["@type"]}.${key}`)).add(p.path);
}
L.push(`JSON-LD properties Google recommends that are missing: ${[...gaps].map(([k, ps]) => `${k} (${[...ps].join(", ")})`).join("; ") || "none"}`);
const dates = new Map();
for (const [, d] of sitemapXml.matchAll(/<lastmod>([^<]+)</g)) dates.set(d, (dates.get(d) || 0) + 1);
L.push(`Sitemap lastmod dates: ${[...dates].sort().reverse().slice(0, 6).map(([d, n]) => `${d} on ${n} pages`).join(", ") || "none"}${dates.size > 6 ? `, and ${dates.size - 6} older dates` : ""}`, "");

L.push("## Pages", "");
L.push("Order: home, then menu groups as in nav.json, then the rest. Text counts include what closed `<details>` hold. Lengths in characters. `H2` gives each heading's bold statement, without its softer second voice. `lead` is the first full sentence after the H1, outside mock-ups and lists. `questions` are the page's own FAQ entries and question headings; the answers are in its text file. `mock words` are sample data in drawn mock-ups (`data-nosnippet`), counted in `words` too. LCP is the element only: the crawl is local, so it gives no real timings. `in` counts the pages that link here from their main content. `cites` counts links from main content to other sites. `title terms` lists title words and word pairs that never appear in the page's text.", "");
const missingTerms = (p) => {
  const body = flat(p.text);
  // Pairs only of words next to each other in one run: "Telemetry & Anomaly Detection" gives "anomaly detection",
  // not "telemetry anomaly", and "Subpart W Programs" gives no pair, because "w" sits between the two terms.
  const runs = p.title.split(/[|&:,;—–/+()]|\s-\s/).map((s) => flat(s).trim().split(" ").filter(Boolean)).filter((r) => r.length);
  const miss = [...new Set(runs.flat().filter((w) => term(w) && !body.includes(` ${stem(w)}`)))];
  for (const run of runs) for (let k = 0; k < run.length - 1; k++) {
    const [a, b] = [run[k], run[k + 1]];
    // "software" sits next to every category, so its neighbor counts alone.
    if (!term(a) || !term(b) || miss.includes(a) || miss.includes(b) || a === "software" || b === "software") continue;
    if (!body.includes(` ${a} ${stem(b)}`) && !miss.includes(`"${a} ${b}"`)) miss.push(`"${a} ${b}"`);
  }
  return miss;
};
// Home, then the header menus in nav.json order ("Industries", "Programs", "Platform"), the header's own links, footer, legal.
const order = [...nav.header.filter((i) => i.children?.length).map((i) => i.label), "Header", "Footer", "Legal"];
const rank = (p) => (p.path === "/" ? -1 : p.group ? order.indexOf(p.group) : 99);
const shown = [...publicPages, ...real.filter((p) => !publicPages.includes(p))].sort((a, b) => rank(a) - rank(b) || a.path.localeCompare(b.path));
for (const p of shown) {
  if (only && !only.has(p.path)) continue;
  const t = inbound.get(p.path);
  const h1 = p.headings.filter((h) => h.level === 1).map((h) => h.text);
  const h2 = p.headings.filter((h) => h.level === 2).map((h) => h.text);
  const skips = p.headings.some((h, k) => k > 0 && h.level - p.headings[k - 1].level > 1);
  const imgs = p.images.filter((i) => i.where === "main");
  const noAlt = imgs.filter((i) => i.alt === null);
  const heavy = [...imgs].sort((a, b) => b.bytes - a.bytes)[0];
  const status = !indexable(p) ? "NOINDEX" : p.inSitemap ? "sitemap" : linked(p) ? "not in sitemap, linked" : "not in sitemap, unlinked";
  const flags = [];
  if (p.title.length >= 60) flags.push(`title ${p.title.length}`);
  if (!/\| Assetas$/.test(p.title)) flags.push("title not '… | Assetas'");
  if (/nosnippet|noarchive|nocache|max-snippet:\s*0/i.test(p.robots || "")) flags.push(`robots "${p.robots}": limits or drops the page in AI answers`);
  if (!p.description) flags.push("no description");
  else if (p.description.length < 120 || p.description.length > 160) flags.push(`description ${p.description.length}`);
  if (h1.length !== 1) flags.push(`${h1.length} H1`);
  if (skips) flags.push("heading level skipped");
  if (noAlt.length) flags.push(`${noAlt.length} img without alt`);
  if (imgs.some((i) => !i.sized)) flags.push(`${imgs.filter((i) => !i.sized).length} img without width/height`);
  if (imgs.some((i) => i.oversized)) flags.push(`${imgs.filter((i) => i.oversized).length} img of 30 KB+ over 1.5x display size`);
  if (p.lcp?.lazy) flags.push("LCP image is loading=lazy");
  if (p.words - p.mockWords < 400 && indexable(p)) flags.push(`thin: ${p.words - p.mockWords} words outside mocks`);
  if (p.badNosnippet) flags.push(`data-nosnippet on ${p.badNosnippet} element(s) other than div, span or section: Google ignores it there`);
  if (p.cls > 0.1) flags.push(`CLS ${p.cls}`);
  if (p.videos.some((v) => v.autoplay && !v.poster)) flags.push("autoplay video without poster");
  const miss = missingTerms(p);
  if (miss.length) flags.push(`title terms not in text: ${miss.join(", ")}`);
  if (p.jsonld.some((j) => j.error)) flags.push("JSON-LD parse error");
  const total = p.weight.html + p.weight.images + p.weight.videos + p.weight.other;
  L.push(`### ${p.path}  [${status}${p.group ? " · " + p.group : ""}]`);
  L.push(`- title (${p.title.length}): ${p.title}`);
  L.push(`- description (${p.description?.length || 0}): ${p.description || "—"}`);
  L.push(`- H1: ${h1.join(" | ") || "—"}`);
  L.push(`- H2: ${h2.length ? h2.map(statement).join(" · ") : "—"}`);
  L.push(`- lead: ${p.lead.length > 280 ? p.lead.slice(0, 280) + "…" : p.lead || "—"}`);
  if (p.questions.length) L.push(`- questions (${p.questions.length}): ${p.questions.join(" ")}`);
  L.push(`- words ${p.words}${p.mockWords ? ` (${p.mockWords} mock words)` : ""} · images in main ${imgs.length}${heavy ? ` (heaviest ${file(heavy.src)} ${kb(heavy.bytes)})` : ""} · videos ${p.videos.length}${p.videos.length ? ` (${kb(p.weight.videos)})` : ""} · weight ${kb(total)} · LCP ${p.lcp ? (p.lcp.url ? `${p.lcp.tag} ${file(p.lcp.url)} ${kb(p.lcp.bytes || 0)}` : "text") : "—"}`);
  L.push(`- in: ${t.main.size} main${t.main.size ? ` (${[...t.main.keys()].slice(0, 8).join(", ")}${t.main.size > 8 ? ", …" : ""})` : ""}${t.nav.size ? "" : ", not in the menus"} · anchors: ${[...t.anchors].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([a, n]) => `"${a.slice(0, 50)}"${n > 1 ? " ×" + n : ""}`).join(", ") || "—"}`);
  const cited = p.links.filter((l) => l.where === "main" && !l.internal && /^https?:/.test(l.href)).map((l) => new URL(l.href).hostname.replace(/^www\./, "")).filter((host) => !/(^|\.)assetas\.com$/.test(host));
  const hosts = [...new Set(cited)];
  L.push(`- out (main content): ${outMain(p).join(", ") || "—"}${cited.length ? ` · cites ${cited.length} (${hosts.slice(0, 5).join(", ")}${hosts.length > 5 ? ", …" : ""})` : ""}`);
  L.push(`- schema: ${p.jsonld.map((j) => j.types?.join("+") || "error").join(", ") || "—"}`);
  if (flags.length) L.push(`- flags: ${flags.join("; ")}`);
  L.push("");
}
for (const p of pages.filter((x) => x.kind === "redirect")) L.push(`- redirect page ${p.path} -> ${p.to}`);

writeFileSync(join(out, "report.md"), L.join("\n"));
writeFileSync(join(out, "pages.json"), JSON.stringify({ origin, robots, sitemap: sitemapLocs, domain, pages }, null, 1));
console.log(`${real.length} pages crawled, ${publicPages.length} public.`);
console.log(`Report: ${join(out, "report.md")} (${L.join("\n").split("\n").length} lines, ${kb(Buffer.byteLength(L.join("\n")))})`);
console.log(`Data:   ${join(out, "pages.json")}  Text: ${join(out, "text")}`);
