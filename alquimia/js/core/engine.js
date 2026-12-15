/* Motor de combinações e estado do jogador. Sem DOM: testável em Node.
 * Emite eventos: discover, known, invalid, achievement, mission, level, era, coins, hint, change */
(function (EG) {
  'use strict';
  var VERSION = 1;
  var STARTING = ['agua', 'fogo', 'terra', 'ar'];

  function today(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  function defaultState() {
    var now = Date.now(), found = {};
    STARTING.forEach(function (id) { found[id] = now; });
    return {
      v: VERSION, created: now, updated: now,
      found: found,          // id -> timestamp da descoberta
      via: {},               // id -> chave da receita que o revelou
      seen: {},              // id -> true quando o "novo" já foi visto
      favs: {},
      used: {},              // chave de receita -> timestamp (receitas realizadas)
      coins: 25, xp: 0, freeHints: 3,
      hint: null,            // { target, pair, level }
      ach: {},               // conquistas: id -> timestamp
      missions: {},          // missões concluídas: id -> timestamp
      eras: { 1: now },      // eras alcançadas
      stats: { combos: 0, invalid: 0, repeats: 0, discoveries: 0, streak: 0, bestStreak: 0, hintsUsed: 0,
               playMs: 0, challengesWon: 0, challengesLost: 0, dailies: 0 },
      history: [],           // { t, a, b, r, k: 'new'|'known'|'invalid' } (últimas 500)
      daily: null,           // { date, target, done }
      challenge: null,       // { target, pair, attemptsLeft, endsAt, known }
      prefs: { music: 0.5, sfx: 0.8, muted: false, view: 'grid', sort: 'date', freeMode: false,
               tutorialDone: false, reduceMotion: false }
    };
  }

  function Game(db, opts) {
    opts = opts || {};
    this.db = db;
    this.listeners = {};
    this.state = defaultState();
    this.now = opts.now || function () { return Date.now(); };
  }
  var P = Game.prototype;

  P.on = function (ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); return this; };
  P.emit = function (ev, data) {
    (this.listeners[ev] || []).forEach(function (fn) {
      try { fn(data); } catch (e) { if (typeof console !== 'undefined') console.error('[EG] erro em evento', ev, e); }
    });
  };

  /* ---------- Consultas ---------- */
  P.has = function (id) { return !!this.state.found[id]; };
  P.ownedIds = function () { return Object.keys(this.state.found); };
  P.count = function () { return this.ownedIds().length; };
  P.total = function () { return this.db.list.length; };
  P.isNew = function (id) { return this.has(id) && !this.state.seen[id] && STARTING.indexOf(id) < 0; };
  P.markSeen = function (id) { if (!this.state.seen[id]) { this.state.seen[id] = true; this.emit('change'); } };
  P.toggleFav = function (id) {
    if (!this.has(id)) return false;
    if (this.state.favs[id]) delete this.state.favs[id]; else this.state.favs[id] = this.now();
    this.emit('change'); this.checkAchievements(); return !!this.state.favs[id];
  };

  /** Receitas em que o elemento é ingrediente: [{key, other, result, known}] */
  P.usesOf = function (id) {
    var self = this;
    return (this.db.usedIn[id] || []).map(function (k) {
      var ab = k.split('+'), other = ab[0] === id ? ab[1] : ab[0];
      return { key: k, other: other, result: self.db.pairs[k], known: !!self.state.used[k] };
    });
  };
  /** Elemento "esgotado": todas as combinações que o usam já geraram resultados conhecidos. */
  P.isExhausted = function (id) {
    var self = this, u = this.db.usedIn[id] || [];
    return u.every(function (k) { return self.has(self.db.pairs[k]); });
  };
  /** Receitas possíveis agora (ingredientes possuídos, resultado ainda não descoberto). */
  P.available = function (includeSecret) {
    var out = [], pairs = this.db.pairs;
    for (var k in pairs) {
      var r = pairs[k]; if (this.has(r)) continue;
      var e = this.db.el[r]; if (e.secret && !includeSecret) continue;
      var ab = k.split('+');
      if (this.has(ab[0]) && this.has(ab[1])) out.push({ key: k, a: ab[0], b: ab[1], result: r });
    }
    var db = this.db;
    out.sort(function (x, y) {
      var ex = db.el[x.result], ey = db.el[y.result];
      return ex.era - ey.era || ex.depth - ey.depth || (x.key < y.key ? -1 : 1);
    });
    return out;
  };

  /* ---------- Combinação ---------- */
  P.combine = function (a, b) {
    var s = this.state, db = this.db, t = this.now();
    if (!db.el[a] || !db.el[b]) throw new Error('Elemento desconhecido: ' + (!db.el[a] ? a : b));
    if (!this.has(a) || !this.has(b)) throw new Error('Elemento ainda não descoberto');
    var key = db.pairKey(a, b), r = db.pairs[key] || null, res;
    s.stats.combos++;
    if (!r) {
      s.stats.invalid++; s.stats.streak = 0;
      res = { kind: 'invalid', a: a, b: b, key: key };
    } else {
      var firstUse = !s.used[key];
      if (firstUse) s.used[key] = t;
      if (this.has(r)) {
        s.stats.repeats++;
        res = { kind: 'known', a: a, b: b, key: key, result: r, newRecipe: firstUse };
      } else {
        var e = db.el[r];
        s.found[r] = t; s.via[r] = key; s.stats.discoveries++;
        s.stats.streak++; if (s.stats.streak > s.stats.bestStreak) s.stats.bestStreak = s.stats.streak;
        var rar = db.rarities[e.rarityIndex];
        var coins = 3 + e.rarityIndex * 3 + (e.secret ? 20 : 0);
        res = { kind: 'new', a: a, b: b, key: key, result: r, xp: rar.xp, coins: coins, legendary: e.rarityIndex === 4, secret: e.secret };
        if (s.stats.discoveries % 10 === 0 && s.freeHints < 5) { s.freeHints++; res.freeHint = true; }
        if (s.hint && s.hint.target === r) s.hint = null;
      }
    }
    s.history.unshift({ t: t, a: a, b: b, r: r, k: res.kind });
    if (s.history.length > 500) s.history.length = 500;
    s.updated = t;
    if (res.kind === 'new') {
      this.emit('discover', res);
      this.addXP(res.xp); this.addCoins(res.coins, 'descoberta');
      this.checkEra(res.result);
    } else this.emit(res.kind, res);
    if (EG.Challenges) EG.Challenges.onCombine(this, res);
    this.checkMissions(); this.checkAchievements();
    this.emit('change');
    return res;
  };

  /* ---------- Economia e progressão ---------- */
  P.addCoins = function (n, why) { this.state.coins += n; this.emit('coins', { amount: n, why: why }); };
  P.addXP = function (n) {
    var before = EG.Progression.level(this.state.xp);
    this.state.xp += n;
    var after = EG.Progression.level(this.state.xp);
    if (after.level > before.level) this.emit('level', after);
  };
  P.checkEra = function (id) {
    var era = this.db.el[id].era, s = this.state;
    if (!s.eras[era]) { s.eras[era] = this.now(); this.emit('era', this.db.eras[era - 1]); }
  };
  P.checkAchievements = function () { if (EG.Achievements) EG.Achievements.check(this); };
  P.checkMissions = function () { if (EG.Missions) EG.Missions.check(this); };

  /* ---------- Persistência ---------- */
  P.serialize = function () { return JSON.stringify(this.state); };
  /** Valida e carrega um estado salvo. Lança erro se for inválido. */
  P.load = function (obj) {
    if (typeof obj === 'string') obj = JSON.parse(obj);
    if (!obj || typeof obj !== 'object' || !obj.found || typeof obj.found !== 'object') throw new Error('Arquivo de progresso inválido');
    if (obj.v > VERSION) throw new Error('Progresso de uma versão mais nova do jogo');
    var base = defaultState(), db = this.db;
    // mescla campos, ignorando elementos que não existem mais no banco
    for (var k in base) if (obj[k] === undefined) obj[k] = base[k];
    for (var s in base.stats) if (obj.stats[s] === undefined) obj.stats[s] = base.stats[s];
    for (var p in base.prefs) if (obj.prefs[p] === undefined) obj.prefs[p] = base.prefs[p];
    Object.keys(obj.found).forEach(function (id) { if (!db.el[id]) delete obj.found[id]; });
    STARTING.forEach(function (id) { if (!obj.found[id]) obj.found[id] = obj.created || Date.now(); });
    Object.keys(obj.used).forEach(function (k) { if (!db.pairs[k]) delete obj.used[k]; });
    obj.v = VERSION;
    this.state = obj;
    this.emit('change');
    return this;
  };
  P.reset = function () { var prefs = this.state.prefs; this.state = defaultState(); this.state.prefs = prefs; this.state.prefs.tutorialDone = true; this.emit('change'); };

  EG.Game = Game;
  EG.today = today;
  EG.STARTING = STARTING;
  EG.defaultState = defaultState;
})(window.EG);
