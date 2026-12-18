/* ============================================================
   cpu.js — CPU scheduling engine + timeline
   Policies: FCFS, SJF (non-preemptive), SRTF, Round Robin,
             Priority (non-preemptive), Priority (preemptive),
             Priority + Round Robin
   ============================================================ */
(function () {
  'use strict';

  var PALETTE = ['#7db4ff', '#f2d49b', '#a9cfff', '#5b9bf0', '#e8c07d', '#cfe3ff', '#8fbcff', '#f7e6c2'];

  var ALGOS = {
    fcfs: {
      name: 'First-Come, First-Served',
      note: 'Non-preemptive. The process that entered the ready queue first runs to completion. One long job at the front holds up every short job behind it — the convoy effect.'
    },
    sjf: {
      name: 'Shortest Job First',
      note: 'Non-preemptive. At each dispatch the ready process with the smallest CPU burst is chosen and runs to completion. Ties fall back to arrival order.'
    },
    srtf: {
      name: 'Shortest Remaining Time First',
      note: 'Preemptive SJF. On every arrival the remaining time of the running process is compared with the new burst; if the newcomer is shorter, it takes the CPU immediately.'
    },
    rr: {
      name: 'Round Robin',
      note: 'Preemptive by quantum. Each process runs for at most q units, then goes to the back of the queue. With q large it degenerates to FCFS; with q smaller than the context-switch cost the overhead dominates.'
    },
    'prio-np': {
      name: 'Priority (non-preemptive)',
      note: 'The ready process with the highest priority — the smallest integer — is dispatched and keeps the CPU until it finishes. Low-priority processes can starve; aging is the cure.'
    },
    'prio-p': {
      name: 'Priority (preemptive)',
      note: 'Same rule, but a higher-priority arrival preempts the running process at once. Remaining time is carried forward for the interrupted job.'
    },
    'prio-rr': {
      name: 'Priority + Round Robin',
      note: 'Preemptive priority first, then round robin inside each priority level: processes sharing a priority take turns with the quantum, and a higher level always wins the CPU.'
    }
  };

  var PRESETS = [
    { label: 'FCFS · convoy, case 1', algo: 'fcfs', q: 20, procs: [['P1', 0, 24, 0], ['P2', 0, 3, 0], ['P3', 0, 3, 0]] },
    { label: 'FCFS · convoy, case 2', algo: 'fcfs', q: 20, procs: [['P2', 0, 3, 0], ['P3', 0, 3, 0], ['P1', 0, 24, 0]] },
    { label: 'SJF · same arrival', algo: 'sjf', q: 20, procs: [['P1', 0, 6, 0], ['P2', 0, 4, 0], ['P3', 0, 1, 0], ['P4', 0, 5, 0]] },
    { label: 'SJF · staggered arrivals', algo: 'sjf', q: 20, procs: [['P1', 0, 7, 0], ['P2', 2, 4, 0], ['P3', 4, 1, 0], ['P4', 5, 4, 0]] },
    { label: 'SRTF · preemptive SJF', algo: 'srtf', q: 20, procs: [['P1', 0, 7, 0], ['P2', 2, 4, 0], ['P3', 4, 1, 0], ['P4', 5, 4, 0]] },
    { label: 'Round Robin · q = 20', algo: 'rr', q: 20, procs: [['P1', 0, 53, 0], ['P2', 0, 17, 0], ['P3', 0, 68, 0], ['P4', 0, 24, 0]] },
    { label: 'Priority · non-preemptive', algo: 'prio-np', q: 20, procs: [['P1', 0, 10, 3], ['P2', 0, 1, 1], ['P3', 0, 2, 4], ['P4', 0, 1, 5], ['P5', 0, 5, 2]] },
    { label: 'Priority · preemptive', algo: 'prio-p', q: 20, procs: [['P1', 0, 7, 3], ['P2', 2, 4, 2], ['P3', 4, 1, 4], ['P4', 5, 4, 1]] },
    { label: 'Priority + RR · q = 2', algo: 'prio-rr', q: 2, procs: [['P1', 0, 4, 3], ['P2', 0, 5, 2], ['P3', 0, 8, 2], ['P4', 0, 7, 1], ['P5', 0, 3, 3]] }
  ];

  /* ---------------- simulation core ---------------- */

  function simulate(procs, algo, q) {
    var n = procs.length;
    if (!n) return { owner: [], ct: [], segs: [], results: [], makespan: 0 };
    var rem = procs.map(function (p) { return Math.max(0, Math.round(p.bt)); });
    var ct = procs.map(function () { return 0; });
    var owner = [];
    var t = 0, i, guard = 0;
    var qq = Math.max(1, Math.round(q || 1));

    function fill(pid, from, to) { for (var k = from; k < to; k++) owner[k] = pid; }
    function anyLeft() { for (var k = 0; k < n; k++) if (rem[k] > 0) return true; return false; }
    function nextArrival() {
      var nx = Infinity;
      for (var k = 0; k < n; k++) if (rem[k] > 0 && procs[k].at < nx) nx = procs[k].at;
      return nx;
    }

    if (algo === 'fcfs' || algo === 'sjf' || algo === 'prio-np') {
      while (anyLeft() && guard++ < 20000) {
        var ready = [];
        for (i = 0; i < n; i++) if (rem[i] > 0 && procs[i].at <= t) ready.push(i);
        if (!ready.length) {
          var nx = nextArrival();
          if (!isFinite(nx) || nx <= t) break;
          fill(null, t, nx); t = nx; continue;
        }
        ready.sort(function (a, b) {
          if (algo === 'fcfs') return procs[a].at - procs[b].at || a - b;
          if (algo === 'sjf') return rem[a] - rem[b] || procs[a].at - procs[b].at || a - b;
          return (procs[a].pr - procs[b].pr) || (procs[a].at - procs[b].at) || a - b;
        });
        var pick = ready[0];
        var end = t + rem[pick];
        fill(pick, t, end);
        t = end; rem[pick] = 0; ct[pick] = t;
      }
    } else if (algo === 'srtf' || algo === 'prio-p') {
      while (anyLeft() && guard++ < 200000) {
        var best = -1;
        for (i = 0; i < n; i++) {
          if (rem[i] <= 0 || procs[i].at > t) continue;
          if (best < 0) { best = i; continue; }
          var cmp;
          if (algo === 'srtf') cmp = (rem[i] - rem[best]) || (procs[i].at - procs[best].at) || (i - best);
          else cmp = (procs[i].pr - procs[best].pr) || (procs[i].at - procs[best].at) || (i - best);
          if (cmp < 0) best = i;
        }
        if (best < 0) {
          var nx2 = nextArrival();
          if (!isFinite(nx2) || nx2 <= t) break;
          fill(null, t, nx2); t = nx2; continue;
        }
        owner[t] = best; t++; rem[best]--;
        if (rem[best] === 0) ct[best] = t;
      }
    } else {
      // queue-driven: rr, prio-rr
      var queue = [], queued = procs.map(function () { return false; });
      function enqueueArrivals(upto, exclude) {
        for (var k = 0; k < n; k++) {
          if (!queued[k] && rem[k] > 0 && procs[k].at <= upto && k !== exclude) { queued[k] = true; queue.push(k); }
        }
      }
      while (anyLeft() && guard++ < 200000) {
        enqueueArrivals(t, -1);
        if (!queue.length) {
          var nx3 = nextArrival();
          if (!isFinite(nx3) || nx3 <= t) break;
          fill(null, t, nx3); t = nx3; continue;
        }
        var pos = 0;
        if (algo === 'prio-rr') {
          for (i = 1; i < queue.length; i++) {
            if (procs[queue[i]].pr < procs[queue[pos]].pr) pos = i;
          }
        }
        var idx = queue.splice(pos, 1)[0];
        var slice = Math.min(qq, rem[idx]);
        var preemptedByPriority = false;
        for (var u = 0; u < slice; u++) {
          owner[t] = idx; t++; rem[idx]--;
          enqueueArrivals(t, idx);
          if (algo === 'prio-rr') {
            for (var z = 0; z < queue.length; z++) {
              if (procs[queue[z]].pr < procs[idx].pr) { preemptedByPriority = true; break; }
            }
          }
          if (preemptedByPriority) break;
        }
        if (rem[idx] === 0) ct[idx] = t; else queue.push(idx);
      }
    }

    var segs = compress(owner, ct);
    var results = procs.map(function (p, k) {
      var c = ct[k] || 0;
      var tat = Math.max(0, c - p.at);
      return { p: p.p, at: p.at, bt: p.bt, pr: p.pr, ct: c, tat: tat, wt: Math.max(0, tat - p.bt) };
    });
    var makespan = owner.length;
    var busy = owner.filter(function (o) { return o !== null && o !== undefined; }).length;
    var dispatches = segs.filter(function (s) { return s.pid !== null; }).length;
    return {
      owner: owner, ct: ct, segs: segs, results: results, makespan: makespan,
      dispatches: dispatches, idle: makespan - busy,
      utilisation: makespan ? (busy / makespan) * 100 : 0
    };
  }

  function compress(owner, ct) {
    var segs = [], i = 0;
    while (i < owner.length) {
      var pid = owner[i] === undefined ? null : owner[i];
      var j = i;
      while (j < owner.length && (owner[j] === undefined ? null : owner[j]) === pid) j++;
      var cut = pid !== null && ct[pid] > j;
      segs.push({ pid: pid, start: i, end: j, cut: cut });
      i = j;
    }
    return segs;
  }

  /* ---------------- state ---------------- */
  var state = {
    procs: [['P1', 0, 24, 0], ['P2', 0, 3, 0], ['P3', 0, 3, 0]],
    algo: 'fcfs',
    quantum: 20,
    speed: 6,
    sim: null,
    clock: 0,
    timer: null
  };

  var el = {};
  function $(id) { return document.getElementById(id); }

  function readProcs() {
    state.procs = state.procs.map(function (r) {
      return [r[0], Math.max(0, Number(r[1]) || 0), Math.max(1, Number(r[2]) || 1), Number(r[3]) || 0];
    });
    return state.procs.map(function (r) {
      return { p: r[0], at: r[1], bt: r[2], pr: r[3] };
    });
  }

  function renderPills() {
    el.pills.innerHTML = Object.keys(ALGOS).map(function (k) {
      return '<button class="pill' + (k === state.algo ? ' on' : '') + '" data-algo="' + k + '">' + ALGOS[k].name + '</button>';
    }).join('');
    el.note.textContent = ALGOS[state.algo].note;
    el.quantum.parentNode.style.opacity = (state.algo === 'rr' || state.algo === 'prio-rr') ? '1' : '.45';
    el.quantum.disabled = !(state.algo === 'rr' || state.algo === 'prio-rr');
  }

  function renderTable() {
    var needPr = state.algo.indexOf('prio') === 0;
    var html = '<table><thead><tr><th>process</th><th>arrival</th><th>burst</th>' +
      (needPr ? '<th>priority</th>' : '') + '<th></th></tr></thead><tbody>';
    state.procs.forEach(function (r, i) {
      html += '<tr>' +
        '<td class="rowlab" style="color:' + PALETTE[i % PALETTE.length] + '">' + r[0] + '</td>' +
        '<td><input type="number" min="0" data-p="at" data-i="' + i + '" value="' + r[1] + '"></td>' +
        '<td><input type="number" min="1" data-p="bt" data-i="' + i + '" value="' + r[2] + '"></td>' +
        (needPr ? '<td><input type="number" min="0" data-p="pr" data-i="' + i + '" value="' + r[3] + '"></td>' : '') +
        '<td><button class="btn sm ghost" data-p-del="' + i + '" title="remove">×</button></td>' +
        '</tr>';
    });
    html += '</tbody></table>';
    el.table.innerHTML = html;
  }

  function renderPresets() {
    el.preset.innerHTML = '<option value="">load a worked example…</option>' +
      PRESETS.map(function (p, i) { return '<option value="' + i + '">' + p.label + '</option>'; }).join('');
  }

  /* ---------------- drawing ---------------- */
  function drawGantt(sim) {
    var lane = el.lane;
    lane.innerHTML = '';
    if (!sim || !sim.makespan) { el.axis.innerHTML = ''; return; }
    var ms = sim.makespan;
    sim.segs.forEach(function (s) {
      var d = document.createElement('div');
      if (s.pid === null) {
        d.className = 'gantt-idle';
        d.style.left = (s.start / ms * 100) + '%';
        d.style.width = Math.max(0.4, (s.end - s.start) / ms * 100) + '%';
        d.title = 'idle ' + s.start + '–' + s.end;
        lane.appendChild(d);
        return;
      }
      d.className = 'gantt-block' + (s.cut ? ' cut' : '');
      d.style.left = (s.start / ms * 100) + '%';
      d.style.width = Math.max(0.6, (s.end - s.start) / ms * 100) + '%';
      var base = PALETTE[s.pid % PALETTE.length];
      d.style.background = 'linear-gradient(180deg,' + tint(base, 0.42) + ' 0%,' + base + ' 45%,' +
        shade(base) + ' 100%)';
      d.dataset.start = s.start;
      d.dataset.end = s.end;
      d.title = sim.results[s.pid].p + ' · ' + s.start + '–' + s.end;
      if ((s.end - s.start) / ms > 0.045) d.textContent = sim.results[s.pid].p;
      lane.appendChild(d);
    });
    var ticks = 5;
    var out = [];
    for (var k = 0; k <= ticks; k++) out.push('<span>' + Math.round(ms * k / ticks) + '</span>');
    el.axis.innerHTML = out.join('');
  }

  function tint(hex, k) {
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    r = Math.round(r + (255 - r) * k); g = Math.round(g + (255 - g) * k); b = Math.round(b + (255 - b) * k);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function shade(hex) {
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    r = Math.round(r * 0.74); g = Math.round(g * 0.74); b = Math.round(b * 0.84);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function lightUpTo(sim, t) {
    var ms = Math.max(1, sim.makespan);
    Array.prototype.forEach.call(el.lane.querySelectorAll('.gantt-block'), function (b) {
      b.classList.toggle('lit', Number(b.dataset.start) <= t || t >= ms);
    });
    el.playhead.style.opacity = '1';
    el.playhead.style.left = (Math.min(1, t / ms) * 100) + '%';
    el.clock.textContent = 't = ' + Math.min(t, ms);
  }

  function drawQueue(sim, t) {
    if (!sim || !sim.makespan) { el.queue.innerHTML = '<span class="muted">— idle —</span>'; return; }
    var tt = Math.min(t, sim.makespan - 1);
    var running = sim.owner[tt];
    var out = [];
    if (running !== null && running !== undefined) {
      out.push('<div class="qcard run"><small>running</small>' + sim.results[running].p +
        ' <small>rem ' + remainAt(sim, running, tt) + '</small></div>');
    }
    for (var i = 0; i < sim.results.length; i++) {
      var r = sim.results[i];
      if (i === running) continue;
      if (r.at <= tt && r.ct > tt) {
        out.push('<div class="qcard"><small>ready</small>' + r.p + ' <small>rem ' + remainAt(sim, i, tt) + '</small></div>');
      }
    }
    if (!out.length) out.push('<span class="muted">— idle —</span>');
    el.queue.innerHTML = out.join('');
  }

  function remainAt(sim, pid, t) {
    var used = 0;
    for (var k = 0; k < t; k++) if (sim.owner[k] === pid) used++;
    return Math.max(0, sim.results[pid].bt - used);
  }

  function drawResults(sim) {
    if (!sim || !sim.results.length) { el.results.innerHTML = ''; el.stats.innerHTML = ''; return; }
    var needPr = state.algo.indexOf('prio') === 0;
    var html = '<table><thead><tr><th>process</th><th>arrival</th><th>burst</th>' +
      (needPr ? '<th>priority</th>' : '') +
      '<th>completion</th><th>turnaround</th><th>waiting</th></tr></thead><tbody>';
    sim.results.forEach(function (r, i) {
      html += '<tr>' +
        '<td class="rowlab" style="color:' + PALETTE[i % PALETTE.length] + '">' + r.p + '</td>' +
        '<td class="num">' + r.at + '</td><td class="num">' + r.bt + '</td>' +
        (needPr ? '<td class="num">' + r.pr + '</td>' : '') +
        '<td class="num">' + r.ct + '</td><td class="num">' + r.tat + '</td><td class="num">' + r.wt + '</td>' +
        '</tr>';
    });
    html += '</tbody></table>';
    el.results.innerHTML = html;
    var n = sim.results.length;
    var avgT = sim.results.reduce(function (a, r) { return a + r.tat; }, 0) / n;
    var avgW = sim.results.reduce(function (a, r) { return a + r.wt; }, 0) / n;
    el.stats.innerHTML =
      '<div>avg turnaround<b>' + avgT.toFixed(2) + '</b></div>' +
      '<div>avg waiting<b>' + avgW.toFixed(2) + '</b></div>' +
      '<div>context switches<b>' + Math.max(0, sim.dispatches - 1) + '</b></div>' +
      '<div>idle time<b>' + sim.idle + '</b></div>' +
      '<div>cpu utilisation<b>' + sim.utilisation.toFixed(1) + '%</b></div>';
  }

  /* ---------------- run / play ---------------- */
  function rebuild(keepClock) {
    stop();
    var procs = readProcs();
    state.sim = simulate(procs, state.algo, state.quantum);
    drawGantt(state.sim);
    drawResults(state.sim);
    if (!keepClock) state.clock = 0;
    state.clock = Math.min(state.clock, state.sim.makespan);
    lightUpTo(state.sim, state.clock);
    drawQueue(state.sim, state.clock);
  }

  function stop() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    el.play.textContent = '▶ run';
  }

  function play() {
    if (state.timer) { stop(); return; }
    if (!state.sim || !state.sim.makespan) return;
    if (state.clock >= state.sim.makespan) state.clock = 0;
    el.play.textContent = '❚❚ pause';
    var interval = Math.max(40, 1000 / state.speed);
    state.timer = setInterval(function () {
      state.clock += 1;
      lightUpTo(state.sim, state.clock);
      drawQueue(state.sim, state.clock);
      if (state.clock >= state.sim.makespan) { stop(); }
    }, interval);
  }

  /* ---------------- wire up ---------------- */
  function init() {
    el.pills = $('algoPills'); el.note = $('algoNote'); el.table = $('procTable');
    el.preset = $('preset'); el.quantum = $('quantum'); el.speed = $('speed');
    el.lane = $('ganttLane'); el.axis = $('ganttAxis'); el.playhead = $('playhead');
    el.queue = $('queueVis'); el.clock = $('clockOut'); el.results = $('schedResults');
    el.stats = $('schedStats'); el.play = $('playBtn');
    if (!el.pills) return;

    renderPills(); renderTable(); renderPresets();

    el.pills.addEventListener('click', function (e) {
      var b = e.target.closest('[data-algo]');
      if (!b) return;
      state.algo = b.dataset.algo;
      renderPills(); renderTable(); rebuild(false);
    });

    el.table.addEventListener('input', function (e) {
      var t = e.target;
      if (!t.dataset || !t.dataset.p) return;
      var i = Number(t.dataset.i);
      var v = Math.max(t.dataset.p === 'bt' ? 1 : 0, Number(t.value) || 0);
      if (t.dataset.p === 'at') state.procs[i][1] = v;
      if (t.dataset.p === 'bt') state.procs[i][2] = v;
      if (t.dataset.p === 'pr') state.procs[i][3] = v;
      rebuild(false);
    });

    el.table.addEventListener('click', function (e) {
      var b = e.target.closest('[data-p-del]');
      if (!b) return;
      state.procs.splice(Number(b.dataset.pDel), 1);
      if (!state.procs.length) state.procs = [['P1', 0, 1, 0]];
      renderTable(); rebuild(false);
    });

    document.querySelector('[data-proc-add]').addEventListener('click', function () {
      state.procs.push(['P' + (state.procs.length + 1), 0, 4, 1]);
      renderTable(); rebuild(false);
    });
    document.querySelector('[data-proc-clear]').addEventListener('click', function () {
      state.procs = [['P1', 0, 4, 1]];
      renderTable(); rebuild(false);
    });

    el.preset.addEventListener('change', function () {
      var p = PRESETS[Number(el.preset.value)];
      if (!p) return;
      state.procs = p.procs.map(function (r) { return r.slice(); });
      state.algo = p.algo;
      state.quantum = p.q;
      el.quantum.value = p.q;
      renderPills(); renderTable(); rebuild(false);
      el.preset.value = '';
    });

    el.quantum.addEventListener('input', function () {
      state.quantum = Math.max(1, Number(el.quantum.value) || 1);
      rebuild(false);
    });
    el.speed.addEventListener('input', function () {
      state.speed = Math.max(1, Number(el.speed.value) || 6);
      if (state.timer) { stop(); play(); }
    });

    el.play.addEventListener('click', play);
    $('stepBtn').addEventListener('click', function () {
      stop();
      if (!state.sim) return;
      state.clock = Math.min(state.sim.makespan, state.clock + 1);
      lightUpTo(state.sim, state.clock);
      drawQueue(state.sim, state.clock);
    });
    $('resetBtn').addEventListener('click', function () { stop(); state.clock = 0; rebuild(false); });

    rebuild(false);
  }

  window.OSA = window.OSA || {};
  window.OSA.cpu = { simulate: simulate, init: init, PALETTE: PALETTE };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
