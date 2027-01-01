// Share images (og:image), one per page in the sitemap: 1200 x 630 JPEGs in src/static/img/og/<slug>.jpg,
// drawn in Chromium from each page's own headline so they use Inter and the brand look.
//
// Usage: npm run build && node tools/og-images.mjs [slug ...]
//   Reads the built pages in _site/, so build first (either environment). With slugs, redraws only those
//   (home is "index"). Rerun it when a page's H1 changes, then commit the images.
//
// Each card: brand blue with the drafting grid, the white logo, the page's place in the menus (from
// nav.json, as in its breadcrumb data), and the H1's headline run: a short run (100 characters or fewer, such
// as a Program hero's two parallel claims) keeps its <span>, set lighter; a longer one keeps only its bold
// statement. base.njk uses the card when the file exists (filter ogImageFor in eleventy.config.js); a page's
// `ogImage` front matter still wins.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { stripMetadata } from "./strip-metadata.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "_site");
const outDir = path.join(root, "src/static/img/og");
const nav = JSON.parse(fs.readFileSync(path.join(root, "src/_data/nav.json"), "utf8"));
const font = (f) => "data:font/woff2;base64," + fs.readFileSync(path.join(root, "src/static/fonts", f)).toString("base64");
const logo = "data:image/svg+xml;base64," + fs.readFileSync(path.join(root, "src/static/img/brand/assetas_logo_dark-bg.svg")).toString("base64");

const only = process.argv.slice(2);
const sitemap = fs.readFileSync(path.join(site, "sitemap.xml"), "utf8");
const slugs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => new URL(m[1]).pathname.replace(/^\/(Website\/)?/, "").replace(/\/$/, "") || "index")
  .filter((s) => !only.length || only.includes(s));

function trail(slug) {
  const url = slug === "index" ? "/" : "/" + slug;
  for (const menu of nav.header) {
    if (menu.url === url) return [menu.label];
    const child = (menu.children || []).find((c) => c.url === url);
    if (child) return [menu.label, child.label];
    for (const parent of menu.children || []) {
      const page = (parent.pages || []).find((p) => p.url === url);
      if (page) return [menu.label, parent.label, page.label];
    }
  }
  return [];
}

const css = `
  @font-face { font-family: Inter; font-style: normal; font-weight: 300 800; src: url(${font("inter-latin.woff2")}) format("woff2"); }
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; font-family: Inter, sans-serif; color: #fff; background: #006dff; overflow: hidden; }
  .card { position: relative; width: 100%; height: 100%; padding: 64px 80px; display: flex; flex-direction: column;
    background:
      linear-gradient(rgb(255 255 255 / 0.09) 1px, transparent 1px) 0 0 / 120px 120px,
      linear-gradient(90deg, rgb(255 255 255 / 0.09) 1px, transparent 1px) 0 0 / 120px 120px,
      linear-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px) 0 0 / 24px 24px,
      linear-gradient(90deg, rgb(255 255 255 / 0.05) 1px, transparent 1px) 0 0 / 24px 24px,
      linear-gradient(160deg, #006dff 45%, #0a4fc4); }
  .logo { height: 46px; width: auto; align-self: flex-start; filter: brightness(0) invert(1); }  /* all white: its blue parts would vanish into the blue card */
  .main { margin-top: auto; }
  .trail { display: flex; align-items: center; gap: 16px; font-size: 26px; font-weight: 600; letter-spacing: 0.02em; }
  .trail::before { content: ""; width: 48px; height: 6px; border-radius: 3px; background: #ffc21a; }
  .trail span + span::before { content: "/"; margin-right: 16px; opacity: 0.6; font-weight: 400; }
  h1 { margin-top: 28px; font-size: var(--size); line-height: 1.08; font-weight: 750; letter-spacing: -0.02em; max-width: 1040px; text-wrap: balance; }
  h1 em { font-style: normal; font-weight: 500; opacity: 0.8; }  /* the run's softer voice */
`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const reader = await browser.newPage({ javaScriptEnabled: false });
fs.mkdirSync(outDir, { recursive: true });
for (const slug of slugs) {
  const html = fs.readFileSync(path.join(site, slug + ".html"), "utf8");
  await reader.setContent(html.replace(/<link[^>]*>/g, "").replace(/<script[\s\S]*?<\/script>/g, ""));
  const headline = await reader.evaluate(() => {
    const h1 = document.querySelector("main h1") || document.querySelector("h1");
    if (!h1) return "";
    const c = h1.cloneNode(true);
    c.querySelectorAll("br, svg").forEach((n) => n.remove());
    const short = c.textContent.replace(/\s+/g, " ").trim().length <= 100;
    c.querySelectorAll("span").forEach((n) => (short ? n.replaceWith(Object.assign(document.createElement("em"), { innerHTML: n.innerHTML })) : n.remove()));
    return c.innerHTML.replace(/\s+/g, " ").trim();
  });
  const t = trail(slug);
  const len = headline.replace(/<[^>]+>/g, "").length;
  const size = len > 70 ? 58 : len > 45 ? 68 : 80;
  await page.setContent(`<!doctype html><style>${css}</style><div class="card" style="--size:${size}px">
    <img class="logo" src="${logo}" alt="">
    <div class="main">${t.length ? `<p class="trail">${t.map((x) => `<span>${x}</span>`).join("")}</p>` : ""}<h1>${headline}</h1></div></div>`);
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(outDir, slug + ".jpg");
  await page.screenshot({ path: file, type: "jpeg", quality: 88 });
  await stripMetadata(file);
  console.log(`${slug.padEnd(20)} ${String(Math.round(fs.statSync(file).size / 1024)).padStart(4)} KB  ${headline.replace(/<[^>]+>/g, "")}`);
}
await browser.close();
