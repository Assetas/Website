// The Hampel identifier figure on /ai (#hampel; static/js/hampel.js animates it). Sample data, not a client's: a
// vibration tag on compressor C-4 (in/s), matching the drawn anomaly card (baseline 0.18, spike 0.41). The series is
// fixed (seeded noise), so the build always draws the same chart, and every number the figure shows is computed here
// with the same test the copy states: window of 2K + 1 readings, median m, MAD, sigma = 1.4826 x MAD, flag when
// |x - m| > T x sigma. The planted events are three outliers and one real level shift; the build throws if the test
// flags anything else, so a change to the series can't quietly put a false alarm on the page.

const N = 64;          // readings
const K = 4;           // half-window: each reading is judged against 2K + 1 = 9
const T = 3;           // threshold, in scaled MADs
const SCALE = 1.4826;  // MAD to standard deviation, for normally distributed noise

// Seeded noise (a small LCG and Box-Muller), so the series is the same on every build.
let seed = 33;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const gauss = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());

const SHIFT_AT = 42;   // a real change in level from here on: the median should follow it, not flag it
const OUTLIERS = { 14: 0.41, 27: 0.112, 54: 0.335 };

const x = [];
for (let i = 0; i < N; i++) {
  const level = i < SHIFT_AT ? 0.18 : 0.235;
  x.push(+(OUTLIERS[i] ?? level + gauss() * 0.006).toFixed(3));
}

const median = (a) => { const s = [...a].sort((p, q) => p - q); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// One entry per reading that has a full window (the first and last K don't).
const steps = [];
for (let i = K; i < N - K; i++) {
  const win = x.slice(i - K, i + K + 1);
  const m = median(win);
  const mad = median(win.map((v) => Math.abs(v - m)));
  const sigma = SCALE * mad;
  const score = sigma ? Math.abs(x[i] - m) / sigma : 0;
  steps.push({ i, x: x[i], win, m: +m.toFixed(3), mad: +mad.toFixed(4), sigma: +sigma.toFixed(4), score: +score.toFixed(1), flag: score > T });
}

const flagged = steps.filter((s) => s.flag).map((s) => s.i);
const planted = Object.keys(OUTLIERS).map(Number);
if (flagged.join() !== planted.join()) {
  throw new Error(`hampelChart.js: the test flags readings ${flagged.join(", ")}, but only ${planted.join(", ")} are planted outliers. Change the seed.`);
}

// Chart geometry, in the SVG's viewBox units.
const W = 960, H = 340, PAD = { l: 56, r: 20, t: 20, b: 36 };
const Y0 = 0.08, Y1 = 0.44;
const px = (i) => +(PAD.l + (i * (W - PAD.l - PAD.r)) / (N - 1)).toFixed(1);
const py = (v) => +(PAD.t + ((Y1 - v) * (H - PAD.t - PAD.b)) / (Y1 - Y0)).toFixed(1);
const dx = +((W - PAD.l - PAD.r) / (N - 1)).toFixed(2);

const line = (pts) => pts.map(([a, b], n) => `${n ? "L" : "M"}${a} ${b}`).join(" ");
const upper = steps.map((s) => [px(s.i), py(s.m + T * s.sigma)]);
const lower = steps.map((s) => [px(s.i), py(s.m - T * s.sigma)]).reverse();

// The example the figure shows without JS, and where the readout starts: the first outlier. Its numbers come
// formatted (Nunjucks has no number formatting), with the same places hampel.js prints.
const first = steps.find((s) => s.flag);
const example = { ...first, text: { win: first.win.map((v) => v.toFixed(3)), x: first.x.toFixed(3), m: first.m.toFixed(3), mad: first.mad.toFixed(4), sigma: first.sigma.toFixed(4), score: first.score.toFixed(1) } };

export default {
  N, K, T, SCALE, W, H, dx, example,
  window: 2 * K + 1,
  points: x.map((v, i) => ({ i, v, label: v.toFixed(3), cx: px(i), cy: py(v), flag: flagged.includes(i), outlier: OUTLIERS[i] !== undefined })),
  readingPath: line(x.map((v, i) => [px(i), py(v)])),
  medianPath: line(steps.map((s) => [px(s.i), py(s.m)])),
  bandPath: line([...upper, ...lower]) + " Z",
  shift: { x: px(SHIFT_AT), y: py(0.235) },
  plot: { l: PAD.l, r: W - PAD.r, t: PAD.t, b: H - PAD.b },
  yTicks: [0.1, 0.2, 0.3, 0.4].map((v) => ({ v: v.toFixed(2), y: py(v) })),
  // What the script needs, per step: the window's left edge, and the numbers the readout shows.
  steps: steps.map((s) => ({ i: s.i, x: s.x, win: s.win, m: s.m, mad: s.mad, sigma: s.sigma, score: s.score, flag: s.flag, left: +(px(s.i - K) - dx / 2).toFixed(1), cx: px(s.i) }))
};
