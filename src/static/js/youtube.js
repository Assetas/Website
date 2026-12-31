/* YouTube player on demand (/water-mission-case-study). Loaded only on pages with `youtube: true`. Markup: a
   .media--video holding <a class="video-cover" href="https://www.youtube.com/watch?v=ID&t=SECONDSs"
   data-youtube="ID" data-start="SECONDS" data-title="...">, a cover drawn in CSS.
   Nothing is requested from YouTube until the visitor presses play: then its player takes the cover's place, from the
   no-cookie address, at the start time. Until it is pressed the page sets no YouTube cookie, so it needs no consent
   prompt; the cover says where the video plays from, and /privacy, section 4, covers it (change them together). A click that opens a new tab, or a page without JS, follows the
   link to YouTube at the same second. */
(function () {
  document.querySelectorAll(".video-cover").forEach(function (cover) {
    cover.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var player = document.createElement("iframe");
      player.src = "https://www.youtube-nocookie.com/embed/" + cover.dataset.youtube + "?autoplay=1&rel=0&start=" + cover.dataset.start;
      player.title = cover.dataset.title;
      player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      player.allowFullscreen = true;
      player.referrerPolicy = "strict-origin-when-cross-origin";  // YouTube refuses to play without a referrer
      cover.replaceWith(player);
      player.focus();
    });
  });
})();
