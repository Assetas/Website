/* Prints: deals the /about hero's photo prints, and the /careers hero's problem cards, onto a table. Loaded only on pages with `prints: true`.
   Markup (about.njk): <div class="prints" data-prints> holding <ul class="prints-table"> of <li class="print"
   data-kind="team|work"> (a <figure> with its <img> and <figcaption>), then <p class="prints-actions" hidden> with
   the .prints-shuffle button and the .prints-count status (visually hidden: it tells screen readers how many prints were dealt). Prints with the hidden attribute are the ones a visitor
   without JavaScript doesn't see; an inline script right after .prints adds .is-pending, which hides the table until
   the first deal (main.css reveals it anyway after a moment, in case this script never runs).
   Each deal picks a random hand of five to seven (MIN to MAX): at least two team days, the rest work trips, the
   prints of the last hand going in only when there aren't enough new ones. The hand is laid left to right across the
   table with a little jitter, alternately high and low, each turned a few degrees and stacked in a random order; the
   positions are --x, --y, --r and --z on each print, used from 48rem (on phones the hand is a swipeable strip). The
   chosen prints move to the front of the list in that order, so reading and tab order follow the table.
   data-hand="4" on .prints (/careers) deals that many every time, of any kind, so data-kind isn't needed.
   The prints drop in one after another; "Shuffle" lifts the hand off and deals another. With reduced
   motion the hand is laid down at once. */
(function () {
  var root = document.querySelector("[data-prints]");
  var table = root && root.querySelector(".prints-table");
  if (!table) return;
  var prints = [].slice.call(table.querySelectorAll(".print"));
  var actions = root.querySelector(".prints-actions");
  var button = root.querySelector(".prints-shuffle");
  var count = root.querySelector(".prints-count");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var MIN = 5, MAX = 7, TEAM_MIN = 2;
  var HAND = +root.dataset.hand || 0;  // a fixed hand, or 0 for a random one
  var last = [];
  var busy = false;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = list[i];
      list[i] = list[j]; list[j] = t;
    }
    return list;
  }
  // Fresh prints first (shuffled), then the last hand's (shuffled), so a new deal repeats as little as it can.
  // With no kind, every print is in the pool.
  function pool(kind) {
    var all = prints.filter(function (p) { return !kind || p.dataset.kind === kind; });
    var fresh = all.filter(function (p) { return last.indexOf(p) < 0; });
    var used = all.filter(function (p) { return last.indexOf(p) >= 0; });
    return shuffle(fresh).concat(shuffle(used));
  }

  function pick() {
    if (HAND) return shuffle(pool().slice(0, HAND));
    var n = MIN + Math.floor(Math.random() * (MAX - MIN + 1));
    var team = pool("team"), work = pool("work");
    var t = Math.min(team.length, TEAM_MIN + (n >= 6 && Math.random() < 0.5 ? 1 : 0));
    return shuffle(team.slice(0, t).concat(work.slice(0, n - t)));
  }

  function place(hand) {
    var n = hand.length, span = 75;  // a print is 25% of the table's width
    var z = shuffle(hand.map(function (_, i) { return i + 1; }));
    hand.forEach(function (p, i) {
      var x = Math.min(span, Math.max(0, i * span / (n - 1) + rand(-2, 2)));
      var y = i % 2 ? rand(15, 27) : rand(0, 9);
      var r = (i % 2 ? 1 : -1) * rand(2, 7);
      p.style.setProperty("--x", x.toFixed(2) + "%");
      p.style.setProperty("--y", y.toFixed(2) + "%");
      p.style.setProperty("--r", r.toFixed(1) + "deg");
      p.style.setProperty("--z", z[i]);
      p.dataset.r = r.toFixed(1);
    });
  }

  function lay(hand, animate) {
    prints.forEach(function (p) { p.hidden = hand.indexOf(p) < 0; });
    hand.forEach(function (p) {
      var img = p.querySelector("img");
      if (img) img.loading = "eager";
      table.appendChild(p);  // left-to-right order in the list too
    });
    prints.forEach(function (p) { if (p.hidden) table.appendChild(p); });
    place(hand);
    table.classList.add("is-dealt");
    root.classList.remove("is-pending");
    table.scrollLeft = 0;
    if (count) count.textContent = hand.length + " of " + prints.length + " prints";
    if (animate && !still && table.animate) {
      hand.forEach(function (p, i) {
        var r = +p.dataset.r;
        p.animate([
          { opacity: 0, transform: "translate(" + rand(-30, 30).toFixed(0) + "px, -60px) rotate(" + (r * 2.5).toFixed(1) + "deg) scale(1.08)" },
          { opacity: 1, transform: "rotate(" + r + "deg)" }
        ], { duration: 560, delay: i * 90, easing: "cubic-bezier(0.3, 1.35, 0.5, 1)", fill: "backwards" });
      });
    }
    last = hand;
  }

  function deal(animate) {
    var hand = pick();
    if (!animate || still || !table.animate || !last.length) { lay(hand, animate); return; }
    busy = true;
    var out = last.map(function (p, i) {
      return p.animate([
        { opacity: 1, transform: "rotate(" + p.dataset.r + "deg)" },
        { opacity: 0, transform: "translateY(24px) rotate(" + p.dataset.r + "deg) scale(0.96)" }
      ], { duration: 220, delay: i * 30, easing: "ease-in", fill: "forwards" });
    });
    Promise.all(out.map(function (a) { return a.finished; })).then(function () {
      out.forEach(function (a) { a.cancel(); });
      lay(hand, true);
      busy = false;
    });
  }

  deal(true);
  if (actions) actions.hidden = false;
  if (button) button.addEventListener("click", function () { if (!busy) deal(true); });
})();
