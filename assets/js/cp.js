/* ==========================================================================
   Competitive programming page: rating chart, difficulty chart, notebook viewer.
   Data: assets/data/cf.json (refresh with tools/build_cf_data.py).
   ========================================================================== */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var C = {};
  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    ['accent', 'spark', 'text', 'text-mid', 'text-light', 'muted', 'border', 'border-strong', 'surface', 'card', 'bg'].forEach(function (k) {
      C[k] = cs.getPropertyValue('--' + k).trim();
    });
    C.dark = document.documentElement.getAttribute('data-theme') === 'dark';
  }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, attrs) {
    var t = el('text', Object.assign({ x: x, y: y }, attrs || {}), parent);
    t.textContent = s; return t;
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function nice(d) { var p = d.split('-'); return MONTHS[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; }
  function fmtInt(n) { return n.toLocaleString('en-US'); }

  /* Codeforces rank colours (the site's own convention), as faint background bands */
  var TIERS = [
    [0, 1200, 'Newbie', '#cccccc'], [1200, 1400, 'Pupil', '#77ff77'], [1400, 1600, 'Specialist', '#77ddbb'],
    [1600, 1900, 'Expert', '#aaaaff'], [1900, 2100, 'Candidate Master', '#ff88ff'], [2100, 2300, 'Master', '#ffcc88'],
    [2300, 2400, 'International Master', '#ffbb55'], [2400, 4000, 'Grandmaster', '#ff7777']
  ];

  function tooltip(box) {
    var t = box.querySelector('.chart-tip');
    if (!t) { t = document.createElement('div'); t.className = 'chart-tip'; t.hidden = true; box.appendChild(t); }
    return t;
  }
  function placeTip(tip, box, x, y) {
    tip.hidden = false;
    var bw = box.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
    var left = x + 14; if (left + tw > bw - 4) left = x - tw - 14; if (left < 4) left = 4;
    var top = y - th - 12; if (top < 4) top = y + 16;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }

  /* ---------------- rating history (one series, line) ---------------- */
  function ratingChart(box, D) {
    var rows = D.rating_history;
    var svgOld = box.querySelector('svg'); if (svgOld) svgOld.remove();
    var W = box.clientWidth, H = Math.max(260, Math.min(340, W * 0.45));
    var m = { l: 46, r: W < 560 ? 12 : 120, t: 18, b: 30 };
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img',
      'aria-label': 'Codeforces rating over time, ' + rows.length + ' rated contests from ' + nice(rows[0][0]) + ' to ' + nice(rows[rows.length - 1][0]) + '. Peak ' + D.peak[1] + ' on ' + nice(D.peak[0]) + '.' });
    box.insertBefore(svg, box.firstChild);
    var t0 = Date.parse(rows[0][0]), t1 = Date.parse(rows[rows.length - 1][0]), span = t1 - t0;
    t0 -= span * 0.02; t1 += span * 0.02;
    var rmin = Math.min.apply(null, rows.map(function (r) { return r[1]; })), rmax = Math.max.apply(null, rows.map(function (r) { return r[1]; }));
    var y0 = Math.floor((rmin - 60) / 100) * 100, y1 = Math.ceil((rmax + 60) / 100) * 100;
    var X = function (d) { return m.l + (Date.parse(d) - t0) / (t1 - t0) * (W - m.l - m.r); };
    var Y = function (v) { return m.t + (y1 - v) / (y1 - y0) * (H - m.t - m.b); };
    // bands
    TIERS.forEach(function (t) {
      var a = Math.max(t[0], y0), b = Math.min(t[1], y1);
      if (b <= a) return;
      el('rect', { x: m.l, y: Y(b), width: W - m.l - m.r, height: Y(a) - Y(b), fill: t[3], 'fill-opacity': C.dark ? 0.13 : 0.32 }, svg);
      if (m.r > 60) txt(svg, W - m.r + 8, (Y(a) + Y(b)) / 2 + 3.5, t[2], { 'font-size': 10.5, fill: C['text-light'], 'font-family': 'IBM Plex Mono, monospace' });
    });
    // y ticks at tier boundaries
    TIERS.forEach(function (t) {
      if (t[0] <= y0 || t[0] >= y1) return;
      el('line', { x1: m.l, x2: W - m.r, y1: Y(t[0]), y2: Y(t[0]), stroke: C.border, 'stroke-width': 1 }, svg);
      txt(svg, m.l - 8, Y(t[0]) + 4, String(t[0]), { 'text-anchor': 'end', 'font-size': 11, fill: C['text-light'], 'font-variant-numeric': 'tabular-nums' });
    });
    // x ticks: years
    var ya = new Date(rows[0][0]).getFullYear() + 1, yb = new Date(rows[rows.length - 1][0]).getFullYear();
    for (var yr = ya; yr <= yb; yr++) {
      var xx = X(yr + '-01-01');
      el('line', { x1: xx, x2: xx, y1: H - m.b, y2: H - m.b + 4, stroke: C['border-strong'] }, svg);
      txt(svg, xx, H - m.b + 17, String(yr), { 'text-anchor': 'middle', 'font-size': 11, fill: C['text-light'] });
    }
    el('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: C['border-strong'] }, svg);
    // line
    var d = rows.map(function (r, i) { return (i ? 'L' : 'M') + X(r[0]).toFixed(1) + ' ' + Y(r[1]).toFixed(1); }).join('');
    el('path', { d: d, fill: 'none', stroke: C.text, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    // peak + latest, the only direct labels
    var pk = D.peak, last = rows[rows.length - 1];
    el('circle', { cx: X(pk[0]), cy: Y(pk[1]), r: 5, fill: C.spark, stroke: C.card, 'stroke-width': 2 }, svg);
    txt(svg, X(pk[0]) - 8, Y(pk[1]) - 9, 'Peak ' + pk[1], { 'text-anchor': 'end', 'font-size': 12, 'font-weight': 600, fill: C.text });
    el('circle', { cx: X(last[0]), cy: Y(last[1]), r: 4, fill: C.text, stroke: C.card, 'stroke-width': 2 }, svg);
    if (m.r > 60) txt(svg, X(last[0]) + 8, Y(last[1]) + 16, 'Last ' + last[1], { 'font-size': 11, fill: C['text-mid'] });
    // hover layer
    var cross = el('line', { y1: m.t, y2: H - m.b, stroke: C['text-light'], 'stroke-width': 1, visibility: 'hidden' }, svg);
    var dot = el('circle', { r: 5, fill: C.accent, stroke: C.card, 'stroke-width': 2, visibility: 'hidden' }, svg);
    var hit = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' }, svg);
    var tip = tooltip(box), xs = rows.map(function (r) { return X(r[0]); });
    function show(i, ev) {
      var r = rows[i];
      cross.setAttribute('x1', xs[i]); cross.setAttribute('x2', xs[i]); cross.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', xs[i]); dot.setAttribute('cy', Y(r[1])); dot.setAttribute('visibility', 'visible');
      var delta = r[2] === null ? 'first rated round' : (r[2] > 0 ? '+' : '') + r[2];
      tip.innerHTML = '<b>' + r[1] + '</b> <span class="d ' + (r[2] > 0 ? 'up' : r[2] < 0 ? 'down' : '') + '">' + delta + '</span>' +
        '<span class="n">' + r[5] + '</span><span class="m">' + nice(r[0]) + ' · rank ' + fmtInt(r[3]) + '</span>';
      placeTip(tip, box, xs[i], Y(r[1]));
    }
    function nearest(px) {
      var lo = 0, hi = xs.length - 1;
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (xs[mid] < px) lo = mid; else hi = mid; }
      return px - xs[lo] < xs[hi] - px ? lo : hi;
    }
    hit.addEventListener('pointermove', function (e) { var r = svg.getBoundingClientRect(); show(nearest(e.clientX - r.left), e); });
    hit.addEventListener('pointerleave', function () { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tip.hidden = true; });
  }

  /* ---------------- solved by difficulty (one series, columns) ---------------- */
  function difficultyChart(box, D) {
    var rows = D.difficulty;
    var svgOld = box.querySelector('svg'); if (svgOld) svgOld.remove();
    var W = box.clientWidth, H = 230, m = { l: 40, r: 8, t: 22, b: 30 };
    var svg = el('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img',
      'aria-label': 'Codeforces problems solved by difficulty rating, from 800 to ' + rows[rows.length - 1][0] + '.' });
    box.insertBefore(svg, box.firstChild);
    var vmax = Math.max.apply(null, rows.map(function (r) { return r[1]; }));
    var top = Math.ceil(vmax / 100) * 100;
    var slot = (W - m.l - m.r) / rows.length, bw = Math.min(24, slot - 2);
    var Y = function (v) { return m.t + (top - v) / top * (H - m.t - m.b); };
    for (var g = 0; g <= top; g += 100) {
      el('line', { x1: m.l, x2: W - m.r, y1: Y(g), y2: Y(g), stroke: g ? C.border : C['border-strong'], 'stroke-width': 1 }, svg);
      txt(svg, m.l - 8, Y(g) + 4, String(g), { 'text-anchor': 'end', 'font-size': 11, fill: C['text-light'] });
    }
    var tip = tooltip(box);
    rows.forEach(function (r, i) {
      var x = m.l + i * slot + (slot - bw) / 2, y = Y(r[1]), h = H - m.b - y, rad = Math.min(4, h);
      var p = 'M' + x + ' ' + (H - m.b) + 'V' + (y + rad) + 'Q' + x + ' ' + y + ' ' + (x + rad) + ' ' + y +
        'H' + (x + bw - rad) + 'Q' + (x + bw) + ' ' + y + ' ' + (x + bw) + ' ' + (y + rad) + 'V' + (H - m.b) + 'Z';
      var bar = el('path', { d: p, fill: C.accent }, svg);
      if (r[0] % 400 === 0 || rows.length < 12) txt(svg, x + bw / 2, H - m.b + 17, String(r[0]), { 'text-anchor': 'middle', 'font-size': 10.5, fill: C['text-light'] });
      var hitr = el('rect', { x: m.l + i * slot, y: m.t, width: slot, height: H - m.t - m.b, fill: 'transparent' }, svg);
      hitr.addEventListener('pointerenter', function () {
        bar.setAttribute('fill', C['accent']); bar.setAttribute('opacity', '0.75');
        tip.innerHTML = '<b>' + r[1] + '</b> problems<span class="m">rated ' + r[0] + '</span>';
        placeTip(tip, box, x + bw / 2, y);
      });
      hitr.addEventListener('pointerleave', function () { bar.setAttribute('opacity', '1'); tip.hidden = true; });
    });
    // label only the extreme
    var maxRow = rows.reduce(function (a, b) { return b[1] > a[1] ? b : a; });
    var mi = rows.indexOf(maxRow);
    txt(svg, m.l + mi * slot + slot / 2, Y(maxRow[1]) - 6, String(maxRow[1]), { 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 600, fill: C.text });
    var hard = rows[rows.length - 1];
    txt(svg, m.l + (rows.length - 1) * slot + slot / 2, Y(hard[1]) - 6, String(hard[1]), { 'text-anchor': 'middle', 'font-size': 11, fill: C['text-mid'] });
  }

  /* ---------------- data tables (the accessible view of each chart) ---------------- */
  function tables(D) {
    var rt = document.getElementById('rating-table');
    if (rt && !rt.dataset.done) {
      rt.innerHTML = '<thead><tr><th>Date</th><th>Contest</th><th>Rank</th><th>Change</th><th>Rating</th></tr></thead><tbody>' +
        D.rating_history.slice().reverse().map(function (r) {
          return '<tr><td>' + r[0] + '</td><td><a href="https://codeforces.com/contest/' + r[4] + '" target="_blank" rel="noopener">' + r[5] +
            '</a></td><td>' + fmtInt(r[3]) + '</td><td>' + (r[2] === null ? '' : (r[2] > 0 ? '+' : '') + r[2]) + '</td><td>' + r[1] + '</td></tr>';
        }).join('') + '</tbody>';
      rt.dataset.done = '1';
    }
    var dtab = document.getElementById('difficulty-table');
    if (dtab && !dtab.dataset.done) {
      dtab.innerHTML = '<thead><tr><th>Problem rating</th><th>Solved</th></tr></thead><tbody>' +
        D.difficulty.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</tbody>';
      dtab.dataset.done = '1';
    }
  }

  /* ---------------- boot charts ---------------- */
  var DATA = null;
  function renderAll() {
    if (!DATA) return;
    readColors();
    var a = document.getElementById('rating-chart'), b = document.getElementById('difficulty-chart');
    if (a) ratingChart(a, DATA);
    if (b) difficultyChart(b, DATA);
  }
  var rc = document.getElementById('rating-chart');
  if (rc) {
    fetch(rc.getAttribute('data-src')).then(function (r) { return r.json(); }).then(function (d) {
      DATA = d; tables(d); renderAll();
      document.querySelectorAll('[data-asof]').forEach(function (e) { e.textContent = nice(d.asOf); });
    }).catch(function () {
      rc.innerHTML = '<p class="chart-error">The rating chart could not load. See the <a href="https://codeforces.com/profile/Abtahi_Majeed">Codeforces profile</a>.</p>';
    });
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(renderAll, 150); });
    window.addEventListener('themechange', renderAll);
  }

  /* ---------------- notebook viewer ---------------- */
  var nb = document.getElementById('notebook');
  if (nb) {
    var img = nb.querySelector('.nb-page img'), count = nb.querySelector('.nb-count');
    var total = +nb.getAttribute('data-pages'), page = 1;
    var chips = nb.querySelectorAll('[data-page]');
    function src(p) { return 'assets/img/notebook/p-' + (p < 10 ? '0' : '') + p + '.jpg'; }
    function go(p) {
      page = Math.max(1, Math.min(total, p));
      img.src = src(page); img.alt = 'Contest handbook, page ' + page + ' of ' + total;
      nb.querySelector('.nb-page').href = src(page);
      count.textContent = 'Page ' + page + ' of ' + total;
      var cur = null;
      chips.forEach(function (c) { if (+c.getAttribute('data-page') <= page) cur = c; });
      chips.forEach(function (c) { c.setAttribute('aria-current', c === cur ? 'true' : 'false'); });
      [page - 1, page + 1].forEach(function (q) { if (q >= 1 && q <= total) { var im = new Image(); im.src = src(q); } });
    }
    nb.querySelector('[data-nb=prev]').addEventListener('click', function () { go(page - 1); });
    nb.querySelector('[data-nb=next]').addEventListener('click', function () { go(page + 1); });
    chips.forEach(function (c) { c.addEventListener('click', function () { go(+c.getAttribute('data-page')); }); });
    nb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { go(page + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { go(page - 1); e.preventDefault(); }
    });
    go(1);
  }
})();
