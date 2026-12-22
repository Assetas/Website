// Loads the site's two trackers, Google Analytics 4 and the LinkedIn Insight Tag, and asks first where consent is
// required (/privacy, section 4: change them together). base.njk loads this only on builds that have tracker IDs
// (production), with the IDs in data-ga and data-linkedin. Add any new tracker here, never straight into a page.
// - Europe and Quebec, judged by the device's time zone (a static site can't geolocate): nothing loads until Accept.
//   Quebec has no zone of its own: most of it reports Toronto's, the Magdalen Islands Halifax's, and the Lower North
//   Shore Blanc-Sablon's, so Ontario, Nova Scotia, and PEI are asked too. A browser that reports no time zone is asked
//   as well. Elsewhere both load at once.
// - Global Privacy Control: the LinkedIn tag never loads.
// - "Cookie choices" in the footer reopens the banner anywhere. Declining after the trackers ran clears their
//   first-party cookies and reloads the page without them.
// The choice is kept in localStorage under "assetas-consent" ("granted" or "denied").
(() => {
  const { ga, linkedin } = document.currentScript.dataset;
  const banner = document.getElementById("consent");
  const KEY = "assetas-consent";
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const europe = /^(Europe\/|Atlantic\/(Azores|Canary|Faroe|Madeira|Reykjavik)|Arctic\/|Asia\/(Famagusta|Nicosia)|Africa\/Ceuta)/;
  const quebec = /^(America\/(Toronto|Montreal|Halifax|Blanc-Sablon)|Canada\/(Eastern|Atlantic))$/;
  const askFirst = !zone || europe.test(zone) || quebec.test(zone);

  let choice = null;
  try { choice = localStorage.getItem(KEY); } catch { /* storage blocked: ask again next page */ }
  let loaded = false;

  function script(src) {
    const el = document.createElement("script");
    el.async = true;
    el.src = src;
    document.head.append(el);
  }

  function load() {
    if (loaded) return;
    loaded = true;
    if (ga) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", ga);
      script(`https://www.googletagmanager.com/gtag/js?id=${ga}`);
    }
    if (linkedin && !navigator.globalPrivacyControl) {
      window._linkedin_data_partner_ids = [linkedin];
      window.lintrk = function lintrk(a, b) { window.lintrk.q.push([a, b]); };
      window.lintrk.q = [];
      script("https://snap.licdn.com/li.lms-analytics/insight.min.js");
    }
  }

  // Expire the trackers' own cookies, on this host and on the parent domain they're usually set on.
  function clearCookies() {
    const domains = ["", `; domain=${location.hostname}`, `; domain=.${location.hostname.replace(/^www\./, "")}`];
    for (const name of document.cookie.split(";").map((c) => c.split("=")[0].trim())) {
      if (!/^(_ga|_gid|_gcl|li_)/.test(name)) continue;
      for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
    }
  }

  if (choice === "granted" || (choice !== "denied" && !askFirst)) load();
  if (!banner) return;
  if (!choice && askFirst) banner.hidden = false;

  banner.addEventListener("click", (event) => {
    const button = event.target.closest("[data-consent]");
    if (!button) return;
    choice = button.dataset.consent;
    try { localStorage.setItem(KEY, choice); } catch { /* storage blocked: holds for this page only */ }
    banner.hidden = true;
    if (choice === "granted") load();
    else if (loaded) { clearCookies(); location.reload(); }
  });

  for (const open of document.querySelectorAll("[data-consent-open]")) {
    open.closest("li").hidden = false;
    open.addEventListener("click", () => {
      banner.hidden = false;
      banner.querySelector("[data-consent]").focus();
    });
  }
})();
