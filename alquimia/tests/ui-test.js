/* Teste de interface ponta a ponta (Playwright).
 * Uso: inicie um servidor na pasta do jogo (ex.: python3 -m http.server 8765) e rode
 *      node tests/ui-test.js [url] [pasta-de-capturas] */
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8765/index.html';
const SHOTS = process.argv[3] || null;
let ok = 0, bad = 0;
async function check(name, fn) { try { await fn(); ok++; console.log('  ✔ ' + name); } catch (e) { bad++; console.log('  ✘ ' + name + ' — ' + e.message.split('\n')[0]); } }
function assert(c, m) { if (!c) throw new Error(m || 'falhou'); }

const center = async loc => { const r = await loc.boundingBox(); assert(r, 'elemento não visível'); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
async function mouseDrag(page, from, to) {
  const a = await center(from), b = to.x != null ? to : await center(to);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  for (let i = 1; i <= 14; i++) await page.mouse.move(a.x + (b.x - a.x) * i / 14, a.y + (b.y - a.y) * i / 14);
  await page.mouse.up(); await page.waitForTimeout(500);
}
/** Arrasto com o dedo de verdade (eventos de toque via CDP). */
async function touchDrag(page, cdp, from, to) {
  const a = await center(from), b = to.x != null ? to : await center(to);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x, y: a.y }] });
  for (let i = 1; i <= 16; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * i / 16, y: a.y + (b.y - a.y) * i / 16 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(500);
}
const state = page => page.evaluate(() => JSON.parse(EG.App.game().serialize()));
const piece = (page, id) => page.locator(`#board .piece[data-id="${id}"] .orb-i`).first();
const shelfEl = (page, id) => page.locator(`#shelf .el[data-id="${id}"] .orb-i`);
const pieceIds = page => page.locator('#board .piece').evaluateAll(n => n.map(x => x.dataset.id));
async function dismiss(page) { for (let i = 0; i < 60 && await page.locator('#overlay:not(.hidden)').count(); i++) { await page.locator('#overlay').click({ position: { x: 5, y: 5 } }); await page.waitForTimeout(40); } }
async function find(page, q) { if (await page.locator('#searchRow.hidden').count()) await page.click('#searchToggle'); await page.fill('#search', q); await page.waitForTimeout(80); }
async function clearFind(page) { if (!(await page.locator('#searchRow.hidden').count())) await page.click('#searchToggle'); }

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 820 }, acceptDownloads: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(6000); const errors = [];
  page.on('pageerror', e => errors.push(e.stack)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL); await page.waitForSelector('#shelf .el');

  console.log('\nInterface — computador');
  await check('boas-vindas e mesa começa com os 4 fundamentais', async () => {
    await page.waitForSelector('#overlay .welcome');
    if (SHOTS) await page.screenshot({ path: SHOTS + '/welcome.png' });
    await page.click('[data-tut]');
    assert((await pieceIds(page)).sort().join() === 'agua,ar,fogo,terra');
    await page.waitForSelector('#coach:not(.hidden) .hand');
  });
  await check('arrastar Fogo sobre Água na mesa cria Vapor (1 gesto)', async () => {
    await mouseDrag(page, piece(page, 'fogo'), piece(page, 'agua'));
    assert((await state(page)).found.vapor, 'vapor não descoberto');
    const ids = await pieceIds(page); assert(ids.includes('vapor') && !ids.includes('fogo') && !ids.includes('agua'), ids.join());
    await page.waitForSelector('#foundCard .fc');
    assert(/Vapor/.test(await page.locator('#foundCard').innerText()));
  });
  await check('tutorial: tocar num elemento da gaveta o traz para a mesa', async () => {
    await page.waitForSelector('#coach:not(.hidden) .ring');
    const n = (await pieceIds(page)).length;
    await shelfEl(page, 'fogo').click(); await page.waitForTimeout(400);
    assert((await pieceIds(page)).length === n + 1);
    await page.waitForTimeout(4300); assert(await page.locator('#coach.hidden').count() === 1, 'tutorial não terminou');
    assert((await state(page)).prefs.tutorialDone);
  });
  await check('arrastar da gaveta direto sobre uma peça combina', async () => {
    await mouseDrag(page, shelfEl(page, 'agua'), piece(page, 'terra'));
    assert((await state(page)).found.lama, 'lama não descoberta'); assert((await pieceIds(page)).includes('lama'));
  });
  await check('tocar em duas peças da mesa também combina', async () => {
    await page.evaluate(() => { EG.Board.clear(); EG.Board.add('agua'); EG.Board.add('ar'); });
    const before = (await state(page)).stats.combos;
    await piece(page, 'agua').click(); await piece(page, 'ar').click(); await page.waitForTimeout(500);
    const s = await state(page); assert(s.stats.combos === before + 1, 'nada combinado');
  });
  await check('combinação inválida: peças se afastam e aparece mensagem', async () => {
    const pair = await page.evaluate(() => { const g = EG.App.game(), ids = g.ownedIds(); for (const a of ids) for (const b of ids) if (!g.db.combine(a, b)) return [a, b]; });
    await page.evaluate(p => { EG.Board.clear(); EG.Board.add(p[0]); EG.Board.add(p[1]); }, pair);
    const before = (await state(page)).stats.invalid;
    await mouseDrag(page, piece(page, pair[0]), piece(page, pair[1]));
    assert((await state(page)).stats.invalid === before + 1);
    assert(await page.locator('.float-msg').count() >= 1, 'sem mensagem'); assert((await pieceIds(page)).length === 2, 'peças sumiram');
  });
  await check('combinação repetida avisa que já existe', async () => {
    await page.evaluate(() => { EG.Board.clear(); EG.Board.add('agua'); EG.Board.add('fogo'); });
    await mouseDrag(page, piece(page, 'fogo'), piece(page, 'agua'));
    assert(/já tem Vapor/.test(await page.locator('#table').innerText()));
  });
  await check('arrastar peça para a gaveta a remove; vassoura limpa a mesa', async () => {
    const n = (await pieceIds(page)).length;
    await mouseDrag(page, piece(page, 'vapor'), await center(page.locator('#shelf'))); await page.waitForTimeout(300);
    assert((await pieceIds(page)).length === n - 1);
    await page.evaluate(() => { EG.Board.add('agua'); EG.Board.add('ar'); });
    await page.click('#btnClear'); await page.waitForTimeout(350);
    assert((await pieceIds(page)).length === 0); assert(await page.locator('#boardEmpty:not(.hidden)').count() === 1);
  });
  // Mais descobertas pelo motor, para testar grupos e janelas
  await page.evaluate(() => { const g = EG.App.game(); for (let i = 0; i < 6; i++) g.available(false).slice(0, 12).forEach(r => { if (!g.has(r.result)) g.combine(r.a, r.b); }); });
  await page.waitForTimeout(400); await dismiss(page);
  await check('grupos filtram a gaveta e mostram o nome do grupo', async () => {
    await page.click('.grp[data-cat="clima"]'); await page.waitForTimeout(100);
    const cats = await page.evaluate(() => [...document.querySelectorAll('#shelf .el')].map(t => EG.App.game().db.el[t.dataset.id].cat));
    assert(cats.length > 0 && cats.every(c => c === 'clima'), cats.join());
    assert(/Clima/i.test(await page.locator('#groupTitle').innerText()));
    await page.click('.grp[data-cat="all"]');
    const hidden = await page.evaluate(() => [...document.querySelectorAll('.grp')].every(b => b.dataset.cat === 'all' || b.dataset.cat === 'fav' || EG.Progression.categories(EG.App.game())[b.dataset.cat].found > 0));
    assert(hidden, 'grupos vazios aparecem');
  });
  await check('pesquisa por nome (sem acento) e ordenação', async () => {
    await find(page, 'vapor'); const ids = await page.locator('#shelf .el').evaluateAll(t => t.map(x => x.dataset.id)); assert(ids.length === 1 && ids[0] === 'vapor', ids.join());
    await find(page, 'agua'); assert(await page.locator('#shelf .el[data-id="agua"]').count() === 1);
    await page.fill('#search', ''); await page.selectOption('#sort', 'alpha'); await page.waitForTimeout(150);
    const names = await page.locator('#shelf .el .nm').allInnerTexts(); assert(names.join() === [...names].sort((a, b) => a.localeCompare(b, 'pt')).join(), 'A–Z');
    await page.selectOption('#sort', 'date'); await clearFind(page);
  });
  await check('clique direito num elemento abre a enciclopédia dele', async () => {
    await find(page, 'vapor'); await shelfEl(page, 'vapor').click({ button: 'right' });
    await page.waitForSelector('#modalLayer:not(.hidden)'); assert(/Como criar/.test(await page.locator('#modal').innerText()));
    if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: SHOTS + '/modal-detail.png' }); }
    await page.click('[data-fav="vapor"]'); await page.waitForTimeout(100);
    await page.click('[data-tree="vapor"]'); assert(await page.locator('.tree .tnode').count() >= 3, 'árvore');
    await page.click('[data-close]'); await clearFind(page);
    assert(await page.locator('.grp[data-cat="fav"]').count() === 1, 'grupo favoritos');
  });
  await check('menu lateral abre todas as janelas', async () => {
    for (const name of ['missions', 'encyclopedia', 'recipes', 'achievements', 'challenge', 'eras', 'stats', 'settings']) {
      await page.click('#menuToggle'); await page.waitForSelector('#menuLayer:not(.hidden)');
      if (SHOTS && name === 'missions') await page.screenshot({ path: SHOTS + '/menu.png' });
      await page.click(`#menu [data-open="${name}"]`); await page.waitForSelector('#modalLayer:not(.hidden) .m-head');
      await page.click('[data-close]'); assert(await page.locator('#modalLayer.hidden').count() === 1, name);
    }
  });
  await check('enciclopédia: categoria com elementos desconhecidos', async () => {
    await page.evaluate(() => EG.Panels.open('encyclopedia')); await page.click('[data-ecat="clima"]');
    assert(await page.locator('.ency-grid .tile.unknown').count() > 0); await page.click('[data-close]');
  });
  await check('dicas em 3 níveis pelo botão 💡', async () => {
    await page.click('#hintBtn'); await page.waitForSelector('[data-hint="reveal"]');
    for (let i = 1; i <= 3; i++) { await page.click('[data-hint="reveal"]'); await page.waitForTimeout(150); }
    const t = await page.locator('#modal').innerText(); assert(/Receita:/.test(t), t.slice(0, 200));
    await page.click('[data-hint="do"]'); await page.waitForTimeout(300);
    assert((await pieceIds(page)).length >= 2, 'ingredientes não foram para a mesa');
    assert(await page.locator('#shelf .el.hint-glow').count() >= 1, 'gaveta não destacou a dica');
  });
  await check('modo desafio e descoberta do dia', async () => {
    await page.evaluate(() => EG.Panels.open('challenge')); await page.click('[data-chal="start"]'); await page.waitForTimeout(200);
    assert(await page.locator('#challengeHud:not(.hidden)').count() === 1);
    await page.evaluate(() => { const g = EG.App.game(); const [a, b] = g.state.challenge.pair.split('+'); EG.Board.combineIds(a, b); });
    await page.waitForTimeout(300); assert((await state(page)).stats.challengesWon === 1);
    await page.evaluate(() => { const g = EG.App.game(); const d = EG.Challenges.daily(g); const [a, b] = d.pair.split('+'); EG.Board.combineIds(a, b); });
    await page.waitForTimeout(300); assert((await state(page)).daily.done); await dismiss(page);
  });
  await check('ajustes: silenciar e modo livre', async () => {
    await page.evaluate(() => EG.Panels.open('settings'));
    await page.click('[data-pref="muted"]'); await page.click('[data-pref="freeMode"]'); await page.waitForTimeout(150);
    const s = await state(page); assert(s.prefs.muted && s.prefs.freeMode);
    await page.click('[data-pref="freeMode"]'); await page.click('[data-close]');
  });
  await check('descoberta lendária ganha revelação especial (toque fecha)', async () => {
    await page.evaluate(() => { const g = EG.App.game(); ['ar+nuvem', 'ar+vapor', 'ceu+fogo', 'ceu+pedra', 'lava+agua', 'fogo+terra', 'agua+fogo', 'ceu+sol', 'ceu+lua'].reverse().forEach(k => { const [a, b] = k.split('+'); if (g.has(a) && g.has(b)) g.combine(a, b); });
      ['agua+fogo', 'fogo+terra', 'agua+lava', 'ar+vapor', 'ar+nuvem', 'ceu+fogo', 'ceu+pedra', 'ceu+sol', 'ceu+lua', 'dia+noite'].forEach(k => { const [a, b] = k.split('+'); if (g.has(a) && g.has(b) && !g.has(g.db.combine(a, b))) EG.Board.combineIds(a, b); }); });
    await page.waitForSelector('#overlay:not(.hidden) .reveal');
    for (let i = 0; i < 30 && !(await page.locator('#overlay:not(.hidden) .reveal.legendary').count()); i++) { await page.locator('#overlay').click(); await page.waitForTimeout(60); }
    if (SHOTS) { await page.waitForTimeout(1200); await page.screenshot({ path: SHOTS + '/legendary.png' }); }
    await dismiss(page); assert(await page.locator('#overlay.hidden').count() === 1);
  });
  await check('recarregar mantém progresso, favoritos e a mesa', async () => {
    await page.evaluate(() => { EG.Board.clear(); EG.Board.add('vapor'); EG.Board.add('lama'); });
    const before = await state(page); await page.waitForTimeout(300);
    await page.reload(); await page.waitForSelector('#shelf .el');
    const after = await state(page);
    assert(Object.keys(after.found).length === Object.keys(before.found).length, 'contagem difere'); assert(after.favs.vapor, 'favorito perdido');
    assert((await pieceIds(page)).sort().join() === 'lama,vapor', 'mesa não restaurada');
  });
  await check('exportar progresso baixa um arquivo JSON válido', async () => {
    await page.evaluate(() => EG.Panels.open('settings'));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="export"]')]);
    const j = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    assert(j.game === 'elemental-god' && j.state.found.vapor); global.__export = await dl.path();
  });
  await check('reiniciar pede confirmação e cria backup', async () => {
    await page.click('[data-act="reset"]'); await page.waitForSelector('[data-confirm]'); await page.click('[data-confirm]'); await page.waitForTimeout(300);
    assert(!(await state(page)).found.vapor, 'não reiniciou'); assert(await page.evaluate(() => EG.Save.backups().length) >= 1);
    assert((await pieceIds(page)).sort().join() === 'agua,ar,fogo,terra');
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
  if (SHOTS) { await page.evaluate(() => { EG.Board.clear(); ['vapor', 'lama', 'nuvem', 'lava', 'pedra'].forEach(id => EG.App.game().has(id) && EG.Board.add(id)); }); await page.waitForTimeout(600); await page.screenshot({ path: SHOTS + '/desktop.png' }); }
  await check('nenhum erro de JavaScript no console', async () => assert(!errors.length, errors.join(' | ')));

  console.log('\nInterface — celular e tablet (toque real)');
  for (const dev of ['iPhone 13', 'Pixel 7', 'iPad (gen 7)']) {
    const c2 = await browser.newContext({ ...devices[dev] }); const p2 = await c2.newPage(); p2.setDefaultTimeout(6000); const e2 = [];
    p2.on('pageerror', e => e2.push(e.message));
    const cdp = await c2.newCDPSession(p2);
    await p2.goto(URL); await p2.waitForSelector('#shelf .el'); await p2.click('[data-skip]');
    await check(dev + ': sem rolagem horizontal da página', async () => { const w = await p2.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert(w[0] <= w[1] + 1, w.join('>')); });
    await check(dev + ': arrastar com o dedo uma peça sobre outra combina', async () => {
      await touchDrag(p2, cdp, piece(p2, 'fogo'), piece(p2, 'agua'));
      assert(await p2.evaluate(() => EG.App.game().has('vapor')));
    });
    await check(dev + ': tocar na gaveta traz o elemento; arrastar da gaveta para cima combina', async () => {
      await p2.evaluate(() => EG.Board.clear());
      await shelfEl(p2, 'terra').tap(); await p2.waitForTimeout(400);
      assert((await pieceIds(p2)).join() === 'terra');
      await touchDrag(p2, cdp, shelfEl(p2, 'agua'), piece(p2, 'terra'));
      assert(await p2.evaluate(() => EG.App.game().has('lama')), 'lama não criada');
    });
    await check(dev + ': menu e janelas', async () => {
      await p2.locator('#menuToggle').tap(); await p2.locator('#menu [data-open="encyclopedia"]').tap();
      await p2.waitForSelector('#modalLayer:not(.hidden)'); await p2.locator('[data-close]').tap();
    });
    if (SHOTS) {
      await p2.evaluate(() => { const g = EG.App.game(); for (let i = 0; i < 3; i++) g.available(false).slice(0, 10).forEach(r => { if (!g.has(r.result)) g.combine(r.a, r.b); }); EG.Board.clear(); EG.Board.placeBase(); EG.Board.add('vapor'); EG.Board.add('lama'); });
      await dismiss(p2); await p2.waitForTimeout(3500); await p2.screenshot({ path: SHOTS + '/' + dev.replace(/\W+/g, '_') + '.png' });
    }
    await check(dev + ': sem erros', async () => assert(!e2.length, e2.join(' | ')));
    await c2.close();
  }
  await browser.close();
  console.log('\n' + ok + ' passaram, ' + bad + ' falharam.\n'); process.exit(bad ? 1 : 0);
})();
