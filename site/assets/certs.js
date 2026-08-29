/* certs.js — the certification prep section (/certs and /certs/<code>).
   The bank loads once; every number on the board is DERIVED from the localStorage
   attempt log, so clearing the log genuinely resets the board. Storage access is
   guarded the same way theme.js guards it: private windows throw on access. */
(function () {
  'use strict';

  var BANK_URL = '/assets/certs-bank.json';
  var PASS = 72;                       /* pass-equivalent line (scaled 720) */

  var body = document.body;
  var CODE = body.getAttribute('data-cert');
  var IS_INDEX = body.hasAttribute('data-certs-index');

  /* test seam: ../check-certs.js drives the draw maths without a browser. */
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { allocate: allocate, drawWeighted: drawWeighted };
  }
  if (!CODE && !IS_INDEX) return;

  /* ── storage ── */
  function skey(code) { return 'sd-certs-' + code; }
  function readLog(code) {
    try { return JSON.parse(localStorage.getItem(skey(code))) || []; } catch (e) { return []; }
  }
  function appendLog(code, rec) {
    var l = readLog(code);
    l.push(rec);
    try { localStorage.setItem(skey(code), JSON.stringify(l)); } catch (e) {}
  }
  function lastByQ(l) { var m = {}, i; for (i = 0; i < l.length; i++) m[l[i].q] = l[i]; return m; }

  /* ── small helpers ── */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function pct(ok, n) { return n ? Math.round(ok * 100 / n) : 0; }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function groupByDomain(qs) {
    var m = {}, i;
    for (i = 0; i < qs.length; i++) (m[qs[i].domain] = m[qs[i].domain] || []).push(qs[i]);
    return m;
  }

  /* ponytail: O(n^2) weighted draw without replacement. Pools here top out at ~112. */
  function drawWeighted(pool, n, weightOf) {
    var items = pool.slice(), out = [];
    while (out.length < n && items.length) {
      var ws = items.map(weightOf), tot = 0, i;
      for (i = 0; i < ws.length; i++) tot += ws[i];
      var r = Math.random() * tot;
      for (i = 0; i < items.length - 1; i++) { if (r < ws[i]) break; r -= ws[i]; }
      out.push(items.splice(i, 1)[0]);
    }
    return out;
  }

  /* Official domain weights -> an item count per domain that sums to the real item
     count. Largest remainder, then any domain the bank cannot fill hands its
     shortfall to the heaviest domains that still have spare questions. */
  function allocate(exam, byDom) {
    var names = Object.keys(exam.weights), N = exam.items, i;
    var raw = names.map(function (d) { return N * exam.weights[d] / 100; });
    var take = raw.map(function (x) { return Math.floor(x); });
    var used = 0;
    for (i = 0; i < take.length; i++) used += take[i];
    var byRemainder = names.map(function (d, k) { return k; }).sort(function (a, b) {
      return (raw[b] - take[b]) - (raw[a] - take[a]);
    });
    for (i = 0; used < N; i++, used++) take[byRemainder[i % names.length]]++;

    var deficit = 0;
    names.forEach(function (d, k) {
      var have = (byDom[d] || []).length;
      if (take[k] > have) { deficit += take[k] - have; take[k] = have; }
    });
    var byWeight = names.map(function (d, k) { return k; }).sort(function (a, b) {
      return exam.weights[names[b]] - exam.weights[names[a]];
    });
    while (deficit > 0) {
      var moved = 0;
      byWeight.forEach(function (k) {
        if (deficit <= 0) return;
        if ((byDom[names[k]] || []).length - take[k] > 0) { take[k]++; deficit--; moved++; }
      });
      if (!moved) break;
    }
    return take;
  }

  /* ── boot ── */
  fetch(BANK_URL).then(function (r) { return r.json(); }).then(function (data) {
    if (IS_INDEX) renderIndex(data);
    else renderCert(data);
  }).catch(function () {
    var n = $('cert-error');
    if (n) n.hidden = false;
  });

  /* ── /certs ── */
  function renderIndex(data) {
    var counts = {};
    data.questions.forEach(function (q) { counts[q.exam] = (counts[q.exam] || 0) + 1; });

    Object.keys(data.exams).forEach(function (slug) {
      var exam = data.exams[slug];
      var card = document.querySelector('[data-cert="' + exam.code + '"]');
      if (!card) return;
      var avail = card.querySelector('[data-available]');
      if (avail) avail.textContent = counts[slug] + ' in the bank';
      var prog = card.querySelector('[data-progress]');
      if (!prog) return;
      var last = lastByQ(readLog(exam.code));
      var ids = Object.keys(last);
      if (!ids.length) { prog.textContent = 'Not started'; return; }
      var ok = 0;
      ids.forEach(function (id) { if (last[id].c) ok++; });
      prog.textContent = ids.length + '/' + counts[slug] + ' seen · ' + pct(ok, ids.length) + '% right';
    });
  }

  /* ── /certs/<code> ── */
  function renderCert(data) {
    var slug = null;
    Object.keys(data.exams).forEach(function (k) { if (data.exams[k].code === CODE) slug = k; });
    if (!slug) return;

    var exam = data.exams[slug];
    var qs = data.questions.filter(function (q) { return q.exam === slug; });
    var byId = {};
    qs.forEach(function (q) { byId[q.id] = q; });
    var byDom = groupByDomain(qs);
    var domains = Object.keys(exam.weights);

    var quiz = $('quiz'), setup = $('setup'), board = $('board');
    var S = null;                        /* the live session, or null */

    $('bank-count').textContent = qs.length + ' questions in the bank';
    $('x-start').textContent = 'Exam simulation · ' + exam.items + ' items, ' + exam.minutes + ' min';

    /* --- readiness board, derived from the log --- */
    function paintBoard() {
      var last = lastByQ(readLog(CODE));
      var seen = 0, ok = 0;
      board.innerHTML = '';
      domains.forEach(function (d) {
        var pool = byDom[d] || [], n = 0, right = 0;
        pool.forEach(function (q) {
          var r = last[q.id];
          if (r) { n++; if (r.c) right++; }
        });
        seen += n; ok += right;
        board.appendChild(domainRow(d, exam.weights[d], right, n, pool.length));
      });
      $('board-summary').textContent = seen
        ? seen + ' of ' + qs.length + ' seen · ' + pct(ok, seen) + '% right'
        : 'No attempts logged yet';
      paintMisses(last);
    }

    function domainRow(name, weight, right, n, total) {
      var row = el('div', 'dom');
      var head = el('div', 'dom-head');
      head.appendChild(el('span', 'dom-name', name));
      head.appendChild(el('span', 'lbl',
        weight + '% of exam · ' + n + '/' + total + ' seen · ' + (n ? pct(right, n) + '%' : '—')));
      row.appendChild(head);

      var acc = pct(right, n);
      var bar = el('div', 'bar');
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', name + ': ' +
        (n ? acc + '% correct across ' + n + ' answered' : 'not attempted') +
        '. Pass-equivalent line ' + PASS + '%.');
      var fill = el('div', 'bar-fill' + (!n ? ' is-cold' : acc >= PASS ? '' : ' is-low'));
      fill.style.width = (n ? acc : 0) + '%';
      var tick = el('div', 'bar-tick');
      tick.style.left = PASS + '%';
      bar.appendChild(fill);
      bar.appendChild(tick);
      row.appendChild(bar);
      return row;
    }

    /* --- miss journal --- */
    function missIds(last) {
      return Object.keys(last).filter(function (id) { return !last[id].c && byId[id]; });
    }
    function paintMisses(last) {
      var ids = missIds(last), wrap = $('misses');
      wrap.innerHTML = '';
      $('miss-count').textContent = ids.length ? ids.length + ' open' : 'clear';
      $('miss-retry').disabled = !ids.length;
      if (!ids.length) {
        wrap.appendChild(el('p', 'cert-lede',
          'Nothing outstanding. Everything you have answered, you got right the last time.'));
        return;
      }
      ids.sort(function (a, b) { return last[b].t - last[a].t; });
      ids.forEach(function (id) {
        var q = byId[id], row = el('div', 'miss');
        row.appendChild(el('span', 'lbl', id + ' · ' + q.domain));
        row.appendChild(el('p', null, q.question));
        wrap.appendChild(row);
      });
    }

    /* --- practice controls --- */
    var scope = $('p-scope');
    domains.forEach(function (d) {
      var o = document.createElement('option');
      o.value = 'domain:' + d;
      o.textContent = d;
      scope.appendChild(o);
    });

    function poolFor(value, last) {
      if (value === 'unseen') return qs.filter(function (q) { return !last[q.id]; });
      if (value === 'misses') return qs.filter(function (q) { return last[q.id] && !last[q.id].c; });
      if (value.indexOf('domain:') === 0) return byDom[value.slice(7)] || [];
      return qs;
    }

    $('p-start').addEventListener('click', function () {
      var last = lastByQ(readLog(CODE));
      var pool = poolFor(scope.value, last);
      if (!pool.length) { alert('Nothing matches that filter yet.'); return; }
      var want = $('p-count').value === 'all'
        ? pool.length
        : Math.min(+$('p-count').value, pool.length);
      var list = drawWeighted(pool, want, function (q) {
        var r = last[q.id];
        return !r ? 6 : (r.c ? 1 : 3);     /* unseen first, then last-missed */
      });
      start('practice', list);
    });

    $('miss-retry').addEventListener('click', function () {
      var last = lastByQ(readLog(CODE));
      var ids = missIds(last);
      if (!ids.length) return;
      start('practice', shuffle(ids.map(function (id) { return byId[id]; })));
    });

    $('x-start').addEventListener('click', function () {
      var take = allocate(exam, byDom), list = [];
      domains.forEach(function (d, i) {
        list = list.concat(drawWeighted((byDom[d] || []).slice(), take[i], function () { return 1; }));
      });
      start('exam', shuffle(list));
    });

    $('reset').addEventListener('click', function () {
      if (!confirm('Delete every logged answer for ' + CODE + '? This cannot be undone.')) return;
      try { localStorage.removeItem(skey(CODE)); } catch (e) {}
      paintBoard();
    });

    /* --- session --- */
    function start(mode, list) {
      S = { mode: mode, list: list, i: 0, picks: {}, revealed: false, ok: 0, tid: null, endsAt: 0 };
      if (mode === 'exam') {
        S.endsAt = Date.now() + exam.minutes * 60000;
        S.tid = setInterval(tick, 1000);
      }
      setup.hidden = true;
      quiz.hidden = false;
      paintQuestion();
      quiz.scrollIntoView({ block: 'start' });
    }

    function tick() {
      var left = S.endsAt - Date.now();
      if (left <= 0) { finish(); return; }
      var t = $('timer');
      if (!t) return;
      var m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
      t.textContent = m + ':' + (s < 10 ? '0' : '') + s + ' left';
      t.className = 'lbl timer' + (left < 300000 ? ' is-low' : '');
    }

    function optionButtons() { return quiz.querySelectorAll('.opt'); }

    function paintQuestion() {
      var q = S.list[S.i], letters = Object.keys(q.options);
      quiz.innerHTML = '';

      var head = el('div', 'readout-head');
      head.appendChild(el('span', 'lbl',
        (S.mode === 'exam' ? 'Exam simulation' : 'Practice') +
        ' · ' + (S.i + 1) + ' / ' + S.list.length));
      var meter = el('span', 'lbl' + (S.mode === 'exam' ? ' timer' : ''));
      meter.id = S.mode === 'exam' ? 'timer' : 'score';
      meter.textContent = S.mode === 'exam'
        ? exam.minutes + ':00 left'
        : S.ok + ' right of ' + S.i;
      head.appendChild(meter);
      quiz.appendChild(head);

      var b = el('div', 'q-body');
      b.appendChild(el('span', 'lbl', q.id + ' · ' + q.domain));
      if (q.title) b.appendChild(el('h2', 'q-title', q.title));
      b.appendChild(el('p', 'q-text', q.question));

      var opts = el('div', 'opts');
      letters.forEach(function (L, n) {
        var btn = el('button', 'opt');
        btn.type = 'button';
        btn.appendChild(el('b', null, L));
        btn.appendChild(el('span', null, q.options[L]));
        btn.setAttribute('aria-keyshortcuts', String(n + 1));
        btn.addEventListener('click', function () { answer(L); });
        opts.appendChild(btn);
      });
      b.appendChild(opts);
      b.appendChild(el('p', 'q-attr', 'Source: ' + q.attribution + ' · ' + q.license));
      quiz.appendChild(b);

      var foot = el('div', 'q-foot');
      var quit = el('button', 'toggle', S.mode === 'exam' ? 'End the sitting' : 'Stop');
      quit.type = 'button';
      quit.addEventListener('click', finish);
      foot.appendChild(quit);
      var next = el('button', 'toggle is-primary', S.i === S.list.length - 1 ? 'Finish' : 'Next');
      next.type = 'button';
      next.id = 'next';
      next.addEventListener('click', advance);
      if (S.mode === 'practice') next.disabled = true;
      foot.appendChild(next);
      quiz.appendChild(foot);

      S.revealed = false;
      if (S.picks[q.id]) markPicked(S.picks[q.id]);
      if (S.mode === 'exam') tick();
    }

    function markPicked(L) {
      var letters = Object.keys(S.list[S.i].options), btns = optionButtons(), i;
      for (i = 0; i < btns.length; i++) btns[i].classList.toggle('is-picked', letters[i] === L);
      var next = $('next');
      if (next) next.disabled = false;
    }

    function answer(L) {
      var q = S.list[S.i], i;
      if (S.mode === 'practice' && S.revealed) return;   /* one shot, then the explanation */
      S.picks[q.id] = L;
      if (S.mode === 'exam') { markPicked(L); return; }   /* no feedback until the end */

      S.revealed = true;
      var right = L === q.answer;
      if (right) S.ok++;
      appendLog(CODE, { q: q.id, p: L, c: right, t: Date.now() });

      var btns = optionButtons(), letters = Object.keys(q.options);
      for (i = 0; i < btns.length; i++) {
        btns[i].disabled = true;
        btns[i].classList.remove('is-picked');
        if (letters[i] === q.answer) btns[i].classList.add('is-right');
        else if (letters[i] === L) btns[i].classList.add('is-wrong');
      }
      $('score').textContent = S.ok + ' right of ' + (S.i + 1);
      quiz.querySelector('.q-body').insertBefore(explain(q, L, right), quiz.querySelector('.q-attr'));
      $('next').disabled = false;
      $('next').focus();
    }

    function explain(q, picked, right) {
      var frag = document.createDocumentFragment();
      var why = el('div', 'call' + (right ? '' : ' rule'));
      why.appendChild(el('b', null, right ? 'Right — ' + q.answer : 'The answer is ' + q.answer));
      why.appendChild(el('p', null, q.rationale));
      frag.appendChild(why);

      var counter = q.counter_explanations && q.counter_explanations[picked];
      if (!right && counter) {
        var c = el('div', 'call tangent');
        c.appendChild(el('b', null, 'Why ' + picked + ' is not it'));
        c.appendChild(el('p', null, counter));
        frag.appendChild(c);
      }
      if (q.takeaway) {
        var t = el('div', 'call tangent');
        t.appendChild(el('b', null, 'Takeaway'));
        t.appendChild(el('p', null, q.takeaway));
        frag.appendChild(t);
      }
      return frag;
    }

    function advance() {
      var q = S.list[S.i];
      if (S.mode === 'exam') {
        var L = S.picks[q.id] || null;
        var right = L === q.answer;
        if (right) S.ok++;
        appendLog(CODE, { q: q.id, p: L, c: right, t: Date.now() });
        S.picks[q.id + '::logged'] = true;
      }
      if (S.i === S.list.length - 1) { finish(); return; }
      S.i++;
      paintQuestion();
    }

    /* A sitting that is ended early or times out still logs the questions never
       reached, unanswered and wrong — which is what an unanswered item is worth. */
    function finish() {
      if (!S) return;
      if (S.tid) { clearInterval(S.tid); S.tid = null; }
      if (S.mode === 'exam') {
        for (var i = S.i; i < S.list.length; i++) {
          var q = S.list[i];
          if (S.picks[q.id + '::logged']) continue;
          var L = S.picks[q.id] || null;
          var right = L === q.answer;
          if (right) S.ok++;
          appendLog(CODE, { q: q.id, p: L, c: right, t: Date.now() });
        }
      }
      results();
    }

    function results() {
      var answered = 0;
      S.list.forEach(function (q) { if (S.picks[q.id]) answered++; });
      var score = pct(S.ok, S.list.length);
      quiz.innerHTML = '';

      var head = el('div', 'readout-head');
      head.appendChild(el('span', 'lbl',
        (S.mode === 'exam' ? 'Exam simulation' : 'Practice') + ' · result'));
      head.appendChild(el('span', 'lbl', answered + ' of ' + S.list.length + ' answered'));
      quiz.appendChild(head);

      var b = el('div', 'q-body');
      b.appendChild(el('span', 'lbl', 'Against the ' + PASS + '% pass-equivalent line'));
      b.appendChild(el('h2', 'q-title', S.ok + ' / ' + S.list.length + ' · ' + score + '%'));
      var chip = el('span', 'chip ' + (score >= PASS ? 'shipped' : 'failed'));
      chip.appendChild(el('i'));
      chip.appendChild(document.createTextNode(score >= PASS ? 'above the line' : 'below the line'));
      var line = el('p', 'q-text');
      line.appendChild(chip);
      b.appendChild(line);
      quiz.appendChild(b);

      /* per-domain breakdown for this sitting only */
      var seen = {};
      S.list.forEach(function (q) {
        var d = seen[q.domain] = seen[q.domain] || { n: 0, ok: 0 };
        d.n++;
        if (S.picks[q.id] === q.answer) d.ok++;
      });
      var bd = el('div');
      Object.keys(seen).forEach(function (d) {
        bd.appendChild(domainRow(d, exam.weights[d], seen[d].ok, seen[d].n, seen[d].n));
      });
      quiz.appendChild(bd);

      var foot = el('div', 'q-foot');
      foot.appendChild(el('span', 'lbl', 'Logged to the board'));
      var back = el('button', 'toggle is-primary', 'Back to the board');
      back.type = 'button';
      back.addEventListener('click', function () {
        S = null;
        quiz.hidden = true;
        setup.hidden = false;
        paintBoard();
        setup.scrollIntoView({ block: 'start' });
      });
      foot.appendChild(back);
      quiz.appendChild(foot);
    }

    /* number keys pick an option; Enter advances once Next is live */
    document.addEventListener('keydown', function (e) {
      if (!S || quiz.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key)) {
        var btns = optionButtons(), n = +e.key - 1;
        if (btns[n] && !btns[n].disabled) { e.preventDefault(); btns[n].click(); }
      } else if (e.key === 'Enter' && document.activeElement === document.body) {
        var next = $('next');
        if (next && !next.disabled) { e.preventDefault(); next.click(); }
      }
    });

    paintBoard();
  }
})();
