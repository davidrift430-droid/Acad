/* Banco de elementos: lê os textos de EG.DATA e monta índices imutáveis.
 * Não depende do DOM — usado pelo jogo e pelos testes automatizados. */
(function (EG) {
  'use strict';
  var RARITIES = [
    { id: 'comum',    name: 'Comum',    color: '#b8c0d0', xp: 10 },
    { id: 'incomum',  name: 'Incomum',  color: '#5fd17a', xp: 15 },
    { id: 'raro',     name: 'Raro',     color: '#4aa8ff', xp: 25 },
    { id: 'epico',    name: 'Épico',    color: '#b56bff', xp: 40 },
    { id: 'lendario', name: 'Lendário', color: '#ffc83d', xp: 80 }
  ];

  function pairKey(a, b) { return a < b ? a + '+' + b : b + '+' + a; }

  function build(data) {
    var el = {}, list = [], pairs = {}, usedIn = {}, errors = [];
    data.chunks.forEach(function (chunk) {
      chunk.text.split('\n').forEach(function (line, n) {
        line = line.trim();
        if (!line) return;
        var p = line.split('|');
        if (p.length !== 6) { errors.push('Linha inválida (era ' + chunk.era + '): ' + line); return; }
        var id = p[0], legend = false;
        if (id.charAt(0) === '!') { legend = true; id = id.slice(1); }
        if (el[id]) { errors.push('Elemento duplicado: ' + id); return; }
        if (!data.categories[p[3]]) errors.push('Categoria inexistente "' + p[3] + '" em ' + id);
        var e = {
          id: id, name: p[1], emoji: p[2], cat: p[3], era: chunk.era, desc: p[5],
          legend: legend, secret: p[3] === 'secreto',
          recipes: p[4] ? p[4].split(';').map(function (r) { return r.split('+'); }) : []
        };
        el[id] = e; list.push(e);
      });
    });
    list.forEach(function (e) {
      e.recipes.forEach(function (r) {
        if (r.length !== 2) { errors.push('Receita malformada em ' + e.id); return; }
        r.forEach(function (x) { if (!el[x]) errors.push('Ingrediente inexistente "' + x + '" em ' + e.id); });
        var k = pairKey(r[0], r[1]);
        if (pairs[k] && pairs[k] !== e.id) errors.push('Receita duplicada ' + k + ' → ' + pairs[k] + ' e ' + e.id);
        else if (pairs[k] === e.id) errors.push('Receita repetida para ' + e.id + ': ' + k);
        pairs[k] = e.id;
        [r[0], r[1]].forEach(function (x) { (usedIn[x] = usedIn[x] || []).indexOf(k) < 0 && usedIn[x].push(k); });
      });
    });
    // Profundidade mínima (gerações a partir dos fundamentais) — define raridade
    var base = list.filter(function (e) { return !e.recipes.length; }).map(function (e) { return e.id; });
    var depth = {}; base.forEach(function (id) { depth[id] = 0; });
    var changed = true;
    while (changed) {
      changed = false;
      for (var k in pairs) {
        var ab = k.split('+'), r = pairs[k];
        if (depth[ab[0]] === undefined || depth[ab[1]] === undefined) continue;
        var d = Math.max(depth[ab[0]], depth[ab[1]]) + 1;
        if (depth[r] === undefined || d < depth[r]) { depth[r] = d; changed = true; }
      }
    }
    // Raridade relativa: quantis de profundidade (lendários e secretos são marcados nos dados)
    var ds = list.map(function (e) { return depth[e.id] === undefined ? -1 : depth[e.id]; }).sort(function (a, b) { return a - b; });
    function q(f) { return ds[Math.floor((ds.length - 1) * f)]; }
    var t1 = q(0.25), t2 = q(0.55), t3 = q(0.85);
    list.forEach(function (e) {
      e.depth = depth[e.id] === undefined ? -1 : depth[e.id];
      var ri = e.legend || e.secret ? 4 : e.depth <= t1 ? 0 : e.depth <= t2 ? 1 : e.depth <= t3 ? 2 : 3;
      e.rarity = RARITIES[ri].id; e.rarityIndex = ri;
      if (e.depth < 0) errors.push('Elemento inalcançável: ' + e.id);
    });
    return { el: el, list: list, pairs: pairs, usedIn: usedIn, base: base, errors: errors,
      categories: data.categories, eras: data.eras, rarities: RARITIES, pairKey: pairKey,
      get: function (id) { return el[id]; },
      combine: function (a, b) { return pairs[pairKey(a, b)] || null; } };
  }
  EG.buildDB = build;
  EG.pairKey = pairKey;
  EG.RARITIES = RARITIES;
})(window.EG);
