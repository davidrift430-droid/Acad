/* Inventário: filtros, pesquisa, ordenação, grade/lista, favoritos, novos, seleção e arrastar para a área. */
(function (EG) {
  'use strict';
  var UI = EG.UI, game, grid, f = { cat: 'all', q: '' }, selectedId = null, drag = null, hintIds = [];

  function norm(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  function list() {
    var db = game.db, s = game.state, q = norm(f.q.trim()), out = [];
    game.ownedIds().forEach(function (id) {
      var e = db.el[id];
      if (f.cat === 'fav' && !s.favs[id]) return;
      if (f.cat === 'new' && !game.isNew(id)) return;
      if (f.cat !== 'all' && f.cat !== 'fav' && f.cat !== 'new' && e.cat !== f.cat) return;
      if (q && norm(e.name).indexOf(q) < 0 && norm(db.categories[e.cat].name).indexOf(q) < 0) return;
      out.push(e);
    });
    var sort = s.prefs.sort;
    out.sort(function (a, b) {
      if (sort === 'alpha') return a.name.localeCompare(b.name, 'pt');
      if (sort === 'rarity') return b.rarityIndex - a.rarityIndex || a.name.localeCompare(b.name, 'pt');
      if (sort === 'cat') return db.categories[a.cat].name.localeCompare(db.categories[b.cat].name, 'pt') || a.name.localeCompare(b.name, 'pt');
      return s.found[b.id] - s.found[a.id] || a.name.localeCompare(b.name, 'pt');
    });
    return out;
  }

  function tileHTML(e) {
    var db = game.db, s = game.state, r = db.rarities[e.rarityIndex];
    var cls = 'tile' + (game.isExhausted(e.id) ? ' done' : '') + (selectedId === e.id ? ' selected' : '') + (hintIds.indexOf(e.id) >= 0 ? ' hint-glow' : '');
    return '<div class="' + cls + '" data-id="' + e.id + '" style="--c:' + db.categories[e.cat].color + '" title="' + UI.esc(e.name) + ' — ' + r.name + '">' +
      (game.isNew(e.id) ? '<span class="newb">NOVO</span>' : '') +
      '<span class="rd" style="background:' + r.color + '"></span>' +
      '<span class="em">' + e.emoji + '</span><span class="nm">' + UI.esc(e.name) + '</span>' +
      '<span class="meta">' + UI.esc(db.categories[e.cat].name) + ' · ' + r.name + '</span>' +
      '<button class="fav' + (s.favs[e.id] ? ' on' : '') + '" data-act="fav" title="Favorito" aria-label="Favorito">★</button>' +
      '<button class="info" data-act="info" title="Enciclopédia" aria-label="Ver na enciclopédia">ⓘ</button></div>';
  }

  function renderChips() {
    var db = game.db, prog = EG.Progression.categories(game), s = game.state;
    var nNew = game.ownedIds().filter(function (id) { return game.isNew(id); }).length;
    var h = chip('all', '✦', 'Todos', game.count(), '#f5c451') + chip('fav', '⭐', 'Favoritos', Object.keys(s.favs).length, '#f5c451') + chip('new', '🆕', 'Novos', nNew, '#ff6b8b');
    Object.keys(db.categories).forEach(function (c) {
      var o = prog[c], cat = db.categories[c];
      if (c === 'secreto' && !o.found) return;
      h += chip(c, cat.icon, cat.name, o.found + '/' + o.total, cat.color, !o.found);
    });
    UI.$('catChips').innerHTML = h;
    function chip(id, icon, name, n, color, empty) {
      return '<button class="chip' + (f.cat === id ? ' on' : '') + (empty ? ' empty' : '') + '" data-cat="' + id + '" style="--c:' + color + '" role="tab" aria-selected="' + (f.cat === id) + '">' + icon + ' ' + UI.esc(name) + ' <small>' + n + '</small></button>';
    }
  }

  function renderSelection() {
    var bar = UI.$('selectionBar');
    grid.querySelectorAll('.tile.partner').forEach(function (t) { t.classList.remove('partner'); });
    if (!selectedId) { bar.classList.add('hidden'); return; }
    var e = game.db.el[selectedId], known = game.usesOf(selectedId).filter(function (u) { return u.known; });
    var h = '<div class="sb-top"><span><b>' + UI.label(e) + '</b> selecionado — toque em outro elemento para combinar.</span>' +
      '<span><button class="btn" data-sb="board" title="Enviar para a área">⤴</button> <button class="btn" data-sb="info" title="Ver na enciclopédia">ⓘ</button> <button class="btn" data-sb="close" title="Cancelar seleção">✕</button></span></div>';
    h += '<div class="known">' + (known.length ? known.map(function (u) {
      var o = game.db.el[u.other], r = game.db.el[u.result];
      return '<span>+ ' + o.emoji + ' ' + UI.esc(o.name) + ' = ' + r.emoji + ' ' + UI.esc(r.name) + '</span>';
    }).join('') : '<span class="muted">Nenhuma combinação conhecida com este elemento ainda.</span>') + '</div>';
    bar.innerHTML = h; bar.classList.remove('hidden');
    known.forEach(function (u) { var t = grid.querySelector('.tile[data-id="' + u.other + '"]'); if (t) t.classList.add('partner'); });
  }

  function select(id) { selectedId = id; if (id) { game.markSeen(id); EG.Audio.play('select'); } Inv.render(); }

  function tapTile(id) {
    if (!selectedId) return select(id);
    if (selectedId === id) return select(null);
    var a = selectedId; selectedId = null;
    game.markSeen(id);
    EG.Board.combineIds(a, id);
    Inv.render();
  }

  /* ---- Arrastar do inventário (mouse: movimento; toque: pressionar e segurar) ---- */
  function startDrag(id, ev) {
    var e = game.db.el[id], g = document.createElement('div');
    g.className = 'card ghost dragging'; g.style.setProperty('--c', UI.color(game.db, e));
    g.innerHTML = '<span class="em">' + e.emoji + '</span><span class="nm">' + UI.esc(e.name) + '</span>';
    document.body.appendChild(g);
    drag = { id: id, ghost: g, active: true }; moveGhost(ev.clientX, ev.clientY);
    game.markSeen(id); EG.Audio.play('pick');
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { /* opcional */ }
  }
  function moveGhost(x, y) {
    if (!drag) return;
    drag.ghost.style.transform = 'translate(' + (x - 42) + 'px,' + (y - 49) + 'px) scale(1.08) rotate(-3deg)';
    EG.Board.highlightAt(x, y);
    grid.querySelectorAll('.tile.partner').forEach(function (t) { t.classList.remove('partner'); });
    var under = document.elementFromPoint(x, y), t = under && under.closest && under.closest('.inv-grid .tile');
    if (t && t.dataset.id !== drag.id) t.classList.add('partner');
  }
  function endDrag(x, y) {
    if (!drag) return;
    var id = drag.id; drag.ghost.remove(); drag = null; EG.Board.clearHighlight();
    if (EG.Board.isOver(x, y)) {
      var c = EG.Board.cardAt(x, y);
      if (c) EG.Board.combineIds(id, c.id, { b: c, at: { x: c.x + c.el.offsetWidth / 2, y: c.y + c.el.offsetHeight / 2 } });
      else EG.Board.add(id, x, y);
    } else {
      var under = document.elementFromPoint(x, y), t = under && under.closest && under.closest('.inv-grid .tile');
      if (t && t.dataset.id) EG.Board.combineIds(id, t.dataset.id);
    }
    Inv.render();
  }

  function bindGrid() {
    var press = null;
    grid.addEventListener('pointerdown', function (ev) {
      var t = ev.target.closest('.tile'); if (!t || ev.target.closest('[data-act]') || ev.button > 0) return;
      press = { id: t.dataset.id, x: ev.clientX, y: ev.clientY, touch: ev.pointerType !== 'mouse', time: Date.now(), timer: null, pid: ev.pointerId };
      if (press.touch) press.timer = setTimeout(function () { if (press) { startDrag(press.id, press); press.dragging = true; } }, 230);
    });
    window.addEventListener('pointermove', function (ev) {
      if (!press) return;
      var d = Math.hypot(ev.clientX - press.x, ev.clientY - press.y);
      if (press.dragging) { moveGhost(ev.clientX, ev.clientY); return; }
      if (d > 7) {
        if (press.touch) { clearTimeout(press.timer); press = null; return; } // rolagem
        press.dragging = true; startDrag(press.id, ev);
      }
    });
    window.addEventListener('pointerup', function (ev) {
      if (!press) return;
      clearTimeout(press.timer);
      var p = press; press = null;
      if (p.dragging) { endDrag(ev.clientX, ev.clientY); return; }
      if (Date.now() - p.time < 600) tapTile(p.id);
    });
    window.addEventListener('pointercancel', function () { if (press) { clearTimeout(press.timer); if (press.dragging) endDrag(-1, -1); press = null; } });
    grid.addEventListener('touchmove', function (ev) { if (drag) ev.preventDefault(); }, { passive: false });
    grid.addEventListener('contextmenu', function (ev) { if (ev.target.closest('.tile')) ev.preventDefault(); });
    grid.addEventListener('dblclick', function (ev) { var t = ev.target.closest('.tile'); if (t && !ev.target.closest('[data-act]')) { selectedId = null; EG.Board.add(t.dataset.id); Inv.render(); } });
    grid.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-act]'); if (!b) return;
      var id = b.closest('.tile').dataset.id;
      if (b.dataset.act === 'fav') { var on = game.toggleFav(id); EG.Audio.play('select'); UI.toast(on ? 'Adicionado aos favoritos: <b>' + UI.label(game.db.el[id]) + '</b>' : 'Removido dos favoritos.', { icon: '⭐', ms: 1800 }); }
      if (b.dataset.act === 'info') EG.Panels.open('encyclopedia', { id: id });
    });
  }

  var Inv = EG.Inventory = {
    init: function (g) {
      game = g; grid = UI.$('invGrid');
      bindGrid();
      UI.$('search').addEventListener('input', function (ev) { f.q = ev.target.value; Inv.render(); });
      UI.$('sort').value = game.state.prefs.sort;
      UI.$('sort').addEventListener('change', function (ev) { game.state.prefs.sort = ev.target.value; game.emit('change'); });
      UI.$('viewToggle').addEventListener('click', function () { game.state.prefs.view = game.state.prefs.view === 'grid' ? 'list' : 'grid'; game.emit('change'); });
      UI.$('catChips').addEventListener('click', function (ev) { var c = ev.target.closest('.chip'); if (c) { f.cat = c.dataset.cat; Inv.render(); grid.scrollTop = 0; } });
      UI.$('selectionBar').addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-sb]'); if (!b || !selectedId) return;
        if (b.dataset.sb === 'board') { EG.Board.add(selectedId); select(null); }
        else if (b.dataset.sb === 'info') EG.Panels.open('encyclopedia', { id: selectedId });
        else select(null);
      });
    },
    setHint: function (ids) { hintIds = ids || []; Inv.render(); },
    showCategory: function (cat) { f.cat = cat; f.q = ''; UI.$('search').value = ''; Inv.render(); },
    render: function () {
      var items = list(), view = game.state.prefs.view;
      grid.classList.toggle('list', view === 'list');
      UI.$('viewToggle').textContent = view === 'list' ? '☰' : '▦';
      grid.innerHTML = items.length ? items.map(tileHTML).join('') :
        '<div class="inv-empty">' + (f.q ? 'Nenhum elemento encontrado para “' + UI.esc(f.q) + '”.' : f.cat === 'fav' ? 'Toque na ★ de um elemento para marcá-lo como favorito.' : f.cat === 'new' ? 'Nenhuma descoberta nova por aqui.' : 'Você ainda não descobriu elementos desta categoria.') + '</div>';
      UI.$('invCount').textContent = items.length + ' exibidos · ' + game.count() + ' descobertos';
      renderChips(); renderSelection();
    }
  };
})(window.EG);
