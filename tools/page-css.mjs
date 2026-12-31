// Each page's own stylesheet, cut from main.css at build time (eleventy.config.js). main.css stays the one source file.
//
// A page keeps a rule when every class, id, and attribute its selector needs could exist on that page: the name appears
// anywhere in the page's HTML, or anywhere in a script in static/js (scripts add classes later). Everything else
// is kept: element rules, @font-face, @property, and any selector this can't read. Order never changes, so the
// cascade is the same as with the whole file. A class name a script builds from parts ("is-" + name) is the one
// thing it can't see: write class names whole in scripts.
import { minifyCss } from "./minify-css.mjs";

// Split minified CSS into [{ head, body }], where body is null for a statement such as @import.
function split(css) {
  const out = [];
  let start = 0, open = -1, depth = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '"' || c === "'") {
      for (i++; i < css.length && css[i] !== c; i++) if (css[i] === "\\") i++;
    } else if (c === "{") {
      if (depth++ === 0) open = i;
    } else if (c === "}") {
      if (--depth === 0) { out.push({ head: css.slice(start, open).trim(), body: css.slice(open + 1, i) }); start = i + 1; }
    } else if (c === ";" && depth === 0) {
      out.push({ head: css.slice(start, i).trim(), body: null });
      start = i + 1;
    }
  }
  return out;
}

// The selectors of a list, cut at its top-level commas.
function selectors(head) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < head.length; i++) {
    if (head[i] === "(" || head[i] === "[") depth++;
    else if (head[i] === ")" || head[i] === "]") depth--;
    else if (head[i] === "," && depth === 0) { out.push(head.slice(start, i)); start = i + 1; }
  }
  return [...out, head.slice(start)];
}

// The names a selector needs. What is inside :is(), :not(), :has() and the like may be optional, so it doesn't count.
function names(selector) {
  let s = selector.replace(/"[^"]*"|'[^']*'/g, "");
  for (let prev; prev !== s;) { prev = s; s = s.replace(/\([^()]*\)/g, ""); }
  return [...s.matchAll(/[.#]([\w-]+)|\[([\w-]+)/g)].map((m) => m[1] || m[2]);
}

function parse(css) {
  return split(css).map(({ head, body }) => {
    if (body === null) return { text: head + ";" };
    if (/^@(media|supports|container|layer)\b/.test(head)) return { head, rules: parse(body) };
    const text = `${head}{${body}}`;
    const frames = head.match(/^@(?:-webkit-)?keyframes\s+([\w-]+)/);
    if (frames) return { text, frames: frames[1] };
    if (head.startsWith("@")) return { text };
    return { text, needs: selectors(head).map(names) };
  });
}

const words = (text) => new Set(text.match(/[\w-]+/g) || []);

// Reads main.css and the scripts once; returns a function from a page's HTML to that page's CSS.
export function pageCss(css, scripts) {
  const rules = parse(minifyCss(css));
  const inScripts = words(scripts + " open");  // the browser sets [open] itself
  return (html) => {
    const inPage = words(html);
    const has = (name) => inPage.has(name) || inScripts.has(name);
    const keep = (list) => list.flatMap((r) => {
      if (r.rules) { const inner = keep(r.rules); return inner.length ? [{ head: r.head, rules: inner }] : []; }
      return !r.needs || r.needs.some((need) => need.every(has)) ? [r] : [];
    });
    const kept = keep(rules);
    const print = (list, used) => list.map((r) => r.rules ? `${r.head}{${print(r.rules, used)}}` : r.frames && used && !used.has(r.frames) ? "" : r.text).join("");
    // Keyframes go when nothing left names them: the kept rules, the page's inline styles, or a script.
    const flat = (list) => list.map((r) => r.rules ? flat(r.rules) : r.frames ? "" : r.text).join(" ");
    const used = new Set([...words(flat(kept)), ...inPage, ...inScripts]);
    return print(kept, used) + "\n";
  };
}
