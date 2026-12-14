/* Horizontal stack (/forms "One form engine", /tasks "One finding, two teams"), after Stripe's "What's happening": one wide panel with its caption,
   and at most two other panels beside it as narrowing slivers. Loaded only on pages with `hstack: true`.

   Markup: .hstack > .rail-controls (two .rail-btn buttons, data-hstack="prev" / "next") + ol.hstack-track >
   li.hstack-slide, each a button.hstack-stage (the picture) and a p.hstack-caption. The script adds .is-live, sets
   data-d on every slide: 0 on the active one; on the two slivers, their distance from it (1 and 2 on its right,
   or -1 and -2 on its left when the right runs out, so the last panels show their slivers on the left); "x" on
   every other slide, which collapses; .is-edge on the rightmost one shown (the widths are in main.css), and wires the arrows, a click on a sliver, and the left and right arrow
   keys while the track has focus. Without it the slides run as a plain row of cards that scrolls sideways. */
(function () {
  [].forEach.call(document.querySelectorAll(".hstack"), function (stack) {
    var slides = [].slice.call(stack.querySelectorAll(".hstack-slide"));
    var track = stack.querySelector(".hstack-track");
    var prev = stack.querySelector('[data-hstack="prev"]');
    var next = stack.querySelector('[data-hstack="next"]');
    if (!slides.length || !track || !prev || !next) return;

    var active = 0;
    function show(i) {
      active = Math.max(0, Math.min(slides.length - 1, i));
      /* the two slivers: the nearest panels, the right side first */
      var shown = [1, 2, -1, -2].filter(function (d) { return slides[active + d]; }).slice(0, 2);
      slides.forEach(function (slide, k) {
        var d = k - active;
        var on = d === 0 || shown.indexOf(d) !== -1;
        slide.setAttribute("data-d", on ? d : "x");
        slide.classList.toggle("is-edge", on && d === Math.max.apply(null, shown.concat(0)));  /* the rightmost one shown: no gap after it */
        slide.classList.toggle("is-active", d === 0);
        var stage = slide.querySelector(".hstack-stage");
        if (stage) {
          stage.setAttribute("aria-current", d === 0 ? "true" : "false");
          stage.tabIndex = d === 0 || !on ? -1 : 0;  /* the active panel needs no button stop, and a collapsed one can't be seen */
        }
        slide.querySelector(".hstack-caption").setAttribute("aria-hidden", d === 0 ? "false" : "true");
      });
      prev.disabled = active === 0;
      next.disabled = active === slides.length - 1;
    }

    slides.forEach(function (slide, k) {
      var stage = slide.querySelector(".hstack-stage");
      if (stage) stage.addEventListener("click", function () { show(k); });
    });
    prev.addEventListener("click", function () { show(active - 1); });
    next.addEventListener("click", function () { show(active + 1); });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { show(active - 1); e.preventDefault(); }
      if (e.key === "ArrowRight") { show(active + 1); e.preventDefault(); }
    });

    stack.classList.add("is-live");
    show(0);
  });
})();
