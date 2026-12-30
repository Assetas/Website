/* Card rails: a single scrolling row with arrows above, or with tabs alone (/careers). The markup works without
   this script (the row still scrolls, and swipes on touch); the script adds the arrow
   buttons, tabs that name each slide ([data-rail-to]), the left and right arrow keys while the row has focus, and dragging the row
   with a mouse (a grab cursor; it snaps to a card on release, and a drag doesn't count
   as a click on the card's link). With data-rail-auto="<seconds>" on the .rail (/reporting views), the row also
   steps one card on by itself every few seconds and goes back to the start after the last; it holds while the
   pointer is over the rail, while anything in it has focus, while it's offscreen, and during a drag, and never runs
   with reduced motion. It also gets a pause button (.rail-btn.rail-pause, first in .rail-controls; WCAG 2.2.2), since
   hover and focus don't reach touch screens: paused, the rail stays put until the visitor plays it again. A slide with data-rail-hold="<seconds>" (/ghg calc panel) stays that long instead before
   the next step. The slide in view carries .is-current, so its CSS can play something on arrival. data-rail-drag="off" on the .rail (/assets client stories) turns mouse dragging off and keeps
   the arrow cursor; arrows, keys, and touch swiping still work. */
(function () {
  var rails = document.querySelectorAll(".rail");
  Array.prototype.forEach.call(rails, function (rail) {
    var track = rail.querySelector(".rail-track");
    var controls = rail.querySelector(".rail-controls");
    var prev = rail.querySelector('[data-rail="prev"]');
    var next = rail.querySelector('[data-rail="next"]');
    if (!track) return;

    function step() {
      var first = track.firstElementChild;
      if (!first) return track.clientWidth;
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return first.getBoundingClientRect().width + gap;
    }

    function update() {
      var max = track.scrollWidth - track.clientWidth;
      var overflows = max > 2;
      if (controls) controls.hidden = !overflows;
      track.classList.toggle("is-draggable", overflows);
      if (prev) prev.disabled = track.scrollLeft <= 1;
      if (next) next.disabled = track.scrollLeft >= max - 1;
      // Tabs that name each slide ([data-rail-to], home client quotes): mark the one in view
      var current = Math.round(track.scrollLeft / step());
      Array.prototype.forEach.call(track.children, function (slide, i) { slide.classList.toggle("is-current", i === current); });
      tabs.forEach(function (tab) {
        var on = +tab.getAttribute("data-rail-to") === current;
        tab.classList.toggle("is-current", on);
        if (on) tab.setAttribute("aria-current", "true"); else tab.removeAttribute("aria-current");
      });
    }

    function go(dir) {
      var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollBy({ left: dir * step(), behavior: still ? "auto" : "smooth" });
    }

    var tabs = [].slice.call(rail.querySelectorAll("[data-rail-to]"));
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function (e) {
        e.preventDefault();
        var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        track.scrollTo({ left: +tab.getAttribute("data-rail-to") * step(), behavior: still ? "auto" : "smooth" });
        restart();
      });
    });

    // A manual step restarts the auto-advance clock (set below when data-rail-auto is on), so the two never stack
    var restart = function () {};
    if (prev) prev.addEventListener("click", function () { go(-1); restart(); });
    if (next) next.addEventListener("click", function () { go(1); restart(); });

    // Arrow keys move one card at a time while the row (or a link in it) has focus
    track.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      go(e.key === "ArrowRight" ? 1 : -1);
      restart();
    });

    // Mouse drag: the row follows the pointer; snapping is off while dragging and back on
    // release, so it settles on the nearest card. Touch and pens keep native swiping.
    var startX = 0, startLeft = 0, dragging = false, moved = false;
    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0 || !track.classList.contains("is-draggable") || rail.getAttribute("data-rail-drag") === "off") return;
      dragging = true; moved = false;
      startX = e.clientX; startLeft = track.scrollLeft;
    });
    window.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 4) {
        moved = true;
        track.classList.add("is-dragging");
      }
      if (moved) { e.preventDefault(); track.scrollLeft = startLeft - dx; }
    });
    window.addEventListener("pointerup", function (e) {
      if (!dragging) return;
      dragging = false;
      if (!moved) return;
      // Settle on a card: the nearest one, but a release past 15% of a card always moves on in the drag's
      // direction, so a short flick on a full-width slide doesn't snap back
      var dx = e.clientX - startX, w = step();
      var from = Math.round(startLeft / w), to = Math.round(track.scrollLeft / w);
      if (to === from && Math.abs(dx) > w * 0.15) to = from + (dx < 0 ? 1 : -1);
      to = Math.max(0, Math.min(to, Math.round((track.scrollWidth - track.clientWidth) / w)));
      track.classList.remove("is-dragging");
      var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({ left: to * w, behavior: still ? "auto" : "smooth" });
      restart();
      // The click that follows this release (if any) is swallowed below; clear the flag after it
      setTimeout(function () { moved = false; }, 0);
    });
    // A drag that ends on a link is not a click on it
    track.addEventListener("click", function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    // No native image or link dragging inside the row
    track.addEventListener("dragstart", function (e) { e.preventDefault(); });

    // Auto-advance (data-rail-auto): one card at a time, back to the start after the last
    var every = parseFloat(rail.getAttribute("data-rail-auto"));
    if (every > 0 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      var hovered = false, focused = false, inView = false, paused = false;
      if (controls) {
        var pauseBtn = document.createElement("button");
        pauseBtn.type = "button";
        pauseBtn.className = "rail-btn rail-pause";
        var label = function () {
          pauseBtn.innerHTML = paused
            ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg>'
            : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';
          pauseBtn.setAttribute("aria-label", paused ? "Play the slides" : "Pause the slides");
        };
        pauseBtn.addEventListener("click", function () { paused = !paused; label(); if (!paused) restart(); });
        label();
        controls.insertBefore(pauseBtn, controls.firstChild);
      }
      rail.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hovered = true; });
      rail.addEventListener("pointerleave", function () { hovered = false; });
      rail.addEventListener("focusin", function () { focused = true; });
      rail.addEventListener("focusout", function () { focused = rail.contains(document.activeElement); });
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) { inView = entries[0].isIntersecting; }, { threshold: 0.3 }).observe(rail);
      } else inView = true;
      // Each step waits on the slide in view: its data-rail-hold, or the rail's interval. A held step waits again.
      var timer;
      var tick = function () {
        clearTimeout(timer);
        var slide = track.children[Math.round(track.scrollLeft / step())];
        var wait = parseFloat(slide && slide.getAttribute("data-rail-hold")) || every;
        timer = setTimeout(function () {
          if (paused || hovered || focused || !inView || dragging || !track.classList.contains("is-draggable")) return tick();
          var max = track.scrollWidth - track.clientWidth;
          if (track.scrollLeft >= max - 1) track.scrollTo({ left: 0, behavior: "smooth" });
          else go(1);
          timer = setTimeout(tick, 800);  // after the scroll settles, time the slide it lands on
        }, wait * 1000);
      };
      restart = function () { clearTimeout(timer); timer = setTimeout(tick, 800); };
      tick();
    }

    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  });
})();
