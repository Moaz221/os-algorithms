/* ============================================================
   deadlock.js — Banker's safety, resource-request, allocation
   graph, wait-for graph, multi-instance detection
   ============================================================ */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function row(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }
  function le(a, b) { for (var i = 0; i < a.length; i++) if (a[i] > b[i]) return false; return true; }
  function add(a, b) { return a.map(function (v, i) { return v + b[i]; }); }
  function sub(a, b) { return a.map(function (v, i) { return v - b[i]; }); }

  /* ---------------- shared model ---------------- */
  function makeState() {
    return {
      res: ['A', 'B', 'C'],
      avail: [3, 3, 2],
      alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 2], [2, 1, 1], [0, 0, 2]],
      max: [[7, 5, 3], [3, 2, 2], [9, 0, 2], [2, 2, 2], [4, 3, 3]]
    };
  }
  function needOf(S) { return S.max.map(function (m, i) { return sub(m, S.alloc[i]); }); }

  /* ---------------- matrix rendering ---------------- */
  function matrixHTML(S, opts) {
    opts = opts || {};
    var m = S.res.length, n = S.alloc.length;
    var groups = [['allocation', S.alloc, true, 'alloc']];
    if (!opts.noMax) groups.push(['max', S.max, true, 'max']);
    if (opts.need) groups.push(['need', needOf(S), false, 'need']);
    if (opts.request) groups.push(['request', S.request, true, 'request']);

    var h = '<div class="matrix"><table class="dlmatrix"><thead><tr><th class="rowlab"></th>';
    groups.forEach(function (g) { h += '<th class="grp" colspan="' + m + '">' + g[0] + '</th>'; });
    h += '</tr><tr><th class="rowlab"></th>';
    groups.forEach(function () { S.res.forEach(function (r) { h += '<th>' + r + '</th>'; }); });
    h += '</tr></thead><tbody>';

    for (var i = 0; i < n; i++) {
      h += '<tr><td class="rowlab">P' + i + '</td>';
      groups.forEach(function (g) {
        var data = g[1], editable = g[2], kind = g[3];
        for (var j = 0; j < m; j++) {
          var v = (data && data[i]) ? data[i][j] : 0;
          h += '<td>' + (editable
            ? '<input type="number" min="0" data-k="' + kind + '" data-i="' + i + '" data-j="' + j + '" value="' + v + '">'
            : '<span class="ro">' + v + '</span>') + '</td>';
        }
      });
      h += '</tr>';
    }
    h += '</tbody></table></div>';

    h += '<div class="availstrip"><span class="bitlbl">available</span>';
    for (var k = 0; k < m; k++) {
      h += '<label>' + S.res[k] + '<input type="number" min="0" data-k="avail" data-i="0" data-j="' + k + '" value="' + S.avail[k] + '"></label>';
    }
    h += '</div>';
    return h;
  }

  var getters = {};
  function bindMatrix(container, getState, onChange, key) {
    getters[key] = getState;
    if (container.dataset.bound) return;
    container.dataset.bound = '1';
    container.addEventListener('input', function (e) {
      var t = e.target;
      if (!t.dataset || !t.dataset.k) return;
      var S = getters[key]();
      var v = Math.max(0, Number(t.value) || 0);
      var i = Number(t.dataset.i), j = Number(t.dataset.j);
      if (t.dataset.k === 'alloc') S.alloc[i][j] = v;
      else if (t.dataset.k === 'max') S.max[i][j] = v;
      else if (t.dataset.k === 'request') S.request[i][j] = v;
      else if (t.dataset.k === 'avail') S.avail[j] = v;
      onChange();
    });
  }

  /* ============================================================
     BANKER'S SAFETY
     ============================================================ */
  var B = makeState();
  var bankerTimer = null, bankerSteps = null, bankerPos = 0;

  function safetyRun(S) {
    var n = S.alloc.length, m = S.res.length;
    var need = needOf(S);
    var work = S.avail.slice();
    var finish = [];
    for (var i = 0; i < n; i++) finish.push(false);
    var seq = [], log = [], guard = 0;
    while (guard++ < 500) {
      var found = -1;
      for (var a = 0; a < n; a++) {
        if (finish[a]) continue;
        if (le(need[a], work)) { found = a; break; }
      }
      if (found < 0) break;
      var before = work.slice();
      work = add(work, S.alloc[found]);
      finish[found] = true;
      seq.push(found);
      log.push({ i: found, before: before, after: work.slice(), need: need[found] });
    }
    var safe = finish.every(Boolean);
    return { safe: safe, seq: seq, log: log, finish: finish, work: work, need: need };
  }

  function renderBanker() {
    var box = $('bankerTables');
    if (!box) return;
    box.innerHTML = matrixHTML(B, { need: true });
    renderBankerResult(null);
    $('bankerSeq').innerHTML = '<span class="muted">not computed</span>';
    $('bankerLog').innerHTML = '';
    $('bankerWork').innerHTML = '';
  }

  function renderBankerResult(res) {
    var el = $('bankerWork');
    if (!res) { el.innerHTML = ''; return; }
    el.innerHTML = '<div>work after pass<b>[' + res.work.join(' ') + ']</b></div>' +
      '<div>state<b style="color:' + (res.safe ? 'var(--mint)' : 'var(--ember)') + '">' +
      (res.safe ? 'safe' : 'unsafe') + '</b></div>';
  }

  function clearBankerRun() {
    clearInterval(bankerTimer);
    bankerSteps = null; bankerPos = 0;
    $('bankerSeq').innerHTML = '<span class="muted">not computed</span>';
    $('bankerLog').innerHTML = '';
    $('bankerWork').innerHTML = '';
  }

  function bankerReveal(res, upto) {
    var log = $('bankerLog');
    log.innerHTML = res.log.slice(0, upto).map(function (s) {
      return '<div class="ok">P' + s.i + ': need [' + s.need.join(' ') + '] ≤ work [' + s.before.join(' ') +
        '] → work becomes [' + s.after.join(' ') + ']</div>';
    }).join('') || '<div class="muted">no process can finish with the available resources</div>';
    $('bankerSeq').innerHTML = res.seq.slice(0, upto).map(function (i) { return '<span class="seqcard">P' + i + '</span>'; }).join('') ||
      '<span class="muted">—</span>';
    if (upto >= res.log.length) {
      var tail = res.safe
        ? '<div class="ok">every process finished → safe state. Any order that satisfies the criteria is a valid safe sequence; the lecture\'s worked example lists P1 → P3 → P4 → P0 → P2.</div>'
        : '<div class="bad">some processes never finish → unsafe state, deadlock is possible</div>';
      log.innerHTML += tail;
      renderBankerResult(res);
    }
  }

  function bankerRun() {
    clearInterval(bankerTimer);
    var res = safetyRun(B);
    bankerSteps = res; bankerPos = 0;
    $('bankerLog').innerHTML = '';
    bankerTimer = setInterval(function () {
      bankerPos++;
      bankerReveal(res, bankerPos);
      if (bankerPos >= res.log.length) { clearInterval(bankerTimer); bankerReveal(res, res.log.length); }
    }, 420);
  }

  /* ============================================================
     RESOURCE REQUEST
     ============================================================ */
  var R = makeState();
  R.request = R.alloc.map(function () { return [0, 0, 0]; });
  R.request[1] = [1, 0, 2];

  function renderRequest() {
    var box = $('reqTables');
    if (!box) return;
    box.innerHTML = matrixHTML(R, { need: true, request: true });
    var sel = $('reqProc');
    sel.innerHTML = R.alloc.map(function (_, i) { return '<option value="' + i + '">P' + i + '</option>'; }).join('');
    sel.value = '1';
    $('reqLog').innerHTML = '';
    $('reqVerdict').innerHTML = '';
  }

  function evaluateRequest() {
    var i = Number($('reqProc').value);
    var vec = $('reqVec').value.split(/[,\s]+/).filter(Boolean).map(Number);
    var m = R.res.length;
    while (vec.length < m) vec.push(0);
    vec = vec.slice(0, m).map(function (v) { return Math.max(0, v || 0); });
    R.request[i] = vec;
    Array.prototype.forEach.call(
      document.querySelectorAll('#reqTables input[data-k="request"][data-i="' + i + '"]'),
      function (inp, j) { inp.value = vec[j]; });

    var need = needOf(R);
    var log = [];
    function line(txt, cls) { log.push('<div class="' + (cls || '') + '">' + txt + '</div>'); }

    line('P' + i + ' requests [' + vec.join(' ') + ']');

    if (!le(vec, need[i])) {
      line('request > need [' + need[i].join(' ') + '] → error: the process exceeded its maximum claim', 'bad');
      $('reqLog').innerHTML = log.join('');
      $('reqVerdict').innerHTML = '<div class="seqcard" style="border-color:rgba(255,107,61,.5);color:#ffb59f;background:var(--ember-dim)">rejected — exceeds declared maximum</div>';
      return;
    }
    line('request ≤ need [' + need[i].join(' ') + '] ✓', 'ok');

    if (!le(vec, R.avail)) {
      line('request > available [' + R.avail.join(' ') + '] → the process must wait, resources are not free', 'bad');
      $('reqLog').innerHTML = log.join('');
      $('reqVerdict').innerHTML = '<div class="seqcard" style="border-color:rgba(242,196,107,.5);color:var(--gold);background:rgba(242,196,107,.12)">held — wait for resources</div>';
      return;
    }
    line('request ≤ available [' + R.avail.join(' ') + '] ✓', 'ok');

    // pretend to allocate
    var S = {
      res: R.res.slice(),
      avail: sub(R.avail, vec),
      alloc: R.alloc.map(function (r, k) { return k === i ? add(r, vec) : r.slice(); }),
      max: R.max.map(function (r) { return r.slice(); })
    };
    var test = safetyRun(S);
    line('pretend to allocate: available becomes [' + S.avail.join(' ') + ']', '');
    test.log.forEach(function (s) {
      line('P' + s.i + ': need [' + s.need.join(' ') + '] ≤ work [' + s.before.join(' ') + '] → work [' + s.after.join(' ') + ']', 'ok');
    });

    if (test.safe) {
      line('resulting state is safe → sequence ' + test.seq.map(function (k) { return 'P' + k; }).join(' → '), 'ok');
      $('reqVerdict').innerHTML = '<div class="seqcard">granted — safe sequence ' +
        test.seq.map(function (k) { return 'P' + k; }).join(' → ') + '</div>';
    } else {
      line('resulting state is unsafe → restore the old state and let P' + i + ' wait', 'bad');
      $('reqVerdict').innerHTML = '<div class="seqcard" style="border-color:rgba(255,107,61,.5);color:#ffb59f;background:var(--ember-dim)">denied — allocation rolled back</div>';
    }
    $('reqLog').innerHTML = log.join('');
  }

  /* ============================================================
     GRAPH HELPERS
     ============================================================ */
  function svgEl(name, attrs) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  function drawEdges(svg, nodes, edges, opts) {
    opts = opts || {};
    // remove old edges
    Array.prototype.slice.call(svg.querySelectorAll('.gedge,.gedge-label,.gnode')).forEach(function (n) { n.remove(); });

    var defs = svg.querySelector('defs');
    if (!defs) {
      defs = svgEl('defs');
      var COLORS = { claim: '#6f8093', request: '#f2c46b', assign: '#5eead4', cycle: '#ff6b3d', '': '#8a97ab' };
      var out = '';
      Object.keys(COLORS).forEach(function (t) {
        out += '<marker id="arw-' + t + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">' +
          '<path d="M 0 0 L 10 5 L 0 10 z" fill="' + COLORS[t] + '"></path></marker>';
      });
      defs.innerHTML = out;
      svg.appendChild(defs);
    }

    edges.forEach(function (e) {
      var a = nodes[e.from], b = nodes[e.to];
      if (!a || !b) return;
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / len, uy = dy / len;
      var r1 = a.r || 26, r2 = b.r || 26;
      var x1 = a.x + ux * r1, y1 = a.y + uy * r1;
      var x2 = b.x - ux * r2, y2 = b.y - uy * r2;
      var line = svgEl('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: 'gedge ' + (e.type || '') });
      line.style.markerEnd = 'url(#arw-' + (e.type || '') + ')';
      svg.appendChild(line);
    });

    Object.keys(nodes).forEach(function (k) {
      var n = nodes[k];
      var g = svgEl('g', { class: 'gnode' + (n.cls ? ' ' + n.cls : '') });
      g.dataset.id = k;
      if (n.rect) {
        g.appendChild(svgEl('rect', { x: n.x - 34, y: n.y - 22, width: 68, height: 44, rx: 8 }));
      } else {
        g.appendChild(svgEl('circle', { cx: n.x, cy: n.y, r: n.r }));
      }
      var t = svgEl('text', { x: n.x, y: n.y });
      t.textContent = n.label;
      g.appendChild(t);
      svg.appendChild(g);
      if (opts.onNode) {
        g.addEventListener('click', function () { opts.onNode(k); });
      }
    });
  }

  function findCycle(nodes, edges) {
    var adj = {};
    Object.keys(nodes).forEach(function (k) { adj[k] = []; });
    edges.forEach(function (e) { if (adj[e.from]) adj[e.from].push(e.to); });
    var color = {}, stack = [], cycle = null;
    function dfs(u) {
      color[u] = 1; stack.push(u);
      for (var i = 0; i < adj[u].length; i++) {
        var v = adj[u][i];
        if (color[v] === 1) {
          var idx = stack.indexOf(v);
          cycle = stack.slice(idx).concat([v]);
          return true;
        }
        if (!color[v] && dfs(v)) return true;
      }
      stack.pop(); color[u] = 2;
      return false;
    }
    var keys = Object.keys(nodes);
    for (var i = 0; i < keys.length; i++) if (!color[keys[i]] && dfs(keys[i])) break;
    return cycle;
  }

  /* ============================================================
     RESOURCE-ALLOCATION GRAPH ALGORITHM
     ============================================================ */
  var ragNodes, ragEdges, ragLog;

  function ragReset() {
    ragNodes = {
      P1: { x: 110, y: 80, r: 28, label: 'P1' },
      R1: { x: 300, y: 80, r: 30, rect: true, label: 'R1' },
      R3: { x: 300, y: 200, r: 30, rect: true, label: 'R3' },
      P3: { x: 530, y: 200, r: 28, label: 'P3' },
      R2: { x: 300, y: 320, r: 30, rect: true, label: 'R2' },
      P2: { x: 110, y: 320, r: 28, label: 'P2' }
    };
    ragEdges = [
      { from: 'P1', to: 'R2', type: 'claim' },
      { from: 'P1', to: 'R3', type: 'claim' },
      { from: 'P2', to: 'R3', type: 'claim' },
      { from: 'P3', to: 'R1', type: 'claim' },
      { from: 'P3', to: 'R2', type: 'claim' },
      { from: 'R1', to: 'P1', type: 'assign' },
      { from: 'R2', to: 'P2', type: 'assign' }
    ];
    ragLog = ['graph loaded: R1 held by P1, R2 held by P2, R3 free — dashed edges are claims'];
    ragDraw();
  }

  function ragDraw() {
    var svg = $('ragSvg');
    if (!svg) return;
    if (!ragNodes) ragReset();
    drawEdges(svg, ragNodes, ragEdges);
    var sel = $('ragProc');
    sel.innerHTML = ['P1', 'P2', 'P3'].map(function (p) { return '<option>' + p + '</option>'; }).join('');
    var rs = $('ragRes');
    rs.innerHTML = ['R1', 'R2', 'R3'].map(function (r) { return '<option>' + r + '</option>'; }).join('');
    rs.value = 'R3';
    renderRagLog();
  }

  function renderRagLog() {
    var box = $('ragLog');
    if (!box) return;
    box.innerHTML = ragLog.map(function (l) {
      var cls = l.indexOf('denied') === 0 ? 'bad' : l.indexOf('granted') === 0 ? 'ok' : '';
      return '<div class="' + cls + '">' + l + '</div>';
    }).join('');
    box.scrollTop = box.scrollHeight;
  }

  function ragRequest() {
    var p = $('ragProc').value, r = $('ragRes').value;
    ragLog.push(p + ' requests ' + r);

    var holder = ragEdges.filter(function (e) { return e.type === 'assign' && e.from === r; })[0];
    if (holder) {
      ragLog.push('denied: ' + r + ' is held by ' + holder.to + ' — ' + p + ' must wait');
      ragEdges = ragEdges.filter(function (e) { return !(e.type === 'request' && e.from === p); });
      ragEdges.push({ from: p, to: r, type: 'request' });
      ragDraw();
      return;
    }

    var claim = ragEdges.filter(function (e) { return e.type === 'claim' && e.from === p && e.to === r; })[0];
    if (!claim) {
      ragLog.push('denied: no claim edge ' + p + ' → ' + r + ' — resources must be claimed a priori');
      ragDraw();
      return;
    }

    // pretend: claim -> assignment, then look for a cycle
    var test = ragEdges.filter(function (e) { return !(e.from === p && e.to === r); });
    test.push({ from: r, to: p, type: 'assign' });
    var cyc = findCycle(ragNodes, test);

    if (cyc) {
      ragLog.push('denied: converting the claim to an assignment creates a cycle ' + cyc.join(' → '));
      ragEdges = ragEdges.filter(function (e) { return !(e.type === 'request' && e.from === p); });
      ragEdges.push({ from: p, to: r, type: 'request' });
      ragDraw();
      return;
    }
    ragEdges = test;
    ragLog.push('granted: no cycle forms, ' + r + ' assigned to ' + p);
    ragDraw();
  }

  /* ============================================================
     WAIT-FOR GRAPH
     ============================================================ */
  var wfNodes, wfEdges, wfSel = null;

  function wfReset(example) {
    wfNodes = {
      P1: { x: 320, y: 70, r: 28, label: 'P1' },
      P2: { x: 520, y: 200, r: 28, label: 'P2' },
      P3: { x: 320, y: 330, r: 28, label: 'P3' },
      P4: { x: 120, y: 200, r: 28, label: 'P4' }
    };
    wfEdges = example ? [
      { from: 'P1', to: 'P2' }, { from: 'P2', to: 'P3' }, { from: 'P3', to: 'P1' }, { from: 'P4', to: 'P2' }
    ] : [
      { from: 'P1', to: 'P2' }, { from: 'P2', to: 'P3' }
    ];
    wfSel = null;
    wfDraw();
  }

  function wfDraw() {
    var svg = $('wfSvg');
    if (!svg) return;
    if (!wfNodes) wfReset(false);
    var nodes = JSON.parse(JSON.stringify(wfNodes));
    Object.keys(nodes).forEach(function (k) { nodes[k].cls = ''; });
    var cyc = findCycle(wfNodes, wfEdges);
    var cycleSet = {};
    if (cyc) cyc.forEach(function (k) { cycleSet[k] = true; });

    Object.keys(nodes).forEach(function (k) { if (cycleSet[k]) nodes[k].cls = 'dead'; });

    var edges = wfEdges.map(function (e) {
      var inCycle = cyc && cyc.indexOf(e.from) >= 0 && cyc.indexOf(e.to) >= 0 &&
        Math.abs(cyc.indexOf(e.from) - cyc.indexOf(e.to)) === 1;
      return { from: e.from, to: e.to, type: inCycle ? 'cycle' : '' };
    });

    drawEdges(svg, nodes, edges, { onNode: function (k) { wfClick(k); } });
    renderWfLog(cyc);
  }

  function renderWfLog(cyc) {
    var box = $('wfLog');
    if (!box) return;
    var out = [];
    out.push('<div>edges: ' + (wfEdges.length ? wfEdges.map(function (e) { return e.from + '→' + e.to; }).join(', ') : 'none') + '</div>');
    if (wfSel) out.push('<div>selected ' + wfSel + ' — click the process it waits for</div>');
    if (cyc) {
      out.push('<div class="bad">cycle found: ' + cyc.join(' → ') + ' — deadlock</div>');
    } else {
      out.push('<div class="ok">no cycle — no deadlock</div>');
    }
    box.innerHTML = out.join('');
  }

  function wfClick(k) {
    if (!wfSel) { wfSel = k; wfDraw(); return; }
    if (wfSel === k) { wfSel = null; wfDraw(); return; }
    var exists = wfEdges.some(function (e) { return e.from === wfSel && e.to === k; });
    if (!exists) wfEdges.push({ from: wfSel, to: k });
    wfSel = null;
    wfDraw();
  }

  /* ============================================================
     DETECTION ALGORITHM
     ============================================================ */
  var D = {
    res: ['A', 'B', 'C'],
    avail: [0, 0, 0],
    alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 3], [2, 1, 1], [0, 0, 2]],
    request: [[0, 0, 0], [2, 0, 2], [0, 0, 0], [1, 0, 0], [0, 0, 2]]
  };
  var detTimer = null;

  function detectionRun(S) {
    var n = S.alloc.length, m = S.res.length;
    var work = S.avail.slice();
    var finish = S.alloc.map(function (r) { return r.every(function (v) { return v === 0; }); });
    var log = [], seq = [], guard = 0;
    while (guard++ < 500) {
      var found = -1;
      for (var i = 0; i < n; i++) {
        if (finish[i]) continue;
        if (le(S.request[i], work)) { found = i; break; }
      }
      if (found < 0) break;
      var before = work.slice();
      work = add(work, S.alloc[found]);
      finish[found] = true;
      seq.push(found);
      log.push({ i: found, before: before, after: work.slice(), req: S.request[found] });
    }
    var dead = [];
    for (var k = 0; k < n; k++) if (!finish[k]) dead.push(k);
    return { log: log, seq: seq, work: work, dead: dead, finish: finish };
  }

  function renderDet() {
    var box = $('detTables');
    if (!box) return;
    box.innerHTML = matrixHTML(D, { noMax: true, request: true });
    $('detLog').innerHTML = '';
    $('detSeq').innerHTML = '<span class="muted">not computed</span>';
    $('detWork').innerHTML = '';
  }

  function detReveal(res, upto) {
    var log = $('detLog');
    var rows = res.log.slice(0, upto).map(function (s) {
      return '<div class="ok">P' + s.i + ': request [' + s.req.join(' ') + '] ≤ work [' + s.before.join(' ') +
        '] → work [' + s.after.join(' ') + ']</div>';
    });
    if (!rows.length) rows.push('<div class="muted">no process can be finished with the available resources</div>');
    if (upto >= res.log.length) {
      if (res.dead.length) {
        rows.push('<div class="bad">P' + res.dead.join(', P') + ' cannot finish → the system is deadlocked</div>');
      } else {
        rows.push('<div class="ok">every process finished → no deadlock</div>');
      }
    }
    log.innerHTML = rows.join('');
    $('detSeq').innerHTML = (res.dead.length
      ? res.dead.map(function (i) { return '<span class="seqcard" style="border-color:rgba(255,107,61,.5);color:#ffb59f;background:var(--ember-dim)">P' + i + '</span>'; }).join('')
      : '<span class="muted">none</span>');
    $('detWork').innerHTML = '<div>work after pass<b>[' + res.work.join(' ') + ']</b></div>';
  }

  function detRun(animate) {
    clearInterval(detTimer);
    var res = detectionRun(D);
    if (!animate) { detReveal(res, res.log.length + 1); return; }
    var pos = 0;
    detTimer = setInterval(function () {
      pos++;
      detReveal(res, pos);
      if (pos >= res.log.length) { clearInterval(detTimer); detReveal(res, res.log.length); }
    }, 420);
  }

  /* ============================================================
     PANEL SWITCHING + WIRING
     ============================================================ */
  var NOTES = {
    banker: 'Each process declares its maximum claim in advance. The safety algorithm asks a single question: is there an order in which every process can finish with what is available now plus what the finished ones release?',
    request: 'A request is granted only if it passes three checks and the state that would result from granting it is still safe. If it is not, the allocation is rolled back and the process waits.',
    rag: 'With one instance per resource type, a request edge is converted to an assignment edge only if the conversion creates no cycle. Claim edges — dashed — are the resources a process may ask for later.',
    waitfor: 'The resource-allocation graph collapses into a wait-for graph when every resource has a single instance. A cycle there is not a possibility of deadlock: it is deadlock.',
    detect: 'The detection algorithm does not ask whether the system could be safe; it asks whether it is. Processes whose requests can be met are finished and their resources released, and whatever is left over is the deadlocked set.'
  };

  function switchPanel(key) {
    document.querySelectorAll('.dl-panel').forEach(function (p) {
      p.hidden = p.dataset.panel !== key;
    });
    document.querySelectorAll('[data-dl]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.dl === key);
    });
    $('dlNote').textContent = NOTES[key];
    if (key === 'rag') ragDraw();
    if (key === 'waitfor') wfDraw();
  }

  function init() {
    var pills = $('dlPills');
    if (!pills) return;

    pills.addEventListener('click', function (e) {
      var b = e.target.closest('[data-dl]');
      if (b) switchPanel(b.dataset.dl);
    });

    // banker
    renderBanker();
    bindMatrix($('bankerTables'), function () { return B; }, clearBankerRun, 'banker');
    $('bankerRunBtn').addEventListener('click', bankerRun);
    $('bankerStepBtn').addEventListener('click', function () {
      clearInterval(bankerTimer);
      if (!bankerSteps) { bankerSteps = safetyRun(B); bankerPos = 0; }
      bankerPos = Math.min(bankerSteps.log.length, bankerPos + 1);
      bankerReveal(bankerSteps, bankerPos);
    });
    document.querySelector('[data-banker-reset]').addEventListener('click', function () {
      B = makeState(); bankerSteps = null; bankerPos = 0;
      renderBanker();
    });
    document.querySelector('[data-banker-add]').addEventListener('click', function () {
      B.alloc.push(row(B.res.length));
      B.max.push([1, 1, 1]);
      renderBanker();
    });

    // request
    renderRequest();
    bindMatrix($('reqTables'), function () { return R; }, function () { }, 'req');
    $('reqBtn').addEventListener('click', evaluateRequest);
    $('reqReset').addEventListener('click', function () {
      R = makeState();
      R.request = R.alloc.map(function () { return [0, 0, 0]; });
      R.request[1] = [1, 0, 2];
      renderRequest();
    });

    // rag
    ragReset();
    $('ragRequest').addEventListener('click', ragRequest);
    $('ragReset').addEventListener('click', ragReset);

    // wait-for
    wfReset(false);
    $('wfReset').addEventListener('click', function () { wfReset(false); });
    $('wfExample').addEventListener('click', function () { wfReset(true); });

    // detection
    renderDet();
    bindMatrix($('detTables'), function () { return D; }, function () { }, 'det');
    $('detRunBtn').addEventListener('click', function () { detRun(true); });
    var d36 = $('det36');
    if (d36) d36.addEventListener('click', function () {
      D.request[2] = [0, 0, 1];
      renderDet();
      $('detLog').innerHTML = '<div>state changed: P2 now requests one more instance of C</div>';
      detRun(false);
    });
    $('detStepBtn').addEventListener('click', function () {
      clearInterval(detTimer);
      var res = detectionRun(D);
      detReveal(res, res.log.length + 1);
    });
    document.querySelector('[data-det-reset]').addEventListener('click', function () {
      D = {
        res: ['A', 'B', 'C'], avail: [0, 0, 0],
        alloc: [[0, 1, 0], [2, 0, 0], [3, 0, 3], [2, 1, 1], [0, 0, 2]],
        request: [[0, 0, 0], [2, 0, 2], [0, 0, 0], [1, 0, 0], [0, 0, 2]]
      };
      renderDet();
    });
    document.querySelector('[data-det-add]').addEventListener('click', function () {
      D.alloc.push(row(D.res.length));
      D.request.push(row(D.res.length));
      renderDet();
    });

    switchPanel('banker');
  }

  window.OSA = window.OSA || {};
  window.OSA.deadlock = { init: init, safetyRun: safetyRun, detectionRun: detectionRun };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
