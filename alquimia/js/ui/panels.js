/* Janelas: enciclopédia, árvore, receitas, conquistas, missões, estatísticas, eras, desafios, dicas e ajustes. */
(function (EG) {
  'use strict';
  var UI = EG.UI, game, layer, modal, current = null, encyState = { cat: 'all', q: '' }, statsTab = 'geral';

  function head(title, extra) { return '<div class="m-head"><h2>' + title + '</h2>' + (extra || '') + '<button class="m-close" data-close aria-label="Fechar">✕</button></div>'; }
  function bar(pct, color) { return '<div class="bar"><i style="width:' + Math.round(pct * 100) + '%;' + (color ? 'background:' + color : '') + '"></i></div>'; }
  function elLink(id) { var e = game.db.el[id]; return '<a class="link" data-el="' + id + '">' + UI.label(e) + '</a>'; }
  function unknown() { return '<span class="unk">❔ ???</span>'; }
  function norm(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  /* ---------------- Enciclopédia ---------------- */
  function encyclopedia(opts) {
    if (opts && opts.id) return detail(opts.id);
    var db = game.db, prog = EG.Progression.categories(game), q = norm(encyState.q.trim());
    var hiddenSecrets = db.list.filter(function (e) { return e.secret && !game.has(e.id); }).length;
    var cats = '<button data-ecat="all" class="' + (encyState.cat === 'all' ? 'on' : '') + '" style="--c:#f5c451"><span>✦</span><span>Todas</span><em>' + Math.round(game.count() / game.total() * 100) + '%</em>' + bar(game.count() / game.total(), '#f5c451') + '</button>';
    Object.keys(db.categories).forEach(function (c) {
      var o = prog[c], cat = db.categories[c];
      cats += '<button data-ecat="' + c + '" class="' + (encyState.cat === c ? 'on' : '') + '" style="--c:' + cat.color + '"><span>' + cat.icon + '</span><span>' + UI.esc(cat.name) + '</span><em>' + Math.round(o.pct * 100) + '%</em>' + bar(o.pct, cat.color) + '</button>';
    });
    var items = db.list.filter(function (e) {
      if (encyState.cat !== 'all' && e.cat !== encyState.cat) return false;
      if (e.secret && !game.has(e.id)) return false;
      if (q) return game.has(e.id) && norm(e.name).indexOf(q) >= 0;
      return true;
    });
    var grid = items.map(function (e) {
      var k = game.has(e.id), c = db.categories[e.cat].color;
      return '<div class="tile' + (k ? '' : ' unknown') + '" data-el="' + e.id + '" style="--c:' + c + '">' + (k && game.isNew(e.id) ? '<span class="newb">NOVO</span>' : '') +
        '<span class="rd" style="background:' + (k ? db.rarities[e.rarityIndex].color : '#555') + '"></span><span class="em">' + (k ? e.emoji : '❔') + '</span><span class="nm">' + (k ? UI.esc(e.name) : '???') + '</span></div>';
    }).join('');
    var sec = encyState.cat === 'all' || encyState.cat === 'secreto' ? (hiddenSecrets ? '<p class="muted">🗝️ ' + hiddenSecrets + ' elementos secretos ainda ocultos. Eles só aparecem quando descobertos.</p>' : '') : '';
    return head('📖 Enciclopédia', '<input id="encySearch" type="search" placeholder="Buscar descoberto..." value="' + UI.esc(encyState.q) + '" style="padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:rgba(0,0,0,.3);width:min(220px,40vw)">') +
      '<div class="m-body"><div class="ency"><div class="ency-cats">' + cats + '</div><div>' + sec + '<div class="ency-grid">' + (grid || '<p class="muted">Nada encontrado.</p>') + '</div></div></div></div>';
  }

  function recipeRow(key, result) {
    var ab = key.split('+'), used = game.state.used[key];
    if (!used) return '<div class="recipe">' + unknown() + '<span class="op">+</span>' + unknown() + '</div>';
    return '<div class="recipe">' + elLink(ab[0]) + '<span class="op">+</span>' + elLink(ab[1]) + (result ? '<span class="op">=</span>' + elLink(result) : '') + '<time>' + UI.fmtDate(used) + '</time></div>';
  }

  function detail(id) {
    var db = game.db, e = db.el[id], k = game.has(id), cat = db.categories[e.cat], r = db.rarities[e.rarityIndex], s = game.state;
    if (k) game.markSeen(id);
    if (e.secret && !k) return head('📖 Enciclopédia') + '<div class="m-body"><p class="muted">Este elemento é um segredo.</p></div>';
    var recipes = e.recipes.length ? e.recipes.map(function (rc) { return recipeRow(db.pairKey(rc[0], rc[1])); }).join('') : '<div class="recipe">Elemento fundamental — existe desde o início.</div>';
    var uses = game.usesOf(id);
    var usesHtml = uses.length ? uses.map(function (u) {
      if (!u.known) return '<div class="recipe">+ ' + unknown() + '<span class="op">=</span>' + unknown() + '</div>';
      return '<div class="recipe">+ ' + elLink(u.other) + '<span class="op">=</span>' + elLink(u.result) + '</div>';
    }).join('') : '<div class="recipe muted">Este elemento é um ponto final: não participa de outras receitas.</div>';
    var knownUses = uses.filter(function (u) { return u.known; }).length;
    var info = k ?
      '<p>' + UI.esc(e.desc) + '</p><div class="badges"><span class="badge" style="--c:#a39fc9">Descoberto em ' + UI.fmtDate(s.found[id]) + '</span>' + (s.via[id] ? '<span class="badge" style="--c:#a39fc9">Primeira receita: ' + s.via[id].split('+').map(function (x) { return db.el[x].emoji + ' ' + UI.esc(db.el[x].name); }).join(' + ') + '</span>' : '') + '</div>'
      : '<p class="muted">Você ainda não descobriu este elemento. Continue experimentando com elementos da era ' + e.era + '!</p>';
    return head('📖 Enciclopédia', '<button class="btn" data-back>← Voltar</button>') + '<div class="m-body"><div class="detail">' +
      '<div><div class="orb" style="--c:' + cat.color + '">' + (k ? e.emoji : '❔') + '</div></div><div>' +
      '<h2>' + (k ? UI.esc(e.name) : '???') + '</h2><div class="badges"><span class="badge" style="--c:' + cat.color + '">' + cat.icon + ' ' + UI.esc(cat.name) + '</span>' +
      '<span class="badge" style="--c:' + (k ? r.color : '#777') + '">' + (k ? r.name : 'Raridade desconhecida') + '</span><span class="badge" style="--c:#8b6cf0">Era ' + e.era + ' · ' + db.eras[e.era - 1].name + '</span></div>' + info +
      (k ? '<div class="actions"><button class="btn primary" data-board="' + id + '">⤴ Enviar para a área</button><button class="btn" data-fav="' + id + '">' + (s.favs[id] ? '★ Remover favorito' : '☆ Favoritar') + '</button><button class="btn" data-tree="' + id + '">🌳 Árvore de combinações</button></div>' : '') +
      '<h3>Como criar (' + e.recipes.filter(function (rc) { return s.used[db.pairKey(rc[0], rc[1])]; }).length + '/' + e.recipes.length + ' receitas conhecidas)</h3><div class="recipe-list">' + recipes + '</div>' +
      (k ? '<h3>O que pode criar (' + knownUses + '/' + uses.length + ')</h3><div class="recipe-list">' + usesHtml + '</div>' : '') +
      '</div></div></div>';
  }

  /* ---------------- Árvore ---------------- */
  function tree(id) {
    var db = game.db, steps = {};
    function node(x, path, depth) {
      var e = db.el[x], c = db.categories[e.cat].color, label = '<span class="tnode' + (e.recipes.length ? '' : ' base') + '" style="--c:' + c + '">' + e.emoji + ' ' + UI.esc(e.name) + '</span>';
      steps[x] = true;
      var key = game.state.via[x];
      if (!key) { var rc = e.recipes.filter(function (r) { return game.state.used[db.pairKey(r[0], r[1])]; })[0]; key = rc && db.pairKey(rc[0], rc[1]); }
      if (!e.recipes.length || !key) return '<li>' + label + (e.recipes.length ? ' <span class="muted">(receita desconhecida)</span>' : '') + '</li>';
      if (path.indexOf(x) >= 0 || depth > 25) return '<li>' + label + ' <span class="muted">↺</span></li>';
      var ab = key.split('+'), p2 = path.concat([x]);
      return '<li><details' + (depth < 3 ? ' open' : '') + '><summary><span class="tog"></span> ' + label + '</summary><ul>' + node(ab[0], p2, depth + 1) + node(ab[1], p2, depth + 1) + '</ul></details></li>';
    }
    var html = '<ul class="tree">' + node(id, [], 0) + '</ul>';
    return head('🌳 Árvore de ' + UI.label(db.el[id]), '<button class="btn" data-el="' + id + '">← Elemento</button>') +
      '<div class="m-body"><p class="muted">Cadeia de evolução de acordo com as receitas que você realizou. Profundidade mínima a partir dos fundamentais: <b>' + db.el[id].depth + '</b> gerações · ' + Object.keys(steps).length + ' elementos distintos na árvore. Toque nos ramos para expandir ou recolher.</p>' + html + '</div>';
  }

  /* ---------------- Receitas ---------------- */
  var recipeQ = '';
  function recipes() {
    var db = game.db, used = game.state.used, q = norm(recipeQ);
    var keys = Object.keys(used).sort(function (a, b) { return used[b] - used[a]; });
    var rows = keys.filter(function (k) {
      if (!q) return true;
      var ab = k.split('+'); return [ab[0], ab[1], db.pairs[k]].some(function (x) { return norm(db.el[x].name).indexOf(q) >= 0; });
    }).map(function (k) { return recipeRow(k, db.pairs[k]); }).join('');
    return head('📜 Livro de Receitas', '<input id="recipeSearch" type="search" placeholder="Filtrar receitas..." value="' + UI.esc(recipeQ) + '" style="padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:rgba(0,0,0,.3);width:min(220px,40vw)">') +
      '<div class="m-body"><p class="muted">' + keys.length + ' de ' + Object.keys(db.pairs).length + ' receitas realizadas. Toque em um elemento para abrir sua página.</p><div class="recipe-list">' + (rows || '<p class="muted">Nenhuma receita encontrada.</p>') + '</div></div>';
  }

  /* ---------------- Conquistas ---------------- */
  function achievements() {
    var s = game.state, list = EG.Achievements.list, lv = EG.Progression.level(s.xp);
    var unlocked = list.filter(function (a) { return s.ach[a.id]; }).length;
    var cards = list.slice().sort(function (a, b) { return (s.ach[b.id] ? 1 : 0) - (s.ach[a.id] ? 1 : 0); }).map(function (a) {
      var p = a.progress(game), done = !!s.ach[a.id];
      return '<div class="ach' + (done ? '' : ' locked') + '"><div class="md">' + a.medal + '</div><div style="flex:1"><b>' + UI.esc(a.name) + '</b><p>' + UI.esc(a.desc) + '</p>' +
        (done ? '<small>Desbloqueada em ' + UI.fmtDate(s.ach[a.id]) + '</small>' : bar(Math.min(1, p[0] / p[1])) + '<small>' + Math.min(p[0], p[1]) + ' / ' + p[1] + ' · +' + a.xp + ' XP' + (a.coins ? ' · +' + a.coins + ' 🪙' : '') + '</small>') + '</div></div>';
    }).join('');
    return head('🏆 Conquistas') + '<div class="m-body"><div class="grid-cards" style="margin-bottom:14px">' +
      '<div class="stat"><b>' + unlocked + ' / ' + list.length + '</b><span>conquistas</span></div>' +
      '<div class="stat"><b>Nível ' + lv.level + '</b><span>' + lv.title + '</span>' + bar(lv.pct) + '<span>' + lv.into + ' / ' + lv.need + ' XP</span></div>' +
      '<div class="stat"><b>' + s.xp + '</b><span>experiência total</span></div><div class="stat"><b>' + s.coins + ' 🪙</b><span>moedas</span></div></div>' +
      '<h3>Títulos</h3><p class="muted">' + EG.Progression.TITLES.map(function (t, i) { var need = i * 3 + 1; return (lv.level >= need ? '<b style="color:var(--gold2)">' + t + '</b>' : t) + ' (nv. ' + need + ')'; }).join(' · ') + '</p>' +
      '<h3>Medalhas</h3><div class="ach-grid">' + cards + '</div></div>';
  }

  /* ---------------- Missões ---------------- */
  function missions() {
    var s = game.state, act = EG.Missions.active(game), list = EG.Missions.list;
    function row(m, done) {
      var p = EG.Missions.progress(game, m);
      return '<div class="mission' + (done ? ' done' : '') + '"><span class="mi">' + (done ? '✅' : '🎯') + '</span><div><b>' + UI.esc(m.name) + '</b><p>' + UI.esc(m.desc) + '</p>' + (done ? '' : bar(p / m.goal) + '<small class="muted">' + p + ' / ' + m.goal + '</small>') + '</div><span class="rw">+' + m.coins + ' 🪙<br>+' + m.xp + ' XP</span></div>';
    }
    var doneList = list.filter(function (m) { return s.missions[m.id]; });
    var upcoming = list.length - doneList.length - act.length;
    return head('🎯 Missões') + '<div class="m-body">' + (s.prefs.freeMode ? '<p class="muted">Você está no <b>Modo Livre</b>: as missões continuam contando, mas ficam ocultas na área de criação.</p>' : '') +
      '<h3>Ativas</h3><div class="rows">' + (act.length ? act.map(function (m) { return row(m, false); }).join('') : '<p class="muted">Todas as missões foram concluídas. Incrível!</p>') + '</div>' +
      (upcoming > 0 ? '<p class="muted">+ ' + upcoming + ' missões serão liberadas conforme você avança.</p>' : '') +
      '<h3>Concluídas (' + doneList.length + '/' + list.length + ')</h3><div class="rows">' + (doneList.map(function (m) { return row(m, true); }).join('') || '<p class="muted">Nenhuma ainda.</p>') + '</div></div>';
  }

  /* ---------------- Estatísticas ---------------- */
  function stats() {
    var db = game.db, s = game.state, st = s.stats, prog = EG.Progression.categories(game), eras = EG.Progression.eras(game);
    var owned = game.ownedIds().map(function (id) { return db.el[id]; });
    var rare = owned.filter(function (e) { return e.rarityIndex >= 2; }).length, legend = owned.filter(function (e) { return e.rarityIndex === 4; }).length, secrets = owned.filter(function (e) { return e.secret; }).length;
    var top = Object.keys(prog).filter(function (c) { return prog[c].found; }).sort(function (a, b) { return prog[b].found - prog[a].found; })[0];
    var tabs = '<div class="m-tabs">' + [['geral', 'Geral'], ['categorias', 'Categorias e eras'], ['historico', 'Histórico']].map(function (t) { return '<button data-stab="' + t[0] + '" class="' + (statsTab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
    var body = '';
    if (statsTab === 'geral') {
      var tiles = [[game.count() + ' / ' + game.total(), 'elementos descobertos'], [(game.count() / game.total() * 100).toFixed(1) + '%', 'de conclusão'], [st.combos, 'combinações realizadas'], [st.invalid, 'combinações inválidas'], [st.repeats, 'repetidas'],
        [rare, 'descobertas raras ou melhores'], [legend, 'descobertas lendárias'], [secrets + ' / ' + db.list.filter(function (e) { return e.secret; }).length, 'segredos'], [top ? db.categories[top].icon + ' ' + db.categories[top].name : '—', 'categoria mais explorada'],
        [UI.fmtDuration(st.playMs), 'tempo de jogo'], [st.bestStreak, 'melhor sequência'], [st.hintsUsed, 'dicas usadas'], [Object.keys(s.ach).length + ' / ' + EG.Achievements.list.length, 'conquistas'],
        [Object.keys(s.missions).length + ' / ' + EG.Missions.list.length, 'missões'], [st.challengesWon + ' / ' + (st.challengesWon + st.challengesLost), 'desafios vencidos'], [st.dailies, 'descobertas do dia'], [Object.keys(s.used).length, 'receitas conhecidas'], [UI.fmtDate(s.created), 'início da jornada']];
      body = '<div class="grid-cards">' + tiles.map(function (t) { return '<div class="stat"><b>' + t[0] + '</b><span>' + t[1] + '</span></div>'; }).join('') + '</div>' +
        '<h3>Últimas descobertas</h3><div class="recipe-list">' + discoveries().slice(0, 10).map(discRow).join('') + '</div>';
    } else if (statsTab === 'categorias') {
      body = '<h3>Eras</h3><div class="rows">' + eras.map(function (o) { return '<div class="row-bar"><span>' + (o.reached ? '' : '🔒 ') + o.era + '. ' + UI.esc(o.name) + '</span>' + bar(o.pct, '#8b6cf0') + '<em>' + o.found + '/' + o.total + '</em></div>'; }).join('') + '</div>' +
        '<h3>Categorias</h3><div class="rows">' + Object.keys(db.categories).map(function (c) { var o = prog[c], cat = db.categories[c]; return '<div class="row-bar" style="--c:' + cat.color + '"><span>' + cat.icon + ' ' + UI.esc(cat.name) + '</span>' + bar(o.pct, cat.color) + '<em>' + o.found + '/' + o.total + '</em></div>'; }).join('') + '</div>' +
        '<h3>Raridades</h3><div class="rows">' + db.rarities.map(function (r, i) { var tot = db.list.filter(function (e) { return e.rarityIndex === i; }).length, f = owned.filter(function (e) { return e.rarityIndex === i; }).length; return '<div class="row-bar"><span style="color:' + r.color + '">' + r.name + '</span>' + bar(tot ? f / tot : 0, r.color) + '<em>' + f + '/' + tot + '</em></div>'; }).join('') + '</div>';
    } else {
      var all = discoveries();
      body = '<p class="muted">Registro completo das suas ' + all.length + ' descobertas, da mais recente à primeira.</p><div class="recipe-list">' + all.map(discRow).join('') + '</div>';
    }
    return head('📊 Estatísticas') + tabs + '<div class="m-body">' + body + '</div>';
  }
  function discoveries() {
    var s = game.state;
    return game.ownedIds().filter(function (id) { return EG.STARTING.indexOf(id) < 0; }).sort(function (a, b) { return s.found[b] - s.found[a]; });
  }
  function discRow(id) {
    var s = game.state, db = game.db, v = s.via[id];
    return '<div class="recipe">' + elLink(id) + (v ? '<span class="op">←</span>' + v.split('+').map(function (x) { return db.el[x].emoji + ' ' + UI.esc(db.el[x].name); }).join(' + ') : '') + '<time>' + UI.fmtDate(s.found[id]) + '</time></div>';
  }

  /* ---------------- Eras ---------------- */
  function eras() {
    var list = EG.Progression.eras(game);
    return head('🏛️ Eras da Criação') + '<div class="m-body"><p class="muted">As eras marcam a sua jornada. Novas eras se revelam quando você descobre o primeiro elemento delas — nada impede experimentar livremente.</p><div class="rows">' +
      list.map(function (o) {
        return '<div class="mission' + (o.reached ? '' : ' done') + '"><span class="mi">' + (o.pct === 1 ? '🏆' : o.reached ? '🌟' : '🔒') + '</span><div><b>Era ' + o.era + ' — ' + UI.esc(o.name) + '</b><p>' + UI.esc(o.desc) + '</p>' + bar(o.pct, '#8b6cf0') + '</div><span class="rw">' + o.found + ' / ' + o.total + '<br>' + Math.round(o.pct * 100) + '%</span></div>';
      }).join('') + '</div></div>';
  }

  /* ---------------- Desafios ---------------- */
  function challenge() {
    var s = game.state, db = game.db, c = s.challenge, d = EG.Challenges.daily(game);
    function target(id, reveal) { var e = db.el[id], cat = db.categories[e.cat]; return reveal ? UI.label(e) : '❔ ??? <span class="muted">(' + cat.icon + ' ' + UI.esc(cat.name) + ')</span>'; }
    var ch = c ? '<div class="mission"><span class="mi">⏱️</span><div><b>Desafio em andamento</b><p>Alvo: ' + target(c.target, c.known) + '<br><i>“' + UI.esc(db.el[c.target].desc) + '”</i></p><p>' + c.attemptsLeft + ' tentativas · ' + Math.max(0, Math.ceil((c.endsAt - game.now()) / 1000)) + ' s restantes</p></div><button class="btn danger" data-chal="cancel">Desistir</button></div>'
      : '<div class="mission"><span class="mi">⏱️</span><div><b>Modo Desafio</b><p>Um alvo surpresa ao seu alcance. Você tem <b>' + EG.Challenges.ATTEMPTS + ' tentativas</b> e <b>' + EG.Challenges.DURATION / 1000 + ' segundos</b> para criá-lo. Recompensa: 40 🪙 e 60 XP.</p></div><button class="btn primary" data-chal="start">Começar</button></div>';
    var dl = d ? '<div class="mission' + (d.done ? ' done' : '') + '"><span class="mi">📅</span><div><b>Descoberta do Dia — ' + d.date.split('-').reverse().join('/') + '</b><p>Crie: ' + target(d.target, d.done || game.has(d.target)) + '<br><i>“' + UI.esc(db.el[d.target].desc) + '”</i></p><p>' + (d.done ? '✅ Concluída! Volte amanhã para um novo desafio.' : 'Os ingredientes já estão no seu inventário. Recompensa: 50 🪙 e 80 XP.') + '</p></div></div>' : '<p class="muted">Sem desafio disponível hoje.</p>';
    return head('⏱️ Desafios e Modos') + '<div class="m-body"><h3>Modo Desafio</h3>' + ch + '<h3>Descoberta do Dia</h3>' + dl +
      '<h3>Modo de jogo</h3><div class="setting"><span><b>Modo Livre</b><br><small class="muted">Esconde missões e objetivos da área de criação. Experimente sem pressão — o progresso continua sendo salvo.</small></span><button class="switch' + (s.prefs.freeMode ? ' on' : '') + '" data-pref="freeMode" aria-label="Modo livre"></button></div></div>';
  }

  /* ---------------- Dicas ---------------- */
  function hint() {
    var h = EG.Hints.target(game), s = game.state;
    if (!h) return head('💡 Dicas') + '<div class="m-body"><p>Não há combinações pendentes com os elementos que você possui. Você descobriu tudo o que estava ao alcance!</p></div>';
    var info = h.level ? EG.Hints.describe(game, h) : null, cost = EG.Hints.nextCost(game);
    var lv = ['Sugestão temática', 'Um elemento envolvido', 'A receita completa'];
    return head('💡 Dicas') + '<div class="m-body"><p class="muted">As dicas apontam apenas para descobertas que já estão ao seu alcance. Dicas grátis: <b>' + s.freeHints + '</b> (ganhe +1 a cada 10 descobertas) · Moedas: <b>' + s.coins + ' 🪙</b></p><div class="rows">' +
      lv.map(function (name, i) {
        var open = h.level > i;
        return '<div class="mission' + (open ? '' : ' done') + '"><span class="mi">' + (open ? '💡' : '🔒') + '</span><div><b>Nível ' + (i + 1) + ' — ' + name + '</b><p>' + (open ? UI.esc(info.lines[i]) : 'Bloqueado') + '</p></div>' + (!open && h.level === i ? '<span class="rw">' + (s.freeHints > 0 ? 'Grátis' : EG.Hints.COST[i] + ' 🪙') + '</span>' : '') + '</div>';
      }).join('') + '</div><div class="actions">' + (h.level < 3 ? '<button class="btn primary" data-hint="reveal">Revelar nível ' + (h.level + 1) + (cost ? ' (' + cost + ' 🪙)' : ' (grátis)') + '</button>' : '<button class="btn primary" data-hint="do">Colocar os ingredientes na área</button>') + '</div></div>';
  }

  /* ---------------- Ajustes ---------------- */
  function settings() {
    var p = game.state.prefs, bks = EG.Save.backups();
    function sw(key, label, sub) { return '<div class="setting"><span><b>' + label + '</b>' + (sub ? '<br><small class="muted">' + sub + '</small>' : '') + '</span><button class="switch' + (p[key] ? ' on' : '') + '" data-pref="' + key + '" aria-label="' + label + '"></button></div>'; }
    function rng(key, label) { return '<div class="setting"><span><b>' + label + '</b></span><input type="range" min="0" max="1" step="0.05" value="' + p[key] + '" data-range="' + key + '" aria-label="' + label + '"></div>'; }
    return head('⚙️ Ajustes') + '<div class="m-body"><h3>Áudio</h3>' + sw('muted', 'Silenciar tudo') + rng('music', 'Música ambiente') + rng('sfx', 'Efeitos sonoros') +
      '<h3>Jogo</h3>' + sw('freeMode', 'Modo Livre', 'Oculta missões e objetivos da tela.') + sw('reduceMotion', 'Reduzir animações', 'Menos partículas e movimentos.') +
      '<div class="setting"><span><b>Guia inicial</b><br><small class="muted">Rever o tutorial interativo.</small></span><button class="btn" data-act="tutorial">Rever tutorial</button></div>' +
      '<h3>Progresso</h3><p class="muted">Salvamento automático no navegador (LocalStorage + cópia em IndexedDB). Último salvamento: ' + (EG.Save.lastSaved ? UI.fmtDate(EG.Save.lastSaved) : '—') + (EG.Save.lastError ? '<br><span style="color:var(--danger)">' + UI.esc(EG.Save.lastError) + '</span>' : '') + '</p>' +
      '<div class="actions"><button class="btn" data-act="export">⬇️ Exportar progresso</button><button class="btn" data-act="import">⬆️ Importar progresso</button><button class="btn" data-act="backup">💾 Criar backup</button><button class="btn danger" data-act="reset">🗑️ Reiniciar jogo</button></div>' +
      '<h3>Backups (' + bks.length + ')</h3><div class="backup-list">' + (bks.length ? bks.map(function (b, i) { return '<div class="recipe"><span>💾 ' + UI.esc(b.label) + ' — ' + b.count + ' elementos</span><time>' + UI.fmtDate(b.t) + '</time><button class="btn" data-restore="' + i + '">Restaurar</button><button class="btn" data-delbk="' + i + '" aria-label="Apagar backup">✕</button></div>'; }).join('') : '<p class="muted">Nenhum backup ainda. Um backup automático é criado a cada dia de jogo.</p>') + '</div>' +
      '<h3>Sobre</h3><p class="muted">Elemental God — jogo original de alquimia e descobertas. ' + game.total() + ' elementos, ' + Object.keys(game.db.pairs).length + ' receitas, ' + Object.keys(game.db.categories).length + ' categorias e ' + game.db.eras.length + ' eras. Funciona offline e não tem anúncios nem compras.</p></div>';
  }

  function confirmBox(opts) {
    return head(opts.title) + '<div class="m-body"><p>' + opts.text + '</p><div class="actions"><button class="btn" data-close>Cancelar</button><button class="btn danger" data-confirm>' + opts.ok + '</button></div></div>';
  }

  var VIEWS = { encyclopedia: encyclopedia, tree: function (o) { return tree(o.id); }, recipes: recipes, achievements: achievements, missions: missions, stats: stats, eras: eras, challenge: challenge, hint: hint, settings: settings, confirm: confirmBox };
  var SMALL = { hint: 1, confirm: 1, challenge: 1 };

  function render() {
    if (!current) return;
    var scroll = modal.querySelector('.m-body'), top = scroll ? scroll.scrollTop : 0;
    modal.className = 'modal' + (SMALL[current.name] ? ' small' : '');
    modal.innerHTML = VIEWS[current.name](current.opts || {});
    var nb = modal.querySelector('.m-body'); if (nb && current.keepScroll) nb.scrollTop = top;
    current.keepScroll = false;
  }

  var Panels = EG.Panels = {
    init: function (g) {
      game = g; layer = UI.$('modalLayer'); modal = UI.$('modal');
      layer.addEventListener('click', function (ev) { if (ev.target === layer) Panels.close(); });
      document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && current) Panels.close(); });
      modal.addEventListener('input', onInput);
      modal.addEventListener('click', onClick);
      game.on('change', function () { if (current && current.name !== 'confirm' && !current.typing) { current.keepScroll = true; render(); } });
    },
    open: function (name, opts) {
      if (!VIEWS[name]) return;
      if (current && current.name === 'encyclopedia' && name === 'encyclopedia' && opts && opts.id) current.back = current.back || [];
      current = { name: name, opts: opts || {} };
      EG.Audio.play('select');
      layer.classList.remove('hidden'); render();
    },
    close: function () { current = null; layer.classList.add('hidden'); modal.innerHTML = ''; },
    isOpen: function () { return !!current; },
    confirm: function (opts) { Panels.open('confirm', opts); }
  };

  function onInput(ev) {
    var t = ev.target;
    if (t.id === 'encySearch') { encyState.q = t.value; current.typing = true; rerenderKeepFocus('encySearch'); }
    if (t.id === 'recipeSearch') { recipeQ = t.value; rerenderKeepFocus('recipeSearch'); }
    if (t.dataset.range) { game.state.prefs[t.dataset.range] = +t.value; EG.Audio.setPrefs(game.state.prefs); current.typing = true; game.emit('change'); current.typing = false; }
  }
  function rerenderKeepFocus(id) {
    var pos = UI.$(id).selectionStart; render(); var i = UI.$(id); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) { /* ok */ } }
    current.typing = false;
  }
  function onClick(ev) {
    var t = ev.target.closest('button, [data-el], a') || ev.target, d = t.dataset || {};
    if (d.close !== undefined) return Panels.close();
    if (d.el) return Panels.open('encyclopedia', { id: d.el });
    if (d.back !== undefined) return Panels.open('encyclopedia');
    if (d.ecat) { encyState.cat = d.ecat; return render(); }
    if (d.board) { EG.Board.add(d.board); Panels.close(); return; }
    if (d.fav) { game.toggleFav(d.fav); return; }
    if (d.tree) return Panels.open('tree', { id: d.tree });
    if (d.stab) { statsTab = d.stab; return render(); }
    if (d.pref) { game.state.prefs[d.pref] = !game.state.prefs[d.pref]; EG.App.applyPrefs(); game.emit('change'); return; }
    if (d.chal === 'start') { if (!EG.Challenges.start(game)) UI.toast('Nenhum alvo disponível agora.', { icon: '⏱️' }); else Panels.close(); return; }
    if (d.chal === 'cancel') { EG.Challenges.finish(game, false, 'Você desistiu.'); return; }
    if (d.hint === 'reveal') { var r = EG.Hints.reveal(game); if (!r.ok) { UI.toast(UI.esc(r.reason), { type: 'warn', icon: '💡' }); EG.Audio.play('error'); } else { EG.Audio.play('hint'); EG.App.applyHint(); } return; }
    if (d.hint === 'do') { var h = game.state.hint; if (h) { h.pair.split('+').forEach(function (x, i) { EG.Board.add(x, null, null, i); }); } Panels.close(); return; }
    if (d.restore !== undefined) { try { EG.Save.restore(game, +d.restore); EG.App.refreshAll(); UI.toast('Backup restaurado.', { icon: '💾' }); } catch (e) { UI.toast(UI.esc(e.message), { type: 'warn', icon: '⚠️' }); } return; }
    if (d.delbk !== undefined) { EG.Save.removeBackup(+d.delbk); render(); return; }
    if (d.confirm !== undefined) { var fn = current.opts.onOk; Panels.close(); if (fn) fn(); return; }
    switch (d.act) {
      case 'export': EG.App.exportSave(); break;
      case 'import': UI.$('importFile').click(); break;
      case 'backup': if (EG.Save.backup(game, 'Backup manual')) { UI.toast('Backup criado com sucesso.', { icon: '💾' }); render(); } else UI.toast(UI.esc(EG.Save.lastError), { type: 'warn' }); break;
      case 'reset': Panels.confirm({ title: '🗑️ Reiniciar jogo', text: 'Todo o progresso (descobertas, conquistas, moedas e estatísticas) será apagado. Um backup automático será criado antes, e você poderá restaurá-lo em Ajustes. Deseja continuar?', ok: 'Sim, reiniciar', onOk: function () { EG.App.resetGame(); } }); break;
      case 'tutorial': Panels.close(); EG.App.startTutorial(true); break;
    }
  }
})(window.EG);
