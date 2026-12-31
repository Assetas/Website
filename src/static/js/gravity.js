/* Gravity field: a halftone of dots behind the /contact-thanks hero that swells into a check mark: message received.
   Loaded only on pages with `gravity: true`. Markup: an element with .hero--received and data-loop, holding
   <canvas class="gravity-canvas" aria-hidden="true"> and the h1 the drawing keeps clear of.
   The dots stand on a staggered lattice. Inside the check they are large and blue; around it small and faint,
   fading out with distance. Once, on load, the check fills in along its stroke. Then a soft ripple leaves its elbow
   every few seconds, swelling the dots it passes.
   Gravity, as in beacon.js: every dot within REACH of the cursor is pulled part of the way toward it on a soft
   spring, more the closer it is, so the field gathers under the cursor with a little lag; close dots grow and warm to
   amber. When the cursor leaves, or a finger lifts, they spring back.
   From 64rem the field covers the right two-thirds of the hero, clearing around the headline's words, and the check
   stands in the middle of the right half, above the cards; on narrower screens it sits in the open space under the
   headline. Colors come from the brand tokens.
   The ripple never ends, so the hero takes data-loop for a pause button (WCAG 2.2.2). Paused, the ripple stops and the
   dots let go of the cursor; it also holds offscreen or in a background tab. With reduced motion: one still frame,
   the check finished, no gravity. */
(function () {
  var hero = document.querySelector(".hero--received");
  var canvas = hero && hero.querySelector(".gravity-canvas");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var title = hero.querySelector("h1");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var css = getComputedStyle(document.documentElement);
  function token(name) { return css.getPropertyValue(name).trim(); }
  var BRAND = token("--color-brand"), NAVY = token("--color-dark"), AMBER = token("--color-amber");

  var REACH = 170, PULL = 0.15;                   // px; share of the way a dot goes at the cursor itself
  var DRAW = 1.3, PERIOD = 6.5, SPEED = 150;      // s to fill the check in, s between ripples, px a second
  var CHECK = [[-0.5, 0.03], [-0.17, 0.36], [0.5, -0.36]];  // the stroke, in units of its width
  var WEIGHT = 0.085;                             // half the stroke's thickness, in the same units

  var dots = [], width = 0, height = 0, fill = BRAND, elbow = { x: 0, y: 0 };
  var clock = 0, last = 0, running = false, pointer = null;

  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function smooth(v) { v = clamp(v); return v * v * (3 - 2 * v); }

  // Distance from a point to the check, and how far along the stroke (0 to 1) its nearest point lies.
  function toCheck(x, y) {
    var best = { d: Infinity, t: 0 }, run = 0, total = 0, i, a, b;
    for (i = 0; i < 2; i++) total += Math.hypot(CHECK[i + 1][0] - CHECK[i][0], CHECK[i + 1][1] - CHECK[i][1]);
    for (i = 0; i < 2; i++) {
      a = CHECK[i]; b = CHECK[i + 1];
      var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      var k = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (len * len));
      var d = Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k);
      if (d < best.d) best = { d: d, t: (run + len * k) / total };
      run += len;
    }
    return best;
  }

  function build() {
    var box = hero.getBoundingClientRect(), head = title.getBoundingClientRect();
    width = box.width; height = box.height;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    var wide = window.matchMedia("(min-width: 64rem)").matches;
    var open = height - (window.matchMedia("(min-width: 48rem)").matches ? 10 * rem : 0);  // the cards cover the rest
    var under = head.bottom - box.top;
    var size, cx, cy;
    if (wide) {
      size = Math.min(width * 0.36, open * 0.9, 640);
      cx = width * 0.75; cy = open * 0.5;
    } else {
      size = Math.min(width * 0.5, (open - under) * 0.85);
      cx = width * 0.5; cy = under + (open - under) * 0.52;
    }
    var gap = Math.max(9, Math.min(17, size / 27));
    elbow = { x: cx + CHECK[1][0] * size, y: cy + CHECK[1][1] * size };
    fill = ctx.createLinearGradient(cx - size / 2, cy + size * 0.3, cx + size / 2, cy - size * 0.3);
    fill.addColorStop(0, NAVY); fill.addColorStop(0.75, BRAND);

    // The headline's lines, as wide as their words.
    var range = document.createRange();
    range.selectNodeContents(title);
    var words = [].map.call(range.getClientRects(), function (r) {
      return { l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top };
    });
    function toWords(x, y) {
      return Math.min.apply(null, words.map(function (r) {
        return Math.hypot(Math.max(r.l - x, 0, x - r.r), Math.max(r.t - y, 0, y - r.b));
      }));
    }

    dots = [];
    var row = 0, fade = wide ? size * 0.95 : size * 0.75;
    for (var y = gap / 2; y < height; y += gap * 0.866, row++) {
      for (var x = row % 2 ? gap : gap / 2; x < width; x += gap) {
        var hit = toCheck((x - cx) / size, (y - cy) / size);
        var mark = smooth((WEIGHT + 0.028 - hit.d) / 0.056);
        // The faint field thins out away from the check, and keeps clear of the headline.
        var veil = 1 - smooth(hit.d * size / fade) * (wide ? 0.55 : 1);
        veil *= wide ? smooth((x - width / 3) / (width * 0.16)) * smooth((toWords(x, y) - 6) / 44) : smooth((y - under - gap) / (gap * 4));
        veil *= smooth((height - y) / (wide ? 170 : 50));  // no hard edge at the hero's foot, between the cards
        if (veil < 0.04 && mark < 0.04) continue;
        dots.push({
          x: x, y: y, t: hit.t, mark: mark, veil: veil,
          base: gap * 0.1, full: gap * 0.43, from: Math.hypot(x - elbow.x, y - elbow.y),
          ox: 0, oy: 0, vx: 0, vy: 0, heat: 0, r: 0
        });
      }
    }
  }

  // One step of the springs, at 60 a second whatever the screen's rate. Returns whether anything still moves.
  function step(active) {
    var moving = false;
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i], tx = 0, ty = 0, warm = 0;
      if (active) {
        var dx = pointer.x - d.x, dy = pointer.y - d.y, dist = Math.hypot(dx, dy);
        if (dist < REACH) {
          warm = 1 - dist / REACH;
          tx = dx * warm * PULL; ty = dy * warm * PULL;
        }
      }
      d.vx = (d.vx + (tx - d.ox) * 0.07) * 0.84;
      d.vy = (d.vy + (ty - d.oy) * 0.07) * 0.84;
      d.ox += d.vx; d.oy += d.vy;
      d.heat += (warm - d.heat) * 0.12;
      if (Math.abs(d.vx) + Math.abs(d.vy) > 0.01 || d.heat > 0.01) moving = true;
    }
    return moving;
  }

  function circle(d, r) {
    var x = d.x + d.ox, y = d.y + d.oy;
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, 6.2832);
  }

  function draw() {
    var i, d, drawn = still ? 2 : smooth(clock / DRAW) * 1.25;
    var front = clock > DRAW ? ((clock - DRAW) % PERIOD) * SPEED : -1e4;
    ctx.clearRect(0, 0, width, height);

    // The faint field, in four strengths so each is one fill.
    ctx.fillStyle = BRAND;
    for (var band = 0; band < 4; band++) {
      ctx.globalAlpha = 0.1 + band * 0.09;
      ctx.beginPath();
      for (i = 0; i < dots.length; i++) {
        d = dots[i];
        var on = d.mark * smooth((drawn - d.t) / 0.25);
        var off = (d.from - front) / 60;
        var wave = still ? 0 : Math.exp(-off * off) * Math.max(0, 1 - front / 900);
        d.r = (d.base + (d.full - d.base) * on) * (1 + d.heat * 0.5 * (1 - on)) + d.base * wave * (1.1 - on * 0.4) + d.heat * d.base * 1.6 * (1 - on);
        d.on = on;
        if (on < 0.35 && Math.min(3, Math.floor(d.veil * 4)) === band) circle(d, d.r);
      }
      ctx.fill();
    }

    // The check.
    ctx.globalAlpha = 1;
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (i = 0; i < dots.length; i++) if (dots[i].on >= 0.35) circle(dots[i], dots[i].r);
    ctx.fill();

    // Amber over the dots near the cursor. The change is quick, so few dots show the muddy mix of amber and blue.
    ctx.fillStyle = AMBER;
    for (i = 0; i < dots.length; i++) {
      d = dots[i];
      if (d.heat < 0.3) continue;
      ctx.globalAlpha = smooth((d.heat - 0.3) / 0.25) * Math.max(d.veil, d.on);
      ctx.beginPath();
      circle(d, d.r);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  var owed = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    var held = hero.classList.contains("is-paused");
    if (hero.classList.contains("is-offscreen") || document.hidden) { running = false; return; }
    if (!held) clock += dt;
    var moving = false;
    for (owed += dt; owed >= 1 / 60; owed -= 1 / 60) moving = step(pointer && !held) || moving;
    draw();
    if (held && !moving && !dots.some(function (d) { return d.heat > 0.01; })) { running = false; return; }
    requestAnimationFrame(frame);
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
  if (document.fonts) document.fonts.ready.then(rebuild);  // the headline's height is final once Inter is in
  if (still) return;

  // The cards that overlap the hero count as over it, as on /contact.
  document.addEventListener("pointermove", function (e) {
    var b = hero.getBoundingClientRect();
    var inside = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    pointer = inside ? { x: e.clientX - b.left, y: e.clientY - b.top } : null;
  }, { passive: true });
  function release() { pointer = null; }
  document.documentElement.addEventListener("pointerleave", release);
  document.addEventListener("pointercancel", release);
  document.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") release(); });
  document.addEventListener("visibilitychange", start);
  new MutationObserver(start).observe(hero, { attributes: true, attributeFilter: ["class"] });  // pause, play, back on screen
})();
