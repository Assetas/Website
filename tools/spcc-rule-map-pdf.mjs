// SPCC rule map as a downloadable PDF: src/static/files/spcc-rule-map.pdf, a one-page Assetas reference guide in an
// infographic style, drawn in Chromium so it uses Inter and the site's tokens.
//
// Usage: npm run build && node tools/spcc-rule-map-pdf.mjs
//   Reads the built /spcc-rule-map page in _site/, so build first (either environment). Rerun it whenever a rule map
//   step, a clock in CLOCKS, or the as-of month on /spcc-rule-map changes, then commit the PDF; /spcc-rule-map's
//   download panel and /spcc's rule map panel link it.
//
// What it reads from /spcc-rule-map: the rule map section (#rule-map): its as-of month ("as of <Month Year>" in the title's
// <span>) and its nine steps (.rule-flow: number, citation, name, line). The four clocks, the phase labels over the
// steps, the §112.20 card and the PDF's own disclaimer live here, not on the page (its disclaimer is in
// partials/resource-get.njk; keep the two saying the same): if the steps change in number or order, check PHASES;
// if a step's figure changes, check CLOCKS.
//
// The guide: US Letter, portrait. A navy title band with the white logo and the as-of month; the four clocks as big
// figures; the steps in three phases, each a row of cards (three across) hung from a blue line of numbered dots, with
// the Facility Response Plan card beside the first step and the disclaimer in Build the plan's open slot. One page.
// The footer repeats the title, the as-of month, "For information only" and the page's address.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pageFile = path.join(root, "_site/spcc-rule-map.html");
const outFile = path.join(root, "src/static/files/spcc-rule-map.pdf");
const font = (f) => "data:font/woff2;base64," + fs.readFileSync(path.join(root, "src/static/fonts", f)).toString("base64");
const logo = "data:image/svg+xml;base64," + fs.readFileSync(path.join(root, "src/static/img/brand/assetas_logo_dark-bg.svg")).toString("base64");
// The tokens without their @font-face rules, whose relative font URLs can't load here; Inter is embedded below.
const tokens = fs.readFileSync(path.join(root, "src/static/css/tokens.css"), "utf8").replace(/@font-face\s*\{[^}]*\}/g, "");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Three phases over the nine steps, by step index (0-based): [label, first, last].
const PHASES = [
  ["Does the rule apply?", 0, 0],
  ["Build the plan", 1, 5],
  ["Keep it current", 6, 8],
];

// The rule's four clocks, as big figures over the steps: [figure, line, source]. Checked against 40 CFR part 112 on
// Dec 15, 2026; each repeats a figure from a step, so keep them in step with the page.
const CLOCKS = [
  ["1,320 gal", "of aboveground oil storage, counting containers of 55 gallons or more. Above it, a facility that could discharge to navigable waters needs a plan.", "40 CFR 112.1(d)(2)"],
  ["6 months", "to prepare the amendment after a change that materially affects the potential for a discharge, such as a new tank", "40 CFR 112.5(a)"],
  ["5 years", "at most between plan reviews, each documented and signed, whether or not the plan changes", "40 CFR 112.5(b)"],
  ["3 years", "to keep each inspection and test record with the plan, signed by the inspector or supervisor", "40 CFR 112.7(e)"],
].map(([stat, text, src]) => ({ stat, text, src }));

if (!fs.existsSync(pageFile)) {
  console.error("No _site/spcc-rule-map.html: run `npm run build` first.");
  process.exit(1);
}

const browser = await chromium.launch();
const page = await browser.newPage();

// Read the steps from the built page, so the PDF never drifts from it.
await page.goto("file://" + pageFile.replace(/\\/g, "/"));
const data = await page.evaluate(() => {
  const map = document.querySelector("#rule-map");
  const span = map.querySelector("h2 span")?.textContent || "";
  return {
    asOf: (span.match(/as of ([A-Z][a-z]+ \d{4})/) || [, ""])[1],
    steps: [...map.querySelectorAll(".rule-flow li")].map((li) => {
      const meta = li.querySelectorAll(".rule-flow-meta span");
      return { num: meta[0].textContent.trim(), cite: meta[1].textContent.trim(), name: li.querySelector("h3").textContent.trim(), text: li.querySelector("p:last-child").textContent.trim() };
    }),
  };
});
if (!data.asOf) throw new Error("No 'as of <Month Year>' in the rule map title: check the #rule-map h2 span.");
if (data.steps.length !== PHASES.at(-1)[2] + 1) throw new Error(`${data.steps.length} steps on the page, but PHASES covers ${PHASES.at(-1)[2] + 1}: update PHASES.`);

// The Facility Response Plan, a card beside the first step: not a step of the SPCC Plan, but the rule's next question.
const FRP = `<li class="aside"><div class="card"><p class="card-head"><strong>Also check: Facility Response Plan</strong><span class="cite">§112.20</span></p><p>For a facility that could cause substantial harm: one that transfers oil over water to or from vessels with 42,000 gallons or more, or one with 1 million gallons or more and a further condition, such as a reportable discharge of 10,000 gallons or more in five years.</p></div></li>`;
// The disclaimer, as a muted card in the first phase row that leaves a slot open (Build the plan: five steps), so the guide stays one page.
const NOTICE = `<li class="aside aside--notice"><div class="card"><p class="card-head"><strong>For information only</strong></p><p>This guide summarizes 40 CFR part 112 as Assetas read it in ${esc(data.asOf)}. It is not legal, engineering, or consulting advice and does not replace a Professional Engineer's review. Check the current rule text, your state's rules, and your counsel or PE before you act.</p></div></li>`;
const steps = PHASES.map(
  ([label, a, b]) => `
  <section class="phase">
    <p class="phase-label">${esc(label)}</p>
    <ol>${data.steps
      .slice(a, b + 1)
      .map(
        (s) => `<li><span class="num">${esc(s.num)}</span><div class="card"><p class="card-head"><strong>${esc(s.name)}</strong><span class="cite">${esc(s.cite)}</span></p><p>${esc(s.text)}</p></div></li>`
      )
      .join("")}${a === 0 ? FRP : ""}${(b - a + 1) % 3 && a !== 0 ? NOTICE : ""}</ol>
  </section>`
).join("");

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>SPCC Rule Map | Assetas Reference Guide</title><style>
${tokens}
@font-face { font-family: Inter; font-style: normal; font-weight: 100 900; src: url(${font("inter-latin.woff2")}) format("woff2"); }
@page { size: Letter; margin: 0.45in 0.5in 0.55in; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Inter, sans-serif; font-size: 8pt; line-height: 1.38; color: var(--color-text); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
p { margin: 0; }
.cover { position: relative; overflow: hidden; padding: 14pt 20pt 14pt; border-radius: 10pt; color: #fff;
  background:
    linear-gradient(rgb(255 255 255 / 0.07) 1px, transparent 1px) 0 0 / 48pt 48pt,
    linear-gradient(90deg, rgb(255 255 255 / 0.07) 1px, transparent 1px) 0 0 / 48pt 48pt,
    radial-gradient(22rem 12rem at 88% 20%, color-mix(in srgb, var(--color-brand) 50%, transparent), transparent 70%),
    radial-gradient(14rem 9rem at 0% 0%, color-mix(in srgb, var(--color-amber) 35%, transparent), transparent 70%),
    linear-gradient(170deg, var(--color-dark) 0%, var(--color-dark-deep) 100%); }
.cover-top { display: flex; justify-content: space-between; align-items: center; }
.cover-top img { height: 18pt; }
.kicker { display: flex; align-items: center; gap: 8pt; font-size: 8.5pt; font-weight: 600; letter-spacing: 0.02em; }
.kicker::before { content: ""; width: 22pt; height: 3pt; border-radius: 2pt; background: var(--color-amber); }
h1 { margin: 10pt 0 0; font-size: 22pt; line-height: 1.06; font-weight: 750; letter-spacing: -0.02em; }
h1 span { display: block; margin-top: 4pt; font-size: 11pt; font-weight: 500; letter-spacing: -0.01em; color: var(--color-on-dark, #c7d3ea); }
.clocks { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8pt; margin: 8pt 0 0; padding: 0; list-style: none; }
.clocks li { padding: 7pt 9pt 7pt; border-radius: 8pt; background: var(--color-surface); border-top: 3pt solid var(--color-amber); }
.clocks .stat { font-size: 16pt; line-height: 1; font-weight: 750; letter-spacing: -0.02em; color: var(--color-brand); }
.clocks .text { margin-top: 3pt; font-size: 6.9pt; line-height: 1.3; color: var(--color-text); }
.clocks .src { margin-top: 3pt; font-size: 6.6pt; font-weight: 600; color: var(--color-accent-text); }
.phase { margin: 9pt 0 0; break-inside: avoid; }
.phase-label { display: inline-block; margin: 0 0 2pt; padding: 2pt 8pt; border-radius: 99pt; background: var(--color-dark); color: #fff; font-size: 7pt; font-weight: 650; letter-spacing: 0.06em; text-transform: uppercase; }
.phase ol { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 14pt 8pt; }
.phase li { position: relative; display: grid; grid-template-rows: auto 1fr; }
/* The line through the dots runs on across the gap to the next card in the row, and stops at a row's last step. */
.phase li:not(.aside)::before { content: ""; position: absolute; left: 0; right: -8pt; top: 10.5pt; height: 3pt; background: linear-gradient(90deg, var(--color-brand), var(--color-chart-highlight, var(--color-brand))); }
.phase li:not(.aside):nth-child(3n)::before, .phase li:not(.aside):last-child::before, .phase li:not(.aside):has(+ .aside)::before { right: 0; }
.phase li:not(.aside):nth-child(3n + 1)::before { left: 19.5pt; }  /* a row's line starts at its first dot */
.num { position: relative; z-index: 1; display: grid; place-items: center; width: 21pt; height: 21pt; margin: 0 0 -10.5pt 9pt; border-radius: 50%; background: var(--color-brand); color: #fff; font-size: 8pt; font-weight: 750; font-variant-numeric: tabular-nums; box-shadow: 0 0 0 3pt #fff; }
.card { padding: 14pt 9pt 7pt; border: 1px solid var(--color-border); border-top: 3pt solid var(--color-brand); border-radius: 6pt; }
.card-head { display: flex; flex-direction: column; align-items: start; gap: 2pt; margin-bottom: 3pt; }
.card-head strong { font-size: 9.5pt; line-height: 1.2; font-weight: 700; color: var(--color-dark); }
.cite { padding: 1pt 6pt; border-radius: 99pt; background: var(--color-surface); color: var(--color-accent-text); font-size: 6.8pt; font-weight: 650; }
.card p:last-child { color: var(--color-muted); font-size: 7.3pt; line-height: 1.33; }
/* The Facility Response Plan card: amber-topped on ice, set level with the step cards under their dots. */
.aside { grid-column: span 2; padding-top: 10.5pt; }
.aside .card { border-color: transparent; border-top-color: var(--color-amber); background: var(--color-surface); }
.aside .cite { background: #fff; }
.aside--notice { grid-column: span 1; }
.aside--notice .card { border-top-color: var(--color-border-input); background: none; border-color: var(--color-border); border-top: 3pt solid var(--color-border-input); }
</style></head><body>
<header class="cover">
  <div class="cover-top"><img src="${logo}" alt="Assetas"><p class="kicker">Reference guide · ${esc(data.asOf)}</p></div>
  <h1>SPCC rule map.<span>40 CFR part 112 in ${data.steps.length} steps, from applicability to the five-year review, as of ${esc(data.asOf)}.</span></h1>
</header>
<ul class="clocks">${CLOCKS.map((c) => `<li><p class="stat">${esc(c.stat)}</p><p class="text">${esc(c.text)}</p><p class="src">${esc(c.src)}</p></li>`).join("")}</ul>
${steps}
</body></html>`;

await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
await page.pdf({
  path: outFile,
  format: "Letter",
  printBackground: true,
  preferCSSPageSize: true,
  displayHeaderFooter: true,
  headerTemplate: "<span></span>",
  footerTemplate: `<div style="width:100%;margin:0 0.5in;display:flex;justify-content:space-between;font-family:Inter,Segoe UI,sans-serif;font-size:7pt;color:#4e5f80;">
    <span>Assetas reference guide · SPCC rule map · ${esc(data.asOf)} · For information only, not legal or consulting advice · www.assetas.com/spcc-rule-map</span>
    <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
});
await browser.close();
console.log(`Wrote ${path.relative(root, outFile)}: ${data.steps.length} steps and ${CLOCKS.length} clocks, as of ${data.asOf}.`);
