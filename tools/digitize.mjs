// Half photo, half drawing: keeps the left of a photo as it is and turns the right into a gray, blue-tinted print with
// its edges traced in yellow, like a CAD overlay on a site photo. Used for the hero pictures in static/img/digitized/.
//
//   node tools/digitize.mjs <src> <dest.webp> [options]
//
// Writes dest at 1600 wide, plus -1200 and -800 copies for srcset. A picture's own settings live in tools/digitize.json
// under dest's file name, and an option on the command line overrides them. The source photos are not in the repo.
//
//   --width 1600     output width in px (the lines are vectors, so a small photo still gets crisp ones)
//   --split 0.5      where the photo ends and the drawing starts, as a fraction of the width
//   --detail 1       higher traces fainter edges
//   --min 40         shortest line kept
//   --smooth 1.6     blur before tracing: raise it for grating, gravel, or noise
//   --tint 0.55      strength of the blue at the right edge, 0 to 1
//   --line 2.5       line width: wider for a picture shown at less than half its size
//   --lines-only     write the lines on black, to judge the trace
//
// Only in digitize.json (every point and size is in px of the cropped picture at 1600 wide):
//
//   crop   [left, top, width, height] as fractions of the source, applied first
//   skip   areas to leave untraced, each a polygon [[x,y], …]: texture, shadows, lettering
//   trace  outlines the tracer misses, each snapped to the nearest edge: [[x,y], …] is a curve through the points (two
//          points, a straight line), and { "e": [cx, cy, rx, ry, degrees] } an ellipse
//   clean  [x, y, w, h] areas painted over from the pixels above and below: stray signs on a plain surface
//
// How it works: edge-preserving smoothing; a color gradient measured against its own surroundings, so shadows trace as
// well as highlights and texture drops out; thin edges linked into chains, split at corners, then straightened or
// smoothed; short and weak chains dropped; the guides in `trace` snapped to their edges; what is left drawn as SVG and laid over the print in stepped bands.

import sharp from "sharp";
import path from "node:path";
import fs from "node:fs";

const args = process.argv.slice(2);
const files = args.filter((a, i) => !a.startsWith("--") && (i === 0 || !args[i - 1].startsWith("--") || args[i - 1] === "--lines-only"));
const [src, dest] = files;
if (!src || !dest) { console.error("Usage: node tools/digitize.mjs <src> <dest.webp> [options]"); process.exit(1); }
const recipes = JSON.parse(fs.readFileSync(new URL("./digitize.json", import.meta.url), "utf8"));
const opt = { width: 1600, split: 0.5, detail: 1, min: 40, smooth: 1.6, tint: 0.55, line: 2.5, skip: [], trace: [], clean: [], ...recipes[path.basename(dest, ".webp")] };
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--lines-only") opt.linesOnly = true;
  else if (args[i].startsWith("--")) opt[args[i].slice(2)] = Number(args[++i]);
}

const meta = await sharp(src).metadata();
let input = sharp(src);
if (opt.crop) {
  const [l, t, w, h] = opt.crop;
  input = input.extract({ left: Math.round(l * meta.width), top: Math.round(t * meta.height), width: Math.floor(w * meta.width), height: Math.floor(h * meta.height) });
}
const base = await input.resize({ width: opt.width, kernel: "lanczos3" }).removeAlpha().toColourspace("srgb").png().toBuffer();
const { data, info } = await sharp(base).raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H, unit = W / 1600;

/* ---- 0. Clean: blend each area from the row above it to the row below ---- */
for (const [x, y, w, h] of opt.clean.map((r) => r.map((v) => Math.round(v * unit)))) {
  for (let i = x; i < x + w; i++) for (let c = 0; c < 3; c++) {
    const at = (r) => { let v = 0; for (let k = 0; k < 4; k++) v += data[((r + k) * W + i) * 3 + c]; return v / 4; };
    const a = at(y - 4), b = at(y + h);
    for (let r = 0; r < h; r++) data[((y + r) * W + i) * 3 + c] = a + ((b - a) * r) / h;
  }
}

/* ---- 1. Smooth, keeping edges (Perona-Malik), then a light Gaussian ---- */
const ch = [0, 1, 2].map((c) => { const f = new Float32Array(N); for (let i = 0; i < N; i++) f[i] = data[i * 3 + c]; return f; });
function diffuse(f, rounds, k) {
  let a = f, b = new Float32Array(N);
  const g = new Float32Array(512);
  for (let i = 0; i < 512; i++) g[i] = 0.2 * Math.exp(-((i / k) ** 2));
  const at = (d) => d * g[Math.min(511, Math.abs(d) | 0)];
  for (let r = 0; r < rounds; r++) {
    b.set(a);
    for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
      const v = a[i];
      b[i] = v + at(a[i - 1] - v) + at(a[i + 1] - v) + at(a[i - W] - v) + at(a[i + W] - v);
    }
    [a, b] = [b, a];
  }
  return a;
}
function blur(f, s) {
  const r = Math.ceil(s * 3), k = [];
  let sum = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * s * s)); k.push(v); sum += v; }
  const t = new Float32Array(N), o = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) v += k[i + r] * f[y * W + Math.min(W - 1, Math.max(0, x + i))];
    t[y * W + x] = v / sum;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (let i = -r; i <= r; i++) v += k[i + r] * t[Math.min(H - 1, Math.max(0, y + i)) * W + x];
    o[y * W + x] = v / sum;
  }
  return o;
}
const smooth = ch.map((f) => blur(diffuse(f, 14, 14), opt.smooth * unit));

/* ---- 2. Color gradient (Di Zenzo), relative to the surroundings ---- */
const mag = new Float32Array(N), ang = new Float32Array(N);
for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
  let xx = 0, yy = 0, xy = 0;
  for (const f of smooth) {
    const gx = (f[i + 1] - f[i - 1]) / 2 + (f[i + 1 - W] - f[i - 1 - W] + f[i + 1 + W] - f[i - 1 + W]) / 4;
    const gy = (f[i + W] - f[i - W]) / 2 + (f[i + W - 1] - f[i - W - 1] + f[i + W + 1] - f[i - W + 1]) / 4;
    xx += gx * gx; yy += gy * gy; xy += gx * gy;
  }
  const d = Math.sqrt((xx - yy) ** 2 + 4 * xy * xy);
  mag[i] = Math.sqrt((xx + yy + d) / 2);
  ang[i] = 0.5 * Math.atan2(2 * xy, xx - yy);
}
const around = blur(mag, 14 * unit);
const rel = new Float32Array(N);
for (let i = 0; i < N; i++) rel[i] = mag[i] / (around[i] * 0.9 + 5 / opt.detail);

/* ---- 3. Thin (non-maximum suppression) and keep with hysteresis ---- */
const thin = new Uint8Array(N);
const HI = 1.25, LO = 0.6;
const sample = (x, y) => { const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * W + x0; return (rel[i] * (1 - fx) + rel[i + 1] * fx) * (1 - fy) + (rel[i + W] * (1 - fx) + rel[i + W + 1] * fx) * fy; };
const m = 4;
const skipMask = opt.skip.length
  ? (await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/>${opt.skip.map((p) => `<polygon fill="#fff" points="${p.map((q) => q.map((v) => v * unit).join()).join(" ")}"/>`).join("")}</svg>`)).extractChannel(0).raw().toBuffer())
  : null;
const skipped = (x, y) => skipMask !== null && skipMask[y * W + x] > 127;
for (let y = m; y < H - m; y++) for (let x = m, i = y * W + m; x < W - m; x++, i++) {
  if (rel[i] < LO || mag[i] < 2.2 / opt.detail) continue;
  const c = Math.cos(ang[i]), s = Math.sin(ang[i]);
  if (rel[i] >= sample(x + c, y + s) && rel[i] > sample(x - c, y - s) && !skipped(x, y)) thin[i] = rel[i] >= HI ? 2 : 1;
}
const stack = [], keep = new Uint8Array(N);
for (let i = 0; i < N; i++) if (thin[i] === 2 && !keep[i]) {
  keep[i] = 1; stack.push(i);
  while (stack.length) { const j = stack.pop(); for (const d of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) if (thin[j + d] && !keep[j + d]) { keep[j + d] = 1; stack.push(j + d); } }
}

/* ---- 4. Link into chains, always taking the straightest way on ---- */
const used = new Uint8Array(N);
const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
function walk(i, hx, hy) {
  const out = [];
  for (;;) {
    const x = i % W, y = (i / W) | 0;
    let best = -1, score = 0.25, bx = 0, by = 0;
    for (const r of [1, 2]) {   // look one pixel further when the chain breaks
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < m || ny < m || nx >= W - m || ny >= H - m) continue;
        const j = ny * W + nx;
        if (!keep[j] || used[j]) continue;
        const l = Math.hypot(dx, dy), s = (dx * hx + dy * hy) / l - (l > 1.5 ? 0.15 : 0);
        if (s > score) { score = s; best = j; bx = dx / l; by = dy / l; }
      }
      if (best >= 0) break;
    }
    if (best < 0) return out;
    used[best] = 1; out.push(best); i = best;
    hx = hx * 0.75 + bx * 0.25; hy = hy * 0.75 + by * 0.25;
    const l = Math.hypot(hx, hy) || 1; hx /= l; hy /= l;
  }
}
const seeds = [];
for (let i = 0; i < N; i++) if (keep[i] && thin[i] === 2) seeds.push(i);
seeds.sort((a, b) => rel[b] - rel[a]);
let chains = [];
for (const i of seeds) {
  if (used[i]) continue;
  used[i] = 1;
  const tx = -Math.sin(ang[i]), ty = Math.cos(ang[i]);
  const c = [...walk(i, tx, ty).reverse(), i, ...walk(i, -tx, -ty)];
  if (c.length < 12 * unit) continue;
  chains.push(c.map((j) => {   // sub-pixel position along the gradient
    const x = j % W, y = (j / W) | 0, cs = Math.cos(ang[j]), sn = Math.sin(ang[j]);
    const a = sample(x - cs, y - sn), b = rel[j], d = sample(x + cs, y + sn), q = a - 2 * b + d;
    const o = q ? Math.max(-0.7, Math.min(0.7, (a - d) / (2 * q))) : 0;
    return [x + o * cs, y + o * sn, mag[j]];
  }));
}

/* ---- 5. Split at corners, then straighten or smooth each piece ---- */
const pieces = [];
const R = Math.round(7 * unit);
for (const c of chains) {
  const turn = c.map((p, i) => {
    if (i < R || i >= c.length - R) return 0;
    const ax = p[0] - c[i - R][0], ay = p[1] - c[i - R][1], bx = c[i + R][0] - p[0], by = c[i + R][1] - p[1];
    return Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
  });
  let from = 0;
  for (let i = R; i < c.length - R; i++) {
    if (turn[i] < 0.75) continue;
    let top = true;
    for (let k = -R; k <= R; k++) if (turn[i + k] > turn[i] || (turn[i + k] === turn[i] && k < 0)) { top = false; break; }
    if (top) { pieces.push(c.slice(from, i + 1)); from = i; }
  }
  pieces.push(c.slice(from));
}
const far = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l; };
function fitLine(pts) {   // least squares, ends projected onto it
  let mx = 0, my = 0; for (const p of pts) { mx += p[0]; my += p[1]; } mx /= pts.length; my /= pts.length;
  let xx = 0, yy = 0, xy = 0; for (const p of pts) { const a = p[0] - mx, b = p[1] - my; xx += a * a; yy += b * b; xy += a * b; }
  const t = 0.5 * Math.atan2(2 * xy, xx - yy), c = Math.cos(t), s = Math.sin(t);
  const on = (p) => { const d = (p[0] - mx) * c + (p[1] - my) * s; return [mx + d * c, my + d * s]; };
  const a = on(pts[0]), b = on(pts[pts.length - 1]);
  return { a, b, err: Math.max(...pts.map((p) => far(p, a, b))) };
}
const strength = (pts) => pts.reduce((s, p) => s + p[2], 0) / pts.length;
const lines = [], curves = [];
function sort(pts) {
  if (pts.length < 10 * unit) return;
  const f = fitLine(pts);
  if (f.err < Math.max(1.6, pts.length * 0.008) * unit) { lines.push({ a: f.a, b: f.b, w: strength(pts) }); return; }
  // A long straight run inside a longer chain is cut out as a line, so it draws dead straight.
  let split = 0, max = 0;
  const a = pts[0], b = pts[pts.length - 1];
  pts.forEach((p, i) => { const d = far(p, a, b); if (d > max) { max = d; split = i; } });
  const l = pts.slice(0, split + 1), r = pts.slice(split);
  const straight = (q) => q.length > 60 * unit && fitLine(q).err < 1.4 * unit;
  if (straight(l) || straight(r)) { sort(l); sort(r); return; }
  curves.push(pts);
}
pieces.forEach(sort);

/* ---- 6. Join lines that carry on from each other, across small gaps ---- */
const len = (l) => Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]);
lines.sort((p, q) => len(q) - len(p));
for (let again = true, r = 0; again && r < 4; r++) {
  again = false;
  for (let i = 0; i < lines.length; i++) {
    const p = lines[i]; if (!p) continue;
    for (let j = i + 1; j < lines.length; j++) {
      const q = lines[j]; if (!q) continue;
      const L = len(p), M = len(q), ux = (p.b[0] - p.a[0]) / L, uy = (p.b[1] - p.a[1]) / L;
      const along = (z) => (z[0] - p.a[0]) * ux + (z[1] - p.a[1]) * uy;
      const s = along(q.a), t = along(q.b), lo = Math.min(s, t), hi = Math.max(s, t);
      const gap = Math.max(lo - L, -hi, 0);
      if (gap > Math.min(40 * unit, 0.5 * (L + M)) || far(q.a, p.a, p.b) > 2 * unit || far(q.b, p.a, p.b) > 2 * unit) continue;
      const at = (d) => [p.a[0] + ux * d, p.a[1] + uy * d];
      const from = Math.min(0, lo), to = Math.max(L, hi), w = (p.w * L + q.w * M) / (L + M);
      const A = at(from), B = at(to);
      p.a = A; p.b = B; p.w = w; lines[j] = null; again = true;
      break;
    }
  }
}

/* ---- 7. Keep what reads as drawing: long, or shorter and strong ---- */
const minLen = opt.min * unit;
const good = (l, w) => l > minLen * 2.2 || (l > minLen && w > 5 / opt.detail) || (l > minLen * 0.6 && w > 16 / opt.detail);
const n1 = (v) => v.toFixed(1);
const d = [];

// Guides first: sample each one, look along its normal for the strongest edge, and ease the whole curve onto what it finds.
const near = new Uint8Array(N);
for (const g of opt.trace) {
  let pts = [];
  const closed = !Array.isArray(g);
  if (closed) {
    const [cx, cy, rx, ry, deg = 0] = g.e, r = (deg * Math.PI) / 180;
    for (let i = 0; i < 180; i++) { const t = (i / 90) * Math.PI, x = rx * Math.cos(t), y = ry * Math.sin(t); pts.push([(cx + x * Math.cos(r) - y * Math.sin(r)) * unit, (cy + x * Math.sin(r) + y * Math.cos(r)) * unit]); }
  } else {
    const q = g.map((p) => p.map((v) => v * unit));
    for (let i = 0; i < q.length - 1; i++) {
      const [a, b, c, e] = [q[Math.max(0, i - 1)], q[i], q[i + 1], q[Math.min(q.length - 1, i + 2)]];
      const steps = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / (3 * unit)));
      for (let k = 0; k < steps; k++) { const t = k / steps, u = t * t, v = u * t; pts.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * v))); }
    }
    pts.push(q[q.length - 1]);
  }
  const n = pts.length, idx = (i) => (closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))), reach = 8 * unit;
  const normal = pts.map((_, i) => { const a = pts[idx(i - 1)], b = pts[idx(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const found = pts.map((p, i) => {
    let o = 0, w = 0;
    for (let t = -reach; t <= reach; t += 0.5) {
      const x = p[0] + normal[i][0] * t, y = p[1] + normal[i][1] * t;
      if (x < m || y < m || x > W - m || y > H - m) continue;
      const a = ang[(y | 0) * W + (x | 0)], v = Math.min(4, sample(x, y)) * Math.abs(Math.cos(a) * normal[i][0] + Math.sin(a) * normal[i][1]) ** 3 * Math.exp(-((t / reach) ** 2));
      if (v > w) { w = v; o = t; }
    }
    return [o, w * w + 0.02];
  });
  // Two passes: the second trusts a sample less the further it sits from the first pass.
  let shift = found.map(() => 0);
  const span = !closed && g.length === 2 ? n : 10;
  for (let pass = 0; pass < 2; pass++) {
    const prev = shift;
    shift = found.map((_, i) => {
      let v = 0, w = 0;
      for (let k = -span * 2; k <= span * 2; k++) {
        if (!closed && (i + k < 0 || i + k >= n)) continue;
        const j = idx(i + k), e = found[j][1] * Math.exp(-((k / span) ** 2)) * (pass ? Math.exp(-(((found[j][0] - prev[j]) / (2.5 * unit)) ** 2)) + 0.01 : 1);
        v += found[j][0] * e; w += e;
      }
      return v / w;
    });
  }
  pts = pts.map((p, i) => [p[0] + normal[i][0] * shift[i], p[1] + normal[i][1] * shift[i]]);
  for (const [x, y] of pts) for (let r = -5; r <= 5; r++) for (let c = -5; c <= 5; c++) { const X = Math.round(x) + c, Y = Math.round(y) + r; if (X >= 0 && Y >= 0 && X < W && Y < H) near[Y * W + X] = 1; }
  d.push(pts.map((p, i) => (i ? "L" : "M") + n1(p[0]) + " " + n1(p[1])).join("") + (closed ? "Z" : ""));
}
const doubled = (pts) => pts.filter((p) => near[Math.round(p[1]) * W + Math.round(p[0])]).length > pts.length * 0.5;
const along = (l) => Array.from({ length: 21 }, (_, i) => [l.a[0] + ((l.b[0] - l.a[0]) * i) / 20, l.a[1] + ((l.b[1] - l.a[1]) * i) / 20]);

for (const l of lines) if (l && good(len(l), l.w) && !doubled(along(l))) d.push(`M${n1(l.a[0])} ${n1(l.a[1])}L${n1(l.b[0])} ${n1(l.b[1])}`);
for (const c of curves) {
  if (!good(c.length, strength(c)) || doubled(c)) continue;
  // A curve that wanders is texture: measure its turning after smoothing, against its length.
  const s = 5 * unit, r = Math.ceil(s * 2.5);
  const sm = c.map((p, i) => {
    const q = Math.min(r, i, c.length - 1 - i); let x = 0, y = 0, k = 0;
    for (let o = -q; o <= q; o++) { const g = Math.exp(-(o * o) / (2 * s * s)); x += c[i + o][0] * g; y += c[i + o][1] * g; k += g; }
    return [x / k, y / k];
  });
  const step = Math.max(3, Math.round(6 * unit)), pts = sm.filter((_, i) => i % step === 0); pts.push(sm[sm.length - 1]);
  let flips = 0, last = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const t = (pts[i][0] - pts[i - 1][0]) * (pts[i + 1][1] - pts[i][1]) - (pts[i][1] - pts[i - 1][1]) * (pts[i + 1][0] - pts[i][0]);
    if (Math.abs(t) > 1.5 * unit) { if (last && Math.sign(t) !== last) flips++; last = Math.sign(t); }
  }
  if (flips > 1 + c.length / (70 * unit)) continue;
  let s2 = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) s2 += `Q${n1(pts[i][0])} ${n1(pts[i][1])} ${n1((pts[i][0] + pts[i + 1][0]) / 2)} ${n1((pts[i][1] + pts[i + 1][1]) / 2)}`;
  d.push(s2 + `L${n1(pts[pts.length - 1][0])} ${n1(pts[pts.length - 1][1])}`);
}

/* ---- 8. Print: gray and blue in stepped bands from the split, then the lines ---- */
const S = opt.split;
const bands = [[S - 0.08, 0.22], [S - 0.02, 0.5], [S + 0.05, 0.78], [S + 0.14, 1]];
const print = Buffer.alloc(N * 3);
const navy = [0, 26, 82], blue = [0, 94, 200];   // near --color-dark and --color-brand in tokens.css
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3, u = x / W;
  let k = 0; for (const [at, v] of bands) if (u >= at) k = v;
  const g = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  const lift = 255 * Math.min(1, Math.max(0, (g / 255 - 0.5) * 1.05 + 0.53));
  const t = opt.tint * Math.min(1, Math.max(0, (u - S + 0.08) / (1 - S)) ** 0.7);
  for (let c = 0; c < 3; c++) {
    const v = lift / 255, duo = v < 0.5 ? navy[c] + (blue[c] - navy[c]) * v * 2 : blue[c] + (235 - blue[c]) * (v - 0.5) * 1.5;
    print[i + c] = Math.round(data[i + c] * (1 - k) + (lift * (1 - t) + duo * t) * k);
  }
}
const pc = (v) => (v * 100).toFixed(1) + "%";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g"><stop offset="${pc(S - 0.07)}" stop-color="#000"/><stop offset="${pc(S + 0.03)}" stop-color="#fff"/></linearGradient><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#g)"/></mask></defs><g mask="url(#m)"><path d="${d.join("")}" fill="none" stroke="#fff01f" stroke-width="${(opt.line * unit).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
const under = opt.linesOnly ? Buffer.alloc(N * 3) : print;
fs.mkdirSync(path.dirname(dest), { recursive: true });
const full = await sharp(under, { raw: { width: W, height: H, channels: 3 } }).composite([{ input: Buffer.from(svg) }]).png({ compressionLevel: 1 }).toBuffer();
const sizes = [[W, dest], ...(opt.linesOnly ? [] : [1200, 800].filter((w) => w < W).map((w) => [w, dest.replace(/\.webp$/, `-${w}.webp`)]))];
await Promise.all(sizes.map(([w, f]) => sharp(full).resize({ width: w }).webp({ quality: w === W ? 76 : 80, effort: 5 }).toFile(f)));
console.log(`${dest}: ${W} x ${H}, ${d.length} lines, ${sizes.map(([, f]) => Math.round(fs.statSync(f).size / 1024)).join(" / ")} KB`);
