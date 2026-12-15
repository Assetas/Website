/* Leak hunt: the /about game ("And have fun."). Loaded only on pages with `leakhunt: true`. An original
   aim-and-click game: methane leaks rise from the assets on a well pad toward the sky; each click (or tap) sends a
   repair burst from the launcher at the pad's center to that point (its tubes turn to follow the pointer), where it opens into a ring that repairs every leak it touches.
   A leak that reaches the sky counts against the permit; the tenth breaks it and ends the game.
   Markup (about.njk): <div class="leak-hunt" data-leak-hunt> holding <canvas class="leak-hunt-canvas"> and
   .leak-hunt-panel (.leak-hunt-title, .leak-hunt-text, and the .leak-hunt-start button, hidden until this runs).
   The canvas is drawn in game units 960 wide and as tall as the panel's shape (540 at 16:9, 1200 at 4:5 on phones),
   sharp at the device's pixel ratio, over a sky tinted from navy to brand blue and a warm amber horizon. Colors
   come from the tokens in tokens.css. Waves: each sends more leaks, faster
   and closer together; clearing one scores a bonus. At most three bursts fly at once. The game pauses (panel with
   Resume) when the panel scrolls out of view, the tab is hidden, or the player presses P or Esc; the best score is
   kept in localStorage. Frames run only while a game is on. */
(function () {
  var root = document.querySelector("[data-leak-hunt]");
  var canvas = root && root.querySelector(".leak-hunt-canvas");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var panel = root.querySelector(".leak-hunt-panel");
  var title = panel.querySelector(".leak-hunt-title");
  var text = panel.querySelector(".leak-hunt-text");
  var button = panel.querySelector(".leak-hunt-start");

  var css = getComputedStyle(document.documentElement);
  function token(name, fallback) { return (css.getPropertyValue(name) || "").trim() || fallback; }
  var NAVY = token("--color-dark", "#021b4e");
  var AMBER = token("--color-amber", "#ffc21a");
  var WHITE = token("--color-on-fill", "#ffffff");
  var SOFT = token("--color-on-dark", "#b5c6e6");
  var MUTED = token("--color-on-dark-muted", "#8fa3c8");
  var FONT = token("--font-body", "Inter, system-ui, sans-serif");
  var BLUE = token("--color-brand", "#006dff");
  // A token's hex color at an opacity, for the sky's tint.
  function tint(hex, a) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(h, 16);
    return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
  }
  var sky = null;

  var W = 960, H = 540, GROUND = 40, LIMIT = 10, MAX_BURSTS = 3;
  var BURST_R = 52, BURST_SPEED = 11;
  var state = "ready", raf = 0, last = 0;
  var score, wave, escaped, leaks, bursts, shots, sparks, toSpawn, spawnIn, banner, flash;
  var best = +(localStorage.getItem("leakhunt-best") || 0);
  var assets = [];
  var TOPS = { tank: 46, well: 74, comp: 30, truck: 28 };  // where each asset's leak starts, above the ground
  var aim = -Math.PI / 3;  // the launcher's tube angle, following the pointer

  function size() {
    var r = canvas.getBoundingClientRect();
    if (!r.width) return;
    H = Math.round(W * r.height / r.width);
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr * r.width / W);
    canvas.height = Math.round(H * dpr * r.width / W);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    var ground = H - GROUND;
    // The pad: a tank, a wellhead (a Christmas tree), a compressor, a service truck and another tank, with the
    // launcher in the middle.
    assets = [
      { kind: "tank", x: W * 0.1 }, { kind: "well", x: W * 0.27 }, { kind: "comp", x: W * 0.68 },
      { kind: "truck", x: W * 0.83 }, { kind: "tank", x: W * 0.94 }
    ].map(function (a) { a.y = ground; return a; });
    if (state !== "play") draw();
  }

  function reset() {
    score = 0; wave = 0; escaped = 0;
    leaks = []; bursts = []; shots = []; sparks = [];
    nextWave();
  }

  function nextWave() {
    wave += 1;
    toSpawn = 5 + wave * 2;
    spawnIn = 40;
    banner = { text: "Wave " + wave, t: 90 };
  }

  function spawn() {
    var a = assets[Math.floor(Math.random() * assets.length)];
    var sx = a.x + (Math.random() * 16 - 8), sy = a.y - TOPS[a.kind];
    var tx = Math.max(20, Math.min(W - 20, sx + (Math.random() * 2 - 1) * W * 0.35));
    var speed = 0.45 + wave * 0.09 + Math.random() * 0.25;
    var dx = tx - sx, dy = -sy, len = Math.hypot(dx, dy);
    leaks.push({ ox: sx, oy: sy, x: sx, y: sy, vx: dx / len * speed, vy: dy / len * speed, wob: Math.random() * 6.3 });
  }

  function fire(x, y) {
    if (shots.length + bursts.filter(function (b) { return b.grow; }).length >= MAX_BURSTS) return;
    if (y > H - GROUND - 10) y = H - GROUND - 10;
    aimAt(x, y);
    var tip = muzzle(), sx = tip.x, sy = tip.y, dx = x - sx, dy = y - sy, len = Math.hypot(dx, dy) || 1;
    shots.push({ sx: sx, sy: sy, x: sx, y: sy, tx: x, ty: y, vx: dx / len * BURST_SPEED, vy: dy / len * BURST_SPEED });
  }

  function step(k) {
    if (toSpawn > 0 && (spawnIn -= k) <= 0) {
      spawn(); toSpawn -= 1;
      spawnIn = Math.max(18, 70 - wave * 6) * (0.6 + Math.random() * 0.8);
    }
    shots = shots.filter(function (s) {
      s.x += s.vx * k; s.y += s.vy * k;
      if ((s.tx - s.x) * s.vx + (s.ty - s.y) * s.vy <= 0) {
        bursts.push({ x: s.tx, y: s.ty, r: 4, grow: true });
        return false;
      }
      return true;
    });
    bursts = bursts.filter(function (b) {
      if (b.grow) { b.r += 2.6 * k; if (b.r >= BURST_R) b.grow = false; }
      else b.r -= 1.6 * k;
      return b.r > 0;
    });
    leaks = leaks.filter(function (l) {
      l.x += l.vx * k; l.y += l.vy * k; l.wob += 0.08 * k;
      for (var i = 0; i < bursts.length; i++) {
        var b = bursts[i];
        if (Math.hypot(l.x - b.x, l.y - b.y) < b.r + 6) {
          score += 25 * wave;
          for (var j = 0; j < 10; j++) {
            var a = Math.random() * 6.3, v = 1 + Math.random() * 2.5;
            sparks.push({ x: l.x, y: l.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 30 });
          }
          return false;
        }
      }
      if (l.y <= 0) {
        escaped += 1; flash = 20;
        return false;
      }
      return true;
    });
    sparks = sparks.filter(function (p) { p.x += p.vx * k; p.y += p.vy * k; p.vx *= 0.94; p.vy *= 0.94; p.t -= k; return p.t > 0; });
    if (flash > 0) flash -= k;
    if (banner && (banner.t -= k) <= 0) banner = null;
    if (escaped >= LIMIT) return over();
    if (toSpawn === 0 && !leaks.length) {
      score += 100 * wave;
      nextWave();
    }
  }

  var PIVOT_Y = 20;  // the launcher's pivot, above the ground
  function aimAt(x, y) {
    var a = Math.atan2(y - (H - GROUND - PIVOT_Y), x - W / 2);
    aim = Math.max(-Math.PI + 0.35, Math.min(-0.35, a));  // never below the horizon
  }
  function muzzle() {
    return { x: W / 2 + Math.cos(aim) * 44, y: H - GROUND - PIVOT_Y + Math.sin(aim) * 44 };
  }

  // A handwheel: a ring with three spokes.
  function wheel(x, y, r) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = NAVY; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r * 0.7, 0, Math.PI * 2); ctx.stroke();
    for (var i = 0; i < 3; i++) {
      var a = i * 2.094 - 1.57;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); ctx.stroke();
    }
  }

  function drawAsset(a) {
    ctx.fillStyle = MUTED;
    ctx.strokeStyle = MUTED;
    ctx.lineWidth = 3;
    var x = a.x, y = a.y;
    if (a.kind === "tank") {
      ctx.fillRect(x - 22, y - 44, 44, 44);
      ctx.beginPath(); ctx.ellipse(x, y - 44, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
    } else if (a.kind === "well") {
      // A Christmas tree: base flange, lower body with two wing valves, spool, flange, upper cross with two wing
      // valves and the master valve's big wheel, and the cap.
      ctx.fillRect(x - 16, y - 6, 32, 6);
      ctx.fillRect(x - 10, y - 20, 20, 14);
      ctx.fillRect(x - 24, y - 16, 48, 6);
      ctx.fillRect(x - 27, y - 18, 4, 10); ctx.fillRect(x + 23, y - 18, 4, 10);
      wheel(x - 16, y - 13, 6); ctx.fillStyle = MUTED; wheel(x + 16, y - 13, 6); ctx.fillStyle = MUTED;
      ctx.fillRect(x - 13, y - 26, 26, 5);
      ctx.fillRect(x - 6, y - 34, 12, 8);
      ctx.fillRect(x - 6, y - 50, 12, 16);
      ctx.fillRect(x - 21, y - 46, 42, 5);
      ctx.fillRect(x - 24, y - 48, 4, 9); ctx.fillRect(x + 20, y - 48, 4, 9);
      wheel(x - 13, y - 44, 5); ctx.fillStyle = MUTED; wheel(x + 13, y - 44, 5); ctx.fillStyle = MUTED;
      wheel(x, y - 58, 8); ctx.fillStyle = MUTED;
      ctx.fillRect(x - 3, y - 74, 6, 9);
    } else if (a.kind === "truck") {
      // A service truck facing left: the cab, the bed with a toolbox, two wheels.
      ctx.fillRect(x - 30, y - 24, 22, 16);
      ctx.fillRect(x - 34, y - 16, 6, 8);
      ctx.fillRect(x - 8, y - 18, 40, 10);
      ctx.fillRect(x + 4, y - 26, 24, 8);
      ctx.fillStyle = NAVY; ctx.fillRect(x - 26, y - 21, 12, 7);
      ctx.beginPath(); ctx.arc(x - 18, y - 6, 6, 0, Math.PI * 2); ctx.arc(x + 20, y - 6, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = MUTED;
      ctx.beginPath(); ctx.arc(x - 18, y - 6, 2.5, 0, Math.PI * 2); ctx.arc(x + 20, y - 6, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (a.kind === "comp") {
      ctx.fillRect(x - 30, y - 24, 60, 24);
      ctx.fillRect(x + 14, y - 40, 8, 16);
    }
  }

  function draw() {
    ctx.fillStyle = NAVY;
    ctx.fillRect(0, 0, W, H);
    // The sky: navy overhead, tinted toward brand blue lower down and a warm amber glow along the horizon, like
    // the last light over a pad.
    if (!sky || sky.h !== H) {
      sky = ctx.createLinearGradient(0, 0, 0, H - GROUND);
      sky.addColorStop(0, tint(BLUE, 0));
      sky.addColorStop(0.55, tint(BLUE, 0.16));
      sky.addColorStop(0.85, tint(BLUE, 0.24));
      sky.addColorStop(1, tint(AMBER, 0.3));
      sky.h = H;
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H - GROUND);
    // The sky line the leaks must not cross, warmer while a leak has just escaped.
    ctx.fillStyle = flash > 0 ? AMBER : MUTED;
    ctx.globalAlpha = flash > 0 ? 0.6 : 0.25;
    ctx.fillRect(0, 0, W, 3);
    ctx.globalAlpha = 1;
    // Ground and pad.
    var ground = H - GROUND;
    ctx.fillStyle = MUTED; ctx.globalAlpha = 0.35; ctx.fillRect(0, ground, W, GROUND); ctx.globalAlpha = 1;
    assets.forEach(drawAsset);
    // The launcher that sends the bursts: a tracked base, a turret, and a rack of four tubes turned toward the aim.
    var px = W / 2, py = ground - PIVOT_Y;
    ctx.fillStyle = WHITE;
    ctx.fillRect(px - 34, ground - 10, 68, 10);
    ctx.fillStyle = NAVY;
    for (var t = -26; t <= 26; t += 13) { ctx.beginPath(); ctx.arc(px + t, ground - 5, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = WHITE;
    ctx.beginPath(); ctx.moveTo(px - 18, ground - 10); ctx.lineTo(px - 10, py - 4); ctx.lineTo(px + 10, py - 4); ctx.lineTo(px + 18, ground - 10); ctx.fill();
    ctx.save();
    ctx.translate(px, py); ctx.rotate(aim);
    for (var row = -1; row <= 1; row += 2) for (var col = 0; col < 2; col++) {
      var off = row * (3 + col * 7) ;
      ctx.fillStyle = WHITE; ctx.fillRect(-6, off - 3, 46, 6);
      ctx.fillStyle = AMBER; ctx.fillRect(38, off - 3, 6, 6);
    }
    ctx.fillStyle = WHITE; ctx.fillRect(-8, -14, 12, 28);
    ctx.restore();
    if (state === "ready" && !leaks) return;
    // Leak trails and heads: a white-hot plume, as a gas-imaging camera shows it.
    leaks.forEach(function (l) {
      ctx.strokeStyle = SOFT; ctx.globalAlpha = 0.25; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(l.ox, l.oy); ctx.lineTo(l.x, l.y); ctx.stroke();
      ctx.globalAlpha = 1;
      var r = 11 + Math.sin(l.wob) * 2;
      var g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, r * 1.8);
      g.addColorStop(0, WHITE); g.addColorStop(0.45, SOFT); g.addColorStop(1, "rgba(181,198,230,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(l.x, l.y, r * 1.8, 0, Math.PI * 2); ctx.fill();
    });
    shots.forEach(function (s) {
      ctx.strokeStyle = AMBER; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s.sx, s.sy); ctx.lineTo(s.x, s.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.tx - 7, s.ty - 7); ctx.lineTo(s.tx + 7, s.ty + 7); ctx.moveTo(s.tx + 7, s.ty - 7); ctx.lineTo(s.tx - 7, s.ty + 7); ctx.stroke();
    });
    bursts.forEach(function (b) {
      ctx.strokeStyle = AMBER; ctx.lineWidth = 3; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = AMBER; ctx.globalAlpha = 0.15; ctx.fill();
      ctx.globalAlpha = 1;
    });
    ctx.fillStyle = AMBER;
    sparks.forEach(function (p) { ctx.globalAlpha = p.t / 30; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); });
    ctx.globalAlpha = 1;
    // Score, wave and permit.
    ctx.font = "600 20px " + FONT;
    ctx.textBaseline = "top";
    ctx.fillStyle = WHITE; ctx.textAlign = "left";
    ctx.fillText("Score " + score, 20, 18);
    ctx.fillStyle = SOFT; ctx.fillText("Wave " + wave, 20, 44);
    ctx.textAlign = "right";
    ctx.fillStyle = escaped >= LIMIT - 3 ? AMBER : WHITE;
    ctx.fillText("Escaped " + escaped + " of " + LIMIT, W - 20, 18);
    ctx.fillStyle = SOFT; ctx.fillText("Best " + Math.max(best, score), W - 20, 44);
    if (banner) {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.globalAlpha = Math.min(1, banner.t / 30);
      ctx.font = "700 44px " + FONT; ctx.fillStyle = WHITE;
      ctx.fillText(banner.text, W / 2, H * 0.42);
      ctx.globalAlpha = 1;
    }
  }

  function loop(t) {
    var k = last ? Math.min(3, (t - last) / 16.67) : 1;
    last = t;
    step(k);
    draw();
    if (state === "play") raf = requestAnimationFrame(loop);
  }

  function show(head, line, label) {
    title.textContent = head;
    text.textContent = line;
    button.textContent = label;
    button.hidden = false;
    panel.hidden = false;
    root.classList.remove("is-playing");
  }

  function play() {
    if (state === "ready" || state === "over") reset();
    state = "play";
    panel.hidden = true;
    root.classList.add("is-playing");
    last = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    canvas.focus({ preventScroll: true });
  }

  function pause() {
    if (state !== "play") return;
    state = "paused";
    cancelAnimationFrame(raf);
    show("Paused", "Score " + score + ", wave " + wave + ", " + escaped + " of " + LIMIT + " leaks escaped.", "Resume");
  }

  function over() {
    state = "over";
    cancelAnimationFrame(raf);
    var record = score > best;
    if (record) { best = score; try { localStorage.setItem("leakhunt-best", String(best)); } catch (e) {} }
    draw();
    show("Permit exceeded", "Score " + score + " over " + wave + (wave === 1 ? " wave" : " waves") + "." + (record ? " A new best." : " Best " + best + "."), "Play again");
  }

  function point(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  canvas.tabIndex = -1;
  canvas.addEventListener("pointerdown", function (e) {
    if (state !== "play") return;
    e.preventDefault();
    var p = point(e);
    fire(p.x, p.y);
  });
  canvas.addEventListener("pointermove", function (e) {
    if (state !== "play") return;
    var p = point(e);
    aimAt(p.x, p.y);
  });
  button.addEventListener("click", play);
  document.addEventListener("keydown", function (e) {
    if (state === "play" && (e.key === "p" || e.key === "P" || e.key === "Escape")) pause();
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) pause();
    }, { threshold: 0.4 }).observe(root);
  }
  window.addEventListener("resize", size);

  leaks = null;
  size();
  button.hidden = false;
})();
