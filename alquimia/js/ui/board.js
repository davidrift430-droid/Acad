/* Área de criação: cartões livres, arrastar/soltar, aproximação, fusão e combinação por clique. */
(function (EG) {
  'use strict';
  var UI = EG.UI, board, wrap, game, cards = [], uid = 0, selected = null, MAX = 40;
  var FAILS = [
    '{a} e {b} se encararam... e nada aconteceu.',
    '{a} + {b}? O universo ainda não está pronto para isso.',
    '{b} não parece se dar muito bem com {a}.',
    'Faísca de curiosidade, mas nenhuma reação.',
    '{a} tentou puxar conversa, mas {b} ignorou.',
    'Talvez falte um ingrediente intermediário...',
    'Os antigos alquimistas também tentaram essa. Sem sucesso.',
    'Uma nuvem de fumaça engraçada... e só.',
    '{a} e {b} decidiram continuar apenas amigos.'
  ];

  function cardSize() { var c = cards[0] && cards[0].el; return c ? { w: c.offsetWidth, h: c.offsetHeight } : { w: 84, h: 98 }; }
  function bounds() { return { w: board.clientWidth, h: board.clientHeight }; }

  function makeCard(id, x, y, opts) {
    opts = opts || {};
    var e = game.db.el[id], el = document.createElement('div');
    el.className = 'card' + (e.rarityIndex === 4 ? ' legend' : '') + (opts.pop ? ' pop' : '');
    el.style.setProperty('--c', UI.color(game.db, e));
    el.innerHTML = '<span class="em">' + e.emoji + '</span><span class="nm">' + UI.esc(e.name) + '</span><button class="x" title="Remover" aria-label="Remover">✕</button>';
    el.title = e.name;
    var c = { uid: ++uid, id: id, el: el, x: 0, y: 0 };
    board.appendChild(el); cards.push(c);
    place(c, x, y);
    bind(c);
    if (cards.length > MAX) remove(cards[0]);
    UI.$('boardEmpty').classList.add('hidden');
    return c;
  }
  function place(c, x, y) {
    var b = bounds(), s = { w: c.el.offsetWidth || 84, h: c.el.offsetHeight || 98 };
    c.x = UI.clamp(x, 4, Math.max(4, b.w - s.w - 4)); c.y = UI.clamp(y, 4, Math.max(4, b.h - s.h - 50));
    c.el.style.left = c.x + 'px'; c.el.style.top = c.y + 'px';
  }
  function remove(c) {
    cards = cards.filter(function (k) { return k !== c; });
    if (selected === c) selected = null;
    c.el.remove();
    if (!cards.length) UI.$('boardEmpty').classList.remove('hidden');
  }
  function center(c) { return { x: c.x + c.el.offsetWidth / 2, y: c.y + c.el.offsetHeight / 2 }; }
  /** Cartão mais próximo de um ponto (coordenadas da área), dentro do raio de aproximação. */
  function nearest(x, y, except) {
    var best = null, bd = 70;
    cards.forEach(function (c) {
      if (c === except) return;
      var p = center(c), d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = c; }
    });
    return best;
  }
  function toLocal(clientX, clientY) { var r = board.getBoundingClientRect(); return { x: clientX - r.left, y: clientY - r.top }; }

  function bind(c) {
    var el = c.el, start = null, moved = false, near = null, lastTap = 0;
    el.querySelector('.x').addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    el.querySelector('.x').addEventListener('click', function (ev) { ev.stopPropagation(); remove(c); });
    el.addEventListener('pointerdown', function (ev) {
      if (ev.button > 0) return;
      ev.preventDefault(); el.setPointerCapture(ev.pointerId);
      start = { px: ev.clientX, py: ev.clientY, x: c.x, y: c.y }; moved = false;
    });
    el.addEventListener('pointermove', function (ev) {
      if (!start) return;
      var dx = ev.clientX - start.px, dy = ev.clientY - start.py;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (!moved) { moved = true; el.classList.add('dragging'); EG.Audio.play('pick'); }
      place(c, start.x + dx, start.y + dy);
      var p = center(c), n = nearest(p.x, p.y, c);
      if (n !== near) { if (near) near.el.classList.remove('near'); near = n; if (near) near.el.classList.add('near'); }
    });
    function end(ev) {
      if (!start) return;
      start = null; el.classList.remove('dragging');
      if (near) near.el.classList.remove('near');
      if (moved) {
        // Soltou sobre o inventário: remove o cartão
        var inv = UI.$('inventory').getBoundingClientRect();
        if (ev.clientX >= inv.left && ev.clientX <= inv.right && ev.clientY >= inv.top && ev.clientY <= inv.bottom) { remove(c); near = null; return; }
        if (near) { var t = near; near = null; Board.combineCards(c, t); }
        else EG.Audio.play('drop');
        return;
      }
      // Toque: duplo toque abre a enciclopédia; toque simples seleciona para combinar
      var now = Date.now();
      if (now - lastTap < 320) { EG.Panels.open('encyclopedia', { id: c.id }); lastTap = 0; return; }
      lastTap = now;
      if (selected && selected !== c) { var s = selected; setSelected(null); Board.combineCards(s, c); }
      else setSelected(selected === c ? null : c);
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', function () { start = null; el.classList.remove('dragging'); if (near) near.el.classList.remove('near'); near = null; });
    el.addEventListener('contextmenu', function (ev) { ev.preventDefault(); EG.Panels.open('encyclopedia', { id: c.id }); });
  }
  function setSelected(c) {
    if (selected) selected.el.classList.remove('selected');
    selected = c; if (c) { c.el.classList.add('selected'); EG.Audio.play('select'); }
  }

  var Board = EG.Board = {
    init: function (g) {
      game = g; board = UI.$('board'); wrap = board.parentElement;
      board.addEventListener('pointerdown', function (ev) { if (ev.target === board) setSelected(null); });
      window.addEventListener('resize', function () { cards.forEach(function (c) { place(c, c.x, c.y); }); });
      UI.$('btnClear').addEventListener('click', function () { Board.clear(); });
      UI.$('btnArrange').addEventListener('click', function () { Board.arrange(); });
      UI.$('btnBase').addEventListener('click', function () { EG.STARTING.forEach(function (id, i) { Board.add(id, null, null, i); }); });
    },
    cards: function () { return cards; },
    /** Adiciona um elemento à área (posição opcional em coordenadas de tela). */
    add: function (id, clientX, clientY, slot) {
      var p, b = bounds(), s = cardSize();
      if (clientX != null) { p = toLocal(clientX, clientY); p.x -= s.w / 2; p.y -= s.h / 2; }
      else {
        var i = slot != null ? slot : cards.length;
        p = { x: b.w / 2 - s.w * 2.4 + (i % 4) * (s.w * 1.25) + (Math.random() * 16 - 8), y: b.h * .42 - s.h / 2 + Math.floor(i / 4) * 24 + (Math.random() * 16 - 8) };
      }
      var c = makeCard(id, p.x, p.y, { pop: true });
      EG.Audio.play('drop');
      game.emit('board-add', { id: id });
      return c;
    },
    /** Cartão (se houver) sob um ponto da tela, para soltar itens do inventário. */
    cardAt: function (clientX, clientY) { var p = toLocal(clientX, clientY); return nearest(p.x, p.y, null); },
    isOver: function (clientX, clientY) { var r = board.getBoundingClientRect(); return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom; },
    highlightAt: function (clientX, clientY) {
      var t = Board.isOver(clientX, clientY) ? Board.cardAt(clientX, clientY) : null;
      cards.forEach(function (c) { c.el.classList.toggle('near', c === t); });
      board.classList.toggle('drop-target', Board.isOver(clientX, clientY));
    },
    clearHighlight: function () { cards.forEach(function (c) { c.el.classList.remove('near'); }); board.classList.remove('drop-target'); },
    clear: function () { cards.slice().forEach(remove); },
    arrange: function () {
      var b = bounds(), s = cardSize(), cols = Math.max(1, Math.floor((b.w - 10) / (s.w + 12)));
      cards.forEach(function (c, i) { c.el.style.transition = 'left .35s, top .35s'; place(c, 10 + (i % cols) * (s.w + 12), 60 + Math.floor(i / cols) * (s.h + 12)); setTimeout(function () { c.el.style.transition = ''; }, 400); });
    },
    combineCards: function (a, b) {
      var at = center(b);
      Board.combineIds(a.id, b.id, { a: a, b: b, at: at });
    },
    /** Combina dois elementos (cartões ou do inventário) e mostra o resultado na área. */
    combineIds: function (idA, idB, ctx) {
      ctx = ctx || {};
      var res;
      try { res = game.combine(idA, idB); }
      catch (err) { UI.toast(UI.esc(err.message), { type: 'warn', icon: '⚠️' }); return null; }
      var b = bounds(), s = cardSize();
      var at = ctx.at || { x: b.w / 2, y: b.h * .42 };
      if (res.kind === 'invalid') {
        EG.Audio.play('invalid');
        [ctx.a, ctx.b].forEach(function (c, i) {
          if (!c) return;
          c.el.classList.remove('shake'); void c.el.offsetWidth; c.el.classList.add('shake');
          if (i === 0) place(c, c.x + (c.x < at.x ? -40 : 40), c.y + 20);
        });
        var A = game.db.el[idA], B = game.db.el[idB];
        UI.toast(UI.pick(FAILS).replace('{a}', UI.label(A)).replace('{b}', UI.label(B)), { icon: '💨' });
        return res;
      }
      EG.Audio.play('combine');
      [ctx.a, ctx.b].forEach(function (c) {
        if (!c) return;
        c.el.style.transition = 'all .32s cubic-bezier(.6,0,.8,.4)';
        c.el.style.left = (at.x - c.el.offsetWidth / 2) + 'px'; c.el.style.top = (at.y - c.el.offsetHeight / 2) + 'px';
        c.el.classList.add('fuse');
        setTimeout(function () { remove(c); }, 330);
      });
      setTimeout(function () {
        var e = game.db.el[res.result];
        makeCard(res.result, at.x - s.w / 2, at.y - s.h / 2, { pop: true });
        EG.FX.burst(at.x, at.y, UI.color(game.db, e), res.kind === 'new' ? (res.legendary ? 2.4 : 1.4) : .6);
        if (res.kind === 'known') {
          EG.Audio.play('known');
          UI.toast((res.newRecipe ? 'Nova receita para ' : 'Você já descobriu ') + '<b>' + UI.label(e) + '</b>' + (res.newRecipe ? 'Receita alternativa registrada!' : ''), { icon: '🔁' });
        }
      }, ctx.a || ctx.b ? 300 : 0);
      return res;
    },
    /** Pulso visual nos cartões de um elemento (usado pelas dicas). */
    flash: function (id) { cards.forEach(function (c) { if (c.id === id) { c.el.classList.remove('pop'); void c.el.offsetWidth; c.el.classList.add('pop'); } }); }
  };
})(window.EG);
