// LDAR rule map as a downloadable PDF: src/static/files/ldar-rule-map.pdf, an Assetas reference guide holding the
// federal and state tables from /ldar-rule-map, drawn in Chromium so it uses Inter and the site's tokens.
//
// Usage: npm run build && node tools/rule-map-pdf.mjs
//   Reads the built page in _site/, so build first (either environment). Rerun it whenever a row, count, status or the
//   as-of date on the page changes, then commit the PDF; the page's download panel links to it.
//
// The guide: US Letter, landscape. A navy title band with the white logo, the page's H1 statement, the as-of month
// (taken from the hero's "as of <Month Year>"), the disclaimer, then the federal table and the state table, each row
// as on the page (rule and citation, a dot per segment, what it requires, the status pill and its note, the source
// links, which stay clickable). Every page's footer repeats the title, the as-of month and "For information only".
// The disclaimer text here is the PDF's own; the page's is in partials/resource-get.njk. Keep the two saying the same.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pageFile = path.join(root, "_site/ldar-rule-map.html");
const outFile = path.join(root, "src/static/files/ldar-rule-map.pdf");
const font = (f) => "data:font/woff2;base64," + fs.readFileSync(path.join(root, "src/static/fonts", f)).toString("base64");
const logo = "data:image/svg+xml;base64," + fs.readFileSync(path.join(root, "src/static/img/brand/assetas_logo_dark-bg.svg")).toString("base64");
// The tokens without their @font-face rules, whose relative font URLs can't load here; Inter is embedded below.
const tokens = fs.readFileSync(path.join(root, "src/static/css/tokens.css"), "utf8").replace(/@font-face\s*\{[^}]*\}/g, "");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

if (!fs.existsSync(pageFile)) {
  console.error("No _site/ldar-rule-map.html: run `npm run build` first.");
  process.exit(1);
}

const browser = await chromium.launch();
const page = await browser.newPage();

// Read the tables from the built page, so the PDF never drifts from it.
await page.goto("file://" + pageFile.replace(/\\/g, "/"));
const data = await page.evaluate(() => {
  const rows = (id) =>
    [...document.querySelectorAll(`#${id} tbody tr`)].map((tr) => ({
      name: tr.querySelector(".rule-name strong").textContent.trim(),
      code: tr.querySelector(".rule-name code")?.textContent.trim() || "",
      segs: [...tr.querySelectorAll(".rule-seg .rule-dot")].map((d) => d.classList.contains("is-on")),
      what: tr.querySelector(".rule-what").textContent.trim(),
      status: tr.querySelector(".rule-status").textContent.trim(),
      tone: (tr.querySelector(".rule-status").className.match(/rule-status--(\w+)/) || [, "ok"])[1],
      note: tr.querySelector(".rule-note")?.textContent.trim() || "",
      srcs: [...tr.querySelectorAll(".rule-src a")].map((a) => ({ text: a.textContent.trim(), href: a.href })),
    }));
  const h1 = document.querySelector(".hero h1");
  const span = h1.querySelector("span")?.textContent || "";
  return {
    statement: h1.firstChild.textContent.trim(),
    asOf: (span.match(/as of ([A-Z][a-z]+ \d{4})/) || [, ""])[1],
    notes: [...document.querySelectorAll(".note-ref, #state .compare-note")].map((p) => p.textContent.trim()).filter((t) => !/legal advice/i.test(t)),
    federal: rows("federal"),
    state: rows("state"),
  };
});
if (!data.asOf) throw new Error("No 'as of <Month Year>' in the hero: check the H1 span.");

const table = (head, rows) => `
  <table>
    <thead><tr><th class="c-name">${head}</th><th class="c-seg">Up</th><th class="c-seg">Mid</th><th class="c-seg">Down</th><th class="c-what">What it requires</th><th class="c-status">Status</th><th class="c-src">Source</th></tr></thead>
    <tbody>${rows
      .map(
        (r) => `<tr>
      <td class="c-name"><strong>${esc(r.name)}</strong>${r.code ? `<code>${esc(r.code)}</code>` : ""}</td>
      ${r.segs.map((on) => `<td class="c-seg"><span class="dot${on ? " is-on" : ""}"></span></td>`).join("")}
      <td class="c-what">${esc(r.what)}</td>
      <td class="c-status"><span class="pill pill--${r.tone}">${esc(r.status)}</span>${r.note ? `<p class="note">${esc(r.note)}</p>` : ""}</td>
      <td class="c-src">${r.srcs.map((s) => `<a href="${esc(s.href)}">${esc(s.text.replace(/\s*↗$/, ""))}</a>`).join("")}</td>
    </tr>`
      )
      .join("")}</tbody>
  </table>`;

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>LDAR Rule Map | Assetas Reference Guide</title><style>
${tokens}
@font-face { font-family: Inter; font-style: normal; font-weight: 100 900; src: url(${font("inter-latin.woff2")}) format("woff2"); }
@font-face { font-family: Inter; font-style: italic; font-weight: 100 900; src: url(${font("inter-latin-italic.woff2")}) format("woff2"); }
@page { size: Letter landscape; margin: 0.5in 0.5in 0.6in; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Inter, sans-serif; font-size: 7.6pt; line-height: 1.38; color: var(--color-body, var(--color-text)); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.cover { position: relative; overflow: hidden; padding: 22pt 26pt 20pt; border-radius: 10pt; color: #fff;
  background:
    linear-gradient(rgb(255 255 255 / 0.07) 1px, transparent 1px) 0 0 / 60pt 60pt,
    linear-gradient(90deg, rgb(255 255 255 / 0.07) 1px, transparent 1px) 0 0 / 60pt 60pt,
    radial-gradient(28rem 16rem at 85% 30%, color-mix(in srgb, var(--color-brand) 45%, transparent), transparent 70%),
    linear-gradient(170deg, var(--color-dark) 0%, var(--color-dark-deep) 100%); }
.cover-top { display: flex; justify-content: space-between; align-items: center; }
.cover-top img { height: 20pt; }
.kicker { display: flex; align-items: center; gap: 8pt; font-size: 8.5pt; font-weight: 600; letter-spacing: 0.02em; }
.kicker::before { content: ""; width: 22pt; height: 3pt; border-radius: 2pt; background: var(--color-amber); }
h1 { margin: 18pt 0 0; font-size: 26pt; line-height: 1.08; font-weight: 750; letter-spacing: -0.02em; }
h1 span { display: block; font-weight: 500; color: var(--color-on-dark, #c7d3ea); font-size: 15pt; letter-spacing: -0.01em; margin-top: 6pt; }
.disclaimer { margin: 12pt 0 0; padding: 9pt 12pt; border-left: 3pt solid var(--color-amber); border-radius: 0 6pt 6pt 0; background: var(--color-surface); color: var(--color-text); font-size: 8pt; }
.disclaimer strong { font-weight: 650; }
.key { display: flex; flex-wrap: wrap; gap: 4pt 16pt; margin: 8pt 0 0; color: var(--color-muted); font-size: 7.5pt; }
.key .dot { vertical-align: -1pt; margin-right: 3pt; }
h2 { margin: 16pt 0 6pt; font-size: 13pt; font-weight: 700; color: var(--color-text); letter-spacing: -0.01em; break-after: avoid; }
h2 span { font-weight: 500; color: var(--color-muted); }
h2.break { break-before: page; margin-top: 0; }
table { width: 100%; border-collapse: collapse; border: 1px solid var(--color-border); }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th, td { text-align: left; vertical-align: top; padding: 4pt 6pt; border-bottom: 1px solid var(--color-border); }
th { background: var(--color-surface); color: var(--color-text); font-size: 6.5pt; font-weight: 650; text-transform: uppercase; letter-spacing: 0.08em; }
.c-name { width: 17%; } .c-seg { width: 3.5%; text-align: center; } .c-what { width: 39.5%; } .c-status { width: 17%; } .c-src { width: 16%; }
.c-name strong { display: block; color: var(--color-text); font-weight: 650; font-size: 8.5pt; }
.c-name code { display: block; margin-top: 1pt; font-family: ui-monospace, Consolas, monospace; font-size: 6.8pt; color: var(--color-muted); }
.dot { display: inline-block; width: 7pt; height: 7pt; border: 1.3pt solid var(--color-border-input); border-radius: 50%; }
.dot.is-on { border-color: var(--color-accent); background: var(--color-accent); }
.pill { display: inline-block; padding: 1pt 5pt; border-radius: 99pt; font-size: 7pt; font-weight: 650; }
.pill--ok { color: var(--color-status-ok); background: var(--color-status-ok-bg); }
.pill--warn { color: var(--color-status-warn); background: var(--color-status-warn-bg); }
.pill--off { color: var(--color-status-off); background: var(--color-status-off-bg); }
.note { margin: 3pt 0 0; font-size: 7pt; color: var(--color-muted); }
.c-src a { display: block; color: var(--color-accent-text); text-decoration: none; font-size: 7pt; }
.c-src a + a { margin-top: 3pt; }
.foot-notes { margin: 8pt 0 0; padding: 0; list-style: none; color: var(--color-muted); font-size: 7.5pt; }
.foot-notes li + li { margin-top: 3pt; }
.end { margin: 3pt 0 0; color: var(--color-muted); font-size: 7.5pt; }
.end a { color: var(--color-accent-text); text-decoration: none; }
</style></head><body>
<header class="cover">
  <div class="cover-top"><img src="${logo}" alt="Assetas"><p class="kicker">Reference guide · ${esc(data.asOf)}</p></div>
  <h1>${esc(data.statement)}<span>Federal and state LDAR rules for oil and gas, by segment, as of ${esc(data.asOf)}.</span></h1>
</header>
<p class="disclaimer"><strong>For information only.</strong> This guide summarizes federal and state rules as Assetas read them in ${esc(data.asOf)}. It is not legal, regulatory, or consulting advice, and it does not create an advisory relationship. Rules, deadlines, and enforcement change: check the current rule text, your permits, and your own counsel or consultant before you act on anything here.</p>
<p class="key"><span><span class="dot is-on"></span>Reaches the segment</span><span><span class="dot"></span>Does not</span><span>Up: upstream well sites and production. Mid: gathering, gas plants, transmission, storage, and terminals. Down: refineries and petrochemical plants.</span></p>

<h2>Federal rules. <span>In force or being revised, plus the methane, BLM, and PHMSA rules.</span></h2>
${table("Rule", data.federal)}
<ul class="foot-notes">${data.notes.slice(0, 1).map((n) => `<li>${esc(n)}</li>`).join("")}</ul>

<h2 class="break">State rules. <span>States that set their own LDAR requirements on top of the federal rules.</span></h2>
${table("State", data.state)}
<ul class="foot-notes">${data.notes.slice(1).map((n) => `<li>${esc(n)}</li>`).join("")}</ul>

<p class="end">The current version of this map is at <a href="https://www.assetas.com/ldar-rule-map">www.assetas.com/ldar-rule-map</a>. © ${new Date().getFullYear()} Assetas. For information only; not legal or consulting advice.</p>
</body></html>`;

await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
await page.pdf({
  path: outFile,
  format: "Letter",
  landscape: true,
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: "<span></span>",
  footerTemplate: `<div style="width:100%;margin:0 0.5in;display:flex;justify-content:space-between;font-family:Inter,Segoe UI,sans-serif;font-size:7pt;color:#4e5f80;">
    <span>Assetas reference guide · LDAR rule map · ${esc(data.asOf)} · For information only, not legal or consulting advice</span>
    <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
});
await browser.close();
console.log(`Wrote ${path.relative(root, outFile)}: ${data.federal.length} federal and ${data.state.length} state rows, as of ${data.asOf}.`);
