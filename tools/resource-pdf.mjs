// Guides in the Resources menu, and the case studies with a PDF (/asset-data-quality-case-study and /laramie-energy-case-study), as downloadable PDFs: prints each guide's built page, as the reader sees it, into the
// PDF its download panel links to (src/static/files/<name>.pdf), so the page and the PDF never drift apart.
//
// Usage: npm run build && node tools/resource-pdf.mjs [--png <dir>] <slug> [slug ...]
//   --png <dir> also saves <dir>/<slug>-1.png, -2.png, ...: the print layout at the PDF's width in 1,600-pixel slices,
//   for checking the layout where no PDF viewer is at hand.
//   Serves _site/ itself on a free local port (either build: the preview's /Website/ prefix is stripped), so no dev
//   server is needed. Rerun it for a guide whenever its page changes, update the page count in the guide's
//   `resource.format` front matter if the tool reports a new one, and commit the PDF.
//   The LDAR and SPCC rule maps keep their own tools (rule-map-pdf.mjs, spcc-rule-map-pdf.mjs).
//
// The PDF: US Letter, portrait (landscape when the panel has data-orient="landscape"), printed at a scale that lays
// the page out at desktop width. A navy cover band (white logo, kind and as-of month, the hero's headline run) replaces
// the hero; the download panel (moved out of the hero if it sits there) follows without its buttons, so the disclaimer opens the document; the header, menus,
// table of contents, closing band, and footer are left out, every <details> is opened, motion rests finished, and
// links to the site point at www.assetas.com. Each page's footer repeats the title, the month, and "For information
// only". Mark anything the PDF should leave out with .no-pdf, and anything only the PDF should show with .pdf-only.
// Give a section data-pdf-break to start it on a new page.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "_site");
const args = process.argv.slice(2);
const pngAt = args.indexOf("--png");
const pngDir = pngAt >= 0 ? args.splice(pngAt, 2)[1] : null;
const slugs = args;
if (!slugs.length) {
  console.error("Usage: node tools/resource-pdf.mjs <slug> [slug ...]");
  process.exit(1);
}
if (!fs.existsSync(site)) {
  console.error("No _site/: run `npm run build` first.");
  process.exit(1);
}

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".json": "application/json" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/Website(?=\/|$)/, "") || "/";
  let file = path.join(site, p);
  if (p.endsWith("/")) file = path.join(file, "index.html");
  else if (!path.extname(file) && fs.existsSync(file + ".html")) file += ".html";
  if (!file.startsWith(site) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${server.address().port}`;
const logo = "data:image/svg+xml;base64," + fs.readFileSync(path.join(root, "src/static/img/brand/assetas_logo_dark-bg.svg")).toString("base64");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const printCss = (orient) => `
@page { size: Letter ${orient}; margin: 0.55in 0.5in 0.7in; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
*, *::before, *::after { animation: none !important; transition: none !important; }
.site-header, .site-footer, footer, .cta-band, .skip-link, main > .hero, .resource-get .button-row, .toc, .loop-toggle, .no-pdf { display: none !important; }
.pdf-only { display: block !important; }
main, .container { max-width: none !important; padding-inline: 0 !important; }
main .section, .page--spacious .section { padding-block: 26px !important; }
main .section--flush-top { padding-top: 0 !important; }
main .section--surface { background: none !important; }
.page--spacious .section-head, .section-head { margin-bottom: 20px !important; }
/* Guides: reserve 100px under each section heading, so it never ends a page alone. Chromium ignores break-after before a grid. */
body:not(:has(.exhibit)) .section-head { padding-bottom: 120px !important; margin-bottom: -100px !important; }
body:not(:has(.exhibit)) .section-head + * { margin-top: 0 !important; }  /* or its margin would add to the gap */
main .section-head .headline-run, main .statement-panel-title { font-size: 30px !important; }
.statement-panel { padding: 28px 32px !important; }
h2, h3, summary, .section-head { break-inside: avoid; break-after: avoid; }  /* a heading stays whole, and with what it introduces */
li, tr, figure, .idea, .self-check, .resource-get, .formulas > li, .levels li, .register > details > summary, .faq details, .gantt, .mdt, .ci, .tile-map, .checklist li { break-inside: avoid; }
.feature-runs > li::before { top: 0 !important; }  /* the amber tick sits 2px above its item, which would leave it on the page before */
.register > details { break-inside: auto; }
.register > details > summary::after, .faq summary::after { content: none !important; }
.rule-table, .strategy-table, .formula-eq { overflow: visible !important; }
.rule-table table, .strategy-table table { min-width: 0 !important; }
.rule-table thead { display: table-header-group; }
:is(.rule-table, .strategy-table) tbody:first-of-type tr:first-child { break-before: avoid; }  /* column headings never end a page without a row */
.rule-table table, .strategy-table table { font-size: 14px !important; line-height: 1.4 !important; }
.rule-table :is(th, td) { padding: 7px 10px !important; }
figure.exhibit { break-inside: auto; margin-top: 28px !important; }
.exhibit > figcaption { break-after: avoid; break-inside: avoid; }
.exhibit .spec-row { padding: 7px 0 !important; break-inside: avoid; }
.exhibit .oneof, .exhibit .rule-table, figure.exhibit:has(.rule-table) { break-inside: avoid !important; }
.exhibit + .exhibit-text { margin-top: 26px !important; break-inside: avoid; }
.exhibit-text h3 { break-after: auto; }  /* beside its text, not over it: "avoid" would push the pair to the next page */
.chapter-links + .disclaimer { margin-top: 20px !important; }
body:has(.exhibit) :is(.note-ref, .chapter-links) { margin-top: 14px !important; }
body:has(.exhibit) .section:has(.disclaimer) { padding-bottom: 0 !important; }
.pdf-cover + .resource-get { margin-bottom: 22px; }  /* a panel moved out of the hero keeps a section's space */
main .section--tint { background: none !important; }
.principles { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: 16px !important; }
.principles li { padding: 18px 20px !important; box-shadow: none !important; }
.principles svg { max-width: 170px !important; margin-bottom: 10px !important; }
.research { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr) !important; }
.study { position: static !important; }
.idea { grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr) !important; }
.self-check { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) !important; }
.self-check-score { display: none !important; }  /* nothing to count on paper */
[data-pdf-break] { break-before: page; }  /* a section that starts a page in the PDF */
body:has(.exhibit) .section-head, body:has(.exhibit) .section-head .headline-run { max-width: none !important; }
body:has(.exhibit) .pdf-end { margin-top: 16px; }
.resource-get { box-shadow: none !important; grid-template-columns: minmax(0, 1fr) !important; }
.pdf-cover { margin: 0 0 22px; padding: 30px 36px 34px; border-radius: 16px; color: #fff; break-inside: avoid;
  background: linear-gradient(var(--color-grid) 1px, transparent 1px) 0 0 / 64px 64px, linear-gradient(90deg, var(--color-grid) 1px, transparent 1px) 0 0 / 64px 64px,
    radial-gradient(36rem 20rem at 85% 30%, color-mix(in srgb, var(--color-brand) 45%, transparent), transparent 70%), linear-gradient(170deg, var(--color-dark), var(--color-dark-deep)); }
.pdf-cover-top { display: flex; justify-content: space-between; align-items: center; gap: 24px; }
.pdf-cover-top img { height: 30px; }
.pdf-cover-kicker { display: flex; align-items: center; gap: 10px; margin: 0; font-size: 14px; font-weight: 600; color: var(--color-on-dark); }
.pdf-cover-kicker::before { content: ""; width: 30px; height: 4px; border-radius: 2px; background: var(--color-amber); }
.pdf-cover h1 { margin: 26px 0 0; max-width: 60rem; font-size: 40px; line-height: 1.08; font-weight: 700; letter-spacing: -0.02em; color: #fff; }
.pdf-cover h1 span { display: block; margin-top: 10px; font-size: 22px; font-weight: 500; color: var(--color-on-dark); }
.pdf-end { margin: 28px 0 0; padding-top: 14px; border-top: 1px solid var(--color-border); font-size: 13px; color: var(--color-muted); }
`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 1600 } });
await page.emulateMedia({ reducedMotion: "reduce" });

for (const slug of slugs) {
  await page.goto(`${base}/${slug}`, { waitUntil: "networkidle" });
  const info = await page.evaluate(() => {
    const panel = document.querySelector(".resource-get");
    const pdf = panel?.querySelector('a[href$=".pdf"]')?.getAttribute("href");
    const h1 = document.querySelector(".hero h1");
    return panel && pdf && h1
      ? { pdf, title: panel.dataset.pdfTitle, asOf: panel.dataset.asOf, kind: panel.dataset.kind, orient: panel.dataset.orient || "portrait",
          statement: h1.firstChild.textContent.trim(), span: h1.querySelector("span")?.textContent.trim() || "" }
      : null;
  });
  if (!info) throw new Error(`/${slug}: no .resource-get panel with a PDF link and a hero H1.`);
  const outFile = path.join(root, "src", info.pdf.replace(/^\/Website/, ""));
  await page.addStyleTag({ content: printCss(info.orient) });
  await page.evaluate(({ info, logo, slug }) => {
    document.querySelectorAll("details").forEach((d) => (d.open = true));
    document.querySelectorAll("[data-play-once]").forEach((el) => el.classList.remove("is-armed"));
    document.querySelectorAll("a[href]").forEach((a) => {
      const href = a.getAttribute("href");
      if (href.startsWith("/")) a.setAttribute("href", "https://www.assetas.com" + href.replace(/^\/Website(?=\/)/, ""));
    });
    const main = document.querySelector("main");
    const cover = document.createElement("header");
    cover.className = "pdf-cover";
    cover.innerHTML = `<div class="pdf-cover-top"><img src="${logo}" alt="Assetas"><p class="pdf-cover-kicker"></p></div><h1></h1>`;
    cover.querySelector(".pdf-cover-kicker").textContent = `${info.kind} · ${info.asOf}`;
    const h1 = cover.querySelector("h1");
    h1.textContent = info.statement + " ";
    if (info.span) h1.append(Object.assign(document.createElement("span"), { textContent: info.span }));
    main.prepend(cover);
    const panel = document.querySelector(".resource-get");
    if (panel.closest(".hero")) cover.after(panel);  // the hero itself isn't printed
    const end = document.createElement("p");
    end.className = "pdf-end";
    end.innerHTML = `The current version of this ${info.kind.toLowerCase()} is at <a href="https://www.assetas.com/${slug}">www.assetas.com/${slug}</a>. © ${new Date().getFullYear()} Assetas. For information only; not legal, regulatory, engineering, or consulting advice. Use at your own discretion.`;
    main.append(end);
  }, { info, logo, slug });
  // Load the lazy images below the fold, and stop on one that fails: it would print as an empty frame. A dev server
  // recopying the static files (after any change under src/, a new share card included) makes good ones fail for a moment.
  const broken = await page.evaluate(async () => (await Promise.all([...document.images].map((i) => { i.loading = "eager"; return i.decode().then(() => null, () => i.currentSrc || i.src); }))).filter(Boolean));
  if (broken.length) throw new Error(`/${slug}: images did not load, so no PDF was written. Run it again: ${broken.join(", ")}`);
  await page.evaluate(() => document.fonts.ready);
  const landscape = info.orient === "landscape";
  if (pngDir) {
    await page.setViewportSize({ width: Math.round((landscape ? 960 : 720) / (landscape ? 0.7 : 0.68)), height: 1200 });
    fs.mkdirSync(pngDir, { recursive: true });
    const width = page.viewportSize().width;
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0, n = 1; y < height; y += 1600, n++)
      await page.screenshot({ path: path.join(pngDir, `${slug}-${n}.png`), fullPage: true, clip: { x: 0, y, width, height: Math.min(1600, height - y) } });
    await page.setViewportSize({ width: 1200, height: 1600 });
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const buf = await page.pdf({
    path: outFile,
    format: "Letter",
    landscape,
    scale: landscape ? 0.7 : 0.68,
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;margin:0 0.5in;display:flex;justify-content:space-between;gap:16px;font-family:Inter,Segoe UI,sans-serif;font-size:7pt;color:#4e5f80;">
      <span>Assetas ${esc(info.kind.toLowerCase())} · ${esc(info.title)} · ${esc(info.asOf)} · For information only, not legal or consulting advice</span>
      <span style="white-space:nowrap">Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
  });
  const pages = (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
  console.log(`Wrote ${path.relative(root, outFile)}: ${pages} pages (${info.orient}).`);
}

await browser.close();
server.close();
