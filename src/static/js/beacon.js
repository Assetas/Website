/* Beacon dots: makes the orbit dots of the /contact hero (partials/hero-beacon.njk) magnetic. Loaded only on pages
   with `beacon: true`. Markup: an element with .hero--beacon holding <svg class="hero-beacon">, whose
   <g class="bc-orbit"> groups hold the dots as <circle>s; the groups turn by CSS, and this works in each group's own
   turning coordinates, so a dot keeps its place on the orbit.
   While the cursor is over the hero (the form that overlaps it included), every dot within reach (REACH, in viewBox
   units) is pulled part of the way toward it on a soft spring, more the closer it is, so the clusters lean in and
   gather with a little lag. Close dots warm up (.is-lit: amber, larger, opaque), and thin amber links run from the
   cursor to the nearest few (LINKS), with a faint ring at the cursor: a small constellation that forms where you
   point. When the cursor leaves, the dots spring back to their orbits and the links fade.
   It does nothing with reduced motion, and lets go while the hero's pause button is on (.is-paused). Frames run
   only while something is moving. */
(function () {
  var hero = document.querySelector(".hero--beacon");
  var svg = hero && hero.querySelector(".hero-beacon");
  if (!svg || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var NS = "http://www.w3.org/2000/svg";
  var REACH = 220, PULL = 0.3, LINKS = 7;

  var dots = [];
  svg.querySelectorAll(".bc-orbit").forEach(function (group) {
    group.querySelectorAll("circle").forEach(function (c) {
      dots.push({
        el: c, group: group,
        x: +c.getAttribute("cx"), y: +c.getAttribute("cy"), r: +c.getAttribute("r"),
        ox: 0, oy: 0, vx: 0, vy: 0, heat: 0, lit: false
      });
    });
  });
  if (!dots.length) return;

  // Links and the cursor ring sit in the svg's own coordinates, under the center node.
  var core = svg.querySelector(".bc-core");
  var layer = document.createElementNS(NS, "g");
  layer.setAttribute("class", "bc-links");
  svg.insertBefore(layer, core);
  var lines = [];
  for (var i = 0; i < LINKS; i++) {
    var line = document.createElementNS(NS, "line");
    layer.appendChild(line);
    lines.push(line);
  }
  var ring = document.createElementNS(NS, "circle");
  ring.setAttribute("class", "bc-cursor");
  ring.setAttribute("r", "16");
  layer.appendChild(ring);

  var pointer = null;   // client coordinates while over the hero
  var running = false;
  var pt = svg.createSVGPoint();

  function toLocal(x, y, m) { pt.x = x; pt.y = y; return pt.matrixTransform(m); }

  document.addEventListener("pointermove", function (e) {
    var b = hero.getBoundingClientRect();
    var inside = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    pointer = inside ? { x: e.clientX, y: e.clientY } : null;
    start();
  }, { passive: true });
  document.addEventListener("pointerleave", function () { pointer = null; start(); });

  function start() {
    if (!running) { running = true; requestAnimationFrame(frame); }
  }

  function frame() {
    var active = pointer && !hero.classList.contains("is-paused");
    var rootInv = svg.getScreenCTM().inverse();
    var cursor = active ? toLocal(pointer.x, pointer.y, rootInv) : null;
    var groupInv = new Map(), groupM = new Map();
    var moving = false;

    dots.forEach(function (d) {
      if (!groupInv.has(d.group)) {
        var m = d.group.getScreenCTM();
        groupM.set(d.group, m);
        groupInv.set(d.group, m.inverse());
      }
      var tx = 0, ty = 0, warm = 0;
      if (active) {
        var p = toLocal(pointer.x, pointer.y, groupInv.get(d.group));
        var dx = p.x - d.x, dy = p.y - d.y, dist = Math.hypot(dx, dy);
        if (dist < REACH) {
          var k = 1 - dist / REACH;
          tx = dx * k * k * PULL; ty = dy * k * k * PULL;
          warm = k;
        }
      }
      d.vx = (d.vx + (tx - d.ox) * 0.07) * 0.84;
      d.vy = (d.vy + (ty - d.oy) * 0.07) * 0.84;
      d.ox += d.vx; d.oy += d.vy;
      d.heat += (warm - d.heat) * 0.12;
      if (Math.abs(d.vx) + Math.abs(d.vy) > 0.01 || Math.abs(d.ox) + Math.abs(d.oy) > 0.05 || d.heat > 0.01) moving = true;

      d.el.setAttribute("cx", (d.x + d.ox).toFixed(1));
      d.el.setAttribute("cy", (d.y + d.oy).toFixed(1));
      d.el.setAttribute("r", (d.r * (1 + d.heat * 1.4)).toFixed(2));
      d.el.style.opacity = (0.55 + d.heat * 0.45).toFixed(2);
      var lit = d.heat > 0.3;
      if (lit !== d.lit) { d.el.classList.toggle("is-lit", lit); d.lit = lit; }
    });

    // The nearest warm dots, linked to the cursor in the svg's own coordinates.
    var near = dots.filter(function (d) { return d.heat > 0.15; })
      .sort(function (a, b) { return b.heat - a.heat; }).slice(0, LINKS);
    lines.forEach(function (line, i) {
      var d = near[i];
      if (!d || !cursor) { line.style.opacity = 0; return; }
      var s = toLocal(d.x + d.ox, d.y + d.oy, groupM.get(d.group));
      var q = toLocal(s.x, s.y, rootInv);
      line.setAttribute("x1", cursor.x.toFixed(1)); line.setAttribute("y1", cursor.y.toFixed(1));
      line.setAttribute("x2", q.x.toFixed(1)); line.setAttribute("y2", q.y.toFixed(1));
      line.style.opacity = (d.heat * 0.7).toFixed(2);
    });
    if (cursor && near.length) {
      ring.setAttribute("cx", cursor.x.toFixed(1)); ring.setAttribute("cy", cursor.y.toFixed(1));
      ring.style.opacity = Math.min(1, near[0].heat * 1.2).toFixed(2);
    } else {
      ring.style.opacity = 0;
    }

    if (moving || active) requestAnimationFrame(frame);
    else running = false;
  }
})();
