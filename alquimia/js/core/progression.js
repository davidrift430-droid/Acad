/* Níveis, títulos e progresso por era/categoria. */
(function (EG) {
  'use strict';
  var TITLES = ['Aprendiz de Alquimia', 'Curioso dos Elementos', 'Experimentador', 'Alquimista', 'Alquimista Sênior',
    'Mestre dos Elementos', 'Sábio Elemental', 'Arquimago', 'Criador de Mundos', 'Guardião do Cosmos', 'Lenda Elemental'];
  function xpFor(level) { return 60 * (level - 1) * level; } // XP total para atingir o nível
  EG.Progression = {
    TITLES: TITLES,
    level: function (xp) {
      var l = 1; while (xpFor(l + 1) <= xp) l++;
      var cur = xpFor(l), next = xpFor(l + 1);
      return { level: l, title: TITLES[Math.min(TITLES.length - 1, Math.floor((l - 1) / 3))],
               into: xp - cur, need: next - cur, pct: (xp - cur) / (next - cur) };
    },
    /** Progresso por era: [{era, found, total, pct, reached}] */
    eras: function (game) {
      var out = game.db.eras.map(function (e) { return { era: e.n, name: e.name, desc: e.desc, found: 0, total: 0, reached: !!game.state.eras[e.n] }; });
      game.db.list.forEach(function (el) { var o = out[el.era - 1]; o.total++; if (game.has(el.id)) o.found++; });
      out.forEach(function (o) { o.pct = o.total ? o.found / o.total : 0; });
      return out;
    },
    /** Era atual = a mais avançada alcançada. */
    currentEra: function (game) { var n = 1; for (var k in game.state.eras) n = Math.max(n, +k); return game.db.eras[n - 1]; },
    categories: function (game) {
      var out = {};
      Object.keys(game.db.categories).forEach(function (c) { out[c] = { id: c, found: 0, total: 0 }; });
      game.db.list.forEach(function (el) { var o = out[el.cat]; o.total++; if (game.has(el.id)) o.found++; });
      Object.keys(out).forEach(function (c) { out[c].pct = out[c].total ? out[c].found / out[c].total : 0; });
      return out;
    }
  };
})(window.EG);
