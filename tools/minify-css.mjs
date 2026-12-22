// Minifies the published stylesheets in a build's static/css after it finishes (eleventy.config.js runs it).
// The source CSS keeps its comments, which document the components; visitors don't need them. This removes the
// comments and collapses whitespace only, never touching what a rule says: strings stay as they are, and spaces
// are dropped only beside { } ; and at line starts, so selectors like "a :is(b)" and calc(1px - 2px) keep theirs.
// Usage: node tools/minify-css.mjs [dir]   (default _site/static/css)
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export function minifyCss(css) {
  let out = "";
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '"' || c === "'") {  // copy a string whole
      let j = i + 1;
      while (j < css.length && css[j] !== c) j += css[j] === "\\" ? 2 : 1;
      out += css.slice(i, j + 1);
      i = j;
    } else if (c === "/" && css[i + 1] === "*") {  // drop a comment
      const end = css.indexOf("*/", i + 2);
      i = end < 0 ? css.length : end + 1;
      out += " ";
    } else {
      out += c;
    }
  }
  return out
    .replace(/\s+/g, " ")
    .replace(/\s*([{};])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim() + "\n";
}

export function minifyDir(dir = "_site/static/css") {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".css")).map((f) => {
    const path = join(dir, f);
    const before = readFileSync(path, "utf8");
    const after = minifyCss(before);
    writeFileSync(path, after);
    return { file: f, before: before.length, after: after.length };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  for (const r of minifyDir(process.argv[2])) console.log(`${r.file}: ${r.before} -> ${r.after} bytes`);
}
