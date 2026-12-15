/* Inicialização, topo, menu, avisos de descoberta, revelações especiais, tutorial e integração dos módulos. */
(function (EG) {
  'use strict';
  var UI = EG.UI, game, revealQueue = [], revealing = false, coachStep = 0, coachTimer = 0;

  /** Cria um elemento DOM: h('div', {className:'x'}, [filhos ou texto]). */
  function h(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'style') Object.keys(props.style).forEach(function (s) { n.style.setProperty(s, props.style[s]); });
      else if (k.indexOf('data-') === 0) n.setAttribute(k, props[k]);
      else n[k] = props[k];
    });
    [].concat(kids == null ? [] : kids).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function orb(e, size) { var o = UI.orbNode(game.db, e, 'x').firstChild; if (size) o.style.setProperty('--orb', size + 'px'); return o; }

  /* ---------------- Topo e menu ---------------- */
  function renderHUD() {
    var s = game.state, n = game.count(), tot = game.total(), lv = EG.Progression.level(s.xp);
    UI.$('countLabel').textContent = n;
    UI.$('totalLabel').textContent = '/ ' + tot + ' elementos';
    UI.$('progressBar').style.width = (n / tot * 100) + '%';
    UI.$('freeHintBadge').textContent = s.freeHints > 0 ? s.freeHints : '';
    var dailyOpen = s.daily && s.daily.date === EG.today() && !s.daily.done;
    UI.$('dailyBadge').textContent = dailyOpen ? '!' : '';
    UI.$('menuBadge').textContent = dailyOpen ? '!' : '';
    UI.$('profile').replaceChildren(
      h('span', { className: 'lvl' }, String(lv.level)),
      h('div', {}, [h('b', {}, lv.title), h('small', {}, 'Nível ' + lv.level + ' · ' + Math.round(n / tot * 1000) / 10 + '% do universo'), h('div', { className: 'bar' }, h('i', { style: { width: (lv.pct * 100) + '%' } }))]),
      h('span', { className: 'coins', title: 'Moedas — use em dicas' }, '🪙 ' + s.coins)
    );
  }
  function renderChallenge() {
    var c = game.state.challenge, hud = UI.$('challengeHud');
    if (!c || game.state.prefs.freeMode) { hud.classList.add('hidden'); return; }
    var e = game.db.el[c.target], left = Math.max(0, c.endsAt - game.now());
    hud.classList.remove('hidden');
    hud.replaceChildren(
      h('div', {}, ['⏱️ Desafio: crie ', h('b', {}, c.known ? e.emoji + ' ' + e.name : '❔ ' + game.db.categories[e.cat].name)]),
      h('div', { className: 'bar' }, h('i', { style: { width: (left / EG.Challenges.DURATION * 100) + '%' } })),
      h('small', { className: 'muted' }, Math.ceil(left / 1000) + ' s · ' + c.attemptsLeft + ' tentativas')
    );
  }
  function openMenu(open) { UI.$('menuLayer').classList.toggle('hidden', !open); if (open) EG.Audio.play('select'); }

  /* ---------------- Descobertas ---------------- */
  var cardTimer = 0;
  function foundCard(res) {
    var e = game.db.el[res.result], box = UI.$('foundCard');
    var c = h('div', { className: 'fc', style: { '--c': UI.color(game.db, e) } }, [orb(e, 40), h('div', {}, [h('small', {}, 'Nova descoberta'), h('b', {}, e.name)])]);
    box.replaceChildren(c);
    clearTimeout(cardTimer);
    cardTimer = setTimeout(function () { c.classList.add('out'); setTimeout(function () { c.remove(); }, 350); }, 2200);
  }
  function onDiscover(res) {
    var e = game.db.el[res.result], big = e.rarityIndex >= 3 || e.secret;
    EG.Audio.play(e.rarityIndex === 4 ? 'legend' : e.rarityIndex >= 2 ? 'rare' : 'discover');
    if (big) queueReveal({ type: 'element', res: res }); else foundCard(res);
    if (coachStep === 1) setTimeout(function () { coach(2); }, 900);
  }
  function queueReveal(item) { revealQueue.push(item); if (!revealing) nextReveal(); }
  function nextReveal() {
    var ov = UI.$('overlay'), item = revealQueue.shift();
    if (!item) { revealing = false; ov.classList.add('hidden'); ov.replaceChildren(); return; }
    revealing = true;
    var box;
    if (item.type === 'era') {
      box = h('div', { className: 'reveal legendary', style: { '--c': '#8b6cf0' } }, [
        h('div', { className: 'rays' }), h('div', { className: 'orb-i', style: { '--c': '#8b6cf0' } }, h('span', { className: 'em' }, '🏛️')),
        h('div', { className: 'kind' }, 'NOVA ERA'), h('h2', {}, item.era.name), h('p', {}, item.era.desc), h('div', { className: 'tap' }, 'Toque para continuar')]);
    } else {
      var res = item.res, e = game.db.el[res.result], ab = res.key.split('+'), A = game.db.el[ab[0]], B = game.db.el[ab[1]], leg = e.rarityIndex === 4;
      var kind = e.secret ? 'SEGREDO REVELADO' : leg ? 'DESCOBERTA LENDÁRIA' : 'DESCOBERTA ' + game.db.rarities[e.rarityIndex].name.toUpperCase();
      box = h('div', { className: 'reveal' + (leg ? ' legendary' : ''), style: { '--c': UI.color(game.db, e) } }, [
        h('div', { className: 'rays' }), orb(e), h('div', { className: 'kind' }, kind), h('h2', {}, e.name), h('p', {}, e.desc),
        h('div', { className: 'rcp' }, A.emoji + ' ' + A.name + '  +  ' + B.emoji + ' ' + B.name), h('div', { className: 'tap' }, 'Toque para continuar')]);
      if (leg) { var f = h('div', { className: 'flash' }); document.body.appendChild(f); setTimeout(function () { f.remove(); }, 800); }
    }
    ov.replaceChildren(box); ov.classList.remove('hidden');
  }

  /* ---------------- Tutorial com a mão animada ---------------- */
  function pieceOf(id) { var p = EG.Board.pieces().filter(function (x) { return x.id === id; })[0]; return p && p.el.querySelector('.orb-i').getBoundingClientRect(); }
  function coach(step) {
    var box = UI.$('coach'); clearTimeout(coachTimer); coachStep = step;
    if (!step) { box.classList.add('hidden'); box.replaceChildren(); return; }
    var t = UI.$('table').getBoundingClientRect(), kids = [];
    if (step === 1) {
      var a = pieceOf('fogo'), b = pieceOf('agua');
      if (!a || !b) { EG.Board.clear(); EG.Board.placeBase(); a = pieceOf('fogo'); b = pieceOf('agua'); }
      kids.push(h('div', { className: 'msg', style: { top: (t.top + 12) + 'px' } }, ['Arraste o 🔥 ', h('b', {}, 'Fogo'), ' sobre a 💧 ', h('b', {}, 'Água')]));
      kids.push(h('div', { className: 'hand', style: { left: (a.left + a.width / 2) + 'px', top: (a.top + a.height / 2) + 'px', '--dx': (b.left - a.left) + 'px', '--dy': (b.top - a.top) + 'px' } }, '👆'));
    } else if (step === 2) {
      var first = UI.$('shelf').querySelector('.el .orb-i'), r = first && first.getBoundingClientRect();
      kids.push(h('div', { className: 'msg', style: { top: (t.bottom - 110) + 'px' } }, ['Muito bem! Toque num elemento aqui embaixo para trazê-lo à mesa — ou arraste-o direto sobre outro.']));
      if (r) kids.push(h('div', { className: 'ring', style: { left: (r.left + r.width / 2) + 'px', top: (r.top + r.height / 2) + 'px' } }));
    } else {
      kids.push(h('div', { className: 'msg', style: { top: (t.top + 12) + 'px' } }, ['Agora é com você! Ficou sem ideias? Toque em 💡.']));
      coachTimer = setTimeout(function () { endTutorial(); }, 4000);
    }
    box.replaceChildren.apply(box, kids); box.classList.remove('hidden');
  }
  function endTutorial() { coach(0); if (!game.state.prefs.tutorialDone) { game.state.prefs.tutorialDone = true; game.emit('change'); } }
  function welcome() {
    var ov = UI.$('overlay');
    ov.replaceChildren(h('div', { className: 'reveal welcome', style: { '--c': '#f5c451' } }, [
      h('div', { className: 'rays' }), document.querySelector('.brand .logo').cloneNode(true), h('h1', {}, 'ELEMENTAL GOD'),
      h('p', {}, 'No princípio havia apenas Água, Fogo, Terra e Ar. Combine-os e crie o universo inteiro.'),
      h('p', { className: 'muted' }, game.total() + ' elementos para descobrir'),
      h('button', { className: 'btn primary', 'data-tut': '1' }, 'Começar'),
      h('div', {}, h('button', { className: 'btn', 'data-skip': '1', style: { 'margin-top': '10px', background: 'none', border: '0', color: '#a39fc9' } }, 'Pular tutorial'))
    ]));
    ov.classList.remove('hidden'); revealing = true;
  }

  /* ---------------- App ---------------- */
  var App = EG.App = {
    applyPrefs: function () {
      var p = game.state.prefs;
      EG.Audio.setPrefs(p); EG.FX.setReduce(p.reduceMotion);
      document.body.classList.toggle('reduce-motion', !!p.reduceMotion);
    },
    applyHint: function () {
      var hh = game.state.hint;
      if (!hh || hh.level < 2) return EG.Inventory.setHint([]);
      var ab = hh.pair.split('+'); EG.Inventory.setHint(hh.level >= 3 ? ab : [ab[0]]);
    },
    refreshAll: function () { App.applyPrefs(); EG.Inventory.render(); renderHUD(); renderChallenge(); },
    exportSave: function () {
      var name = 'elemental-god-progresso-' + EG.today() + '.json', txt = EG.Save.exportText(game);
      if (window.AndroidBridge && AndroidBridge.saveFile) { var okA = AndroidBridge.saveFile(name, txt); UI.toast(okA ? 'Progresso salvo em Downloads: ' + UI.esc(name) : 'Não foi possível salvar o arquivo.', { icon: okA ? '⬇️' : '⚠️' }); return; }
      var blob = new Blob([txt], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      UI.toast('Progresso exportado.', { icon: '⬇️' });
    },
    resetGame: function () {
      EG.Save.backup(game, 'Antes de reiniciar'); game.reset(); EG.Board.clear(); EG.Save.write(game);
      EG.Board.placeBase(); App.refreshAll(); UI.toast('Jogo reiniciado. Há um backup em Ajustes.', { icon: '🗑️' });
    },
    startTutorial: function () { coach(1); },
    game: function () { return game; }
  };

  function bindUI() {
    document.addEventListener('click', function (ev) {
      var o = ev.target.closest('[data-open]');
      if (o) { openMenu(false); EG.Panels.open(o.dataset.open); }
    });
    UI.$('menuToggle').addEventListener('click', function () { openMenu(true); });
    UI.$('menuLayer').addEventListener('click', function (ev) { if (ev.target === UI.$('menuLayer')) openMenu(false); });
    var ov = UI.$('overlay');
    ov.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-skip]')) { revealing = false; ov.classList.add('hidden'); endTutorial(); return; }
      if (ev.target.closest('[data-tut]')) { revealing = false; ov.classList.add('hidden'); App.startTutorial(); return; }
      if (ov.querySelector('.welcome')) return;
      nextReveal();
    });
    UI.$('importFile').addEventListener('change', function (ev) {
      var file = ev.target.files[0]; if (!file) return;
      var r = new FileReader();
      r.onload = function () {
        try { var n = EG.Save.importText(game, r.result); EG.Board.clear(); EG.Board.placeBase(); App.refreshAll(); EG.Panels.close(); UI.toast('Progresso importado: <b>' + n + '</b> elementos.', { icon: '⬆️' }); }
        catch (e) { UI.toast(UI.esc(e.message), { type: 'warn', icon: '⚠️', ms: 5000 }); EG.Audio.play('error'); }
        ev.target.value = '';
      };
      r.readAsText(file);
    });
    window.addEventListener('pointerdown', function unlock() { EG.Audio.unlock(); window.removeEventListener('pointerdown', unlock); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { openMenu(false); if (EG.Panels.isOpen()) EG.Panels.close(); else if (revealing && !ov.querySelector('.welcome')) nextReveal(); return; }
      if (ev.target.matches('input, textarea, select') || EG.Panels.isOpen()) return;
      if (ev.key === '/') { ev.preventDefault(); UI.$('searchToggle').click(); }
      if (ev.key.toLowerCase() === 'h') EG.Panels.open('hint');
    });
  }

  function bindGame() {
    var raf = 0;
    game.on('change', function () { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; EG.Inventory.render(); renderHUD(); renderChallenge(); }); });
    game.on('discover', onDiscover);
    game.on('board-add', function () { if (coachStep === 2) coach(3); });
    game.on('achievement', function (a) { EG.Audio.play('achievement'); UI.toast('<b>' + UI.esc(a.name) + '</b> conquista desbloqueada', { type: 'ach', icon: a.medal, ms: 3000 }); });
    game.on('mission', function (m) { EG.Audio.play('mission'); UI.toast('<b>' + UI.esc(m.name) + '</b> missão concluída · +' + m.coins + ' 🪙', { type: 'mission', icon: '🎯', ms: 3000 }); });
    game.on('level', function (l) { UI.toast('<b>Nível ' + l.level + '</b> ' + UI.esc(l.title), { type: 'ach', icon: '⬆️', ms: 3000 }); });
    game.on('era', function (era) { queueReveal({ type: 'era', era: era }); });
    game.on('daily', function () { EG.Audio.play('achievement'); UI.toast('<b>Descoberta do Dia</b> concluída · +50 🪙', { type: 'ach', icon: '📅', ms: 3500 }); });
    game.on('challenge', function (ev) {
      if (ev.type === 'start') UI.toast('<b>Desafio iniciado!</b> Crie o alvo antes do tempo acabar.', { icon: '⏱️' });
      if (ev.type === 'win') { EG.Audio.play('achievement'); UI.toast('<b>Desafio vencido!</b> +40 🪙', { type: 'ach', icon: '🏅' }); }
      if (ev.type === 'lose') { var t = game.db.el[ev.target]; EG.Audio.play('invalid'); UI.toast('<b>Desafio perdido.</b> O alvo era ' + t.emoji + ' ' + UI.esc(t.name) + '.', { type: 'warn', icon: '⏱️', ms: 4500 }); }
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
        UI.$('app').classList.remove('loading');
        EG.FX.init(UI.$('fx'));
        EG.Board.init(game); EG.Inventory.init(game); EG.Panels.init(game);
        bindUI(); bindGame(); EG.Save.autosave(game); EG.Save.dailyBackup(game);
        EG.Challenges.daily(game);
        game.checkAchievements(); game.checkMissions();
        App.refreshAll(); EG.Save.write(game);
        if (info.recovered) UI.toast('Progresso recuperado de uma cópia de segurança.', { icon: '🛟', ms: 5000 });
        if (!game.state.prefs.tutorialDone) welcome();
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
      document.body.textContent = 'Não foi possível iniciar o jogo: ' + err.message;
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
