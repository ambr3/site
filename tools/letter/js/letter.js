/*
 * Letter style guess — local counts only. Not proof of who wrote the text.
 * Makes no network requests and stores nothing.
 */
(function (root) {
  "use strict";

  var PHRASES = [
    { id: "finds-you", label: "Stock opening", weight: 14, re: /i hope this (?:e-?mail|letter|message|note) finds you well/i },
    { id: "reach-out", label: "Stock opening", weight: 10, re: /i wanted to reach out/i },
    { id: "hesitate", label: "Stock close", weight: 12, re: /(?:do not|don't) hesitate to (?:reach out|contact|let me know)/i },
    { id: "rest-assured", label: "Stock reassurance", weight: 10, re: /rest assured/i },
    { id: "important-note", label: "Stock aside", weight: 10, re: /it(?:'| i)?s (?:important|worth) (?:to note|noting)/i },
    { id: "in-conclusion", label: "Stock ending", weight: 10, re: /\b(?:in conclusion|to summari[sz]e|in summary)\b/i },
    { id: "fast-paced", label: "Stock scene-setting", weight: 12, re: /in today'?s (?:fast-paced|digital|ever-changing|rapidly)/i },
    { id: "vital-role", label: "Stock claim", weight: 10, re: /plays a (?:vital|crucial|pivotal|key) role/i },
    { id: "testament", label: "Stock claim", weight: 8, re: /\ba testament to\b/i },
    { id: "navigate", label: "Stock claim", weight: 8, re: /navigate the complexities/i },
    { id: "as-an-ai", label: "Model self-label", weight: 22, re: /as an ai\b|as a language model/i },
    { id: "moreover", label: "Stacked link word", weight: 6, re: /\bmoreover\b/i },
    { id: "furthermore", label: "Stacked link word", weight: 6, re: /\bfurthermore\b/i },
    { id: "additionally", label: "Stacked link word", weight: 5, re: /\badditionally\b/i },
    { id: "delve", label: "Stock verb", weight: 8, re: /\bdelve(?:s|d)?\b/i },
    { id: "tapestry", label: "Stock image", weight: 8, re: /\btapestry\b/i },
    { id: "leverage", label: "Stock verb", weight: 5, re: /\bleverage\b/i },
    { id: "seamless", label: "Stock adjective", weight: 6, re: /\bseamless(?:ly)?\b/i },
    { id: "comprehensive", label: "Stock adjective", weight: 4, re: /\bcomprehensive\b/i },
    { id: "foster", label: "Stock verb", weight: 4, re: /\bfoster(?:s|ing)?\b/i },
    { id: "first-foremost", label: "Stock list", weight: 8, re: /first and foremost/i }
  ];

  var LINK_WORDS = /\b(?:moreover|furthermore|additionally|however|therefore|consequently|ultimately|overall)\b/gi;

  var SAMPLE = [
    "I hope this letter finds you well. I wanted to reach out to express my sincere gratitude for your continued support.",
    "In today's fast-paced world, it is important to note that clear communication plays a vital role in fostering trust.",
    "Moreover, I would like to highlight several key points. Furthermore, a comprehensive plan will deliver a seamless experience.",
    "Please do not hesitate to reach out if you require any additional information.",
    "In conclusion, rest assured that your concerns will be addressed promptly."
  ].join(" ");

  function wordsOf(text) {
    return String(text || "").toLowerCase().match(/[a-z0-9']+/g) || [];
  }

  function sentencesOf(text) {
    return String(text || "")
      .replace(/\s+/g, " ")
      .trim()
      .split(/(?<=[.!?])\s+/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  function sentenceLengths(sentences) {
    return sentences.map(function (s) { return wordsOf(s).length; }).filter(function (n) { return n > 0; });
  }

  function variation(lengths) {
    if (lengths.length < 2) return { cv: 1, mean: lengths[0] || 0 };
    var sum = 0;
    var i;
    for (i = 0; i < lengths.length; i++) sum += lengths[i];
    var mean = sum / lengths.length;
    var sq = 0;
    for (i = 0; i < lengths.length; i++) {
      var d = lengths[i] - mean;
      sq += d * d;
    }
    var sd = Math.sqrt(sq / lengths.length);
    return { cv: mean ? sd / mean : 0, mean: mean };
  }

  function snippetAround(text, index, length) {
    var start = Math.max(0, index - 24);
    var end = Math.min(text.length, index + length + 24);
    var bit = text.slice(start, end).replace(/\s+/g, " ").trim();
    if (start > 0) bit = "…" + bit;
    if (end < text.length) bit += "…";
    return bit;
  }

  function clamp(n) {
    if (n < 0) return 0;
    if (n > 100) return 100;
    return Math.round(n);
  }

  function bandFor(percent) {
    if (percent >= 65) return "danger";
    if (percent >= 35) return "warn";
    return "ok";
  }

  function analyse(raw) {
    var text = String(raw || "").replace(/\u0000/g, "");
    var words = wordsOf(text);
    if (words.length < 40) {
      return {
        percent: null,
        band: "ok",
        summary: words.length
          ? "Too short to guess. Paste a longer letter. This is still not proof either way."
          : "Paste a letter to see a style guess. A percentage is not a yes or no.",
        hits: [],
        wordCount: words.length,
        sentenceCount: 0
      };
    }

    var hits = [];
    var phraseScore = 0;
    var seen = {};
    PHRASES.forEach(function (phrase) {
      var match = phrase.re.exec(text);
      if (!match || seen[phrase.id]) return;
      seen[phrase.id] = true;
      phraseScore += phrase.weight;
      hits.push({
        id: phrase.id,
        severity: phrase.weight >= 12 ? "danger" : "warn",
        label: phrase.label,
        explain: "This line shows up a lot in generated letters. People use it too.",
        snippet: snippetAround(text, match.index, match[0].length)
      });
    });

    var sentences = sentencesOf(text);
    var lengths = sentenceLengths(sentences);
    var spread = variation(lengths);
    if (lengths.length >= 5 && spread.cv < 0.32) {
      hits.push({
        id: "even-sentences",
        severity: "warn",
        label: "Very even sentences",
        explain: "The sentences are close in length. Generated letters often do that. Uneven letters often do not.",
        snippet: lengths.length + " sentences, length variation " + spread.cv.toFixed(2)
      });
    }

    var links = text.match(LINK_WORDS) || [];
    if (links.length >= 3) {
      hits.push({
        id: "link-words",
        severity: "warn",
        label: "Stacked link words",
        explain: "Moreover, furthermore, therefore and similar words are piled up.",
        snippet: links.slice(0, 6).join(", ")
      });
    }

    var score = 6;
    score += Math.min(48, phraseScore);
    if (lengths.length >= 5 && spread.cv < 0.28) score += 16;
    else if (lengths.length >= 5 && spread.cv < 0.4) score += 8;
    else if (lengths.length >= 4 && spread.cv > 0.7) score -= 14;
    if (links.length >= 4) score += 12;
    else if (links.length >= 2) score += 6;

    var percent = clamp(score);
    var summary;
    if (percent >= 65) {
      summary = "Reads more like typical generated writing. Still a guess. A person can write like this.";
    } else if (percent >= 35) {
      summary = "Mixed. Some stock lines, not enough to call it. A percentage is not a verdict.";
    } else {
      summary = "Reads less like typical generated writing. A model can still write like this.";
    }

    return {
      percent: percent,
      band: bandFor(percent),
      summary: summary,
      hits: hits,
      wordCount: words.length,
      sentenceCount: lengths.length
    };
  }

  root.LetterGuess = {
    MAX_INPUT: 40000,
    SAMPLE: SAMPLE,
    analyse: analyse
  };
})(typeof window !== "undefined" ? window : globalThis);
