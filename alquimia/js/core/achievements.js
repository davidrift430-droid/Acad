/* Conquistas: medalhas com XP e moedas. Cada uma tem progress(game) -> [atual, meta]. */
(function (EG) {
  'use strict';
  function cnt(g) { return g.count() - EG.STARTING.length; }
  function countWhere(g, f) { var n = 0; g.ownedIds().forEach(function (id) { if (f(g.db.el[id])) n++; }); return n; }
  function has(id) { return function (g) { return [g.has(id) ? 1 : 0, 1]; }; }

  var LIST = [
    { id: 'first', name: 'Primeira Faísca', desc: 'Faça sua primeira descoberta.', medal: '🥉', xp: 20, coins: 10, progress: function (g) { return [Math.min(cnt(g), 1), 1]; } },
    { id: 'd10', name: 'Curiosidade Desperta', desc: 'Descubra 10 elementos.', medal: '🥉', xp: 40, coins: 15, progress: function (g) { return [cnt(g), 10]; } },
    { id: 'd25', name: 'Mãos à Obra', desc: 'Descubra 25 elementos.', medal: '🥉', xp: 60, coins: 20, progress: function (g) { return [cnt(g), 25]; } },
    { id: 'd50', name: 'Aprendiz Dedicado', desc: 'Descubra 50 elementos.', medal: '🥈', xp: 100, coins: 30, progress: function (g) { return [cnt(g), 50]; } },
    { id: 'd100', name: 'Centena Alquímica', desc: 'Descubra 100 elementos.', medal: '🥈', xp: 150, coins: 50, progress: function (g) { return [cnt(g), 100]; } },
    { id: 'd250', name: 'Explorador Incansável', desc: 'Descubra 250 elementos.', medal: '🥇', xp: 250, coins: 80, progress: function (g) { return [cnt(g), 250]; } },
    { id: 'd500', name: 'Metade do Mundo', desc: 'Descubra 500 elementos.', medal: '🥇', xp: 400, coins: 120, progress: function (g) { return [cnt(g), 500]; } },
    { id: 'd750', name: 'Enciclopédia Viva', desc: 'Descubra 750 elementos.', medal: '🏆', xp: 600, coins: 200, progress: function (g) { return [cnt(g), 750]; } },
    { id: 'dall', name: 'Mestre Absoluto', desc: 'Descubra todos os elementos do jogo.', medal: '👑', xp: 2000, coins: 1000, progress: function (g) { return [g.count(), g.total()]; } },
    { id: 'rare', name: 'Olhar Aguçado', desc: 'Faça uma descoberta rara.', medal: '💙', xp: 40, coins: 15, progress: function (g) { return [Math.min(1, countWhere(g, function (e) { return e.rarityIndex >= 2; })), 1]; } },
    { id: 'epic', name: 'Feito Épico', desc: 'Faça uma descoberta épica.', medal: '💜', xp: 80, coins: 30, progress: function (g) { return [Math.min(1, countWhere(g, function (e) { return e.rarityIndex >= 3; })), 1]; } },
    { id: 'legend', name: 'Toque Lendário', desc: 'Faça uma descoberta lendária.', medal: '🌟', xp: 100, coins: 40, progress: function (g) { return [Math.min(1, countWhere(g, function (e) { return e.rarityIndex === 4; })), 1]; } },
    { id: 'legend10', name: 'Colecionador de Lendas', desc: 'Faça 10 descobertas lendárias.', medal: '🌟', xp: 300, coins: 120, progress: function (g) { return [countWhere(g, function (e) { return e.rarityIndex === 4; }), 10]; } },
    { id: 'secret1', name: 'Segredo Revelado', desc: 'Encontre um elemento secreto.', medal: '🗝️', xp: 120, coins: 50, progress: function (g) { return [Math.min(1, countWhere(g, function (e) { return e.secret; })), 1]; } },
    { id: 'secret5', name: 'Caçador de Segredos', desc: 'Encontre 5 elementos secretos.', medal: '🗝️', xp: 250, coins: 100, progress: function (g) { return [countWhere(g, function (e) { return e.secret; }), 5]; } },
    { id: 'chain10', name: 'Cadeia Complexa', desc: 'Descubra um elemento com 10 ou mais gerações de profundidade.', medal: '⛓️', xp: 120, coins: 40, progress: function (g) { return [Math.min(1, countWhere(g, function (e) { return e.depth >= 10; })), 1]; } },
    { id: 'chain15', name: 'Arquiteto de Cadeias', desc: 'Descubra um elemento com 15 ou mais gerações de profundidade.', medal: '⛓️', xp: 250, coins: 80, progress: function (g) { return [Math.min(1, countWhere(g, function (e) { return e.depth >= 15; })), 1]; } },
    { id: 'c100', name: 'Experimentador', desc: 'Realize 100 combinações.', medal: '⚗️', xp: 50, coins: 20, progress: function (g) { return [g.state.stats.combos, 100]; } },
    { id: 'c500', name: 'Laboratório Ativo', desc: 'Realize 500 combinações.', medal: '⚗️', xp: 150, coins: 50, progress: function (g) { return [g.state.stats.combos, 500]; } },
    { id: 'c2000', name: 'Alquimista Obstinado', desc: 'Realize 2.000 combinações.', medal: '⚗️', xp: 400, coins: 150, progress: function (g) { return [g.state.stats.combos, 2000]; } },
    { id: 'fail50', name: 'Persistência', desc: 'Tente 50 combinações que não deram em nada.', medal: '🧱', xp: 30, coins: 15, progress: function (g) { return [g.state.stats.invalid, 50]; } },
    { id: 'streak5', name: 'Em Chamas', desc: 'Faça 5 descobertas seguidas sem errar.', medal: '🔥', xp: 60, coins: 25, progress: function (g) { return [g.state.stats.bestStreak, 5]; } },
    { id: 'streak15', name: 'Imparável', desc: 'Faça 15 descobertas seguidas sem errar.', medal: '🔥', xp: 200, coins: 70, progress: function (g) { return [g.state.stats.bestStreak, 15]; } },
    { id: 'fav5', name: 'Meus Preferidos', desc: 'Marque 5 elementos como favoritos.', medal: '⭐', xp: 20, coins: 10, progress: function (g) { return [Object.keys(g.state.favs).length, 5]; } },
    { id: 'hint1', name: 'Um Empurrãozinho', desc: 'Use uma dica.', medal: '💡', xp: 10, coins: 0, progress: function (g) { return [Math.min(1, g.state.stats.hintsUsed), 1]; } },
    { id: 'daily1', name: 'Desafio do Dia', desc: 'Conclua uma Descoberta do Dia.', medal: '📅', xp: 60, coins: 20, progress: function (g) { return [Math.min(1, g.state.stats.dailies), 1]; } },
    { id: 'daily7', name: 'Rotina Alquímica', desc: 'Conclua 7 Descobertas do Dia.', medal: '📅', xp: 250, coins: 100, progress: function (g) { return [g.state.stats.dailies, 7]; } },
    { id: 'chal1', name: 'Contra o Relógio', desc: 'Vença um Modo Desafio.', medal: '⏱️', xp: 60, coins: 20, progress: function (g) { return [Math.min(1, g.state.stats.challengesWon), 1]; } },
    { id: 'chal10', name: 'Mestre dos Desafios', desc: 'Vença 10 Modos Desafio.', medal: '⏱️', xp: 250, coins: 100, progress: function (g) { return [g.state.stats.challengesWon, 10]; } },
    { id: 'miss10', name: 'Missão Cumprida', desc: 'Conclua 10 missões.', medal: '🎯', xp: 150, coins: 50, progress: function (g) { return [Object.keys(g.state.missions).length, 10]; } },
    { id: 'hour', name: 'Imersão', desc: 'Jogue por uma hora.', medal: '⌛', xp: 100, coins: 40, progress: function (g) { return [Math.floor(g.state.stats.playMs / 60000), 60]; } },
    { id: 'vida', name: 'Sopro da Vida', desc: 'Descubra a Vida.', medal: '🧬', xp: 50, coins: 20, progress: has('vida') },
    { id: 'humano', name: 'Despertar Humano', desc: 'Descubra o Humano.', medal: '🧑', xp: 80, coins: 30, progress: has('humano') },
    { id: 'ia', name: 'Mente Sintética', desc: 'Crie a Inteligência Artificial.', medal: '🧠', xp: 150, coins: 50, progress: has('ia') },
    { id: 'universo', name: 'Tudo o que Existe', desc: 'Descubra o Universo.', medal: '✴️', xp: 200, coins: 80, progress: has('universo') },
    { id: 'mestre', name: 'O Mestre Elemental', desc: 'Encontre o segredo final.', medal: '🌟', xp: 1000, coins: 500, progress: has('mestre') }
  ];
  // Uma conquista por era concluída e por categoria concluída
  function eraAch(n, name) {
    return { id: 'era' + n, name: 'Era Concluída: ' + name, desc: 'Descubra todos os elementos da era ' + n + ' — ' + name + '.', medal: '🏛️', xp: 150 + n * 40, coins: 60 + n * 20,
      progress: function (g) { var o = EG.Progression.eras(g)[n - 1]; return [o.found, o.total]; } };
  }
  function catAch(id, c) {
    return { id: 'cat_' + id, name: 'Domínio: ' + c.name, desc: 'Descubra todos os elementos da categoria ' + c.name + '.', medal: c.icon, xp: 120, coins: 50,
      progress: function (g) { var o = EG.Progression.categories(g)[id]; return [o.found, o.total]; } };
  }

  EG.Achievements = {
    list: null,
    init: function (db) {
      var l = LIST.slice();
      db.eras.forEach(function (e) { l.push(eraAch(e.n, e.name)); });
      Object.keys(db.categories).forEach(function (id) { l.push(catAch(id, db.categories[id])); });
      this.list = l; return l;
    },
    check: function (game) {
      if (!this.list) this.init(game.db);
      var s = game.state, unlocked = [];
      this.list.forEach(function (a) {
        if (s.ach[a.id]) return;
        var p = a.progress(game);
        if (p[0] >= p[1]) {
          s.ach[a.id] = game.now(); unlocked.push(a);
          game.emit('achievement', a); game.addXP(a.xp); if (a.coins) game.addCoins(a.coins, 'conquista');
        }
      });
      return unlocked;
    }
  };
})(window.EG);
