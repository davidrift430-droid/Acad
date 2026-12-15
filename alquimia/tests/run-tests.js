/* Testes automatizados do Elemental God (Node, sem dependências): node tests/run-tests.js */
const load = require('./load'), MODULES = require('./modules');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✔ ' + name); }
  catch (e) { failed++; console.log('  ✘ ' + name + '\n     ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join('\n     ')); }
}
function assert(c, msg) { if (!c) throw new Error(msg || 'falhou'); }
function eq(a, b, msg) { if (a !== b) throw new Error((msg || 'esperado igual') + ': ' + JSON.stringify(a) + ' !== ' + JSON.stringify(b)); }
function fresh() { const ctx = load(MODULES); const db = ctx.EG.buildDB(ctx.EG.DATA); const g = new ctx.EG.Game(db); ctx.EG.Achievements.init(db); return { ctx, EG: ctx.EG, db, g }; }

/** Joga até o fim combinando tudo o que estiver disponível (inclui secretos). */
function playAll(g) {
  let guard = 0;
  for (;;) {
    const av = g.available(true); if (!av.length || guard++ > 5000) break;
    av.forEach(r => { if (!g.has(r.result)) g.combine(r.a, r.b); });
  }
}

console.log('\nBanco de dados');
const { db: DB, EG: EG0 } = fresh();
test('sem erros de integridade (receitas duplicadas, ingredientes inexistentes, inalcançáveis)', () => eq(DB.errors.length, 0, DB.errors.join('; ')));
test('pelo menos 1.000 elementos', () => assert(DB.list.length >= 1000, 'apenas ' + DB.list.length));
test('IDs únicos e campos obrigatórios preenchidos', () => {
  const ids = new Set();
  DB.list.forEach(e => {
    assert(!ids.has(e.id), 'id repetido ' + e.id); ids.add(e.id);
    assert(/^[a-z0-9]+$/.test(e.id), 'id inválido ' + e.id);
    assert(e.name && e.emoji && e.desc && e.desc.length > 10, 'campos vazios em ' + e.id);
    assert(DB.categories[e.cat], 'categoria inválida em ' + e.id);
    assert(e.era >= 1 && e.era <= 8, 'era inválida em ' + e.id);
    assert(DB.rarities[e.rarityIndex], 'raridade inválida em ' + e.id);
  });
});
test('apenas os 4 fundamentais não têm receita', () => eq(DB.base.sort().join(','), 'agua,ar,fogo,terra'));
test('toda receita gera um elemento existente', () => Object.keys(DB.pairs).forEach(k => assert(DB.el[DB.pairs[k]], k)));
test('nenhuma receita usa o próprio resultado como ingrediente (ciclo trivial)', () =>
  Object.keys(DB.pairs).forEach(k => assert(k.split('+').indexOf(DB.pairs[k]) < 0, 'ciclo em ' + k)));
test('sem ciclos impossíveis: todo elemento é alcançável a partir dos fundamentais', () =>
  DB.list.forEach(e => assert(e.depth >= 0, e.id + ' inalcançável')));
test('ordem dos ingredientes é irrelevante (A+B = B+A) em todas as receitas', () =>
  Object.keys(DB.pairs).forEach(k => { const [a, b] = k.split('+'); eq(DB.combine(a, b), DB.combine(b, a), k); eq(DB.combine(b, a), DB.pairs[k], k); }));
test('todas as 27 categorias e 8 eras possuem elementos', () => {
  Object.keys(DB.categories).forEach(c => assert(DB.list.some(e => e.cat === c), 'categoria vazia ' + c));
  for (let i = 1; i <= 8; i++) assert(DB.list.some(e => e.era === i), 'era vazia ' + i);
  eq(Object.keys(DB.categories).length, 27);
});
test('elementos especiais exigidos existem', () =>
  ['vida', 'tempo', 'espaco', 'morte', 'evolucao', 'consciencia', 'infinito', 'universo', 'dimensao', 'magia'].forEach(id => assert(DB.el[id], id)));

console.log('\nMotor de combinações');
test('combinação válida descobre elemento novo', () => { const { g } = fresh(); const r = g.combine('agua', 'fogo'); eq(r.kind, 'new'); eq(r.result, 'vapor'); assert(g.has('vapor')); });
test('combinação invertida dá o mesmo resultado e conta como repetida', () => { const { g } = fresh(); g.combine('agua', 'fogo'); const r = g.combine('fogo', 'agua'); eq(r.kind, 'known'); eq(r.result, 'vapor'); eq(g.state.stats.repeats, 1); });
test('combinação inválida não cria nada', () => {
  const { g, db } = fresh(); g.combine('fogo', 'fogo'); const own = g.ownedIds(); let pair = null;
  own.forEach(a => own.forEach(b => { if (!pair && !db.combine(a, b)) pair = [a, b]; }));
  assert(pair, 'nenhum par inválido'); const n = g.count(); const r = g.combine(pair[0], pair[1]);
  eq(r.kind, 'invalid'); eq(g.count(), n); eq(g.state.stats.invalid, 1); eq(g.state.stats.streak, 0);
});
test('não permite duplicados no inventário', () => { const { g } = fresh(); g.combine('agua', 'fogo'); g.combine('agua', 'fogo'); eq(g.ownedIds().filter(i => i === 'vapor').length, 1); });
test('rejeita ingredientes não descobertos ou inexistentes', () => { const { g } = fresh(); let t = 0; try { g.combine('vapor', 'agua'); } catch (e) { t++; } try { g.combine('xyz', 'agua'); } catch (e) { t++; } eq(t, 2); });
test('descoberta concede XP e moedas e registra histórico', () => { const { g } = fresh(); const c = g.state.coins; g.combine('agua', 'fogo'); assert(g.state.coins > c); assert(g.state.xp > 0); eq(g.state.history[0].r, 'vapor'); assert(g.state.found.vapor > 0); eq(g.state.via.vapor, 'agua+fogo'); });
test('elemento esgotado quando todas as suas receitas já foram descobertas', () => { const { g, db } = fresh(); playAll(g); assert(db.list.every(e => g.isExhausted(e.id))); });

console.log('\nProgressão completa');
const full = fresh(); playAll(full.g);
test('é possível descobrir 100% dos elementos', () => eq(full.g.count(), full.db.list.length));
test('todas as 8 eras são alcançadas', () => eq(Object.keys(full.g.state.eras).length, 8));
test('todas as conquistas de descoberta/era/categoria são desbloqueadas', () => {
  const missing = full.EG.Achievements.list.filter(a => !full.g.state.ach[a.id] && !/^(c2000|fail50|fav5|hint1|daily|chal|hour|streak15)/.test(a.id)).map(a => a.id);
  eq(missing.length, 0, 'faltando: ' + missing.join(','));
});
test('todas as missões são concluídas', () => eq(Object.keys(full.g.state.missions).length, full.EG.Missions.list.length));
test('nível sobe com XP', () => assert(full.EG.Progression.level(full.g.state.xp).level > 5));
test('percentual por categoria chega a 100%', () => { const c = full.EG.Progression.categories(full.g); Object.keys(c).forEach(k => eq(c[k].pct, 1, k)); });

console.log('\nDicas');
test('dicas só apontam para receitas com ingredientes já possuídos e não secretas', () => {
  const { g, EG, db } = fresh(); g.state.coins = 99999;
  for (let i = 0; i < 60; i++) {
    const h = EG.Hints.target(g); if (!h) break;
    const [a, b] = h.pair.split('+'); assert(g.has(a) && g.has(b), 'ingrediente indisponível'); assert(!g.has(h.target)); assert(!db.el[h.target].secret);
    EG.Hints.reveal(g); EG.Hints.reveal(g); const info = EG.Hints.reveal(g); eq(info.level, 3); g.combine(info.pair[0], info.pair[1]);
  }
});
test('níveis 1→2→3 revelam progressivamente; custo usa dicas grátis e depois moedas', () => {
  const { g, EG } = fresh(); g.state.freeHints = 1; g.state.coins = 30;
  const i1 = EG.Hints.reveal(g); eq(i1.level, 1); eq(i1.ingredient, null); eq(g.state.freeHints, 0); eq(g.state.coins, 30);
  const i2 = EG.Hints.reveal(g); eq(i2.level, 2); assert(i2.ingredient); eq(g.state.coins, 10);
  const i3 = EG.Hints.reveal(g); eq(i3.ok, false); eq(g.state.coins, 10);
});

console.log('\nDesafios');
test('Modo Desafio: vitória ao criar o alvo', () => { const { g, EG } = fresh(); const c = EG.Challenges.start(g); const [a, b] = c.pair.split('+'); g.combine(a, b); eq(g.state.challenge, null); eq(g.state.stats.challengesWon, 1); });
test('Modo Desafio: derrota ao esgotar tentativas', () => { const { g, EG } = fresh(); EG.Challenges.start(g); g.state.challenge.target = 'universo'; for (let i = 0; i < 10; i++) g.combine('agua', 'fogo'); eq(g.state.challenge, null); eq(g.state.stats.challengesLost, 1); });
test('Modo Desafio: derrota por tempo', () => { const { g, EG } = fresh(); let t = 1000; g.now = () => t; EG.Challenges.start(g); t += 100000; EG.Challenges.tick(g); eq(g.state.stats.challengesLost, 1); });
test('Descoberta do Dia é determinística e recompensa uma vez', () => {
  const A = fresh(), B = fresh(); const d1 = A.EG.Challenges.daily(A.g, '2026-12-15'), d2 = B.EG.Challenges.daily(B.g, '2026-12-15');
  eq(d1.target, d2.target); const [a, b] = d1.pair.split('+');
  A.g.now = () => new Date('2026-12-15T12:00:00').getTime(); A.g.combine(a, b); eq(A.g.state.daily.done, true); eq(A.g.state.stats.dailies, 1);
  A.g.combine(a, b); eq(A.g.state.stats.dailies, 1);
});

console.log('\nSalvamento');
test('serializar e restaurar preserva o progresso', () => { const a = fresh(); a.g.combine('agua', 'fogo'); a.g.toggleFav('vapor'); const s = a.g.serialize(); const b = fresh(); b.g.load(s); assert(b.g.has('vapor')); assert(b.g.state.favs.vapor); eq(b.g.state.stats.combos, 1); });
test('salvar no LocalStorage e recarregar', () => { const a = fresh(); a.g.combine('agua', 'terra'); assert(a.EG.Save.write(a.g)); const raw = a.ctx.localStorage.getItem(a.EG.Save.KEY); const b = fresh(); b.g.load(raw); assert(b.g.has('lama')); });
test('exportar e importar progresso', () => { const a = fresh(); playAll(a.g); const txt = a.EG.Save.exportText(a.g); const b = fresh(); const n = b.EG.Save.importText(b.g, txt); eq(n, a.g.count()); });
test('importação rejeita arquivo corrompido ou estranho', () => {
  const a = fresh(); a.g.combine('agua', 'fogo'); const txt = a.EG.Save.exportText(a.g).replace('"vapor"', '"vapox"'); let errs = 0;
  try { a.EG.Save.importText(a.g, txt); } catch (e) { errs++; } try { a.EG.Save.importText(a.g, '{"foo":1}'); } catch (e) { errs++; } try { a.EG.Save.importText(a.g, 'xx'); } catch (e) { errs++; } eq(errs, 3); assert(a.g.has('vapor'));
});
test('backup e restauração', () => { const a = fresh(); a.g.combine('agua', 'fogo'); a.EG.Save.backup(a.g, 'teste'); a.g.reset(); assert(!a.g.has('vapor')); a.EG.Save.restore(a.g, 0); assert(a.g.has('vapor')); });
test('carregar ignora elementos que não existem mais e mantém os fundamentais', () => { const a = fresh(); const st = JSON.parse(a.g.serialize()); st.found.inexistente = 1; delete st.found.agua; a.g.load(st); assert(!a.g.has('inexistente')); assert(a.g.has('agua')); });

console.log('\n' + passed + ' passaram, ' + failed + ' falharam.\n');
process.exit(failed ? 1 : 0);
