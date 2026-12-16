/* Bond field: ball-and-stick molecules from a gas analysis (methane, ethane, ethylene, water, CO2, CO, hydrogen,
   nitrogen, oxygen, NO) drift slowly behind the hero, and every few seconds two of them meet, touch, and react: the bonds
   break with a small ring at the point of contact, the same atoms slide into the products' shapes, and the products
   drift apart. Drawn on <canvas class="bonds-canvas" aria-hidden="true"> inside an element with data-loop (the
   /analysis hero, .hero--bonds). Loaded only on pages with `bonds: true`.
   Reactions are real and balanced, so atoms are conserved: steam reforming (CH4 + H2O), dry reforming (CH4 + CO2),
   the water-gas shift both ways, ethane cracking and ethylene hydrogenation, ethane hydrogenolysis, and N2 + O2 to
   NO and back. Which one runs is random among the pairs on screen; when the field grows past its cap, only reactions
   that don't add molecules run, and below its floor only those that don't remove them.
   Each atom eases toward its place in its molecule, so a reaction needs no tween of its own: the products take the
   reactants' atoms, and the atoms glide from the old shape to the new one. Molecules wrap at the edges.
   Colors come from the brand tokens: carbon brand blue, oxygen steel blue, nitrogen navy, hydrogen light blue,
   the contact ring amber, all faint. From 64rem up the field keeps to the hero's right side (from 42% of its width,
   fading in at that edge) so the headline column stays clear; on narrower screens, where the copy spans the hero,
   it fills the hero and fades further.
   The motion never ends, so the element takes data-loop for a pause button (WCAG 2.2.2). It holds while paused,
   offscreen or in a background tab, and draws one still frame when the visitor prefers reduced motion. */
(function () {
  var canvases = document.querySelectorAll(".bonds-canvas");
  if (!canvases.length) return;

  var css = getComputedStyle(document.documentElement);
  function rgb(name) {
    var v = css.getPropertyValue(name).trim().replace("#", "");
    if (v.length === 3) v = v.replace(/./g, "$&$&");
    var n = parseInt(v, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function rgba(c, a) { return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  var COLOR = { C: rgb("--color-brand"), O: rgb("--color-brand-muted"), N: rgb("--color-dark"), H: rgb("--color-chart-highlight") };
  var BOND = rgb("--color-accent-hover"), AMBER = rgb("--color-amber");
  var RADIUS = { C: 0.34, O: 0.32, N: 0.32, H: 0.2 };
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Shapes in bond-length units: atoms [element, x, y], bonds [i, j, order]
  var SHAPES = {
    H2: { atoms: [["H", -0.4, 0], ["H", 0.4, 0]], bonds: [[0, 1, 1]] },
    O2: { atoms: [["O", -0.55, 0], ["O", 0.55, 0]], bonds: [[0, 1, 2]] },
    N2: { atoms: [["N", -0.55, 0], ["N", 0.55, 0]], bonds: [[0, 1, 3]] },
    NO: { atoms: [["N", -0.55, 0], ["O", 0.55, 0]], bonds: [[0, 1, 2]] },
    CO: { atoms: [["C", -0.55, 0], ["O", 0.55, 0]], bonds: [[0, 1, 3]] },
    CO2: { atoms: [["O", -1.1, 0], ["C", 0, 0], ["O", 1.1, 0]], bonds: [[0, 1, 2], [1, 2, 2]] },
    H2O: { atoms: [["O", 0, -0.2], ["H", -0.75, 0.4], ["H", 0.75, 0.4]], bonds: [[0, 1, 1], [0, 2, 1]] },
    CH4: { atoms: [["C", 0, 0], ["H", 0.95, 0], ["H", -0.95, 0], ["H", 0, 0.95], ["H", 0, -0.95]], bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]] },
    C2H4: { atoms: [["C", -0.55, 0], ["C", 0.55, 0], ["H", -1.1, 0.75], ["H", -1.1, -0.75], ["H", 1.1, 0.75], ["H", 1.1, -0.75]],
      bonds: [[0, 1, 2], [0, 2, 1], [0, 3, 1], [1, 4, 1], [1, 5, 1]] },
    C2H6: { atoms: [["C", -0.6, 0], ["C", 0.6, 0], ["H", -1.15, 0.8], ["H", -1.15, -0.8], ["H", -1.55, 0], ["H", 1.15, 0.8], ["H", 1.15, -0.8], ["H", 1.55, 0]],
      bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1], [1, 5, 1], [1, 6, 1], [1, 7, 1]] }
  };
  Object.keys(SHAPES).forEach(function (k) {
    var s = SHAPES[k];
    s.r = Math.max.apply(null, s.atoms.map(function (a) { return Math.hypot(a[1], a[2]) + RADIUS[a[0]]; }));
  });

  var REACTIONS = [
    [["CH4", "H2O"], ["CO", "H2", "H2", "H2"]],   // steam reforming
    [["CH4", "CO2"], ["CO", "CO", "H2", "H2"]],   // dry reforming
    [["CO", "H2O"], ["CO2", "H2"]],               // water-gas shift
    [["CO2", "H2"], ["CO", "H2O"]],               // reverse shift
    [["C2H6"], ["C2H4", "H2"]],                   // ethane cracking
    [["C2H4", "H2"], ["C2H6"]],                   // hydrogenation
    [["C2H6", "H2"], ["CH4", "CH4"]],             // hydrogenolysis
    [["N2", "O2"], ["NO", "NO"]],
    [["NO", "NO"], ["N2", "O2"]]
  ];

  canvases.forEach(function (canvas) {
    if (!canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var host = canvas.closest("[data-loop]") || canvas.parentElement;
    var W = 0, H = 0, L = 20, wide = false, mols = [], rings = [], wait = 2, last = 0, count = 12, X0 = 0;

    function size() {
      var r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height; wide = window.innerWidth >= 1024;
      L = wide ? 26 : 19;
      X0 = wide ? W * 0.42 : 0;   // the field's left edge: the right side of the hero, beside the headline
      count = Math.max(8, Math.min(30, Math.round((W - X0) * H / (wide ? 40000 : 30000))));   // one molecule per patch of field
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function drift() {
      var a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 4;
      return [Math.cos(a) * v, Math.sin(a) * v];
    }

    // A molecule of the given shape at (x, y). Pass atoms to reuse a reaction's atoms; otherwise new ones are made.
    function molecule(name, x, y, atoms) {
      var s = SHAPES[name], v = drift();
      var m = { name: name, s: s, x: x, y: y, vx: v[0], vy: v[1], rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.12, bond: atoms ? 0 : 1, state: "drift" };
      m.atoms = s.atoms.map(function (a, i) {
        var atom = atoms ? atoms[i] : { el: a[0], x: 0, y: 0 };
        return atom;
      });
      if (!atoms) m.atoms.forEach(function (a, i) { var p = place(m, i); a.x = p[0]; a.y = p[1]; });
      return m;
    }

    function place(m, i) {
      var a = m.s.atoms[i], c = Math.cos(m.rot), s = Math.sin(m.rot);
      return [m.x + (a[1] * c - a[2] * s) * L, m.y + (a[1] * s + a[2] * c) * L];
    }

    function seed() {
      mols = []; rings = [];
      // a gas-analysis mix, mostly methane and water, then the rest
      var mix = ["CH4", "CH4", "CH4", "H2O", "H2O", "H2O", "CO2", "CO2", "CO", "H2", "H2", "C2H6", "C2H6", "C2H4", "N2", "N2", "O2", "NO"];
      var pool = [];
      for (var n = 0; n < count; n++) pool.push(mix[n % mix.length]);
      // spread them on a jittered grid so none starts on top of another
      var FW = W - X0, cols = Math.max(2, Math.round(Math.sqrt(count * FW / H))), rows = Math.ceil(pool.length / cols);
      pool.sort(function () { return Math.random() - 0.5; }).forEach(function (name, i) {
        var cx = X0 + (i % cols + 0.2 + Math.random() * 0.6) / cols * FW, cy = (Math.floor(i / cols) + 0.2 + Math.random() * 0.6) / rows * H;
        mols.push(molecule(name, cx, cy));
      });
    }

    // Start a reaction: pick one at random whose reactants are free on screen, the partners nearest the first
    function react() {
      var free = mols.filter(function (m) { return m.state === "drift" && m.x > X0 && m.x < W && m.y > 0 && m.y < H; });
      var cap = Math.round(count * 1.3), floor = Math.round(count * 0.7);
      var options = REACTIONS.filter(function (r) {
        var grow = r[1].length - r[0].length;
        if (mols.length >= cap && grow > 0) return false;
        if (mols.length <= floor && grow < 0) return false;
        var have = free.map(function (m) { return m.name; });
        return r[0].every(function (n) { var i = have.indexOf(n); if (i < 0) return false; have.splice(i, 1); return true; });
      });
      if (!options.length) return false;
      // try a few reactions and first reactants, and keep the group whose partners are nearest, so they meet soon
      var r, group, far = Infinity;
      for (var k = 0; k < 8; k++) {
        var rr = options[Math.floor(Math.random() * options.length)];
        var firsts = free.filter(function (m) { return m.name === rr[0][0]; });
        var g = [firsts[Math.floor(Math.random() * firsts.length)]], spread = 0;
        rr[0].slice(1).forEach(function (n) {
          var best = null, d = Infinity;
          free.forEach(function (m) {
            if (m.name !== n || g.indexOf(m) >= 0) return;
            var dd = Math.hypot(m.x - g[0].x, m.y - g[0].y);
            if (dd < d) { d = dd; best = m; }
          });
          g.push(best); spread = Math.max(spread, d);
        });
        if (spread < far) { far = spread; r = rr; group = g; }
      }
      var mx = 0, my = 0;
      group.forEach(function (m) { mx += m.x; my += m.y; });
      var rx = { products: r[1], group: group, x: mx / group.length, y: my / group.length, t: 0 };
      group.forEach(function (m) { m.state = "approach"; m.rx = rx; });
      return true;
    }

    // The reactants touch: break their bonds and hand their atoms to the products, which fly apart from the contact point
    function split(rx) {
      var atoms = [];
      rx.group.forEach(function (m) { atoms = atoms.concat(m.atoms); mols.splice(mols.indexOf(m), 1); });
      rings.push({ x: rx.x, y: rx.y, t: 0 });
      var n = rx.products.length, turn = Math.random() * Math.PI * 2;
      rx.products.forEach(function (name, k) {
        var a = turn + k / n * Math.PI * 2, d = n > 1 ? L * 0.9 : 0;
        var mine = SHAPES[name].atoms.map(function (s) {
          var i = atoms.findIndex(function (at) { return at.el === s[0]; });
          return atoms.splice(i, 1)[0];
        });
        var m = molecule(name, rx.x + Math.cos(a) * d, rx.y + Math.sin(a) * d, mine);
        var push = n > 1 ? 16 : 0;
        m.vx = Math.cos(a) * push + m.vx * 0.5; m.vy = Math.sin(a) * push + m.vy * 0.5;
        m.state = "settle";
        mols.push(m);
      });
    }

    function step(dt) {
      wait -= dt;
      if (wait <= 0) {
        var busy = mols.filter(function (m) { return m.state === "approach"; }).length;
        if (busy < (wide ? 3 : 2) && react()) wait = 3 + Math.random() * 3;
        else wait = 1.5;
      }
      var done = [];
      mols.forEach(function (m) {
        if (m.state === "approach") {
          var rx = m.rx, dx = rx.x - m.x, dy = rx.y - m.y, d = Math.hypot(dx, dy) || 1, sp = 22;
          m.vx += (dx / d * sp - m.vx) * Math.min(1, dt * 2.5);
          m.vy += (dy / d * sp - m.vy) * Math.min(1, dt * 2.5);
          rx.t += dt / rx.group.length;
          if (rx.group.length === 1 ? rx.t > 2.4 : touching(rx)) { if (done.indexOf(rx) < 0) done.push(rx); }
        } else {
          var sp2 = Math.hypot(m.vx, m.vy);
          if (m.state === "settle" && sp2 < 8) m.state = "drift";
          if (sp2 > 7) { m.vx *= 1 - dt * 0.9; m.vy *= 1 - dt * 0.9; }   // the products' push wears off to a drift
          m.bond = Math.min(1, m.bond + dt * 0.8);
        }
        m.x += m.vx * dt; m.y += m.vy * dt; m.rot += m.vr * dt;
        // wrap at the edges, carrying the atoms with the molecule
        var pad = m.s.r * L + 4, sx = 0, sy = 0;
        if (m.state !== "approach") {
          if (m.x < X0 - pad) sx = W - X0 + 2 * pad; else if (m.x > W + pad) sx = -(W - X0 + 2 * pad);
          if (m.y < -pad) sy = H + 2 * pad; else if (m.y > H + pad) sy = -(H + 2 * pad);
        }
        m.x += sx; m.y += sy;
        var k = Math.min(1, dt * (m.state === "settle" ? 2.5 : 8));
        m.atoms.forEach(function (a, i) {
          a.x += sx; a.y += sy;
          var p = place(m, i);
          a.x += (p[0] - a.x) * k; a.y += (p[1] - a.y) * k;
        });
      });
      done.forEach(split);
      rings.forEach(function (r) { r.t += dt; });
      rings = rings.filter(function (r) { return r.t < 1.8; });
    }

    // Every reactant is within contact of the next: their outer atoms meet
    function touching(rx) {
      var g = rx.group;
      for (var i = 0; i < g.length - 1; i++) {
        var a = g[i], b = g[i + 1];
        if (Math.hypot(a.x - b.x, a.y - b.y) > (a.s.r + b.s.r) * L * 0.78) return false;
      }
      return true;
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.lineCap = "round";
      mols.forEach(function (m) {
        var fade = m.state === "approach" ? 1 : m.bond;
        m.s.bonds.forEach(function (b) {
          var p = m.atoms[b[0]], q = m.atoms[b[1]], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
          var nx = -dy / d * 3.2, ny = dx / d * 3.2;
          ctx.strokeStyle = rgba(BOND, 0.22 * fade); ctx.lineWidth = 1.4;
          for (var o = 0; o < b[2]; o++) {
            var off = o - (b[2] - 1) / 2;
            ctx.beginPath(); ctx.moveTo(p.x + nx * off, p.y + ny * off); ctx.lineTo(q.x + nx * off, q.y + ny * off); ctx.stroke();
          }
        });
      });
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "600 " + Math.round(L * 0.36) + "px Inter, system-ui, sans-serif";
      mols.forEach(function (m) {
        m.atoms.forEach(function (a) {
          var c = COLOR[a.el], r = RADIUS[a.el] * L;
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = rgba(c, 0.1); ctx.fill();
          ctx.strokeStyle = rgba(c, 0.36); ctx.lineWidth = 1.2; ctx.stroke();
          if (a.el !== "H") { ctx.fillStyle = rgba(c, 0.45); ctx.fillText(a.el, a.x, a.y + 0.5); }
        });
      });
      rings.forEach(function (r) {
        var k = r.t / 1.8;
        ctx.strokeStyle = rgba(AMBER, 0.55 * (1 - k)); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(r.x, r.y, L * (0.4 + 2.2 * k), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = rgba(AMBER, 0.14 * (1 - k));
        ctx.beginPath(); ctx.arc(r.x, r.y, L * (0.3 + 0.9 * k), 0, Math.PI * 2); ctx.fill();
      });
      if (wide) {  // the field's left edge fades in, so molecules wrapping there don't pop
        var g = ctx.createLinearGradient(X0 - W * 0.02, 0, X0 + W * 0.14, 0);
        g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = g; ctx.fillRect(0, 0, X0 + W * 0.14, H);
        ctx.globalCompositeOperation = "source-over";
      } else {  // on phones the copy spans the hero, so the whole field fades
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "source-over";
      }
    }

    function frame(now) {
      var dt = last ? Math.min(now - last, 100) / 1000 : 0;
      last = now;
      var held = host.classList.contains("is-paused") || host.classList.contains("is-offscreen") || document.hidden;
      if (!held && dt) { step(dt); draw(); }
      requestAnimationFrame(frame);
    }

    size(); seed(); draw();
    var timer, lastW = W;
    window.addEventListener("resize", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { size(); if (Math.abs(W - lastW) > 80) { lastW = W; seed(); } draw(); }, 150);
    });
    if (!still) requestAnimationFrame(frame);
  });
})();
