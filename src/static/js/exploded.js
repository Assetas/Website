/* Exploded record (/assets hero): an exploded drawing whose numbered parts each open one section of the asset
   record. Loaded only on pages with `exploded: true`.
   Markup contract, inside a .xp:
   - the drawing (partials/exploded-compressor.njk): .xp-part and .xp-balloon groups that carry data-part="1" to "6";
   - .xp-toggle, the switch (role="switch") that puts the machine together and takes it apart: on is apart;
   - .xp-keys (role="tablist") with one button.xp-key per part, and .xp-panels with one .xp-panel per key, in order;
   - svg.xp-wire holding one path and one circle: the line from the chosen balloon to its panel.
   The drawing comes apart once by itself, in CSS. After that nothing moves until the visitor presses a key, a part, or
   the switch, and each move ends within 4 s, so there is no pause button. Choosing a part sets .is-on on its key,
   part, balloon, and panel; .is-together on the .xp holds the machine assembled. The wire shows only where the panel
   stands beside the drawing (from 64rem). With reduced motion the same states change without moving. Without JS the
   keys hide and every panel shows (@media (scripting: none) in main.css). */
(function () {
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var wide = window.matchMedia("(min-width: 64rem)");
  var INTRO = still ? 0 : 1900;  // ms until the parts have come apart by themselves (main.css)
  var MOVE = still ? 0 : 900;    // ...and after a press

  [].forEach.call(document.querySelectorAll(".xp"), function (xp) {
    var keys = [].slice.call(xp.querySelectorAll(".xp-key"));
    var panels = [].slice.call(xp.querySelectorAll(".xp-panel"));
    var marks = [].slice.call(xp.querySelectorAll(".xp-part[data-part], .xp-balloon"));
    var toggle = xp.querySelector(".xp-toggle");
    var wire = xp.querySelector(".xp-wire");
    if (!keys.length || keys.length !== panels.length || !toggle || !wire) return;
    var line = wire.querySelector("path"), end = wire.querySelector("circle");
    var current = 0, timer = 0, ready = false;

    // From the chosen balloon to the near edge of the panel, level with its heading
    function route() {
      if (!wide.matches) return;
      var ball = xp.querySelector('.xp-balloon[data-part="' + (current + 1) + '"] .xp-ball').getBoundingClientRect();
      var box = xp.getBoundingClientRect(), panel = panels[current].getBoundingClientRect();
      var x0 = ball.left + ball.width / 2 - box.left, y0 = ball.top + ball.height / 2 - box.top;
      var x1 = panel.left - box.left, y1 = panel.top - box.top + 44;
      var mid = (x0 + x1) / 2;
      wire.setAttribute("viewBox", "0 0 " + box.width + " " + box.height);
      line.setAttribute("d", "M" + x0 + " " + y0 + "C" + mid + " " + y0 + " " + mid + " " + y1 + " " + x1 + " " + y1);
      end.setAttribute("cx", x1);
      end.setAttribute("cy", y1);
    }

    function light() {
      route();
      marks.forEach(function (m) { m.classList.toggle("is-on", +m.getAttribute("data-part") === current + 1); });
      wire.classList.add("is-on");
    }

    // Marks the part once the machine is apart: at once if it already is, else after `wait` ms
    function mark(wait) {
      clearTimeout(timer);
      wire.classList.remove("is-on");
      marks.forEach(function (m) { m.classList.remove("is-on"); });
      timer = setTimeout(function () { ready = true; light(); }, wait || 20);  // 20 ms lets the wire's animation start over
    }

    function show(i, focus) {
      current = i;
      keys.forEach(function (key, k) {
        key.classList.toggle("is-on", k === i);
        key.setAttribute("aria-selected", String(k === i));
        key.tabIndex = k === i ? 0 : -1;
      });
      panels.forEach(function (panel, k) { panel.classList.toggle("is-on", k === i); });
      if (focus) keys[i].focus();
      if (xp.classList.contains("is-together")) together(false);
      else if (ready) mark(0);  // during the intro the first mark is still to come, and takes the newest choice
    }

    function together(on) {
      xp.classList.toggle("is-together", on);
      toggle.setAttribute("aria-checked", String(!on));
      if (on) {
        clearTimeout(timer);
        wire.classList.remove("is-on");
        marks.forEach(function (m) { m.classList.remove("is-on"); });
      } else mark(MOVE);
    }

    keys.forEach(function (key, i) {
      key.addEventListener("click", function () { show(i); });
      key.addEventListener("keydown", function (event) {
        var last = keys.length - 1;
        var to = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        show(to, true);
      });
    });
    // The parts and balloons repeat the keys for a mouse or a finger; the keys are the keyboard's way in
    marks.forEach(function (m) {
      m.addEventListener("click", function () { show(+m.getAttribute("data-part") - 1); });
    });
    toggle.addEventListener("click", function () { together(!xp.classList.contains("is-together")); });
    if ("ResizeObserver" in window) new ResizeObserver(route).observe(xp);

    mark(INTRO);
  });
})();
