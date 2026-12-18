/* ============================================================
   replace.js — FIFO / Optimal / LRU page replacement
   ============================================================ */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  var NOTES = {
    fifo: 'The oldest page in memory is evicted, tracked by a queue. It ignores how often or how recently a page was used, which is why it can suffer Belady\'s anomaly: adding frames can add faults.',
    opt: 'The page that will not be used for the longest time is evicted. It produces the minimum possible number of faults, but it needs the future reference string — it is a benchmark, not an implementation.',
    lru: 'The page that has not been used for the longest time is evicted: past behaviour as a prediction of the future. No anomaly, but every access has to be tracked.'
  };

  var state = { refs: [], frames: 3, algo: 'fifo', pos: -1, steps: [], timer: null };

  function parseRefs(str) {
    return str.split(/[,\s]+/).map(function (s) { return s.trim(); })
      .filter(function (s) { return s !== ''; })
      .map(function (s) { return isNaN(Number(s)) ? s : Number(s); });
  }

  function run(refs, f, algo) {
    var frames = [];
    for (var i = 0; i < f; i++) frames.push(null);
    var steps = [], faults = 0, hits = 0, fifoQueue = [], lastUse = {};

    for (var t = 0; t < refs.length; t++) {
      var p = refs[t];
      var idx = frames.indexOf(p);
      if (idx >= 0) {
        hits++;
        lastUse[p] = t;
        steps.push({ page: p, hit: true, victim: -1, frames: frames.slice(), faults: faults, hits: hits });
        continue;
      }
      faults++;
      var slot = frames.indexOf(null);
      var victim = -1;
      if (slot < 0) {
        if (algo === 'fifo') {
          slot = fifoQueue.shift();
        } else if (algo === 'lru') {
          var best = 0, bestT = Infinity;
          for (var k = 0; k < frames.length; k++) {
            var lt = lastUse[frames[k]];
            if (lt === undefined) lt = -1;
            if (lt < bestT) { bestT = lt; best = k; }
          }
          slot = best;
        } else {
          var far = 0, farT = -1;
          for (var j = 0; j < frames.length; j++) {
            var nx = Infinity;
            for (var m = t + 1; m < refs.length; m++) if (refs[m] === frames[j]) { nx = m; break; }
            if (nx > farT) { farT = nx; far = j; }
          }
          slot = far;
        }
        victim = slot;
        fifoQueue = fifoQueue.filter(function (x) { return x !== slot; });
      }
      frames[slot] = p;
      lastUse[p] = t;
      fifoQueue.push(slot);
      steps.push({ page: p, hit: false, victim: victim, frames: frames.slice(), faults: faults, hits: hits });
    }
    return { steps: steps, faults: faults, hits: hits };
  }

  function renderFrames(container, framesArr, step, size) {
    if (!container) return;
    container.innerHTML = '';
    var n = size || framesArr.length;
    for (var i = 0; i < n; i++) {
      var v = framesArr[i];
      var d = document.createElement('div');
      d.className = 'frame' + (v === null || v === undefined ? ' empty' : '');
      if (step) {
        if (step.hit) d.classList.add('hit');
        else d.classList.add('fault');
        if (step.victim === i) d.classList.add('victim');
      }
      d.innerHTML = '<small>frame ' + i + '</small>' + (v === null || v === undefined ? '—' : v);
      container.appendChild(d);
    }
  }

  function render() {
    var st = state.steps[state.pos] || null;

    // reference string
    var vis = state.refs.map(function (r, i) {
      var cls = '';
      if (st) {
        if (i === state.pos) cls = 'now';
        else if (i < state.pos) cls = 'past ' + (state.steps[i] && state.steps[i].hit ? 'hitm' : 'faultm');
      }
      return '<span class="' + cls + '">' + r + '</span>';
    }).join('');
    $('refVis').innerHTML = vis;

    renderFrames($('framesVis'), st ? st.frames : state.refs.map(function () { return null; }).slice(0, state.frames), st, state.frames);

    var faults = st ? st.faults : 0, hits = st ? st.hits : 0;
    var done = st ? state.pos + 1 : 0;
    $('repCounters').innerHTML =
      '<div>page faults<b>' + faults + '</b></div>' +
      '<div>hits<b>' + hits + '</b></div>' +
      '<div>references<b>' + done + ' / ' + state.refs.length + '</b></div>' +
      '<div>fault rate<b>' + (done ? (faults / done * 100).toFixed(0) : 0) + '%</b></div>';

    var log = '';
    if (st) {
      log = '<div class="' + (st.hit ? 'ok' : 'bad') + '">' + (state.pos + 1) + '. page ' + st.page + ' — ' +
        (st.hit ? 'hit: already in frame ' + st.frames.indexOf(st.page) : 'fault: ' + (st.victim >= 0 ? 'evict frame ' + st.victim : 'free frame available')) +
        ' → [' + st.frames.map(function (v) { return v === null ? '·' : v; }).join(' ') + ']</div>';
    }
    $('repLog').innerHTML = log;
    renderFaultTable();
  }

  function rebuild() {
    state.refs = parseRefs($('refString').value);
    state.frames = Number($('frameSlider').value);
    $('frameCount').textContent = state.frames;
    var res = run(state.refs, state.frames, state.algo);
    state.steps = res.steps;
    if (state.pos >= state.steps.length) state.pos = state.steps.length - 1;
    render();
  }

  function stop() { if (state.timer) { clearInterval(state.timer); state.timer = null; $('repPlay').textContent = '▶ play'; } }

  function play() {
    if (state.timer) { stop(); return; }
    if (!state.steps.length) return;
    if (state.pos >= state.steps.length - 1) state.pos = -1;
    $('repPlay').textContent = '❚❚ pause';
    state.timer = setInterval(function () {
      state.pos++;
      render();
      if (state.pos >= state.steps.length - 1) stop();
    }, 620);
  }

  function renderFaultTable() {
    var box = $('faultTable');
    if (!box) return;
    var rows = '';
    for (var f = 1; f <= 7; f++) {
      var a = run(state.refs, f, 'fifo').faults;
      var b = run(state.refs, f, 'opt').faults;
      var c = run(state.refs, f, 'lru').faults;
      rows += '<tr><td class="rowlab">' + f + ' frame' + (f > 1 ? 's' : '') + '</td>' +
        '<td class="num">' + a + '</td><td class="num">' + b + '</td><td class="num">' + c + '</td></tr>';
    }
    box.innerHTML = '<table><thead><tr><th>frames</th><th>FIFO</th><th>Optimal</th><th>LRU</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function belady() {
    var refs = parseRefs('1,2,3,4,1,2,5,1,2,3,4,5');
    var a = run(refs, 3, 'fifo'), b = run(refs, 4, 'fifo');
    var panel = $('beladyPanel');
    panel.hidden = false;
    renderFrames($('belady3'), a.steps[a.steps.length - 1].frames, null, 3);
    renderFrames($('belady4'), b.steps[b.steps.length - 1].frames, null, 4);
    $('belady3c').innerHTML = '<div>faults<b>' + a.faults + '</b></div><div>frames<b>3</b></div>';
    $('belady4c').innerHTML = '<div>faults<b style="color:' + (b.faults > a.faults ? 'var(--ember)' : 'var(--mint)') + '">' + b.faults + '</b></div><div>frames<b>4</b></div>';
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function init() {
    if (!$('framesVis')) return;

    $('repPills').addEventListener('click', function (e) {
      var b = e.target.closest('[data-rep]');
      if (!b) return;
      state.algo = b.dataset.rep;
      Array.prototype.forEach.call($('repPills').children, function (c) { c.classList.toggle('on', c === b); });
      state.pos = -1;
      stop();
      rebuild();
    });

    $('refString').addEventListener('input', function () { state.pos = -1; stop(); rebuild(); });
    $('frameSlider').addEventListener('input', function () { state.pos = -1; stop(); rebuild(); });

    $('repPlay').addEventListener('click', play);
    $('repStep').addEventListener('click', function () {
      stop();
      if (state.pos < state.steps.length - 1) state.pos++;
      render();
    });
    $('repReset').addEventListener('click', function () { stop(); state.pos = -1; rebuild(); });
    $('repBelady').addEventListener('click', belady);

    rebuild();
  }

  window.OSA = window.OSA || {};
  window.OSA.replace = { init: init, run: run, NOTES: NOTES };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
