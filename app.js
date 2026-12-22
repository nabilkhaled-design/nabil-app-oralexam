/* Oral Exam app - one screen at a time, phone first, no backend. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'oralexam.v1';
  var LIMIT = 60; // seconds a pupil may read
  var DEMO = /[?&]demo=1/.test(location.search);

  /* ---------- storage ---------- */
  var db = { classes: [], currentId: null };
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && Array.isArray(p.classes)) { db = p; return; }
      }
    } catch (e) {}
    db = { classes: [], currentId: null };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {}
  }
  function cur() {
    for (var i = 0; i < db.classes.length; i++) if (db.classes[i].id === db.currentId) return db.classes[i];
    return null;
  }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ---------- navigation ---------- */
  function go(name) {
    var all = document.querySelectorAll('.screen');
    for (var i = 0; i < all.length; i++) all[i].classList.toggle('active', all[i].id === 's-' + name);
    window.scrollTo(0, 0);
    if (name === 'home') renderHome();
    if (name === 'roster') renderRoster();
    if (name === 'results') renderResults();
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-go]');
    if (!t) return;
    var dest = t.getAttribute('data-go');
    if (dest === 'setup') openSetup(true);
    else go(dest);
  });

  /* ---------- home ---------- */
  function renderHome() {
    var box = $('classList');
    box.innerHTML = '';
    if (!db.classes.length) {
      box.innerHTML = '<div class="card"><h3>No class yet</h3><p class="meta">Tap New class, paste your pupil list, then paste the text they will read.</p></div>';
      return;
    }
    db.classes.forEach(function (c) {
      var marked = countMarked(c);
      var el = document.createElement('div');
      el.className = 'card tap';
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.innerHTML = '<h3></h3><p class="meta"></p>';
      el.querySelector('h3').textContent = c.name;
      el.querySelector('.meta').textContent = c.pupils.length + ' pupils - ' + marked + ' marked - text: ' + wordCount(c.text) + ' words';
      el.addEventListener('click', function () { db.currentId = c.id; save(); go('roster'); });
      box.appendChild(el);
    });
  }
  function countMarked(c) { var n = 0; c.pupils.forEach(function (p) { if (c.results[p.id]) n++; }); return n; }
  function wordCount(t) { return t ? t.trim().split(/\s+/).filter(Boolean).length : 0; }

  /* ---------- setup ---------- */
  var draft = { id: null, name: '', pupils: [], text: '' };
  function openSetup(fresh) {
    var c = fresh ? null : cur();
    draft = c
      ? { id: c.id, name: c.name, pupils: c.pupils.map(function (p) { return p.name; }), text: c.text || '' }
      : { id: null, name: '', pupils: [], text: '' };
    $('setupTitle').textContent = c ? 'Edit class' : 'New class';
    $('inClass').value = draft.name;
    $('inPupils').value = draft.pupils.join('\n');
    $('inText').value = draft.text;
    updateCounts();
    go('setup');
  }
  function parsePupils(raw) {
    return raw.split(/\r?\n/)
      .map(function (s) { return s.replace(/^\s*\d+\s*[.)\-:]?\s*/, '').replace(/\s+/g, ' ').trim(); })
      .filter(Boolean);
  }
  function updateCounts() {
    var n = parsePupils($('inPupils').value).length;
    $('pupilCount').textContent = n + (n === 1 ? ' pupil' : ' pupils');
    var w = wordCount($('inText').value);
    $('textInfo').textContent = w + (w === 1 ? ' word' : ' words') + (w ? ' - about ' + Math.round(w / 2) + ' seconds at a normal reading speed' : '');
  }
  $('inPupils').addEventListener('input', updateCounts);
  $('inText').addEventListener('input', updateCounts);

  $('btnNewClass').addEventListener('click', function () { openSetup(true); });
  $('btnEditClass').addEventListener('click', function () { openSetup(false); });
  $('btnSetupNext').addEventListener('click', function () {
    var name = $('inClass').value.trim();
    var pupils = parsePupils($('inPupils').value);
    if (!name) { $('inClass').focus(); $('inClass').placeholder = 'Write the class name here'; return; }
    if (!pupils.length) { $('inPupils').focus(); $('pupilCount').textContent = 'Add at least one pupil name'; return; }
    draft.name = name;
    draft.pupils = pupils;
    go('text');
  });
  $('btnSaveClass').addEventListener('click', function () {
    var text = $('inText').value.trim();
    if (wordCount(text) < 10) { $('inText').focus(); $('textInfo').textContent = 'Paste the text the class will read (at least 10 words)'; return; }
    draft.text = text;
    var c = draft.id ? cur() : null;
    if (c) {
      c.name = draft.name;
      c.text = draft.text;
      var keep = {};
      c.pupils.forEach(function (p) { keep[p.name] = p; });
      c.pupils = draft.pupils.map(function (name) {
        return keep[name] || { id: uid('p'), name: name };
      });
      var ids = {}; c.pupils.forEach(function (p) { ids[p.id] = 1; });
      Object.keys(c.results).forEach(function (pid) { if (!ids[pid]) delete c.results[pid]; });
    } else {
      c = {
        id: uid('c'), name: draft.name, text: draft.text, createdAt: new Date().toISOString(),
        pupils: draft.pupils.map(function (n) { return { id: uid('p'), name: n }; }),
        results: {}
      };
      db.classes.push(c);
    }
    db.currentId = c.id;
    save();
    go('roster');
  });

  /* ---------- roster ---------- */
  function renderRoster() {
    var c = cur();
    if (!c) { go('home'); return; }
    $('rosterTitle').textContent = c.name;
    var marked = countMarked(c);
    $('rosterProgress').textContent = marked + ' of ' + c.pupils.length + ' pupils marked';
    $('btnNextPupil').textContent = marked >= c.pupils.length && c.pupils.length ? 'Record another pupil' : 'Start with the next pupil';
    var list = $('pupilList');
    list.innerHTML = '';
    c.pupils.forEach(function (p, i) {
      var r = c.results[p.id];
      var row = document.createElement('div');
      row.className = 'row';
      row.setAttribute('role', 'button');
      row.tabIndex = 0;
      var nm = document.createElement('div'); nm.className = 'nm' + (isArabic(p.name) ? ' rtl' : ''); nm.textContent = p.name;
      var n = document.createElement('div'); n.className = 'n'; n.textContent = (i + 1) + '.';
      var mk = document.createElement('div'); mk.className = 'mk' + (r ? '' : ' none'); mk.textContent = r ? fmt(r.mark) : 'not yet';
      row.appendChild(n); row.appendChild(nm); row.appendChild(mk);
      row.addEventListener('click', function () { openRecord(p.id); });
      list.appendChild(row);
    });
  }
  function isArabic(s) { return /[\u0600-\u06FF]/.test(s); }
  function fmt(n) { return (Math.round(n * 10) / 10).toString(); }
  $('btnNextPupil').addEventListener('click', function () {
    var c = cur(); if (!c) return;
    var next = null;
    for (var i = 0; i < c.pupils.length; i++) if (!c.results[c.pupils[i].id]) { next = c.pupils[i]; break; }
    openRecord((next || c.pupils[0]).id);
  });
  $('btnResults').addEventListener('click', function () { go('results'); });

  /* ---------- record ---------- */
  var rec = null, pending = null, activePupil = null, lastSaved = null;

  function openRecord(pupilId) {
    var c = cur(); if (!c) return;
    var p = null;
    c.pupils.forEach(function (x) { if (x.id === pupilId) p = x; });
    if (!p) return;
    activePupil = p;
    $('recName').textContent = p.name;
    $('recText').textContent = c.text;
    $('recTimer').textContent = String(LIMIT);
    $('recTimer').classList.remove('low');
    var tl0 = document.querySelector('.tlabel'); if (tl0) tl0.style.display = '';
    $('recLive').textContent = '';
    $('recNotice').hidden = true;
    var saved = $('recSaved');
    if (lastSaved) {
      saved.textContent = '';
      saved.append('Saved ' + lastSaved.mark + ' / 10 - ');
      var b = document.createElement('bdi'); b.textContent = lastSaved.name; saved.append(b);
      saved.hidden = false;
    }
    else saved.hidden = true;
    $('manualBox').hidden = true;
    $('inManual').value = '';
    var mic = $('btnMic');
    mic.disabled = false; mic.classList.remove('on'); mic.textContent = 'Tap to record';
    $('recHint').textContent = 'The pupil reads the text below. Tap stop when they finish.';
    rec = null;
    go('record');
  }

  function nowMs() { return Date.now(); }
  function elapsedSec() { return rec ? Math.round((nowMs() - rec.startedAt) / 1000) : 0; }

  $('btnMic').addEventListener('click', function () {
    if (rec && rec.active) stopRecord();
    else startRecord();
  });

  function startRecord() {
    rec = { final: '', interim: '', startedAt: nowMs(), active: true, userStopped: false, sr: null, timer: null, error: null, finished: false, seconds: 0 };
    var mic = $('btnMic');
    mic.classList.add('on'); mic.textContent = 'Tap to stop';
    $('recHint').textContent = 'Listening... the pupil reads now.';
    $('recLive').textContent = '';
    $('recNotice').hidden = true;

    if (DEMO) { demoRead(); return; }

    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { unavailable('unsupported'); return; }

    var sr = new SR();
    rec.sr = sr;
    sr.lang = 'en-US';
    sr.continuous = true;
    sr.interimResults = true;
    sr.maxAlternatives = 1;
    sr.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var r = e.results[i];
        if (r.isFinal) rec.final = (rec.final + ' ' + r[0].transcript).trim();
        else interim += ' ' + r[0].transcript;
      }
      rec.interim = interim.trim();
      $('recLive').textContent = (rec.final + ' ' + rec.interim).trim();
    };
    sr.onerror = function (e) { rec.error = e.error || 'error'; };
    sr.onend = function () {
      if (!rec || rec.finished) return;
      if (rec.active && !rec.userStopped && elapsedSec() < LIMIT - 2) {
        try { sr.start(); return; } catch (err) { /* fall through */ }
      }
      if (rec.userStopped) finishRecord();
      else stopRecord();
    };
    try { sr.start(); } catch (err) { unavailable('start-failed'); return; }
    rec.timer = setInterval(tick, 250);
  }

  function tick() {
    if (!rec || !rec.active) return;
    var left = LIMIT - elapsedSec();
    var t = $('recTimer');
    t.textContent = String(Math.max(0, left));
    t.classList.toggle('low', left <= 10);
    if (left <= 0) stopRecord();
  }

  function stopRecord() {
    if (!rec || !rec.active) return;
    rec.active = false;
    rec.userStopped = true;
    rec.seconds = rec.demoSeconds || Math.max(1, elapsedSec());
    if (rec.timer) { clearInterval(rec.timer); rec.timer = null; }
    var mic = $('btnMic');
    mic.classList.remove('on'); mic.disabled = true; mic.textContent = 'Working...';
    $('recHint').textContent = 'Reading the result...';
    try { if (rec.sr) rec.sr.stop(); } catch (e) {}
    setTimeout(finishRecord, 700);
  }

  function finishRecord() {
    if (!rec || rec.finished) return;
    rec.finished = true;
    if (rec.timer) { clearInterval(rec.timer); rec.timer = null; }
    var bad = rec.error === 'not-allowed' || rec.error === 'service-not-allowed' ||
              rec.error === 'audio-capture' || rec.error === 'unsupported' || rec.error === 'start-failed';
    if (bad) { unavailable(rec.error); return; }
    var transcript = (rec.final + ' ' + rec.interim).replace(/\s+/g, ' ').trim();
    var seconds = rec.seconds || Math.max(1, elapsedSec());
    showResult(transcript, seconds);
  }

  function unavailable(code) {
    if (rec) { rec.active = false; if (rec.timer) { clearInterval(rec.timer); rec.timer = null; } }
    var mic = $('btnMic');
    mic.disabled = true; mic.classList.remove('on'); mic.textContent = 'Recording unavailable';
    var msg = 'Speech recognition is not working in this browser right now.';
    if (code === 'not-allowed' || code === 'service-not-allowed') msg = 'The browser blocked the microphone. Allow the microphone for this site, or type the mark below.';
    else if (code === 'audio-capture') msg = 'No microphone was found. Type the mark below.';
    $('recNotice').textContent = msg + ' You can type the mark for this pupil instead.';
    $('recNotice').hidden = false;
    $('recHint').textContent = 'Type the mark, then save.';
    $('recTimer').textContent = '';
    var tl = document.querySelector('.tlabel'); if (tl) tl.style.display = 'none';
    $('manualBox').hidden = false;
    $('inManual').focus();
  }

  function saveManual(value) {
    var c = cur(); if (!c || !activePupil) return;
    var m = parseMark(value);
    if (m === null) { $('inManual').focus(); $('recHint').textContent = 'Write a mark from 0 to 10.'; return; }
    c.results[activePupil.id] = { mark: m, auto: null, edited: true, manual: true, at: new Date().toISOString() };
    lastSaved = { name: activePupil.name, mark: fmt(m) };
    save();
    afterSave();
  }
  $('btnSaveManual').addEventListener('click', function () { saveManual($('inManual').value); });
  function parseMark(v) {
    var s = String(v).replace(',', '.').trim();
    if (!s) return null;
    var n = Number(s);
    if (!isFinite(n) || n < 0 || n > 10) return null;
    return Math.round(n * 10) / 10;
  }

  /* ---------- demo read (testing only, ?demo=1) ---------- */
  function demoRead() {
    var c = cur();
    var words = (c.text || '').split(/\s+/);
    var dropEvery = 6 + (activePupil ? c.pupils.indexOf(activePupil) % 5 : 0);
    var out = [];
    for (var i = 0; i < words.length; i++) {
      if (i > 2 && i % dropEvery === dropEvery - 1) continue;
      out.push(words[i]);
    }
    out.splice(Math.min(4, out.length), 0, 'um');
    var spoken = out.join(' ');
    var shown = 0, parts = spoken.split(' ');
    var iv = setInterval(function () {
      shown += 2;
      $('recLive').textContent = parts.slice(0, shown).join(' ');
      if (shown >= parts.length) { clearInterval(iv); rec.final = spoken; stopRecord(); }
    }, 120);
    rec.demoIv = iv;
    rec.timer = setInterval(tick, 250);
    // Pretend the reading took a realistic time so the pace is sensible.
    rec.demoSeconds = Math.max(18, Math.round(words.length / 2));
  }

  /* ---------- result ---------- */
  function showResult(transcript, seconds) {
    var c = cur();
    var r = OE.score(c.text, transcript, seconds);
    pending = { pupilId: activePupil.id, transcript: transcript, seconds: seconds, r: r };
    $('resName').textContent = activePupil.name;
    $('resNotice').hidden = true;
    if (!r.ok) { $('resNotice').textContent = 'No text to compare with.'; $('resNotice').hidden = false; return; }
    $('resMark').textContent = fmt(r.mark);
    $('btnAccept').innerHTML = 'Accept this mark (' + fmt(r.mark) + ')';
    var stats = [
      ['Words read correctly', r.correct + ' / ' + r.refWords],
      ['Words missed', String(r.missed)],
      ['Words added', String(r.added)],
      ['Pace', r.wpm + ' words/min']
    ];
    var box = $('resStats'); box.innerHTML = '';
    stats.forEach(function (s) {
      var d = document.createElement('div'); d.className = 'stat';
      d.innerHTML = '<b></b><span></span>';
      d.querySelector('b').textContent = s[1];
      d.querySelector('span').textContent = s[0];
      box.appendChild(d);
    });
    $('resText').innerHTML = '';
    r.refTokens.forEach(function (w, i) {
      var s = document.createElement('span');
      s.textContent = w || '';
      if (!r.refMatched[i]) s.className = 'miss';
      $('resText').appendChild(s);
      $('resText').appendChild(document.createTextNode(' '));
    });
    $('resAdded').textContent = r.extraWords.length ? 'Also heard, but not in the text: ' + r.extraWords.slice(0, 12).join(', ') : '';
    if (!r.spokenWords) {
      $('resNotice').textContent = 'Nothing was recognised. Check the microphone, or type the mark.';
      $('resNotice').hidden = false;
    }
    $('markEdit').hidden = true;
    $('inMark').value = '';
    go('result');
  }

  $('btnAccept').addEventListener('click', function () {
    if (!pending || !pending.r || !pending.r.ok) { $('btnTypeMark').click(); return; }
    var c = cur();
    c.results[pending.pupilId] = {
      mark: pending.r.mark, auto: pending.r.mark, edited: false,
      correct: pending.r.correct, missed: pending.r.missed, added: pending.r.added,
      refWords: pending.r.refWords, wpm: pending.r.wpm, seconds: pending.seconds,
      transcript: pending.transcript, at: new Date().toISOString()
    };
    lastSaved = { name: activePupil.name, mark: fmt(pending.r.mark) };
    save();
    afterSave();
  });
  $('btnTypeMark').addEventListener('click', function () {
    $('markEdit').hidden = false;
    if (pending && pending.r && pending.r.ok) $('inMark').value = fmt(pending.r.mark);
    $('inMark').focus();
  });
  $('btnSaveMark').addEventListener('click', function () {
    if (!pending) return;
    var m = parseMark($('inMark').value);
    if (m === null) { $('inMark').focus(); return; }
    var c = cur();
    var base = (pending.r && pending.r.ok) ? pending.r : {};
    c.results[pending.pupilId] = {
      mark: m, auto: base.mark != null ? base.mark : null, edited: true,
      correct: base.correct, missed: base.missed, added: base.added, refWords: base.refWords,
      wpm: base.wpm, seconds: pending.seconds, transcript: pending.transcript, at: new Date().toISOString()
    };
    lastSaved = { name: activePupil.name, mark: fmt(m) };
    save();
    afterSave();
  });
  $('btnRecordAgain').addEventListener('click', function () { openRecord(activePupil.id); });

  function afterSave() {
    var c = cur();
    var marked = countMarked(c);
    var next = null;
    for (var i = 0; i < c.pupils.length; i++) if (!c.results[c.pupils[i].id]) { next = c.pupils[i]; break; }
    if (next) {
      openRecord(next.id);
    } else {
      go('roster');
    }
  }

  /* ---------- class results + export ---------- */
  function renderResults() {
    var c = cur(); if (!c) return;
    var wrap = $('resultsWrap');
    wrap.innerHTML = '';
    var t = document.createElement('table');
    var head = document.createElement('tr');
    ['#', 'Pupil', 'Mark', 'Correct', 'Pace'].forEach(function (h, i) {
      var th = document.createElement('th'); th.textContent = h; if (i > 1) th.className = 'num'; head.appendChild(th);
    });
    t.appendChild(head);
    var sum = 0, n = 0;
    c.pupils.forEach(function (p, i) {
      var r = c.results[p.id];
      var tr = document.createElement('tr');
      var c0 = document.createElement('td'); c0.textContent = String(i + 1);
      var c1 = document.createElement('td'); c1.className = 'nmcell' + (isArabic(p.name) ? ' rtl' : ''); c1.textContent = p.name;
      var c2 = document.createElement('td'); c2.className = 'num'; c2.textContent = r ? fmt(r.mark) : '-';
      var c3 = document.createElement('td'); c3.className = 'num'; c3.textContent = r && r.correct != null ? r.correct + '/' + r.refWords : '-';
      var c4 = document.createElement('td'); c4.className = 'num'; c4.textContent = r && r.wpm ? String(r.wpm) : '-';
      tr.appendChild(c0); tr.appendChild(c1); tr.appendChild(c2); tr.appendChild(c3); tr.appendChild(c4);
      t.appendChild(tr);
      if (r) { sum += r.mark; n++; }
    });
    wrap.appendChild(t);
    $('resultsAvg').textContent = n ? 'Class average: ' + fmt(sum / n) + ' out of 10 (' + n + ' of ' + c.pupils.length + ' marked)' : 'No marks yet.';
    $('exportHint').textContent = '';
  }

  function csvCell(v) {
    var s = v == null ? '' : String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csvFor(c) {
    var rows = [['Pupil', 'Mark out of 10', 'Words correct', 'Words in text', 'Words missed', 'Words added', 'Pace (words per minute)', 'Seconds']];
    c.pupils.forEach(function (p) {
      var r = c.results[p.id];
      rows.push(r
        ? [p.name, fmt(r.mark), r.correct != null ? r.correct : '', r.refWords != null ? r.refWords : '', r.missed != null ? r.missed : '', r.added != null ? r.added : '', r.wpm != null ? r.wpm : '', r.seconds != null ? r.seconds : '']
        : [p.name, '', '', '', '', '', '', '']);
    });
    return rows.map(function (row) { return row.map(csvCell).join(','); }).join('\r\n');
  }
  function tsvFor(c) {
    var rows = [['Pupil', 'Mark', 'Correct', 'Missed', 'Pace']];
    c.pupils.forEach(function (p) {
      var r = c.results[p.id];
      rows.push([p.name, r ? fmt(r.mark) : '', r && r.correct != null ? r.correct : '', r && r.missed != null ? r.missed : '', r && r.wpm ? r.wpm : '']);
    });
    return rows.map(function (row) { return row.join('\t'); }).join('\n');
  }
  function fileName(c) {
    var d = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var slug = (c.name || 'class').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'class';
    return 'oral-exam-' + slug + '-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.csv';
  }
  $('btnExportCsv').addEventListener('click', function () {
    var c = cur(); if (!c) return;
    var csv = '\ufeff' + csvFor(c) + '\r\n';
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = fileName(c);
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
    $('exportHint').textContent = 'Saved as ' + fileName(c) + ' in your phone Downloads. Open it with Excel or Google Sheets.';
  });
  $('btnCopyTsv').addEventListener('click', function () {
    var c = cur(); if (!c) return;
    var text = tsvFor(c);
    var done = function () { $('exportHint').textContent = 'Table copied. Open a blank sheet in Excel and paste.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { $('exportHint').textContent = 'Copy did not work. Use Download marks for Excel.'; });
    } else {
      $('exportHint').textContent = 'Copy did not work. Use Download marks for Excel.';
    }
  });

  /* ---------- start ---------- */
  load();
  if (db.currentId && !cur()) db.currentId = null;
  renderHome();

  // Offline support
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
