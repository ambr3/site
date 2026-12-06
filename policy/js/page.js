/*
 * Seclusa Policy checker — local UI wiring. Makes no network requests.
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
    if (severity === "ok") return "hit hit-ok";
    return "hit";
  }

  function bandLabel(band) {
    if (band === "danger") return "High concern";
    if (band === "warn") return "Review";
    return "Looks quieter";
  }

  function scoreStrip(band, value, unit, summary) {
    var strip = node("div", bandClass(band));
    var left = node("div", "score-main");
    left.appendChild(node("span", "score-value", String(value)));
    left.appendChild(node("span", "score-unit", unit));
    var right = node("div", "score-copy");
    right.appendChild(node("strong", "score-label", bandLabel(band)));
    right.appendChild(node("p", "score-summary", summary));
    strip.appendChild(left);
    strip.appendChild(right);
    return strip;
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
      toast("Policy text truncated to " + max + " characters");
    }
    return value;
  }

  function renderPolicy() {
    var input = $("policy-input");
    var out = $("policy-result");
    if (!input || !out || !window.PrivacyPolicy) return;
    var max = window.PrivacyPolicy.MAX_INPUT || 200000;
    var result = window.PrivacyPolicy.analyse(clampInput(input, max));
    var list = node("ul", "hit-list");
    result.hits.forEach(function (hit) {
      var item = node("li", hitClass(hit.severity));
      item.appendChild(node("strong", "", hit.label));
      item.appendChild(node("p", "", hit.explain));
      item.appendChild(node("p", "snippet", hit.snippet));
      list.appendChild(item);
    });
    out.replaceChildren(
      scoreStrip(result.band, result.score, "score", result.summary),
      node("p", "meta", result.wordCount + " words · " + result.hits.length + " pattern" + (result.hits.length === 1 ? "" : "s"))
    );
    if (result.hits.length) out.appendChild(list);
    revealResult(out);
  }

  function boot() {
    var scanBtn = $("btn-policy-scan");
    if (scanBtn) scanBtn.addEventListener("click", renderPolicy);

    var sampleBtn = $("btn-policy-sample");
    if (sampleBtn) {
      sampleBtn.addEventListener("click", function () {
        var input = $("policy-input");
        if (!input || !window.PrivacyPolicy) return;
        input.value = window.PrivacyPolicy.SAMPLE || "";
        renderPolicy();
        toast("Sample policy loaded");
      });
    }

    var clearBtn = $("btn-policy-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        var input = $("policy-input");
        var out = $("policy-result");
        if (input) input.value = "";
        if (out) {
          out.hidden = true;
          out.replaceChildren();
          out.classList.remove("result-enter");
        }
      });
    }

    var file = $("policy-file");
    if (file) {
      file.addEventListener("change", function () {
        var f = file.files && file.files[0];
        if (!f || !window.PrivacyPolicy) return;
        var maxChars = window.PrivacyPolicy.MAX_INPUT || 200000;
        var maxBytes = maxChars * 4;
        var name = String(f.name || "file").replace(/[\r\n]/g, " ").slice(0, 80);
        if (typeof f.size === "number" && f.size > maxBytes) {
          toast("File is too large (limit " + maxChars + " characters)");
          file.value = "";
          return;
        }
        var reader = new FileReader();
        reader.onload = function () {
          var input = $("policy-input");
          var text = String(reader.result || "");
          if (text.length > maxChars) text = text.slice(0, maxChars);
          if (input) input.value = text;
          renderPolicy();
          toast("Loaded " + name);
        };
        reader.onerror = function () {
          toast("Could not read " + name);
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
