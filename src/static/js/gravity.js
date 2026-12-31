/* Gravity field: a halftone of dots behind a white hero that swells into a picture: a check mark on /contact-thanks
   (message received), a drop of water on /water-mission-case-study (data-shape="drop").
   Loaded only on pages with `gravity: true`. Markup: a .hero with data-loop, holding
   <canvas class="gravity-canvas" aria-hidden="true"> and the h1 the drawing keeps clear of.
   The dots stand on a staggered lattice. Inside the picture they are large and blue; around it small and faint,
   fading out with distance. Once, on load, the picture fills in: the check along its stroke, the drop from the bottom
   up. Then a soft ripple leaves the check's elbow, or the middle of the drop, every few seconds, swelling the dots it
   passes. A new picture is one more entry in SHAPES.
   Gravity, as in beacon.js: every dot within REACH of the cursor is pulled part of the way toward it on a soft
   spring, more the closer it is, so the field gathers under the cursor with a little lag; close dots grow and warm to
   amber. When the cursor leaves, or a finger lifts, they spring back.
   From 64rem the field covers the right two-thirds of the hero, clearing around the headline's words, and the picture
   stands in the middle of the right half (above the cards that rise over /contact-thanks); on narrower screens it sits in the open space under the
   headline. Colors come from the brand tokens.
   The ripple never ends, so the hero takes data-loop for a pause button (WCAG 2.2.2). Paused, the ripple stops and the
   dots let go of the cursor; it also holds offscreen or in a background tab. With reduced motion: one still frame,
   the picture finished, no gravity. */
(function () {
  var canvas = document.querySelector(".gravity-canvas");
  var hero = canvas && canvas.closest(".hero");
  if (!hero || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var title = hero.querySelector("h1");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var css = getComputedStyle(document.documentElement);
  function token(name) { return css.getPropertyValue(name).trim(); }
  var BRAND = token("--color-brand"), NAVY = token("--color-dark"), AMBER = token("--color-amber");

  var REACH = 170, PULL = 0.15;                   // px; share of the way a dot goes at the cursor itself
  var DRAW = 1.3, PERIOD = 6.5, SPEED = 150;      // s to fill the picture in, s between ripples, px a second
  var CHECK = [[-0.5, 0.03], [-0.17, 0.36], [0.5, -0.36]];  // the stroke, in units of its width
  var WEIGHT = 0.085;                             // half the stroke's thickness, in the same units
  var DROP = { r: 0.3, y: 0.18, tip: 0.66 };      // the round part, its center, and the tip's height above it, in units of the drop's height

  var dots = [], width = 0, height = 0, fill = BRAND, source = { x: 0, y: 0 };
  var clock = 0, last = 0, running = false, pointer = null;

  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function smooth(v) { v = clamp(v); return v * v * (3 - 2 * v); }

  // Each shape gives the distance from a point to its edge (under 0 inside) and when that point fills in (0 to 1).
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
    best.d -= WEIGHT;
    return best;
  }
  function toDrop(x, y) {
    var sin = DROP.r / DROP.tip, cos = Math.sqrt(1 - sin * sin);
    var side = Math.abs(x), down = y - DROP.y + DROP.tip;  // from the tip
    var along = side * sin + down * cos;                  // along the straight side, which meets the circle at tip * cos
    var d = along < 0 ? Math.hypot(side, down) : along < DROP.tip * cos ? side * cos - down * sin : Math.hypot(x, y - DROP.y) - DROP.r;
    // A crescent of smaller dots low on the left: light on the water.
    var ring = Math.abs(Math.hypot(x, y - DROP.y) - DROP.r * 0.68), turn = Math.atan2(y - DROP.y, -x);  // 0 at the left, up to a quarter turn at the foot
    var shine = smooth((0.04 - ring) / 0.02) * smooth((turn + 0.35) / 0.3) * smooth((1.45 - turn) / 0.3);
    return { d: d, t: clamp((DROP.y + DROP.r - y) / (DROP.tip + DROP.r)), shine: shine };
  }
  // from: where the ripple starts. blend: the gradient's two ends, navy then blue. cards: whether cards rise over the hero's foot.
  var SHAPES = {
    check: { edge: toCheck, from: CHECK[1], blend: [-0.5, 0.3, 0.5, -0.3], size: [0.36, 0.9, 640], cards: true },
    drop: { edge: toDrop, from: [0, DROP.y], blend: [0, 0.48, 0, -0.35], size: [0.32, 0.84, 460], cards: false }
  };
  var shape = SHAPES[canvas.dataset.shape] || SHAPES.check;

  function build() {
    var box = hero.getBoundingClientRect(), head = title.getBoundingClientRect();
    width = box.width; height = box.height;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    var wide = window.matchMedia("(min-width: 64rem)").matches;
    var open = height - (shape.cards && window.matchMedia("(min-width: 48rem)").matches ? 10 * rem : 0);  // the cards cover the rest
    var under = head.bottom - box.top;
    var size, cx, cy;
    if (wide) {
      size = Math.min(width * shape.size[0], open * shape.size[1], shape.size[2]);
      cx = width * 0.75; cy = open * 0.5;
    } else {
      size = Math.min(width * 0.5, (open - under) * 0.85);
      cx = width * 0.5; cy = under + (open - under) * 0.52;
    }
    var gap = Math.max(9, Math.min(17, size / 27));
    source = { x: cx + shape.from[0] * size, y: cy + shape.from[1] * size };
    fill = ctx.createLinearGradient(cx + shape.blend[0] * size, cy + shape.blend[1] * size, cx + shape.blend[2] * size, cy + shape.blend[3] * size);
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
        var hit = shape.edge((x - cx) / size, (y - cy) / size);
        var mark = smooth((0.028 - hit.d) / 0.056) * (1 - (hit.shine || 0) * 0.5);
        // The faint field thins out away from the picture, and keeps clear of the headline.
        var veil = 1 - smooth((hit.d + WEIGHT) * size / fade) * (wide ? 0.55 : 1);
        veil *= wide ? smooth((x - width / 3) / (width * 0.16)) * smooth((toWords(x, y) - 6) / 44) : smooth((y - under - gap) / (gap * 4));
        veil *= smooth((height - y) / (wide ? 170 : 50));  // no hard edge at the hero's foot
        if (veil < 0.04 && mark < 0.04) continue;
        dots.push({
          x: x, y: y, t: hit.t, mark: mark, veil: veil,
          base: gap * 0.1, full: gap * 0.43, from: Math.hypot(x - source.x, y - source.y),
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

    // The picture.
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
