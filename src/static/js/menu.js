// Header menu and footer effects, plus the shared behaviors every page can use (play once, loop, stat count-up).
// Desktop: the Industries, Programs, Platform and Resources panels open on hover or keyboard focus in CSS alone;
// this adds the amber bar that slides under the item or Sign in link you point at (and rests under the
// current section).
// Every width: the bar's shadow once the page scrolls (is-scrolled).
// Phones and tablets: opens and closes the drawer and its expandable sections.
// Phones: floats Book a demo in when scrolling pauses, folds long tables and spec sheets on compact pages,
// and adds small arrows above their swiping rows.
const header = document.querySelector(".site-header");
const nav = document.getElementById("site-nav");
const toggle = header && header.querySelector(".menu-toggle");

if (header && nav && toggle) {
  const desktop = window.matchMedia("(min-width: 64rem)");
  const behind = [document.querySelector("main"), document.querySelector(".site-footer")].filter(Boolean);
  const closeButton = nav.querySelector(".menu-close");

  // Drawer
  function setOpen(open, returnFocus = true) {
    header.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    document.documentElement.classList.toggle("menu-open", open);
    behind.forEach((el) => { el.inert = open; });
    if (open) closeButton.focus();
    else if (returnFocus) toggle.focus({ preventScroll: true });  // else the browser scrolls the page to the sticky bar
  }

  toggle.addEventListener("click", () => setOpen(!header.classList.contains("is-open")));
  closeButton.addEventListener("click", () => setOpen(false));
  header.querySelector(".nav-scrim").addEventListener("click", () => setOpen(false));
  desktop.addEventListener("change", () => {
    if (header.classList.contains("is-open")) setOpen(false, false);
  });

  nav.querySelectorAll(".nav-acc").forEach((button) => {
    button.addEventListener("click", () => {
      button.setAttribute("aria-expanded", String(button.getAttribute("aria-expanded") !== "true"));
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (header.classList.contains("is-open")) setOpen(false);
    else if (nav.contains(document.activeElement)) document.activeElement.blur(); // closes a panel opened by keyboard
  });

  // Amber bar under the top-level items (desktop)
  const ink = header.querySelector(".nav-ink");
  const list = nav.querySelector(".nav-list");
  const rest = list.querySelector(".is-current > .nav-top");

  function inkTo(link) {
    if (!link || !desktop.matches) {
      ink.style.opacity = "0";
      return;
    }
    const box = header.getBoundingClientRect();
    const rect = link.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(link).paddingLeft);
    const hidden = ink.style.opacity !== "1";
    if (hidden) ink.style.transition = "none"; // appear in place instead of sliding in from the last spot
    ink.style.width = `${rect.width - pad * 2}px`;
    ink.style.transform = `translateX(${rect.left - box.left + pad}px)`;
    if (hidden) {
      void ink.offsetWidth;
      ink.style.transition = "";
    }
    ink.style.opacity = "1";
  }

  list.querySelectorAll(".nav-item").forEach((item) => {
    const link = item.querySelector(".nav-top");
    item.addEventListener("mouseenter", () => inkTo(link));
    item.addEventListener("focusin", () => inkTo(link));
  });
  // Sign in takes the bar too, in place of an underline
  const signin = nav.querySelector(".nav-actions .link-signin");
  const targets = [list, signin].filter(Boolean);
  if (signin) {
    signin.addEventListener("mouseenter", () => inkTo(signin));
    signin.addEventListener("focusin", () => inkTo(signin));
  }
  targets.forEach((target) => {
    target.addEventListener("mouseleave", () => inkTo(rest));
    target.addEventListener("focusout", (event) => {
      if (!targets.some((t) => t.contains(event.relatedTarget))) inkTo(rest);
    });
  });
  window.addEventListener("resize", () => inkTo(rest));
  document.fonts.ready.then(() => inkTo(rest));
  header.classList.add("has-ink");
  inkTo(rest);

  // The bar's shadow once the page leaves the top, so it stays apart from a navy hero scrolling under it
  const markScrolled = () => header.classList.toggle("is-scrolled", window.scrollY > 0);
  window.addEventListener("scroll", markScrolled, { passive: true });
  markScrolled();
}

// Phones: Book a demo (.demo-float in main.css, where it says when it stays away) shows once the page has been still
// for half a second, and hides when it moves again. A move under 12px is a finger landing on the button, so it stays.
const demo = document.querySelector(".demo-float");

if (demo && "IntersectionObserver" in window) {
  const phone = window.matchMedia("(max-width: 47.99rem)");
  const ends = new Set();  // the closing band and the footer, while on screen
  let timer = 0;
  let restedAt = 0;

  const settle = () => {
    restedAt = window.scrollY;
    demo.classList.toggle("is-shown", phone.matches && !ends.size && restedAt > window.innerHeight * 0.6);
  };
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(settle, 500);
  };

  window.addEventListener("scroll", () => {
    if (demo.classList.contains("is-shown") && Math.abs(window.scrollY - restedAt) < 12) return;
    demo.classList.remove("is-shown");
    wait();
  }, { passive: true });
  phone.addEventListener("change", wait);

  const watchEnds = new IntersectionObserver((entries) => {
    entries.forEach((entry) => { ends[entry.isIntersecting ? "add" : "delete"](entry.target); });
    if (ends.size) demo.classList.remove("is-shown");
  });
  document.querySelectorAll(".cta-band, .site-footer").forEach((el) => watchEnds.observe(el));
}

// Phones: on a compact page (.page--compact in main.css) a table or spec sheet over a screen and a half tall shows its first rows, with a button
// for the rest. It opens by itself for a link, a keyboard stop, or a find-in-page match among the hidden rows. Tables inside a
// <details> are left alone: their group already opens and closes.
if (window.matchMedia("(max-width: 47.99rem)").matches) {
  document.querySelectorAll(".page--compact .rule-table, .page--compact .spec-sheet").forEach((table) => {
    const rows = table.querySelectorAll("tbody tr, .spec-row").length;
    if (table.closest("details") || rows < 8 || table.offsetHeight < window.innerHeight * 1.5) return;
    const more = document.createElement("button");
    more.type = "button";
    more.className = "button button--outline table-more no-pdf";
    more.textContent = table.matches(".spec-sheet") ? `Show all ${rows}` : `Show all ${rows} rows`;
    const unfold = () => {
      table.classList.remove("is-folded");
      more.remove();
    };
    const linked = () => {
      const target = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target && table.contains(target)) { unfold(); target.scrollIntoView(); }
    };
    table.classList.add("is-folded");
    table.after(more);
    more.addEventListener("click", () => {
      unfold();
      table.tabIndex = -1;
      table.focus({ preventScroll: true });
    });
    table.addEventListener("focusin", (event) => { if (event.target !== table) unfold(); });
    table.addEventListener("scroll", () => { if (table.scrollTop > 0) unfold(); });
    window.addEventListener("hashchange", linked);
    linked();
  });
}

// Phones: small arrows above each row that swipes on a compact page (the rows that set --swipe in main.css), in the card
// rails' own buttons and words. One tap moves one card; an arrow goes dim at its end of the row.
{
  const phone = window.matchMedia("(max-width: 47.99rem)");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  const addArrows = () => {
    document.querySelectorAll(".page--compact :is(ul, ol, [tabindex])").forEach((row) => {
      if (getComputedStyle(row).getPropertyValue("--swipe").trim() !== "1") return;
      const cards = row.children.length > 1 ? row.children : row.firstElementChild.children;
      if (cards.length < 2) return;
      const arrows = document.createElement("div");
      arrows.className = "swipe-arrows no-pdf";
      arrows.innerHTML = '<button class="rail-btn" type="button" aria-label="Scroll cards left"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg></button>' +
        '<button class="rail-btn" type="button" aria-label="Scroll cards right"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>';
      const [prev, next] = arrows.children;
      const update = () => {
        const max = row.scrollWidth - row.clientWidth;
        arrows.hidden = max <= 2;
        prev.disabled = row.scrollLeft <= 1;
        next.disabled = row.scrollLeft >= max - 1;
      };
      const go = (dir) => {
        const step = cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left;
        row.scrollBy({ left: dir * step, behavior: still.matches ? "auto" : "smooth" });
      };
      prev.addEventListener("click", () => go(-1));
      next.addEventListener("click", () => go(1));
      row.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update);
      const above = getComputedStyle(row).marginTop;
      if (parseFloat(above) > 0) arrows.style.marginTop = above;  // the row's own space above goes over the arrows (main.css)
      row.before(arrows);
      update();
    });
  };

  if (phone.matches) addArrows();
  else phone.addEventListener("change", addArrows, { once: true });  // a phone turned upright, or a window made narrow
}

// Footer: the telemetry trace runs and the alpha mark draws itself once, when the footer scrolls into
// view (CSS: "Footer" in main.css). Without this, or with reduced motion, it shows finished.
const footer = document.querySelector(".site-footer");

if (footer && "IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  footer.classList.add("is-armed");
  const watch = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.intersectionRatio > 0.25)) {
      footer.classList.add("is-in");
      watch.disconnect();
    }
  }, { threshold: 0.3 });
  watch.observe(footer);
}

// Open on arrival: a link to an id inside a closed <details> (the /resources registers: state tiles link to rows in
// groups that start closed) opens every <details> around it, on load and on each hash change, then scrolls to it.
function openToHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && document.getElementById(id);
  if (!target) return;
  let opened = false;
  for (let d = target.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) {
    if (!d.open) { d.open = true; opened = true; }
  }
  if (opened) target.scrollIntoView();
}
openToHash();
window.addEventListener("hashchange", openToHash);

// Play once: an element with data-play-once is held at its first frame (.is-armed) and plays when it scrolls
// into view (.is-in); its CSS decides what moves. Without this, or with reduced motion, it shows finished.
const playOnce = document.querySelectorAll("[data-play-once]");

if (playOnce.length && "IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const watch = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      watch.unobserve(entry.target);
    });
  }, { threshold: 0.35 });
  playOnce.forEach((el) => {
    el.classList.add("is-armed");
    watch.observe(el);
  });
}

// Loop: an element with data-loop runs a CSS animation that repeats, so it gets a pause button (WCAG 2.2.2: motion
// over 5 s needs one) and pauses while offscreen (.is-offscreen). Its CSS pauses on .is-paused and .is-offscreen.
// Without JS or with reduced motion there is no button and the CSS leaves it still.
const loops = document.querySelectorAll("[data-loop]");

if (loops.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  loops.forEach((el) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "survey-toggle loop-toggle";
    const label = () => {
      const paused = el.classList.contains("is-paused");
      button.innerHTML = paused ? PLAY : PAUSE;
      button.setAttribute("aria-label", paused ? "Play background animation" : "Pause background animation");
    };
    button.addEventListener("click", () => { el.classList.toggle("is-paused"); label(); });
    label();
    el.appendChild(button);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => { el.classList.toggle("is-offscreen", !entries[0].isIntersecting); }).observe(el);
    }
  });
}

// Stats: numbers count up from zero once, when they scroll into view. The final figure stays in the HTML,
// so without JS, with reduced motion, or for screen readers (they read a hidden copy) it shows as written.
// Counts plain figures of 10 or more with an optional $ or + in front and %, +, k or x after ("92%",
// "34,632", "+86", "$1,500", "25+"); anything else ("24/7", "≤ 4 hrs", "$1.8B+") is left alone, as are
// prices and any stat marked data-count="off". A stat marked data-count="decimal" also counts a figure with
// decimals, of any size ("6.5", "47.6"), keeping its places; data-count="any" counts a whole figure of any size ("3").
// data-count-ms sets how long the count runs (default 1600) and data-count-delay how long it waits first, in ms.
const stats = [...document.querySelectorAll(".stat")].filter((el) => !el.closest(".price, [data-count='off']"));

if (stats.length && "IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const pattern = /^([$+]?)(\d{1,3}(?:,\d{3})*|\d+)(%|\+|k|x)?$/;
  const counters = new Map();

  stats.forEach((el) => {
    const text = el.textContent.trim();
    if (el.children.length) return;
    const decimal = el.dataset.count === "decimal" ? text.match(/^([$+]?)(\d+\.(\d+))(%|\+|k|x)?$/) : null;
    const match = decimal ? [decimal[0], decimal[1], decimal[2], decimal[4]] : text.match(pattern);
    if (!match) return;
    const [, before, digits, after = ""] = match;
    const places = decimal ? decimal[3].length : 0;
    const value = Number(digits.replace(/,/g, ""));
    if (!places && value < 10 && el.dataset.count !== "any") return;
    const grouped = digits.includes(",");
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    const spoken = document.createElement("span");
    spoken.className = "visually-hidden";
    spoken.textContent = text;
    el.replaceChildren(shown, spoken);
    // Hold the final width while counting, so nothing beside the number shifts
    shown.style.display = "inline-block";
    shown.textContent = text;
    shown.style.minWidth = `${shown.getBoundingClientRect().width / parseFloat(getComputedStyle(shown).fontSize)}em`;
    // Whole figures round each frame; decimals keep their places
    const format = (n) => before + (places ? n.toFixed(places) : grouped ? Math.round(n).toLocaleString("en-US") : String(Math.round(n))) + after;
    shown.textContent = format(0);
    counters.set(el, { shown, value, format, ms: Number(el.dataset.countMs) || 1600, delay: Number(el.dataset.countDelay) || 0 });
  });

  const count = ({ shown, value, format, ms, delay }) => {
    const start = performance.now() + delay;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      shown.textContent = format(value * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const watch = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      watch.unobserve(entry.target);
      count(counters.get(entry.target));
    });
  }, { threshold: 0.6 });
  counters.forEach((_, el) => watch.observe(el));
}

// Campaign source: a page opened with UTM parameters saves them, with the page they landed on, for the rest of the
// tab's session (sessionStorage "assetas_utm"), so they survive the click through to /contact. The contact form copies
// them into its hidden fields (src/contact.njk). A later landing with UTMs replaces them; one without keeps them.
(() => {
  try {
    const params = new URLSearchParams(location.search);
    const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
    if (!keys.some((k) => params.get(k))) return;
    const saved = { landing_page: location.pathname };
    keys.forEach((k) => { if (params.get(k)) saved[k] = params.get(k); });
    sessionStorage.setItem("assetas_utm", JSON.stringify(saved));
  } catch (e) {} // storage blocked: the form just goes without a source
})();
