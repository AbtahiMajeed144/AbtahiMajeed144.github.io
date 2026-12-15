/* ==========================================================================
   Favourite problem: shortest path on a frustum that winds N times.
   Left: the frustum in 3D (drag to rotate). Right: the unrolled surface.
   Pure canvas, no libraries.
   ========================================================================== */
(function () {
  'use strict';
  var root = document.getElementById('cone-lab');
  if (!root) return;
  var TAU = Math.PI * 2;
  var c3 = document.getElementById('cone-3d'), c2 = document.getElementById('cone-flat');
  var g3 = c3.getContext('2d'), g2 = c2.getContext('2d');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var DEFAULTS = { r1: 0.9, r2: 2.0, h: 3.2, n: 1, ta: 25, za: 0.12, tb: 235, zb: 0.8 };
  var form = root.querySelector('form');
  function field(k) { return form.elements[k]; }
  function setDefaults() { Object.keys(DEFAULTS).forEach(function (k) { field(k).value = DEFAULTS[k]; }); }

  /* ---------------- geometry ---------------- */
  function readParams() {
    var r1 = +field('r1').value, r2 = +field('r2').value;
    if (r1 <= 0 && r2 <= 0) { r2 = 0.05; }
    return {
      rt: r1, rb: r2, h: +field('h').value, N: Math.round(+field('n').value),
      A: { th: +field('ta').value * Math.PI / 180, t: +field('za').value },
      B: { th: +field('tb').value * Math.PI / 180, t: +field('zb').value }
    };
  }

  function solveOne(P, dir, dth) {
    var rb = P.rb, rt = P.rt, h = P.h, A = P.A, B = P.B, samples = [], res;
    if (Math.abs(rb - rt) < 1e-6) {                       // cylinder: unrolls to a strip
      var r = rb, X = r * dth, Y = (B.t - A.t) * h;
      res = { len: Math.hypot(X, Y), straight: true, arc: 0, cyl: true, r: r, X: X };
      for (var i = 0; i <= 160; i++) {
        var u = i / 160;
        samples.push({ th: A.th + dir * dth * u, t: A.t + (B.t - A.t) * u, fx: X * u, fy: h * (A.t + (B.t - A.t) * u) });
      }
    } else {                                              // frustum or full cone: unrolls to a ring sector
      var L = Math.hypot(h, rb - rt), k = Math.abs(rb - rt) / L;
      var R = Math.min(rb, rt) / k, Rbig = Math.max(rb, rt) / k;
      var rho = function (t) { return (rb + (rt - rb) * t) / k; };
      var pA = rho(A.t), pB = rho(B.t), D = dth * k;
      var aA = R > 0 ? Math.acos(Math.min(1, R / pA)) : Math.PI / 2;
      var aB = R > 0 ? Math.acos(Math.min(1, R / pB)) : Math.PI / 2;
      var pts = [];                                        // (rho, phi) along the path in the unrolled cover
      var seg = function (x0, y0, x1, y1, base, n) {
        for (var j = 0; j <= n; j++) {
          var u = j / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
          var rr = Math.hypot(x, y);
          pts.push([rr, base + (rr < 1e-9 ? (j === 0 ? 0 : (pts.length ? pts[pts.length - 1][1] - base : 0)) : Math.atan2(y, x))]);
        }
      };
      if (D <= aA + aB + 1e-12) {
        res = { len: Math.sqrt(Math.max(0, pA * pA + pB * pB - 2 * pA * pB * Math.cos(D))), straight: true, arc: 0 };
        seg(pA, 0, pB * Math.cos(D), pB * Math.sin(D), 0, 160);
      } else {
        var arc = D - aA - aB;
        res = { len: Math.sqrt(Math.max(0, pA * pA - R * R)) + Math.sqrt(Math.max(0, pB * pB - R * R)) + R * arc, straight: false, arc: arc / k };
        seg(pA, 0, R * Math.cos(aA), R * Math.sin(aA), 0, 60);
        var na = Math.max(2, Math.ceil(arc / 0.04));
        for (var j2 = 1; j2 <= na; j2++) pts.push([R, aA + arc * j2 / na]);
        var base = D - aB;                                  // last leg, computed in a frame rotated to the tangent point
        seg(R, 0, pB * Math.cos(aB), pB * Math.sin(aB), base, 60);
        if (R === 0) {                                      // full cone: the path runs through the apex
          for (var q = 0; q < pts.length; q++) if (pts[q][0] < 1e-9) pts[q][1] = q < 62 ? 0 : D;
        }
      }
      pts.forEach(function (p) {
        var r = p[0] * k;
        samples.push({ th: A.th + dir * p[1] / k, t: (r - rb) / (rt - rb), rho: p[0], phi: p[1] });
      });
      res.k = k; res.R = R; res.Rbig = Rbig; res.D = D; res.pA = pA; res.pB = pB;
    }
    res.dir = dir; res.dth = dth; res.samples = samples;
    return res;
  }

  function solve(P) {
    var d = ((P.B.th - P.A.th) % TAU + TAU) % TAU;
    var ccw = solveOne(P, +1, d + TAU * P.N);
    var cw = solveOne(P, -1, (d === 0 ? 0 : TAU - d) + TAU * P.N);
    var best = cw.len < ccw.len - 1e-9 ? cw : ccw;
    return { best: best, other: best === ccw ? cw : ccw, ccw: ccw, cw: cw };
  }

  /* ---------------- colours ---------------- */
  var C = {};
  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    ['accent', 'spark', 'text', 'text-light', 'muted', 'border-strong', 'surface', 'card'].forEach(function (k) {
      C[k] = cs.getPropertyValue('--' + k).trim();
    });
  }
  function hexToRgb(hx) {
    hx = hx.replace('#', '');
    if (hx.length === 3) hx = hx.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(hx, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, u) {
    var A = hexToRgb(a), B = hexToRgb(b);
    return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(A[i] + (B[i] - A[i]) * u); }).join(',') + ')';
  }
  function rgba(hx, al) { var c = hexToRgb(hx); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + al + ')'; }

  /* ---------------- canvas sizing ---------------- */
  var dpr = 1;
  function fit(cv) {
    var r = cv.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.max(1, Math.round(r.width * dpr));
    cv.height = Math.max(1, Math.round(r.height * dpr));
  }

  /* ---------------- 3D view ---------------- */
  var view = { yaw: -0.5, pitch: 0.38, dragging: false, spin: !reduceMotion };
  var revealed = false;                                     // the route and the unrolled view stay hidden until asked for
  function draw3D(P, S) {
    var W = c3.width, H = c3.height, g = g3;
    g.clearRect(0, 0, W, H);
    var rb = P.rb, rt = P.rt, h = P.h;
    var span = Math.max(2 * Math.max(rb, rt), h) * 1.25;
    var s = Math.min(W, H) / span, cx = W / 2, cy = H / 2 + 0.06 * H;
    var cyw = Math.cos(view.yaw), syw = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    function proj(x, y, z) {
      y -= h / 2;
      var x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
      var y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
      return [cx + x1 * s, cy - y2 * s, z2];
    }
    function facing(th) {                                    // outward normal toward the viewer?
      var nx = h * Math.cos(th), ny = rb - rt, nz = h * Math.sin(th);
      var z1 = -nx * syw + nz * cyw;
      return ny * sp + z1 * cp;
    }
    function pt(th, t) { var r = rb + (rt - rb) * t; return proj(r * Math.cos(th), h * t, r * Math.sin(th)); }

    // surface strips, back first
    var M = 72, strips = [];
    for (var i = 0; i < M; i++) {
      var a0 = i / M * TAU, a1 = (i + 1) / M * TAU, am = (a0 + a1) / 2;
      strips.push({ a0: a0, a1: a1, f: facing(am) });
    }
    function strip(st, alpha) {
      var p = [pt(st.a0, 0), pt(st.a1, 0), pt(st.a1, 1), pt(st.a0, 1)];
      g.beginPath(); g.moveTo(p[0][0], p[0][1]);
      for (var j = 1; j < 4; j++) g.lineTo(p[j][0], p[j][1]);
      g.closePath(); g.fillStyle = rgba(C.accent, alpha); g.fill();
    }
    strips.forEach(function (st) { if (st.f <= 0) strip(st, 0.05); });

    // hidden part of the path
    var smp = S.best.samples, n = smp.length;
    var P3 = smp.map(function (q) { return pt(q.th, Math.min(1, Math.max(0, q.t))); });
    var vis = smp.map(function (q) { return facing(q.th) > 0; });
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.setLineDash([4 * dpr, 4 * dpr]); g.lineWidth = 1.6 * dpr;
    for (var k = 1; revealed && k < n; k++) {
      if (vis[k] && vis[k - 1]) continue;
      g.strokeStyle = rgba(C.text, 0.32);
      g.beginPath(); g.moveTo(P3[k - 1][0], P3[k - 1][1]); g.lineTo(P3[k][0], P3[k][1]); g.stroke();
    }
    g.setLineDash([]);

    // front surface with simple shading
    strips.forEach(function (st) {
      if (st.f > 0) {
        var shade = 0.07 + 0.16 * Math.max(0, Math.cos((st.a0 + st.a1) / 2 + view.yaw - 0.9));
        strip(st, shade);
      }
    });
    // generators
    for (var gi = 0; gi < 24; gi++) {
      var th = gi / 24 * TAU, f = facing(th) > 0, a = pt(th, 0), b = pt(th, 1);
      g.strokeStyle = rgba(C.accent, f ? 0.35 : 0.12); g.lineWidth = 1 * dpr;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    // rims
    [0, 1].forEach(function (t) {
      for (var ri = 0; ri < 120; ri++) {
        var t0 = ri / 120 * TAU, t1 = (ri + 1) / 120 * TAU, f = facing((t0 + t1) / 2) > 0;
        var p0 = pt(t0, t), p1 = pt(t1, t);
        g.strokeStyle = rgba(C.accent, f ? 0.85 : 0.25); g.lineWidth = (f ? 1.6 : 1) * dpr;
        g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
      }
    });

    // visible part of the path, coloured from A (accent) to B (spark)
    g.lineWidth = 3 * dpr;
    for (var m = 1; revealed && m < n; m++) {
      if (!(vis[m] && vis[m - 1])) continue;
      g.strokeStyle = mix(C.accent, C.spark, m / n);
      g.beginPath(); g.moveTo(P3[m - 1][0], P3[m - 1][1]); g.lineTo(P3[m][0], P3[m][1]); g.stroke();
    }
    marker(g, P3[0], C.accent, 'A');
    marker(g, P3[n - 1], C.spark, 'B');
  }

  function marker(g, p, col, label) {
    g.beginPath(); g.arc(p[0], p[1], 5.5 * dpr, 0, TAU);
    g.fillStyle = col; g.fill();
    g.lineWidth = 2 * dpr; g.strokeStyle = C.card; g.stroke();
    g.font = '600 ' + 13 * dpr + 'px "IBM Plex Sans", system-ui, sans-serif';
    g.fillStyle = C.text; g.textBaseline = 'middle';
    g.fillText(label, p[0] + 9 * dpr, p[1] - 9 * dpr);
  }

  /* ---------------- unrolled view ---------------- */
  function drawFlat(P, S) {
    var W = c2.width, H = c2.height, g = g2, b = S.best;
    g.clearRect(0, 0, W, H);
    if (!revealed) return;
    var pad = 26 * dpr;
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (b.cyl) {
      var Wc = TAU * b.r, copies = Math.max(1, Math.ceil(b.dth / TAU - 1e-9)), tot = copies * Wc;
      var s = Math.min((W - 2 * pad) / tot, (H - 2 * pad) / P.h);
      var ox = (W - tot * s) / 2, oy = H / 2 + P.h * s / 2;
      for (var c = 0; c < copies; c++) {
        g.fillStyle = rgba(C.accent, c % 2 ? 0.07 : 0.13);
        g.fillRect(ox + c * Wc * s, oy - P.h * s, Wc * s, P.h * s);
        g.strokeStyle = rgba(C.accent, 0.5); g.lineWidth = 1 * dpr;
        g.strokeRect(ox + c * Wc * s, oy - P.h * s, Wc * s, P.h * s);
        label(g, 'turn ' + (c + 1), ox + (c + 0.5) * Wc * s, oy - P.h * s - 9 * dpr);
      }
      var sm = b.samples, pts = sm.map(function (q) { return [ox + q.fx * s, oy - q.fy * s]; });
      path(g, pts);
      marker(g, pts[0], C.accent, 'A'); marker(g, pts[pts.length - 1], C.spark, 'B');
      return;
    }
    var k = b.k, R = b.R, Rb = b.Rbig, Phi = TAU * k, D = b.D;
    var gap = 0.06 * Rb;                                     // drawing offset per full revolution so turns do not overlap
    function drawR(rho, phi) { return rho + gap * Math.max(0, phi - TAU) / TAU; }
    var shown = Math.max(D, 0.02), copies = Math.max(1, Math.ceil(shown / Phi - 1e-9));
    // bounds
    var pts = [], xs = [], ys = [], rot = Math.PI / 2 - Math.min(shown, TAU) / 2;
    function xy(rho, phi) { var r = drawR(rho, phi), a = rot + phi; return [r * Math.cos(a), -r * Math.sin(a)]; }
    for (var cc = 0; cc <= copies * 24; cc++) {
      var ph = Math.min(copies * Phi, cc / 24 * Phi);
      [R, Rb].forEach(function (rr) { var p = xy(rr, ph); xs.push(p[0]); ys.push(p[1]); });
    }
    b.samples.forEach(function (q) { var p = xy(q.rho, q.phi); xs.push(p[0]); ys.push(p[1]); });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs), minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    var s2 = Math.min((W - 2 * pad) / (maxX - minX || 1), (H - 2 * pad) / (maxY - minY || 1));
    var ox2 = (W - (maxX - minX) * s2) / 2 - minX * s2, oy2 = (H - (maxY - minY) * s2) / 2 - minY * s2;
    function S2(p) { return [ox2 + p[0] * s2, oy2 + p[1] * s2]; }
    // sector copies
    for (var ci = 0; ci < copies; ci++) {
      var a0 = ci * Phi, a1 = (ci + 1) * Phi, steps = Math.max(8, Math.ceil((a1 - a0) / 0.05));
      g.beginPath();
      for (var si = 0; si <= steps; si++) { var p1 = S2(xy(Rb, a0 + (a1 - a0) * si / steps)); si ? g.lineTo(p1[0], p1[1]) : g.moveTo(p1[0], p1[1]); }
      for (var sj = steps; sj >= 0; sj--) { var p2 = S2(xy(R, a0 + (a1 - a0) * sj / steps)); g.lineTo(p2[0], p2[1]); }
      g.closePath();
      g.fillStyle = rgba(C.accent, ci % 2 ? 0.07 : 0.13); g.fill();
      g.strokeStyle = rgba(C.accent, 0.5); g.lineWidth = 1 * dpr; g.stroke();
      var lm = S2(xy(Rb + 0.09 * Rb, (a0 + a1) / 2));
      if (copies <= 8) label(g, 'turn ' + (ci + 1), lm[0], lm[1]);
    }
    if (R > 0) {                                               // inner rim highlighted: the obstacle
      g.strokeStyle = rgba(C.spark, 0.55); g.lineWidth = 1.5 * dpr; g.setLineDash([3 * dpr, 4 * dpr]);
      g.beginPath();
      var st2 = Math.max(16, Math.ceil(copies * Phi / 0.05));
      for (var ii = 0; ii <= st2; ii++) { var p3 = S2(xy(R, copies * Phi * ii / st2)); ii ? g.lineTo(p3[0], p3[1]) : g.moveTo(p3[0], p3[1]); }
      g.stroke(); g.setLineDash([]);
    } else {
      var apex = S2([0, 0]); g.fillStyle = rgba(C.spark, 0.8);
      g.beginPath(); g.arc(apex[0], apex[1], 3 * dpr, 0, TAU); g.fill();
    }
    var pp = b.samples.map(function (q) { return S2(xy(q.rho, q.phi)); });
    path(g, pp);
    marker(g, pp[0], C.accent, 'A'); marker(g, pp[pp.length - 1], C.spark, 'B');
  }
  function path(g, pts) {
    g.lineWidth = 3 * dpr;
    for (var i = 1; i < pts.length; i++) {
      g.strokeStyle = mix(C.accent, C.spark, i / pts.length);
      g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke();
    }
  }
  function label(g, text, x, y) {
    g.font = 11 * dpr + 'px "IBM Plex Mono", ui-monospace, monospace';
    g.fillStyle = C['text-light']; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, x, y); g.textAlign = 'left';
  }

  /* ---------------- readout ---------------- */
  var outs = {};
  root.querySelectorAll('[data-out]').forEach(function (el) { outs[el.getAttribute('data-out')] = el; });
  function fmt(x) { return x.toFixed(3); }
  function readout(P, S) {
    form.querySelectorAll('output[for]').forEach(function (o) {
      var f = field(o.getAttribute('for')), v = +f.value;
      o.textContent = f.name === 'ta' || f.name === 'tb' ? v + '°' : f.name === 'n' ? v : v.toFixed(2);
    });
    var b = S.best;
    outs.len.textContent = fmt(b.len);
    outs.dir.textContent = b.dir > 0 ? 'counter-clockwise' : 'clockwise';
    outs.alt.textContent = fmt(S.other.len);
    outs.mode.textContent = b.straight
      ? 'Unrolled, the path is one straight line.'
      : (b.R === 0 ? 'Unrolled, the straight line would leave the sheet, so the path passes through the apex.'
        : 'Unrolled, the straight line would cut through the small rim, so the path runs along that rim for ' + Math.round(b.arc * 180 / Math.PI) + '° of turning.');
  }

  /* ---------------- loop ---------------- */
  var P, S, dirty = true, visible = true, last = 0, raf = 0;
  function recompute() { P = readParams(); S = solve(P); readout(P, S); dirty = true; }
  function frame(now) {
    raf = 0;
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    if (view.spin && !view.dragging) { view.yaw += dt * 0.25; dirty = true; }
    if (dirty) { draw3D(P, S); drawFlat(P, S); dirty = false; }
    if (visible && view.spin && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  form.addEventListener('input', function () { recompute(); kick(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  root.querySelector('[data-act=random]').addEventListener('click', function () {
    field('ta').value = Math.floor(Math.random() * 360); field('tb').value = Math.floor(Math.random() * 360);
    field('za').value = (Math.random()).toFixed(2); field('zb').value = (Math.random()).toFixed(2);
    recompute(); kick();
  });
  root.querySelector('[data-act=reset]').addEventListener('click', function () { setDefaults(); recompute(); kick(); });
  var spinBtn = root.querySelector('[data-act=spin]');
  function syncSpin() { spinBtn.setAttribute('aria-pressed', String(view.spin)); spinBtn.textContent = view.spin ? 'Pause rotation' : 'Rotate'; }
  spinBtn.addEventListener('click', function () { view.spin = !view.spin; syncSpin(); kick(); });

  // reveal the solution / show a hint
  var revealBtns = root.querySelectorAll('[data-act=reveal]');
  function setRevealed(v) {
    revealed = v;
    root.querySelectorAll('[data-spoiler]').forEach(function (el) { el.hidden = !v; });
    var cover = root.querySelector('[data-cover]'); if (cover) cover.hidden = v;
    revealBtns.forEach(function (b) {
      b.textContent = v ? 'Hide the solution' : 'Reveal the solution';
      b.setAttribute('aria-expanded', String(v));
    });
    dirty = true; if (!raf) frame(performance.now());
  }
  revealBtns.forEach(function (b) { b.addEventListener('click', function () { setRevealed(!revealed); }); });
  var hintBtn = root.querySelector('[data-act=hint]');
  if (hintBtn) hintBtn.addEventListener('click', function () {
    var h = root.querySelector('[data-hint]'); h.hidden = false; hintBtn.hidden = true;
  });

  // drag to rotate
  var lx = 0, ly = 0;
  c3.addEventListener('pointerdown', function (e) { view.dragging = true; lx = e.clientX; ly = e.clientY; c3.setPointerCapture(e.pointerId); });
  c3.addEventListener('pointermove', function (e) {
    if (!view.dragging) return;
    view.yaw += (e.clientX - lx) * 0.01; view.pitch = Math.max(-1.2, Math.min(1.2, view.pitch + (e.clientY - ly) * 0.01));
    lx = e.clientX; ly = e.clientY; dirty = true; if (!raf) frame(performance.now());
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) { c3.addEventListener(ev, function () { view.dragging = false; kick(); }); });

  function resize() { fit(c3); fit(c2); dirty = true; if (!raf) frame(performance.now()); }
  window.addEventListener('themechange', function () { readColors(); dirty = true; if (!raf) frame(performance.now()); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) kick(); }, { threshold: 0.05 }).observe(c3);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });

  readColors(); setDefaults(); syncSpin(); recompute();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(c3); else window.addEventListener('resize', resize);
  resize(); kick();

  // expose the solver for testing in the console
  window.__coneSolve = function (r1, r2, h, N, ta, za, tb, zb) {
    return solve({ rt: r1, rb: r2, h: h, N: N, A: { th: ta * Math.PI / 180, t: za }, B: { th: tb * Math.PI / 180, t: zb } }).best.len;
  };
})();
