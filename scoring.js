/* Oral Exam - scoring engine (no dependencies, works in browser and Node) */
(function (root) {
  'use strict';

  // Turn free text into comparable words: lower case, punctuation removed.
  function normalizeWords(text) {
    if (!text) return [];
    return String(text)
      .replace(/[\u2018\u2019\u02BC]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, ' ')
      .replace(/[^A-Za-z0-9'\s]/g, ' ')
      .toLowerCase()
      .split(/\s+/)
      .map(function (w) { return w.replace(/^'+|'+$/g, ''); })
      .filter(Boolean);
  }

  // Longest common subsequence alignment. Returns which reference words were read.
  function align(ref, hyp) {
    var n = ref.length, m = hyp.length;
    var i, j;
    var w = m + 1;
    var dp = new Int32Array((n + 1) * w);
    for (i = 1; i <= n; i++) {
      for (j = 1; j <= m; j++) {
        if (ref[i - 1] === hyp[j - 1]) dp[i * w + j] = dp[(i - 1) * w + (j - 1)] + 1;
        else {
          var up = dp[(i - 1) * w + j];
          var left = dp[i * w + (j - 1)];
          dp[i * w + j] = up >= left ? up : left;
        }
      }
    }
    var matched = dp[n * w + m];
    var refMatched = new Array(n).fill(false);
    var hypMatched = new Array(m).fill(false);
    i = n; j = m;
    while (i > 0 && j > 0) {
      if (ref[i - 1] === hyp[j - 1]) {
        refMatched[i - 1] = true;
        hypMatched[j - 1] = true;
        i--; j--;
      } else if (dp[(i - 1) * w + j] >= dp[i * w + (j - 1)]) {
        i--;
      } else {
        j--;
      }
    }
    return { matched: matched, refMatched: refMatched, hypMatched: hypMatched };
  }

  // Mark = 10 x (words read correctly / words in the text), rounded to the nearest half point.
  function markFrom(correct, total) {
    if (!total) return 0;
    var raw = (correct / total) * 10;
    return Math.max(0, Math.min(10, Math.round(raw * 2) / 2));
  }

  // Reference words in the order they appear, plus the original spelling of each
  // (kept so the teacher sees the text as written, with punctuation and capitals).
  function referenceTokens(text) {
    var ref = [], display = [];
    String(text || '').trim().split(/\s+/).forEach(function (raw) {
      if (!raw) return;
      var parts = normalizeWords(raw);
      for (var k = 0; k < parts.length; k++) {
        ref.push(parts[k]);
        display.push(k === 0 ? raw : '');
      }
    });
    return { ref: ref, display: display };
  }

  function score(reference, transcript, seconds) {
    var rt = referenceTokens(reference);
    var ref = rt.ref;
    var hyp = normalizeWords(transcript);
    if (!ref.length) return { ok: false, reason: 'no-text' };
    var a = align(ref, hyp);
    var correct = a.matched;
    var missed = ref.length - correct;
    var added = hyp.length - correct;
    if (added < 0) added = 0;
    var secs = Number(seconds) > 0 ? Number(seconds) : 0;
    var wpm = secs > 0 ? Math.round(hyp.length / (secs / 60)) : 0;
    return {
      ok: true,
      refWords: ref.length,
      spokenWords: hyp.length,
      correct: correct,
      missed: missed,
      added: added,
      accuracy: correct / ref.length,
      mark: markFrom(correct, ref.length),
      wpm: wpm,
      seconds: secs,
      refTokens: rt.display,
      refMatched: a.refMatched,
      extraWords: hyp.filter(function (w, idx) { return !a.hypMatched[idx]; })
    };
  }

  var api = { normalizeWords: normalizeWords, referenceTokens: referenceTokens, align: align, score: score, markFrom: markFrom };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.OE = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
