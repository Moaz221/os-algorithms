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
