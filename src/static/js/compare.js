/* Feature comparison (/pricing, partials/pricing-compare.html). Loaded only on pages with `compare: true`.
   Markup: .plan-table holding .plan-table-head (a .plan-table-corner and one .plan-table-tier per tier, with
   data-tier-index 1, 2, 3) and .plan-group <details>, each with its own <table>.
   - Adds an "Expand all" / "Collapse all" button to the corner; it opens or closes every group and follows the
     groups as the reader opens them one by one.
   - Adds a tier switcher (one button per tier, aria-pressed) and the .is-switchable class. Below 48rem the CSS then
     shows one tier column at a time, the one in data-show on .plan-table (Professional to start).
   Without JS every group opens on its own, and phones see all three tier columns. */
(function () {
  var root = document.querySelector(".plan-table");
  if (!root) return;
  var corner = root.querySelector(".plan-table-corner");
  var groups = [].slice.call(root.querySelectorAll(".plan-group"));
  var tiers = [].slice.call(root.querySelectorAll(".plan-table-tier"));

  // Expand or collapse every group
  var toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "plan-expand";
  function allOpen() { return groups.every(function (g) { return g.open; }); }
  function label() { toggle.textContent = allOpen() ? "Collapse all" : "Expand all"; }
  toggle.addEventListener("click", function () {
    var open = !allOpen();
    groups.forEach(function (g) { g.open = open; });
    label();
  });
  groups.forEach(function (g) { g.addEventListener("toggle", label); });
  label();
  corner.appendChild(toggle);

  // Tier switcher for phones
  var sw = document.createElement("div");
  sw.className = "plan-switch";
  sw.setAttribute("role", "group");
  sw.setAttribute("aria-label", "Tier to show");
  var buttons = tiers.map(function (t) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = t.querySelector("b").textContent;
    b.addEventListener("click", function () { show(t.getAttribute("data-tier-index")); });
    sw.appendChild(b);
    return b;
  });
  function show(i) {
    root.setAttribute("data-show", i);
    buttons.forEach(function (b, n) { b.setAttribute("aria-pressed", String(n + 1 === +i)); });
  }
  corner.appendChild(sw);
  root.classList.add("is-switchable");
  show(Math.min(2, tiers.length));
})();
