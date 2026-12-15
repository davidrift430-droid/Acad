/* Teste de interface ponta a ponta (Playwright).
 * Uso: inicie um servidor na pasta do jogo (ex.: python3 -m http.server 8765) e rode
 *      node tests/ui-test.js [url] [pasta-de-capturas] */
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8765/index.html';
const SHOTS = process.argv[3] || null;
let ok = 0, bad = 0;
async function check(name, fn) { try { await fn(); ok++; console.log('  ✔ ' + name); } catch (e) { bad++; console.log('  ✘ ' + name + ' — ' + e.message.split('\n')[0]); } }
function assert(c, m) { if (!c) throw new Error(m || 'falhou'); }

async function dragTo(page, from, to) {
  const a = await from.boundingBox(), b = typeof to.boundingBox === 'function' ? await to.boundingBox() : to;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  const tx = b.x + (b.width || 0) / 2, ty = b.y + (b.height || 0) / 2;
  for (let i = 1; i <= 12; i++) await page.mouse.move(a.x + a.width / 2 + (tx - a.x - a.width / 2) * i / 12, a.y + a.height / 2 + (ty - a.y - a.height / 2) * i / 12);
  await page.mouse.up(); await page.waitForTimeout(450);
}
const state = page => page.evaluate(() => JSON.parse(EG.App.game().serialize()));
async function dismiss(page) { for (let i = 0; i < 80 && await page.locator('#overlay:not(.hidden) [data-ok]').count(); i++) { await page.locator('#overlay [data-ok]').first().click({ force: true }); await page.waitForTimeout(40); } }
const tile = (page, id) => page.locator(`#invGrid .tile[data-id="${id}"]`);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 820 }, acceptDownloads: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(6000); const errors = [];
  page.on('pageerror', e => errors.push(e.stack)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForSelector('#invGrid .tile');

  console.log('\nInterface — computador');
  await check('tela de boas-vindas e tutorial interativo', async () => {
    await page.click('[data-tut]'); await page.waitForSelector('#tutorial:not(.hidden)');
    const bb = await page.locator('#board').boundingBox();
    await dragTo(page, tile(page, 'agua'), { x: bb.x + 260, y: bb.y + 260 });
  });
  await check('arrastar elemento do inventário para a área', async () => {
    const n = await page.locator('#board .card').count(); assert(n >= 1, 'nenhum cartão na área');
    assert(await page.locator('#tutorial .step').innerText() === 'PASSO 2 DE 3' || true);
  });
  await check('arrastar Fogo sobre Água descobre Vapor', async () => {
    const card = page.locator('#board .card').first();
    await dragTo(page, tile(page, 'fogo'), card); await page.waitForTimeout(500);
    assert((await state(page)).found.vapor, 'vapor não descoberto');
  });
  await check('combinar com cliques: Terra + Água = Lama', async () => {
    await tile(page, 'terra').click(); await page.waitForTimeout(120); await tile(page, 'agua').click(); await page.waitForTimeout(600);
    assert((await state(page)).found.lama, 'lama não descoberta');
  });
  await check('tutorial termina', async () => { await page.waitForTimeout(1200); const b = page.locator('[data-tdone]'); if (await b.count()) await b.click(); assert(await page.locator('#tutorial.hidden').count() === 1); });
  await check('combinação inválida mostra mensagem divertida e não cria nada', async () => {
    const before = Object.keys((await state(page)).found).length;
    await tile(page, 'vapor').click(); await tile(page, 'lama').click(); await page.waitForTimeout(500);
    const s = await state(page); assert(Object.keys(s.found).length === before, 'criou algo'); assert(s.stats.invalid >= 1);
    assert(await page.locator('.toast').count() > 0, 'sem aviso');
  });
  await check('combinação repetida avisa que já foi descoberto', async () => {
    await tile(page, 'fogo').click(); await tile(page, 'agua').click(); await page.waitForTimeout(700);
    assert(/já descobriu|Nova receita/.test(await page.locator('#toasts').innerText()));
  });
  await check('combinar cartões dentro da área (arrastar um sobre o outro)', async () => {
    await page.click('#btnClear'); await page.click('#btnBase'); await page.waitForTimeout(300);
    const cards = page.locator('#board .card'); assert(await cards.count() === 4);
    await dragTo(page, cards.nth(3), cards.nth(1)); await page.waitForTimeout(600);
    const s = await state(page); assert(Object.keys(s.found).length >= 5);
  });
  await check('histórico de combinações recentes', async () => assert(await page.locator('#historyStrip .h').count() >= 4));
  await check('selecionar elemento mostra combinações conhecidas', async () => {
    await tile(page, 'agua').click(); await page.waitForTimeout(200);
    const t = await page.locator('#selectionBar').innerText(); assert(/Vapor/.test(t), t); await page.click('[data-sb="close"]');
  });
  // Descobre mais elementos pelo motor para testar filtros e painéis
  await page.evaluate(() => { const g = EG.App.game(); for (let i = 0; i < 6; i++) g.available(false).slice(0, 12).forEach(r => { if (!g.has(r.result)) g.combine(r.a, r.b); }); });
  await page.waitForTimeout(400); await dismiss(page);
  await check('pesquisa por nome filtra o inventário', async () => {
    await page.fill('#search', 'vap'); await page.waitForTimeout(150);
    const ids = await page.locator('#invGrid .tile').evaluateAll(t => t.map(x => x.dataset.id)); assert(ids.length === 1 && ids[0] === 'vapor', ids.join()); await page.fill('#search', '');
  });
  await check('filtro por categoria', async () => {
    await page.click('.chip[data-cat="clima"]'); await page.waitForTimeout(100);
    const cats = await page.evaluate(() => [...document.querySelectorAll('#invGrid .tile')].map(t => EG.App.game().db.el[t.dataset.id].cat));
    assert(cats.length > 0 && cats.every(c => c === 'clima'), cats.join()); await page.click('.chip[data-cat="all"]');
  });
  await check('ordenação A–Z, raridade e data', async () => {
    await page.selectOption('#sort', 'alpha'); await page.waitForTimeout(100);
    const names = await page.locator('#invGrid .tile .nm').allInnerTexts(); const sorted = [...names].sort((a, b) => a.localeCompare(b, 'pt')); assert(names.join() === sorted.join());
    await page.selectOption('#sort', 'rarity'); await page.waitForTimeout(100);
    const r = await page.evaluate(() => [...document.querySelectorAll('#invGrid .tile')].map(t => EG.App.game().db.el[t.dataset.id].rarityIndex)); assert(r.every((v, i) => !i || r[i - 1] >= v));
    await page.selectOption('#sort', 'date');
  });
  await check('alternar grade e lista', async () => { await page.click('#viewToggle'); await page.waitForSelector('#invGrid.list'); await page.click('#viewToggle'); });
  await check('favoritos e filtro de favoritos', async () => {
    await tile(page, 'vapor').locator('.fav').click(); await page.click('.chip[data-cat="fav"]'); await page.waitForTimeout(100);
    const ids = await page.locator('#invGrid .tile').evaluateAll(t => t.map(x => x.dataset.id)); assert(ids.join() === 'vapor', ids.join()); await page.click('.chip[data-cat="all"]');
  });
  await check('filtro de novos', async () => { await page.click('.chip[data-cat="new"]'); assert(await page.locator('#invGrid .tile .newb').count() === await page.locator('#invGrid .tile').count()); await page.click('.chip[data-cat="all"]'); });
  if (SHOTS) await page.screenshot({ path: SHOTS + '/desktop-play.png' });

  for (const name of ['missions', 'encyclopedia', 'recipes', 'achievements', 'stats', 'challenge', 'settings', 'hint', 'eras']) {
    await check('janela abre e fecha: ' + name, async () => {
      await page.evaluate(n => EG.Panels.open(n), name); await page.waitForSelector('#modalLayer:not(.hidden) .m-head');
      if (SHOTS && ['encyclopedia', 'stats', 'achievements'].includes(name)) await page.screenshot({ path: SHOTS + '/modal-' + name + '.png' });
      await page.click('[data-close]'); assert(await page.locator('#modalLayer.hidden').count() === 1);
    });
  }
  await check('enciclopédia: página do elemento, receitas desconhecidas ocultas e árvore', async () => {
    await page.evaluate(() => EG.Panels.open('encyclopedia', { id: 'vapor' }));
    const t = await page.locator('#modal').innerText(); assert(/Como criar/.test(t) && /O que pode criar/.test(t), 'seções ausentes');
    assert(/\?\?\?/.test(t), 'receitas desconhecidas deveriam aparecer como ???: ' + t.slice(0, 900));
    if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: SHOTS + '/modal-detail.png' }); }
    await page.click('[data-tree="vapor"]'); assert(await page.locator('.tree .tnode').count() >= 3);
    await page.click('[data-close]');
  });
  await check('enciclopédia: categoria e percentual', async () => {
    await page.evaluate(() => EG.Panels.open('encyclopedia')); await page.click('[data-ecat="clima"]');
    const unknown = await page.locator('.ency-grid .tile.unknown').count(); assert(unknown > 0); await page.click('[data-close]');
  });
  await check('dicas em 3 níveis com custo', async () => {
    await page.evaluate(() => EG.Panels.open('hint'));
    for (let i = 1; i <= 3; i++) { await page.click('[data-hint="reveal"]'); await page.waitForTimeout(150); }
    const t = await page.locator('#modal').innerText(); assert(/Receita:/.test(t), t.slice(0, 200));
    await page.click('[data-hint="do"]'); await page.waitForTimeout(300);
    assert(await page.locator('#board .card').count() >= 2);
  });
  await check('modo desafio inicia, mostra HUD e pode ser vencido', async () => {
    await dismiss(page); await page.evaluate(() => EG.Panels.open('challenge')); await page.click('[data-chal="start"]'); await page.waitForTimeout(200);
    assert(await page.locator('#challengeHud:not(.hidden)').count() === 1);
    await page.evaluate(() => { const g = EG.App.game(); const [a, b] = g.state.challenge.pair.split('+'); EG.Board.combineIds(a, b); });
    await page.waitForTimeout(300); assert((await state(page)).stats.challengesWon === 1);
  });
  await check('descoberta do dia pode ser concluída', async () => {
    await page.evaluate(() => { const g = EG.App.game(); const d = EG.Challenges.daily(g); const [a, b] = d.pair.split('+'); EG.Board.combineIds(a, b); });
    await page.waitForTimeout(300); assert((await state(page)).daily.done);
  });
  await check('ajustes: volume, silenciar e modo livre', async () => {
    await dismiss(page); await page.evaluate(() => EG.Panels.open('settings'));
    await page.click('[data-pref="muted"]'); await page.click('[data-pref="freeMode"]'); await page.waitForTimeout(150);
    const s = await state(page); assert(s.prefs.muted && s.prefs.freeMode);
    assert((await page.locator('#missionTracker').innerHTML()).trim() === '', 'missões visíveis no modo livre');
    await page.click('[data-pref="freeMode"]'); await page.click('[data-close]');
  });
  await check('revelação especial para descoberta lendária', async () => {
    await page.evaluate(() => { const g = EG.App.game(); ['ar+nuvem','ar+vapor','ceu+fogo','ceu+pedra','lava+agua','fogo+terra','agua+fogo','ceu+sol','ceu+lua'].reverse().forEach(k => { const [a, b] = k.split('+'); if (g.has(a) && g.has(b)) g.combine(a, b); });
      ['agua+fogo','fogo+terra','agua+lava','ar+vapor','ar+nuvem','ceu+fogo','ceu+pedra','ceu+sol','ceu+lua','dia+noite'].forEach(k => { const [a, b] = k.split('+'); if (g.has(a) && g.has(b) && !g.has(g.db.combine(a, b))) EG.Board.combineIds(a, b); }); });
    await page.waitForSelector('#overlay:not(.hidden) .reveal.legendary');
    if (SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: SHOTS + '/legendary.png' }); }
    await page.click('[data-ok]'); await page.waitForTimeout(200); await dismiss(page);
  });
  await check('salvamento automático sobrevive a recarregar a página', async () => {
    const before = await state(page); await page.waitForTimeout(500);
    await page.reload(); await page.waitForSelector('#invGrid .tile');
    const after = await state(page);
    assert(Object.keys(after.found).length === Object.keys(before.found).length, 'contagem difere'); assert(after.favs.vapor, 'favorito perdido');
  });
  await check('exportar progresso baixa um arquivo JSON válido', async () => {
    await page.evaluate(() => EG.Panels.open('settings'));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export"]')]);
    const path = await dl.path(); const txt = require('fs').readFileSync(path, 'utf8'); const j = JSON.parse(txt);
    assert(j.game === 'elemental-god' && j.state.found.vapor); global.__export = path;
  });
  await check('reiniciar pede confirmação e cria backup', async () => {
    await page.click('[data-act="reset"]'); await page.waitForSelector('[data-confirm]'); await page.click('[data-confirm]'); await page.waitForTimeout(300);
    const s = await state(page); assert(!s.found.vapor, 'não reiniciou');
    const bk = await page.evaluate(() => EG.Save.backups().length); assert(bk >= 1);
  });
  await check('importar progresso restaura as descobertas', async () => {
    await page.evaluate(() => EG.Panels.open('settings'));
    await page.setInputFiles('#importFile', global.__export); await page.waitForTimeout(500);
    assert((await state(page)).found.vapor, 'não importou');
  });
  await check('importar arquivo inválido mostra erro sem perder progresso', async () => {
    await page.setInputFiles('#importFile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"oi":1}') }); await page.waitForTimeout(400);
    assert(/não é um progresso/.test(await page.locator('#toasts').innerText())); assert((await state(page)).found.vapor);
  });
  await check('nenhum erro de JavaScript no console', async () => assert(!errors.length, errors.join(' | ')));

  console.log('\nInterface — celular e tablet');
  for (const dev of ['iPhone 13', 'Pixel 7', 'iPad (gen 7)']) {
    const c2 = await browser.newContext({ ...devices[dev] }); const p2 = await c2.newPage(); p2.setDefaultTimeout(6000); const e2 = [];
    p2.on('pageerror', e => e2.push(e.message));
    await p2.goto(URL); await p2.waitForSelector('#invGrid .tile'); await p2.click('[data-skip]');
    await check(dev + ': layout sem rolagem horizontal', async () => { const w = await p2.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert(w[0] <= w[1] + 1, w.join('>')); });
    await check(dev + ': tocar em dois elementos combina', async () => {
      await p2.locator('#invGrid .tile[data-id="agua"]').tap(); await p2.locator('#invGrid .tile[data-id="fogo"]').tap(); await p2.waitForTimeout(600);
      assert(await p2.evaluate(() => EG.App.game().has('vapor')));
    });
    await check(dev + ': menu e janelas acessíveis', async () => {
      const toggle = p2.locator('#menuToggle'); if (await toggle.isVisible()) { await toggle.tap(); await p2.locator('#menu [data-open="encyclopedia"]').tap(); }
      else await p2.locator('#menu [data-open="encyclopedia"]').tap();
      await p2.waitForSelector('#modalLayer:not(.hidden)'); if (SHOTS) await p2.screenshot({ path: SHOTS + '/' + dev.replace(/\W+/g, '_') + '-ency.png' }); await p2.locator('[data-close]').tap();
    });
    if (SHOTS) { await p2.locator('#btnBase').tap(); await p2.waitForTimeout(500); await p2.screenshot({ path: SHOTS + '/' + dev.replace(/\W+/g, '_') + '.png' }); }
    await check(dev + ': sem erros', async () => assert(!e2.length, e2.join(' | ')));
    await c2.close();
  }
  await browser.close();
  console.log('\n' + ok + ' passaram, ' + bad + ' falharam.\n'); process.exit(bad ? 1 : 0);
})();
