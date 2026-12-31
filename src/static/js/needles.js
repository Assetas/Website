/* Compass needles: the field of short lines behind the 404 hero. Loaded only on pages with `needles: true`. Markup: an
   element with .hero--needles holding <canvas class="needles-canvas" aria-hidden="true"> and the h1 the field keeps
   clear of.
   On load the needles swing round and settle pointing down, at the closest matches under the hero. While the cursor is
   over the hero they all turn to point at it, each on its own soft spring, and the close ones grow and warm to amber.
   When the cursor leaves, or a finger lifts, they swing back down.
   Nothing moves unless the visitor moves it, and the opening swing is over in about two seconds, so there is no pause
   button (WCAG 2.2.2 covers motion over 5 s). Frames run only while a needle is turning. With reduced motion: one still
   frame, pointing down. */
(function () {
  var hero = document.querySelector(".hero--needles");
  var canvas = hero && hero.querySelector(".needles-canvas");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var title = hero.querySelector("h1");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var css = getComputedStyle(document.documentElement);
  var AMBER = css.getPropertyValue("--color-amber").trim(), WHITE = css.getPropertyValue("--color-on-fill").trim();

  var GAP = 30, HALF = 7, REACH = 260;  // px between needles, half a needle's length, how far the amber glow reaches
  var DOWN = Math.PI / 2;

  var needles = [], width = 0, height = 0, pointer = null, running = false, last = 0, owed = 0, opened = false;

  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function smooth(v) { v = clamp(v); return v * v * (3 - 2 * v); }

  function build() {
    var box = hero.getBoundingClientRect();
    width = box.width; height = box.height;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    // The headline's lines, as wide as their words.
    var range = document.createRange();
    range.selectNodeContents(title);
    var words = [].map.call(range.getClientRects(), function (r) {
      return { l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top };
    });

    needles = [];
    var cols = Math.round(width / GAP), rows = Math.round(height / GAP);
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var x = (i + 0.5) * width / cols, y = (j + 0.5) * height / rows;
        var clear = Math.min.apply(null, words.map(function (r) {
          return Math.hypot(Math.max(r.l - x, 0, x - r.r), Math.max(r.t - y, 0, y - r.b));
        }));
        var veil = smooth((clear - 10) / 50);
        if (veil < 0.04) continue;
        // The first field starts out pointing up and to the left, and swings down in a wave from the left.
        needles.push({ x: x, y: y, veil: veil, a: still || opened ? DOWN : -2.4, v: 0, heat: 0, wait: still || opened ? 0 : x / width * 40 });
      }
    }
    opened = true;
  }

  // One step of the springs, at 60 a second whatever the screen's rate. Returns whether anything still moves.
  function step() {
    var moving = false;
    needles.forEach(function (n) {
      if (n.wait > 0 && !pointer) { n.wait--; moving = true; return; }
      var aim = DOWN, warm = 0;
      if (pointer) {
        var dx = pointer.x - n.x, dy = pointer.y - n.y;
        aim = Math.atan2(dy, dx);
        warm = clamp(1 - Math.hypot(dx, dy) / REACH);
      }
      var turn = Math.atan2(Math.sin(aim - n.a), Math.cos(aim - n.a));  // the short way round
      n.v = (n.v + turn * 0.045) * 0.85;
      n.a += n.v;
      n.heat += (warm - n.heat) * 0.12;
      if (Math.abs(n.v) > 0.0005 || Math.abs(turn) > 0.002 || Math.abs(warm - n.heat) > 0.004) moving = true;
    });
    return moving;
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = "round";
    needles.forEach(function (n) {
      var half = HALF + n.heat * 5, cos = Math.cos(n.a), sin = Math.sin(n.a);
      var x = n.x + cos * half, y = n.y + sin * half;
      ctx.strokeStyle = ctx.fillStyle = n.heat > 0.5 ? AMBER : WHITE;
      ctx.globalAlpha = n.veil * (0.38 + n.heat * 0.62);
      ctx.lineWidth = 1.6 + n.heat * 1.2;
      ctx.beginPath();
      ctx.moveTo(n.x - cos * half, n.y - sin * half);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();  // the head, so a needle shows which way it points
      ctx.arc(x, y, 2.3 + n.heat * 1.2, 0, 6.2832);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000), moving = owed + dt < 1 / 60;
    last = now;
    for (owed += dt; owed >= 1 / 60; owed -= 1 / 60) moving = step() || moving;
    draw();
    if (moving) requestAnimationFrame(frame); else running = false;
  }
  function start() {
    if (still || running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function rebuild() { build(); draw(); start(); }
  rebuild();
  new ResizeObserver(function () {
    var box = hero.getBoundingClientRect();
    if (Math.abs(box.width - width) > 0.5 || Math.abs(box.height - height) > 0.5) rebuild();
  }).observe(hero);
  if (document.fonts) document.fonts.ready.then(rebuild);  // the headline's lines are final once Inter is in
  if (still) return;

  document.addEventListener("pointermove", function (e) {
    var b = hero.getBoundingClientRect();
    var inside = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    if (!inside && !pointer) return;
    pointer = inside ? { x: e.clientX - b.left, y: e.clientY - b.top } : null;
    start();
  }, { passive: true });
  function release() { if (pointer) { pointer = null; start(); } }
  document.documentElement.addEventListener("pointerleave", release);
  document.addEventListener("pointercancel", release);
  document.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") release(); });
})();
