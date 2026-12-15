/* Dicas em três níveis. Só apontam para receitas cujos ingredientes o jogador já possui
 * (portanto nunca revelam algo fora de alcance) e nunca para elementos secretos. */
(function (EG) {
  'use strict';
  var COST = [10, 20, 35];
  EG.Hints = {
    COST: COST,
    /** Escolhe (ou mantém) o alvo atual da dica. */
    target: function (game) {
      var s = game.state;
      if (s.hint) {
        var ab = s.hint.pair.split('+');
        if (!game.has(s.hint.target) && game.has(ab[0]) && game.has(ab[1])) return s.hint;
        s.hint = null;
      }
      var av = game.available(false);
      if (!av.length) return null;
      // Prefere a era mais baixa; entre as 5 primeiras, varia um pouco para não ficar repetitivo
      var pick = av[Math.floor(Math.random() * Math.min(5, av.length))];
      s.hint = { target: pick.result, pair: pick.key, level: 0 };
      return s.hint;
    },
    nextCost: function (game) {
      var h = this.target(game); if (!h) return null;
      if (h.level >= 3) return 0;
      return game.state.freeHints > 0 ? 0 : COST[h.level];
    },
    /** Revela o próximo nível. Retorna {ok, level, text, ...} ou {ok:false, reason}. */
    reveal: function (game) {
      var h = this.target(game);
      if (!h) return { ok: false, reason: 'Não há combinações pendentes com os elementos que você possui. Parabéns!' };
      var s = game.state;
      if (h.level < 3) {
        if (s.freeHints > 0) s.freeHints--;
        else if (s.coins >= COST[h.level]) { s.coins -= COST[h.level]; game.emit('coins', { amount: -COST[h.level], why: 'dica' }); }
        else return { ok: false, reason: 'Moedas insuficientes. Descubra elementos e conclua missões para ganhar mais.' };
        h.level++; s.stats.hintsUsed++;
      }
      var info = this.describe(game, h);
      game.emit('hint', info); game.checkAchievements(); game.emit('change');
      return info;
    },
    describe: function (game, h) {
      var db = game.db, e = db.el[h.target], ab = h.pair.split('+'), A = db.el[ab[0]], B = db.el[ab[1]];
      var cat = db.categories[e.cat].name, lines = [];
      lines.push('Algo da categoria “' + cat + '” (era ' + e.era + ': ' + db.eras[e.era - 1].name + ') está ao seu alcance. Pista: “' + e.desc + '”');
      if (h.level >= 2) lines.push('Um dos ingredientes é ' + A.emoji + ' ' + A.name + '.');
      if (h.level >= 3) lines.push('Receita: ' + A.emoji + ' ' + A.name + ' + ' + B.emoji + ' ' + B.name + '.');
      return { ok: true, level: h.level, lines: lines, ingredient: h.level >= 2 ? A.id : null, pair: h.level >= 3 ? [A.id, B.id] : null };
    }
  };
})(window.EG);
