/* Line wave: a ribbon of fine lines that twists once along its length, with a few dots that pulse at random points
   on it, drawn on <canvas class="wave-canvas" aria-hidden="true"> inside an element with data-loop (the /security
   hero and its closing band). Loaded only on pages with `wave: true`.
   Each line sits at an offset s (-1 to 1) across the ribbon. Its height is the ribbon's center plus s times a width
   that runs through cos(), so the lines cross where the cosine passes zero and the ribbon turns over there; the
   width grows to the right, so the ribbon fans out. A second, fainter ribbon a little out of phase gives the mesh
   depth. The gradient runs amber to brand blue along the ribbon (data-wave="mirror" flips the ribbon left to right
   and starts it blue, for the closing band). Placement is in fractions of the canvas: the ribbon runs in the band
   the element's padding leaves for it: under the hero's content (.hero--wave), above the closing band's heading
   (.cta-band--wave); narrower below 64rem.
   Colors come from the brand tokens.
   The phase drifts slowly (a full turn about every 40 s), so the element takes data-loop for a pause button
   (WCAG 2.2.2). It holds while paused, offscreen or in a background tab, and draws one still frame when the visitor
   prefers reduced motion. */
(function () {
  var canvases = document.querySelectorAll(".wave-canvas");
  if (!canvases.length) return;

  var css = getComputedStyle(document.documentElement);
  function rgb(name) {
    var v = css.getPropertyValue(name).trim().replace("#", "");
    if (v.length === 3) v = v.replace(/./g, "$&$&");
    var n = parseInt(v, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  var AMBER = rgb("--color-amber"), BLUE = rgb("--color-brand"), LIGHT = rgb("--color-chart-highlight"), DEEP = rgb("--color-accent-hover");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  canvases.forEach(function (canvas) {
    if (!canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var host = canvas.closest("[data-loop]") || canvas.parentElement;
    var mirror = canvas.getAttribute("data-wave") === "mirror";
    var W = 0, H = 0, wide = false, t = mirror ? 9 : 0, last = 0, dots = [];

    function size() {
      var r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height; wide = window.innerWidth >= 1024;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // The ribbon at u (0 to 1 along it) and offset s: returns y in pixels
    function y(u, s, phase) {
      var c, w;
      if (wide) { c = 0.86 - 0.08 * u; w = 0.015 + 0.12 * Math.pow(u, 1.3); }   // a band under the headline and visual, fanning out to the right
      else { c = 0.88 - 0.04 * u; w = 0.015 + 0.07 * u; }         // the same band, narrower
      c += 0.02 * Math.sin(u * 5.2 + t * 0.6 + phase);
      return H * (c + s * w * Math.cos(u * 3.4 - t + phase));
    }
    function px(u) { return (mirror ? 1 - u : u) * W; }

    function dot() {  // a random point on the ribbon, at its own pace
      return { u: 0.12 + Math.random() * 0.8, s: Math.random() * 2 - 1, p: Math.random() * Math.PI * 2, v: 0.5 + Math.random() * 0.7, amber: Math.random() < 0.3 };
    }

    function ribbon(lines, alpha, phase) {
      var g = ctx.createLinearGradient(px(0), 0, px(1), 0);
      var stops = mirror ? [BLUE, LIGHT, DEEP, AMBER] : [AMBER, LIGHT, BLUE, DEEP];
      stops.forEach(function (c, i) { g.addColorStop(i / 3, rgba(c, 1)); });
      ctx.strokeStyle = g; ctx.lineWidth = 1.1;
      var step = Math.max(4, W / 240);
      for (var i = 0; i < lines; i++) {
        var s = lines === 1 ? 0 : i / (lines - 1) * 2 - 1;
        ctx.globalAlpha = alpha * (1 - 0.5 * Math.abs(s));
        ctx.beginPath();
        for (var x = 0; x <= W + step; x += step) {
          var u = Math.min(x / W, 1), yy = y(u, s, phase);
          if (x === 0) ctx.moveTo(px(u), yy); else ctx.lineTo(px(u), yy);
        }
        ctx.stroke();
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      // fade both ends of the ribbon into the white
      ribbon(wide ? 56 : 32, 0.75, 0);
      ribbon(wide ? 28 : 16, 0.3, 1.1);
      ctx.globalAlpha = 1;
      var fade = ctx.createLinearGradient(0, 0, W, 0);
      fade.addColorStop(0, "rgba(255,255,255,1)"); fade.addColorStop(0.1, "rgba(255,255,255,0)");
      fade.addColorStop(0.92, "rgba(255,255,255,0)"); fade.addColorStop(1, "rgba(255,255,255,1)");
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = fade; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
      dots.forEach(function (d) {
        var k = still ? 0.8 : Math.pow(Math.sin(d.p), 2), c = d.amber ? AMBER : BLUE;
        var x = px(d.u), yy = y(d.u, d.s, 0);
        ctx.fillStyle = rgba(c, 0.18 * k); ctx.beginPath(); ctx.arc(x, yy, 4 + 8 * k, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgba(c, 0.35 + 0.65 * k); ctx.beginPath(); ctx.arc(x, yy, 2 + 1.5 * k, 0, Math.PI * 2); ctx.fill();
      });
    }

    function frame(now) {
      var dt = last ? Math.min(now - last, 100) / 1000 : 0;
      last = now;
      var held = host.classList.contains("is-paused") || host.classList.contains("is-offscreen") || document.hidden;
      if (!held && dt) {
        t += dt * 0.16;
        dots.forEach(function (d, i) {
          var before = d.p;
          d.p += dt * d.v;
          if (Math.floor(before / Math.PI) !== Math.floor(d.p / Math.PI)) { dots[i] = dot(); dots[i].p = 0; }  // each pulse ends, then starts again elsewhere
        });
        draw();
      }
      requestAnimationFrame(frame);
    }

    size();
    for (var i = 0; i < (wide ? 12 : 7); i++) dots.push(dot());
    draw();
    var timer;
    window.addEventListener("resize", function () { clearTimeout(timer); timer = setTimeout(function () { size(); draw(); }, 150); });
    if (!still) requestAnimationFrame(frame);
  });
})();
