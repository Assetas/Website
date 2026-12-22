/* Register filter (the Resources registers, `registerFilter: true`): a bar fixed to the foot of the screen with a
   text field that hides the .register rows without that text, and a link back to the page's contents. It shows from
   the first register group until the closing band, and stays while the field is in use. While filtering, groups with a match open and the rest hide;
   clearing the field puts the groups back as they were. On phones the groups start closed (the pipeline register
   is about half as long that way), except one the address points into. The bar is built here, so without JS the
   page is unchanged, and .no-pdf keeps it out of the printed PDF. */
(function () {
  var groups = [].slice.call(document.querySelectorAll(".register > details"));
  var registers = document.querySelectorAll(".register");
  if (!groups.length) return;

  if (window.matchMedia("(max-width: 47.99rem)").matches) {
    var id = decodeURIComponent(location.hash.slice(1));
    var target = id && document.getElementById(id);
    groups.forEach(function (d) { if (!(target && d.contains(target))) d.open = false; });
  }

  var rows = [].slice.call(document.querySelectorAll(".register tbody tr"));
  var bar = document.createElement("div");
  bar.className = "register-filter no-pdf";
  bar.hidden = true;
  bar.innerHTML = '<label for="register-filter" class="visually-hidden">Filter register rows</label>' +
    '<input id="register-filter" type="search" placeholder="Filter rows" autocomplete="off">' +
    '<p role="status"></p>' +
    (document.querySelector(".toc") ? '<a href="#contents">Contents</a>' : "");
  document.querySelector("main").appendChild(bar);
  var toc = document.querySelector(".toc");
  if (toc && !document.getElementById("contents")) toc.id = "contents";

  var input = bar.querySelector("input"), status = bar.querySelector("p"), wasOpen = null;
  input.addEventListener("input", function () {
    var term = input.value.trim().toLowerCase(), found = 0;
    if (term && !wasOpen) wasOpen = groups.map(function (d) { return d.open; });
    rows.forEach(function (row) {
      row.hidden = !!term && row.textContent.toLowerCase().indexOf(term) < 0;
      if (!row.hidden) found++;
    });
    groups.forEach(function (d, i) {
      var match = !!d.querySelector("tbody tr:not([hidden])");
      d.hidden = !!term && !match;
      if (term) d.open = match;
      else if (wasOpen) d.open = wasOpen[i];
    });
    if (!term) wasOpen = null;
    status.textContent = term ? found + " of " + rows.length + " rows" : "";
    var top = term && groups.filter(function (d) { return !d.hidden; })[0];
    if (top) top.scrollIntoView();  // the hidden rows move the page: keep the first match in view
  });

  var ticking = false;
  function place() {
    ticking = false;
    var first = registers[0].getBoundingClientRect(), end = document.querySelector(".cta-band");
    bar.hidden = !(input.value || document.activeElement === input) && !(first.top < window.innerHeight * 0.6 && (!end || end.getBoundingClientRect().top > window.innerHeight));
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(place); } }, { passive: true });
  place();
})();
