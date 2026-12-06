/*
 * Seclusa Wallpapers — tone filter and lightbox preview. No network calls beyond local images.
 */
(function () {
  "use strict";

  var cards = Array.prototype.slice.call(document.querySelectorAll(".wall-card"));
  var chips = Array.prototype.slice.call(document.querySelectorAll("[data-wall-filter]"));
  var countEl = document.getElementById("wall-count");
  var dialog = document.getElementById("wall-dialog");
  var dlgImg = document.getElementById("wall-dialog-img");
  var dlgTitle = document.getElementById("wall-dialog-title");
  var dlgSub = document.getElementById("wall-dialog-sub");
  var dlgDl = document.getElementById("wall-dialog-dl");
  var prevBtn = document.getElementById("wall-prev");
  var nextBtn = document.getElementById("wall-next");
  var closeBtn = document.getElementById("wall-close");

  var currentIndex = -1;

  function visibleCards() {
    return cards.filter(function (c) { return !c.hidden; });
  }

  function applyFilter(tone) {
    var shown = 0;
    cards.forEach(function (card) {
      var match = tone === "all" || card.getAttribute("data-tone") === tone;
      card.hidden = !match;
      if (match) shown += 1;
    });
    chips.forEach(function (chip) {
      var on = chip.getAttribute("data-wall-filter") === tone;
      chip.classList.toggle("active", on);
      chip.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (countEl) {
      countEl.textContent = shown + " wallpaper" + (shown === 1 ? "" : "s");
    }
  }

  function showAt(index) {
    var list = visibleCards();
    if (!list.length || !dialog || !dlgImg) return;
    currentIndex = ((index % list.length) + list.length) % list.length;
    var card = list[currentIndex];
    var link = card.querySelector("[data-wall-open]");
    var dl = card.querySelector(".wall-dl");
    if (!link) return;
    var href = link.getAttribute("href");
    var title = link.getAttribute("data-title") || "";
    var toneLabel = link.getAttribute("data-tone-label") || "";
    dlgImg.src = href;
    dlgImg.alt = title + " phone wallpaper";
    if (dlgTitle) dlgTitle.textContent = title;
    if (dlgSub) dlgSub.textContent = toneLabel + " · 1440×3120 JPEG";
    if (dlgDl) {
      dlgDl.setAttribute("href", href);
      dlgDl.setAttribute("download", (dl && dl.getAttribute("download")) || "");
    }
    if (!dialog.open && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      applyFilter(chip.getAttribute("data-wall-filter") || "all");
    });
  });

  if (dialog && typeof dialog.showModal === "function") {
    cards.forEach(function (card) {
      var link = card.querySelector("[data-wall-open]");
      if (!link) return;
      link.addEventListener("click", function (ev) {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
        ev.preventDefault();
        var list = visibleCards();
        var idx = list.indexOf(card);
        showAt(idx >= 0 ? idx : 0);
      });
    });

    if (prevBtn) prevBtn.addEventListener("click", function () { showAt(currentIndex - 1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { showAt(currentIndex + 1); });
    if (closeBtn) closeBtn.addEventListener("click", function () { dialog.close(); });

    dialog.addEventListener("click", function (ev) {
      if (ev.target === dialog) dialog.close();
    });

    dialog.addEventListener("close", function () {
      if (dlgImg) dlgImg.removeAttribute("src");
    });

    dialog.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        showAt(currentIndex - 1);
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        showAt(currentIndex + 1);
      }
    });
  }
})();
