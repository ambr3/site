/*
 * Letter check UI. The letter stays in this page. Nothing is stored or sent.
 */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  function toast(message) {
    var el = $("toast");
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(function () { el.hidden = true; }, 2400);
  }

  function node(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = String(text);
    return el;
  }

  function bandClass(band) {
    if (band === "danger") return "score-band score-danger";
    if (band === "warn") return "score-band score-warn";
    return "score-band score-ok";
  }

  function hitClass(severity) {
    if (severity === "danger") return "hit hit-danger";
    if (severity === "warn") return "hit hit-warn";
    return "hit";
  }

  function bandLabel(band, percent) {
    if (percent == null) return "Need more text";
    if (band === "danger") return "Higher guess";
    if (band === "warn") return "Mixed guess";
    return "Lower guess";
  }

  function revealResult(out) {
    out.hidden = false;
    out.classList.remove("result-enter");
    void out.offsetWidth;
    out.classList.add("result-enter");
  }

  function clampInput(input, max) {
    var value = String(input.value || "");
    if (value.length > max) {
      value = value.slice(0, max);
      input.value = value;
      toast("Letter truncated to " + max + " characters");
    }
    return value;
  }

  function renderLetter() {
    var input = $("letter-input");
    var out = $("letter-result");
    if (!input || !out || !window.LetterGuess) return;
    var max = window.LetterGuess.MAX_INPUT || 40000;
    var result = window.LetterGuess.analyse(clampInput(input, max));
    var list = node("ul", "hit-list");
    result.hits.forEach(function (hit) {
      var item = node("li", hitClass(hit.severity));
      item.appendChild(node("strong", "", hit.label));
      item.appendChild(node("p", "", hit.explain));
      if (hit.snippet) item.appendChild(node("p", "snippet", hit.snippet));
      list.appendChild(item);
    });

    var shown = result.percent == null ? "—" : String(result.percent);
    var unit = result.percent == null ? "guess" : "percent";
    var strip = node("div", bandClass(result.band));
    var left = node("div", "score-main");
    left.appendChild(node("span", "score-value", shown));
    left.appendChild(node("span", "score-unit", unit));
    var right = node("div", "score-copy");
    right.appendChild(node("strong", "score-label", bandLabel(result.band, result.percent)));
    right.appendChild(node("p", "score-summary", result.summary));
    strip.appendChild(left);
    strip.appendChild(right);

    out.replaceChildren(
      strip,
      node("p", "meta", result.wordCount + " words · not stored · not sent")
    );
    if (result.hits.length) out.appendChild(list);
    revealResult(out);
  }

  function showExpPrompt() {
    var dlg = $("exp-prompt");
    var ok = $("exp-prompt-ok");
    if (!dlg || !ok || typeof dlg.showModal !== "function") return;
    ok.addEventListener("click", function () { dlg.close(); });
    dlg.showModal();
    ok.focus();
  }

  function boot() {
    showExpPrompt();

    var scanBtn = $("btn-letter-scan");
    if (scanBtn) scanBtn.addEventListener("click", renderLetter);

    var sampleBtn = $("btn-letter-sample");
    if (sampleBtn) {
      sampleBtn.addEventListener("click", function () {
        var input = $("letter-input");
        if (!input || !window.LetterGuess) return;
        input.value = window.LetterGuess.SAMPLE || "";
        renderLetter();
        toast("Sample letter loaded");
      });
    }

    var clearBtn = $("btn-letter-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        var input = $("letter-input");
        var out = $("letter-result");
        if (input) input.value = "";
        if (out) {
          out.hidden = true;
          out.replaceChildren();
          out.classList.remove("result-enter");
        }
      });
    }

    var file = $("letter-file");
    if (file) {
      file.addEventListener("change", function () {
        var f = file.files && file.files[0];
        if (!f || !window.LetterGuess) return;
        var maxChars = window.LetterGuess.MAX_INPUT || 40000;
        var maxBytes = maxChars * 4;
        if (typeof f.size === "number" && f.size > maxBytes) {
          toast("File is too large");
          file.value = "";
          return;
        }
        var reader = new FileReader();
        reader.onload = function () {
          var input = $("letter-input");
          var text = String(reader.result || "");
          if (text.length > maxChars) text = text.slice(0, maxChars);
          if (input) input.value = text;
          renderLetter();
          toast("Loaded file");
        };
        reader.onerror = function () {
          toast("Could not read that file");
        };
        reader.readAsText(f.slice(0, maxBytes));
        file.value = "";
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
