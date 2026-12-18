/* ============================================================
   memory.js — first-fit / best-fit / worst-fit over holes
   ============================================================ */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  var TOTAL = 640;
  var state = { algo: 'first', mem: [], log: [], pick: -1, next: 3 };

  var NOTES = {
    first: 'First-fit scans the hole list from the beginning and takes the first hole large enough. Fast — it can stop as soon as it finds one — but it leaves the large holes at the end of the list untouched.',
    best: 'Best-fit searches the whole list for the smallest hole that fits, leaving the smallest leftover. Good storage utilisation, but it manufactures a trail of tiny useless holes.',
    worst: 'Worst-fit always takes the largest hole, so the leftover stays large enough to be useful. It also has to search the whole list, and it destroys the big holes a large process would need.'
  };

  function reset() {
    state.mem = [
      { t: 'os', size: 100, label: 'OS' },
      { t: 'hole', size: 150 },
      { t: 'used', size: 40, label: 'P1' },
      { t: 'hole', size: 120 },
      { t: 'used', size: 60, label: 'P2' },
      { t: 'hole', size: 170 }
    ];
    state.next = 3;
    state.log = [];
    state.pick = -1;
    var nm = $('fitName');
    if (nm) nm.value = 'P3';
  }

  function render() {
    var strip = $('memstrip');
    if (!strip) return;
    strip.innerHTML = state.mem.map(function (m, i) {
      var cls = 'memcell ' + m.t + (state.pick === i ? ' pick' : '');
      var label = m.t === 'hole' ? 'hole' : m.label;
      return '<div class="' + cls + '" style="flex:0 0 ' + (m.size / TOTAL * 100) + '%" title="' +
        m.size + ' KB">' + label + '<span>' + m.size + 'K</span></div>';
    }).join('');

    var free = 0, largest = 0, holes = 0, used = 0;
    state.mem.forEach(function (m) {
      if (m.t === 'hole') { free += m.size; holes++; largest = Math.max(largest, m.size); }
      else used += m.size;
    });
    $('fitStats').innerHTML =
      '<div>free<b>' + free + ' KB</b></div>' +
      '<div>holes<b>' + holes + '</b></div>' +
      '<div>largest hole<b>' + largest + ' KB</b></div>' +
      '<div>allocated<b>' + used + ' KB</b></div>';

    $('fitLog').innerHTML = state.log.map(function (l) {
      return '<div class="' + (l.cls || '') + '">' + l.text + '</div>';
    }).join('');
  }

  function note(text, cls) { state.log.push({ text: text, cls: cls || '' }); }

  function allocate() {
    var size = Math.max(1, Math.round(Number($('fitSize').value) || 1));
    var name = ($('fitName').value || ('P' + state.next)).trim();
    state.log = [];
    note('request: ' + name + ' needs ' + size + ' KB — policy: ' + state.algo + '-fit');

    var cands = [];
    state.mem.forEach(function (m, i) { if (m.t === 'hole' && m.size >= size) cands.push({ i: i, size: m.size }); });

    if (!cands.length) {
      var free = state.mem.filter(function (m) { return m.t === 'hole'; }).reduce(function (a, m) { return a + m.size; }, 0);
      note('no single hole is large enough. Free memory totals ' + free + ' KB but is split across ' +
        state.mem.filter(function (m) { return m.t === 'hole'; }).length + ' holes — external fragmentation.', 'bad');
      state.pick = -1;
      render();
      return;
    }

    var chosen = cands[0];
    if (state.algo === 'best') chosen = cands.reduce(function (a, b) { return b.size < a.size ? b : a; });
    if (state.algo === 'worst') chosen = cands.reduce(function (a, b) { return b.size > a.size ? b : a; });

    note('holes large enough: ' + cands.map(function (c) { return c.size + ' KB'; }).join(', '));
    note('selected the ' + chosen.size + ' KB hole (' + (state.algo === 'first' ? 'first in the list' : state.algo === 'best' ? 'smallest that fits' : 'largest available') + ')', 'ok');

    var rest = chosen.size - size;
    var repl = [{ t: 'used', size: size, label: name }];
    if (rest > 0) repl.push({ t: 'hole', size: rest });
    state.mem.splice.apply(state.mem, [chosen.i, 1].concat(repl));
    state.pick = chosen.i;
    note('leftover hole: ' + rest + ' KB', rest > 0 ? '' : 'bad');
    if (rest > 0 && rest < 20) note('leftover of ' + rest + ' KB is too small to be useful — this is how best-fit builds a trail of tiny holes', 'bad');

    state.next++;
    $('fitName').value = 'P' + state.next;
    render();
    setTimeout(function () { state.pick = -1; render(); }, 1400);
  }

  function init() {
    if (!$('memstrip')) return;
    reset(); render();

    $('fitPills').addEventListener('click', function (e) {
      var b = e.target.closest('[data-fit]');
      if (!b) return;
      state.algo = b.dataset.fit;
      Array.prototype.forEach.call($('fitPills').children, function (c) { c.classList.toggle('on', c === b); });
      $('fitNote').textContent = NOTES[state.algo];
      state.log = [];
      render();
    });
    $('fitNote').textContent = NOTES[state.algo];
    $('fitAlloc').addEventListener('click', allocate);
    $('fitReset').addEventListener('click', function () { reset(); render(); });
  }

  window.OSA = window.OSA || {};
  window.OSA.memory = { init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
