/* Capability comparison (/pricing, partials/pricing-compare.html): marks the group in view in the side menu
   with aria-current="true", so the menu shows where the reader is. Loaded only on pages with `compare: true`.
   Markup: .compare-nav links whose href is "#<id>" of a .compare-group. Without JS the menu still jumps to each
   group; nothing is marked. */
(function () {
  var links = [].slice.call(document.querySelectorAll(".compare-nav a[href^='#']"));
  if (!links.length || !("IntersectionObserver" in window)) return;
  var byId = {};
  links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
  var groups = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); }).filter(Boolean);
  var visible = {};

  function mark() {
    var current = null;
    for (var i = 0; i < groups.length; i++) { if (visible[groups[i].id]) { current = groups[i].id; break; } }
    if (!current) return;  // between groups: keep the last mark
    links.forEach(function (a) {
      if (a === byId[current]) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }

  // A group counts as in view while it crosses a band just under the sticky header.
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
    mark();
  }, { rootMargin: "-25% 0px -60% 0px" });
  groups.forEach(function (g) { io.observe(g); });
})();
