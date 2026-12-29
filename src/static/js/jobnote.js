/* Job note: the fill-in note to careers@assetas.com on /careers. Loaded only on pages with `jobnote: true`.
   Markup (careers.njk): <form data-job-note action="mailto:..."> holding the fields #note-name, #note-skill,
   #note-problem and #note-proof, a [data-note-copy] button (hidden until this script runs) and a .job-note-status line.
   Links with data-problem (the problem cards above it) jump to the note; this script puts their problem in it, unless the
   visitor has written their own, and moves focus to the first empty field.
   On submit the note is written out as sentences and opened in the visitor's email app through the form's own mailto:
   address. "Copy the note" is for a browser with no email app. Nothing is stored or sent by the site. */
(function () {
  var form = document.querySelector("[data-job-note]");
  if (!form) return;
  var field = function (id) { return form.querySelector("#note-" + id); };
  var name = field("name"), skill = field("skill"), problem = field("problem"), proof = field("proof");
  var copy = form.querySelector("[data-note-copy]");
  var status = form.querySelector(".job-note-status");
  var picked = "";  // the last problem a card put in the note

  function value(el) { return el.value.trim(); }
  function sentence(text) { return /[.!?]$/.test(text) ? text : text + "."; }

  function note() {
    var lines = [
      "Hi Assetas, I'm " + sentence(value(name)),
      "I know my way around " + sentence(value(skill)),
      "I'd like to work on this problem: " + sentence(value(problem))
    ];
    if (value(proof)) lines.push("Something I've built, fixed, or filed: " + sentence(value(proof)));
    return lines.join("\r\n\r\n");
  }

  document.querySelectorAll("[data-problem]").forEach(function (link) {
    link.addEventListener("click", function () {
      if (!value(problem) || value(problem) === picked) {
        picked = link.dataset.problem;
        problem.value = picked;
      }
      var next = [name, skill, problem].filter(function (el) { return !value(el); })[0] || proof;
      // The link's own jump does the scrolling, and clears the focus, so this waits for it.
      setTimeout(function () { next.focus({ preventScroll: true }); }, 50);
    });
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    location.href = form.getAttribute("action") + "&body=" + encodeURIComponent(note());
    status.textContent = "Your email app should open with the note. If it doesn't, copy the note and send it to careers@assetas.com.";
  });

  if (copy && navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener("click", function () {
      if (!form.reportValidity()) return;
      navigator.clipboard.writeText(note()).then(function () {
        status.textContent = "Copied. Paste it into an email to careers@assetas.com.";
      }, function () {
        status.textContent = "The browser blocked the copy. Write to careers@assetas.com directly.";
      });
    });
  }
})();
