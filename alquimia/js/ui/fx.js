/* Partículas: poeira estelar ambiente + explosões de descoberta, num único canvas. */
(function (EG) {
  'use strict';
  var cv, cx, W = 0, H = 0, dpr = 1, motes = [], bursts = [], running = false, reduce = false;
  function resize() {
    var r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(W * H / 9000);
    while (motes.length < n) motes.push(mote());
    motes.length = Math.min(motes.length, n);
  }
  function mote() { return { x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + .3, s: Math.random() * .25 + .05, a: Math.random() * Math.PI * 2, tw: Math.random() * .03 + .01 }; }
  function frame() {
    if (!running) return;
    cx.clearRect(0, 0, W, H);
    for (var i = 0; i < motes.length; i++) {
      var m = motes[i]; m.y -= m.s; m.a += m.tw; m.x += Math.sin(m.a) * .15;
      if (m.y < -5) { m.y = H + 5; m.x = Math.random() * W; }
      cx.globalAlpha = .25 + Math.sin(m.a) * .2; cx.fillStyle = '#ffe9a8';
      cx.beginPath(); cx.arc(m.x, m.y, m.r, 0, 6.283); cx.fill();
    }
    for (var j = bursts.length - 1; j >= 0; j--) {
      var p = bursts[j]; p.life -= 1; p.x += p.vx; p.y += p.vy; p.vx *= .965; p.vy = p.vy * .965 + p.g;
      if (p.life <= 0) { bursts.splice(j, 1); continue; }
      cx.globalAlpha = Math.max(0, p.life / p.max); cx.fillStyle = p.c;
      cx.beginPath(); cx.arc(p.x, p.y, p.r * (p.life / p.max) + .4, 0, 6.283); cx.fill();
      if (p.ring) { cx.strokeStyle = p.c; cx.lineWidth = 2; cx.beginPath(); cx.arc(p.x, p.y, (p.max - p.life) * p.ring, 0, 6.283); cx.stroke(); }
    }
    cx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  EG.FX = {
    init: function (canvas) {
      cv = canvas; cx = cv.getContext('2d'); resize();
      window.addEventListener('resize', resize);
      running = true; requestAnimationFrame(frame);
    },
    setReduce: function (v) { reduce = v; },
    /** Explosão de partículas na posição (coordenadas do canvas). */
    burst: function (x, y, color, power) {
      power = power || 1; var n = reduce ? 6 : Math.round(26 * power);
      for (var i = 0; i < n; i++) {
        var a = Math.random() * 6.283, sp = (Math.random() * 3 + 1.5) * power;
        bursts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: .03, r: Math.random() * 3 + 1.2, c: i % 3 ? color : '#ffe9a8', life: 50 + Math.random() * 30, max: 80 });
      }
      bursts.push({ x: x, y: y, vx: 0, vy: 0, g: 0, r: 0, c: color, life: 28, max: 28, ring: 2.6 * power });
    },
    resize: resize
  };
})(window.EG);
