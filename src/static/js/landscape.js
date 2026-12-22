/* System landscape: data packets that run between the systems in the /api hero (partials/hero-landscape.njk). Each
   packet leaves a random system, runs along that system's route (.ls-line, drawn from the system to the center) to
   Assetas, waits a moment out of sight behind the center node, then leaves for another random system. The systems, the pace,
   the pauses, and the color (mostly blue, some amber) are all random, so no pattern repeats. Traffic runs both ways:
   packets keep to the right of the line, like a road, and each lane carries one at a time, so none collide. As a packet
   leaves or reaches a system, its tile is outlined in the packet's color (.is-live, .is-amber).
   Loaded only on pages with `landscape: true`. The hero takes data-loop for a pause button (WCAG 2.2.2); everything
   holds while it is paused or offscreen. Without JS or with reduced motion the drawing's own still packets show. */
(function () {
  var layer = document.querySelector(".ls-packets");
  if (!layer || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var COUNT = 8, SLOW = 80, FAST = 140;  /* packets, and their pace in drawing units a second */
  var LANE = 6, GLOW = 0.8;  /* how far a packet keeps to the right of the line; seconds a tile stays outlined */
  var host = layer.closest("[data-loop]");
  var tiles = document.querySelectorAll(".ls-system");
  var routes = [].map.call(document.querySelectorAll(".ls-line"), function (path, i) {
    var start = path.getPointAtLength(0), along = path.getPointAtLength(1);
    return {
      path: path, length: path.getTotalLength(), tile: tiles[i], glow: 0, busy: { in: false, out: false },
      edge: Math.abs(along.x - start.x) > 0.5 ? 62 : 44  /* where the route comes out from under its 124 x 88 tile */
    };
  });
  function between(a, b) { return a + Math.random() * (b - a); }
  function freeRoute(lane, not) {
    var open = routes.filter(function (r) { return !r.busy[lane] && r !== not; });
    return open.length ? open[Math.floor(Math.random() * open.length)] : null;
  }
  function light(r, amber) {
    r.glow = GLOW;
    r.tile.classList.add("is-live");
    r.tile.classList.toggle("is-amber", amber);
  }

  layer.textContent = "";
  var packets = [];
  for (var i = 0; i < COUNT; i++) {
    var el = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    el.setAttribute("x", -10); el.setAttribute("y", -4.5);
    el.setAttribute("width", 20); el.setAttribute("height", 9); el.setAttribute("rx", 4.5);
    el.style.display = "none";
    layer.appendChild(el);
    packets.push({ el: el, route: null, from: null, lane: i % 2 ? "in" : "out", amber: false, pace: between(SLOW, FAST), at: 0, wait: i * between(0.1, 0.4) });
  }

  function launch(p) {
    var lane = p.lane === "in" ? "out" : "in";  /* in to Assetas, then out, then in again from somewhere new */
    var next = freeRoute(lane, p.from);
    if (!next) { p.wait = 0.3; return; }
    p.lane = lane;
    p.from = p.route = next;
    next.busy[lane] = true;
    p.at = 0;
    if (lane === "in") {
      p.pace = between(SLOW, FAST);
      p.amber = Math.random() < 0.3;
      p.el.setAttribute("class", p.amber ? "is-amber" : "");
      light(next, p.amber);
    }
    p.el.style.display = "";
  }
  function step(p, dt) {
    if (!p.route) {
      p.wait -= dt;
      if (p.wait > 0) return;
      launch(p);
      if (!p.route) return;
    }
    p.at += p.pace * dt;
    var r = p.route, inward = p.lane === "in", run = r.length - r.edge;
    if (p.at >= run) {
      r.busy[p.lane] = false;
      p.route = null;
      p.el.style.display = "none";
      p.wait = inward ? between(0.1, 0.5) : between(0.2, 1.2);
      if (!inward) light(r, p.amber);
      return;
    }
    var d = inward ? r.edge + p.at : r.length - p.at;
    var here = r.path.getPointAtLength(d);
    var a = r.path.getPointAtLength(Math.max(0, d - 3)), b = r.path.getPointAtLength(Math.min(r.length, d + 3));
    var turn = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + (inward ? 0 : 180);
    p.el.setAttribute("transform", "translate(" + here.x.toFixed(2) + " " + here.y.toFixed(2) + ") rotate(" + turn.toFixed(1) + ") translate(0 " + LANE + ")");
  }
  function fade(r, dt) {
    if (r.glow <= 0) return;
    r.glow -= dt;
    if (r.glow <= 0) r.tile.classList.remove("is-live", "is-amber");
  }

  var last = 0;
  function frame(now) {
    var dt = Math.min((now - last) / 1000, 0.1);  /* a background tab picks up where it stopped */
    last = now;
    if (!host || !(host.classList.contains("is-paused") || host.classList.contains("is-offscreen"))) {
      packets.forEach(function (p) { step(p, dt); });
      routes.forEach(function (r) { fade(r, dt); });
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(function (now) { last = now; frame(now); });
})();
