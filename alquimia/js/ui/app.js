/* Inicialização, HUD, notificações, revelações de descoberta, tutorial e integração dos módulos. */
(function (EG) {
  'use strict';
  var UI = EG.UI, game, revealQueue = [], revealing = false, tutorialStep = -1;

  /* ---------------- HUD ---------------- */
  function renderHUD() {
    var s = game.state, n = game.count(), tot = game.total(), lv = EG.Progression.level(s.xp), era = EG.Progression.currentEra(game);
    UI.$('countLabel').textContent = n + ' / ' + tot;
    UI.$('pctLabel').textContent = (n / tot * 100).toFixed(1) + '%';
    UI.$('progressBar').style.width = (n / tot * 100) + '%';
    UI.$('eraBadge').innerHTML = 'Era ' + era.n + ' · <b>' + UI.esc(era.name) + '</b>';
    UI.$('levelNum').textContent = lv.level; UI.$('levelTitle').textContent = lv.title; UI.$('xpBar').style.width = (lv.pct * 100) + '%';
    UI.$('coinLabel').textContent = s.coins;
    UI.$('freeHintBadge').textContent = s.freeHints > 0 ? s.freeHints : '';
    var d = s.daily; UI.$('dailyBadge').textContent = d && d.date === EG.today() && !d.done ? '!' : '';
    renderTracker(); renderHistory();
  }
  function renderTracker() {
    var box = UI.$('missionTracker'), s = game.state;
    if (s.prefs.freeMode) { box.innerHTML = ''; return; }
    if (s.prefs.trackerHidden) { box.innerHTML = '<button class="mt-toggle" data-tracker>🎯 Mostrar missões</button>'; return; }
    box.innerHTML = EG.Missions.active(game).map(function (m) {
      var p = EG.Missions.progress(game, m);
      return '<div class="mt" data-open-missions><b>🎯 ' + UI.esc(m.name) + '</b>' + UI.esc(m.desc) + '<div class="bar"><i style="width:' + (p / m.goal * 100) + '%"></i></div></div>';
    }).join('') + '<button class="mt-toggle" data-tracker>Ocultar</button>';
  }
  function renderHistory() {
    var db = game.db, h = game.state.history.slice(0, 14);
    UI.$('historyStrip').innerHTML = '<span class="lbl">Recentes</span>' + (h.length ? h.map(function (x) {
      return '<span class="h ' + x.k + '" data-el="' + (x.r || '') + '" title="' + UI.esc(db.el[x.a].name + ' + ' + db.el[x.b].name + (x.r ? ' = ' + db.el[x.r].name : ' — nada')) + '">' + db.el[x.a].emoji + '+' + db.el[x.b].emoji + '=' + (x.r ? db.el[x.r].emoji : '✖') + '</span>';
    }).join('') : '<span class="muted" style="font-size:12px">Suas combinações aparecerão aqui.</span>');
  }
  function renderChallenge() {
    var c = game.state.challenge, hud = UI.$('challengeHud');
    if (!c || game.state.prefs.freeMode) { hud.classList.add('hidden'); return; }
    var e = game.db.el[c.target], left = Math.max(0, c.endsAt - game.now());
    hud.classList.remove('hidden');
    hud.innerHTML = '<small>⏱️ MODO DESAFIO</small><div class="tg">Crie: ' + (c.known ? UI.label(e) : '❔ ' + UI.esc(game.db.categories[e.cat].name)) + '</div><div class="muted" style="font-size:12px;margin-bottom:6px">“' + UI.esc(e.desc) + '”</div>' +
      '<div class="bar"><i style="width:' + (left / EG.Challenges.DURATION * 100) + '%"></i></div><small>' + Math.ceil(left / 1000) + ' s · ' + c.attemptsLeft + ' tentativas</small>';
  }

  /* ---------------- Revelações ---------------- */
  function onDiscover(res) {
    var e = game.db.el[res.result];
    var big = e.rarityIndex >= 2 || e.secret;
    EG.Audio.play(e.rarityIndex === 4 ? 'legend' : e.rarityIndex >= 2 ? 'rare' : 'discover');
    if (big) queueReveal({ type: 'element', res: res });
    else banner(res);
    if (res.freeHint) setTimeout(function () { UI.toast('Você ganhou uma <b>dica grátis</b>!', { icon: '💡' }); }, 600);
    if (tutorialStep === 2 || tutorialStep === 3) setTimeout(function () { tutorialNext(); }, 900);
  }
  function banner(res) {
    var e = game.db.el[res.result], box = UI.$('discoverBanner'), d = document.createElement('div');
    d.className = 'db-item'; d.style.setProperty('--c', UI.color(game.db, e));
    d.innerHTML = '<span class="em">' + e.emoji + '</span><div><small>Nova descoberta · ' + game.db.rarities[e.rarityIndex].name + '</small><b>' + UI.esc(e.name) + '</b><div class="rw">+' + res.xp + ' XP · +' + res.coins + ' 🪙</div></div>';
    d.addEventListener('click', function () { EG.Panels.open('encyclopedia', { id: e.id }); });
    box.prepend(d); while (box.children.length > 3) box.lastChild.remove();
    setTimeout(function () { d.classList.add('out'); setTimeout(function () { d.remove(); }, 400); }, 3200);
  }
  function queueReveal(item) { revealQueue.push(item); if (!revealing) nextReveal(); }
  function nextReveal() {
    var ov = UI.$('overlay'), item = revealQueue.shift();
    if (!item) { revealing = false; ov.classList.add('hidden'); ov.innerHTML = ''; return; }
    revealing = true;
    var html;
    if (item.type === 'era') {
      html = '<div class="reveal legendary" style="--c:#8b6cf0"><div class="rays"></div><div class="orb" style="--c:#8b6cf0">🏛️</div><div class="kind">NOVA ERA ALCANÇADA</div><h2>Era ' + item.era.n + ' — ' + UI.esc(item.era.name) + '</h2><p>' + UI.esc(item.era.desc) + '</p><button class="btn primary" data-ok>Continuar</button></div>';
    } else {
      var res = item.res, e = game.db.el[res.result], ab = res.key.split('+'), A = game.db.el[ab[0]], B = game.db.el[ab[1]], leg = e.rarityIndex === 4;
      var kind = e.secret ? 'SEGREDO REVELADO' : leg ? 'DESCOBERTA LENDÁRIA' : 'DESCOBERTA ' + game.db.rarities[e.rarityIndex].name.toUpperCase();
      html = '<div class="reveal' + (leg ? ' legendary' : '') + '" style="--c:' + UI.color(game.db, e) + '"><div class="rays"></div><div class="orb" style="--c:' + UI.color(game.db, e) + '">' + e.emoji + '</div><div class="kind">' + kind + '</div><h2>' + UI.esc(e.name) + '</h2>' +
        '<div class="badges" style="justify-content:center"><span class="badge" style="--c:' + UI.color(game.db, e) + '">' + game.db.categories[e.cat].icon + ' ' + UI.esc(game.db.categories[e.cat].name) + '</span><span class="badge" style="--c:' + game.db.rarities[e.rarityIndex].color + '">' + game.db.rarities[e.rarityIndex].name + '</span></div>' +
        '<p>' + UI.esc(e.desc) + '</p><div class="rcp">' + UI.label(A) + ' + ' + UI.label(B) + '</div><div class="rw">+' + res.xp + ' XP · +' + res.coins + ' 🪙</div><div class="actions" style="justify-content:center"><button class="btn" data-ency="' + e.id + '">📖 Enciclopédia</button><button class="btn primary" data-ok>Continuar</button></div></div>';
      if (leg) { var f = document.createElement('div'); f.className = 'flash'; document.body.appendChild(f); setTimeout(function () { f.remove(); }, 800); document.body.classList.add('screen-shake'); setTimeout(function () { document.body.classList.remove('screen-shake'); }, 600); }
    }
    ov.innerHTML = html; ov.classList.remove('hidden');
  }

  /* ---------------- Tutorial ---------------- */
  var STEPS = [
    null,
    { t: 'Passo 1 de 3', p: 'Arraste 💧 <b>Água</b> do inventário para a área de criação. <small class="muted">(No celular, toque e segure o elemento por um instante antes de arrastar.)</small>' },
    { t: 'Passo 2 de 3', p: 'Agora arraste 🔥 <b>Fogo</b> e solte-o <b>sobre</b> a Água na área. Os cartões brilham quando estão perto o suficiente para se fundirem.' },
    { t: 'Passo 3 de 3', p: 'Você também pode combinar com toques: toque em 🟤 <b>Terra</b> e depois em 💧 <b>Água</b> no inventário.' },
    { t: 'Pronto!', p: 'Você já sabe o essencial. Use <b>💡 Dicas</b> quando travar, siga as <b>🎯 Missões</b> e explore a <b>📖 Enciclopédia</b>. Mais de mil descobertas esperam por você!' }
  ];
  function welcome() {
    var ov = UI.$('overlay');
    ov.innerHTML = '<div class="reveal welcome" style="--c:#f5c451"><div class="rays"></div>' + document.querySelector('.brand .logo').outerHTML + '<h1>ELEMENTAL GOD</h1>' +
      '<p>No princípio havia apenas <b>Água, Fogo, Terra e Ar</b>. Combine-os para criar vapor, vida, cidades, máquinas, estrelas... e talvez o próprio universo.</p><p class="muted">' + game.total() + ' elementos · 8 eras · segredos escondidos</p>' +
      '<div class="actions" style="justify-content:center"><button class="btn" data-skip>Pular tutorial</button><button class="btn primary" data-tut>Começar a jornada</button></div></div>';
    ov.classList.remove('hidden'); revealing = true;
  }
  function tutorialShow() {
    var box = UI.$('tutorial'), st = STEPS[tutorialStep];
    if (!st) { box.classList.add('hidden'); return; }
    box.innerHTML = '<div class="step">' + st.t + '</div><p>' + st.p + '</p><div class="tb">' + (tutorialStep < 4 ? '<button class="btn" data-tskip>Pular</button>' : '<button class="btn primary" data-tdone>Jogar</button>') + '</div>';
    box.classList.remove('hidden');
    EG.Inventory.setHint(tutorialStep === 1 ? ['agua'] : tutorialStep === 2 ? ['fogo'] : tutorialStep === 3 ? ['terra', 'agua'] : []);
  }
  function tutorialNext() { if (tutorialStep < 0) return; tutorialStep++; if (tutorialStep > 4) return tutorialEnd(); tutorialShow(); }
  function tutorialEnd() { tutorialStep = -1; UI.$('tutorial').classList.add('hidden'); game.state.prefs.tutorialDone = true; EG.Inventory.setHint([]); game.emit('change'); }

  /* ---------------- App ---------------- */
  var App = EG.App = {
    applyPrefs: function () {
      var p = game.state.prefs;
      EG.Audio.setPrefs(p); EG.FX.setReduce(p.reduceMotion);
      document.body.classList.toggle('reduce-motion', !!p.reduceMotion);
    },
    applyHint: function () {
      var h = game.state.hint;
      if (!h || h.level < 2) return EG.Inventory.setHint([]);
      var ab = h.pair.split('+'); EG.Inventory.setHint(h.level >= 3 ? ab : [ab[0]]);
    },
    refreshAll: function () { App.applyPrefs(); EG.Inventory.render(); renderHUD(); renderChallenge(); },
    exportSave: function () {
      var name = 'elemental-god-progresso-' + EG.today() + '.json';
      if (window.AndroidBridge && AndroidBridge.saveFile) { var okA = AndroidBridge.saveFile(name, EG.Save.exportText(game)); UI.toast(okA ? 'Progresso salvo em Downloads: ' + name : 'Não foi possível salvar o arquivo.', { icon: okA ? '⬇️' : '⚠️' }); return; }
      var txt = EG.Save.exportText(game), blob = new Blob([txt], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'elemental-god-progresso-' + EG.today() + '.json';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      UI.toast('Progresso exportado.', { icon: '⬇️' });
    },
    resetGame: function () {
      EG.Save.backup(game, 'Antes de reiniciar'); game.reset(); EG.Board.clear(); EG.Save.write(game);
      App.refreshAll(); UI.toast('Jogo reiniciado. Um backup foi guardado em Ajustes.', { icon: '🗑️' });
    },
    startTutorial: function (force) { if (force || !game.state.prefs.tutorialDone) { EG.Board.clear(); tutorialStep = 1; tutorialShow(); } },
    game: function () { return game; }
  };

  function bindUI() {
    document.addEventListener('click', function (ev) {
      var o = ev.target.closest('[data-open]');
      if (o) { UI.$('menu').classList.remove('open'); EG.Panels.open(o.dataset.open); return; }
      if (ev.target.closest('[data-open-missions]')) return EG.Panels.open('missions');
      if (ev.target.closest('[data-tracker]')) { game.state.prefs.trackerHidden = !game.state.prefs.trackerHidden; game.emit('change'); return; }
      var h = ev.target.closest('.history-strip .h'); if (h && h.dataset.el) return EG.Panels.open('encyclopedia', { id: h.dataset.el });
      if (ev.target.closest('[data-tskip]')) return tutorialEnd();
      if (ev.target.closest('[data-tdone]')) return tutorialEnd();
    });
    UI.$('menuToggle').addEventListener('click', function () { UI.$('menu').classList.toggle('open'); });
    var ov = UI.$('overlay');
    ov.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-skip]')) { revealing = false; ov.classList.add('hidden'); tutorialEnd(); return; }
      if (ev.target.closest('[data-tut]')) { revealing = false; ov.classList.add('hidden'); App.startTutorial(true); return; }
      var en = ev.target.closest('[data-ency]'); if (en) { nextRevealAll(); EG.Panels.open('encyclopedia', { id: en.dataset.ency }); return; }
      if (ev.target.closest('[data-ok]') || ev.target === ov) nextReveal();
    });
    function nextRevealAll() { revealQueue = []; nextReveal(); }
    UI.$('importFile').addEventListener('change', function (ev) {
      var f = ev.target.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try { var n = EG.Save.importText(game, r.result); EG.Board.clear(); App.refreshAll(); EG.Panels.close(); UI.toast('Progresso importado: <b>' + n + '</b> elementos.', { icon: '⬆️' }); }
        catch (e) { UI.toast(UI.esc(e.message), { type: 'warn', icon: '⚠️', ms: 5000 }); EG.Audio.play('error'); }
        ev.target.value = '';
      };
      r.readAsText(f);
    });
    window.addEventListener('pointerdown', function unlock() { EG.Audio.unlock(); window.removeEventListener('pointerdown', unlock); });
    document.addEventListener('keydown', function (ev) {
      if (ev.target.matches('input, textarea, select') || EG.Panels.isOpen()) return;
      if (ev.key === '/') { ev.preventDefault(); UI.$('search').focus(); }
      if (ev.key.toLowerCase() === 'h') EG.Panels.open('hint');
    });
  }

  function bindGame() {
    var raf = 0;
    game.on('change', function () { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; EG.Inventory.render(); renderHUD(); renderChallenge(); }); });
    game.on('discover', onDiscover);
    game.on('board-add', function (d) { if (tutorialStep === 1 && d.id === 'agua') tutorialNext(); });
    game.on('achievement', function (a) { EG.Audio.play('achievement'); UI.toast('<b>Conquista desbloqueada!</b>' + UI.esc(a.name) + ' · +' + a.xp + ' XP' + (a.coins ? ' · +' + a.coins + ' 🪙' : ''), { type: 'ach', icon: a.medal, ms: 4200 }); });
    game.on('mission', function (m) { EG.Audio.play('mission'); UI.toast('<b>Missão concluída!</b>' + UI.esc(m.name) + ' · +' + m.coins + ' 🪙', { type: 'mission', icon: '🎯', ms: 4000 }); });
    game.on('level', function (l) { UI.toast('<b>Nível ' + l.level + '!</b>' + UI.esc(l.title), { type: 'ach', icon: '⬆️', ms: 4000 }); });
    game.on('era', function (era) { queueReveal({ type: 'era', era: era }); });
    game.on('coins', function () { var c = document.querySelector('.coins'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); });
    game.on('daily', function () { EG.Audio.play('achievement'); UI.toast('<b>Descoberta do Dia concluída!</b> +50 🪙 · +80 XP', { type: 'ach', icon: '📅', ms: 4500 }); });
    game.on('challenge', function (ev) {
      if (ev.type === 'start') UI.toast('<b>Desafio iniciado!</b> Crie o alvo antes que o tempo acabe.', { icon: '⏱️' });
      if (ev.type === 'win') { EG.Audio.play('achievement'); UI.toast('<b>Desafio vencido!</b> +40 🪙 · +60 XP', { type: 'ach', icon: '🏅' }); }
      if (ev.type === 'lose') { EG.Audio.play('invalid'); UI.toast('<b>Desafio perdido.</b> ' + UI.esc(ev.why || '') + ' O alvo era ' + UI.label(game.db.el[ev.target]) + '.', { type: 'warn', icon: '⏱️', ms: 5000 }); }
    });
    game.on('hint', function () { App.applyHint(); });
  }

  function start() {
    try {
      var db = EG.buildDB(EG.DATA);
      if (db.errors.length) console.warn('[EG] Avisos do banco de dados:', db.errors);
      game = new EG.Game(db);
      EG.Achievements.init(db);
      EG.Save.load(game).then(function (info) {
        EG.FX.init(UI.$('fx'));
        EG.Board.init(game); EG.Inventory.init(game); EG.Panels.init(game);
        bindUI(); bindGame(); EG.Save.autosave(game); EG.Save.dailyBackup(game);
        EG.Challenges.daily(game);
        game.checkAchievements(); game.checkMissions();
        App.refreshAll(); EG.Save.write(game);
        UI.$('app').classList.remove('loading');
        if (info.recovered) UI.toast('Seu progresso foi recuperado a partir de uma cópia de segurança (' + info.source + ').', { icon: '🛟', ms: 6000 });
        if (!game.state.prefs.tutorialDone) welcome();
        // Relógio: tempo de jogo e desafio
        var last = Date.now();
        setInterval(function () {
          var now = Date.now();
          if (!document.hidden) game.state.stats.playMs += Math.min(2000, now - last);
          last = now;
          if (game.state.challenge) { EG.Challenges.tick(game); renderChallenge(); }
        }, 250);
        setInterval(function () { EG.Save.write(game); game.checkAchievements(); }, 15000);
      });
    } catch (err) {
      console.error(err);
      document.body.innerHTML = '<div style="padding:40px;font-family:sans-serif;color:#fff">Não foi possível iniciar o jogo: ' + UI.esc(err.message) + '</div>';
    }
  }

  window.addEventListener('error', function (ev) {
    if (!game) return;
    try { EG.Save.write(game); } catch (e) { /* ignora */ }
    UI.toast('Ocorreu um erro inesperado, mas seu progresso está salvo.', { type: 'warn', icon: '⚠️' });
    console.error(ev.error || ev.message);
  });
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () { /* offline opcional */ });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window.EG);
