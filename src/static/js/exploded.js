/* Exploded record (/assets and home heroes): an exploded drawing whose numbered parts each open one panel: a section of
   the asset record on /assets. On home the parts belong to three systems, listed in one card with no panels. Loaded only on pages with `exploded: true`.
   Markup contract, inside a .xp:
   - the drawing (partials/exploded-compressor.njk): .xp-part and .xp-balloon groups that carry data-part="1" and
     up. Several parts can share a number (partials/exploded-engine.njk), with one balloon between them;
   - .xp-toggle, the switch (role="switch") that puts the machine together and takes it apart: on is apart. Optional:
     home has none;
   - .xp-keys (role="tablist") with one button.xp-key per part, and .xp-panels with one .xp-panel per key, in order;
   - svg.xp-wire holding one path and one circle: the line from the chosen balloon to its panel.
   Without panels (home) the keys are links: pointing at one or tabbing to it lights its parts, and there is no wire.
   The drawing comes apart once by itself, in CSS. Then the numbers take turns: a bar fills along the chosen key
   (xp-turn in main.css), and when it is full the next part opens, back to the first after the last. With data-xp-rejoin the
   machine first goes back together for a moment (.is-resting, timed by xp-rest in main.css). The .xp takes
   data-loop, so menu.js adds the pause button, and without that button nothing turns. The bar holds while the
   pointer is over the drawing, the keys, or the panel, while the keyboard is in them, while the machine is together,
   when paused, and when the drawing is out of view (.is-away). Where there is no hover, choosing a part pauses it.
   Choosing a part sets .is-on on its key, part, balloon, and panel; .is-together on the .xp holds the machine assembled. The wire shows only where the panel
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
    if (!keys.length || (panels.length && (keys.length !== panels.length || !wire))) return;
    var line = wire && wire.querySelector("path"), end = wire && wire.querySelector("circle");
    var current = 0, timer = 0, ready = false;

    // From the chosen balloon to the near edge of the panel, level with its heading
    function route() {
      if (!wire || !wide.matches) return;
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
      if (wire) wire.classList.add("is-on");
    }

    // Marks the part once the machine is apart: at once if it already is, else after `wait` ms
    function mark(wait) {
      clearTimeout(timer);
      if (wire) wire.classList.remove("is-on");
      marks.forEach(function (m) { m.classList.remove("is-on"); });
      timer = setTimeout(function () { ready = true; light(); }, wait || 20);  // 20 ms lets the wire's animation start over
    }

    function show(i, focus) {
      current = i;
      keys.forEach(function (key, k) {
        key.classList.toggle("is-on", k === i);
        if (!panels.length) return;
        key.setAttribute("aria-selected", String(k === i));
        key.tabIndex = k === i ? 0 : -1;
      });
      panels.forEach(function (panel, k) { panel.classList.toggle("is-on", k === i); });
      if (focus) keys[i].focus();
      if (xp.classList.contains("is-together")) together(false);
      else if (ready) mark(0);  // during the intro the first mark is still to come, and takes the newest choice
    }

    function together(on) {
      xp.classList.remove("is-resting");
      xp.classList.toggle("is-together", on);
      if (toggle) toggle.setAttribute("aria-checked", String(!on));
      if (on) {
        clearTimeout(timer);
        if (wire) wire.classList.remove("is-on");
        marks.forEach(function (m) { m.classList.remove("is-on"); });
      } else mark(MOVE);
    }

    // The visitor's own choice. On a touch screen nothing can hover, so it also presses the pause button
    function choose(i, focus) {
      var pause = xp.querySelector(".loop-toggle");
      if (pause && !xp.classList.contains("is-paused") && window.matchMedia("(hover: none)").matches) pause.click();
      show(i, focus);
    }

    keys.forEach(function (key, i) {
      if (!panels.length) {
        ["pointerenter", "focus"].forEach(function (type) {
          key.addEventListener(type, function (event) {
            if (event.pointerType !== "touch" && (i !== current || xp.classList.contains("is-together"))) show(i);
          });
        });
        return;
      }
      key.addEventListener("click", function () { choose(i); });
      key.addEventListener("keydown", function (event) {
        var last = keys.length - 1;
        var to = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        choose(to, true);
      });
    });
    // The parts and balloons repeat the keys for a mouse or a finger; the keys are the keyboard's way in
    marks.forEach(function (m) {
      m.addEventListener("click", function () { choose(+m.getAttribute("data-part") - 1); });
    });
    if (toggle) toggle.addEventListener("click", function () { together(!xp.classList.contains("is-together")); });
    xp.addEventListener("animationend", function (event) {
      if (event.animationName === "xp-rest") show(0);
      if (event.animationName !== "xp-turn") return;
      if (current === keys.length - 1 && xp.hasAttribute("data-xp-rejoin")) {
        together(true);
        xp.classList.add("is-resting");
      } else show((current + 1) % keys.length);
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        xp.classList.toggle("is-away", !entries[0].isIntersecting);
      }, { threshold: 0.4 }).observe(xp.querySelector(".xp-art"));
    }
    if ("ResizeObserver" in window) new ResizeObserver(route).observe(xp);

    mark(INTRO);
  });
})();
