/* Modo Desafio (alvo com tentativas e tempo limitados) e Descoberta do Dia (alvo diário fixo). */
(function (EG) {
  'use strict';
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /** Receitas cujos dois ingredientes o jogador possui (alvo pode ou não ser conhecido). */
  function reachable(game, onlyUnknown) {
    var out = [], pairs = game.db.pairs;
    for (var k in pairs) {
      var r = pairs[k], e = game.db.el[r]; if (e.secret) continue;
      if (onlyUnknown && game.has(r)) continue;
      var ab = k.split('+');
      if (game.has(ab[0]) && game.has(ab[1])) out.push({ key: k, result: r });
    }
    return out.sort(function (a, b) { return a.key < b.key ? -1 : 1; });
  }

  EG.Challenges = {
    DURATION: 90000, ATTEMPTS: 10,
    start: function (game) {
      var pool = reachable(game, true), known = false;
      if (!pool.length) { pool = reachable(game, false); known = true; }
      if (!pool.length) return null;
      var pick = pool[Math.floor(Math.random() * pool.length)];
      game.state.challenge = { target: pick.result, pair: pick.key, attemptsLeft: this.ATTEMPTS, endsAt: game.now() + this.DURATION, known: known || game.has(pick.result) };
      game.emit('challenge', { type: 'start', c: game.state.challenge }); game.emit('change');
      return game.state.challenge;
    },
    cancel: function (game) { if (game.state.challenge) { game.state.challenge = null; game.emit('challenge', { type: 'cancel' }); game.emit('change'); } },
    /** Verifica tempo esgotado; chamado periodicamente pela interface. */
    tick: function (game) {
      var c = game.state.challenge;
      if (c && game.now() > c.endsAt) this.finish(game, false, 'O tempo acabou!');
    },
    finish: function (game, won, why) {
      var c = game.state.challenge; if (!c) return;
      game.state.challenge = null;
      if (won) { game.state.stats.challengesWon++; game.addCoins(40, 'desafio'); game.addXP(60); }
      else game.state.stats.challengesLost++;
      game.emit('challenge', { type: won ? 'win' : 'lose', target: c.target, pair: c.pair, why: why });
      game.checkAchievements(); game.emit('change');
    },
    daily: function (game, date) {
      date = date || EG.today(new Date(game.now()));
      var d = game.state.daily;
      if (d && d.date === date) {
        var ab = d.pair.split('+');
        if (d.done || (game.has(ab[0]) && game.has(ab[1]))) return d;
      }
      var pool = reachable(game, true); if (!pool.length) pool = reachable(game, false);
      if (!pool.length) return null;
      var pick = pool[hash(date) % pool.length];
      game.state.daily = { date: date, target: pick.result, pair: pick.key, done: false, wasKnown: game.has(pick.result) };
      return game.state.daily;
    },
    onCombine: function (game, res) {
      var c = game.state.challenge;
      if (c) {
        if (res.result === c.target) this.finish(game, true);
        else { c.attemptsLeft--; if (c.attemptsLeft <= 0) this.finish(game, false, 'Suas tentativas acabaram.'); }
      }
      var d = game.state.daily;
      if (d && !d.done && d.date === EG.today(new Date(game.now())) && res.result === d.target) {
        d.done = true; game.state.stats.dailies++;
        game.addCoins(50, 'descoberta do dia'); game.addXP(80);
        game.emit('daily', d);
      }
    }
  };
})(window.EG);
