/* Mesa de alquimia: peças livres, arrastar e soltar uma sobre a outra para combinar. */
(function (EG) {
  'use strict';
  var UI = EG.UI, game, board, table, pieces = [], uid = 0, selected = null, ghost = null, MAX = 30, KEY = 'eg-board-v1';
  var FAILS = [
    'Nada aconteceu...', '{a} e {b} não reagiram.', 'Hmm, não combinam.', 'Só um pouco de fumaça...',
    '{a} ignorou {b}.', 'O universo não está pronto para isso.', 'Talvez falte um ingrediente.', 'Continuam apenas amigos.'
  ];

  function rect() { return board.getBoundingClientRect(); }
  function local(cx, cy) { var r = rect(); return { x: cx - r.left, y: cy - r.top }; }
  function orbSize() { return parseFloat(getComputedStyle(board).getPropertyValue('--orb')) || 64; }
  function clampPos(x, y) {
    var r = rect(), o = orbSize(), w = o * 0.75;
    return { x: UI.clamp(x, w, Math.max(w, r.width - w)), y: UI.clamp(y, o / 2 + 6, Math.max(o / 2 + 6, r.height - o / 2 - 30)) };
  }
  function setPos(p, x, y) { var c = clampPos(x, y); p.x = c.x; p.y = c.y; p.el.style.left = c.x + 'px'; p.el.style.top = c.y + 'px'; }

  function makePiece(id, x, y, anim) {
    var el = UI.orbNode(game.db, game.db.el[id], 'piece' + (anim === 'pop' ? ' pop' : ''));
    var p = { uid: ++uid, id: id, el: el, x: 0, y: 0 };
    board.appendChild(el); pieces.push(p); setPos(p, x, y); bind(p);
    if (pieces.length > MAX) remove(pieces[0], true);
    emptyState(); persist();
    return p;
  }
  function remove(p, animated) {
    pieces = pieces.filter(function (k) { return k !== p; });
    if (selected === p) selected = null;
    if (animated) { p.el.classList.add('out'); setTimeout(function () { p.el.remove(); }, 260); } else p.el.remove();
    emptyState(); persist();
  }
  function emptyState() { UI.$('boardEmpty').classList.toggle('hidden', pieces.length > 0); }
  function persist() {
    try {
      var r = rect(); if (!r.width) return;
      localStorage.setItem(KEY, JSON.stringify(pieces.map(function (p) { return [p.id, +(p.x / r.width).toFixed(3), +(p.y / r.height).toFixed(3)]; })));
    } catch (e) { /* armazenamento indisponível */ }
  }

  /** Peça mais próxima de um ponto da tela, dentro do raio de fusão. */
  function targetAt(cx, cy, except) {
    var l = local(cx, cy), best = null, bd = orbSize() * 0.85;
    pieces.forEach(function (p) {
      if (p === except) return;
      var d = Math.hypot(p.x - l.x, p.y - l.y);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }
  var lit = null;
  function highlight(p) { if (lit === p) return; if (lit) lit.el.classList.remove('near'); lit = p; if (p) p.el.classList.add('near'); }
  function over(el, cx, cy) { var r = el.getBoundingClientRect(); return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom; }

  /** Lugar livre perto do centro da mesa. */
  function freeSpot() {
    var r = rect(), o = orbSize(), cx = r.width / 2, cy = r.height * 0.46, step = o * 1.45;
    for (var ring = 0; ring < 8; ring++) {
      var n = ring === 0 ? 1 : ring * 6;
      for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2 + ring * 0.5, x = cx + Math.cos(a) * ring * step, y = cy + Math.sin(a) * ring * step * 0.8;
        var c = clampPos(x, y);
        if (Math.abs(c.x - x) > 2 || Math.abs(c.y - y) > 2) continue;
        if (pieces.every(function (p) { return Math.hypot(p.x - x, p.y - y) > step * 0.9; })) return { x: x, y: y };
      }
    }
    return { x: cx + (Math.random() - .5) * 80, y: cy + (Math.random() - .5) * 60 };
  }

  function floatMsg(x, y, text, good) {
    var m = document.createElement('div');
    m.className = 'float-msg' + (good ? ' good' : '');
    m.textContent = text; m.style.left = UI.clamp(x, 120, Math.max(120, rect().width - 120)) + 'px'; m.style.top = Math.max(44, y - orbSize() / 2 - 8) + 'px';
    table.appendChild(m); setTimeout(function () { m.remove(); }, 1900);
  }

  /* ---------- Gestos sobre as peças da mesa ---------- */
  function bind(p) {
    var el = p.el, st = null, moved = false, press = 0;
    el.addEventListener('pointerdown', function (ev) {
      if (ev.button > 0) return;
      ev.preventDefault(); el.setPointerCapture(ev.pointerId);
      st = { cx: ev.clientX, cy: ev.clientY, x: p.x, y: p.y }; moved = false; game.markSeen(p.id);
      press = setTimeout(function () { if (st && !moved) { st = null; EG.Panels.open('encyclopedia', { id: p.id }); } }, 520);
    });
    el.addEventListener('pointermove', function (ev) {
      if (!st) return;
      var dx = ev.clientX - st.cx, dy = ev.clientY - st.cy;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (!moved) { moved = true; clearTimeout(press); el.classList.add('dragging'); setSelected(null); EG.Audio.play('pick'); }
      setPos(p, st.x + dx, st.y + dy);
      highlight(targetAt(ev.clientX, ev.clientY, p));
    });
    el.addEventListener('pointerup', function (ev) {
      clearTimeout(press);
      if (!st) return;
      st = null; el.classList.remove('dragging');
      var t = lit; highlight(null);
      if (moved) {
        if (over(UI.$('drawer'), ev.clientX, ev.clientY)) { remove(p, true); return; }
        if (t) Board.combine(p.id, t.id, { a: p, b: t });
        else { EG.Audio.play('drop'); persist(); }
        return;
      }
      // Toque: seleciona; tocar em outra peça combina as duas
      if (selected && selected !== p) { var s = selected; setSelected(null); Board.combine(s.id, p.id, { a: s, b: p }); }
      else setSelected(selected === p ? null : p);
    });
    el.addEventListener('pointercancel', function () { clearTimeout(press); st = null; el.classList.remove('dragging'); highlight(null); });
    el.addEventListener('contextmenu', function (ev) { ev.preventDefault(); EG.Panels.open('encyclopedia', { id: p.id }); });
  }
  function setSelected(p) {
    if (selected) selected.el.classList.remove('selected');
    selected = p; if (p) { p.el.classList.add('selected'); EG.Audio.play('select'); }
  }

  var Board = EG.Board = {
    init: function (g) {
      game = g; board = UI.$('board'); table = UI.$('table');
      board.addEventListener('pointerdown', function (ev) { if (ev.target === board) setSelected(null); });
      UI.$('btnClear').addEventListener('click', function () { Board.clear(true); });
      var saved = null, r = rect();
      try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
      if (saved && saved.length) saved.forEach(function (s) { if (game.has(s[0])) makePiece(s[0], s[1] * r.width, s[2] * r.height); });
      if (!pieces.length) Board.placeBase();
      var lastW = r.width, lastH = r.height;
      window.addEventListener('resize', function () {
        var n = rect(); if (!n.width || !lastW) return;
        pieces.forEach(function (p) { setPos(p, p.x * n.width / lastW, p.y * n.height / lastH); });
        lastW = n.width; lastH = n.height; persist();
      });
    },
    pieces: function () { return pieces; },
    /** Os quatro fundamentais, em losango no centro da mesa. */
    placeBase: function () {
      var r = rect(), o = orbSize(), cx = r.width / 2, cy = r.height * 0.46, dx = Math.min(r.width * 0.28, o * 2), dy = Math.min(r.height * 0.26, o * 1.5);
      [[0, -dy], [-dx, 0], [dx, 0], [0, dy]].forEach(function (d, i) { makePiece(EG.STARTING[i], cx + d[0], cy + d[1], 'pop'); });
    },
    /** Coloca um elemento na mesa (posição de tela opcional; `from` anima a partir de um retângulo). */
    add: function (id, cx, cy, slot, from) {
      var pos = cx != null ? local(cx, cy) : freeSpot();
      var p = makePiece(id, pos.x, pos.y, from ? null : 'pop');
      if (from && p.el.animate) {
        var r = rect(), fx = from.left + from.width / 2 - r.left - p.x, fy = from.top + from.height / 2 - r.top - p.y;
        p.el.animate([{ transform: 'translate(' + fx + 'px,' + fy + 'px) scale(.8)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1.1)' });
      }
      EG.Audio.play('drop');
      game.emit('board-add', { id: id });
      return p;
    },
    /* --- Arrastar a partir da gaveta (fantasma que segue o dedo) --- */
    ghostStart: function (id, cx, cy) {
      Board.ghostCancel();
      ghost = UI.orbNode(game.db, game.db.el[id], 'ghost');
      ghost.style.setProperty('--orb', orbSize() + 'px');
      document.body.appendChild(ghost); Board.ghostMove(cx, cy); EG.Audio.play('pick');
    },
    ghostMove: function (cx, cy) {
      if (!ghost) return;
      ghost.style.left = cx + 'px'; ghost.style.top = cy + 'px';
      highlight(over(board, cx, cy) ? targetAt(cx, cy, null) : null);
    },
    ghostEnd: function (cx, cy) {
      if (!ghost) return false;
      var id = ghost.dataset.id, t = lit; ghost.remove(); ghost = null; highlight(null);
      if (!over(board, cx, cy)) return false;
      if (t) { var l = local(cx, cy), p = makePiece(id, l.x, l.y); Board.combine(id, t.id, { a: p, b: t }); }
      else Board.add(id, cx, cy);
      return true;
    },
    ghostCancel: function () { if (ghost) { ghost.remove(); ghost = null; } highlight(null); },
    clear: function (animated) { pieces.slice().forEach(function (p) { remove(p, animated); }); },
    /** Combina dois elementos; `ctx.a`/`ctx.b` são as peças da mesa envolvidas. */
    combine: function (idA, idB, ctx) {
      ctx = ctx || {};
      var res;
      try { res = game.combine(idA, idB); }
      catch (err) { UI.toast(UI.esc(err.message), { type: 'warn', icon: '⚠️' }); return null; }
      var A = game.db.el[idA], B = game.db.el[idB], at = ctx.b ? { x: ctx.b.x, y: ctx.b.y } : freeSpot();
      if (res.kind === 'invalid') {
        EG.Audio.play('invalid');
        if (ctx.b) { ctx.b.el.classList.remove('shake'); void ctx.b.el.offsetWidth; ctx.b.el.classList.add('shake'); }
        if (ctx.a && ctx.b) {
          var ang = Math.atan2(ctx.a.y - ctx.b.y, ctx.a.x - ctx.b.x) || 0.8, dist = orbSize() * 1.35;
          ctx.a.el.style.transition = 'left .3s cubic-bezier(.2,.9,.3,1.3), top .3s cubic-bezier(.2,.9,.3,1.3)';
          setPos(ctx.a, ctx.b.x + Math.cos(ang) * dist, ctx.b.y + Math.sin(ang) * dist);
          setTimeout(function () { ctx.a.el.style.transition = ''; }, 320); persist();
        }
        floatMsg(at.x, at.y, UI.pick(FAILS).replace('{a}', A.name).replace('{b}', B.name));
        return res;
      }
      EG.Audio.play('combine');
      [ctx.a, ctx.b].forEach(function (p) {
        if (!p) return;
        pieces = pieces.filter(function (k) { return k !== p; });
        if (selected === p) selected = null;
        p.el.style.left = at.x + 'px'; p.el.style.top = at.y + 'px'; p.el.classList.add('fuse');
        setTimeout(function () { p.el.remove(); }, 290);
      });
      setTimeout(function () {
        var e = game.db.el[res.result];
        makePiece(res.result, at.x, at.y, 'pop');
        EG.FX.burst(at.x, at.y, UI.color(game.db, e), res.kind === 'new' ? (res.legendary ? 2.4 : 1.4) : .6);
        if (res.kind === 'known') { EG.Audio.play('known'); floatMsg(at.x, at.y, res.newRecipe ? '✨ Nova receita para ' + e.name + '!' : 'Você já tem ' + e.name, !!res.newRecipe); }
      }, ctx.a || ctx.b ? 270 : 0);
      return res;
    },
    /** Compatibilidade: combinar por ids (desafios, testes). */
    combineIds: function (a, b) { return Board.combine(a, b, {}); },
    flash: function (id) { pieces.forEach(function (p) { if (p.id === id) { p.el.classList.remove('pop'); void p.el.offsetWidth; p.el.classList.add('pop'); } }); }
  };
})(window.EG);
