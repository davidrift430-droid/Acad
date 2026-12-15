/* Salvamento: LocalStorage (síncrono, principal) + IndexedDB (cópia espelhada para recuperação),
 * backups manuais/automáticos, exportação e importação com verificação de integridade. */
(function (EG) {
  'use strict';
  var KEY = 'eg-save-v1', BKEY = 'eg-backups-v1', MAX_BACKUPS = 8, DB_NAME = 'elemental-god', STORE = 'saves';
  var idb = null, timer = null;

  function checksum(str) { var h = 0; for (var i = 0; i < str.length; i++) { h = (h * 31 + str.charCodeAt(i)) | 0; } return (h >>> 0).toString(16); }
  function ls() { try { return window.localStorage || null; } catch (e) { return null; } }

  function openIDB() {
    return new Promise(function (resolve) {
      if (typeof indexedDB === 'undefined') return resolve(null);
      try {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
        req.onsuccess = function () { idb = req.result; resolve(idb); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }
  function idbGet(key) {
    return new Promise(function (resolve) {
      if (!idb) return resolve(null);
      try { var r = idb.transaction(STORE).objectStore(STORE).get(key); r.onsuccess = function () { resolve(r.result || null); }; r.onerror = function () { resolve(null); }; }
      catch (e) { resolve(null); }
    });
  }
  function idbPut(key, val) {
    if (!idb) return;
    try { idb.transaction(STORE, 'readwrite').objectStore(STORE).put(val, key); } catch (e) { /* espelho opcional */ }
  }

  var Save = {
    lastError: null, lastSaved: 0,
    /** Grava imediatamente. Retorna true se o LocalStorage aceitou. */
    write: function (game) {
      var data = game.serialize(), ok = false, store = ls();
      try { if (store) { store.setItem(KEY, data); ok = true; } } catch (e) { this.lastError = 'Sem espaço para salvar: ' + e.message; }
      idbPut(KEY, data);
      if (ok) { this.lastSaved = Date.now(); this.lastError = null; }
      return ok;
    },
    schedule: function (game) { var self = this; clearTimeout(timer); timer = setTimeout(function () { self.write(game); }, 300); },
    /** Carrega o melhor progresso disponível: LocalStorage → IndexedDB → backup mais recente. */
    load: function (game) {
      var self = this, store = ls(), local = null;
      try { local = store && store.getItem(KEY); } catch (e) { local = null; }
      return openIDB().then(function () { return idbGet(KEY); }).then(function (mirror) {
        var candidates = [];
        [['local', local], ['indexeddb', mirror]].forEach(function (c) {
          if (!c[1]) return;
          try { var o = JSON.parse(c[1]); if (o && o.found) candidates.push({ src: c[0], obj: o }); } catch (e) { /* corrompido */ }
        });
        candidates.sort(function (a, b) { return (b.obj.updated || 0) - (a.obj.updated || 0); });
        for (var i = 0; i < candidates.length; i++) {
          try { game.load(candidates[i].obj); return { source: candidates[i].src, recovered: (local && candidates[i].src !== 'local') }; } catch (e) { /* tenta o próximo */ }
        }
        var bk = self.backups();
        for (var j = 0; j < bk.length; j++) {
          try { game.load(bk[j].data); return { source: 'backup', recovered: true }; } catch (e) { /* tenta o próximo */ }
        }
        return { source: 'new', recovered: !!local };
      });
    },
    /** Ativa o salvamento automático em qualquer mudança e ao fechar a página. */
    autosave: function (game) {
      var self = this;
      game.on('change', function () { self.schedule(game); });
      if (typeof window.addEventListener === 'function') {
        window.addEventListener('beforeunload', function () { self.write(game); });
        document.addEventListener('visibilitychange', function () { if (document.hidden) self.write(game); });
      }
    },
    exportText: function (game) {
      var data = game.serialize();
      return JSON.stringify({ game: 'elemental-god', version: game.state.v, exported: new Date().toISOString(), checksum: checksum(data), state: JSON.parse(data) }, null, 1);
    },
    importText: function (game, text) {
      var wrap;
      try { wrap = JSON.parse(text); } catch (e) { throw new Error('O arquivo não é um JSON válido.'); }
      if (!wrap || wrap.game !== 'elemental-god' || !wrap.state) throw new Error('Este arquivo não é um progresso do Elemental God.');
      if (wrap.checksum && wrap.checksum !== checksum(JSON.stringify(wrap.state))) throw new Error('O arquivo está corrompido (verificação de integridade falhou).');
      this.backup(game, 'Antes da importação');
      game.load(wrap.state);
      this.write(game);
      return game.count();
    },
    backups: function () {
      var store = ls();
      try { return JSON.parse((store && store.getItem(BKEY)) || '[]'); } catch (e) { return []; }
    },
    backup: function (game, label) {
      var list = this.backups(), store = ls();
      list.unshift({ t: Date.now(), label: label || 'Backup manual', count: game.count(), data: game.serialize() });
      if (list.length > MAX_BACKUPS) list.length = MAX_BACKUPS;
      try { store.setItem(BKEY, JSON.stringify(list)); return true; }
      catch (e) { this.lastError = 'Não foi possível criar o backup: ' + e.message; return false; }
    },
    /** Backup automático uma vez por dia. */
    dailyBackup: function (game) {
      var list = this.backups(), day = EG.today();
      if (!list.some(function (b) { return EG.today(new Date(b.t)) === day; }) && game.count() > EG.STARTING.length) this.backup(game, 'Backup automático');
    },
    restore: function (game, index) {
      var b = this.backups()[index]; if (!b) throw new Error('Backup não encontrado.');
      game.load(b.data); this.write(game); return b;
    },
    removeBackup: function (index) {
      var list = this.backups(); list.splice(index, 1);
      try { ls().setItem(BKEY, JSON.stringify(list)); } catch (e) { /* ignorado */ }
    },
    checksum: checksum,
    KEY: KEY
  };
  EG.Save = Save;
})(window.EG);
