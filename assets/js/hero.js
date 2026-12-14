/* ==========================================================================
   Hero animation: "noise -> structure in a few steps"
   A Gaussian cloud of particles is transported onto a footballer, who then
   plants, strikes and follows through. Every particle moves along a cubic
   Hermite curve (two positions + two tangents), the same object used in
   HermiteVFI. Pure canvas, no libraries. Pauses off-screen and respects
   prefers-reduced-motion.
   ========================================================================== */
(function () {
  'use strict';
  var canvas = document.getElementById('hero-canvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- Keyframe poses in a 100 x 100 box (y grows downward; figure faces right).
          kB/fB is always the kicking leg, so particles keep their body part. ---- */
  var POSES = [
    { // 0: approach, mid-stride
      head: [47, 20], neck: [48, 29], pelvis: [47, 53],
      eF: [54, 39], hF: [60, 45], eB: [42, 39], hB: [38, 47],
      kF: [54, 66], fF: [59, 80], kB: [42, 67], fB: [35, 76],
      ball: [67, 78]
    },
    { // 1: plant + wind-up
      head: [46, 21], neck: [47, 30], pelvis: [47, 54],
      eF: [56, 34], hF: [64, 31], eB: [39, 37], hB: [32, 41],
      kF: [54, 67], fF: [58, 81], kB: [39, 65], fB: [30, 70],
      ball: [67, 78]
    },
    { // 2: strike
      head: [46, 21], neck: [47, 30], pelvis: [49, 54],
      eF: [40, 36], hF: [34, 41], eB: [57, 35], hB: [63, 39],
      kF: [54, 67], fF: [58, 81], kB: [59, 65], fB: [66, 75],
      ball: [69, 77]
    },
    { // 3: follow-through, ball away
      head: [47, 21], neck: [49, 30], pelvis: [51, 54],
      eF: [41, 35], hF: [35, 39], eB: [59, 34], hB: [65, 31],
      kF: [55, 68], fF: [58, 81], kB: [65, 59], fB: [77, 55],
      ball: [93, 38]
    }
  ];
  var SEGS = [
    ['neck', 'pelvis', 1.7], ['neck', 'eF', .8], ['eF', 'hF', .7], ['neck', 'eB', .8], ['eB', 'hB', .7],
    ['pelvis', 'kF', 1.0], ['kF', 'fF', .8], ['pelvis', 'kB', 1.0], ['kB', 'fB', .8]
  ];
  var HEAD_R = 5.6, BALL_R = 3.4;

  /* ---- Particles: each one is assigned to a body part once ---- */
  var N_HEAD = 58, N_BALL = 38, N_BODY = 400;
  var particles = [];
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function gauss() { // Box-Muller
    var u = 1 - Math.random(), v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  (function build() {
    var lens = SEGS.map(function (s) {
      var a = POSES[0][s[0]], b = POSES[0][s[1]];
      return Math.hypot(b[0] - a[0], b[1] - a[1]) * (0.6 + 0.4 * s[2]);
    });
    var total = lens.reduce(function (x, y) { return x + y; }, 0);
    SEGS.forEach(function (s, i) {
      var n = Math.round(N_BODY * lens[i] / total);
      for (var k = 0; k < n; k++) {
        particles.push({ kind: 'seg', seg: i, u: Math.random(), off: gauss() * 0.55 * s[2], size: rnd(0.8, 1.25) });
      }
    });
    for (var h = 0; h < N_HEAD; h++) {
      particles.push({ kind: 'head', ang: Math.random() * Math.PI * 2, rad: Math.sqrt(rnd(0.15, 1)), size: rnd(0.8, 1.2) });
    }
    for (var b = 0; b < N_BALL; b++) {
      particles.push({ kind: 'ball', ang: Math.random() * Math.PI * 2, rad: Math.sqrt(Math.random()), size: rnd(0.8, 1.15) });
    }
  })();

  function target(p, pose) {
    if (p.kind === 'seg') {
      var s = SEGS[p.seg], a = pose[s[0]], b = pose[s[1]];
      var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      return [a[0] + dx * p.u - dy / L * p.off, a[1] + dy * p.u + dx / L * p.off];
    }
    var c = p.kind === 'head' ? pose.head : pose.ball;
    var r = (p.kind === 'head' ? HEAD_R : BALL_R) * p.rad;
    return [c[0] + Math.cos(p.ang) * r, c[1] + Math.sin(p.ang) * r];
  }
  function noisePoint() {
    return [50 + gauss() * 15, 52 + gauss() * 14];
  }

  /* ---- Cubic Hermite interpolation ---- */
  function hermite(p0, m0, p1, m1, t) {
    var t2 = t * t, t3 = t2 * t;
    var h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    return [
      h00 * p0[0] + h10 * m0[0] + h01 * p1[0] + h11 * m1[0],
      h00 * p0[1] + h10 * m0[1] + h01 * p1[1] + h11 * m1[1]
    ];
  }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clamp01(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }

  /* ---- Timeline. Each step moves every particle from state A to state B. ---- */
  // state: 'noise' or a pose index. curl: tangent magnitude (box units) for curved paths.
  var STEPS = [
    { from: 'noise', to: 0, dur: 1.9, stagger: .35, curl: 70, label: 'x₀ ~ N(0, I)  →  pose' },
    { hold: .55 },
    { from: 0, to: 1, dur: .6, stagger: .04, curl: 0, label: 'plant' },
    { hold: .12 },
    { from: 1, to: 2, dur: .26, stagger: .02, curl: 0, label: 'strike' },
    { from: 2, to: 3, dur: .5, stagger: .0, curl: 0, ballArc: true, label: 'follow-through' },
    { hold: 1.25 },
    { from: 3, to: 'noise', dur: 1.5, stagger: .3, curl: 55, label: 'back to noise' },
    { hold: .35 }
  ];

  var noiseA = particles.map(noisePoint);  // noise used at the start of a cycle
  var noiseB = particles.map(noisePoint);  // noise used at the end of a cycle
  var tangents = particles.map(function () { return [0, 0, 0, 0, 0]; });
  function stateOf(i, s, which) {
    if (s === 'noise') return which === 'start' ? noiseA[i] : noiseB[i];
    return target(particles[i], POSES[s]);
  }
  function prepStep(step) {
    for (var i = 0; i < particles.length; i++) {
      var a = Math.random() * Math.PI * 2, c = step.curl * rnd(.4, 1);
      tangents[i][0] = Math.cos(a) * c; tangents[i][1] = Math.sin(a) * c;
      tangents[i][2] = Math.cos(a + rnd(-.8, .8)) * c * .25; tangents[i][3] = Math.sin(a + rnd(-.8, .8)) * c * .25;
      tangents[i][4] = Math.random() * (step.stagger || 0);
    }
  }

  /* ---- Canvas sizing ---- */
  var W = 0, H = 0, dpr = 1, scale = 1, ox = 0, oy = 0;
  function resize() {
    var rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(rect.width * dpr));
    H = Math.max(1, Math.round(rect.height * dpr));
    canvas.width = W; canvas.height = H;
    scale = Math.min(W, H) / 100 * 1.02;
    ox = (W - 100 * scale) / 2 - 2 * scale;
    oy = (H - 100 * scale) / 2 - 4 * scale;
    readColors();
    if (!running) drawStatic();
  }

  var colors = {};
  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    colors.body = cs.getPropertyValue('--accent').trim() || '#0c7a64';
    colors.ball = cs.getPropertyValue('--spark').trim() || '#d4502c';
    colors.bg = cs.getPropertyValue('--surface').trim() || '#f3f1ea';
    colors.label = cs.getPropertyValue('--muted').trim() || '#8b919a';
  }
  window.addEventListener('themechange', function () {
    readColors();
    ctx.clearRect(0, 0, W, H);
    if (!running) drawStatic();
  });

  var pos = particles.map(function (_, i) { return noiseA[i].slice(); });

  function draw(label) {
    // fade what is already drawn toward transparent: a short motion trail
    // that keeps the canvas see-through over the hero background
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,' + (reduceMotion ? 1 : 0.34) + ')';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    // the label sits in its own strip, cleared fully every frame
    ctx.clearRect(0, H - 22 * dpr, W, 22 * dpr);
    // faint ground line
    ctx.strokeStyle = colors.label; ctx.globalAlpha = .25; ctx.lineWidth = 1 * dpr;
    ctx.beginPath(); ctx.moveTo(ox + 18 * scale, oy + 82 * scale); ctx.lineTo(ox + 98 * scale, oy + 82 * scale); ctx.stroke();
    ctx.globalAlpha = 1;
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      ctx.fillStyle = p.kind === 'ball' ? colors.ball : colors.body;
      var x = ox + pos[i][0] * scale, y = oy + pos[i][1] * scale, r = p.size * dpr * 1.2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    }
    if (label) {
      ctx.fillStyle = colors.label;
      ctx.font = (10.5 * dpr) + 'px "IBM Plex Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(label, 8 * dpr, H - 8 * dpr);
    }
  }

  function drawStatic() {
    for (var i = 0; i < particles.length; i++) pos[i] = target(particles[i], POSES[2]);
    draw('');
  }

  /* ---- Main loop ---- */
  var running = false, visible = true, stepIdx = 0, stepStart = 0, rafId = 0, lastLabel = '';
  function startStep(now) {
    var st = STEPS[stepIdx];
    stepStart = now;
    if (!st.hold) {
      if (st.from === 'noise') noiseA = pos.map(function (q) { return q.slice(); });
      if (st.to === 'noise') noiseB = particles.map(noisePoint);
      prepStep(st);
      lastLabel = st.label || lastLabel;
    }
  }
  function frame(now) {
    if (!running) return;
    var st = STEPS[stepIdx];
    var dur = (st.hold || st.dur) * 1000;
    var el = now - stepStart;
    if (!st.hold) {
      var span = st.dur, stg = st.stagger || 0;
      for (var i = 0; i < particles.length; i++) {
        var tg = tangents[i];
        var local = clamp01((el / 1000 - tg[4]) / (span - stg));
        var t = ease(local);
        var A = stateOf(i, st.from, 'start'), B = stateOf(i, st.to, 'end');
        var m0 = [tg[0], tg[1]], m1 = [tg[2], tg[3]];
        if (st.ballArc && particles[i].kind === 'ball') { m0 = [38, -46]; m1 = [26, 6]; t = local; }
        pos[i] = hermite(A, m0, B, m1, t);
      }
    }
    draw(lastLabel);
    if (el >= dur) {
      stepIdx = (stepIdx + 1) % STEPS.length;
      startStep(now);
    }
    rafId = requestAnimationFrame(frame);
  }
  function play() {
    if (running || reduceMotion || !visible || document.hidden) return;
    running = true;
    var now = performance.now();
    // resume where we were instead of restarting the step
    stepStart = now - Math.min(now - stepStart, 50);
    rafId = requestAnimationFrame(frame);
  }
  function pause() { running = false; cancelAnimationFrame(rafId); }

  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);

  if (reduceMotion) { drawStatic(); return; }

  startStep(performance.now());
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) play(); else pause();
    }, { threshold: 0.05 }).observe(canvas);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else play(); });
  play();
})();
