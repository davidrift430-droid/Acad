/* Áudio 100% sintetizado em tempo real (Web Audio API) — original, sem arquivos externos.
 * Música ambiente generativa + efeitos com volumes independentes. */
(function (EG) {
  'use strict';
  var ctx = null, master, musicBus, sfxBus, musicTimer = null, prefs = { music: .5, sfx: .8, muted: false };
  var SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]; // pentatônica
  var CHORDS = [[0, 7, 16], [-3, 4, 12], [-7, 0, 9], [-5, 2, 11]];

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    document.addEventListener('visibilitychange', function () { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
    master = ctx.createGain(); master.connect(ctx.destination);
    musicBus = ctx.createGain(); sfxBus = ctx.createGain();
    var rev = reverb(), wet = ctx.createGain(); wet.gain.value = .6;
    musicBus.connect(rev); rev.connect(wet); wet.connect(master); musicBus.connect(master);
    sfxBus.connect(master);
    apply();
    return ctx;
  }
  function reverb() {
    var c = ctx.createConvolver(), len = ctx.sampleRate * 2.5, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) { var d = b.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    c.buffer = b; return c;
  }
  function apply() {
    if (!ctx) return;
    var t = ctx.currentTime;
    master.gain.setTargetAtTime(prefs.muted ? 0 : 1, t, .05);
    musicBus.gain.setTargetAtTime(prefs.music * .32, t, .2);
    sfxBus.gain.setTargetAtTime(prefs.sfx * .7, t, .05);
  }
  function freq(semi, base) { return (base || 220) * Math.pow(2, semi / 12); }
  function tone(f, start, dur, type, vol, bus, attack) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(vol, start + (attack || .01));
    g.gain.exponentialRampToValueAtTime(.0001, start + dur);
    o.connect(g); g.connect(bus || sfxBus); o.start(start); o.stop(start + dur + .05);
    return o;
  }
  function noise(start, dur, vol, fFrom, fTo) {
    var len = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(fFrom, start); f.frequency.exponentialRampToValueAtTime(fTo, start + dur);
    g.gain.setValueAtTime(vol, start); g.gain.exponentialRampToValueAtTime(.0001, start + dur);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(start);
  }

  var step = 0;
  function musicLoop() {
    if (!ctx || prefs.muted || prefs.music <= 0) return;
    var t = ctx.currentTime + .05, ch = CHORDS[Math.floor(step / 4) % CHORDS.length];
    if (step % 4 === 0) ch.forEach(function (s) { // pad longo
      var o = tone(freq(s, 110), t, 9, 'triangle', .05, musicBus, 2.5); o.detune.value = (Math.random() - .5) * 12;
    });
    if (Math.random() < .7) { // notas de cristal esparsas
      var n = SCALE[Math.floor(Math.random() * SCALE.length)] + ch[0];
      tone(freq(n, 440), t + Math.random() * 1.2, 2.6, 'sine', .035, musicBus, .02);
    }
    step++;
  }

  EG.Audio = {
    unlock: function () { if (ensure() && ctx.state === 'suspended') ctx.resume(); this.startMusic(); },
    setPrefs: function (p) { prefs = p; apply(); if (p.music > 0 && !p.muted) this.startMusic(); },
    startMusic: function () { if (!ctx || musicTimer) return; musicLoop(); musicTimer = setInterval(musicLoop, 2200); },
    play: function (name) {
      if (!ensure() || prefs.muted || prefs.sfx <= 0) return;
      if (ctx.state === 'suspended') ctx.resume();
      var t = ctx.currentTime + .01;
      switch (name) {
        case 'select': tone(880, t, .08, 'sine', .18); tone(1320, t + .03, .08, 'sine', .1); break;
        case 'pick': tone(520, t, .06, 'triangle', .12); break;
        case 'drop': tone(300, t, .09, 'sine', .15); break;
        case 'combine': noise(t, .35, .25, 400, 3000); tone(330, t, .3, 'triangle', .15); break;
        case 'discover': [0, 4, 7, 12].forEach(function (s, i) { tone(freq(s, 523), t + i * .07, .5, 'triangle', .2); }); tone(freq(19, 523), t + .3, .9, 'sine', .1); break;
        case 'rare': [0, 4, 7, 11, 14, 19].forEach(function (s, i) { tone(freq(s, 392), t + i * .075, .9, 'triangle', .18); tone(freq(s + 12, 392), t + i * .075, .6, 'sine', .06); }); noise(t + .45, 1.2, .08, 6000, 12000); break;
        case 'legend': [0, 7, 12, 16, 19, 24].forEach(function (s, i) { tone(freq(s, 261.6), t + i * .11, 1.8, 'sawtooth', .07); tone(freq(s, 261.6), t + i * .11, 2.2, 'sine', .14); }); tone(freq(-12, 261.6), t, 3, 'sine', .25, sfxBus, .3); noise(t + .6, 2, .1, 3000, 14000); break;
        case 'known': tone(660, t, .12, 'sine', .14); tone(990, t + .08, .18, 'sine', .1); break;
        case 'invalid': tone(140, t, .25, 'square', .07); tone(110, t + .1, .3, 'sine', .2); break;
        case 'achievement': [0, 4, 7, 12, 7, 12, 16].forEach(function (s, i) { tone(freq(s, 523), t + i * .09, .35, 'square', .06); tone(freq(s, 523), t + i * .09, .45, 'triangle', .14); }); break;
        case 'mission': [0, 7, 12].forEach(function (s, i) { tone(freq(s, 659), t + i * .1, .4, 'triangle', .16); }); break;
        case 'hint': tone(1046, t, .3, 'sine', .12); tone(1568, t + .12, .4, 'sine', .08); break;
        case 'error': tone(200, t, .15, 'square', .06); break;
      }
    }
  };
})(window.EG);
