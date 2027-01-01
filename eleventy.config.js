import { HtmlBasePlugin } from "@11ty/eleventy";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import site from "./src/_data/site.js";
import { minifyDir } from "./tools/minify-css.mjs";
import { pageCss } from "./tools/page-css.mjs";

// "/contact.html" -> "/contact". GitHub Pages serves extensionless URLs from .html files.
const cleanUrl = (url) => String(url).replace(/index\.html$/, "").replace(/\.html$/, "");

export default function (eleventyConfig) {
  // Rewrites root-relative URLs (href="/contact") to include the pathPrefix
  // (e.g. /Website/contact), so the same templates work on the preview and at the root.
  eleventyConfig.addPlugin(HtmlBasePlugin);

  eleventyConfig.addPassthroughCopy({ "src/static": "static" });
  eleventyConfig.addPassthroughCopy({ "src/static/security.txt": ".well-known/security.txt" });  // RFC 9116; deploy.yml includes hidden files for it
  // Browsers and crawlers request /favicon.ico whatever the <link rel="icon"> says.
  eleventyConfig.addPassthroughCopy({ "src/static/img/brand/favicon.ico": "favicon.ico" });

  // The published CSS drops its comments and spare whitespace (tools/minify-css.mjs); the source keeps them. Every
  // build does this, --serve included, because CI uploads what its dev server rebuilt. Each run minifies only its own
  // output folder: a second server started with --output would otherwise rewrite _site's CSS while the first is still
  // copying it, which leaves a corrupt file that browsers stop reading partway through.
  eleventyConfig.on("eleventy.after", ({ directories }) => { minifyDir(join(directories.output, "static/css")); });

  // Version tags: every link to a stylesheet or script in static/ gets ?v=<hash of the file>, so a page never runs with an
  // older copy the browser saved (GitHub Pages lets browsers keep files for 10 minutes). The tag changes only when
  // the file does. It is added here, so templates write the plain path. A file that doesn't exist gets no tag, and
  // the check reports it.
  const versions = new Map();
  eleventyConfig.on("eleventy.before", () => versions.clear());
  const version = (file) => {
    if (!versions.has(file)) {
      const source = `src/static/${file}`;
      versions.set(file, existsSync(source) ? createHash("sha256").update(readFileSync(source)).digest("hex").slice(0, 8) : "");
    }
    return versions.get(file);
  };
  eleventyConfig.addTransform("version-tags", function (content) {
    if (!(this.page.outputPath || "").endsWith(".html")) return content;
    return content.replace(/(<(?:link|script)\b[^>]*?\s(?:href|src)="[^"?]*\/static\/)((?:css|js)\/[^"?]+\.(?:css|js))"/g, (tag, before, file) =>
      version(file) ? `${before}${file}?v=${version(file)}"` : tag);
  });

  // Page stylesheets: each page links static/css/page-<name>.css, the rules of main.css it can use (tools/page-css.mjs),
  // about a quarter of the whole file. Templates still link main.css, and the published main.css stays complete.
  // The version tag is a hash of the page's own CSS.
  let cut;
  eleventyConfig.on("eleventy.before", () => { cut = null; });
  eleventyConfig.addTransform("page-css", function (content) {
    const output = this.page.outputPath || "";
    if (!output.endsWith(".html")) return content;
    cut ??= pageCss(
      readFileSync("src/static/css/main.css", "utf8"),
      readdirSync("src/static/js").filter((f) => f.endsWith(".js")).map((f) => readFileSync(`src/static/js/${f}`, "utf8")).join("\n"),
    );
    return content.replace(/(<link\b[^>]*?\shref="[^"?]*\/static\/css\/)main\.css(?:\?v=\w+)?"/, (tag, before) => {
      const css = cut(content);
      const file = `page-${cleanUrl(this.page.url).replace(/^\/|\/$/g, "").replace(/\W+/g, "-") || "home"}.css`;
      const dir = join(eleventyConfig.directories.output, "static/css");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, file), css);
      return `${before}${file}?v=${createHash("sha256").update(css).digest("hex").slice(0, 8)}"`;
    });
  });

  // Sitemap <lastmod>: the date of the last commit that touched the page's template (YYYY-MM-DD), or ""
  // for a file not yet committed. Needs full history: deploy.yml checks out with fetch-depth: 0, else
  // every page would get the latest commit's date. Shared partials, CSS and images don't count.
  const lastmodCache = new Map();
  eleventyConfig.addFilter("lastmod", (inputPath) => {
    if (!lastmodCache.has(inputPath)) {
      let date = "";
      try {
        date = execFileSync("git", ["log", "-1", "--format=%cI", "--", inputPath], { encoding: "utf8" }).trim().slice(0, 10);
      } catch {}
      lastmodCache.set(inputPath, date);
    }
    return lastmodCache.get(inputPath);
  });

  // Absolute URL for canonical tags and the sitemap.
  eleventyConfig.addFilter("absoluteUrl", (path) =>
    new URL(String(path).replace(/^\//, ""), site.url).href
  );

  eleventyConfig.addFilter("cleanUrl", cleanUrl);

  // The page's share card from tools/og-images.mjs (static/img/og/<slug>.jpg; home is index), or "" if none.
  eleventyConfig.addFilter("ogImageFor", (url) => {
    const slug = cleanUrl(url).replace(/^\//, "") || "index";
    return existsSync(`src/static/img/og/${slug}.jpg`) ? `/static/img/og/${slug}.jpg` : "";
  });

  // Logo ticker order (partials/logo-ticker.njk): the large clients (large: true in clients.js) and the rest each
  // shuffled, then the large ones spread evenly through the rest, so big names never bunch up. The order is drawn
  // fresh at every build and for every ticker.
  const shuffle = (list) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  eleventyConfig.addFilter("mixLogos", (logos) => {
    const large = shuffle(logos.filter((c) => c.large));
    const rest = shuffle(logos.filter((c) => !c.large));
    if (!large.length || !rest.length) return [...large, ...rest];
    const gap = (rest.length + 1) / large.length;
    const offset = Math.random() * gap;
    const mixed = [...rest];
    // Insert from the back so earlier positions stay put.
    for (let k = large.length - 1; k >= 0; k--) mixed.splice(Math.min(rest.length, Math.floor(offset + k * gap)), 0, large[k]);
    return mixed;
  });

  // BreadcrumbList trail for a page, from the header menus in nav.json: [menu] for a menu's own page,
  // [menu, child] for a page in its menu, [menu, child, page] for one under it (the child's `pages` in nav.json, which
  // the menus don't list). Pages outside the header menus get [] (no breadcrumb data).
  eleventyConfig.addFilter("breadcrumbs", (url, nav) => {
    const path = cleanUrl(url);
    for (const menu of nav.header) {
      if (menu.url === path) return [menu];
      const child = (menu.children || []).find((c) => c.url === path);
      if (child) return [menu, child];
      for (const parent of menu.children || []) {
        const page = (parent.pages || []).find((p) => p.url === path);
        if (page) return [menu, parent, page];
      }
    }
    return [];
  });

  // The pages in the sitemap as JSON, [{ url, label, title, text }], for the 404 page's script: it forwards
  // near-miss URLs and suggests the closest pages. The label is the page's name in nav.json when it
  // has one; URLs are root-relative, without the path prefix.
  eleventyConfig.addFilter("pageIndex", (pages, nav) => {
    const labels = new Map();
    const name = (item) => { if (item.url && !labels.has(item.url)) labels.set(item.url, item.label); };
    nav.header.forEach((item) => { name(item); (item.children || []).forEach((child) => { name(child); (child.pages || []).forEach(name); }); });
    nav.footer.forEach((group) => group.links.forEach(name));
    nav.legal.forEach(name);
    const index = pages
      .filter((p) => p.data.sitemap !== false && /(\.html|\/)$/.test(p.url))
      .map((p) => {
        const url = cleanUrl(p.url);
        const title = String(p.data.title || "").replace(/\s*\|\s*Assetas$/, "");
        return { url, label: labels.get(url) || title, title, text: p.data.description || "" };
      });
    return JSON.stringify(index).replace(/</g, "\\u003c");
  });

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    pathPrefix: site.pathPrefix,
    templateFormats: ["njk", "md", "html"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
}
