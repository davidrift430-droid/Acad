/* Carrega os módulos do jogo em Node (sem navegador) para os testes. */
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = function load(files) {
  const root = path.join(__dirname, '..');
  const store = {};
  const ctx = { console, Math, Date, JSON, setTimeout, clearTimeout,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
  return ctx;
};
