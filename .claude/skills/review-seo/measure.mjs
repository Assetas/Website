// Measures proposed copy against the house rules before it goes in an SEO report: exact lengths, the
// title pattern, calls to action in descriptions, and the words and punctuation CLAUDE.md's Voice and tone rules out.
// Counting characters by eye is unreliable, so measure every proposed title and description here.
//
//   node .claude/skills/review-seo/measure.mjs <<'EOF'
//   title: LDAR Software for OOOOb & Subpart W Programs | Assetas
//   description: LDAR surveys dispatched offline, then repair attempts, ...
//   h1: Where the leak survey meets the rulebook.
//   EOF
//
// One "<kind>: <text>" per line. "title" and "description" get the length rules; any other kind
// (h1, h2, anchor, alt) gets the length and the word checks only. Quote the heredoc's EOF so the
// shell leaves "$" alone. Prints each length and any rule the line breaks; exits 1 if any line does.
import { readFileSync } from "node:fs";

if (process.stdin.isTTY) {
  console.error("Pipe the lines in, one \"<kind>: <text>\" per line (see the header comment).");
  process.exit(2);
}
// CLAUDE.md's hype words, plus "solutions" (it asks for the real thing instead) and a few of the same kind.
// "elevated" stays legal: an elevated reading is a real thing.
const HYPE = /\b(best-in-class|cutting-edge|revolutionary|unlock\w*|empower\w*|leverag\w*|game-?changer\w*|seamless\w*|solutions?|streamlin\w*|elevat(?:e|es|ing)|easily|world-class|state-of-the-art|next-gen\w*)\b/i;
const CTA = /\b((book|request|schedule) a demo|(contact|call) us|learn more|get started|sign up|start (free|now|today)|try (it|assetas))\b/i;

let broken = 0;
for (const line of readFileSync(0, "utf8").split(/\r?\n/)) {
  if (!line.trim()) continue;
  const m = line.match(/^\s*([a-z0-9-]+)\s*:\s*(.+?)\s*$/i);
  if (!m) { console.log(`  ?  not "<kind>: <text>": ${line}`); broken++; continue; }
  const kind = m[1].toLowerCase();
  const text = m[2];
  const length = [...text].length;
  const issues = [];
  if (kind === "title") {
    if (length >= 60) issues.push("not under 60");
    if (!/\S \| Assetas$/.test(text)) issues.push('not "<what it is> | Assetas"');
  }
  if (kind === "description") {
    if (length < 120 || length > 160) issues.push("outside 120-160");
    const cta = text.match(CTA);
    if (cta) issues.push(`call to action "${cta[0]}"`);
  }
  const hype = text.match(HYPE);
  if (hype) issues.push(`"${hype[0]}"`);
  if (text.includes("!")) issues.push("exclamation mark");
  if (text.includes("\u2014")) issues.push("em dash");
  if (text.includes("\u2019")) issues.push("curly apostrophe (use ')");
  if (text.includes('"')) issues.push("straight quotation marks (use \u201c \u201d)");
  if (kind === "alt" && /^(an? )?(image|photo|picture|screenshot) of\b/i.test(text)) issues.push('starts "image of"');
  if (issues.length) broken++;
  console.log(`${String(length).padStart(3)}  ${issues.length ? "FIX " + issues.join("; ") : "ok"}  ${kind}: ${text}`);
}
process.exit(broken ? 1 : 0);
