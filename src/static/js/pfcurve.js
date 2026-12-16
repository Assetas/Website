/* P-F curve inspections (/work hero): adds the inspections on the drawn P-F chart one at a time. Loaded only on
   pages with `pfcurve: true`.
   Markup contract, inside an svg.pf-chart:
   - each inspection is a <g class="pf-dot" data-x data-y data-n data-date> holding its circle and its "P1" label,
     in order along the curve; the markup marks the earlier ones .is-past and the last one .is-now, the finished
     state shown without JS or with reduced motion;
   - one <g class="pf-callout" transform="translate(…)"> holds a rect and two texts, .pf-callout-n ("Inspection 4 ·
     P4") and .pf-callout-date, placed for the last inspection.
   Each step makes the next inspection current (.is-now: amber and larger, set in main.css), turns the one before it
   hollow (.is-past), and moves the callout below and to the left of the new dot, in the open space under the curve,
   kept inside the plot. After the last inspection the chart holds, clears, and starts again.
   The loop runs only once menu.js has given the chart's data-loop host its pause button (so never with reduced
   motion), and holds while that host is paused (.is-paused), offscreen (.is-offscreen), or the tab is hidden. */
(function () {
  var charts = document.querySelectorAll(".pf-chart");
  if (!charts.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var STEP = 1200, HOLD = 2600, GAP = 700;  // ms between inspections, on the full chart, and on the empty chart

  charts.forEach(function (chart) {
    var host = chart.closest("[data-loop]");
    var dots = [].slice.call(chart.querySelectorAll(".pf-dot"));
    var callout = chart.querySelector(".pf-callout");
    if (!host || !dots.length || !callout) return;
    var label = callout.querySelector(".pf-callout-n"), date = callout.querySelector(".pf-callout-date");
    var current = -1;

    function place(dot) {
      var x = +dot.getAttribute("data-x"), y = +dot.getAttribute("data-y");
      var left = Math.min(Math.max(x - 175, 70), 450);
      var top = y + 18;
      callout.setAttribute("transform", "translate(" + left + " " + top + ")");
      label.textContent = "Inspection " + dot.getAttribute("data-n") + " · P" + dot.getAttribute("data-n");
      date.textContent = dot.getAttribute("data-date");
    }

    function show(i) {
      current = i;
      dots.forEach(function (dot, j) {
        dot.classList.toggle("is-hidden", j > i);
        dot.classList.toggle("is-past", j < i);
        dot.classList.toggle("is-now", j === i);
      });
      callout.classList.toggle("is-hidden", i < 0);
      if (i >= 0) place(dots[i]);
    }

    function held() {
      return host.classList.contains("is-paused") || host.classList.contains("is-offscreen") || document.hidden;
    }

    function tick() {
      if (!host.querySelector(".loop-toggle")) return;  // no pause button, no motion
      if (held()) { setTimeout(tick, 400); return; }
      var next = current + 1 < dots.length ? current + 1 : -1;
      show(next);
      setTimeout(tick, next === -1 ? GAP : next === dots.length - 1 ? HOLD : STEP);
    }

    // menu.js (deferred, earlier in the page) adds the pause button first; the timeout leaves it that turn regardless
    setTimeout(function () {
      if (!host.querySelector(".loop-toggle")) return;
      show(-1);
      setTimeout(tick, 900);
    }, 0);
  });
})();
