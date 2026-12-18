/* ============================================================
   app.js — boot sequence, navigation, reveal, metrics lab
   ============================================================ */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- boot ---------------- */
  var bootEl = document.getElementById('boot');
  var logEl = document.getElementById('bootlog');
  var barEl = document.getElementById('bootbar');

  var LINES = [
    ['OS//ALGORITHMS 1.0  —  interactive algorithm lab', 'dim'],
    ['[ 0.000104 ] mounting chapter map ......... 6 sections', ''],
    ['[ 0.000318 ] cpu scheduler ............... 7 policies', ''],
    ['[ 0.000602 ] deadlock engine ............. 5 procedures', ''],
    ['[ 0.000918 ] memory allocator ............ 3 policies', ''],
    ['[ 0.001244 ] page table .................. 32 frames', ''],
    ['[ 0.001570 ] replacement cache ........... fifo / opt / lru', ''],
    ['[ 0.002001 ] ready. no dependencies loaded.', 'warn']
  ];

  function finishBoot() {
    if (!bootEl || bootEl.classList.contains('done')) return;
    bootEl.classList.add('done');
    document.body.classList.remove('is-booting');
    setTimeout(function () { document.body.classList.add('ready'); }, 280);
    setTimeout(function () { if (bootEl && bootEl.parentNode) bootEl.parentNode.removeChild(bootEl); }, 900);
  }

  if (bootEl) {
    if (reduce) {
      finishBoot();
    } else {
      var i = 0;
      var timer = setInterval(function () {
        if (i >= LINES.length) {
          clearInterval(timer);
          barEl.style.transition = 'width .5s ease';
          barEl.style.width = '100%';
          setTimeout(finishBoot, 520);
          return;
        }
        var line = document.createElement('div');
        if (LINES[i][1]) line.className = LINES[i][1];
        line.textContent = LINES[i][0];
        logEl.appendChild(line);
        barEl.style.width = Math.round(((i + 1) / LINES.length) * 88) + '%';
        i++;
      }, 190);

      var skip = function () { clearInterval(timer); finishBoot(); };
      bootEl.addEventListener('click', skip);
      window.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') skip();
      });
      setTimeout(function () { if (!bootEl.classList.contains('done')) skip(); }, 2600);
    }
  }

  if (!bootEl || reduce) document.body.classList.add('ready');

  /* ---------------- progress + nav ---------------- */
  var bar = document.getElementById('progress');
  var topbar = document.getElementById('topbar');
  var links = Array.prototype.slice.call(document.querySelectorAll('#navlinks a'));
  var sections = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });

  function onScroll() {
    var h = document.documentElement;
    var pct = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
    if (bar) bar.style.width = (pct * 100).toFixed(2) + '%';
    if (topbar) topbar.classList.toggle('stuck', h.scrollTop > 40);

    var y = h.scrollTop + window.innerHeight * 0.35;
    var active = -1;
    sections.forEach(function (s, idx) {
      if (s && s.offsetTop <= y) active = idx;
    });
    links.forEach(function (a, idx) { a.classList.toggle('active', idx === active); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------- reveal ---------------- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------------- metrics lab ---------------- */
  var rows = [
    { p: 'P1', at: 0, bt: 24, ct: 24 },
    { p: 'P2', at: 0, bt: 3, ct: 27 },
    { p: 'P3', at: 0, bt: 3, ct: 30 }
  ];
  var mTable = document.getElementById('metricsTable');
  var mOut = document.getElementById('metricsOut');

  function renderMetrics() {
    if (!mTable) return;
    var html = '<table><thead><tr><th>process</th><th>arrival</th><th>burst</th><th>completion</th><th>turnaround</th><th>waiting</th></tr></thead><tbody>';
    var sumT = 0, sumW = 0;
    rows.forEach(function (r, i) {
      var tat = Math.max(0, r.ct - r.at);
      var wt = Math.max(0, tat - r.bt);
      sumT += tat; sumW += wt;
      html += '<tr>' +
        '<td class="rowlab">' + r.p + '</td>' +
        '<td><input type="number" min="0" data-m="at" data-i="' + i + '" value="' + r.at + '"></td>' +
        '<td><input type="number" min="1" data-m="bt" data-i="' + i + '" value="' + r.bt + '"></td>' +
        '<td><input type="number" min="0" data-m="ct" data-i="' + i + '" value="' + r.ct + '"></td>' +
        '<td class="num">' + tat + '</td>' +
        '<td class="num">' + wt + '</td>' +
        '</tr>';
    });
    html += '</tbody></table>';
    mTable.innerHTML = html;
    var n = rows.length || 1;
    mOut.innerHTML =
      '<div>avg turnaround<b>' + (sumT / n).toFixed(2) + '</b></div>' +
      '<div>avg waiting<b>' + (sumW / n).toFixed(2) + '</b></div>' +
      '<div>total burst<b>' + rows.reduce(function (a, r) { return a + Number(r.bt || 0); }, 0) + '</b></div>' +
      '<div>cpu utilisation<b>' + (rows.reduce(function (a, r) { return a + Number(r.bt || 0); }, 0) / Math.max(1, Math.max.apply(null, rows.map(function (r) { return r.ct; }))) * 100).toFixed(1) + '%</b></div>';
  }

  if (mTable) {
    mTable.addEventListener('input', function (e) {
      var t = e.target;
      if (!t.dataset || !t.dataset.m) return;
      var i = Number(t.dataset.i);
      rows[i][t.dataset.m] = Number(t.value) || 0;
      renderMetrics();
    });
    document.querySelector('[data-metric-add]').addEventListener('click', function () {
      var n = rows.length + 1;
      rows.push({ p: 'P' + n, at: 0, bt: 1, ct: 1 });
      renderMetrics();
    });
    document.querySelector('[data-metric-reset]').addEventListener('click', function () {
      rows = [
        { p: 'P1', at: 0, bt: 24, ct: 24 },
        { p: 'P2', at: 0, bt: 3, ct: 27 },
        { p: 'P3', at: 0, bt: 3, ct: 30 }
      ];
      renderMetrics();
    });
    renderMetrics();
  }

  /* ---------------- footer ---------------- */
  var fs = document.getElementById('footstat');
  if (fs) fs.textContent = '18 algorithms · 6 chapters · ' + new Date().getFullYear();

  window.OSA = window.OSA || {};
  window.OSA.revealAll = function () { reveals.forEach(function (el) { el.classList.add('in'); }); };
})();


/* ============================================================
   SEARCH — jump to a section or a single algorithm
   ============================================================ */
(function () {
  'use strict';
  var input = document.getElementById('siteSearch');
  var panel = document.getElementById('searchResults');
  if (!input || !panel) return;

  var ENTRIES = [
    { t: 'Project overview', s: 'section 00', sec: 'overview', k: 'about team scope project' },
    { t: 'Metrics', s: 'section 01', sec: 'metrics', k: 'turnaround waiting response throughput utilisation criteria formula' },
    { t: 'CPU scheduling', s: 'section 02', sec: 'scheduling', k: 'cpu scheduler dispatch ready queue gantt' },
    { t: 'Deadlock', s: 'section 03', sec: 'deadlock', k: 'deadlock safe state avoidance detection recovery' },
    { t: 'Contiguous allocation', s: 'section 04', sec: 'allocation', k: 'memory holes fragmentation partition' },
    { t: 'Paging & segmentation', s: 'section 05', sec: 'paging', k: 'page table frame offset segment limit bits translation' },
    { t: 'Page replacement', s: 'section 06', sec: 'replacement', k: 'page fault frames reference string eviction' },

    { t: 'First-Come, First-Served', s: 'FCFS', sec: 'scheduling', click: '[data-algo="fcfs"]', k: 'fcfs convoy effect non-preemptive' },
    { t: 'Shortest Job First', s: 'SJF', sec: 'scheduling', click: '[data-algo="sjf"]', k: 'sjf shortest job burst non-preemptive' },
    { t: 'Shortest Remaining Time First', s: 'SRTF', sec: 'scheduling', click: '[data-algo="srtf"]', k: 'srtf preemptive sjf remaining time' },
    { t: 'Round Robin', s: 'RR', sec: 'scheduling', click: '[data-algo="rr"]', k: 'round robin quantum time slice preemptive' },
    { t: 'Priority scheduling (non-preemptive)', s: 'priority', sec: 'scheduling', click: '[data-algo="prio-np"]', k: 'priority starvation aging' },
    { t: 'Priority scheduling (preemptive)', s: 'priority', sec: 'scheduling', click: '[data-algo="prio-p"]', k: 'priority preemptive preempt' },
    { t: 'Priority + Round Robin', s: 'priority rr', sec: 'scheduling', click: '[data-algo="prio-rr"]', k: 'priority round robin quantum levels' },

    { t: "Banker's safety algorithm", s: 'deadlock', sec: 'deadlock', click: '[data-dl="banker"]', k: 'banker safety need max allocation available work finish safe sequence' },
    { t: 'Resource-request algorithm', s: 'deadlock', sec: 'deadlock', click: '[data-dl="request"]', k: 'request grant deny rollback banker' },
    { t: 'Resource-allocation graph algorithm', s: 'deadlock', sec: 'deadlock', click: '[data-dl="rag"]', k: 'claim edge cycle graph single instance' },
    { t: 'Wait-for graph', s: 'deadlock', sec: 'deadlock', click: '[data-dl="waitfor"]', k: 'wait for graph cycle detect' },
    { t: 'Detection algorithm', s: 'deadlock', sec: 'deadlock', click: '[data-dl="detect"]', k: 'detection multiple instances deadlocked set' },

    { t: 'First-fit', s: 'allocation', sec: 'allocation', click: '[data-fit="first"]', k: 'first fit hole allocate' },
    { t: 'Best-fit', s: 'allocation', sec: 'allocation', click: '[data-fit="best"]', k: 'best fit smallest hole leftover' },
    { t: 'Worst-fit', s: 'allocation', sec: 'allocation', click: '[data-fit="worst"]', k: 'worst fit largest hole leftover' },

    { t: 'Address translation (paging)', s: 'paging', sec: 'paging', k: 'page number offset physical address frame table' },
    { t: 'Address width in bits', s: 'paging', sec: 'paging', k: 'bits logical physical address width pages frames' },
    { t: 'Segmentation and limit check', s: 'paging', sec: 'paging', k: 'segment base limit trap offset' },

    { t: 'FIFO page replacement', s: 'replacement', sec: 'replacement', click: '[data-rep="fifo"]', k: 'fifo queue oldest belady anomaly' },
    { t: 'Optimal replacement', s: 'OPT', sec: 'replacement', click: '[data-rep="opt"]', k: 'optimal opt future benchmark minimum faults' },
    { t: 'Least Recently Used', s: 'LRU', sec: 'replacement', click: '[data-rep="lru"]', k: 'lru least recently used last use' },
    { t: "Belady's anomaly", s: 'replacement', sec: 'replacement', click: '#repBelady', k: 'belady more frames more faults fifo' },

    { t: 'Turnaround and waiting time', s: 'metrics', sec: 'metrics', k: 'tat wt completion arrival burst formula' },
    { t: 'External fragmentation', s: 'allocation', sec: 'allocation', k: 'external fragmentation holes split' },
    { t: 'Internal fragmentation', s: 'paging', sec: 'paging', k: 'internal fragmentation frame waste' },

    /* arabic aliases */
    { t: 'الجدولة', s: 'CPU scheduling', sec: 'scheduling', k: 'جدولة cpu scheduling' },
    { t: 'الجمود (deadlock)', s: 'deadlock', sec: 'deadlock', k: 'جمود ديدلوك deadlock' },
    { t: 'استبدال الصفحات', s: 'page replacement', sec: 'replacement', k: 'استبدال صفحات ذاكرة page replacement' },
    { t: 'توزيع الذاكرة', s: 'allocation', sec: 'allocation', k: 'ذاكرة توزيع allocation memory' }
  ];

  if (window.matchMedia && window.matchMedia('(max-width:900px)').matches) {
    input.placeholder = 'Search';
  }

  var sel = -1, shown = [];

  function close() {
    panel.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    sel = -1;
  }

  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  function highlight(text, q) {
    var i = text.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0 || !q) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }

  function search(q) {
    q = q.trim();
    if (!q) { close(); return; }
    var tokens = q.toLowerCase().split(/\s+/);
    var hits = [];
    ENTRIES.forEach(function (e) {
      var hay = (e.t + ' ' + e.s + ' ' + (e.k || '')).toLowerCase();
      for (var i = 0; i < tokens.length; i++) if (hay.indexOf(tokens[i]) < 0) return;
      var p = hay.indexOf(tokens[0]);
      var titleHit = e.t.toLowerCase().indexOf(tokens[0]) >= 0 ? 0 : 1;
      hits.push({ e: e, rank: titleHit * 100 + p });
    });
    hits.sort(function (a, b) { return a.rank - b.rank; });
    shown = hits.slice(0, 8).map(function (h) { return h.e; });

    if (!shown.length) {
      panel.innerHTML = '<div class="sempty">no match — try “LRU”, “Banker”, “FIFO”, “paging”</div>';
    } else {
      panel.innerHTML = shown.map(function (e, i) {
        return '<div class="sresult' + (i === 0 ? ' sel' : '') + '" data-i="' + i + '" role="option">' +
          '<span class="st">' + highlight(e.t, tokens[0]) + '</span>' +
          '<span class="ss">' + esc(e.s) + '</span></div>';
      }).join('');
      sel = 0;
    }
    panel.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  function jump(e) {
    if (!e) return;
    close();
    input.value = '';
    input.blur();
    if (e.click) {
      var b = document.querySelector(e.click);
      if (b) b.click();
    }
    var target = document.getElementById(e.sec);
    if (!target) return;
    var top = target.getBoundingClientRect().top + window.pageYOffset - 74;
    window.scrollTo({ top: top, behavior: 'smooth' });
    var mark2 = target.querySelector('.sec-head') || target;
    mark2.classList.remove('flash');
    void mark2.offsetWidth;
    mark2.classList.add('flash');
  }

  input.addEventListener('input', function () { search(input.value); });
  input.addEventListener('focus', function () { if (input.value.trim()) search(input.value); });
  input.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (!shown.length) return;
      sel = Math.min(shown.length - 1, sel + 1);
      paint();
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (!shown.length) return;
      sel = Math.max(0, sel - 1);
      paint();
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      jump(shown[sel]);
    } else if (ev.key === 'Escape') {
      close(); input.blur();
    }
  });

  function paint() {
    Array.prototype.forEach.call(panel.querySelectorAll('.sresult'), function (el, i) {
      el.classList.toggle('sel', i === sel);
    });
    var cur = panel.querySelector('.sresult.sel');
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  }

  panel.addEventListener('mousedown', function (ev) {
    var row = ev.target.closest('.sresult');
    if (!row) return;
    ev.preventDefault();
    jump(shown[Number(row.dataset.i)]);
  });

  document.addEventListener('click', function (ev) {
    if (!panel.hidden && !ev.target.closest('#searchbox')) close();
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === '/' && document.activeElement !== input &&
        !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      ev.preventDefault();
      input.focus();
    }
  });
})();

/* ============================================================
   MOTION — reveal stagger + counting numbers
   ============================================================ */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  /* --- stagger reveal children inside their own group --- */
  Array.prototype.forEach.call(document.querySelectorAll('.reveal'), function (el) {
    var sibs = Array.prototype.filter.call(el.parentNode.children, function (c) {
      return c.classList && c.classList.contains('reveal');
    });
    var idx = sibs.indexOf(el);
    if (idx > 0) el.style.transitionDelay = Math.min(idx, 7) * 55 + 'ms';
  });

  /* --- numbers count up when a panel renders --- */
  var DUR = 420;

  function parseNum(text) {
    var m = String(text).match(/^([^\d\-+]*)(-?\d+(?:\.\d+)?)([\s\S]*)$/);
    if (!m) return null;
    var dec = m[2].indexOf('.') >= 0 ? m[2].split('.')[1].length : 0;
    return { v: parseFloat(m[2]), dec: dec, pre: m[1], post: m[3] };
  }

  function runCounters(box) {
    var cells = box.querySelectorAll('b');
    if (!cells.length) return;
    var prev = box.__prev || [];
    Array.prototype.forEach.call(cells, function (b, i) {
      var target = parseNum(b.textContent);
      if (!target) return;
      var from = typeof prev[i] === 'number' ? prev[i] : 0;
      prev[i] = target.v;
      if (from === target.v) return;
      var t0 = performance.now();
      (function step(now) {
        var k = Math.min(1, (now - t0) / DUR);
        var e = 1 - Math.pow(1 - k, 3);
        var v = from + (target.v - from) * e;
        b.textContent = target.pre + v.toFixed(target.dec) + target.post;
        if (k < 1) requestAnimationFrame(step);
        else b.textContent = target.pre + target.v.toFixed(target.dec) + target.post;
      })(t0);
    });
    box.__prev = prev;
  }

  var SEL = '.counters,#belady3c,#belady4c,#pagingStats,#dlStats,#pageStats';
  var mo = new MutationObserver(function (records) {
    var boxes = [];
    records.forEach(function (r) {
      Array.prototype.forEach.call(r.addedNodes, function (n) {
        if (n.nodeType !== 1) return;
        var box = n.closest ? n.closest(SEL) : null;
        if (box && boxes.indexOf(box) < 0) boxes.push(box);
      });
    });
    boxes.forEach(runCounters);
  });
  mo.observe(document.body, { childList: true, subtree: true });
})();
