/* Burst (/compliance "Captured once. Delivered everywhere it's owed."), after Stripe's ray fan: one source asset at
   the bottom center and rays fanning up from it to the places its data goes, some ending in a dot. Five rays are
   destinations, labeled; amber packets travel out along the rays without stopping. The rays lean toward the pointer
   and brighten under it, easing back when it leaves. Loaded only with `burst: true`.

   Markup contract:
     <figure class="burst" data-loop>
       <canvas class="burst-canvas" aria-hidden="true"></canvas>
       <ul class="burst-ends"><li data-angle="-158">EPA eGGRT</li>…</ul>   angle in degrees from the source:
                                                                          -180 left, -90 straight up, 0 right
       <p class="burst-source">…</p>                                       the rays start at its center
     </figure>
   .burst--in (/telemetry) runs it inward: the labels are sources, and the packets travel from the tips down to the
   source, brightening as they land. The CSS changes the glow.
   data-loop (menu.js) adds the pause button and .is-paused / .is-offscreen: paused, the packets stop (the rays
   still follow the pointer, which only moves when the visitor does). The labels sit at their rays' tips once the
   script runs (.is-live, from 35rem wide); without it, or on phones, they wrap in a row above the source. With
   reduced motion: one still frame, no packets, no lean. Colors come from the tokens. */
(function () {
  var fig = document.querySelector(".burst");
  var canvas = fig && fig.querySelector(".burst-canvas");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var source = fig.querySelector(".burst-source");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var inward = fig.classList.contains("burst--in");

  var css = getComputedStyle(document.documentElement);
  function rgb(name) {
    var v = css.getPropertyValue(name).trim().replace("#", "");
    if (v.length === 3) v = v.replace(/./g, "$&$&");
    var n = parseInt(v, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  var tones = [rgb("--color-brand"), rgb("--color-brand-deep"), rgb("--color-chart-highlight"), rgb("--color-accent-hover")];
  var amber = rgb("--color-amber");

  // Seeded, so the fan is the same on every visit
  var seed = 11;
  function rnd() { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; }
  var DEG = Math.PI / 180;
  var rays = [];
  for (var i = 0; i < 160; i++) {
    rays.push({
      a: (-172 + rnd() * 164) * DEG,
      len: 0.28 + Math.pow(rnd(), 0.7) * 0.72,
      w: 0.5 + rnd() * 1.1,
      alpha: 0.18 + rnd() * 0.5,
      tone: tones[Math.floor(rnd() * tones.length)],
      dot: rnd() < 0.42 ? 1.3 + rnd() * 1.8 : 0
    });
  }
  var ends = [].slice.call(fig.querySelectorAll(".burst-ends li")).map(function (li) {
    var ray = { a: Number(li.getAttribute("data-angle")) * DEG, len: 0.9, w: 2, alpha: 0.95, tone: tones[1], dot: 4.5, label: li };
    rays.push(ray);
    return ray;
  });

  var W = 0, H = 0, ox = 0, oy = 0, R = 0, live = false;
  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = fig.clientWidth; H = fig.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ox = W / 2;
    oy = source ? source.offsetTop + source.offsetHeight / 2 : H - 32;
    R = Math.min(oy - 36, W * 0.47);
    live = W >= 560;
    fig.classList.toggle("is-live", live);
  }

  // Pointer: the rays lean toward it, eased in and out
  var px = 0, py = 0, tx = 0, ty = 0, k = 0, target = 0;
  if (!still) {
    fig.addEventListener("pointermove", function (e) {
      var b = fig.getBoundingClientRect();
      tx = e.clientX - b.left; ty = e.clientY - b.top;
      if (!target) { px = tx; py = ty; }
      target = 1;
      wake();
    });
    fig.addEventListener("pointerleave", function () { target = 0; wake(); });
  }

  // Packets: amber dots running out along the rays, half of them on the labeled ones
  var packets = [];
  function packet(p) {
    p.ray = rnd() < 0.5 && ends.length ? ends[Math.floor(rnd() * ends.length)] : rays[Math.floor(rnd() * 160)];
    p.t = 0;
    p.speed = 0.004 + rnd() * 0.006;
    return p;
  }
  for (var j = 0; j < 14; j++) { var p = packet({}); p.t = rnd(); packets.push(p); }

  function tip(r) {
    var a = r.a, l = r.len * R, glow = 0;
    if (k > 0.001) {
      var phi = Math.atan2(py - oy, px - ox);
      var d = phi - a;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      glow = Math.exp(-(d * d) / (2 * 0.32 * 0.32)) * k;
      a += d * 0.3 * glow;
      l *= 1 + 0.12 * glow;
    }
    return { x: ox + Math.cos(a) * l, y: oy + Math.sin(a) * l, glow: glow };
  }

  function draw(advance) {
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = "round";
    var tips = [];
    for (var i = 0; i < rays.length; i++) {
      var r = rays[i], t = tip(r);
      tips.push(t);
      var a = Math.min(1, r.alpha + 0.4 * t.glow);
      ctx.strokeStyle = rgba(r.tone, a);
      ctx.lineWidth = r.w + t.glow * 0.6;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(t.x, t.y); ctx.stroke();
      if (r.dot) {
        ctx.fillStyle = rgba(r.tone, Math.min(1, a + 0.25));
        ctx.beginPath(); ctx.arc(t.x, t.y, r.dot + t.glow * 1.2, 0, 2 * Math.PI); ctx.fill();
      }
      if (r.label) {
        r.label.style.left = (live ? t.x : 0) + "px";
        r.label.style.top = (live ? t.y : 0) + "px";
      }
    }
    if (!still) {
      for (var j = 0; j < packets.length; j++) {
        var p = packets[j], tp = tips[rays.indexOf(p.ray)];
        if (advance) { p.t += p.speed; if (p.t > 1) packet(p); }
        var f = inward ? 1 - p.t : p.t;   // inward: from the tip down to the source, brightening as it lands
        var x = ox + (tp.x - ox) * f, y = oy + (tp.y - oy) * f;
        ctx.fillStyle = rgba(amber, Math.min(1, (inward ? p.t : 1 - p.t) * 1.6));
        ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 2 * Math.PI); ctx.fill();
      }
    }
  }

  var running = false;
  function frame() {
    var paused = fig.classList.contains("is-paused");
    var away = fig.classList.contains("is-offscreen") || document.hidden;
    k += (target - k) * 0.08;
    px += (tx - px) * 0.15; py += (ty - py) * 0.15;
    draw(!paused);
    var settling = Math.abs(target - k) > 0.002;
    if (!away && (!paused || settling)) requestAnimationFrame(frame); else running = false;
  }
  function wake() { if (!still && !running) { running = true; requestAnimationFrame(frame); } }

  size();
  draw(false);
  if (!still) {
    wake();
    new MutationObserver(wake).observe(fig, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", wake);
  }
  if ("ResizeObserver" in window) new ResizeObserver(function () { size(); draw(false); }).observe(fig);
})();
