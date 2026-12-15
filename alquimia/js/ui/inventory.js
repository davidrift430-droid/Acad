/* Gaveta de elementos: grupos, pesquisa e gestos (tocar traz à mesa, arrastar solta/combina). */
(function (EG) {
  'use strict';
  var UI = EG.UI, game, shelf, f = { cat: 'all', q: '' }, hintIds = [];

  function norm(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  /** Gaveta lateral (rolagem vertical) em telas largas; embaixo (rolagem horizontal) no celular. */
  function vertical() { return matchMedia('(min-width: 900px) and (min-aspect-ratio: 1/1)').matches; }

  function list() {
    var db = game.db, s = game.state, q = norm(f.q.trim()), out = [];
    game.ownedIds().forEach(function (id) {
      var e = db.el[id];
      if (f.cat === 'fav' && !s.favs[id]) return;
      if (f.cat !== 'all' && f.cat !== 'fav' && e.cat !== f.cat) return;
      if (q && norm(e.name).indexOf(q) < 0) return;
      out.push(e);
    });
    var sort = s.prefs.sort === 'alpha' || s.prefs.sort === 'rarity' ? s.prefs.sort : 'date';
    out.sort(function (a, b) {
      if (sort === 'alpha') return a.name.localeCompare(b.name, 'pt');
      if (sort === 'rarity') return b.rarityIndex - a.rarityIndex || a.name.localeCompare(b.name, 'pt');
      return s.found[b.id] - s.found[a.id] || a.name.localeCompare(b.name, 'pt');
    });
    return out;
  }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  function renderGroups() {
    var db = game.db, prog = EG.Progression.categories(game), s = game.state, box = UI.$('groups'), frag = document.createDocumentFragment();
    function add(id, icon, name, count, color, isNew) {
      var b = el('button', 'grp' + (f.cat === id ? ' on' : '') + (isNew ? ' new' : ''), icon);
      b.dataset.cat = id; b.title = name; b.setAttribute('aria-label', name); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', f.cat === id);
      b.style.setProperty('--c', color);
      if (count != null) b.appendChild(el('i', null, count));
      frag.appendChild(b);
    }
    var newBy = {};
    game.ownedIds().forEach(function (id) { if (game.isNew(id)) newBy[db.el[id].cat] = true; });
    add('all', '🌌', 'Todos', game.count(), '#f5c451', false);
    var nf = Object.keys(s.favs).length;
    if (nf) add('fav', '⭐', 'Favoritos', nf, '#f5c451', false);
    Object.keys(db.categories).forEach(function (c) {
      var o = prog[c], cat = db.categories[c];
      if (!o.found) return;
      add(c, cat.icon, cat.name, o.found, cat.color, newBy[c]);
    });
    box.replaceChildren(frag);
    var title = UI.$('groupTitle'), name = f.cat === 'all' ? 'Todos os elementos' : f.cat === 'fav' ? 'Favoritos' : db.categories[f.cat].name;
    var n = f.cat === 'all' ? game.count() + ' / ' + game.total() : f.cat === 'fav' ? nf : prog[f.cat].found + ' / ' + prog[f.cat].total;
    title.replaceChildren(document.createTextNode(name), el('small', null, n));
  }

  function renderShelf() {
    var items = list(), frag = document.createDocumentFragment();
    items.forEach(function (e) {
      var t = UI.orbNode(game.db, e, 'el' + (game.isNew(e.id) ? ' new' : '') + (game.isExhausted(e.id) ? ' done' : '') + (hintIds.indexOf(e.id) >= 0 ? ' hint-glow' : ''));
      frag.appendChild(t);
    });
    if (!items.length) frag.appendChild(el('div', 'shelf-empty', f.q ? 'Nada encontrado para “' + f.q + '”.' : f.cat === 'fav' ? 'Nenhum favorito ainda.' : 'Nenhum elemento neste grupo ainda.'));
    shelf.replaceChildren(frag);
  }

  /* ---------- Gestos ---------- */
  function bindGestures() {
    var st = null;
    function reset() { if (st) { clearTimeout(st.press); if (st.tile) st.tile.classList.remove('lifted'); } st = null; }
    shelf.addEventListener('pointerdown', function (ev) {
      var t = ev.target.closest('.el'); if (!t || ev.button > 0) return;
      reset();
      st = { id: t.dataset.id, tile: t, x: ev.clientX, y: ev.clientY, pid: ev.pointerId, mouse: ev.pointerType === 'mouse', drag: false, done: false };
      if (st.mouse) ev.preventDefault();
      st.press = setTimeout(function () { if (st && !st.drag) { st.done = true; EG.Audio.play('select'); EG.Panels.open('encyclopedia', { id: st.id }); } }, 520);
    });
    shelf.addEventListener('pointermove', function (ev) {
      if (!st || ev.pointerId !== st.pid || st.done) return;
      if (st.drag) { ev.preventDefault(); EG.Board.ghostMove(ev.clientX, ev.clientY); return; }
      var dx = ev.clientX - st.x, dy = ev.clientY - st.y, d = Math.hypot(dx, dy);
      if (d < 8) return;
      clearTimeout(st.press);
      // No toque, o eixo de rolagem rola a gaveta; o outro eixo pega o elemento.
      var grab = st.mouse || (vertical() ? Math.abs(dx) > Math.abs(dy) : Math.abs(dy) > Math.abs(dx));
      if (!grab) { st = null; return; }
      st.drag = true;
      try { st.tile.setPointerCapture(st.pid); } catch (e) { /* ignora */ }
      st.tile.classList.add('lifted');
      EG.Board.ghostStart(st.id, ev.clientX, ev.clientY);
    });
    shelf.addEventListener('pointerup', function (ev) {
      if (!st || ev.pointerId !== st.pid) return;
      var s = st; reset();
      if (s.done) return;
      game.markSeen(s.id);
      if (s.drag) { EG.Board.ghostEnd(ev.clientX, ev.clientY); return; }
      EG.Board.add(s.id, null, null, null, s.tile.getBoundingClientRect());
    });
    shelf.addEventListener('pointercancel', function () { if (st && st.drag) EG.Board.ghostCancel(); reset(); });
    shelf.addEventListener('contextmenu', function (ev) { var t = ev.target.closest('.el'); if (t) { ev.preventDefault(); reset(); EG.Panels.open('encyclopedia', { id: t.dataset.id }); } });
    // Roda do mouse rola a gaveta horizontal
    shelf.addEventListener('wheel', function (ev) { if (!vertical() && Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) { shelf.scrollLeft += ev.deltaY; ev.preventDefault(); } }, { passive: false });
  }

  var Inv = EG.Inventory = {
    init: function (g) {
      game = g; shelf = UI.$('shelf');
      bindGestures();
      UI.$('groups').addEventListener('click', function (ev) {
        var b = ev.target.closest('.grp'); if (!b) return;
        f.cat = b.dataset.cat; EG.Audio.play('select'); Inv.render(); shelf.scrollLeft = 0; shelf.scrollTop = 0;
      });
      UI.$('searchToggle').addEventListener('click', function () {
        var row = UI.$('searchRow'), open = row.classList.toggle('hidden') === false;
        UI.$('searchToggle').classList.toggle('on', open);
        if (open) UI.$('search').focus(); else { f.q = ''; UI.$('search').value = ''; Inv.render(); }
      });
      UI.$('search').addEventListener('input', function (ev) { f.q = ev.target.value; renderShelf(); });
      UI.$('sort').addEventListener('change', function (ev) { game.state.prefs.sort = ev.target.value; game.emit('change'); });
    },
    setHint: function (ids) { hintIds = ids || []; if (game) renderShelf(); },
    showCategory: function (cat) { f.cat = cat; f.q = ''; UI.$('search').value = ''; Inv.render(); },
    filter: function () { return { cat: f.cat, q: f.q }; },
    render: function () {
      if (f.cat !== 'all' && f.cat !== 'fav' && !EG.Progression.categories(game)[f.cat].found) f.cat = 'all';
      if (f.cat === 'fav' && !Object.keys(game.state.favs).length) f.cat = 'all';
      UI.$('sort').value = game.state.prefs.sort === 'alpha' || game.state.prefs.sort === 'rarity' ? game.state.prefs.sort : 'date';
      renderGroups(); renderShelf();
    }
  };
})(window.EG);
