/* Leak hunt: the /about game ("And have fun."). Loaded only on pages with `leakhunt: true`. An original
   aim-and-click game: methane leaks rise from the assets on a well pad toward the sky; each click (or tap) sends a
   repair burst from the launcher at the pad's center to that point (its tubes turn to follow the pointer), where it opens into a ring that repairs every leak it touches.
   A leak that reaches the sky counts against the permit; the tenth breaks it and ends the game.
   Scoring: a repair is worth 25 times the wave, and a burst that repairs several multiplies each by its place in the
   catch (x2, x3). From wave 2 a repair crew's wrench crosses the sky once a wave: hit it and every leak in the air is
   repaired. From wave 3 some leaks are big: they take two bursts and score triple. A line under the wave's name
   introduces each the first time.
   Markup (about.njk): <div class="leak-hunt" data-leak-hunt> holding <canvas class="leak-hunt-canvas"> and
   .leak-hunt-panel: .leak-hunt-title, .leak-hunt-text, the .leak-hunt-form for a name, the .leak-hunt-start button
   (hidden until this runs), and the .leak-hunt-board.
   Leaderboard: the five best scores. A game that makes the top five asks for a name. The site has no server, so the
   board is kept in this browser's localStorage ("leakhunt-board") and its title says so; nothing is sent. Only the
   `store` object reads and writes it, so a shared board would replace that object alone.
   Keyboard: the arrow keys move a sight, Space or Enter sends a burst.
   The canvas is drawn in game units 960 wide (600 on phones, so nothing is too small to tap) and as tall as the panel's
   shape, sharp at the device's pixel ratio, over a sky tinted from navy to brand blue and a warm amber horizon. Colors
   come from the tokens in tokens.css. Waves: each sends more leaks, faster
   and closer together; clearing one scores a bonus. At most four bursts fly at once, one per tube: a tube's amber tip is
   out while its burst is in the air. The game pauses (panel with
   Resume) when the panel scrolls out of view, the tab is hidden, or the player presses P or Esc. Frames run only while a game is on. */
(function () {
  var root = document.querySelector("[data-leak-hunt]");
  var canvas = root && root.querySelector(".leak-hunt-canvas");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var panel = root.querySelector(".leak-hunt-panel");
  var title = panel.querySelector(".leak-hunt-title");
  var text = panel.querySelector(".leak-hunt-text");
  var button = panel.querySelector(".leak-hunt-start[type=button]");
  var hint = panel.querySelector(".leak-hunt-hint");
  var form = panel.querySelector(".leak-hunt-form");
  var nameField = form.querySelector("input");
  var board = panel.querySelector(".leak-hunt-board");
  var list = board.querySelector("ol");

  // The leaderboard's storage: this browser only. load() gives up to five { name, score }, best first.
  var PLACES = 5, KEY = "leakhunt-board";
  var memory = [];  // stands in when storage is blocked
  var store = {
    load: function () {
      try {
        var rows = JSON.parse(localStorage.getItem(KEY) || "[]");
        if (!Array.isArray(rows)) return [];
        return rows.filter(function (r) { return r && typeof r.name === "string" && r.score > 0; }).slice(0, PLACES);
      } catch (e) { return memory; }
    },
    save: function (rows) { memory = rows; try { localStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} }
  };
  // A score's place on the board, from 0, or -1 when it misses the top five. A tie goes below the earlier score.
  function placeOf(points) {
    var rows = store.load(), i = 0;
    while (i < rows.length && rows[i].score >= points) i++;
    return points > 0 && i < PLACES ? i : -1;
  }
  function number(n) { return n.toLocaleString("en-US"); }
  function showBoard(mine) {
    var rows = store.load();
    list.textContent = "";
    for (var i = 0; i < PLACES; i++) {
      var li = document.createElement("li"), who = document.createElement("span"), points = document.createElement("span");
      who.textContent = rows[i] ? rows[i].name : "Open";
      points.textContent = rows[i] ? number(rows[i].score) : "";
      if (!rows[i]) li.className = "is-open";
      if (i === mine) li.className = "is-mine";
      li.appendChild(who); li.appendChild(points); list.appendChild(li);
    }
    board.hidden = false;
  }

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

  var W = 960, H = 540, GROUND = 40, LIMIT = 10, MAX_BURSTS = 4;
  var BURST_R = 52, BURST_SPEED = 11;
  var state = "ready", raf = 0, last = 0;
  var score, wave, escaped, repaired, leaks, bursts, shots, sparks, floats, toSpawn, spawnIn, banner, flash;
  var crew, crewIn, ripple;    // the repair crew's wrench, the frames until it flies, and the ring it sets off
  var sight = null, keys = {}; // the keyboard's sight and the arrow keys held down
  var HUD = 20;                // the score's type size, at least 13px on screen
  var assets = [];
  var TOPS = { tank: 46, well: 74, comp: 30, truck: 28 };  // where each asset's leak starts, above the ground
  var aim = -Math.PI / 3;  // the launcher's tube angle, following the pointer

  function size() {
    var r = canvas.getBoundingClientRect();
    if (!r.width) return;
    W = r.width < 560 ? 600 : 960;
    H = Math.round(W * r.height / r.width);
    HUD = Math.max(20, 13 * W / r.width);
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
    score = 0; wave = 0; escaped = 0; repaired = 0; flash = 0;
    leaks = []; bursts = []; shots = []; sparks = []; floats = [];
    crew = null; ripple = null; sight = null;
    nextWave();
  }

  function nextWave() {
    wave += 1;
    toSpawn = 5 + wave * 2;
    spawnIn = 40;
    crewIn = wave > 1 ? 240 + Math.random() * 240 : Infinity;
    var news = wave === 2 ? "Hit the wrench to repair every leak" : wave === 3 ? "Big leaks take two repairs" : "";
    banner = { text: "Wave " + wave, news: news, t: news ? 170 : 90 };
  }

  function spawn() {
    var a = assets[Math.floor(Math.random() * assets.length)];
    var sx = a.x + (Math.random() * 16 - 8), sy = a.y - TOPS[a.kind];
    var tx = Math.max(20, Math.min(W - 20, sx + (Math.random() * 2 - 1) * W * 0.35));
    var big = wave > 2 && Math.random() < 0.18;
    var speed = (0.45 + wave * 0.09 + Math.random() * 0.25) * (big ? 0.7 : 1);
    var dx = tx - sx, dy = -sy, len = Math.hypot(dx, dy);
    leaks.push({ ox: sx, oy: sy, x: sx, y: sy, vx: dx / len * speed, vy: dy / len * speed, wob: Math.random() * 6.3, big: big, hits: big ? 2 : 1, by: null });
    a.glow = 40;  // the asset lights up as it starts to leak
  }

  // Bursts still flying or opening: each holds one of the launcher's tubes.
  function busy() { return shots.length + bursts.filter(function (b) { return b.grow; }).length; }

  // One leak repaired: its points (times its place in the burst's catch), a puff of sparks, and the points floating up.
  function repair(l, times) {
    var points = 25 * wave * times * (l.big ? 3 : 1);
    score += points; repaired += 1;
    floats.push({ x: l.x, y: l.y, text: "+" + points + (times > 1 ? "  x" + times : ""), t: 50, hot: times > 1 });
    for (var j = 0; j < (l.big ? 22 : 10); j++) {
      var a = Math.random() * 6.3, v = 1 + Math.random() * 2.5;
      sparks.push({ x: l.x, y: l.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 30 });
    }
  }

  function fire(x, y) {
    if (busy() >= MAX_BURSTS) return;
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
    if ((crewIn -= k) <= 0 && (toSpawn > 0 || leaks.length)) {
      var right = Math.random() < 0.5;
      crew = { x: right ? -30 : W + 30, y: H * (0.2 + Math.random() * 0.15), v: right ? 1.7 : -1.7 };
      crewIn = Infinity;
    }
    if (crew) {
      crew.x += crew.v * k;
      if (bursts.some(function (b) { return Math.hypot(crew.x - b.x, crew.y - b.y) < b.r + 18; })) {
        leaks.forEach(function (l) { repair(l, 1); });
        leaks = [];
        ripple = { x: crew.x, y: crew.y, r: 10 };
        banner = { text: "All repaired", news: "", t: 60 };
        crew = null;
      } else if (crew.x < -40 || crew.x > W + 40) crew = null;
    }
    if (ripple && (ripple.r += 16 * k) > W) ripple = null;
    if (sight) {
      sight.x = Math.max(10, Math.min(W - 10, sight.x + ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 8 * k));
      sight.y = Math.max(10, Math.min(H - GROUND - 10, sight.y + ((keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0)) * 8 * k));
      aimAt(sight.x, sight.y);
    }
    assets.forEach(function (a) { if (a.glow > 0) a.glow -= k; });
    floats = floats.filter(function (f) { f.y -= 0.7 * k; f.t -= k; return f.t > 0; });
    shots = shots.filter(function (s) {
      s.x += s.vx * k; s.y += s.vy * k;
      if ((s.tx - s.x) * s.vx + (s.ty - s.y) * s.vy <= 0) {
        bursts.push({ x: s.tx, y: s.ty, r: 4, grow: true, caught: 0 });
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
        if (l.by !== b && Math.hypot(l.x - b.x, l.y - b.y) < b.r + (l.big ? 14 : 6)) {
          l.by = b;  // one burst counts once against a big leak
          if ((l.hits -= 1) > 0) continue;
          repair(l, b.caught += 1);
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

  // The repair crew: a wrench on an amber disc.
  function drawCrew(x, y) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = NAVY; ctx.fillRect(-2.5, -5, 5, 18);
    ctx.beginPath(); ctx.arc(0, -7, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = AMBER; ctx.fillRect(-2.5, -15, 5, 9);
    ctx.restore();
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
    var tube = 0, free = MAX_BURSTS - (shots ? busy() : 0);
    for (var row = -1; row <= 1; row += 2) for (var col = 0; col < 2; col++) {
      var off = row * (3 + col * 7) ;
      ctx.fillStyle = WHITE; ctx.fillRect(-6, off - 3, 46, 6);
      ctx.fillStyle = tube++ < free ? AMBER : NAVY; ctx.fillRect(38, off - 3, 6, 6);
    }
    ctx.fillStyle = WHITE; ctx.fillRect(-8, -14, 12, 28);
    ctx.restore();
    if (state === "ready" && !leaks) return;
    // A leaking asset lights up at the point the leak left from.
    assets.forEach(function (a) {
      if (!(a.glow > 0)) return;
      ctx.globalAlpha = a.glow / 40 * 0.8; ctx.strokeStyle = AMBER; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(a.x, a.y - TOPS[a.kind], 10 + (40 - a.glow) * 0.4, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    });
    // Leak trails and heads: a white-hot plume, as a gas-imaging camera shows it.
    leaks.forEach(function (l) {
      ctx.strokeStyle = SOFT; ctx.globalAlpha = 0.25; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(l.ox, l.oy); ctx.lineTo(l.x, l.y); ctx.stroke();
      ctx.globalAlpha = 1;
      var r = (l.big ? 20 : 11) + Math.sin(l.wob) * 2;
      var g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, r * 1.8);
      g.addColorStop(0, WHITE); g.addColorStop(0.45, SOFT); g.addColorStop(1, "rgba(181,198,230,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(l.x, l.y, r * 1.8, 0, Math.PI * 2); ctx.fill();
      if (l.big && l.hits > 1) {  // a ring marks the leak that needs a second burst
        ctx.strokeStyle = WHITE; ctx.lineWidth = 2; ctx.globalAlpha = 0.8;
        ctx.beginPath(); ctx.arc(l.x, l.y, r * 1.5, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      }
    });
    if (crew) drawCrew(crew.x, crew.y);
    if (ripple) {
      ctx.strokeStyle = AMBER; ctx.lineWidth = 6; ctx.globalAlpha = Math.max(0, 0.8 * (1 - ripple.r / W));
      ctx.beginPath(); ctx.arc(ripple.x, ripple.y, ripple.r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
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
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    floats.forEach(function (f) {
      ctx.globalAlpha = Math.min(1, f.t / 25);
      ctx.font = "700 " + (f.hot ? HUD * 1.2 : HUD * 0.9) + "px " + FONT; ctx.fillStyle = f.hot ? AMBER : WHITE;
      ctx.fillText(f.text, Math.max(60, Math.min(W - 60, f.x)), f.y);
    });
    ctx.globalAlpha = 1;
    if (sight && state === "play") {
      ctx.strokeStyle = AMBER; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sight.x, sight.y, 14, 0, Math.PI * 2);
      ctx.moveTo(sight.x - 22, sight.y); ctx.lineTo(sight.x + 22, sight.y); ctx.moveTo(sight.x, sight.y - 22); ctx.lineTo(sight.x, sight.y + 22); ctx.stroke();
    }
    // Score, wave and permit: a mark fills for each leak that escapes.
    ctx.font = "600 " + HUD + "px " + FONT;
    ctx.textBaseline = "top";
    ctx.fillStyle = WHITE; ctx.textAlign = "left";
    ctx.fillText("Score " + number(score), 20, 18);
    ctx.fillStyle = SOFT; ctx.fillText("Wave " + wave, 20, 18 + HUD * 1.3);
    ctx.textAlign = "right";
    ctx.fillStyle = escaped >= LIMIT - 3 ? AMBER : WHITE;
    ctx.fillText("Escaped " + escaped + " of " + LIMIT, W - 20, 18);
    for (var m = 0; m < LIMIT; m++) {
      ctx.globalAlpha = m < escaped ? 1 : 0.3;
      ctx.fillStyle = m < escaped ? AMBER : SOFT;
      ctx.fillRect(W - 20 - (LIMIT - m) * HUD * 0.75, 18 + HUD * 1.45, HUD * 0.55, HUD * 0.55);
    }
    ctx.globalAlpha = 1;
    if (banner && state === "play") {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.globalAlpha = Math.min(1, banner.t / 30);
      ctx.font = "700 44px " + FONT; ctx.fillStyle = WHITE;
      ctx.fillText(banner.text, W / 2, H * 0.42);
      if (banner.news) { ctx.font = "600 " + HUD * 1.1 + "px " + FONT; ctx.fillStyle = AMBER; ctx.fillText(banner.news, W / 2, H * 0.42 + 44); }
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

  // The panel over the canvas. With asking, the name form takes the button's place.
  function show(head, line, label, asking) {
    title.textContent = head;
    text.textContent = line;
    button.textContent = label;
    button.hidden = !!asking;
    form.hidden = !asking;
    board.hidden = true;
    hint.hidden = true;
    panel.hidden = false;
    root.classList.remove("is-playing");
  }

  function play() {
    if (state === "ready" || state === "over") reset();
    state = "play";
    panel.hidden = true;
    root.classList.add("is-playing");
    keys = {};
    last = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    canvas.focus({ preventScroll: true });
  }

  function pause() {
    if (state !== "play") return;
    state = "paused";
    cancelAnimationFrame(raf);
    draw();
    show("Paused", "Score " + number(score) + ", wave " + wave + ", " + escaped + " of " + LIMIT + " leaks escaped.", "Resume");
  }

  function over() {
    state = "over";
    cancelAnimationFrame(raf);
    draw();
    var place = placeOf(score);
    var line = "Score " + number(score) + ". You repaired " + repaired + (repaired === 1 ? " leak" : " leaks") + " and reached wave " + wave + ".";
    if (place < 0) { show("Permit exceeded", line, "Play again"); showBoard(-1); }
    else show("You're number " + (place + 1), line + " Add your name to the board.", "Play again", true);
    // Clicks meant for the last leaks must not land on the panel, so it wakes after a moment.
    panel.inert = true;
    setTimeout(function () {
      panel.inert = false;
      if (state !== "over") return;
      if (place < 0) button.focus({ preventScroll: true });
      else if (window.matchMedia("(hover: hover)").matches) { nameField.focus({ preventScroll: true }); nameField.select(); }  // not on touch: it would open the keyboard
    }, 700);
  }

  // The name form's two ways out: onto the board, or not.
  function finish(mine) {
    show(mine < 0 ? "Permit exceeded" : "You're on the board", "Score " + number(score) + ".", "Play again");
    showBoard(mine);
    button.focus({ preventScroll: true });
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = nameField.value.replace(/\s+/g, " ").trim();
    if (!name) { nameField.value = ""; nameField.focus(); return; }
    var place = placeOf(score), rows = store.load().slice();
    if (place < 0) return finish(-1);  // another tab filled the board meanwhile
    rows.splice(place, 0, { name: name, score: score });
    store.save(rows.slice(0, PLACES));
    finish(place);
  });
  form.querySelector(".leak-hunt-skip").addEventListener("click", function () { finish(-1); });

  function point(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  canvas.tabIndex = -1;
  canvas.addEventListener("pointerdown", function (e) {
    if (state !== "play") return;
    e.preventDefault();
    sight = null;
    var p = point(e);
    fire(p.x, p.y);
  });
  canvas.addEventListener("pointermove", function (e) {
    if (state !== "play") return;
    sight = null;
    var p = point(e);
    aimAt(p.x, p.y);
  });
  button.addEventListener("click", play);
  document.addEventListener("keydown", function (e) {
    if (state !== "play") return;
    if (e.key === "p" || e.key === "P" || e.key === "Escape") return pause();
    if (document.activeElement !== canvas) return;
    if (e.key.indexOf("Arrow") === 0) {
      e.preventDefault();
      keys[e.key] = true;
      if (!sight) sight = { x: W / 2, y: H * 0.45 };
    } else if ((e.key === " " || e.key === "Enter") && !e.repeat) {
      e.preventDefault();
      if (!sight) sight = { x: W / 2, y: H * 0.45 };
      fire(sight.x, sight.y);
    }
  });
  document.addEventListener("keyup", function (e) { keys[e.key] = false; });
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
  hint.hidden = false;
  showBoard(-1);
})();
