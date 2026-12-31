/* Bending grid: the drafting grid of the /pricing closing band sinks toward the cursor, like a sheet under a weight.
   Loaded only on pages with `bend: true`. Markup: a closing band with `cta.grid` (.cta-band--grid,
   partials/cta-band.njk); the script adds its own canvas.
   At rest the band shows its CSS grid. While the cursor is over the band, .is-bending hides that grid and its sweep,
   and the canvas draws the same lines in the same places (the pools below repeat the CSS masks in main.css: change them
   together), pulled toward the cursor. The lines light up around it, amber at the center, and stay faint behind the
   words. When the cursor leaves, or a finger lifts, the grid springs flat and the CSS one comes back.
   Nothing moves unless the visitor moves it, so there is no pause button, and frames run only while it bends.
   It does nothing with reduced motion. */
(function () {
  var band = document.querySelector(".cta-band--grid");
  if (!band || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var canvas = document.createElement("canvas");
  canvas.className = "bend-canvas";
  canvas.setAttribute("aria-hidden", "true");
  var ctx = canvas.getContext && canvas.getContext("2d");
  if (!ctx) return;
  band.prepend(canvas);

  var css = getComputedStyle(document.documentElement);
  var MAJOR = css.getPropertyValue("--color-grid").trim(), MINOR = css.getPropertyValue("--color-grid-fine").trim();
  var LIGHT = css.getPropertyValue("--color-hud-link").trim(), AMBER = css.getPropertyValue("--color-amber").trim();

  var WELL = 130, DEPTH = 0.62;   // px across the well; share of the way a line goes at the cursor (under 1, so it never folds)
  var STEP = 12, SHADES = 12;     // px a segment; levels of strength, so each level is one stroke

  var width = 0, height = 0, cell = 0, left = 0, top = 0, logo = null, words = [];
  var at = { x: 0, y: 0, vx: 0, vy: 0, pull: 0, v: 0 }, pointer = null, running = false, last = 0, owed = 0;

  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function smooth(v) { v = clamp(v); return v * v * (3 - 2 * v); }

  function measure() {
    var box = canvas.getBoundingClientRect();
    width = box.width; height = box.height;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    // Where the CSS grid's lines fall: a stand-in with the frame's own size and place, measured and removed.
    var probe = document.createElement("div");
    probe.style.cssText = "position:absolute;visibility:hidden;width:var(--alpha-frame);height:var(--alpha-w);right:var(--alpha-frame-right);bottom:var(--alpha-frame-top);margin-right:0";
    band.appendChild(probe);
    var frame = probe.getBoundingClientRect(), size = frame.height;
    probe.style.right = "var(--alpha-right)";
    var edge = box.right - probe.getBoundingClientRect().right;
    probe.remove();
    cell = frame.width / 16;
    left = frame.right - box.left; top = frame.bottom - box.top;  // a corner of the grid; lines run from it both ways
    logo = { x: width - edge - size / 2, y: height + size / 6, r: size };

    words = [];
    band.querySelectorAll("h2, .lead, .button").forEach(function (el) {
      var range = document.createRange();
      range.selectNodeContents(el);
      [].forEach.call(el.matches(".button") ? [el.getBoundingClientRect()] : range.getClientRects(), function (r) {
        words.push({ l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top });
      });
    });
  }

  // How strongly the CSS shows its grid at a point: the two pools of its mask.
  function pool(x, y) {
    var a = clamp(1 - Math.hypot((x - width * 0.74) / (width * 0.42), (y - height * 0.46) / (height * 0.6)) / 0.75);
    var b = clamp(1 - (Math.hypot(x - logo.x, y - logo.y) / logo.r - 0.25) / 0.75);
    return a + b - a * b;
  }
  function clear(x, y) {
    var d = Infinity;
    for (var i = 0; i < words.length; i++) {
      var r = words[i];
      d = Math.min(d, Math.hypot(Math.max(r.l - x, 0, x - r.r), Math.max(r.t - y, 0, y - r.b)));
    }
    return 0.25 + 0.75 * smooth(d / 40);
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    var rest = [[], []], lit = [], warm = [], i;  // the resting lines (minor, major), the light on them, the amber
    for (i = 0; i <= SHADES; i++) { rest[0].push(null); rest[1].push(null); lit.push(null); warm.push(null); }
    function add(list, shade, x1, y1, x2, y2) {
      var k = Math.round(clamp(shade) * SHADES);
      if (!k) return;
      if (!list[k]) list[k] = new Path2D();
      list[k].moveTo(x1, y1); list[k].lineTo(x2, y2);
    }
    function well(x, y) {
      var dx = at.x - x, dy = at.y - y;
      return Math.exp(-(dx * dx + dy * dy) / (WELL * WELL));
    }
    function line(x, y, dx, dy, steps, major) {
      var w = well(x, y), px = x + (at.x - x) * w * DEPTH * at.pull, py = y + (at.y - y) * w * DEPTH * at.pull;
      for (var n = 1; n <= steps; n++) {
        var qx = x + dx * n, qy = y + dy * n, v = well(qx, qy);
        var nx = qx + (at.x - qx) * v * DEPTH * at.pull, ny = qy + (at.y - qy) * v * DEPTH * at.pull;
        add(rest[major ? 1 : 0], pool(qx, qy), px, py, nx, ny);
        if (v > 0.03 && at.pull > 0.02) {
          var glow = v * at.pull * clear(nx, ny);
          add(lit, glow * (major ? 0.75 : 0.5), px, py, nx, ny);
          if (v > 0.45) add(warm, (v - 0.45) * 1.8 * at.pull * clear(nx, ny), px, py, nx, ny);
        }
        px = nx; py = ny;
      }
    }
    var first = Math.ceil((0 - left) / cell), end = Math.floor((width - left) / cell);
    for (i = first; i <= end; i++) line(left + i * cell + 0.5, 0, 0, STEP, Math.ceil(height / STEP), i % 4 === 0);
    first = Math.ceil((0 - top) / cell); end = Math.floor((height - top) / cell);
    for (i = first; i <= end; i++) line(0, top + i * cell + 0.5, STEP, 0, Math.ceil(width / STEP), i % 4 === 0);

    function stroke(list, color, weight) {
      ctx.strokeStyle = color; ctx.lineWidth = weight;
      list.forEach(function (path, k) { if (path) { ctx.globalAlpha = k / SHADES; ctx.stroke(path); } });
    }
    stroke(rest[0], MINOR, 1);
    stroke(rest[1], MINOR, 1);  // the CSS draws the fine line under every major one too
    stroke(rest[1], MAJOR, 1);
    stroke(lit, LIGHT, 1);
    stroke(warm, AMBER, 1.4);
    ctx.globalAlpha = clamp(at.pull) * clear(at.x, at.y);
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(at.x, at.y, 4, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // One step of the springs, at 60 a second whatever the screen's rate. Returns whether anything still moves.
  function step() {
    var goal = pointer ? 1 : 0;
    if (pointer) {
      at.vx = (at.vx + (pointer.x - at.x) * 0.06) * 0.74;
      at.vy = (at.vy + (pointer.y - at.y) * 0.06) * 0.74;
    } else { at.vx *= 0.8; at.vy *= 0.8; }
    at.x += at.vx; at.y += at.vy;
    at.v = (at.v + (goal - at.pull) * 0.05) * 0.82;
    at.pull += at.v;
    return Math.abs(at.vx) + Math.abs(at.vy) > 0.02 || Math.abs(at.v) > 0.0008 || Math.abs(goal - at.pull) > 0.004;
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000), moving = owed + dt < 1 / 60;
    last = now;
    for (owed += dt; owed >= 1 / 60; owed -= 1 / 60) moving = step() || moving;
    draw();
    if (moving) { requestAnimationFrame(frame); return; }
    running = false;
    if (!pointer) band.classList.remove("is-bending");
  }
  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  document.addEventListener("pointermove", function (e) {
    var b = band.getBoundingClientRect();
    var inside = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    if (!inside) { release(); return; }
    var c = canvas.getBoundingClientRect(), fresh = !band.classList.contains("is-bending");
    pointer = { x: e.clientX - c.left, y: e.clientY - c.top };
    if (fresh) {  // the well opens where the cursor came in
      measure();
      at.x = pointer.x; at.y = pointer.y; at.vx = at.vy = at.v = at.pull = 0;
      draw();
      band.classList.add("is-bending");
    }
    start();
  }, { passive: true });
  function release() { if (pointer) { pointer = null; start(); } }
  document.documentElement.addEventListener("pointerleave", release);
  document.addEventListener("pointercancel", release);
  document.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") release(); });
  new ResizeObserver(function () {
    if (band.classList.contains("is-bending")) { measure(); start(); }
  }).observe(band);
})();
