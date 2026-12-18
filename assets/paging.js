/* ============================================================
   paging.js — address translation, address width, segmentation
   ============================================================ */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function log2(x) { return Math.log(x) / Math.LN2; }
  function isPow2(x) { var l = log2(x); return Math.abs(l - Math.round(l)) < 1e-9; }

  var FRAMES = 32;
  var SEG = [
    { id: 0, base: 1400, limit: 1000, use: 'code' },
    { id: 1, base: 6300, limit: 400, use: 'data' },
    { id: 2, base: 4300, limit: 600, use: 'stack' },
    { id: 3, base: 3200, limit: 1100, use: 'heap' },
    { id: 4, base: 4700, limit: 500, use: 'symbol table' }
  ];

  /* ---------------- paging ---------------- */
  function frameFor(page) { return (page * 3 + 1) % FRAMES; }

  function renderPaging() {
    var size = Math.max(16, Math.round(Number($('pgSize').value) || 1024));
    var addr = Math.max(0, Math.round(Number($('pgAddr').value) || 0));
    var slider = $('pgSlider');
    slider.max = Math.max(4096, size * 8);
    slider.value = Math.min(addr, Number(slider.max));

    var page = Math.floor(addr / size);
    var off = addr % size;
    var frame = frameFor(page);
    var phys = frame * size + off;

    var d = Math.round(log2(size));
    var pBits = isPow2(size) ? d : null;

    $('pgOut').innerHTML =
      '<div><span>page number &nbsp;p = ⌊' + addr + ' / ' + size + '⌋</span><b>' + page + '</b></div>' +
      '<div><span>offset &nbsp;d = ' + addr + ' mod ' + size + '</span><b>' + off + '</b></div>' +
      '<div><span>frame from the page table</span><b>' + frame + '</b></div>' +
      '<div><span>physical address = frame × ' + size + ' + ' + off + '</span><b>' + phys + '</b></div>' +
      '<div><span>page size is ' + (isPow2(size) ? '2^' + pBits + ' — split by shifting ' + pBits + ' bits' : 'not a power of two — the hardware cannot split it by bits') + '</span><b>' + (isPow2(size) ? pBits + ' bits' : '—') + '</b></div>';

    // bit visualisation
    var vis = '';
    if (isPow2(size)) {
      var totalBits = Math.max(pBits + 1, Math.ceil(log2(Math.max(page + 1, 2))) + pBits);
      var pB = Math.max(1, Math.ceil(log2(Math.max(page + 1, 2))));
      var bitsTotal = pB + pBits;
      if (bitsTotal <= 24) {
        for (var i = bitsTotal - 1; i >= 0; i--) {
          var isP = i >= pBits;
          var bit = (addr >> i) & 1;
          vis += '<span class="bit ' + (isP ? 'p' : 'd') + '">' + bit + '</span>';
        }
      }
      vis += '<span class="bitlbl" style="align-self:center;margin-left:10px">' +
        '<span style="color:#c7d5ff">page</span> / <span style="color:var(--mint)">offset</span></span>';
    }
    $('pgBits').innerHTML = vis;

    // page table
    var rows = '';
    for (var k = 0; k < 8; k++) {
      rows += '<tr' + (k === page ? ' style="background:rgba(94,234,212,.10)"' : '') + '>' +
        '<td class="rowlab">page ' + k + '</td><td class="num">frame ' + frameFor(k) + '</td></tr>';
    }
    $('pageTable').innerHTML = '<table><thead><tr><th>logical page</th><th>physical frame</th></tr></thead><tbody>' +
      rows + '</tbody></table>';
  }

  /* ---------------- address width ---------------- */
  function renderBits() {
    var pages = Math.max(1, Math.round(Number($('bitsPages').value) || 1));
    var size = Math.max(2, Math.round(Number($('bitsSize').value) || 2));
    var frames = Math.max(1, Math.round(Number($('bitsFrames').value) || 1));

    var pB = isPow2(pages) ? log2(pages) : Math.ceil(log2(pages));
    var dB = isPow2(size) ? log2(size) : Math.ceil(log2(size));
    var fB = isPow2(frames) ? log2(frames) : Math.ceil(log2(frames));
    var warn = (!isPow2(pages) || !isPow2(size) || !isPow2(frames))
      ? '<div><span>note</span><b style="color:var(--gold)">non power-of-two input rounded up</b></div>' : '';

    $('bitsOut').innerHTML =
      '<div><span>offset bits &nbsp;d = log₂(' + size + ')</span><b>' + dB + '</b></div>' +
      '<div><span>page bits &nbsp;p = log₂(' + pages + ')</span><b>' + pB + '</b></div>' +
      '<div><span>logical address = p + d</span><b>' + (pB + dB) + ' bits</b></div>' +
      '<div><span>frame bits = log₂(' + frames + ')</span><b>' + fB + '</b></div>' +
      '<div><span>physical address = f + d</span><b>' + (fB + dB) + ' bits</b></div>' + warn;

    var vis = '';
    for (var i = 0; i < Math.min(24, pB); i++) vis += '<span class="bit p">p</span>';
    for (var j = 0; j < Math.min(24, dB); j++) vis += '<span class="bit d">d</span>';
    $('bitsVis').innerHTML = vis + '<span class="bitlbl" style="align-self:center;margin-left:10px">' +
      pB + ' + ' + dB + ' = ' + (pB + dB) + ' bits</span>';
  }

  /* ---------------- segmentation ---------------- */
  function renderSeg() {
    var sel = $('segPick');
    if (!sel.options.length) {
      sel.innerHTML = SEG.map(function (s) { return '<option value="' + s.id + '">segment ' + s.id + ' — ' + s.use + '</option>'; }).join('');
    }
    var rows = SEG.map(function (s) {
      return '<tr><td class="rowlab">' + s.id + ' · ' + s.use + '</td><td class="num">' + s.base + '</td><td class="num">' + s.limit + '</td></tr>';
    }).join('');
    $('segTable').innerHTML = '<table><thead><tr><th>segment</th><th>base</th><th>limit</th></tr></thead><tbody>' + rows + '</tbody></table>';

    var id = Number(sel.value || 0);
    var s = SEG.filter(function (x) { return x.id === id; })[0] || SEG[0];
    var off = Math.max(0, Math.round(Number($('segOff').value) || 0));
    var ok = off < s.limit;
    $('segOut').innerHTML =
      '<div><span>segment ' + s.id + ' (' + s.use + ')</span><b>base ' + s.base + '</b></div>' +
      '<div><span>offset ' + off + ' vs limit ' + s.limit + '</span><b style="color:' + (ok ? 'var(--mint)' : 'var(--ember)') + '">' + (ok ? 'within limit' : 'trap') + '</b></div>' +
      '<div><span>physical address</span><b>' + (ok ? (s.base + off) : '—') + '</b></div>' +
      (ok ? '' : '<div><span>outcome</span><b style="color:var(--ember)">address error — the process tried to reach outside its segment</b></div>');
  }

  function init() {
    if (!$('pgOut')) return;

    $('pgSize').addEventListener('input', renderPaging);
    $('pgAddr').addEventListener('input', renderPaging);
    $('pgSlider').addEventListener('input', function () {
      $('pgAddr').value = $('pgSlider').value;
      renderPaging();
    });
    document.querySelectorAll('[data-pg]').forEach(function (b) {
      b.addEventListener('click', function () {
        var parts = b.dataset.pg.split(',');
        $('pgSize').value = parts[0];
        $('pgAddr').value = parts[1];
        renderPaging();
      });
    });

    ['bitsPages', 'bitsSize', 'bitsFrames'].forEach(function (id) {
      $(id).addEventListener('input', renderBits);
    });
    document.querySelectorAll('[data-bits]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.bits.split(',');
        $('bitsPages').value = p[0]; $('bitsSize').value = p[1]; $('bitsFrames').value = p[2];
        renderBits();
      });
    });

    $('segPick').addEventListener('change', renderSeg);
    $('segOff').addEventListener('input', renderSeg);

    renderPaging(); renderBits(); renderSeg();
  }

  window.OSA = window.OSA || {};
  window.OSA.paging = { init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
