/* Hampel identifier: animates the figure on /ai (#hampel). Loaded only on pages with `hampel: true`.
   Markup: a <figure data-hampel data-loop> holding
   - <svg> with .hampel-window (the window, a rect), .hampel-curtain (a rect in the card's color that hides the band and
     the median ahead of the window), circles in .hampel-points and groups in .hampel-flags, each with data-i (its
     reading's index);
   - the readout: .hampel-chips (one <li> per reading in the window), [data-hampel-at], [data-stat] fields for
     x, m, mad, sigma, score and verdict, and .hampel-score;
   - <script type="application/json" class="hampel-data">: one entry per step, from _data/hampelChart.js
     ({ i, x, win, m, mad, sigma, score, flag, left, cx }).
   The window steps along one reading every STEP ms. The band and median fill in behind it, the points inside it
   lift, and the readout shows that window's numbers. A reading the test flags gets its ring and label, which stay
   until the loop restarts, and the window dwells on it (DWELL ms). At the end it holds the finished chart (HOLD ms),
   then starts over. Where the chart scrolls inside the card (.hampel-plot, on phones), it keeps the window in view.
   It adds .is-running to the figure; the CSS shows the window and curtain only then, so without
   this script, or with reduced motion, the figure stays finished (all flags, the whole band, the first outlier's
   numbers). It stands still while the pause button is on (.is-paused) or the figure is offscreen (.is-offscreen). */
(function () {
  var fig = document.querySelector("[data-hampel]");
  if (!fig || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var data;
  try { data = JSON.parse(fig.querySelector(".hampel-data").textContent); } catch (e) { return; }
  if (!data.length) return;

  var STEP = 260, DWELL = 1600, HOLD = 3200;
  var plot = fig.querySelector(".hampel-plot");
  var svg = fig.querySelector(".hampel-svg");
  var vbWidth = svg.viewBox.baseVal.width;
  var win = fig.querySelector(".hampel-window");
  var curtain = fig.querySelector(".hampel-curtain");
  var points = {}, flags = {};
  fig.querySelectorAll(".hampel-points circle").forEach(function (c) { points[c.getAttribute("data-i")] = c; });
  fig.querySelectorAll(".hampel-flag").forEach(function (g) { flags[g.getAttribute("data-i")] = g; });
  var chips = fig.querySelectorAll(".hampel-chips li");
  var at = fig.querySelector("[data-hampel-at]");
  var score = fig.querySelector(".hampel-score");
  var stat = {};
  fig.querySelectorAll("[data-stat]").forEach(function (el) { stat[el.getAttribute("data-stat")] = el; });
  var half = (chips.length - 1) / 2;
  var right = +curtain.getAttribute("x") + +curtain.getAttribute("width");

  function reset() {
    Object.keys(flags).forEach(function (k) { flags[k].classList.remove("is-flagged"); points[k].classList.remove("is-flagged"); });
  }

  function show(s) {
    win.setAttribute("x", s.left);
    if (plot.scrollWidth > plot.clientWidth + 1) {  // phones: keep the window centered in the scrolling chart
      var box = svg.getBoundingClientRect(), frame = plot.getBoundingClientRect();  // an <svg> has no offsetLeft
      var to = plot.scrollLeft + box.left - frame.left + box.width * (s.cx / vbWidth) - plot.clientWidth / 2;
      plot.scrollLeft = Math.max(0, to);  // steps are small (about 11 px), so no smoothing needed
    }
    curtain.setAttribute("x", s.cx);
    curtain.setAttribute("width", Math.max(0, right - s.cx));
    Object.keys(points).forEach(function (k) {
      var d = k - s.i;
      points[k].classList.toggle("is-in", d >= -half && d <= half);
      points[k].classList.toggle("is-current", d === 0);
    });
    if (s.flag) { flags[s.i].classList.add("is-flagged"); points[s.i].classList.add("is-flagged"); }
    s.win.forEach(function (v, n) {
      chips[n].textContent = v.toFixed(3);
      chips[n].classList.toggle("is-current", n === half);
      chips[n].classList.toggle("is-flagged", n === half && s.flag);
    });
    at.textContent = "at reading " + s.i;
    stat.x.textContent = s.x.toFixed(3);
    stat.m.textContent = s.m.toFixed(3);
    stat.mad.textContent = s.mad.toFixed(4);
    stat.sigma.textContent = s.sigma.toFixed(4);
    stat.score.textContent = s.score.toFixed(1);
    stat.verdict.textContent = s.flag ? "Flagged" : "Normal";
    score.classList.toggle("is-flagged", s.flag);
  }

  // A timer that only counts while the figure is playing and on screen.
  var n = 0, wait = 0, last = 0;
  function frame(t) {
    var dt = last ? Math.min(t - last, 100) : 0;
    last = t;
    if (!fig.classList.contains("is-paused") && !fig.classList.contains("is-offscreen")) {
      wait -= dt;
      if (wait <= 0) {
        if (n >= data.length) { n = 0; reset(); }
        var s = data[n++];
        show(s);
        wait = n >= data.length ? HOLD : s.flag ? DWELL : STEP;
        if (n >= data.length) {  // the last step: the whole band shows during the hold
          curtain.setAttribute("width", 0);
          Object.keys(points).forEach(function (k) { points[k].classList.remove("is-in", "is-current"); });
          fig.classList.add("is-done");
        } else {
          fig.classList.remove("is-done");
        }
      }
    }
    requestAnimationFrame(frame);
  }
  reset();
  fig.classList.add("is-running");
  requestAnimationFrame(frame);
})();
