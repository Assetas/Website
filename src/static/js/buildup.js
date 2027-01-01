/* Record that builds itself (/asset-record hero): as the visitor scrolls through the steps, the machine and its record are
   put together beside them. Loaded only on pages with `buildup: true`.
   Markup contract, inside a .bu:
   - .bu-stage, which stays in view: the drawing (partials/buildup-compressor.njk), whose .xp-part groups carry
     data-part, the step that brings them, and .bu-slots, one li per step, in order;
   - .bu-count, the "1 of 14" line in the record's head, with its last wording in data-done;
   - .bu-step, one per section of the record, in order.
   The step crossing a line partway down the screen is the current one. Its part and slot take .is-on; it and every
   step before it take .is-in; what is still to come shows as an outline. Scrolling back takes parts off again. The
   page scrolls as usual: nothing is held or moved for the visitor, and each part lands in under a second. With
   reduced motion the same states change without moving. Without JS the machine and the record show finished. */
(function () {
  [].forEach.call(document.querySelectorAll(".bu"), function (bu) {
    var steps = [].slice.call(bu.querySelectorAll(".bu-step"));
    var slots = [].slice.call(bu.querySelectorAll(".bu-slots > li"));
    var parts = [].slice.call(bu.querySelectorAll(".xp-part"));
    var count = bu.querySelector(".bu-count");
    if (!steps.length || steps.length !== slots.length || !count) return;
    var wide = window.matchMedia("(min-width: 64rem)");
    var current = -1, waiting = false;

    function mark(el, n) {
      el.classList.toggle("is-in", n <= current);
      el.classList.toggle("is-on", n === current);
    }

    function update() {
      waiting = false;
      var line = window.innerHeight * (wide.matches ? 0.55 : 0.72);  // phones: below the stage, which covers the top half
      var now = 0;
      steps.forEach(function (step, i) { if (step.getBoundingClientRect().top < line) now = i; });
      if (now === current) return;
      current = now;
      slots.forEach(mark);
      parts.forEach(function (part) { mark(part, +part.getAttribute("data-part") - 1); });
      count.textContent = now === steps.length - 1 ? count.getAttribute("data-done") : now + 1 + " of " + steps.length;
    }

    function ask() {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(update);
    }

    bu.classList.add("is-live");
    update();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
  });
})();
